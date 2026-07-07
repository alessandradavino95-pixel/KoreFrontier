#!/usr/bin/env bash
# Aggiorna KORə sulla VM: pull, rebuild immagine, ricrea container.
# Eseguire dalla root del clone (stessa cartella di docker-compose.yml).
# Prerequisiti: .env con GEMINI_API_KEY, docker compose disponibile.

set -euo pipefail

cd "$(dirname "$0")"

if [[ ! -f .env ]]; then
  echo "Manca .env nella root del progetto. Crea il file prima di aggiornare." >&2
  exit 1
fi

git pull

docker compose build --pull
docker compose up -d --force-recreate

docker compose ps
echo "Health: curl -fsS http://127.0.0.1:${HOST_PORT:-8787}/health"
