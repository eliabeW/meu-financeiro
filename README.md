# Meu Financeiro · 0.5

## Atualizações remotas

O APK 0.5.1 (versionCode 6) é a versão indicada para compartilhar: novas instalações começam sem compromissos e incluem nome no primeiro uso e ocultação de valores. O Expo Update está habilitado. O perfil de APK `preview` recebe o canal `preview`; o perfil de loja recebe `production`. O aplicativo verifica atualizações ao abrir, baixa em segundo plano e aplica na próxima abertura, sem interromper o uso. Dados SQLite permanecem locais e não são apagados por uma atualização.

Após testar uma alteração compatível, publique explicitamente no canal do APK:

```powershell
npx eas-cli@latest update --channel preview --platform android --environment preview --message "Descrição da atualização"
```

A política `fingerprint` separa runtimes incompatíveis automaticamente. Mudanças nativas exigem novo APK com o mesmo pacote e assinatura e incremento de versionCode. Atualizações OTA não substituem o banco e preservam os registros existentes. Quem ainda tem um APK anterior deve instalar o 0.5 por cima, preservando os dados, e exportar um backup antes. Nunca desinstale para atualizar.

Correções 0.4 (histórico): textos usam as métricas nativas da fonte, evitando o corte de títulos e valores por uma altura de linha fixa menor que a fonte. Valor/status dos cartões e totais secundários podem quebrar em mais linhas quando faltar largura.

Aplicativo pessoal em React Native, Expo SDK 58 e TypeScript. Interface clara/escura, Expo Router, ícones Lucide e logotipos locais de Nubank, Inter e Hipercard.

No Android/iOS, usa SQLite (`meu-financeiro.db`) com tabelas `commitments`, `rates`, `payments` e `metadata`. Gravações são transacionais. No navegador, usa IndexedDB para manter a prévia compatível sem requisitos experimentais de SQLite/WASM. AsyncStorage é usado apenas para migrar dados de versões antigas.

## Backup e restauração

Em **Mais → Backup e restauração**, exporte um arquivo JSON. No celular, escolha onde salvar pelo menu de compartilhamento; no navegador, o arquivo é baixado. Para transferir dados do PC ao APK, exporte no PC e selecione o arquivo no celular.

Restaurar exige selecionar um arquivo compatível e confirmar a substituição dos registros. Os dados atuais são guardados em uma cópia de recuperação local antes da substituição; o botão de recuperação permite voltar a eles. A restauração é transacional. Arquivos inválidos ou com mais de 10 MB são recusados sem alterar os registros. O backup contém dados financeiros sem criptografia: guarde-o em local privado.

O APK não acessa automaticamente os dados do navegador. Atualizações instaladas sobre o mesmo pacote e assinatura preservam o banco; desinstalar/limpar os dados pode removê-lo. Use backup antes de reinstalar ou trocar de aparelho.

## APK de testes

`eas.json` contém o perfil `preview`, com distribuição interna e saída APK independente do servidor de desenvolvimento. O projeto foi vinculado à conta Expo do usuário. No PowerShell, em uma cópia local do projeto:

```powershell
npx eas-cli@latest login
$env:EAS_NO_VCS = '1'
npx eas-cli@latest build --platform android --profile preview
```

O comando pode solicitar a criação de uma chave de assinatura no primeiro build. Preserve a chave nas credenciais Expo para instalar futuras atualizações mantendo os dados. O pacote Android é `br.com.eliabe.meufinanceiro`. Não use o perfil `production` para instalação direta: ele gera AAB para a loja.

Após instalar, confira a tela inicial vazia, cadastre um gasto, registre um pagamento e feche/abra o app. Teste exportação, restauração, exclusão e recuperação. O APK funciona offline para os dados locais; gerar a compilação exige conexão com o serviço Expo.

## Acompanhar no PC

No PowerShell, abra a pasta `meu-financeiro` e execute:

```powershell
npm install
npm run web
```

Abra o endereço exibido pelo Expo (normalmente http://localhost:8081). Salvar o código atualiza a tela automaticamente. F12 → barra de dispositivos permite simular outras larguras.

Em unidade de rede/UNC, prefira o script que chama o Node diretamente:

```powershell
.\scripts/iniciar-web.ps1
```

Se o atalho do npm falhar por caminho UNC, instale com:

```powershell
node C:\nodejs\node-v22.14.0-win-x64\node_modules\npm\bin\npm-cli.js install
```

Uma cópia local do projeto oferece melhor desempenho do que uma pasta de rede. A prévia de desenvolvimento preparada pelo Codex pode estar rodando na cópia local; alterações na pasta de rede precisam ser sincronizadas para essa cópia antes de aparecerem nela.

## O que está implementado

- Navegação por mês compartilhada entre Resumo, Compromissos, Faturas e Projeção.
- Cadastro e edição de nome, cartão/meio, valor e dia de vencimento.
- Alterações de valor/vencimento com vigência mensal. O último valor repete nos meses seguintes até uma alteração posterior.
- Pagamentos independentes por mês. Registrar ou desfazer um mês não modifica os outros.
- Valores de pagamentos confirmados preservados mesmo após editar o valor previsto.
- Histórico, contagem efetivamente paga, fim previsto do parcelamento e projeção de 12 meses.
- Recorrentes/mensais repetidos na projeção; parcelados encerrados no fim do cronograma.
- Lembretes dentro do app para atrasos e vencimentos nos próximos 7 dias do mês selecionado.
- Busca, filtros e opção de incluir compromissos encerrados/futuros.
- Exclusão de compromisso e limpeza total dos registros, ambas com confirmação.
- Primeiro uso pede o nome (opcional) e personaliza a saudação do Resumo; o nome pode ser alterado em Mais.
- Botão de olho no Resumo (e opção em Mais) oculta totais e valores em todas as telas; a preferência fica salva.
- Temas Claro, Escuro e Sistema com preferência salva.

## Regras dos dados

Instalações novas começam sem compromissos: `src/storage/seed.json` está vazio. A antiga base `Base Inicio.xlsx`, de novembro de 2026, foi usada somente nas versões até 0.4; o aplicativo não lê o Excel. Dados antigos de `meu-financeiro:v1`/`v2` ou de um banco já existente são preservados e migrados uma vez. Alterar `seed.json` não sobrescreve um banco existente. Valores em centavos.

Correção histórica para dados antigos: no Celular Nubank, `10/12` na planilha representa a parcela atual de novembro, ainda pendente. Logo, havia 9 parcelas pagas antes de novembro; novembro mostra 10/12, dezembro 11/12 e janeiro/2027 12/12. A migração ajusta registros antigos desse compromisso com contagem inicial 10 uma única vez, preservando pagamentos e edições. Os demais parcelados já tinham a parcela de novembro paga e mantêm a contagem.

Não há histórico detalhado anterior à base inicial: a quantidade já paga é conservada, sem inventar datas ou valores de pagamentos antigos. Datas de pagamento importadas da planilha ficam sem data exata, pois esse dado não estava disponível.

O cronograma nunca marca uma parcela como paga pela passagem do tempo. Uma parcela vencida continua vinculada ao mês de origem e pode ser quitada ao selecioná-lo. A projeção mostra as parcelas previstas em cada mês, sem transferir automaticamente valores vencidos para o mês atual. O saldo de parcelas não pagas inclui a quantidade anterior ainda pendente.

Vencimentos desconhecidos não geram atraso. Dias 29–31 são limitados ao último dia de cada mês. A data atual usa America/Fortaleza. “Atrasado” começa no dia seguinte ao vencimento.

Valor vazio significa desconhecido; zero informado é um valor conhecido. Energia começa sem valor informado e fica fora da soma até ser editada.

## Limites atuais

Sem sincronização com Excel, servidor, Open Finance ou importação de faturas. Não há receitas, categorias, orçamentos ou metas nesta etapa. Lembretes não enviam notificações com o app fechado. A edição mantém o tipo e cronograma para preservar os pagamentos; altera nome, cartão/meio e os valores/vencimentos a partir do mês selecionado.

Os totais da tela Faturas representam somente compromissos cadastrados, não a fatura bancária conciliada. Limpar os dados locais apaga os registros; a tela **Mais** permite apagar todos os compromissos com confirmação. Exporte um backup antes. O `src/storage/seed.json` está vazio e os testes usam uma base fictícia em `tests/fixtures`.

## VS Code

Abra a pasta `meu-financeiro` como projeto. As dependências precisam estar instaladas nessa mesma pasta. A configuração `.vscode/settings.json` seleciona o TypeScript local. Caso o editor mantenha diagnósticos antigos após instalar, execute **TypeScript: Restart TS Server** na paleta de comandos.

## Verificação

```powershell
npm run typecheck
npm run lint
npm test
npm run export:web
```

Na unidade UNC, também é possível chamar diretamente `node node_modules/typescript/bin/tsc --noEmit` e `node node_modules/eslint/bin/eslint.js .`.

Os testes de armazenamento usam SQLite real em disco no Node para conferir reabertura, transação, rollback, restauração e recuperação. Não substituem o teste do módulo nativo no celular. Rotas em `src/app`; componentes em `src/components/ui.tsx`; formulário em `src/components/CommitmentForm.tsx`; estado em `src/core/store.tsx`; banco em `src/storage/database.ts`/`.web.ts` e `src/storage/repository.ts`; migração/backup em `src/core/snapshot.ts`; cores em `src/theme/theme.ts`.

## Testar no celular

`npm start` inicia o servidor e exibe um QR code. Use Expo Go compatível com o SDK 58, ou um development build. PC e celular precisam estar na mesma rede. A prévia web permite acompanhar a interface sem configurar um emulador. O teste web não substitui a validação em aparelho físico.

## Estrutura

```text
src/
  app/          Telas e navegacao
  components/   UI, formulario, icones e painel de backup
  core/         Regras financeiras, snapshots e estado
  storage/      Banco, repositorio, backup e seed
  theme/        Cores e temas
tests/          Testes
scripts/        Inicializacao
assets/         Imagens
docs/           Documentacao
```

Execute os comandos npm na raiz meu-financeiro. Variantes web e nativas ficam juntas em storage.
