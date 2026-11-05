/**
 * Apresentação exibida apenas no primeiro uso, antes de liberar as telas.
 * O nome é opcional e serve somente para personalizar a saudação do Resumo.
 */

import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useFinance } from '../core/store';
import { cleanName } from '../core/snapshot';
import { Button, Card, Heading, Icon, Page, Txt, styles } from './ui';

// Pede o nome com validação suave: pular mantém a saudação padrão e o cadastro continua disponível.
export function Welcome() {
  const { colors, completeOnboarding } = useFinance();
  const [name, setName] = useState('');
  // A prévia usa a mesma normalização que será persistida, evitando espaços e excesso de caracteres.
  const normalized = cleanName(name);
  return <Page>
    <View style={[styles.row, { marginTop: 24 }]}><Icon name="wallet-outline" /><Txt style={{ fontSize: 18, fontWeight: '800' }}>Meu Financeiro</Txt></View>
    <Heading title="Que bom ter você aqui" subtitle="Seu mês organizado, sem planilhas e sem sustos." />
    <Card>
      <Txt style={styles.section}>Como podemos te chamar?</Txt>
      <Txt muted>Seu nome aparece apenas na saudação do app e fica salvo neste aparelho. Você pode mudar depois em Mais.</Txt>
      <TextInput accessibilityLabel="Seu nome" value={name} onChangeText={setName} placeholder="Seu nome" placeholderTextColor={colors.muted}
        autoFocus maxLength={40} returnKeyType="done" onSubmitEditing={() => { if (normalized) completeOnboarding(normalized); }}
        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card }]} />
    </Card>
    <Button title="Começar" disabled={!normalized} onPress={() => completeOnboarding(normalized)} />
    <Button title="Agora não" secondary onPress={() => completeOnboarding('')} />
    <Txt muted>Nenhuma conta é criada. Seus compromissos ficam somente neste aparelho ou navegador.</Txt>
  </Page>;
}
