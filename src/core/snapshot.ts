/**
 * Converte dados externos para o formato atual e monta arquivos de backup.
 * Toda restauração passa pela validação antes de chegar ao armazenamento.
 */

import { type Commitment, type LegacyCommitment, INITIAL_MONTH, migrateLegacy, todayISO, validItems, validLegacy, validMonth } from './model.ts';
import { validLedger, type LedgerData } from './ledger.ts';

// Preferência persistida: claro, escuro ou acompanhar o sistema.
export type ThemeMode = 'light' | 'dark' | 'system';

// Normaliza o nome usado na saudação: remove espaços repetidos e limita o tamanho.
export const cleanName = (value: unknown) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 40) : '';

// Estado completo persistido: versão do formato, compromissos, movimentos, limites, metas, tema, mês, nome, onboarding e valores ocultos.
export type Snapshot = LedgerData & { version: 4; items: Commitment[]; mode: ThemeMode; month: string; name: string; onboarded: boolean; hidden: boolean };

// Corrige a contagem antiga do compromisso de ID 3 (10 para 9 anteriores); o resultado não sofre nova correção.
export function fixPreviousSeed(items: Commitment[]): Commitment[] {
  return items.map(item => item.id === '3' && item.kind === 'installment' && item.startMonth === INITIAL_MONTH
    && item.totalInstallments === 12 && item.paidBeforeStart === 10 ? { ...item, paidBeforeStart: 9 } : item);
}

// Valida o estado recebido, migra versões antigas conhecidas e rejeita versões incompatíveis.
export function parseSnapshot(value: unknown): Snapshot {
  if (typeof value !== 'object' || value === null) throw new Error('Dados inválidos.');
  const data = value as Record<string, unknown>;
  if (!['light', 'dark', 'system'].includes(String(data.mode))) throw new Error('Tema inválido.');
  let items: Commitment[];
  // Versão atual exige mês válido; formatos antigos podem usar o mês atual como fallback.
  if (data.version === 3 || data.version === 4) {
    if (!validItems(data.items) || !validMonth(data.month)) throw new Error('Dados inválidos.');
    items = data.items;
  // Migra os formatos reconhecidos e aplica apenas a correção histórica específica da base.
  } else if (data.version === 2 || data.version === undefined) {
    if (validLegacy(data.items)) items = fixPreviousSeed(migrateLegacy(data.items));
    else if (validItems(data.items)) items = fixPreviousSeed(data.items);
    else throw new Error('Dados antigos inválidos.');
  } else throw new Error('Versão de dados incompatível.');
  if (!validItems(items)) throw new Error('Cronograma inválido.');
  const ledger = data.version === 4 ? { entries: data.entries, budgets: data.budgets, goals: data.goals } : { entries: [], budgets: [], goals: [] };
  if (!validLedger(ledger)) throw new Error('Movimentos ou planejamento inválidos.');
  // Instalações antigas com registros não passam pelo onboarding; snapshots vazios passam.
  const onboarded = typeof data.onboarded === 'boolean' ? data.onboarded : items.length > 0 || ledger.entries.length > 0 || ledger.budgets.length > 0 || ledger.goals.length > 0;
  // A ocultação de valores é opt-in: snapshots antigos começam exibindo os totais.
  const hidden = data.hidden === true;
  return { version: 4, items, ...ledger, mode: data.mode as ThemeMode, month: validMonth(data.month) ? data.month : todayISO().slice(0, 7), name: cleanName(data.name), onboarded, hidden };
}

// Cria o estado inicial quando não há dados salvos: vazio e aguardando o nome no primeiro uso.
export function fromSeed(seed: LegacyCommitment[]): Snapshot {
  return { version: 4, items: migrateLegacy(seed), entries: [], budgets: [], goals: [], mode: 'system', month: todayISO().slice(0, 7), name: '', onboarded: false, hidden: false };
}

// Envolve o snapshot com identificação do aplicativo, versão do arquivo e instante de exportação.
export function backupText(snapshot: Snapshot): string {
  return JSON.stringify({ app: 'meu-financeiro', formatVersion: 1, exportedAt: new Date().toISOString(), data: snapshot }, null, 2);
}

// Rejeita texto acima de 10 MB e formatos incompatíveis antes de validar o snapshot interno.
export function parseBackup(text: string): Snapshot {
  if (text.length > 10 * 1024 * 1024) throw new Error('O arquivo ultrapassa o limite de 10 MB.');
  const file = JSON.parse(text);
  if (file?.app !== 'meu-financeiro' || file?.formatVersion !== 1 || ![3, 4].includes(file?.data?.version)) throw new Error('Este arquivo não é um backup compatível do Meu Financeiro.');
  return parseSnapshot(file.data);
}
