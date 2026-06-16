# Java/Go Interview Trainer

Геймифицированный тренажёр для подготовки к Senior/Architect собеседованиям по Java и Go.
6 направлений (Java, Go, Архитектура, Инструменты, Алгоритмы+Behavioral, Тренды), XP/уровни,
стрики, бейджи, интервальные повторения, лидерборд, админка и мультипользовательский режим.

## Стек
- **Backend:** Go (Gin) + GORM + PostgreSQL, JWT-аутентификация (access + refresh), роли user/admin, заготовка под OAuth2.
- **Frontend:** React + TypeScript + Vite + Tailwind + framer-motion + recharts.
- **Инфраструктура:** Docker Compose (db + backend + frontend/nginx).

## Быстрый старт

```bash
cd trainer
cp .env.example .env        # при желании поменяйте пароли и JWT_SECRET
docker compose up --build
```

После сборки:
- Фронтенд: http://localhost:3000
- API: http://localhost:8080/api/health
- Админ по умолчанию: `admin@trainer.local` / `admin12345` (меняется в `.env`)

Зарегистрируйте обычного пользователя через UI или войдите админом, чтобы попасть в админку.

## Структура
```
trainer/
├── backend/            # Go API (Gin, GORM, JWT, gamification engine, seed)
│   └── internal/{config,models,database,auth,gamification,handlers,seed}
├── frontend/           # React + Vite SPA (nginx в проде)
├── shared/             # gamification.json — единый источник правил геймификации
├── docs/               # API_CONTRACT.md, GAMIFICATION.md
├── docker-compose.yml
└── .env.example
```

## Геймификация
Правила в `shared/gamification.json` (XP, 20 уровней, стрики, SM-2 интервалы, 25 бейджей).
Бэкенд встраивает копию (`backend/internal/gamification/gamification.json`) и применяет её при ответах.

## Контент
Стартовый набор из 48 вопросов (`backend/internal/seed/questions.json`) заполняется при первом запуске.
Позже можно добавить импортёр из `../questions/*.md`. Вопросы редактируются через админку.

## OAuth2
Эндпоинты `/api/auth/oauth/:provider` зарезервированы (возвращают 501). Для включения добавьте
credentials провайдера в `.env` и реализуйте обмен токенами — модель `User` уже хранит `OAuthProvider/OAuthSubject`.

## Разработка без Docker
- Backend: `cd backend && go mod tidy && go run ./` (нужен запущенный PostgreSQL и переменные DB_*).
- Frontend: `cd frontend && npm install && npm run dev` (Vite на http://localhost:5173, проксирование настройте на API).
- Проверка типов фронта: `npm run typecheck`.
