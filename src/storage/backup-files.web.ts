/**
 * Entrada e saída de backups no navegador, selecionada pela extensão .web.ts.
 * Usa download e seletor de arquivos sem enviar os dados a um servidor.
 */

// Gera uma URL temporária para baixar o JSON e libera esse recurso depois do clique.
export async function exportFile(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// Abre o seletor local; cancelamento retorna null e erros rejeitam a promessa.
export async function importFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json';
    input.oncancel = () => resolve(null);
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) { resolve(null); return; }
      if (file.size > 10 * 1024 * 1024) { reject(new Error('O arquivo ultrapassa o limite de 10 MB.')); return; }
      try { resolve(await file.text()); } catch (error) { reject(error); }
    };
    input.click();
  });
}
