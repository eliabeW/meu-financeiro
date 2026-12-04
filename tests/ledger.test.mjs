/**
 * Testes das regras puras de movimentos manuais, categorias, limites, metas e migração v3 -> v4.
 */

import assert from 'node:assert/strict';
import { validItems } from '../src/core/model.ts';
import { occurrence, editOccurrence, financialSummary, monthlyLedger, validLedger, parseMoney, validDate, categoryTotals } from '../src/core/ledger.ts';
import { parseSnapshot, parseBackup, backupText } from '../src/core/snapshot.ts';

const salary = {
  id: 'salary', type: 'income', startMonth: '2026-11', repeat: true, excluded: [],
  values: {
    '2026-11': { description: 'Salário', category: 'Salário', account: '', amountCents: 270000, date: '2026-11-03', confirmed: true },
    '2026-12': { description: 'Salário ajustado', category: 'Salário', account: '', amountCents: 280000, date: '2026-12-04', confirmed: true },
  },
};
const lunch = {
  id: 'lunch', type: 'expense', startMonth: '2026-11', repeat: false, excluded: [],
  values: { '2026-11': { description: 'Almoço', category: 'Alimentação', account: 'Pix', amountCents: 2800, date: '2026-11-04', confirmed: true } },
};
const rent = {
  id: 'rent', description: 'Aluguel', account: 'Boleto', category: 'Moradia', kind: 'monthly', startMonth: '2026-11', totalInstallments: 0, paidBeforeStart: 0,
  rates: { '2026-11': { amountCents: 90000, amountKnown: true, dueDay: 5 } },
  payments: { '2026-11': { amountCents: 90000, paidAt: '2026-11-03' } },
};

// Recorrência não confirma meses futuros e preserva modelo ao editar exceções.
assert.equal(occurrence(salary, '2026-10'), null);
assert.equal(occurrence(salary, '2026-11').confirmed, true);
assert.equal(occurrence(salary, '2026-12').amountCents, 280000);
assert.equal(occurrence(salary, '2027-01').amountCents, 270000, 'Exceção mensal não altera a previsão dos outros meses');
assert.equal(occurrence(salary, '2027-01').confirmed, false, 'Recebimento nunca se propaga');
assert.equal(occurrence(salary, '2027-01').date, '2027-01-03');

const changedFirst = editOccurrence(salary, '2026-11', { ...salary.values['2026-11'], amountCents: 290000 });
assert.equal(occurrence(changedFirst, '2026-11').amountCents, 290000);
assert.equal(occurrence(changedFirst, '2027-01').amountCents, 270000, 'Editar o primeiro mês também não muda a previsão dos outros meses');

// Gasto avulso só aparece no mês inicial; exclusão afeta apenas o mês indicado; dias finais se ajustam a fevereiro.
assert.equal(occurrence(lunch, '2026-12'), null);
assert.equal(occurrence({ ...salary, excluded: ['2026-12'] }, '2026-12'), null);
assert.ok(occurrence({ ...salary, excluded: ['2026-12'] }, '2027-01'));
const day30 = { ...salary, values: { '2026-11': { ...salary.values['2026-11'], date: '2026-11-30' } } };
assert.equal(occurrence(day30, '2027-02').date, '2027-02-28');

// Movimentos unificados, resumo sem duplicação e totais por categoria.
const rows = monthlyLedger([rent], [salary, lunch], '2026-11');
assert.equal(rows.length, 3);
assert.equal(rows.filter(row => row.source === 'commitment').length, 1);
assert.deepEqual(financialSummary([rent], [salary, lunch], '2026-11'), {
  income: 270000, received: 270000, expenses: 92800, paid: 92800, pending: 0, remaining: 177200, unknown: 0,
});
assert.equal(financialSummary([rent], [salary, lunch], '2026-12').expenses, 90000);
assert.equal(financialSummary([rent], [salary, lunch], '2027-01').received, 0);
assert.equal(categoryTotals([rent], [salary, lunch], '2026-11')['Moradia'], 90000);
assert.equal(categoryTotals([rent], [salary, lunch], '2026-11')['Alimentação'], 2800);

// Validação de valores monetários, datas e categorias em compromissos.
for (const [input, expected] of [['2.700,50', 270050], ['2700,50', 270050], ['0', 0], ['28', 2800], ['0,01', 1]]) {
  assert.equal(parseMoney(input), expected);
}
for (const input of ['-1', '', '1,001', 'abc', '1.2.3', '1e4', '99999999999999999']) {
  assert.equal(parseMoney(input), null);
}
assert.equal(validDate('2028-02-29'), true);
assert.equal(validDate('2027-02-29'), false);
assert.equal(validDate('2026-04-31'), false);
assert.equal(validItems([rent]), true);
assert.equal(validItems([{ ...rent, category: '' }]), false);
assert.equal(validItems([{ ...rent, category: 'a'.repeat(201) }]), false);
assert.equal(validItems([{ ...rent, category: 123 }]), false);

// Validação estrutural de movimentos, limites e metas.
const data = {
  entries: [salary, lunch],
  budgets: [{ month: '2026-11', category: 'Alimentação', amountCents: 80000 }],
  goals: [{ id: 'g', name: 'Reserva', targetCents: 500000, savedCents: 120000 }],
};
assert.equal(validLedger(data), true);
assert.equal(validLedger({ ...data, entries: [salary, salary] }), false);
assert.equal(validLedger({ ...data, budgets: [...data.budgets, ...data.budgets] }), false);
assert.equal(validLedger({ ...data, entries: [{ ...lunch, values: { '2026-11': { ...lunch.values['2026-11'], date: '2026-12-04' } } }] }), false);
assert.equal(validLedger({ ...data, goals: [{ ...data.goals[0], targetCents: 0 }] }), false);

// Migração v3 -> v4 preserva nome, onboarding e privacidade; backups v3 e v4 são aceitos.
const old = { version: 3, items: [rent], month: '2026-11', mode: 'dark', name: 'Ana Maria', onboarded: true, hidden: true };
const migrated = parseSnapshot(old);
assert.equal(migrated.version, 4);
assert.deepEqual(migrated.entries, []);
assert.deepEqual(migrated.budgets, []);
assert.deepEqual(migrated.goals, []);
assert.deepEqual(migrated.items, [rent]);
assert.equal(migrated.name, 'Ana Maria');
assert.equal(migrated.onboarded, true);
assert.equal(migrated.hidden, true);

const full = { ...migrated, ...data };
assert.deepEqual(parseBackup(backupText(full)), full);
assert.deepEqual(parseBackup(JSON.stringify({ app: 'meu-financeiro', formatVersion: 1, data: old })), migrated);
assert.throws(() => parseSnapshot({ ...full, entries: 'bad' }));

console.log('OK: movimentos mensais, recorrência sem confirmação automática, exceções isoladas, totais sem duplicação, categorias, valores, datas e backup v3/v4.');
