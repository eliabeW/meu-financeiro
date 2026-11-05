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
// Salva, fecha e reabre para comprovar persistência em disco.
let raw = new DatabaseSync(path);
let repo = new FinanceRepository(adapter(raw));
await repo.init();
assert.equal(await repo.read(), null);
await repo.write(fixed);
raw.close();
raw = new DatabaseSync(path);
repo = new FinanceRepository(adapter(raw));
await repo.init();
assert.deepEqual(await repo.read(), fixed, 'Dados permanecem após fechar e reabrir o banco');
// Nome e onboarding ficam na metadata e sobrevivem à reabertura do banco.
const named = { ...fixed, name: 'Ana Maria', onboarded: true, hidden: true };
await repo.write(named);
assert.deepEqual(await repo.read(), named, 'Nome, onboarding e privacidade persistem');
await repo.write(fixed);
// Uma restauração preserva o snapshot anterior como recuperação.
const modified = { ...fixed, items: fixed.items.map(i => i.id === '3' ? togglePayment(i, '2026-11', '2026-11-03') : i) };
await repo.write(modified, fixed);
assert.deepEqual(await repo.read(), modified);
assert.deepEqual(await repo.recovery(), fixed);
// Força violação de restrição SQL e verifica rollback integral, inclusive da recuperação.
const invalid = structuredClone(modified);
invalid.items[0].rates['2026-11'].amountCents = -1;
await assert.rejects(() => repo.write(invalid));
assert.deepEqual(await repo.read(), modified, 'Falha de gravação faz rollback integral');
assert.deepEqual(await repo.recovery(), fixed, 'Falha não altera a cópia de recuperação');
// Restaura um backup validado e compara o estado reconstruído de todas as tabelas.
await repo.write(parseBackup(backupText(fixed)), modified);
assert.deepEqual(await repo.read(), fixed, 'Backup restaura todas as tabelas');
// Apagar todos os compromissos grava um snapshot vazio sem afetar as preferências.
const empty = { ...fixed, items: [] };
await repo.write(empty);
assert.deepEqual(await repo.read(), empty, 'Snapshot vazio permanece após apagar tudo');
raw.close();
console.log('OK: correção idempotente, backup validado, SQLite em disco, reabertura, transação, rollback, recuperação e limpeza total.');
