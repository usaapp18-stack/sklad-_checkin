# Развёртывание SKLADIN на облачном VPS Бегет (Node.js 22 + PM2 + Nginx)

Проект полностью подготовлен для запуска на облачном сервере Бегет (Ubuntu 22.04 / 24.04 LTS или Debian 12).

---

## Что нужно на VPS

- **ОС**: Ubuntu 22.04 / 24.04 или Debian 12
- **Node.js**: **22 LTS и выше** (обязательно >= 22.5 для встроенного `node:sqlite`)
- **Веб-сервер**: Nginx (reverse proxy на `127.0.0.1:3000` + SSL Let's Encrypt)
- **Менеджер процессов**: PM2 (или `systemd` — шаблон в `deploy/skladin.service.example`)
- **База данных**:
  - `SQLite` из коробки (`DB_DRIVER="sqlite"` -> файл `./data/pvz_relational.sqlite`) — работает сразу без установки СУБД;
  - или `PostgreSQL` (локальный на VPS или облачная БД Бегет — `DB_DRIVER="postgres"` + `DATABASE_URL`).

---

## Быстрый запуск из архива `site_beget.zip` (без сборки на VPS)

Архив `site_beget.zip` уже содержит собранный фронтенд (`dist/`) и готовый сервер (`server.js`), поэтому сборка на слабом VPS не требуется.

### 1. Подключитесь к VPS и загрузите проект
```bash
ssh root@ВАШ_IP_СЕРВЕРА
mkdir -p /var/www/skladin
# Загрузите site_beget.zip в /var/www/skladin (через SFTP или scp) и распакуйте:
cd /var/www/skladin
apt update && apt install -y unzip
unzip -o site_beget.zip
```

### 2. Запустите скрипт первичной настройки
Укажите ваш домен (или запустите без домена, если пока тестируете по IP):
```bash
bash scripts/vps-setup.sh example.ru
```
Скрипт автоматически установит Node.js 22 LTS, PM2, Nginx, Certbot, установит зависимости, создаст `.env` и запустит процесс `skladin` в автозагрузке.

### 3. Заполните `.env`
Откройте `/var/www/skladin/.env`:
```bash
nano /var/www/skladin/.env
```
Обязательно проверьте:
- `APP_URL="https://ваш-домен.ru"`
- `DB_DRIVER="sqlite"` (либо `DB_DRIVER="postgres"` и `DATABASE_URL="postgres://user:pass@host:5432/db"`)
- `INITIAL_ADMIN_PASSWORD="Надёжный_Пароль"` — для начального входа руководителя (`+79266137222`), либо оставьте пустым и зарегистрируйте свою организацию через `/register`
- `YOOKASSA_SHOP_ID`, `YOOKASSA_SECRET_KEY`, `YOOKASSA_WEBHOOK_SECRET` — если подключаете онлайн-оплату (вебхук: `https://ваш-домен.ru/api/v1/billing/webhooks/yookassa`)
- `TELEGRAM_BOT_TOKEN` — при необходимости (можно задать и в ЛК руководителя -> «Автоматизация»)

После правки `.env` перезапустите сервер:
```bash
pm2 restart skladin --update-env
```

### 4. Выпустите бесплатный SSL-сертификат
Перед этим в DNS-панели домена направьте A-записи `@` и `www` на IP вашего облачного сервера Бегет:
```bash
certbot --nginx -d ваш-домен.ru -d www.ваш-домен.ru
```

---

## Запуск из исходников Git (альтернативный способ)

```bash
cd /var/www
git clone <URL_РЕПОЗИТОРИЯ> skladin
cd /var/www/skladin
bash scripts/vps-setup.sh ваш-домен.ru
```

Для последующих обновлений из Git достаточно:
```bash
cd /var/www/skladin
git pull
bash scripts/vps-deploy.sh
```

---

## Полезные команды на VPS

```bash
# Статус и логи сервера
pm2 status
pm2 logs skladin --lines 100

# Проверка состояния API и БД
curl -fsS http://127.0.0.1:3000/health

# Резервная копия базы SQLite (достаточно скопировать папку data/)
cp /var/www/skladin/data/pvz_relational.sqlite /var/www/skladin/data/backup_$(date +%F).sqlite
```
