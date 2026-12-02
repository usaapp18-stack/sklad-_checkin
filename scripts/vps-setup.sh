#!/usr/bin/env bash
set -euo pipefail

# ============================================================================
# SKLADIN — Первичная настройка облачного VPS Бегет (Ubuntu 22.04/24.04, Debian 12)
# Запуск от root (или через sudo):
#   bash scripts/vps-setup.sh example.ru
# ============================================================================

DOMAIN="${1:-}"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "=== [1/6] Установка системных пакетов и Nginx ==="
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl ca-certificates gnupg nginx certbot python3-certbot-nginx ufw

echo "=== [2/6] Проверка Node.js >= 22 ==="
NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
  if [ "${NODE_MAJOR}" -ge 22 ]; then
    NEED_NODE=0
    echo "Найден Node.js $(node -v)"
  fi
fi

if [ "${NEED_NODE}" -eq 1 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
  echo "Установлен Node.js $(node -v)"
fi

echo "=== [3/6] Установка PM2 ==="
if ! command -v pm2 >/dev/null 2>&1; then
  npm install -g pm2
fi

echo "=== [4/6] Подготовка зависимостей и продакшн-сборки ==="
cd "${APP_DIR}"
mkdir -p "${APP_DIR}/data"

if [ ! -f "${APP_DIR}/.env" ] && [ -f "${APP_DIR}/.env.example" ]; then
  cp "${APP_DIR}/.env.example" "${APP_DIR}/.env"
  if [ -n "${DOMAIN}" ]; then
    sed -i "s|APP_URL=\"https://example.ru\"|APP_URL=\"https://${DOMAIN}\"|" "${APP_DIR}/.env"
  fi
  echo "Создан файл .env из .env.example — проверьте пароли и ключи в ${APP_DIR}/.env"
fi

if [ -f "${APP_DIR}/server.js" ] && [ -d "${APP_DIR}/dist" ]; then
  echo "Найдена готовая сборка dist/ + server.js — устанавливаем runtime-зависимости..."
  npm ci --omit=dev
else
  echo "Выполняем полную сборку из исходников..."
  npm ci
  npm run build
fi

echo "=== [5/6] Запуск приложения через PM2 ==="
pm2 startOrReload "${APP_DIR}/ecosystem.config.cjs" --env production
pm2 save
pm2 startup systemd -u "$(whoami)" --hp "${HOME}" >/dev/null 2>&1 || true

echo "=== [6/6] Настройка Nginx и фаервола UFW ==="
if [ -n "${DOMAIN}" ] && [ -f "${APP_DIR}/nginx.beget.conf.example" ]; then
  NGINX_CONF="/etc/nginx/sites-available/skladin"
  sed -e "s/example\.ru/${DOMAIN}/g" \
      -e "s|/var/www/skladin|${APP_DIR}|g" \
      "${APP_DIR}/nginx.beget.conf.example" > "${NGINX_CONF}"
  ln -sf "${NGINX_CONF}" /etc/nginx/sites-enabled/skladin
  rm -f /etc/nginx/sites-enabled/default
  nginx -t
  systemctl reload nginx
  echo "Nginx настроен для ${DOMAIN}. Выпустите SSL командой:"
  echo "  certbot --nginx -d ${DOMAIN} -d www.${DOMAIN}"
else
  echo "Домен не передан аргументом — проверьте и примените nginx.beget.conf.example вручную."
fi

ufw allow OpenSSH >/dev/null 2>&1 || true
ufw allow 'Nginx Full' >/dev/null 2>&1 || true

echo ""
echo "Готово! Проверка здоровья сервера: curl -fsS http://127.0.0.1:3000/health"
