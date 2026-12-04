/**
 * Componentes reutilizáveis para movimentos manuais, categorias, limites e metas.
 * Respeita o tema ativo e a preferência de ocultação de valores.
 */

import { useState, type ReactNode } from 'react';
import { Pressable, Switch, TextInput, View } from 'react-native';
import { ArrowDownLeft, ArrowUpRight, ChevronRight } from 'lucide-react-native';
import { router } from 'expo-router';
import { useFinance } from '../core/store';
import { type Movement } from '../core/ledger';
import { statusColors } from '../theme/theme';
import { Txt, styles, useMoney } from './ui';

export const makeId = () => `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
export const amountInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

// Campo de texto padronizado com suporte a teclado numérico e estado desabilitado.
export function Field({ label, value, onChange, placeholder, numeric = false, disabled = false }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; numeric?: boolean; disabled?: boolean;
}) {
  const { colors } = useFinance();
  return <View style={{ gap: 8 }}>
    <Txt style={{ fontWeight: '600' }}>{label}</Txt>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} editable={!disabled}
      maxLength={200} keyboardType={numeric ? 'decimal-pad' : 'default'} placeholderTextColor={colors.muted}
      style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card, opacity: disabled ? 0.65 : 1 }]} />
  </View>;
}

// Grupo de botões selecionáveis para tipo de movimento, filtro ou categoria.
export function Choices<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: readonly { value: T; label: string }[]; label: string;
}) {
  const { colors, dark } = useFinance();
  return <View accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
    {options.map(option => <Pressable key={option.value} accessibilityRole="button" accessibilityLabel={option.label}
      accessibilityState={{ selected: value === option.value }} onPress={() => onChange(option.value)}
      style={{
        flexGrow: 1, paddingHorizontal: 13, paddingVertical: 12, minHeight: 44, borderRadius: 12, borderWidth: 1,
        borderColor: value === option.value ? colors.accent : colors.border,
        backgroundColor: value === option.value ? (dark ? colors.soft : '#D4F3F9') : colors.card,
      }}>
      <Txt style={{ textAlign: 'center', fontWeight: '600', color: value === option.value ? (dark ? colors.accent : colors.primary) : colors.muted }}>
        {option.label}
      </Txt>
    </Pressable>)}
  </View>;
}

// Linha com rótulo e interruptor acessível para confirmações e recorrência.
export function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useFinance();
  return <View style={[styles.between, { paddingVertical: 8 }]}>
    <View style={{ flex: 1 }}><Txt>{label}</Txt></View>
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ false: colors.border, true: colors.accent }} thumbColor="#FFFFFF" />
  </View>;
}

// Seletor expansível de categorias que evita poluir o formulário quando fechado.
export function CategoryPicker({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  const [open, setOpen] = useState(false);
  const { colors } = useFinance();
  return <View style={{ gap: 8 }}>
    <Txt style={{ fontWeight: '600' }}>Categoria</Txt>
    <Pressable accessibilityRole="button" accessibilityLabel={`Categoria: ${value}`} accessibilityState={{ expanded: open }}
      onPress={() => setOpen(!open)} style={[styles.input, styles.between, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <Txt>{value}</Txt>
      <ChevronRight color={colors.muted} size={18} />
    </Pressable>
    {open && <Choices label="Escolher categoria" value={value} options={[...new Set([...options, value])].map(v => ({ value: v, label: v }))}
      onChange={v => { onChange(v); setOpen(false); }} />}
  </View>;
}

// Ação textual discreta para atalhos e exclusões secundárias.
export function TextAction({ children, onPress, danger = false }: { children: string; onPress: () => void; danger?: boolean }) {
  const { colors, dark } = useFinance();
  return <Pressable accessibilityRole="button" accessibilityLabel={children} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', paddingVertical: 8 }}>
    <Txt style={{ color: danger ? colors.danger : dark ? colors.accent : colors.primary, fontWeight: '600' }}>{children}</Txt>
  </Pressable>;
}

// Barra de progresso horizontal usada em limites mensais e metas.
export function Meter({ value, max, color }: { value: number; max: number; color?: string }) {
  const { colors } = useFinance();
  return <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max, now: value }}
    style={{ height: 7, backgroundColor: colors.border, borderRadius: 5, overflow: 'hidden' }}>
    <View style={{ height: 7, width: `${Math.min(100, max > 0 ? value / max * 100 : 0)}%`, backgroundColor: color ?? colors.accent, borderRadius: 5 }} />
  </View>;
}

// Item de movimento (manual ou compromisso) que abre o formulário ou o detalhe correspondente.
export function MovementRow({ row, upcoming = false }: { row: Movement; upcoming?: boolean }) {
  const { colors } = useFinance();
  const formatMoney = useMoney();
  const income = row.type === 'income';
  const color = income && row.confirmed ? statusColors.Pago : colors.muted;
  const formattedDate = row.date ? row.date.split('-').reverse().slice(0, 2).join('/') : null;
  const status = row.confirmed ? (income ? 'Recebido' : 'Pago') : (income ? 'Previsto' : 'A pagar');

  function open() {
    if (row.source === 'commitment') router.push({ pathname: '/commitment/[id]', params: { id: row.id } });
    else router.push({ pathname: '/movement', params: { id: row.id } });
  }

  const amountLabel = row.amountKnown ? formatMoney(row.amountCents) : 'A informar';
  return <Pressable accessibilityRole="button" accessibilityLabel={`${row.description}, ${amountLabel}, ${status}`} onPress={open}
    style={{ paddingVertical: 16, borderBottomWidth: 1, borderColor: colors.border, gap: 7 }}>
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View style={{ padding: 9, backgroundColor: colors.card, borderRadius: 13 }}>
        {income ? <ArrowDownLeft size={20} color={color} /> : <ArrowUpRight size={20} color={colors.muted} />}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <View style={[styles.between, { flexWrap: 'wrap', gap: 6 }]}>
          <Txt style={{ fontSize: 16, fontWeight: '700', flexShrink: 1 }}>{row.description}</Txt>
          <Txt style={{ fontSize: 16, fontWeight: '700', color: income && row.confirmed ? statusColors.Pago : colors.text }}>
            {row.amountKnown ? `${!upcoming && income ? '+ ' : ''}${formatMoney(row.amountCents)}` : 'A informar'}
          </Txt>
        </View>
        <Txt muted style={{ fontSize: 12 }}>
          {upcoming ? (formattedDate ? `Vence em ${formattedDate}` : 'Vencimento a informar') : `${row.category}${row.account ? ` · ${row.account}` : ''}`}
          {row.installment ? ` · Parcela ${row.installment}` : ''}
        </Txt>
        {!upcoming && <Txt muted style={{ fontSize: 12 }}>
          {status}{formattedDate ? ` · ${formattedDate}` : row.confirmed ? ' · Data não informada' : ' · Sem vencimento'}
        </Txt>}
      </View>
      <ChevronRight size={16} color={colors.muted} style={{ marginTop: 4 }} />
    </View>
  </Pressable>;
}

// Aviso discreto com barra lateral para orientações contextuais.
export function InlineNotice({ children }: { children: ReactNode }) {
  const { colors } = useFinance();
  return <View style={{ borderLeftWidth: 3, borderColor: colors.accent, paddingLeft: 12 }}>
    <Txt muted style={{ fontSize: 13, lineHeight: 19 }}>{children}</Txt>
  </View>;
}
