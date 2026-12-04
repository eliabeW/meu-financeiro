/**
 * Aba de planejamento financeiro: limites por categoria no mês e metas globais.
 */

import { Planning } from '../../components/Planning';
import { useFinance } from '../../core/store';

// Reinicia os editores internos quando o usuário troca o mês selecionado.
export default function PlanningScreen() {
  const { month } = useFinance();
  return <Planning key={month} />;
}
