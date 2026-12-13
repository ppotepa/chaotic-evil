#!/usr/bin/env sh
# Start the local Chaotic Evil server. Works on macOS, Linux and Git Bash.
# Usage: ./ruin.sh [--dev]   |   RUIN_LLM=off RUIN_PORT=9000 ./ruin.sh
# --dev shows the Overmind dev panel beside the game.
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "ruin: node was not found on PATH. Install Node 24 or newer from https://nodejs.org and restart the shell." >&2
  exit 1
fi
major=$(node -p "process.versions.node.split('.')[0]" 2>/dev/null)
if [ -z "$major" ] || [ "$major" -lt 24 ]; then
  echo "ruin: Node 24 or newer is required, found $(node --version 2>/dev/null). Upgrade Node and try again." >&2
  exit 1
fi

if [ "$1" = "--dev" ]; then export RUIN_DEV=1; echo "ruin: dev panel on (Overmind view)"; fi
if [ -f .env ]; then echo "ruin: loading .env (values are never printed)"; else echo "ruin: no .env file, using the environment only"; fi
# The server prints the selected provider and whether a key was found, never the key.
exec node ruin/server.mjs
