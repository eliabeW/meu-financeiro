import { View } from 'react-native';
import { useFinance } from '../core/store';
import { finalMonth, isScheduled, monthLabel, shiftMonth, totals, validMonth } from '../core/model';
import { Card, Heading, MonthPicker, Page, Txt, styles, useMoney } from '../components/ui';
export default function Projection() {
  const { items, month, colors } = useFinance();
  const formatMoney = useMoney();
  // Gera até 12 meses válidos, separando parcelados dos demais tipos.
  const rows = Array.from({ length: 12 }, (_, i) => shiftMonth(month, i)).filter(validMonth).map(m => ({ month: m,
    all: totals(items, m), installments: totals(items.filter(i => i.kind === 'installment'), m).total }));
  // Todas as barras usam o maior total como escala; mínimo 1 evita divisão por zero.
  const max = Math.max(1, ...rows.map(r => r.all.total));
  // Lista parcelamentos que ainda terminam no mês selecionado ou depois dele, inclusive os futuros.
  const installmentItems = items.filter(i => i.kind === 'installment' && finalMonth(i)! >= month);
  return <Page><Heading title="Próximos meses" subtitle="Projeção dos compromissos cadastrados" /><MonthPicker />
    <Txt muted>Parcelados encerram no fim do cronograma. Recorrentes e mensais repetem o último valor informado. Valores ainda desconhecidos ficam fora da soma.</Txt>
    <View style={styles.row}><View style={{ width: 10, height: 10, backgroundColor: colors.accent }} /><Txt muted>Parcelados</Txt><View style={{ width: 10, height: 10, backgroundColor: colors.primary }} /><Txt muted>Recorrentes / mensais</Txt></View>
    {rows.map(row => <Card key={row.month}><View style={styles.between}><Txt style={{ fontWeight: '700', textTransform: 'capitalize' }}>{monthLabel(row.month)}</Txt><Txt style={{ fontWeight: '700' }}>{formatMoney(row.all.total)}</Txt></View>
      <View style={{ height: 10, flexDirection: 'row', backgroundColor: colors.border, borderRadius: 6, overflow: 'hidden' }}>
        <View style={{ height: 10, width: `${row.installments / max * 100}%`, backgroundColor: colors.accent }} />
        <View style={{ height: 10, width: `${(row.all.total - row.installments) / max * 100}%`, backgroundColor: colors.primary }} />
      </View><Txt muted>Parcelados: {formatMoney(row.installments)} · Outros: {formatMoney(row.all.total - row.installments)}</Txt>
      {row.all.unknown > 0 && <Txt muted>{row.all.unknown} valor(es) a informar.</Txt>}
    </Card>)}
    <Txt style={styles.section}>Término dos parcelamentos</Txt>
    {installmentItems.map(i => <Card key={i.id}><Txt style={{ fontWeight: '700' }}>{i.description} · {i.account}</Txt><Txt muted>{monthLabel(finalMonth(i)!)}{!isScheduled(i, month) ? ' · início futuro' : ''}</Txt></Card>)}
    {!installmentItems.length && <Txt muted>Nenhum parcelamento futuro cadastrado.</Txt>}
  </Page>;
}
