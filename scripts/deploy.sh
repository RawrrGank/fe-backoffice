#!/usr/bin/env bash
# Deploy fe-backoffice ke VPS (dijalankan DI VPS, dipanggil job `deploy` di .github/workflows/ci-cd.yml lewat SSH).
# Pemakaian manual: APP_DIR=/opt/fe-backoffice DEPLOY_SHA=<commit> bash scripts/deploy.sh
#
# Alur: checkout commit persis yang lolos CI → build image (VITE_* dari .env) → ganti container
# → tunggu healthcheck. Bila gagal sehat, image sebelumnya dipulihkan.
set -euo pipefail

APP_DIR="${APP_DIR:?APP_DIR wajib diisi}"
DEPLOY_SHA="${DEPLOY_SHA:?DEPLOY_SHA wajib diisi}"
COMPOSE="docker compose"
SERVICE="backoffice"
IMAGE="wondr-merchant-backoffice"

log() { echo "[deploy $(date '+%H:%M:%S')] $*"; }

cd "$APP_DIR"
[ -f .env ] || { log "GAGAL: $APP_DIR/.env tidak ada (isi VITE_API_URL & APP_PORT)"; exit 1; }

log "Ambil kode $DEPLOY_SHA"
git fetch --prune origin main
git checkout --force --detach "$DEPLOY_SHA"

# Simpan image yang sedang jalan untuk rollback
HAS_PREVIOUS=0
if docker image inspect "$IMAGE:latest" > /dev/null 2>&1; then
  docker tag "$IMAGE:latest" "$IMAGE:previous"
  HAS_PREVIOUS=1
fi

log "Build image $SERVICE"
$COMPOSE build "$SERVICE"

log "Ganti container $SERVICE & tunggu sehat"
if ! $COMPOSE up -d --no-build --wait --wait-timeout 120 "$SERVICE"; then
  log "GAGAL: $SERVICE tidak sehat"
  $COMPOSE logs --tail 100 "$SERVICE" || true
  if [ "$HAS_PREVIOUS" = 1 ]; then
    log "Rollback ke image sebelumnya"
    docker tag "$IMAGE:previous" "$IMAGE:latest"
    $COMPOSE up -d --no-build --wait --wait-timeout 120 "$SERVICE" || log "Rollback juga gagal — cek manual!"
  fi
  exit 1
fi

docker image prune -f > /dev/null
log "Selesai: $(git rev-parse --short HEAD) live"
