/**
 * Traduz snapshots em tabelas SQLite e reconstrói os objetos ao ler.
 * A interface SQL permite usar o mesmo repositório no celular e nos testes com SQLite real.
 */

import type { Commitment, Payment, Rate } from '../core/model';
import type { Snapshot } from '../core/snapshot';
// Valores aceitos nos parâmetros SQL; os dados não são interpolados diretamente nas consultas.
type Bind = string | number | null;
// Contrato mínimo de consultas usado tanto pelo adaptador Expo quanto pelo adaptador de testes.
export interface SqlQueries {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: Bind[]): Promise<unknown>;
  getAllAsync<T>(sql: string, ...params: Bind[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, ...params: Bind[]): Promise<T | null>;
}
// A escrita precisa de uma transação exclusiva: ou tudo é confirmado, ou tudo é desfeito.
export interface SqlDatabase extends SqlQueries { withExclusiveTransactionAsync(task: (tx: SqlQueries) => Promise<void>): Promise<void> }
// Encapsula o esquema e mantém detalhes SQL fora do estado e das telas.
export class FinanceRepository {
  private db: SqlDatabase;
  // Recebe a conexão por injeção, permitindo testar sem depender do módulo nativo.
  constructor(db: SqlDatabase) { this.db = db; }
  // Bloqueia esquemas futuros e cria tabelas/índices primários sem substituir dados existentes.
  async init() {
    const version = await this.db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if (version && version.user_version > 1) throw new Error('Banco criado por uma versão mais recente do app.');
    // WAL organiza a escrita; chaves estrangeiras mantêm taxas e pagamentos vinculados ao compromisso.
    await this.db.execAsync(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS commitments (
        id TEXT PRIMARY KEY, description TEXT NOT NULL, account TEXT NOT NULL,
        kind TEXT NOT NULL CHECK(kind IN ('installment','recurring','monthly')),
        start_month TEXT NOT NULL, total_installments INTEGER NOT NULL CHECK(total_installments >= 0),
        paid_before_start INTEGER NOT NULL CHECK(paid_before_start >= 0)
      );
      CREATE TABLE IF NOT EXISTS rates (
        commitment_id TEXT NOT NULL REFERENCES commitments(id) ON DELETE CASCADE,
        month TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK(amount_cents >= 0),
        amount_known INTEGER NOT NULL CHECK(amount_known IN (0,1)),
        due_day INTEGER CHECK(due_day BETWEEN 1 AND 31), PRIMARY KEY(commitment_id,month)
      );
      CREATE TABLE IF NOT EXISTS payments (
        commitment_id TEXT NOT NULL REFERENCES commitments(id) ON DELETE CASCADE,
        month TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK(amount_cents >= 0),
        paid_at TEXT, PRIMARY KEY(commitment_id,month)
      );
      PRAGMA user_version = 1;`);
  }
  // Reconstrói o snapshot; null significa banco vazio, enquanto inconsistências interrompem a carga.
  async read(): Promise<unknown | null> {
    const meta = await this.db.getFirstAsync<{ value: string }>('SELECT value FROM metadata WHERE key = ?', 'state');
    // Não tratar registros sem metadados como base vazia: isso poderia sobrescrever dados existentes.
    if (!meta) {
      const rows = await this.db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM commitments');
      if (rows && rows.count > 0) throw new Error('Banco sem metadados; carga inicial bloqueada para preservar registros.');
      return null;
    }
    const items = await this.db.getAllAsync<{ id: string; description: string; account: string; kind: Commitment['kind']; start_month: string; total_installments: number; paid_before_start: number }>('SELECT * FROM commitments ORDER BY rowid');
    const rates = await this.db.getAllAsync<{ commitment_id: string; month: string; amount_cents: number; amount_known: number; due_day: number | null }>('SELECT * FROM rates');
    const payments = await this.db.getAllAsync<{ commitment_id: string; month: string; amount_cents: number; paid_at: string | null }>('SELECT * FROM payments');
    // Converte nomes SQL e agrupa valores/pagamentos pelos meses de cada compromisso.
    const mapped: Commitment[] = items.map(i => {
      const r: Record<string, Rate> = {}, p: Record<string, Payment> = {};
      rates.filter(rate => rate.commitment_id === i.id).forEach(rate => { r[rate.month] = { amountCents: rate.amount_cents, amountKnown: !!rate.amount_known, dueDay: rate.due_day }; });
      payments.filter(payment => payment.commitment_id === i.id).forEach(payment => { p[payment.month] = { amountCents: payment.amount_cents, paidAt: payment.paid_at }; });
      return { id: i.id, description: i.description, account: i.account, kind: i.kind, startMonth: i.start_month,
        totalInstallments: i.total_installments, paidBeforeStart: i.paid_before_start, rates: r, payments: p };
    });
    const { categories, ...state } = JSON.parse(meta.value) as Record<string, unknown> & { categories?: Record<string, string> };
    return { ...state, items: mapped.map(item => categories?.[item.id] ? { ...item, category: categories[item.id] } : item) };
  }
  // Substitui o estado integralmente em uma transação, incluindo a recuperação quando fornecida.
  async write(snapshot: Snapshot, recovery?: Snapshot) {
    await this.db.withExclusiveTransactionAsync(async tx => {
      if (recovery) await tx.runAsync('INSERT OR REPLACE INTO metadata(key,value) VALUES (?,?)', 'recovery', JSON.stringify(recovery));
      // Remove filhos antes dos pais; qualquer falha posterior provoca rollback da transação inteira.
      await tx.execAsync('DELETE FROM payments; DELETE FROM rates; DELETE FROM commitments;');
      for (const item of snapshot.items) {
        await tx.runAsync('INSERT INTO commitments(id,description,account,kind,start_month,total_installments,paid_before_start) VALUES (?,?,?,?,?,?,?)',
          item.id, item.description, item.account, item.kind, item.startMonth, item.totalInstallments, item.paidBeforeStart);
        for (const [month, rate] of Object.entries(item.rates)) await tx.runAsync('INSERT INTO rates(commitment_id,month,amount_cents,amount_known,due_day) VALUES (?,?,?,?,?)', item.id, month, rate.amountCents, Number(rate.amountKnown), rate.dueDay);
        for (const [month, payment] of Object.entries(item.payments)) await tx.runAsync('INSERT INTO payments(commitment_id,month,amount_cents,paid_at) VALUES (?,?,?,?)', item.id, month, payment.amountCents, payment.paidAt);
      }
      // Preferências, versão, movimentos, metas, limites e categorias ficam em metadata; os compromissos permanecem nas tabelas relacionais.
      const meta = {
        version: snapshot.version, month: snapshot.month, mode: snapshot.mode, name: snapshot.name, onboarded: snapshot.onboarded, hidden: snapshot.hidden,
        entries: snapshot.entries, budgets: snapshot.budgets, goals: snapshot.goals,
        categories: Object.fromEntries(snapshot.items.filter(i => i.category).map(i => [i.id, i.category])),
      };
      await tx.runAsync('INSERT OR REPLACE INTO metadata(key,value) VALUES (?,?)', 'state', JSON.stringify(meta));
    });
  }
  // Recupera a cópia anterior à última restauração, sem aplicá-la automaticamente.
  async recovery(): Promise<unknown | null> {
    const row = await this.db.getFirstAsync<{ value: string }>('SELECT value FROM metadata WHERE key = ?', 'recovery');
    return row ? JSON.parse(row.value) : null;
  }
}
