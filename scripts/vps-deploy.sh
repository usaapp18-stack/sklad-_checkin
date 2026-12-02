#!/usr/bin/env bash
set -euo pipefail

# ============================================================================
# SKLADIN — Быстрое обновление на облачном VPS Бегет
# Использование: bash scripts/vps-deploy.sh
# ============================================================================

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${APP_DIR}"

echo "=== [1/4] Проверка окружения ==="
node -v

echo "=== [2/4] Установка зависимостей ==="
if [ -f "package-lock.json" ]; then
  npm ci
else
  npm install
fi

echo "=== [3/4] Сборка фронтенда (dist/) и сервера (server.js) ==="
npm run build

echo "=== [4/4] Перезапуск PM2 без простоя ==="
pm2 reload ecosystem.config.cjs --env production || pm2 start ecosystem.config.cjs --env production
pm2 save

echo "Проверка /health:"
curl -fsS http://127.0.0.1:3000/health && echo ""
