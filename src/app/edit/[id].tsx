/**
 * Localiza o compromisso indicado na rota e reutiliza o formulário em modo de edição.
 */

import { useLocalSearchParams } from 'expo-router';
import { CommitmentForm } from '../../components/CommitmentForm';
import { useFinance } from '../../core/store';
import { Heading, Page } from '../../components/ui';

// Exibe o formulário do ID recebido ou uma mensagem quando o item não existe.
export default function EditCommitment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items } = useFinance();
  const item = items.find(i => i.id === id);
  // A chave do item reinicia os campos quando a rota passa a editar outro compromisso.
  return item ? <CommitmentForm key={item.id} item={item} /> : <Page><Heading title="Compromisso não encontrado" /></Page>;
}
