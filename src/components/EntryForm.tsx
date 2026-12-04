/**
 * Formulário de cadastro, edição e exclusão mensal de entradas e gastos avulsos/recorrentes.
 */

import { useState } from 'react';
import { router } from 'expo-router';
import { useFinance } from '../core/store';
import { todayISO, validMonth } from '../core/model';
import { editOccurrence, expenseCategories, incomeCategories, occurrence, parseMoney, validDate, type EntrySeries } from '../core/ledger';
import { Button, Card, Heading, Page, Txt } from './ui';
import { amountInput, CategoryPicker, Choices, Field, InlineNotice, makeId, TextAction, ToggleRow } from './ledger-ui';

// Mantém alterações de séries recorrentes restritas ao mês selecionado.
export function EntryForm({ id, initialType }: { id?: string; initialType?: 'income' | 'expense' }) {
  const { entries, month, setMonth, saveEntry, removeEntry, canWrite, restoring, colors } = useFinance();
  const series = id ? entries.find(entry => entry.id === id) : undefined;
  const current = series ? occurrence(series, month) : null;
  const [type, setType] = useState<'income' | 'expense'>(series?.type ?? initialType ?? 'expense');
  const [description, setDescription] = useState(current?.description ?? '');
  const [amount, setAmount] = useState(current ? amountInput(current.amountCents) : '');
  const [category, setCategory] = useState(current?.category ?? (type === 'income' ? 'Salário' : 'Alimentação'));
  const [account, setAccount] = useState(current?.account ?? 'Pix');
  const [reference, setReference] = useState(month);
  const initialDate = current?.date ?? (month === todayISO().slice(0, 7) ? todayISO() : `${month}-01`);
  const [date, setDate] = useState(initialDate.split('-').reverse().join('/'));
  const [confirmed, setConfirmed] = useState(current?.confirmed ?? true);
  const [repeat, setRepeat] = useState(series?.repeat ?? false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  if (id && (!series || !current)) {
    return <Page><Heading title="Movimento não encontrado" /><Button title="Voltar aos movimentos" onPress={() => router.replace('/movements')} /></Page>;
  }

  function changeReference(value: string) {
    setReference(value);
    if (validMonth(value)) {
      const day = Math.min(Number(date.split('/')[0]) || 1, new Date(Number(value.slice(0, 4)), Number(value.slice(5)), 0).getDate());
      setDate(`${String(day).padStart(2, '0')}/${value.slice(5)}/${value.slice(0, 4)}`);
    }
  }

  function save() {
    const cents = parseMoney(amount), iso = date.split('/').reverse().join('-');
    if (!description.trim() || description.trim().length > 200 || cents === null || !category.trim()) {
      setError('Preencha a descrição, categoria e um valor válido, como 28,50.'); return;
    }
    if (!validMonth(reference) || !validDate(iso) || iso.slice(0, 7) !== reference) {
      setError('Informe um mês como 2026-11 e uma data válida dentro dele, como 04/11/2026.'); return;
    }
    const value = { description: description.trim(), category: category.trim(), account: type === 'expense' ? account.trim() : '', amountCents: cents, date: iso, confirmed };
    const next: EntrySeries = series ? editOccurrence(series, reference, value) : { id: makeId(), type, startMonth: reference, repeat, excluded: [], template: value, values: { [reference]: value } };
    saveEntry(next);
    if (reference !== month) setMonth(reference);
    router.replace('/movements');
  }

  const categories = type === 'income' ? incomeCategories : expenseCategories;
  return <Page>
    <Heading title={series ? 'Editar movimento' : 'Registrar movimento'} />
    {!series && <Choices label="Tipo de movimento" value={type} options={[{ value: 'expense', label: 'Gasto' }, { value: 'income', label: 'Entrada' }]}
      onChange={value => { setType(value); setCategory(value === 'income' ? 'Salário' : 'Alimentação'); }} />}
    <Field label="Valor (R$)" value={amount} onChange={setAmount} numeric placeholder="0,00" />
    <Field label="Descrição" value={description} onChange={setDescription} placeholder={type === 'income' ? 'Salário, renda extra…' : 'Almoço, mercado…'} />
    <Field label="Mês de referência (AAAA-MM)" value={reference} onChange={changeReference} disabled={!!series} />
    <Field label="Data (DD/MM/AAAA)" value={date} onChange={setDate} />
    <CategoryPicker value={category} options={categories} onChange={setCategory} />
    {type === 'expense' && <Field label="Meio de pagamento" value={account} onChange={setAccount} placeholder="Pix, dinheiro, cartão…" />}
    <ToggleRow label={type === 'income' ? 'Já recebi' : 'Já foi pago'} value={confirmed} onChange={setConfirmed} />
    {!series && <ToggleRow label="Repetir nos próximos meses" value={repeat} onChange={setRepeat} />}
    {(repeat || series?.repeat) && <InlineNotice>
      {series ? 'Esta edição altera somente o mês selecionado.' : 'Nos próximos meses, o valor será uma previsão. Confirme cada recebimento ou pagamento separadamente.'}
    </InlineNotice>}
    {type === 'expense' && !series && <TextAction onPress={() => router.push('/new')}>Cadastrar gasto parcelado ou compromisso</TextAction>}
    {error ? <Txt style={{ color: colors.danger }}>{error}</Txt> : null}
    <Button title={series ? 'Salvar alterações' : type === 'income' ? 'Salvar entrada' : 'Salvar gasto'} disabled={!canWrite || restoring} onPress={save} />
    {series && <TextAction danger onPress={() => setDeleting(true)}>Excluir movimento deste mês</TextAction>}
    {deleting && series && <Card>
      <Txt>Excluir este movimento de {reference.slice(5)}/{reference.slice(0, 4)}? Os outros meses serão preservados.</Txt>
      <Button title="Confirmar exclusão" danger onPress={() => { removeEntry(series.id, reference); router.replace('/movements'); }} />
      <Button title="Cancelar exclusão" secondary onPress={() => setDeleting(false)} />
    </Card>}
  </Page>;
}
