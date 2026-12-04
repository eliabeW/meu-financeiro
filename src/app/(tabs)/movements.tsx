/**
 * Lista unificada de entradas, gastos avulsos e compromissos previstos no mês.
 */

import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useFinance } from '../../core/store';
import { monthlyLedger } from '../../core/ledger';
import { Button, Heading, MonthPicker, Page, Txt } from '../../components/ui';
import { Choices, Field, MovementRow } from '../../components/ledger-ui';

// Filtra por tipo e texto sem alterar os dados armazenados, separando confirmados e previstos.
export default function Movements() {
  const { items, entries, month } = useFinance();
  const [filter, setFilter] = useState('all'), [query, setQuery] = useState('');
  const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const rows = monthlyLedger(items, entries, month).filter(row =>
    (filter === 'all' || row.type === filter) && normalize(`${row.description} ${row.category} ${row.account}`).includes(normalize(query)),
  );
  const confirmed = rows.filter(row => row.confirmed), pending = rows.filter(row => !row.confirmed);

  return <Page>
    <View style={{ marginTop: 24 }}><Heading title="Movimentos" /></View>
    <MonthPicker />
    <Choices label="Filtrar movimentos" value={filter} onChange={setFilter}
      options={[{ value: 'all', label: 'Todos' }, { value: 'income', label: 'Entradas' }, { value: 'expense', label: 'Gastos' }]} />
    <Field label="Buscar movimento" value={query} onChange={setQuery} placeholder="Descrição, categoria ou meio…" />
    <Button title="+ Registrar movimento" onPress={() => router.push('/movement')} />
    {confirmed.length > 0 && <View>
      <Txt muted style={{ fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>CONFIRMADOS</Txt>
      {confirmed.map(row => <MovementRow key={`${row.source}:${row.id}`} row={row} />)}
    </View>}
    {pending.length > 0 && <View>
      <Txt muted style={{ fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>PREVISTOS E A PAGAR</Txt>
      {pending.map(row => <MovementRow key={`${row.source}:${row.id}`} row={row} />)}
    </View>}
    {!rows.length && <Txt muted>Nenhum movimento encontrado neste mês. Registre uma entrada ou um gasto para começar.</Txt>}
  </Page>;
}
