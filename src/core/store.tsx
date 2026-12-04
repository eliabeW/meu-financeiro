/**
 * Estado compartilhado do aplicativo: conecta as telas às regras e ao armazenamento.
 * A interface recebe alterações imediatamente; uma fila persiste os snapshots na ordem das ações.
 */

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import seed from '../storage/seed.json';
import { type Commitment, type LegacyCommitment, removeItem, togglePayment } from './model';
import { type Budget, type EntrySeries, type Goal } from './ledger';
import { backupText, cleanName, fromSeed, parseSnapshot, type Snapshot, type ThemeMode } from './snapshot';
import { loadDatabase, loadRecovery, saveDatabase, storageLabel } from '../storage/database';
import { palettes } from '../theme/theme';

// Centraliza carregamento, alterações, fila de gravação, restauração e tema para todas as telas.
function useStoreValue() {
  const system = useColorScheme();
  const [snapshot, setSnapshot] = useState<Snapshot>(() => fromSeed(seed as LegacyCommitment[]));
  // A referência fornece o estado mais recente às ações assíncronas, sem esperar nova renderização.
  const current = useRef(snapshot);
  const [ready, setReady] = useState(false);
  const [canWrite, setCanWrite] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  // Refs controlam permissão, exclusão mútua, falhas e ordem de escrita sem depender do ciclo visual.
  const writable = useRef(false);
  const locked = useRef(false);
  const saveFailed = useRef(false);
  const revision = useRef(0);
  const queue = useRef(Promise.resolve());

  // Carrega uma vez por tentativa. O sinal active evita atualizar a tela depois da desmontagem.
  useEffect(() => {
    let active = true;

    // Prioriza o banco atual; só migra AsyncStorage ou usa a base inicial quando não existe estado salvo.
    async function load() {
      const stored = await loadDatabase();
      let loaded: Snapshot;
      if (stored) loaded = parseSnapshot(stored);
      else {
        // As chaves antigas só são consultadas se o banco atual estiver vazio; não são apagadas.
        const old = await AsyncStorage.getItem('meu-financeiro:v2') ?? await AsyncStorage.getItem('meu-financeiro:v1');
        loaded = old ? parseSnapshot(JSON.parse(old)) : fromSeed(seed as LegacyCommitment[]);
        await saveDatabase(loaded);
      }
      if (!active) return;
      current.current = loaded;
      setSnapshot(loaded);
      writable.current = true;
      setCanWrite(true);
    }
    load().catch(() => {
      if (active) setError('Não foi possível abrir seus dados. A base inicial está em exibição, sem permitir alterações. Feche e abra o app para tentar novamente. Seus dados antigos foram preservados.');
    }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [loadAttempt]);

  // Serializa gravações; a revisão impede que uma operação antiga substitua o erro da ação mais recente.
  function enqueue(next: Snapshot) {
    const rev = ++revision.current;
    setSaving(true);
    queue.current = queue.current.then(() => saveDatabase(next)).then(() => {
      if (rev === revision.current) { saveFailed.current = false; setError(''); }
    }).catch(() => {
      if (rev === revision.current) { saveFailed.current = true; setError('Não foi possível salvar. Mantenha o app aberto e toque em Tentar salvar novamente.'); }
    }).finally(() => { if (rev === revision.current) setSaving(false); });
  }

  // Bloqueia edições antes da carga ou durante restauração; aplica uma transformação ao estado atual.
  function change(transform: (previous: Snapshot) => Snapshot) {
    if (!writable.current || locked.current) return;
    const next = parseSnapshot(transform(current.current));
    current.current = next; setSnapshot(next); enqueue(next);
  }

  // Espera as gravações pendentes e impede exportar/restaurar enquanto houver falha de salvamento.
  async function flush() {
    await queue.current;
    if (!writable.current || saveFailed.current) throw new Error('Não foi possível confirmar o salvamento dos dados. Tente salvar novamente.');
  }

  // Valida antes de bloquear edições; salva o estado anterior como recuperação junto com o novo estado.
  async function restore(next: Snapshot) {
    const checked = parseSnapshot(next);
    if (locked.current) throw new Error('Aguarde a operação atual.');
    locked.current = true; setRestoring(true);
    try {
      await flush();
      await saveDatabase(checked, current.current);
      current.current = checked; setSnapshot(checked); setError('');
    } finally { locked.current = false; setRestoring(false); }
  }
  // Resolve a preferência salva para uma paleta concreta, acompanhando o sistema quando solicitado.
  const dark = snapshot.mode === 'dark' || (snapshot.mode === 'system' && system === 'dark');
  // API consumida pelas telas. Toda alteração usa change para atualizar a tela e enfileirar a gravação.
  return {
    ...snapshot, ready, error, saving, restoring, dark, storageLabel, canWrite, colors: palettes[dark ? 'dark' : 'light'],
    retryLoad: () => { writable.current = false; setCanWrite(false); setReady(false); setError(''); setLoadAttempt(value => value + 1); },
    setMode: (mode: ThemeMode) => change(prev => ({ ...prev, mode })),
    setMonth: (month: string) => change(prev => ({ ...prev, month })),
    // O nome é normalizado antes de persistir; vazio mantém apenas a saudação padrão.
    setName: (name: string) => change(prev => ({ ...prev, name: cleanName(name) })),
    // Conclui o primeiro uso; o nome é opcional para permitir pular a apresentação.
    completeOnboarding: (name: string) => change(prev => ({ ...prev, name: cleanName(name), onboarded: true })),
    // Alterna a privacidade dos valores sem interferir nos registros financeiros.
    toggleHidden: () => change(prev => ({ ...prev, hidden: !prev.hidden })),
    toggle: (id: string) => change(prev => ({ ...prev, items: prev.items.map(i => i.id === id ? togglePayment(i, prev.month) : i) })),
    add: (item: Commitment) => change(prev => ({ ...prev, items: [...prev.items, item] })),
    update: (item: Commitment) => change(prev => ({ ...prev, items: prev.items.map(i => i.id === item.id ? item : i) })),
    remove: (id: string) => change(prev => ({ ...prev, items: removeItem(prev.items, id) })),
    saveEntry: (entry: EntrySeries) => change(prev => ({ ...prev, entries: prev.entries.some(i => i.id === entry.id) ? prev.entries.map(i => i.id === entry.id ? entry : i) : [...prev.entries, entry] })),
    removeEntry: (id: string, month: string) => change(prev => ({ ...prev, entries: prev.entries.flatMap(entry => entry.id !== id ? [entry] : entry.repeat ? [{ ...entry, excluded: [...new Set([...entry.excluded, month])] }] : []) })),
    saveBudget: (budget: Budget) => change(prev => ({ ...prev, budgets: [...prev.budgets.filter(b => b.month !== budget.month || b.category !== budget.category), budget] })),
    removeBudget: (month: string, category: string) => change(prev => ({ ...prev, budgets: prev.budgets.filter(b => b.month !== month || b.category !== category) })),
    saveGoal: (goal: Goal) => change(prev => ({ ...prev, goals: prev.goals.some(g => g.id === goal.id) ? prev.goals.map(g => g.id === goal.id ? goal : g) : [...prev.goals, goal] })),
    removeGoal: (id: string) => change(prev => ({ ...prev, goals: prev.goals.filter(g => g.id !== id) })),
    clearItems: () => change(prev => ({ ...prev, items: [], entries: [], budgets: [], goals: [] })),
    retrySave: () => { if (writable.current) enqueue(current.current); },
    exportBackup: async () => { await flush(); return backupText(current.current); },
    restore,
    readRecovery: async () => { await flush(); const data = await loadRecovery(); return data ? parseSnapshot(data) : null; },
  };
}
// Context começa vazio para detectar componentes usados fora de StoreProvider.
const Context = createContext<ReturnType<typeof useStoreValue> | null>(null);

// Disponibiliza uma única instância do estado para toda a árvore de componentes.
export function StoreProvider({ children }: { children: ReactNode }) { const value = useStoreValue(); return <Context.Provider value={value}>{children}</Context.Provider>; }

// Acesso tipado ao estado; acusa uso fora do provider para evitar uma tela sem contexto.
export function useFinance() { const ctx = useContext(Context); if (!ctx) throw new Error('StoreProvider missing'); return ctx; }
