/**
 * Tela inicial do template original, mantida como referência.
 * Não é a entrada ativa: package.json aponta para expo-router/entry, que usa src/app.
 */

import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

// Exibe a tela demonstrativa do template; o fluxo atual usa as rotas em src/app.
export default function App() {
  return (
    <View style={styles.container}>
      <Text>Open up App.tsx to start working on your app!</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
