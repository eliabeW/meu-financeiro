/**
 * Agrupa os compromissos cadastrados por cartão.
 * Os totais refletem os registros locais, sem conciliação com a fatura bancária.
 */

import { View } from 'react-native';
import { useFinance } from '../../core/store';
import { isScheduled, totals } from '../../core/model';
import { Card, CommitmentRow, Heading, MonthPicker, Page, Txt, styles, useMoney } from '../../components/ui';
import { BankIcon } from '../../components/BankIcon';

// Separa os cartões dos meios Boleto/Débito e calcula os totais por conta no mês selecionado.
export default function Invoices() {
  const { items, month } = useFinance();
  const formatMoney = useMoney();
  // Deduplica as contas e exclui os dois meios que não representam cartões nesta base.
  const cards = Array.from(new Set(items.map(i => i.account).filter(a => !['Boleto', 'Débito'].includes(a))));
  return <Page><View style={{ marginTop: 24 }}><Heading title="Faturas" subtitle="Compromissos agrupados por cartão" /></View><MonthPicker />
    <Txt muted>Somente valores cadastrados no app. Estes totais não substituem a fatura do banco.</Txt>
    {cards.map(account => {
      // Dentro de cada cartão, soma somente os compromissos previstos na competência selecionada.
      const rows = items.filter(i => i.account === account && isScheduled(i, month));
      const sums = totals(rows, month);
      return <Card key={account}><View style={styles.row}><BankIcon account={account} /><Txt style={styles.section}>{account}</Txt></View><Txt style={styles.amount}>{formatMoney(sums.total)}</Txt>
        <View style={styles.between}><Txt muted>Pago {formatMoney(sums.paid)}</Txt><Txt muted>Pendente {formatMoney(sums.pending)}</Txt></View>
        {sums.unknown > 0 && <Txt muted>{sums.unknown} valor(es) a informar.</Txt>}
        {rows.map(i => <CommitmentRow key={i.id} item={i} compact />)}
        {!rows.length && <Txt muted>Nenhum compromisso neste mês.</Txt>}
      </Card>;
    })}
    {!cards.length && <Card><Txt>Nenhum cartão ou meio de pagamento cadastrado ainda.</Txt><Txt muted>Cadastre um compromisso para acompanhar os totais por cartão.</Txt></Card>}
    <Card><Txt style={styles.section}>Importação de faturas</Txt><Txt muted>CSV, OFX e PDF serão adicionados em uma próxima etapa.</Txt></Card>
  </Page>;
}
