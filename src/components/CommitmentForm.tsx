/**
 * Formulário compartilhado por cadastro e edição.
 * Na edição, preserva o cronograma e os pagamentos; altera valor e vencimento com vigência mensal.
 */

import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useFinance } from '../core/store';
import { type Commitment, kindLabel, monthLabel, rateFor, validItems } from '../core/model';
import { expenseCategories } from '../core/ledger';
import { Button, Card, Page, Txt, styles } from './ui';
import { CategoryPicker } from './ledger-ui';

// Inicializa os campos para cadastro ou edição e envia apenas compromissos válidos ao estado.
export function CommitmentForm({ item }: { item?: Commitment }) {
  const { colors, month, add, update } = useFinance();
  // Uma edição anterior ao início do compromisso deve vigorar apenas a partir do próprio início.
  const effectiveMonth = item && month < item.startMonth ? item.startMonth : month;
  const rate = item ? rateFor(item, effectiveMonth) : null;
  // Campos locais só entram no estado compartilhado depois de salvar e validar.
  const [description, setDescription] = useState(item?.description ?? '');
  const [account, setAccount] = useState(item?.account ?? '');
  const [category, setCategory] = useState(item?.category ?? 'Outros');
  const [amount, setAmount] = useState(rate?.amountKnown ? (rate.amountCents / 100).toFixed(2).replace('.', ',') : '');
  const [due, setDue] = useState(rate?.dueDay?.toString() ?? '');
  const [kind, setKind] = useState<Commitment['kind']>(item?.kind ?? 'installment');
  const [paid, setPaid] = useState('0');
  const [total, setTotal] = useState('');
  const [error, setError] = useState('');

  // Fábrica visual de campos: mantém rótulos acessíveis, teclado e cores consistentes.
  const input = (label: string, value: string, change: (v: string) => void, numeric = false) => (
    <View style={{ gap: 8 }}><Txt>{label}</Txt><TextInput accessibilityLabel={label} value={value} onChangeText={change}
      keyboardType={numeric ? 'decimal-pad' : 'default'} placeholderTextColor={colors.muted}
      style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card }]} /></View>
  );

  // Valida a entrada, converte reais para centavos e cria ou atualiza a vigência sem reescrever pagamentos.
  function save() {
    const text = amount.trim();
    // Campo vazio representa valor desconhecido; zero digitado é um valor conhecido.
    const amountKnown = text !== '';
    const cents = amountKnown ? Math.round(Number(text.replace(',', '.')) * 100) : 0;
    const p = Number(paid), t = Number(total);
    if (!description.trim() || !account.trim() || (amountKnown && (!/^\d+(,\d{1,2})?$/.test(text) || !Number.isSafeInteger(cents) || cents < 0))) {
      setError('Informe nome, cartão/meio e um valor como 110,72. Deixe o valor vazio quando ainda não souber.'); return;
    }
    if (due && (!/^\d{1,2}$/.test(due) || Number(due) < 1 || Number(due) > 31)) {
      setError('O dia de vencimento deve estar entre 1 e 31, ou ficar vazio.'); return;
    }
    if (!item && kind === 'installment' && (!/^\d+$/.test(paid) || !/^\d+$/.test(total) || !Number.isSafeInteger(p) || !Number.isSafeInteger(t) || t < 1 || p >= t)) {
      setError('O total de parcelas deve ser maior que a quantidade paga antes deste mês.'); return;
    }
    const nextRate = { amountCents: cents, amountKnown, dueDay: due ? Number(due) : null };
    // Na edição, adiciona a vigência escolhida sem apagar alterações futuras nem pagamentos.
    const next: Commitment = item ? {
      ...item, description: description.trim(), account: account.trim(), category, rates: { ...item.rates, [effectiveMonth]: nextRate },
    } : {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, description: description.trim(), account: account.trim(),
      kind, category, startMonth: effectiveMonth, totalInstallments: kind === 'installment' ? t : 0,
      paidBeforeStart: kind === 'installment' ? p : 0, rates: { [effectiveMonth]: nextRate }, payments: {},
    };
    // A validação de domínio também confere os limites do cronograma antes de aceitar o cadastro.
    if (!validItems([next])) { setError('Confira os dados. O cronograma precisa terminar até dezembro de 2100.'); return; }
    if (item) update(next); else add(next);
    router.back();
  }

  // Apresentação: identificação, valor/vencimento, cronograma e ação de salvar.
  return <Page>
    <Txt muted>{item ? 'Alterações de valor e vencimento valem a partir de' : 'Primeiro mês de acompanhamento:'} {monthLabel(effectiveMonth)}.</Txt>
    {input('Descrição', description, setDescription)}
    {input('Cartão ou meio de pagamento', account, setAccount)}
    <CategoryPicker value={category} options={expenseCategories} onChange={setCategory} />
    {input('Valor mensal / parcela (R$) — ex.: 110,72', amount, setAmount, true)}
    <Txt muted>Valor vazio significa “a informar”. Pagamentos já registrados preservam o valor confirmado. Alterações posteriores já cadastradas continuam válidas.</Txt>
    {input('Dia de vencimento (opcional)', due, setDue, true)}
    <Txt muted>Em meses curtos, os dias 29, 30 e 31 usam o último dia do mês.</Txt>
    {!item ? <>
      <Txt>Tipo de compromisso</Txt><View style={{ gap: 8 }}>
        {(['installment', 'recurring', 'monthly'] as const).map(k => <Pressable key={k} accessibilityRole="radio" accessibilityLabel={kindLabel[k]} aria-checked={kind === k}
          onPress={() => setKind(k)} style={[styles.button, { backgroundColor: kind === k ? colors.primary : colors.card }]}>
          <Txt style={{ color: kind === k ? '#FFFFFF' : colors.text }}>{kindLabel[k]}</Txt>
        </Pressable>)}
      </View>
      {kind === 'installment' && <Card>{input('Parcelas pagas antes deste mês', paid, setPaid, true)}{input('Total de parcelas', total, setTotal, true)}<Txt muted>A próxima parcela entra no mês selecionado. Pagamentos dos meses acompanhados serão registrados separadamente.</Txt></Card>}
    </> : <Card><Txt>{kindLabel[item.kind]}</Txt><Txt muted>O cronograma e os pagamentos são preservados. Você está editando nome, cartão/meio, valor e vencimento.</Txt></Card>}
    {error ? <Txt style={{ color: colors.danger }}>{error}</Txt> : null}
    <Button title={item ? 'Salvar alterações' : 'Salvar compromisso'} onPress={save} />
  </Page>;
}
