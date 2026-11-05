/**
 * Cores semânticas da interface: status financeiros e paletas clara/escura.
 * As duas paletas usam as mesmas chaves para que os componentes não precisem tratar cada tema.
 */

// Cores dos estados financeiros usadas em badges, ícones e indicadores.
export const statusColors = { Pago: '#16A34A', 'Falta pagar': '#F59E0B', Atrasado: '#DC2626', Previsto: '#94A3B8' } as const;
// As chaves descrevem a função da cor, para que as telas não dependam de valores hexadecimais.
export const palettes = {
  light: { background: '#F4F7FB', card: '#FFFFFF', text: '#0F172A', muted: '#52637B', border: '#DDE5F0', soft: '#E5F6FA', primary: '#1E3A8A', accent: '#06B6D4', danger: '#DC2626' },
  dark: { background: '#0B1220', card: '#162238', text: '#F1F5F9', muted: '#B6C2D4', border: '#29364B', soft: '#103544', primary: '#1E3A8A', accent: '#06B6D4', danger: '#F87171' },
};
