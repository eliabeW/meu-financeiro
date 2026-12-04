/**
 * Tela de planejamento: limites mensais por categoria e metas de economia.
 * Oculta valores quando o modo de privacidade está ativo.
 */

import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useFinance } from '../core/store';
import { categoryTotals, expenseCategories, parseMoney, type Budget, type Goal } from '../core/ledger';
import { statusColors } from '../theme/theme';
import { Button, Card, Heading, MonthPicker, Page, Txt, styles, useMoney } from './ui';
import { amountInput, CategoryPicker, Choices, Field, InlineNotice, makeId, Meter, TextAction } from './ledger-ui';

function BudgetEditor({ budget, close }: { budget?: Budget; close: () => void }) {
  const { month, items, entries, saveBudget, removeBudget, colors } = useFinance();
  const [category, setCategory] = useState(budget?.category ?? 'Alimentação');
  const [amount, setAmount] = useState(budget ? amountInput(budget.amountCents) : '');
  const [error, setError] = useState(''), [deleting, setDeleting] = useState(false);
  const categories = [...new Set([...expenseCategories, ...Object.keys(categoryTotals(items, entries, month))])];

  function save() {
    const cents = parseMoney(amount);
    if (!cents) { setError('Informe um limite maior que zero, como 800,00.'); return; }
    saveBudget({ month, category, amountCents: cents }); close();
  }

  return <Card>
    <Txt style={styles.section}>{budget ? 'Editar limite' : 'Novo limite'}</Txt>
    {budget ? <Txt>{category}</Txt> : <CategoryPicker value={category} options={categories} onChange={setCategory} />}
    <Field label="Limite do mês (R$)" value={amount} onChange={setAmount} numeric placeholder="800,00" />
    <Txt muted>Vale somente para o mês selecionado. Salvar uma categoria já cadastrada substitui seu limite.</Txt>
    {error ? <Txt style={{ color: colors.danger }}>{error}</Txt> : null}
    <Button title="Salvar limite" onPress={save} />
    <Button title="Cancelar" secondary onPress={close} />
    {budget && <TextAction danger onPress={() => setDeleting(true)}>Remover limite</TextAction>}
    {deleting && <>
      <Txt>Remover o limite deste mês?</Txt>
      <Button title="Confirmar remoção do limite" danger onPress={() => { removeBudget(month, category); close(); }} />
    </>}
  </Card>;
}

function GoalEditor({ goal, close }: { goal?: Goal; close: () => void }) {
  const { saveGoal, removeGoal, colors } = useFinance();
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? amountInput(goal.targetCents) : '');
  const [saved, setSaved] = useState(goal ? amountInput(goal.savedCents) : '0,00');
  const [error, setError] = useState(''), [deleting, setDeleting] = useState(false);

  function save() {
    const targetCents = parseMoney(target), savedCents = parseMoney(saved);
    if (!name.trim() || !targetCents || savedCents === null) {
      setError('Informe um nome, um objetivo maior que zero e um valor guardado válido.'); return;
    }
    saveGoal({ id: goal?.id ?? makeId(), name: name.trim(), targetCents, savedCents }); close();
  }

  return <Card>
    <Txt style={styles.section}>{goal ? 'Editar meta' : 'Nova meta'}</Txt>
    <Field label="Nome da meta" value={name} onChange={setName} placeholder="Reserva de emergência" />
    <Field label="Objetivo (R$)" value={target} onChange={setTarget} numeric placeholder="5.000,00" />
    <Field label="Total já guardado (R$)" value={saved} onChange={setSaved} numeric />
    <Txt muted>Informe o total guardado manualmente. Isso acompanha a meta, sem registrar uma despesa ou movimentar dinheiro.</Txt>
    {error ? <Txt style={{ color: colors.danger }}>{error}</Txt> : null}
    <Button title="Salvar meta" onPress={save} />
    <Button title="Cancelar" secondary onPress={close} />
    {goal && <TextAction danger onPress={() => setDeleting(true)}>Remover meta</TextAction>}
    {deleting && goal && <>
      <Txt>Remover esta meta? Seus movimentos serão preservados.</Txt>
      <Button title="Confirmar remoção da meta" danger onPress={() => { removeGoal(goal.id); close(); }} />
    </>}
  </Card>;
}

// Alterna entre limites do mês e metas globais com edição inline.
export function Planning() {
  const { month, budgets, goals, items, entries, colors } = useFinance();
  const formatMoney = useMoney();
  const [tab, setTab] = useState('limits');
  const [editor, setEditor] = useState<{ kind: 'budget'; value?: Budget } | { kind: 'goal'; value?: Goal } | null>(null);
  const totals = categoryTotals(items, entries, month);
  const currentBudgets = budgets.filter(b => b.month === month);

  return <Page>
    <View style={{ marginTop: 24 }}><Heading title="Planejamento" /></View>
    <MonthPicker />
    <Choices label="Área do planejamento" value={tab} onChange={value => { setTab(value); setEditor(null); }}
      options={[{ value: 'limits', label: 'Limites' }, { value: 'goals', label: 'Metas' }]} />
    {tab === 'limits' ? <>
      <Txt style={styles.section}>Limites do mês</Txt>
      <InlineNotice>Os limites consideram os gastos previstos, incluindo compromissos e parcelas. Contas sem valor ainda não entram na soma.</InlineNotice>
      {!currentBudgets.length && <Txt muted>Defina o quanto pretende gastar em cada categoria neste mês.</Txt>}
      {currentBudgets.map(budget => {
        const spent = totals[budget.category] ?? 0, remaining = budget.amountCents - spent;
        const warnColor = statusColors['Falta pagar'];
        return <View key={budget.category} style={{ gap: 10, borderBottomWidth: 1, borderColor: colors.border, paddingBottom: 14 }}>
          <View style={[styles.between, { flexWrap: 'wrap' }]}>
            <Txt style={{ fontSize: 17, fontWeight: '700' }}>{budget.category}</Txt>
            <TextAction onPress={() => setEditor({ kind: 'budget', value: budget })}>{`Editar ${budget.category}`}</TextAction>
          </View>
          <Txt muted>{formatMoney(spent)} de {formatMoney(budget.amountCents)}</Txt>
          <Meter value={spent} max={budget.amountCents} color={remaining < 0 ? warnColor : colors.accent} />
          <Txt style={{ fontSize: 13, color: remaining < 0 ? warnColor : colors.muted }}>
            {formatMoney(Math.abs(remaining))} {remaining < 0 ? 'acima do limite' : 'disponíveis no limite'}
          </Txt>
        </View>;
      })}
      <TextAction onPress={() => setEditor({ kind: 'budget' })}>+ Adicionar limite</TextAction>
      {editor?.kind === 'budget' && <BudgetEditor key={`${month}:${editor.value?.category ?? 'new'}`} budget={editor.value} close={() => setEditor(null)} />}
      <TextAction onPress={() => router.push('/commitments')}>Categorizar compromissos</TextAction>
      <TextAction onPress={() => router.push('/projection')}>Ver projeção dos compromissos</TextAction>
    </> : <>
      <Txt style={styles.section}>Suas metas</Txt>
      {!goals.length && <Txt muted>Crie uma meta e acompanhe quanto já conseguiu guardar. As metas continuam nos próximos meses.</Txt>}
      {goals.map(goal => <View key={goal.id} style={{ gap: 10, borderBottomWidth: 1, borderColor: colors.border, paddingBottom: 14 }}>
        <View style={[styles.between, { flexWrap: 'wrap' }]}>
          <Txt style={{ fontSize: 17, fontWeight: '700' }}>{goal.name}</Txt>
          <TextAction onPress={() => setEditor({ kind: 'goal', value: goal })}>{`Editar ${goal.name}`}</TextAction>
        </View>
        <Txt muted>{formatMoney(goal.savedCents)} de {formatMoney(goal.targetCents)}</Txt>
        <Meter value={goal.savedCents} max={goal.targetCents} />
        <Txt muted>{goal.savedCents >= goal.targetCents ? 'Meta alcançada!' : `Faltam ${formatMoney(goal.targetCents - goal.savedCents)}`}</Txt>
      </View>)}
      <TextAction onPress={() => setEditor({ kind: 'goal' })}>+ Adicionar meta</TextAction>
      {editor?.kind === 'goal' && <GoalEditor key={editor.value?.id ?? 'new'} goal={editor.value} close={() => setEditor(null)} />}
    </>}
  </Page>;
}
