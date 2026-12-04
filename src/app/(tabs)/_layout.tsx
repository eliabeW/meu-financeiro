/**
 * Navegação principal pelas abas Início, Movimentos, Planejar e Mais.
 */

import { Tabs } from 'expo-router';
import { useFinance } from '../../core/store';
import { Icon } from '../../components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';

// Configura abas, ícones e cores do tema respeitando as bordas seguras do aparelho.
export default function TabLayout() {
  const { colors, dark } = useFinance();
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
    <Tabs screenOptions={{
      headerShown: false,
      sceneStyle: { backgroundColor: colors.background },
      tabBarActiveTintColor: dark ? colors.accent : colors.primary,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border, minHeight: 76, paddingTop: 10 },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Início', tabBarIcon: ({ color, size }) => <Icon name="home-outline" color={typeof color === 'string' ? color : colors.muted} size={size} /> }} />
      <Tabs.Screen name="movements" options={{ title: 'Movimentos', tabBarIcon: ({ color, size }) => <Icon name="list-outline" color={typeof color === 'string' ? color : colors.muted} size={size} /> }} />
      <Tabs.Screen name="planning" options={{ title: 'Planejar', tabBarIcon: ({ color, size }) => <Icon name="calendar-outline" color={typeof color === 'string' ? color : colors.muted} size={size} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Mais', tabBarIcon: ({ color, size }) => <Icon name="ellipsis-horizontal" color={typeof color === 'string' ? color : colors.muted} size={size} /> }} />
    </Tabs>
  </SafeAreaView>;
}
