/**
 * Resumo do mês selecionado: totais, vencimentos próximos e pagamentos pendentes.
 */

import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useFinance } from '../../core/store';
import { dueDate, isScheduled, paymentStatus, todayISO, totals } from '../../core/model';
import { Button, Card, CommitmentRow, Heading, Icon, MonthPicker, Page, Txt, styles, useMoney } from '../../components/ui';
import { statusColors } from '../../theme/theme';

// Deriva indicadores do mês e apresenta lembretes e a lista de pendências.
export default function Overview() {
  const { items, month, colors, name, hidden, toggleHidden } = useFinance();
  // O mesmo formatador oculta totais e linhas quando a privacidade está ativa.
  const formatMoney = useMoney();
  // Deriva os dados da competência selecionada, sem carregar cobranças encerradas ou futuras.
  const active = items.filter(i => isScheduled(i, month));
  const sums = totals(items, month);
  // Ordena pelo vencimento; a sentinela 9999 deixa datas desconhecidas no fim.
  const pending = active.filter(i => !i.payments[month]).sort((a, b) => (dueDate(a, month) ?? '9999').localeCompare(dueDate(b, month) ?? '9999'));
  const overdue = pending.filter(i => paymentStatus(i, month) === 'Atrasado');
  const today = todayISO();
  // Lembretes consideram hoje até os próximos sete dias, apenas entre as pendências deste mês.
  const soon = pending.filter(i => { const due = dueDate(i, month); if (!due || due < today) return false; return (Date.parse(due) - Date.parse(today)) / 86400000 <= 7; });
  // Montagem visual: cabeçalho, totais, alertas, projeção e lista de pagamentos pendentes.
  return <Page>
    <View style={[styles.row, { marginTop: 24 }]}><Icon name="wallet-outline" /><Txt style={{ fontSize: 18, fontWeight: '800' }}>Meu Financeiro</Txt></View>
    <Heading title={name ? `Olá, ${name}` : 'Olá'} subtitle="Seu mês, sob controle." /><MonthPicker />
    <Card><View style={styles.between}>
      <View style={styles.row}><Icon name="calendar-outline" /><Txt muted>Previsto no mês</Txt></View>
      <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Mostrar valores' : 'Ocultar valores'} accessibilityState={{ selected: hidden }} onPress={toggleHidden} style={{ padding: 6 }}>
        <Icon name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
      </Pressable>
    </View><Txt style={styles.amount}>{formatMoney(sums.total)}</Txt>
      <View style={{ height: 1, backgroundColor: colors.border }} />
      <View style={[styles.between, { flexWrap: 'wrap' }]}><View style={{ gap: 8 }}><View style={styles.row}><Icon name="checkmark-circle-outline" color={statusColors.Pago} size={18} /><Txt muted>Pago</Txt></View><Txt style={styles.value}>{formatMoney(sums.paid)}</Txt></View>
        <View style={{ gap: 8 }}><View style={styles.row}><Icon name="time-outline" color={statusColors['Falta pagar']} size={18} /><Txt muted>Pendente</Txt></View><Txt style={styles.value}>{formatMoney(sums.pending)}</Txt></View></View>
    </Card>
    {sums.unknown > 0 && <Card><Txt>{sums.unknown} compromisso(s) sem valor informado. O total pode aumentar; edite o compromisso para informar.</Txt></Card>}
    {(overdue.length > 0 || soon.length > 0) && <Card><View style={styles.row}><Icon name="notifications-outline" /><Txt style={styles.section}>Lembretes do mês</Txt></View>
      {overdue.length > 0 && <Txt>{overdue.length} pagamento(s) com vencimento passado.</Txt>}
      {soon.map(i => <Txt key={i.id}>{i.description}: vence em {dueDate(i, month)?.slice(8)}/{month.slice(5)}.</Txt>)}
    </Card>}
    <Button title="Ver projeção dos próximos meses" secondary onPress={() => router.push('/projection')} />
    <View style={styles.between}><Txt style={styles.section}>Pagamentos pendentes</Txt><Txt muted>{pending.length} itens</Txt></View>
    {pending.length ? pending.map(i => <CommitmentRow key={i.id} item={i} compact />) : <Card><Txt>{active.length ? 'Tudo pago neste mês!' : 'Nenhum compromisso previsto neste mês.'}</Txt></Card>}
    <Button title="Adicionar compromisso" onPress={() => router.push('/new')} />
  </Page>;
}
