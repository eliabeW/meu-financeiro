/**
 * Início do mês selecionado: sobra prevista, entradas, gastos, lembretes e próximas contas.
 */

import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useFinance } from '../../core/store';
import { dueDate, isScheduled, paymentStatus, todayISO } from '../../core/model';
import { financialSummary, monthlyLedger } from '../../core/ledger';
import { Button, Card, Heading, Icon, MonthPicker, Page, Txt, styles, useMoney } from '../../components/ui';
import { InlineNotice, MovementRow, TextAction } from '../../components/ledger-ui';

// Deriva sobra prevista, lembretes de vencimento e próximas contas do mês selecionado.
export default function Overview() {
  const { items, entries, month, colors, name, hidden, toggleHidden } = useFinance();
  const formatMoney = useMoney();
  const summary = financialSummary(items, entries, month);
  const upcoming = monthlyLedger(items, entries, month)
    .filter(row => row.type === 'expense' && !row.confirmed)
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  const pendingCommitments = items.filter(i => isScheduled(i, month) && !i.payments[month]);
  const overdue = pendingCommitments.filter(i => paymentStatus(i, month) === 'Atrasado');
  const today = todayISO();
  const soon = pendingCommitments.filter(i => {
    const due = dueDate(i, month);
    if (!due || due < today) return false;
    return (Date.parse(due) - Date.parse(today)) / 86400000 <= 7;
  });

  return <Page>
    <View style={[styles.row, { marginTop: 24 }]}><Icon name="wallet-outline" /><Txt style={{ fontSize: 18, fontWeight: '800' }}>Meu Financeiro</Txt></View>
    <Heading title={name ? `Olá, ${name}` : 'Olá'} subtitle="Seu mês, sob controle." />
    <MonthPicker />
    <Card>
      <View style={styles.between}>
        <View style={styles.row}><Icon name="calendar-outline" /><Txt muted>Sobra prevista no mês</Txt></View>
        <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Mostrar valores' : 'Ocultar valores'} accessibilityState={{ selected: hidden }}
          onPress={toggleHidden} style={{ padding: 6 }}>
          <Icon name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
        </Pressable>
      </View>
      <Txt style={[styles.amount, { color: summary.remaining < 0 && !hidden ? colors.danger : colors.text }]}>{formatMoney(summary.remaining)}</Txt>
      <Txt muted style={{ fontSize: 12 }}>Entradas previstas menos gastos previstos</Txt>
      <View style={{ height: 1, backgroundColor: colors.border }} />
      <View style={[styles.between, { flexWrap: 'wrap' }]}>
        <View style={{ gap: 6 }}><Txt muted>Entradas</Txt><Txt style={styles.value}>{formatMoney(summary.income)}</Txt></View>
        <View style={{ gap: 6 }}><Txt muted>Gastos</Txt><Txt style={styles.value}>{formatMoney(summary.expenses)}</Txt></View>
      </View>
    </Card>
    {summary.income === 0 && <InlineNotice>Adicione suas entradas do mês para acompanhar a sobra prevista.</InlineNotice>}
    {summary.unknown > 0 && <InlineNotice>{summary.unknown} compromisso(s) com valor a informar. A sobra prevista pode diminuir quando os valores forem preenchidos.</InlineNotice>}
    {(overdue.length > 0 || soon.length > 0) && <Card>
      <View style={styles.row}><Icon name="notifications-outline" /><Txt style={styles.section}>Lembretes do mês</Txt></View>
      {overdue.length > 0 && <Txt>{overdue.length} pagamento(s) com vencimento passado.</Txt>}
      {soon.map(i => <Txt key={i.id}>{i.description}: vence em {dueDate(i, month)?.slice(8)}/{month.slice(5)}.</Txt>)}
    </Card>}
    <Button title="+ Registrar movimento" onPress={() => router.push('/movement')} />
    <View style={[styles.between, { flexWrap: 'wrap' }]}>
      <Txt style={styles.section}>Próximas contas</Txt>
      <TextAction onPress={() => router.push('/movements')}>Ver todas</TextAction>
    </View>
    <View>
      {upcoming.slice(0, 3).map(row => <MovementRow key={`${row.source}:${row.id}`} row={row} upcoming />)}
      {!upcoming.length && <Txt muted>Nenhuma conta pendente neste mês.</Txt>}
    </View>
    <TextAction onPress={() => router.push('/commitments')}>Gerenciar compromissos e parcelas</TextAction>
    <TextAction onPress={() => router.push('/invoices')}>Faturas por cartão</TextAction>
    <Txt muted style={{ fontSize: 12 }}>A sobra é uma previsão do mês, não o saldo da sua conta bancária.</Txt>
  </Page>;
}
