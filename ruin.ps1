<#
.SYNOPSIS
  Start the local Chaotic Evil server and open the game.
.EXAMPLE
  ./ruin.ps1
  ./ruin.ps1 -Provider off -Port 9000
  ./ruin.ps1 -Provider opencode -Dev     # Overmind dev panel beside the game
#>
param(
  [string]$Provider,
  [int]$Port,
  [switch]$Dev
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Error 'ruin: node was not found on PATH. Install Node 24 or newer from https://nodejs.org and restart the shell.'
  exit 1
}
$major = [int](& node -p "process.versions.node.split('.')[0]")
if ($major -lt 24) {
  Write-Error "ruin: Node 24 or newer is required, found $(& node --version). Upgrade Node and try again."
  exit 1
}

if ($Provider) { $env:RUIN_LLM = $Provider }
if ($Port) { $env:RUIN_PORT = "$Port" }
if ($Dev) { $env:RUIN_DEV = '1'; Write-Host 'ruin: dev panel on (Overmind view)' }

if (Test-Path -LiteralPath '.env') { Write-Host 'ruin: loading .env (values are never printed)' }
else { Write-Host 'ruin: no .env file, using the environment only' }
# The server prints the selected provider and whether a key was found, never the key.
& node ruin/server.mjs
exit $LASTEXITCODE
