# Inicia a prévia web usando o Node diretamente, inclusive em caminhos de rede.
# Resolve a raiz a partir da pasta scripts, independentemente de onde foi chamado.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
node ./node_modules/expo/bin/cli start --web --localhost
