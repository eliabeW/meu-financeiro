/**
 * Detalhes de um compromisso identificado pela rota.
 * A confirmação de pagamento fica vinculada ao mês selecionado.
 */

import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useFinance } from '../../core/store';
import { amountFor, dueDate, finalMonth, installmentNumber, isScheduled, kindLabel, monthLabel, paidCount, paymentStatus, rateFor, shiftMonth } from '../../core/model';
import { Badge, Button, Card, Heading, MonthPicker, Page, Progress, Txt, styles, useMoney } from '../../components/ui';
import { BankIcon } from '../../components/BankIcon';

// Localiza o item, calcula o resumo e monta histórico e confirmação de pagamento por mês.
export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, month, toggle, remove } = useFinance();
  const formatMoney = useMoney();
  // A confirmação pertence a uma competência: trocar o mês não deve confirmar outro pagamento.
  const [confirmMonth, setConfirmMonth] = useState<string | null>(null);
  // Exclusão também exige uma segunda confirmação antes de alterar o banco.
  const [confirmDelete, setConfirmDelete] = useState(false);
  const item = items.find(i => i.id === id);
  if (!item) return <Page><Heading title="Compromisso não encontrado" /></Page>;
  const active = isScheduled(item, month);
  const rate = rateFor(item, month);
  const remaining = item.totalInstallments - paidCount(item);
  const end = finalMonth(item);
  const due = dueDate(item, month);
  const paid = !!item.payments[month];
  // Une todos os meses pagos com uma janela de seis meses ao redor da seleção, sem duplicatas.
  const history = Array.from(new Set([...Object.keys(item.payments), ...Array.from({ length: 6 }, (_, n) => shiftMonth(month, n - 2))]))
    .filter(m => isScheduled(item, m)).sort();
  // Apresentação: resumo, edição, confirmação do mês e histórico de parcelas.
  return <Page><View style={styles.row}><BankIcon account={item.account} /><View style={{ flex: 1 }}><Heading title={item.description} subtitle={`${item.account} · ${kindLabel[item.kind]}`} /></View></View><MonthPicker />
    <Card><Txt muted>Valor {item.kind === 'installment' ? 'da parcela' : 'mensal'}</Txt>
      <Txt style={styles.amount}>{active ? (rate.amountKnown || paid ? formatMoney(amountFor(item, month)) : 'A informar') : 'Sem parcela'}</Txt>
      {active && item.kind === 'installment' && <Txt style={{ fontWeight: '700' }}>Parcela do mês: {installmentNumber(item, month)}/{item.totalInstallments}</Txt>}
      {item.kind === 'installment' && <><Progress item={item} /><View style={styles.between}><Txt muted>Parcelas não pagas</Txt><Txt style={styles.value}>{remaining}</Txt></View>
        <Txt muted>Última parcela prevista: {end ? monthLabel(end) : '—'}. O cronograma não comprova pagamento.</Txt></>}
    </Card>
    <Button title="Editar compromisso" secondary onPress={() => router.push({ pathname: '/edit/[id]', params: { id: item.id } })} />
    {active && <><Txt style={styles.section}>Pagamento do mês</Txt><Card><View style={styles.between}><Txt>{monthLabel(month)}</Txt><Badge status={paymentStatus(item, month)} /></View>
      <Txt muted>{due ? `Vencimento: ${due.split('-').reverse().join('/')}` : 'Vencimento não informado. Edite para cadastrar.'}</Txt>
      {paid && <Txt muted>{item.payments[month].paidAt ? `Registrado em ${item.payments[month].paidAt!.split('-').reverse().join('/')}` : 'Pagamento informado na base inicial; data não disponível.'}</Txt>}
    </Card>
      {confirmMonth === month ? <Card><Txt>{paid ? 'Desfazer o pagamento de' : 'Confirmar o pagamento de'} {monthLabel(month)}?</Txt><Button title="Confirmar" onPress={() => { toggle(item.id); setConfirmMonth(null); }} /><Button title="Cancelar" secondary onPress={() => setConfirmMonth(null)} /></Card>
        : <Button title={paid ? 'Desfazer pagamento' : 'Registrar pagamento'} secondary={paid} disabled={!rate.amountKnown && !paid} onPress={() => setConfirmMonth(month)} />}
      {!rate.amountKnown && !paid && <Txt muted>Informe o valor em “Editar compromisso” antes de registrar o pagamento.</Txt>}
    </>}
    <Txt style={styles.section}>Histórico e próximas parcelas</Txt>
    {history.map(m => <Card key={m}><View style={styles.between}><Txt>{monthLabel(m)}</Txt><Badge status={paymentStatus(item, m)} /></View>{item.kind === 'installment' && <Txt>Parcela {installmentNumber(item, m)}/{item.totalInstallments}</Txt>}<Txt muted>{rateFor(item, m).amountKnown || item.payments[m] ? formatMoney(amountFor(item, m)) : 'Valor a informar'}</Txt></Card>)}
    <Txt muted>Selecione outro mês para registrar ou revisar o pagamento correspondente. Meses sem confirmação continuam pendentes.</Txt>
    <Txt style={styles.section}>Excluir compromisso</Txt>
    {confirmDelete ? <Card><Txt>Excluir “{item.description}” ({item.account})?</Txt><Txt muted>O histórico de pagamentos deste compromisso também será removido. A ação não pode ser desfeita.</Txt>
      <Button title="Excluir definitivamente" danger onPress={() => { remove(item.id); router.back(); }} />
      <Button title="Cancelar" secondary onPress={() => setConfirmDelete(false)} />
    </Card> : <Button title="Excluir compromisso" secondary onPress={() => setConfirmDelete(true)} />}
  </Page>;
}
