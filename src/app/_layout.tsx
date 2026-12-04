/**
 * Composição principal: área segura, estado compartilhado e navegação em pilha.
 * O conteúdo financeiro só é liberado depois que a abertura dos dados é concluída.
 */

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ActivityIndicator, View } from 'react-native';
import { StoreProvider, useFinance } from '../core/store';
import { Button, Txt } from '../components/ui';
import { Welcome } from '../components/Welcome';

// Controla carregamento, falha de abertura, navegação e bloqueio visual durante a restauração.
function Navigation() {
  const { colors, dark, ready, error, retrySave, retryLoad, canWrite, restoring, onboarded } = useFinance();
  // Estados de abertura impedem apresentar a base inicial como se já fosse o banco carregado.
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}><ActivityIndicator color={colors.accent} accessibilityLabel="Carregando dados" /></View>;
  if (!canWrite) return <View style={{ flex: 1, padding: 24, backgroundColor: colors.background, justifyContent: 'center', gap: 20 }}><Txt>{error}</Txt><Button title="Tentar abrir os dados novamente" onPress={retryLoad} /></View>;
  // O primeiro uso pede o nome antes de montar as abas; instalações com dados já existentes não passam por aqui.
  if (!onboarded) return <><StatusBar style={dark ? 'light' : 'dark'} /><Welcome /></>;
  return <>
    <StatusBar style={dark ? 'light' : 'dark'} />
    {error ? <View style={{ backgroundColor: colors.card, padding: 16 }}><Txt>{error}</Txt><Button title="Tentar salvar novamente" onPress={retrySave} /></View> : null}
    <Stack screenOptions={{ contentStyle: { backgroundColor: colors.background }, headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text, headerShadowVisible: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="commitment/[id]" options={{ title: 'Detalhes do compromisso' }} />
      <Stack.Screen name="new" options={{ title: 'Novo compromisso', presentation: 'modal' }} />
      <Stack.Screen name="edit/[id]" options={{ title: 'Editar compromisso', presentation: 'modal' }} />
      <Stack.Screen name="movement" options={{ title: 'Movimento', presentation: 'modal' }} />
      <Stack.Screen name="commitments" options={{ title: 'Compromissos' }} />
      <Stack.Screen name="invoices" options={{ title: 'Faturas' }} />
      <Stack.Screen name="projection" options={{ title: 'Projeção mensal' }} />
    </Stack>
    {restoring && <View style={{ position: 'absolute', inset: 0, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', gap: 16 }}><ActivityIndicator color={colors.accent} /><Txt>Restaurando seus dados…</Txt></View>}
  </>;
}

// Limita a largura para manter a leitura confortável também na prévia de navegador.
function Frame() {
  const { colors } = useFinance();
  return <View style={{ flex: 1, backgroundColor: colors.background }}><View style={{ flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border }}><Navigation /></View></View>;
}

// Monta os providers antes de qualquer componente que consuma o estado ou a área segura.
export default function RootLayout() { return <SafeAreaProvider><StoreProvider><Frame /></StoreProvider></SafeAreaProvider>; }
