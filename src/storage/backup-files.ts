/**
 * Entrada e saída de arquivos no celular: seletor de documentos e compartilhamento.
 * Este módulo transporta texto; o formato financeiro é validado em core/snapshot.ts.
 */

import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
// Salva o JSON no cache e abre o compartilhamento para o usuário escolher o destino.
export async function exportFile(text: string, name: string) {
  if (!await Sharing.isAvailableAsync()) throw new Error('Não foi possível abrir o compartilhamento neste aparelho.');
  const file = new File(Paths.cache, name);
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Salvar backup do Meu Financeiro' });
}
// Permite escolher um único documento, trata cancelamento e limita o tamanho antes de ler.
export async function importFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset.size && asset.size > 10 * 1024 * 1024) throw new Error('O arquivo ultrapassa o limite de 10 MB.');
  return new File(asset.uri).text();
}
