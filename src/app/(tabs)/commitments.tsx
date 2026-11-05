/**
 * Lista de compromissos com busca, filtros por tipo e inclusão opcional de outros meses.
 */

import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useFinance } from '../../core/store';
import { isScheduled } from '../../core/model';
import { Button, Card, CommitmentRow, Heading, MonthPicker, Page, Txt, styles } from '../../components/ui';

// Combina os filtros de período, tipo e busca sem modificar os compromissos armazenados.
export default function Commitments() {
  const { items, month, colors } = useFinance();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('Todos');
  const [all, setAll] = useState(false);
  // Busca ignora acentos e maiúsculas para aceitar variações de digitação.
  const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Combina período, busca por nome/conta e filtro de tipo em uma única lista derivada.
  const shown = items.filter(i => (all || isScheduled(i, month)) && normalize(i.description + ' ' + i.account).includes(normalize(search))
    && (filter === 'Todos' || (filter === 'Parcelados' ? i.kind === 'installment' : i.kind !== 'installment')));
  // Exibe controles de filtro, resultados e atalho de cadastro; outros meses recebem cartões informativos.
  return <Page><View style={{ marginTop: 24 }}><Heading title="Compromissos" subtitle="Seu dinheiro, organizado." /></View><MonthPicker />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {['Todos', 'Parcelados', 'Recorrentes / mensais'].map(f => <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected: filter === f }} onPress={() => setFilter(f)}
        style={{ padding: 12, borderRadius: 14, backgroundColor: filter === f ? colors.primary : colors.card }}><Txt style={{ color: filter === f ? '#FFFFFF' : colors.text, fontWeight: '600' }}>{f}</Txt></Pressable>)}
    </ScrollView>
    <TextInput accessibilityLabel="Buscar compromisso" placeholder="Buscar por nome ou cartão…" placeholderTextColor={colors.muted} value={search} onChangeText={setSearch}
      style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]} />
    <Button title={all ? 'Mostrar somente previstos no mês' : 'Incluir encerrados e futuros'} secondary onPress={() => setAll(!all)} />
    <Txt muted>{shown.length} compromisso(s){all ? ' cadastrados' : ' neste mês'}</Txt>
    {shown.map(i => isScheduled(i, month) ? <CommitmentRow key={i.id} item={i} /> : <Card key={i.id}><Txt style={styles.section}>{i.description}</Txt><Txt muted>{i.account} · Sem parcela no mês selecionado</Txt><Button title={`Abrir ${i.description} · ${i.account}`} secondary onPress={() => router.push({ pathname: '/commitment/[id]', params: { id: i.id } })} /></Card>)}
    {!shown.length && <Card><Txt>Nenhum compromisso encontrado.</Txt></Card>}
    <Button title="Novo compromisso" onPress={() => router.push('/new')} />
  </Page>;
}
