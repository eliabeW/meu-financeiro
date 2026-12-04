/**
 * Regras financeiras puras: não acessam React nem o banco.
 * Valores monetários usam centavos inteiros; meses usam AAAA-MM, permitindo comparação cronológica como texto.
 */

// Mês de referência da planilha original; não representa necessariamente o mês exibido na tela.
export const INITIAL_MONTH = '2026-11';

// Mês civil no formato AAAA-MM. O formato é validado nas entradas externas.
export type Month = string;

// Valor previsto e vencimento que passam a valer a partir de uma determinada competência.
export type Rate = { amountCents: number; amountKnown: boolean; dueDay: number | null };

// Registro confirmado: guarda o valor efetivamente pago e a data, quando conhecida.
export type Payment = { amountCents: number; paidAt: string | null };

// Compromisso financeiro com cronograma, alterações de valor por mês e pagamentos independentes.
export type Commitment = {
  id: string; description: string; account: string; category?: string;
  kind: 'installment' | 'recurring' | 'monthly';
  startMonth: Month; totalInstallments: number; paidBeforeStart: number;
  rates: Record<Month, Rate>; payments: Record<Month, Payment>;
};

// Formato da base inicial e das versões antigas, convertido uma vez para o modelo atual.
export type LegacyCommitment = {
  id: string; description: string; account: string; amountCents: number;
  kind: Commitment['kind']; paidInstallments: number; totalInstallments: number;
  paidNovember: boolean; amountKnown: boolean;
};

// Estados exibidos na interface; atraso depende de vencimento conhecido e ausência de pagamento.
export type PaymentStatus = 'Pago' | 'Falta pagar' | 'Atrasado' | 'Previsto';

// Converte centavos para a apresentação em reais, sem alterar o valor armazenado.
export const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Traduz os identificadores internos dos tipos para os rótulos da interface.
export const kindLabel = { installment: 'Parcelado', recurring: 'Recorrente', monthly: 'Mensal' };

// Aceita apenas meses válidos entre 2000 e 2100, limite adotado pelo cronograma.
export const validMonth = (value: unknown): value is Month => typeof value === 'string' && /^(20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(value);

// Transforma ano e mês em um índice contínuo para calcular distâncias e deslocamentos.
export const monthIndex = (month: Month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1;

// Avança ou retrocede meses, incluindo a troca de ano. O chamador valida os limites permitidos.
export function shiftMonth(month: Month, delta: number): Month {
  const n = monthIndex(month) + delta;
  return `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}`;
}

// Formata a competência para leitura em português, sem atribuir uma data de pagamento.
export function monthLabel(month: Month) {
  return new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

// Obtém a data civil de Fortaleza, evitando mudanças de dia pelo fuso do aparelho.
export function todayISO(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

// Verifica se existe cobrança prevista no mês. Parcelados terminam; recorrentes e mensais continuam.
export function isScheduled(item: Commitment, month: Month): boolean {
  if (month < item.startMonth) return false;
  return item.kind !== 'installment' || monthIndex(month) - monthIndex(item.startMonth) < item.totalInstallments - item.paidBeforeStart;
}

// Calcula o último mês previsto dos parcelados; compromissos sem fim definido retornam null.
export function finalMonth(item: Commitment): Month | null {
  return item.kind === 'installment' ? shiftMonth(item.startMonth, item.totalInstallments - item.paidBeforeStart - 1) : null;
}

// Calcula o número da parcela no mês, considerando parcelas anteriores à base inicial.
export function installmentNumber(item: Commitment, month: Month): number | null {
  if (item.kind !== 'installment' || !isScheduled(item, month)) return null;
  return item.paidBeforeStart + monthIndex(month) - monthIndex(item.startMonth) + 1;
}

// Busca a alteração mais recente com vigência até o mês consultado; alterações futuras não retroagem.
export function rateFor(item: Commitment, month: Month): Rate {
  const key = Object.keys(item.rates).filter(key => key <= month).sort().at(-1);
  return key ? item.rates[key] : { amountCents: 0, amountKnown: false, dueDay: null };
}

// Prioriza o valor confirmado do pagamento, preservando o histórico após editar o valor previsto.
export function amountFor(item: Commitment, month: Month): number { return item.payments[month]?.amountCents ?? rateFor(item, month).amountCents; }

// Monta o vencimento e limita dias 29–31 ao último dia real do mês; sem dia informado retorna null.
export function dueDate(item: Commitment, month: Month): string | null {
  const day = rateFor(item, month).dueDay;
  if (day === null) return null;
  const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`;
}

// Pagamento confirmado prevalece. Só considera atraso depois de um vencimento conhecido.
export function paymentStatus(item: Commitment, month: Month, today = todayISO()): PaymentStatus {
  if (item.payments[month]) return 'Pago';
  const due = dueDate(item, month);
  if (due && due < today) return 'Atrasado';
  return month > today.slice(0, 7) ? 'Previsto' : 'Falta pagar';
}

// Soma parcelas anteriores à base e confirmações registradas; a passagem do tempo não aumenta a contagem.
export function paidCount(item: Commitment): number { return item.paidBeforeStart + Object.keys(item.payments).length; }

// Soma apenas compromissos previstos no mês e separa pagos, pendentes e valores ainda desconhecidos.
export function totals(items: Commitment[], month = INITIAL_MONTH) {
  return items.filter(i => isScheduled(i, month)).reduce((s, item) => {
    const rate = rateFor(item, month);
    if (rate.amountKnown || item.payments[month]) {
      const amount = amountFor(item, month);
      s.total += amount; s[item.payments[month] ? 'paid' : 'pending'] += amount;
    } else s.unknown++;
    return s;
  }, { total: 0, paid: 0, pending: 0, unknown: 0 });
}

// Remove um compromisso pelo identificador; a operação não altera os demais registros.
export function removeItem(items: Commitment[], id: string): Commitment[] {
  return items.filter(item => item.id !== id);
}

// Registra ou desfaz somente o pagamento do mês solicitado, sem modificar os demais meses.
export function togglePayment(item: Commitment, month = INITIAL_MONTH, date = todayISO()): Commitment {
  if (!isScheduled(item, month)) return item;
  const payments = { ...item.payments };
  if (payments[month]) delete payments[month];
  else {
    const rate = rateFor(item, month);
    if (!rate.amountKnown) return item;
    payments[month] = { amountCents: rate.amountCents, paidAt: date };
  }
  return { ...item, payments };
}

// Converte a base antiga sem inventar datas de pagamentos anteriores ao acompanhamento.
export function migrateLegacy(items: LegacyCommitment[]): Commitment[] {
  return items.map(i => {
    // A base pode informar que novembro já foi pago, mas não fornece a data exata.
    const payments: Record<Month, Payment> = {};
    if (i.paidNovember) payments[INITIAL_MONTH] = { amountCents: i.amountCents, paidAt: null };
    return { id: i.id, description: i.description, account: i.account, kind: i.kind,
    startMonth: INITIAL_MONTH, totalInstallments: i.totalInstallments,
    paidBeforeStart: i.kind === 'installment' ? Math.max(0, i.paidInstallments - (i.paidNovember ? 1 : 0)) : 0,
    rates: { [INITIAL_MONTH]: { amountCents: i.amountCents, amountKnown: i.amountKnown, dueDay: null } },
    payments,
    };
  });
}

// Distingue objetos comuns de null e arrays antes de acessar campos vindos de dados externos.
function isRecord(v: unknown): v is Record<string, unknown> { return typeof v === 'object' && v !== null && !Array.isArray(v); }
const centsValid = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

// Verifica os campos e contagens do formato antigo antes da migração.
export function validLegacy(value: unknown): value is LegacyCommitment[] {
  return Array.isArray(value) && value.every(i => isRecord(i) && typeof i.id === 'string' && typeof i.description === 'string'
    && typeof i.account === 'string' && centsValid(i.amountCents)
    && ['installment', 'recurring', 'monthly'].includes(String(i.kind)) && typeof i.paidNovember === 'boolean'
    && typeof i.amountKnown === 'boolean' && Number.isSafeInteger(i.paidInstallments) && Number.isSafeInteger(i.totalInstallments)
    && Number(i.paidInstallments) >= (i.paidNovember && i.kind === 'installment' ? 1 : 0) && Number(i.totalInstallments) >= Number(i.paidInstallments));
}

// Valida IDs únicos, cronograma, valores, vencimentos e pagamentos compatíveis com os meses previstos.
export function validItems(value: unknown): value is Commitment[] {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  return value.every(i => {
    if (!isRecord(i) || typeof i.id !== 'string' || !i.id || ids.has(i.id)
      || typeof i.description !== 'string' || !i.description.trim() || typeof i.account !== 'string' || !i.account.trim()
      || (i.category !== undefined && (typeof i.category !== 'string' || !i.category.trim() || i.category.length > 200))
      || !['installment', 'recurring', 'monthly'].includes(String(i.kind)) || !validMonth(i.startMonth)
      || !Number.isSafeInteger(i.paidBeforeStart) || !Number.isSafeInteger(i.totalInstallments)
      || Number(i.paidBeforeStart) < 0 || Number(i.totalInstallments) < 0
      || (i.kind === 'installment' && Number(i.totalInstallments) <= Number(i.paidBeforeStart))
      || !isRecord(i.rates) || !i.rates[i.startMonth] || !isRecord(i.payments)) return false;
    if (i.kind === 'installment' && !validMonth(finalMonth(i as Commitment))) return false;
    ids.add(i.id);
    // Cada alteração precisa de competência válida, centavos seguros e dia entre 1 e 31 ou null.
    const ratesValid = Object.entries(i.rates).every(([month, r]) => validMonth(month) && month >= String(i.startMonth)
      && isRecord(r) && centsValid(r.amountCents) && typeof r.amountKnown === 'boolean'
      && (r.dueDay === null || (Number.isInteger(r.dueDay) && Number(r.dueDay) >= 1 && Number(r.dueDay) <= 31)));
    if (!ratesValid) return false;
    // Confirmações só podem existir nos meses previstos para o compromisso.
    return Object.entries(i.payments).every(([month, p]) => validMonth(month) && isScheduled(i as Commitment, month)
      && isRecord(p) && centsValid(p.amountCents) && (p.paidAt === null || (typeof p.paidAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.paidAt))));
  });
}
