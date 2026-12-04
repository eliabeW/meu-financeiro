/**
 * Regras puras para movimentos manuais, séries recorrentes, categorias, limites mensais e metas.
 * Não acessa React nem armazenamento; dinheiro em centavos e datas em AAAA-MM-DD.
 */

import { amountFor, dueDate, installmentNumber, isScheduled, rateFor, validMonth, type Commitment } from './model.ts';

export const expenseCategories = ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Compras', 'Outros'];
export const incomeCategories = ['Salário', 'Renda extra', 'Reembolso', 'Outros'];

export type EntryValue = { description: string; category: string; account: string; amountCents: number; date: string; confirmed: boolean };
export type EntrySeries = { id: string; type: 'income' | 'expense'; startMonth: string; repeat: boolean; excluded: string[]; template?: EntryValue; values: Record<string, EntryValue> };
export type Budget = { month: string; category: string; amountCents: number };
export type Goal = { id: string; name: string; targetCents: number; savedCents: number };
export type LedgerData = { entries: EntrySeries[]; budgets: Budget[]; goals: Goal[] };
export type Movement = Omit<EntryValue, 'date'> & { id: string; type: EntrySeries['type']; source: 'manual' | 'commitment'; amountKnown: boolean; installment: string | null; date: string | null };

// Valida uma data civil AAAA-MM-DD respeitando ano bissexto e último dia de cada mês.
export function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !validMonth(value.slice(0, 7))) return false;
  const [y, m, d] = value.split('-').map(Number);
  return d >= 1 && d <= new Date(y, m, 0).getDate();
}

// Converte entrada monetária brasileira (ex.: 2.700,50 ou 28) para centavos inteiros seguros.
export function parseMoney(input: string): number | null {
  const text = input.trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text)) return null;
  const [whole, decimals = ''] = text.replace(/\./g, '').split(',');
  const cents = Number(whole) * 100 + Number(decimals.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : null;
}

// Resolve a ocorrência de uma série no mês informado; previsões futuras nunca nascem confirmadas.
export function occurrence(series: EntrySeries, month: string): EntryValue | null {
  if (month < series.startMonth || (!series.repeat && month !== series.startMonth) || series.excluded.includes(month)) return null;
  if (series.values[month]) return series.values[month];
  const base = series.template ?? series.values[series.startMonth];
  const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
  return { ...base, confirmed: false, date: `${month}-${String(Math.min(Number(base.date.slice(8)), last)).padStart(2, '0')}` };
}

// Registra uma exceção mensal preservando o modelo-base para os meses seguintes.
export function editOccurrence(series: EntrySeries, month: string, value: EntryValue): EntrySeries {
  return { ...series, template: series.template ?? series.values[series.startMonth], values: { ...series.values, [month]: value } };
}

// Reúne movimentos manuais e compromissos previstos no mês sem duplicar pagamentos.
export function monthlyLedger(items: Commitment[], entries: EntrySeries[], month: string): Movement[] {
  const manual: Movement[] = entries.flatMap(series => {
    const value = occurrence(series, month);
    return value ? [{ ...value, id: series.id, type: series.type, source: 'manual' as const, amountKnown: true, installment: null }] : [];
  });
  const commitments: Movement[] = items.filter(item => isScheduled(item, month)).map(item => {
    const payment = item.payments[month], installment = installmentNumber(item, month);
    return {
      id: item.id, source: 'commitment', type: 'expense', description: item.description, category: item.category || 'Outros', account: item.account,
      amountCents: amountFor(item, month), amountKnown: rateFor(item, month).amountKnown || !!payment,
      date: payment ? payment.paidAt : dueDate(item, month), confirmed: !!payment,
      installment: installment === null ? null : `${installment}/${item.totalInstallments}`,
    };
  });
  return [...manual, ...commitments].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.description.localeCompare(b.description, 'pt-BR'));
}

// Resume entradas, gastos previstos/pagos e sobra prevista do mês selecionado.
export function financialSummary(items: Commitment[], entries: EntrySeries[], month: string) {
  const result = { income: 0, received: 0, expenses: 0, paid: 0, pending: 0, remaining: 0, unknown: 0 };
  for (const row of monthlyLedger(items, entries, month)) {
    if (!row.amountKnown) { result.unknown++; continue; }
    if (row.type === 'income') { result.income += row.amountCents; if (row.confirmed) result.received += row.amountCents; }
    else { result.expenses += row.amountCents; result[row.confirmed ? 'paid' : 'pending'] += row.amountCents; }
  }
  result.remaining = result.income - result.expenses;
  return result;
}

// Soma os gastos previstos com valor conhecido por categoria no mês informado.
export function categoryTotals(items: Commitment[], entries: EntrySeries[], month: string): Record<string, number> {
  const result: Record<string, number> = Object.create(null);
  for (const row of monthlyLedger(items, entries, month)) {
    if (row.type === 'expense' && row.amountKnown) result[row.category] = (result[row.category] ?? 0) + row.amountCents;
  }
  return result;
}

const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && !!v.trim() && v.length <= 200;
const cents = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

function validValue(entry: unknown, month: string) {
  return record(entry) && text(entry.description) && text(entry.category) && typeof entry.account === 'string' && entry.account.length <= 200
    && cents(entry.amountCents) && validDate(entry.date) && entry.date.slice(0, 7) === month && typeof entry.confirmed === 'boolean';
}

// Valida séries manuais, limites mensais e metas antes de aceitar snapshots ou backups.
export function validLedger(value: unknown): value is LedgerData {
  if (!record(value) || !Array.isArray(value.entries) || !Array.isArray(value.budgets) || !Array.isArray(value.goals)) return false;
  const ids = new Set<string>(), keys = new Set<string>(), goals = new Set<string>();
  const entriesValid = value.entries.every(series => {
    if (!record(series) || !text(series.id) || ids.has(series.id) || !['income', 'expense'].includes(String(series.type)) || !validMonth(series.startMonth)
      || typeof series.repeat !== 'boolean' || !record(series.values) || !series.values[series.startMonth] || !Array.isArray(series.excluded)) return false;
    ids.add(series.id);
    if (series.template !== undefined && !validValue(series.template, series.startMonth)) return false;
    if (new Set(series.excluded).size !== series.excluded.length || !series.excluded.every(m => validMonth(m) && m >= String(series.startMonth) && (series.repeat || m === series.startMonth))) return false;
    return Object.entries(series.values).every(([month, entry]) => validMonth(month) && month >= String(series.startMonth) && (series.repeat || month === series.startMonth)
      && validValue(entry, month));
  });
  return entriesValid && value.budgets.every(b => {
    if (!record(b) || !validMonth(b.month) || !text(b.category) || !cents(b.amountCents) || b.amountCents === 0) return false;
    const key = `${b.month}:${b.category}`; if (keys.has(key)) return false; keys.add(key); return true;
  }) && value.goals.every(g => {
    if (!record(g) || !text(g.id) || goals.has(g.id) || !text(g.name) || !cents(g.targetCents) || g.targetCents === 0 || !cents(g.savedCents)) return false;
    goals.add(g.id); return true;
  });
}
