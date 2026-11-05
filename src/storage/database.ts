/**
 * Adaptador de persistência para Android/iOS.
 * Abre o SQLite uma vez e delega leitura, gravação e recuperação ao repositório.
 */

import * as SQLite from 'expo-sqlite';
import { FinanceRepository } from './repository';
import type { Snapshot } from '../core/snapshot';
// Compartilha a promessa de abertura inclusive entre chamadas simultâneas.
let repository: Promise<FinanceRepository> | undefined;
// Inicializa o esquema antes de entregar o repositório aos consumidores.
function repo() {
  repository ??= SQLite.openDatabaseAsync('meu-financeiro.db').then(async db => {
    const value = new FinanceRepository(db); await value.init(); return value;
  });
  return repository;
}
// Descrição apresentada ao usuário no painel de backup.
export const storageLabel = 'SQLite neste aparelho';
// Lê o snapshot persistido ou retorna null quando o banco ainda está vazio.
export async function loadDatabase() { return (await repo()).read(); }
// Persiste o snapshot e, se recebida, sua cópia de recuperação na mesma transação.
export async function saveDatabase(snapshot: Snapshot, recovery?: Snapshot) { await (await repo()).write(snapshot, recovery); }
// Consulta a recuperação sem substituir o estado atual.
export async function loadRecovery() { return (await repo()).recovery(); }
