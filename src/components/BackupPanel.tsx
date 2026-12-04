/**
 * Fluxo de exportação, restauração e recuperação.
 * Selecionar um arquivo apenas prepara os dados; a substituição depende da confirmação exibida no painel.
 */

import { useState } from 'react';
import { exportFile, importFile } from '../storage/backup-files';
import { parseBackup, type Snapshot } from '../core/snapshot';
import { useFinance } from '../core/store';
import { Button, Card, Txt, styles } from './ui';
import { todayISO } from '../core/model';

// Mantém seleção pendente, estado de operação e mensagens do fluxo de backup.
export function BackupPanel() {
  const { exportBackup, restore, readRecovery, storageLabel } = useFinance();
  // Guarda dados já validados para a etapa de confirmação; ainda não altera o banco.
  const [pending, setPending] = useState<Snapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  // Padroniza bloqueio visual e tratamento de erros para cada operação assíncrona do painel.
  async function run(action: () => Promise<void>) {
    setBusy(true); setMessage('');
    try { await action(); } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível concluir a operação.'); }
    finally { setBusy(false); }
  }
  // As ações usam run para exibir erros e impedir cliques repetidos enquanto aguardam o resultado.
  return <Card>
    <Txt style={styles.section}>Backup e restauração</Txt><Txt muted>{storageLabel}. Os registros ficam salvos ao fechar o app.</Txt>
    <Txt muted>Exporte um backup para levar os dados do PC ao celular ou antes de reinstalar. O arquivo contém seus dados financeiros e não é criptografado; guarde em um local privado.</Txt>
    <Button title="Exportar backup" disabled={busy} onPress={() => run(async () => {
      await exportFile(await exportBackup(), `meu-financeiro-${todayISO()}-${Date.now()}.json`);
      setMessage('Backup preparado. No celular, escolha onde salvar no compartilhamento.');
    })} />
    <Button title="Selecionar backup para restaurar" secondary disabled={busy} onPress={() => run(async () => {
      setPending(null); const text = await importFile(); if (text !== null) setPending(parseBackup(text));
    })} />
    <Button title="Recuperar dados anteriores à restauração" secondary disabled={busy} onPress={() => run(async () => {
      const old = await readRecovery();
      if (old) setPending(old); else setMessage('Ainda não existe uma cópia anterior à restauração neste dispositivo.');
    })} />
    {pending && <>
      <Txt style={{ fontWeight: '700' }}>Restaurar {pending.items.length} compromisso(s), {pending.entries.length} movimento(s), {pending.budgets.length} limite(s) e {pending.goals.length} meta(s)?</Txt>
      <Txt>Esta operação substitui os registros atuais pelos dados selecionados. Uma cópia dos registros atuais será guardada para recuperação.</Txt>
      <Button title="Confirmar restauração" disabled={busy} onPress={() => run(async () => { await restore(pending); setPending(null); setMessage('Dados restaurados com sucesso.'); })} />
      <Button title="Cancelar restauração" secondary disabled={busy} onPress={() => setPending(null)} />
    </>}
    {message ? <Txt>{message}</Txt> : null}
  </Card>;
}
