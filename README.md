<div align="center">

# 🎯 Java / Go Interview Trainer

### Геймифицированная платформа подготовки к Senior / Architect собеседованиям

*Учись как в игре: XP, уровни, стрики, бейджи и интервальные повторения — на реальных вопросах с собеседований.*

<br/>

![Go](https://img.shields.io/badge/Go-00ADD8?style=for-the-badge&logo=go&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

<br/>

[![🚀 Быстрый старт](https://img.shields.io/badge/🚀_Быстрый_старт-2ea44f?style=for-the-badge)](#-быстрый-старт)
[![🧠 Как устроено](https://img.shields.io/badge/🧠_Архитектура-5046e5?style=for-the-badge)](#%EF%B8%8F-архитектура)
[![🗺️ Roadmap](https://img.shields.io/badge/🗺️_Roadmap-f59e0b?style=for-the-badge)](#%EF%B8%8F-roadmap)

</div>

---

## ✨ Что это

Полноценное веб-приложение + банк из **150+ вопросов** с развёрнутыми разборами по шести направлениям. Не просто список вопросов, а тренажёр с прогрессом, геймификацией и режимом экзамена.

| | Направление | О чём |
|:--:|:--|:--|
| ☕ | **Java** | core, JVM/GC, concurrency, Virtual Threads, Spring |
| ⚡ | **Go** | runtime (GMP), goroutines, каналы, GC, stdlib |
| 🕸️ | **Архитектура** | system design, распределённые системы, паттерны |
| 🔧 | **Инструменты** | Kafka, Kubernetes, PostgreSQL, Redis, observability |
| 🧮 | **Алгоритмы + Behavioral** | структуры данных, сложность, STAR |
| 📈 | **Тренды 2026** | Virtual Threads, AI-раунды, FinOps в дизайне |

---

## 🎮 Возможности

- 🧩 **Два режима** — **Обучение** (свободное изучение с ответами и разборами) и **Экзамен** (10 случайных вопросов, скрытые ответы, счёт и экран результатов).
- 📚 **Глубокие разборы** — у каждого вопроса вкладки **Ответ / Разобраться / Follow-up** с примерами кода.
- ✍️ **Свои ответы** — пишешь ответ на открытый вопрос, сравниваешь с эталоном, видишь историю попыток.
- 🏆 **Геймификация** — XP, 20 уровней (Junior → Distinguished Architect), ежедневные стрики, **25 бейджей**, лидерборд.
- 🔁 **Интервальные повторения** — алгоритм SM-2 возвращает слабые темы, пока не закрепишь.
- 🔐 **Мультипользовательский режим** — регистрация, JWT (access + refresh), роли, **админка**, заготовка под OAuth2.
- 🌗 **Тёмная / светлая тема** с аккуратной палитрой и анимациями.

---

## 🚀 Быстрый старт

> Нужен только **Docker** 🐳

```bash
git clone https://github.com/<твой-логин>/java-go-trainer.git
cd "java-go-trainer/trainer"
cp .env.example .env       # при желании поменяй пароли и JWT_SECRET
docker compose up --build
```

| Сервис | Адрес |
|:--|:--|
| 🖥️ Фронтенд | http://localhost:3000 |
| ⚙️ API | http://localhost:8080/api/health |
| 👑 Админ по умолчанию | `admin@trainer.local` / `admin12345` |

---

## 🏗️ Архитектура

```mermaid
flowchart LR
    U([👤 Пользователь]) -->|HTTPS| F[🖥️ Frontend<br/>React + Vite + nginx]
    F -->|/api проксируется| B[⚙️ Backend<br/>Go · Gin · GORM]
    B -->|JWT, RBAC| B
    B --> DB[(🐘 PostgreSQL)]
    subgraph Backend-модули
      B --- A[🔐 auth · JWT]
      B --- G[🏆 gamification engine]
      B --- S[🌱 seed · 150+ вопросов]
    end
```

**Принципы:** слоистая архитектура с DI, stateless-JWT + RBAC, единый источник правил геймификации (`gamification.json`), 12-factor config, healthcheck + retry к БД, multi-stage Docker-образы.

---

## 🗂️ Структура

```
java-go trainer/
├── 📂 trainer/            # ⭐ веб-приложение
│   ├── backend/          # Go API (Gin, GORM, JWT, gamification, seed)
│   ├── frontend/         # React + TS + Vite + Tailwind
│   ├── shared/           # gamification.json — единые правила
│   ├── docs/             # API-контракт, спецификация геймификации
│   └── docker-compose.yml
├── 📂 questions/          # банк разборов по направлениям (.md)
└── 📂 memory/             # контекст подготовки и прогресс
```

---

## 🧩 Стек

| Слой | Технологии |
|:--|:--|
| **Backend** | Go · Gin · GORM · JWT · bcrypt |
| **Frontend** | React 18 · TypeScript · Vite · Tailwind · framer-motion · recharts |
| **Данные** | PostgreSQL 16 |
| **Инфра** | Docker Compose · nginx |

---

## 🗺️ Roadmap

- [x] Банк 150+ вопросов с разборами и follow-up
- [x] Режимы Обучение / Экзамен
- [x] Геймификация (XP, уровни, стрики, бейджи, SM-2)
- [x] Админка и мультиюзер
- [ ] 🧾 Транзакционность в записи попыток + версионируемые миграции
- [ ] 🔑 Рабочий OAuth2 (Google / GitHub)
- [ ] 🧱 Превратить ядро в **шаблон**: контент-паки (ПДД, сертификации, языки) со сменным правилом mastery
- [ ] 📊 Экспорт прогресса и аналитика по слабым темам

---

<div align="center">

### ⭐ Поставь звезду, если пригодилось

*Сделано для подготовки к Senior / Architect собеседованиям на Java и Go стеках.*

</div>
