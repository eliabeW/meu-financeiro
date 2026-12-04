/**
 * Componentes visuais reutilizados pelas telas.
 * Cores vêm do estado compartilhado; cálculos financeiros permanecem em core/model.ts.
 */

import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { Bell, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Circle, CircleDot, Clock3, CreditCard, Ellipsis, Eye, EyeOff, House, List, Moon, Repeat2, Smartphone, Sun, WalletCards, type LucideIcon } from 'lucide-react-native';
import { router } from 'expo-router';
import { useFinance } from '../core/store';
import { type Commitment, amountFor, dueDate, installmentNumber, kindLabel, money, monthLabel, paidCount, paymentStatus, rateFor, shiftMonth, todayISO, validMonth } from '../core/model';
import { statusColors } from '../theme/theme';
import { BankIcon } from './BankIcon';

// Estilos compartilhados: medidas e tipografia; as cores variam conforme o tema ativo.
export const styles = StyleSheet.create({
  page: { padding: 22, paddingBottom: 38, gap: 20 },
  title: { fontSize: 29, fontWeight: '800', letterSpacing: -0.8 },
  subtitle: { fontSize: 15, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  card: { padding: 20, borderRadius: 22, borderWidth: 1, gap: 16 },
  // A altura acompanha as métricas nativas da fonte, inclusive com ampliação de acessibilidade.
  label: { fontSize: 14 },
  section: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4 },
  amount: { fontSize: 36, fontWeight: '800', letterSpacing: -1.2 },
  value: { fontSize: 20, fontWeight: '700' },
  button: { minHeight: 52, borderRadius: 16, padding: 14, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 9 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 15, paddingVertical: 14, fontSize: 16 },
});

// Área rolável padrão com espaçamento, fundo do tema e tratamento de toques com teclado aberto.
export function Page({ children }: { children: ReactNode }) {
  const { colors } = useFinance();
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}

// Texto padronizado com cor normal ou secundária e possibilidade de estilos adicionais.
export function Txt({ children, muted = false, style }: { children: ReactNode; muted?: boolean; style?: StyleProp<TextStyle> }) {
  const { colors } = useFinance();
  return <Text style={[styles.label, { color: muted ? colors.muted : colors.text }, style]}>{children}</Text>;
}

// Formata valores conforme a preferência de privacidade; o mesmo olho aparece no Resumo e em Mais.
export function useMoney() {
  const { hidden } = useFinance();
  return (cents: number) => hidden ? 'R$ ••••' : money(cents);
}

// Contêiner visual que aplica fundo, borda e espaçamento comuns aos cartões.
export function Card({ children }: { children: ReactNode }) {
  const { colors } = useFinance();
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>{children}</View>;
}

// Agrupa título e subtítulo opcional com a hierarquia visual do aplicativo.
export function Heading({ title, subtitle }: { title: string; subtitle?: string }) {
  return <View style={{ gap: 6 }}><Txt style={styles.title}>{title}</Txt>{subtitle ? <Txt muted style={styles.subtitle}>{subtitle}</Txt> : null}</View>;
}

// Mapeia nomes semânticos já usados nas telas para componentes Lucide.
const iconSet = {
  'wallet-outline': WalletCards, 'calendar-outline': CalendarDays, 'checkmark-circle-outline': CheckCircle2,
  'time-outline': Clock3, 'notifications-outline': Bell, 'card-outline': CreditCard, 'repeat-outline': Repeat2,
  'chevron-back': ChevronLeft, 'chevron-forward': ChevronRight, 'sunny-outline': Sun, 'moon-outline': Moon,
  'phone-portrait-outline': Smartphone, 'radio-button-on': CircleDot, 'radio-button-off': Circle,
  'home-outline': House, 'ellipsis-horizontal': Ellipsis, 'eye-outline': Eye, 'eye-off-outline': EyeOff, 'list-outline': List,
} satisfies Record<string, LucideIcon>;

// Resolve o nome semântico para um ícone Lucide e aplica tamanho e cor do tema.
export function Icon({ name, color, size = 24 }: { name: keyof typeof iconSet; color?: string; size?: number }) {
  const { colors } = useFinance();
  const Component = iconSet[name];
  return <Component color={color ?? colors.accent} size={size} strokeWidth={1.8} />;
}

// Botão acessível com variantes principal/secundária/Perigo e indicação de pressionado ou desabilitado.
export function Button({ title, onPress, secondary = false, danger = false, disabled = false }: { title: string; onPress: () => void; secondary?: boolean; danger?: boolean; disabled?: boolean }) {
  const { colors } = useFinance();
  const background = danger ? colors.danger : secondary ? colors.soft : colors.primary;
  return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, { backgroundColor: background, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }]}>
    <Text style={{ color: danger || !secondary ? '#FFFFFF' : colors.text, fontSize: 16, fontWeight: '700' }}>{title}</Text>
  </Pressable>;
}

// Exibe o status financeiro com texto e cor semântica, sem depender apenas da cor.
export function Badge({ status }: { status: keyof typeof statusColors }) {
  const color = statusColors[status];
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 9, borderRadius: 9, backgroundColor: color + '20' }}>
    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} /><Txt style={{ fontSize: 12, fontWeight: '600' }}>{status}</Txt>
  </View>;
}

// Mostra a proporção de parcelas confirmadas, limitada visualmente a 100%.
export function Progress({ item }: { item: Commitment }) {
  const { colors } = useFinance();
  const count = paidCount(item);
  const width: `${number}%` = `${item.totalInstallments ? Math.min(1, count / item.totalInstallments) * 100 : 0}%`;
  return <View style={{ gap: 9 }}>
    <View style={{ height: 7, borderRadius: 7, backgroundColor: colors.border, overflow: 'hidden' }}><View style={{ height: 7, borderRadius: 7, backgroundColor: colors.accent, width }} /></View>
    <Txt muted style={{ fontSize: 12 }}>{count} de {item.totalInstallments} parcelas pagas</Txt>
  </View>;
}

// Altera o mês compartilhado, respeita os limites e permite voltar ao mês atual tocando no rótulo.
export function MonthPicker() {
  const { month, setMonth, colors } = useFinance();
  // Só persiste a mudança se o mês de destino estiver dentro do intervalo aceito.
  const move = (delta: number) => { const next = shiftMonth(month, delta); if (validMonth(next)) setMonth(next); };
  return <View style={[styles.between, { backgroundColor: colors.card, borderRadius: 16, padding: 4, borderWidth: 1, borderColor: colors.border }]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" disabled={!validMonth(shiftMonth(month, -1))} onPress={() => move(-1)} style={{ padding: 13 }}><Icon name="chevron-back" size={20} /></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Ir para o mês atual" onPress={() => setMonth(todayISO().slice(0, 7))}><Txt style={{ fontWeight: '700', textTransform: 'capitalize' }}>{monthLabel(month)}</Txt></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" disabled={!validMonth(shiftMonth(month, 1))} onPress={() => move(1)} style={{ padding: 13 }}><Icon name="chevron-forward" size={20} /></Pressable>
  </View>;
}

// Resumo clicável do compromisso no mês selecionado; a versão compacta oculta detalhes secundários.
export function CommitmentRow({ item, compact = false }: { item: Commitment; compact?: boolean }) {
  const { month } = useFinance();
  const formatMoney = useMoney();
  const due = dueDate(item, month);
  const rate = rateFor(item, month);
  const installment = installmentNumber(item, month);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${item.description}, ${item.account}`} onPress={() => router.push({ pathname: '/commitment/[id]', params: { id: item.id } })}>
    <Card>
      <View style={styles.row}><BankIcon account={item.account} /><View style={{ flex: 1, gap: 5 }}>
        <Txt style={{ fontSize: 17, fontWeight: '700' }}>{item.description}</Txt><Txt muted>{item.account}{compact ? '' : ` · ${kindLabel[item.kind]}`}</Txt>
      </View><Icon name="chevron-forward" size={18} /></View>
      <View style={[styles.between, { flexWrap: 'wrap' }]}><Txt style={styles.value}>{rate.amountKnown || item.payments[month] ? formatMoney(amountFor(item, month)) : 'A informar'}</Txt><Badge status={paymentStatus(item, month)} /></View>
      {installment !== null && <Txt style={{ fontWeight: '700' }}>Parcela do mês: {installment}/{item.totalInstallments}</Txt>}
      {!compact && <Txt muted>{due ? `Vencimento: ${due.slice(8)}/${due.slice(5, 7)}` : 'Vencimento não informado'}</Txt>}
      {!compact && item.kind === 'installment' && <Progress item={item} />}
    </Card>
  </Pressable>;
}
