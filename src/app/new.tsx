/**
 * Rota de cadastro: o formulário sem item cria um novo compromisso.
 */

import { CommitmentForm } from '../components/CommitmentForm';

// Reutiliza o formulário sem dados existentes para iniciar um cadastro.
export default function NewCommitment() { return <CommitmentForm />; }
