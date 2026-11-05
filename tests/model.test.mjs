/**
 * Testes das regras financeiras sem interface ou banco.
 * Usa uma base fictícia para não depender dos dados pessoais de nenhuma instalação.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { amountFor, dueDate, finalMonth, installmentNumber, isScheduled, migrateLegacy, paidCount, paymentStatus, rateFor, removeItem, shiftMonth, totals, togglePayment, validItems, validLegacy } from '../src/core/model.ts';
// Base fictícia: cobre parcelados, recorrentes, mensais e valor desconhecido.
const seed = JSON.parse(readFileSync(new URL('./fixtures/legacy-seed.json', import.meta.url)));
// O seed distribuído no aplicativo precisa continuar vazio para novas instalações.
const productionSeed = JSON.parse(readFileSync(new URL('../src/storage/seed.json', import.meta.url)));
assert.deepEqual(productionSeed, [], 'Novas instalações começam sem compromissos');
// Verifica migração e totais antes de exercitar mudanças.
assert.equal(validLegacy(seed), true);
const items = migrateLegacy(seed);
assert.equal(validItems(items), true);
assert.deepEqual(totals(items), { total: 51000, paid: 17000, pending: 34000, unknown: 1 });
// Cronograma de referência: novembro corresponde à parcela 10 de 12, com nove anteriores pagas.
const phone = items.find(i => i.id === '3');
assert.equal(finalMonth(phone), '2027-01');
assert.equal(installmentNumber(phone, '2026-11'), 10);
assert.equal(installmentNumber(phone, '2026-12'), 11);
assert.equal(installmentNumber(phone, '2027-01'), 12);
assert.equal(installmentNumber(phone, '2027-02'), null);
assert.equal(paidCount(phone), 9);
assert.equal(installmentNumber(items.find(i => i.id === '1'), '2026-11'), 3);
assert.equal(installmentNumber(items.find(i => i.id === '1'), '2026-12'), 4);
assert.equal(paidCount(items.find(i => i.id === '1')), 3);
assert.equal(finalMonth(items.find(i => i.id === '4')), '2027-01');
assert.equal(finalMonth(items.find(i => i.id === '1')), '2027-03');
assert.equal(isScheduled(phone, '2026-10'), false);
assert.equal(isScheduled(phone, '2027-02'), false);
// Registrar e desfazer um mês não altera a situação dos demais.
const paid = togglePayment(phone, '2026-11', '2026-11-03');
assert.equal(paidCount(paid), 10);
assert.deepEqual(togglePayment(paid), phone);
assert.equal(paymentStatus(paid, '2026-12', '2026-11-03'), 'Previsto');
assert.equal(paid.payments['2026-12'], undefined);
// Pagamentos de meses diferentes são independentes; fora do cronograma não há alteração.
const decemberPaid = togglePayment(paid, '2026-12', '2026-12-02');
assert.equal(paidCount(decemberPaid), 11);
assert.equal(paymentStatus(decemberPaid, '2026-11'), 'Pago');
assert.equal(togglePayment(decemberPaid, '2027-02'), decemberPaid);
// Projeção encerra os parcelados e mantém as cobranças dos outros tipos.
assert.equal(totals(items, '2027-01').total, 51000);
assert.equal(totals(items, '2027-05').total, 6000);
assert.equal(totals(items, '2026-10').total, 0);
// Valor desconhecido bloqueia confirmação; uma nova vigência passa a valer somente no mês indicado.
const energy = items.find(i => i.id === '13');
assert.equal(togglePayment(energy), energy);
const updatedEnergy = { ...energy, rates: { ...energy.rates, '2026-12': { amountCents: 12345, amountKnown: true, dueDay: 31 } } };
assert.equal(rateFor(updatedEnergy, '2026-11').amountKnown, false);
assert.equal(rateFor(updatedEnergy, '2027-01').amountCents, 12345);
// Dias 29–31 se adaptam ao calendário, inclusive em ano bissexto.
assert.equal(dueDate(updatedEnergy, '2027-02'), '2027-02-28');
assert.equal(dueDate(updatedEnergy, '2028-02'), '2028-02-29');
assert.equal(dueDate(updatedEnergy, '2027-04'), '2027-04-30');
assert.equal(paymentStatus(updatedEnergy, '2026-12', '2027-01-01'), 'Atrasado');
assert.equal(paymentStatus(updatedEnergy, '2026-12', '2026-12-31'), 'Falta pagar');
// Editar a previsão preserva o valor efetivamente confirmado em meses já pagos.
const editPaid = { ...paid, rates: { ...paid.rates, '2026-11': { amountCents: 99999, amountKnown: true, dueDay: 1 } } };
assert.equal(amountFor(editPaid, '2026-11'), 30000, 'Pagamento confirmado preserva seu valor');
assert.equal(amountFor(editPaid, '2026-12'), 99999, 'Novo valor vale nos meses futuros');
assert.equal(shiftMonth('2026-12', 1), '2027-01');
assert.equal(shiftMonth('2026-01', -1), '2025-12');
// Excluir um compromisso remove só o item indicado e não altera os demais.
assert.deepEqual(removeItem(items, '2').map(i => i.id), ['1', '3', '4', '5', '13']);
assert.deepEqual(removeItem(items, 'inexistente').map(i => i.id), ['1', '2', '3', '4', '5', '13']);
// Dados inválidos: centavos negativos, IDs duplicados e pagamentos fora do cronograma.
assert.equal(validItems([{ ...phone, rates: { '2026-11': { amountCents: -1, amountKnown: true, dueDay: null } } }]), false);
assert.equal(validItems([phone, phone]), false);
assert.equal(validItems([{ ...phone, payments: { '2027-02': { amountCents: 100, paidAt: null } } }]), false);
console.log('OK: seed vazio, migração, totais, meses independentes, reversão, término, projeção, edição temporal, histórico, vencimentos, exclusão e validação.');
