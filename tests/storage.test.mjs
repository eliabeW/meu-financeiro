/**
 * Testes de migração, backup e persistência em SQLite real.
 * Um banco temporário permite verificar reabertura e rollback sem tocar nos dados do aplicativo.
 */

import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FinanceRepository } from '../src/storage/repository.ts';
import { cleanName, fromSeed, parseSnapshot, backupText, parseBackup } from '../src/core/snapshot.ts';
import { installmentNumber, paidCount, togglePayment } from '../src/core/model.ts';

// Prepara snapshots e simula o erro de contagem da versão antiga.
const seed = JSON.parse(readFileSync(new URL('./fixtures/legacy-seed.json', import.meta.url)));
const initial = fromSeed(seed);
const oldItems = structuredClone(initial.items);
oldItems.find(i => i.id === '3').paidBeforeStart = 10;
const old = { version: 2, items: oldItems, month: '2026-11', mode: 'dark' };
const fixed = parseSnapshot(old);
assert.equal(fixed.version, 4);
assert.equal(installmentNumber(fixed.items.find(i => i.id === '3'), '2026-11'), 10);
assert.equal(paidCount(fixed.items.find(i => i.id === '3')), 9);

// Nome: normalização, limite de tamanho e ausência de onboarding em instalações antigas com dados.
assert.equal(cleanName('  Ana   Maria  '), 'Ana Maria');
assert.equal(cleanName('   '), '');
assert.equal(cleanName(42), '');
assert.equal(cleanName('a'.repeat(60)).length, 40);
assert.equal(fixed.name, '');
assert.equal(fixed.onboarded, true, 'Dados existentes não passam pelo primeiro uso');
assert.equal(fromSeed([]).onboarded, false);
assert.equal(fromSeed([]).name, '');
assert.equal(parseSnapshot({ version: 2, items: [], month: '2026-11', mode: 'system' }).onboarded, false, 'Base vazia pede o nome');
assert.equal(parseSnapshot({ ...fixed, name: '  Ana   Maria ' }).name, 'Ana Maria');
assert.deepEqual(parseBackup(backupText({ ...fixed, name: 'Ana Maria', onboarded: true })), { ...fixed, name: 'Ana Maria', onboarded: true });

// Valores ocultos: opt-in, retrocompatível e preservado no backup.
assert.equal(fixed.hidden, false);
assert.equal(fromSeed([]).hidden, false);
assert.equal(parseSnapshot({ ...fixed, hidden: true }).hidden, true);
assert.equal(parseSnapshot({ ...fixed, hidden: 'sim' }).hidden, false);
assert.deepEqual(parseBackup(backupText({ ...fixed, hidden: true })), { ...fixed, hidden: true });

// Uma segunda migração não deve aplicar a correção novamente.
assert.deepEqual(parseSnapshot(fixed), fixed, 'Correção é aplicada uma única vez');
assert.deepEqual(parseBackup(backupText(fixed)), fixed);
assert.throws(() => parseBackup('{"app":"other"}'));
assert.throws(() => parseSnapshot({ ...fixed, version: 999 }));

// Enriquece o snapshot v4 com movimentos, limites, metas e categoria de compromisso.
const enriched = parseSnapshot({
  ...fixed,
  items: fixed.items.map(item => item.id === '1' ? { ...item, category: 'Educação' } : item),
  entries: [
    {
      id: 'income-1', type: 'income', startMonth: '2026-11', repeat: true, excluded: [],
      values: { '2026-11': { description: 'Salário', category: 'Salário', account: '', amountCents: 270000, date: '2026-11-03', confirmed: true } },
    },
  ],
  budgets: [{ month: '2026-11', category: 'Educação', amountCents: 50000 }],
  goals: [{ id: 'reserve', name: 'Reserva', targetCents: 500000, savedCents: 120000 }],
});

// Banco isolado em pasta temporária para não interferir no aplicativo.
const path = join(mkdtempSync(join(tmpdir(), 'finance-db-test-')), 'test.db');

// Adapta o SQLite síncrono do Node à interface assíncrona exigida pelo repositório.
function adapter(raw) {
  const api = {
    execAsync: async sql => { raw.exec(sql); },
    runAsync: async (sql, ...params) => raw.prepare(sql).run(...params),
    getAllAsync: async (sql, ...params) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, ...params) => raw.prepare(sql).get(...params) ?? null,
    withExclusiveTransactionAsync: async task => {
      raw.exec('BEGIN EXCLUSIVE');
      try { await task(api); raw.exec('COMMIT'); } catch (error) { raw.exec('ROLLBACK'); throw error; }
    },
  };
  return api;
}

// Salva, fecha e reabre para comprovar persistência em disco dos campos v4 e categorias.
let raw = new DatabaseSync(path);
let repo = new FinanceRepository(adapter(raw));
await repo.init();
assert.equal(await repo.read(), null);
await repo.write(enriched);
raw.close();

raw = new DatabaseSync(path);
repo = new FinanceRepository(adapter(raw));
await repo.init();
const reopened = await repo.read();
assert.deepEqual(reopened, enriched, 'Dados v4, movimentos, metas, limites e categorias permanecem após reabrir o banco');
assert.equal('categories' in reopened, false, 'Mapa auxiliar de categorias não vaza para o snapshot');

// Nome, onboarding e privacidade ficam na metadata e sobrevivem à reabertura do banco.
const named = { ...enriched, name: 'Ana Maria', onboarded: true, hidden: true };
await repo.write(named);
assert.deepEqual(await repo.read(), named, 'Nome, onboarding e privacidade persistem');
await repo.write(enriched);

// Uma restauração preserva o snapshot anterior como recuperação.
const modified = { ...enriched, items: enriched.items.map(i => i.id === '3' ? togglePayment(i, '2026-11', '2026-11-03') : i) };
await repo.write(modified, enriched);
assert.deepEqual(await repo.read(), modified);
assert.deepEqual(await repo.recovery(), enriched);

// Força violação de restrição SQL e verifica rollback integral, inclusive da recuperação.
const invalid = structuredClone(modified);
invalid.items[0].rates['2026-11'].amountCents = -1;
await assert.rejects(() => repo.write(invalid));
assert.deepEqual(await repo.read(), modified, 'Falha de gravação faz rollback integral');
assert.deepEqual(await repo.recovery(), enriched, 'Falha não altera a cópia de recuperação');

// Restaura backups validados (v4 e legado v3) e compara o estado reconstruído.
await repo.write(parseBackup(backupText(enriched)), modified);
assert.deepEqual(await repo.read(), enriched, 'Backup v4 restaura todas as tabelas e campos');
const legacyV3Backup = JSON.stringify({
  app: 'meu-financeiro',
  formatVersion: 1,
  data: { version: 3, items: fixed.items, month: '2026-11', mode: 'dark', name: 'Ana Maria', onboarded: true, hidden: false },
});
const parsedV3 = parseBackup(legacyV3Backup);
await repo.write(parsedV3, enriched);
assert.deepEqual(await repo.read(), parsedV3, 'Backup v3 antigo migra para v4 mantendo os compromissos');

// Apagar todos os registros grava um snapshot vazio sem afetar preferências.
const empty = { ...named, items: [], entries: [], budgets: [], goals: [] };
await repo.write(empty);
assert.deepEqual(await repo.read(), empty, 'Snapshot vazio permanece após apagar tudo preservando preferências');
raw.close();
console.log('OK: correção idempotente, backup v3/v4 validado, SQLite em disco, reabertura, transação, rollback, recuperação e limpeza total.');
