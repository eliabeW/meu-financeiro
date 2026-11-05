/**
 * Adaptador de persistência para o navegador, selecionado pela extensão .web.ts.
 * Mantém a mesma interface do módulo nativo usando snapshots no IndexedDB.
 */

import type { Snapshot } from '../core/snapshot';
// Reutiliza a mesma abertura do IndexedDB entre as operações.
let connection: Promise<IDBDatabase> | undefined;
// Cria o object store apenas na atualização inicial do esquema.
function db() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('meu-financeiro', 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('snapshots'); };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onblocked = () => reject(new Error('Feche outras abas do app para abrir o banco.'));
  });
  return connection;
}
// Resolve a leitura após a transação concluir; falhas e abortos chegam ao chamador.
async function read(key: string): Promise<unknown | null> {
  const connection = await db();
  return new Promise((resolve, reject) => {
    const tx = connection.transaction('snapshots', 'readonly');
    const request = tx.objectStore('snapshots').get(key);
    tx.oncomplete = () => resolve(request.result ?? null);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
// Descrição exibida para distinguir os dados deste navegador dos dados do celular.
export const storageLabel = 'IndexedDB neste navegador';
// Consulta a chave principal do estado salvo.
export async function loadDatabase() { return read('state'); }
// Consulta a chave de recuperação sem alterar os dados atuais.
export async function loadRecovery() { return read('recovery'); }
// Grava estado e recuperação em uma única transação readwrite.
export async function saveDatabase(snapshot: Snapshot, recovery?: Snapshot) {
  const connection = await db();
  return new Promise<void>((resolve, reject) => {
    const tx = connection.transaction('snapshots', 'readwrite');
    tx.objectStore('snapshots').put(snapshot, 'state');
    if (recovery) tx.objectStore('snapshots').put(recovery, 'recovery');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
