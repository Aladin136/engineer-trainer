# 🚀 Деплой на VPS (CI/CD «по кнопке»)

Схема: **GitHub Actions** собирает образы → **GHCR** (GitHub Container Registry) → сервер по **SSH** делает `docker pull` и поднимает контейнеры. Сервер ничего не собирает, поэтому ему хватает **1 vCPU / 2 GB / 25 GB**.

```
GitHub (Run workflow) ──build──▶ GHCR ◀──pull── VPS (docker compose up -d)
```

---

## 1. Подготовка сервера (один раз)

Зайди на VPS по SSH и поставь Docker:

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # чтобы docker без sudo; перелогинься после этого
```

Открой порт приложения (пример для ufw):
```bash
sudo ufw allow 22
sudo ufw allow 80
sudo ufw enable
```

Создай папку деплоя и `.env` с реальными секретами:
```bash
mkdir -p ~/trainer-deploy && cd ~/trainer-deploy
nano .env
```
Содержимое `.env` возьми из `trainer/.env.prod.example` и **обязательно** поменяй:
- `BACKEND_IMAGE` / `FRONTEND_IMAGE` — впиши свой GitHub-owner в нижнем регистре, напр. `ghcr.io/alan/java-go-trainer-backend:latest`;
- `DB_PASSWORD`, `JWT_SECRET`, `ADMIN_PASSWORD` — длинные случайные значения;
- `FRONTEND_PORT=80` (приложение откроется на `http://IP_СЕРВЕРА`).

> `docker-compose.prod.yml` копировать вручную не нужно — его кладёт сам workflow при деплое.

---

## 2. SSH-ключ для CI (один раз)

На своей машине сгенерируй отдельный ключ для GitHub Actions:
```bash
ssh-keygen -t ed25519 -f deploy_key -N ""
```
Публичный ключ добавь на сервер:
```bash
ssh-copy-id -i deploy_key.pub ПОЛЬЗОВАТЕЛЬ@IP_СЕРВЕРА
# или вручную: содержимое deploy_key.pub → в ~/.ssh/authorized_keys на сервере
```
Приватный ключ (`deploy_key`, целиком) понадобится в секрете `SSH_PRIVATE_KEY`.

---

## 3. Токен для GHCR (чтобы сервер мог тянуть приватные образы)

GitHub → **Settings → Developer settings → Personal access tokens → Tokens (classic)** → создай токен с правом **`read:packages`**. Это значение пойдёт в секрет `GHCR_PAT`.

> Альтернатива: после первого билда зайти в свой профиль → **Packages** → у каждого пакета **Package settings → Change visibility → Public**. Тогда `GHCR_PAT` не нужен (сервер тянет публичные образы без логина).

---

## 4. Секреты репозитория

GitHub → репозиторий → **Settings → Secrets and variables → Actions → New repository secret**. Добавь:

| Секрет | Значение |
|:--|:--|
| `SSH_HOST` | IP сервера |
| `SSH_USER` | пользователь на сервере (напр. `ubuntu` / `root`) |
| `SSH_PORT` | `22` (или свой) |
| `SSH_PRIVATE_KEY` | весь приватный ключ `deploy_key` |
| `GHCR_PAT` | токен с `read:packages` (если образы приватные) |

---

## 5. Запуск деплоя «по кнопке»

GitHub → вкладка **Actions** → workflow **🚀 Build & Deploy** → **Run workflow** → ветка `main` → **Run**.

Что произойдёт: соберутся два образа, запушатся в GHCR, сервер подтянет их и поднимет. Через 1–3 минуты открывай:

```
http://IP_СЕРВЕРА
```
Логин админа — из `ADMIN_EMAIL` / `ADMIN_PASSWORD` в `.env`.

---

## 6. Обновления и эксплуатация

- **Выкатить новую версию:** снова Actions → Run workflow. (Хочешь автодеплой на каждый push — добавь `push: { branches: [main] }` в `.github/workflows/deploy.yml`.)
- **Логи:** `cd ~/trainer-deploy && docker compose -f docker-compose.prod.yml logs -f`
- **Статус:** `docker compose -f docker-compose.prod.yml ps`
- **Бэкап БД:** `docker compose -f docker-compose.prod.yml exec db pg_dump -U trainer trainer > backup.sql`
- **CI-проверка сборки** (`ci.yml`) гоняется на каждый push/PR в `trainer/**` — ловит ошибки до деплоя.

---

## Что дальше (по желанию)
- 🔒 Домен + HTTPS: поставить **Caddy** или **Traefik** перед фронтендом — автоматический Let's Encrypt в 5 строк конфига.
- 🔁 Иммутабельные релизы: деплоить тег `:${{ github.sha }}` вместо `:latest` для точного отката.
