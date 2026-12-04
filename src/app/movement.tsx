/**
 * Modal de criação e edição de entradas e gastos avulsos/recorrentes.
 */

import { useLocalSearchParams } from 'expo-router';
import { EntryForm } from '../components/EntryForm';
import { useFinance } from '../core/store';

// A chave reinicia os campos quando muda o identificador, o mês ou o tipo inicial.
export default function MovementFormScreen() {
  const { id, type } = useLocalSearchParams<{ id?: string; type?: string }>();
  const { month } = useFinance();
  return <EntryForm key={`${id ?? 'new'}:${month}:${type ?? 'expense'}`} id={id} initialType={type === 'income' ? 'income' : 'expense'} />;
}
