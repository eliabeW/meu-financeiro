/**
 * Preferências de aparência, informações sobre os dados e acesso ao painel de backup.
 */

import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { useFinance } from '../../core/store';
import { cleanName } from '../../core/snapshot';
import { Button, Card, Heading, Icon, Page, Txt, styles } from '../../components/ui';
import { BackupPanel } from '../../components/BackupPanel';

// Exibe a versão declarada no app.json, evitando texto desatualizado a cada release.
const version = Constants.expoConfig?.version;

// Permite trocar o tema persistido e reúne orientações, backup e limpeza dos registros.
export default function Settings() {
  const { mode, setMode, colors, items, name, setName, hidden, toggleHidden, clearItems } = useFinance();
  // A limpeza exige confirmação explícita e informa o resultado sem sair da tela.
  const [confirmClear, setConfirmClear] = useState(false);
  const [message, setMessage] = useState('');
  // O campo acompanha o nome salvo, inclusive após restaurar um backup, sem efeito de sincronização.
  const [draftName, setDraftName] = useState(name);
  const [shownName, setShownName] = useState(name);
  const [nameMessage, setNameMessage] = useState('');
  if (shownName !== name) { setShownName(name); setDraftName(name); }
  return <Page>
    <View style={{ marginTop: 24 }}><Heading title="Do seu jeito" subtitle="Preferências e informações" /></View>
    <Card><Txt style={styles.section}>Aparência</Txt>
      {([{ key: 'light', label: 'Claro', icon: 'sunny-outline' }, { key: 'dark', label: 'Escuro', icon: 'moon-outline' }, { key: 'system', label: 'Usar tema do sistema', icon: 'phone-portrait-outline' }] as const).map(o => (
        <Pressable key={o.key} accessibilityRole="radio" accessibilityLabel={o.label} aria-checked={mode === o.key} onPress={() => setMode(o.key)} style={[styles.between, { paddingVertical: 14 }]}>
          <View style={styles.row}><Icon name={o.icon} /><Txt>{o.label}</Txt></View><Icon name={mode === o.key ? 'radio-button-on' : 'radio-button-off'} color={mode === o.key ? colors.accent : colors.muted} />
        </Pressable>
      ))}
    </Card>
    <Card><Txt style={styles.section}>Privacidade</Txt>
      <Pressable accessibilityRole="switch" accessibilityLabel="Ocultar valores" aria-checked={hidden} onPress={toggleHidden} style={[styles.between, { paddingVertical: 10 }]}>
        <View style={[styles.row, { flex: 1 }]}><Icon name={hidden ? 'eye-off-outline' : 'eye-outline'} /><View style={{ flex: 1, gap: 4 }}><Txt>Ocultar valores</Txt><Txt muted>Troca totais e valores por •••• em todas as telas. Os registros não são alterados.</Txt></View></View>
        <Icon name={hidden ? 'radio-button-on' : 'radio-button-off'} color={hidden ? colors.accent : colors.muted} />
      </Pressable>
    </Card>
    <Card><Txt style={styles.section}>Seu nome</Txt>
      <Txt muted>Usado somente na saudação do Resumo. Deixe vazio para exibir apenas “Olá”.</Txt>
      <TextInput accessibilityLabel="Seu nome" value={draftName} maxLength={40} placeholder="Seu nome"
        placeholderTextColor={colors.muted} onChangeText={value => { setDraftName(value); setNameMessage(''); }}
        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card }]} />
      <Button title="Salvar nome" secondary disabled={cleanName(draftName) === name}
        onPress={() => { const next = cleanName(draftName); setName(next); setDraftName(next); setNameMessage(next ? 'Nome salvo.' : 'Nome removido.'); }} />
      {nameMessage ? <Txt>{nameMessage}</Txt> : null}
    </Card>
    <Card><Txt style={styles.section}>Seus dados</Txt>
      <Txt muted>Os compromissos ficam salvos somente neste aparelho ou navegador. Não há sincronização automática entre dispositivos.</Txt>
      <Txt muted>Atualizações do app não apagam os registros existentes. Instalações antigas migram os dados automaticamente.</Txt>
      <Txt muted>Exporte um backup para transferir os dados ou preservá-los antes de reinstalar, limpar o armazenamento ou apagar tudo.</Txt>
    </Card>
    <Card><Txt style={styles.section}>Lembretes</Txt><Txt muted>O Resumo destaca vencimentos nos próximos 7 dias e contas atrasadas do mês selecionado. Esta versão exibe lembretes dentro do app; não envia notificações com o app fechado.</Txt></Card>
    <BackupPanel />
    <Card><Txt style={styles.section}>Apagar compromissos</Txt>
      <Txt muted>Remove todos os {items.length} compromisso(s) cadastrados neste dispositivo. Preferências de tema e backups já exportados não são alterados.</Txt>
      {confirmClear ? <>
        <Txt>Esta ação não pode ser desfeita. Exporte um backup antes de continuar.</Txt>
        <Button title="Apagar todos os compromissos" danger onPress={() => { clearItems(); setConfirmClear(false); setMessage('Todos os compromissos foram apagados.'); }} />
        <Button title="Cancelar" secondary onPress={() => setConfirmClear(false)} />
      </> : <>
        <Button title="Apagar todos os compromissos" secondary disabled={!items.length} onPress={() => { setMessage(''); setConfirmClear(true); }} />
        {message ? <Txt>{message}</Txt> : null}
      </>}
    </Card>
    <Txt muted>Meu Financeiro{version ? ` · Versão ${version}` : ''}</Txt>
  </Page>;
}
