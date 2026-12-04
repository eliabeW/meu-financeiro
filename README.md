# Meu Financeiro · 0.6

Aplicativo pessoal de controle financeiro em React Native, Expo SDK 58 e TypeScript. Funciona offline no celular (SQLite) e no navegador (IndexedDB), com temas claro/escuro, privacidade para ocultar valores e atualizações OTA via Expo Update.

## O que está implementado

- **Início:** sobra prevista no mês (entradas previstas menos gastos previstos), botão de olho para ocultar valores, lembretes de vencimentos/atrasos e próximas contas.
- **Movimentos:** lista unificada de entradas manuais, gastos avulsos e compromissos/parcelas do mês (sem duplicar pagamentos), com busca e filtros por tipo.
- **Entradas e gastos avulsos:** cadastro com categoria, data, meio de pagamento, confirmação manual (“Já recebi” / “Já foi pago”) e opção de repetição mensal como previsão (edições e exclusões ficam isoladas no mês selecionado).
- **Planejar:** limites mensais por categoria com barra de progresso e metas globais de economia.
- **Compromissos, faturas e projeção:** acessíveis pelo Início e em **Mais → Acompanhar** (parcelamentos, recorrentes/mensais com vigência temporal, categorização, agrupamento por cartão e projeção de 12 meses).
- **Primeiro uso e personalização:** nome opcional na abertura (editável em **Mais**), ocultação de valores (`••••`), tema Claro/Escuro/Sistema, backup/restauração JSON e limpeza total com confirmação.

## Publicar no GitHub e gerar APK automático

O workflow [android-release.yml](.github/workflows/android-release.yml) compila o APK automaticamente no GitHub Actions e publica na aba **Releases** sempre que uma tag `v*` é enviada (ex.: `v0.6.0`) ou quando executado manualmente em **Actions → Android Release APK → Run workflow**.

### Preservar dados SQLite entre atualizações (Keystore)

Para instalar novos APKs por cima do aplicativo já instalado sem perder os dados locais, o APK gerado no GitHub Actions precisa usar a **mesma keystore** (chave de assinatura) cadastrada no EAS:

1. No PowerShell, baixe/consulte a keystore atual da Expo:
   ```powershell
   npx eas-cli@latest credentials -p android
   ```
   Escolha o perfil `preview` (ou `production`) e baixe o arquivo `.jks` / `.keystore`, anotando `Keystore password`, `Key alias` e `Key password`.
2. Converta o arquivo da keystore para Base64 no PowerShell:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("caminho\para\sua-keystore.jks")) | Set-Clipboard
   ```
3. No repositório do GitHub, acesse **Settings → Secrets and variables → Actions** e cadastre os 4 secrets:
   - `ANDROID_KEYSTORE_BASE64`: conteúdo Base64 copiado acima.
   - `ANDROID_KEYSTORE_PASSWORD`: senha da keystore.
   - `ANDROID_KEY_ALIAS`: alias da chave.
   - `ANDROID_KEY_PASSWORD`: senha da chave.

> Enquanto esses 4 secrets não estiverem configurados, o workflow ainda compila o APK normalmente, mas assina com a chave temporária de debug (que não atualiza por cima de um APK assinado pelo EAS).

### Subir o código e disparar uma release

```powershell
git remote add origin https://github.com/<seu-usuario>/meu-financeiro.git
git push -u origin master
git tag v0.6.0
git push origin v0.6.0
```

Após alguns minutos, o APK estará disponível em `https://github.com/<seu-usuario>/meu-financeiro/releases/latest`.

## Atualizações remotas (Expo Update)

O aplicativo verifica atualizações OTA ao abrir (`runtimeVersion.policy: "fingerprint"`), baixa em segundo plano e aplica na próxima abertura, preservando o banco SQLite local.

Após testar uma alteração compatível (JS/telas/regras, sem novos módulos nativos), publique no canal correspondente:

```powershell
npx eas-cli@latest update --channel preview --platform android --environment preview --message "Descrição da atualização"
```

Mudanças nativas exigem um novo APK (via GitHub Releases ou EAS Build) com o mesmo `package` (`br.com.eliabe.meufinanceiro`), a mesma assinatura e incremento de `versionCode` (atualmente `7` em `0.6.0`).

## Backup e restauração

Em **Mais → Backup e restauração**, exporte um arquivo JSON (compatível com backups `v3` da 0.4/0.5.1 e `v4` da 0.6). No celular, escolha onde salvar pelo menu de compartilhamento; no navegador, o arquivo é baixado.

Restaurar valida o arquivo (limite de 10 MB) e guarda os dados atuais em uma cópia de recuperação local antes de aplicar a substituição transacional. O backup contém dados financeiros sem criptografia: guarde em local privado.

## Acompanhar no PC

Na pasta `meu-financeiro`, execute:

```powershell
npm install
npm run web
```

Em unidade de rede/UNC, prefira o script que chama o Node diretamente:

```powershell
.\scripts\iniciar-web.ps1
```

## Regras dos dados

Instalações novas começam vazias (`src/storage/seed.json` = `[]`). Dados antigos (`meu-financeiro:v1`/`v2`, bancos SQLite com `version: 3` e backups `v3`) são migrados automaticamente para `version: 4` sem perder compromissos, pagamentos ou preferências.

- Valores em centavos; datas em `AAAA-MM-DD` (fuso `America/Fortaleza`).
- Previsões recorrentes nunca se confirmam sozinhas pela passagem do tempo.
- Alterações ou exclusões em séries recorrentes afetam apenas o mês selecionado.
- Compromissos aparecem em **Movimentos** e nos totais mensais sem duplicar valores quando marcados como pagos.

## Limites atuais

Sem sincronização automática com banco/Excel, Open Finance ou importação de faturas (CSV/OFX/PDF). Lembretes não disparam notificações com o app fechado. Os totais da tela **Faturas** consideram somente os compromissos cadastrados no app.

## Verificação

```powershell
npm run typecheck
npm run lint
npm test
npm run export:web
```

Em unidade UNC:

```powershell
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js .
node --experimental-strip-types tests/model.test.mjs
node --experimental-strip-types tests/ledger.test.mjs
node --experimental-strip-types tests/storage.test.mjs
```

## Estrutura

```text
.github/workflows/  Pipeline de build e publicação de APK no GitHub Releases
src/
  app/              Telas e navegação (Expo Router)
  components/       UI, formulários, planejamento, ícones e painel de backup
  core/             Regras financeiras (model, ledger), snapshots e estado
  storage/          Banco SQLite/IndexedDB, repositório, arquivos de backup e seed
  theme/            Cores e paletas claro/escuro
tests/              Testes unitários e de persistência SQLite
scripts/            Inicialização web e assinatura Android no CI
assets/             Imagens e logotipos locais
docs/               Documentação de arquitetura
```
