# Память проекта: java-go trainer

Подготовка Алана к техническим собеседованиям уровня **Senior / Architect** на стеках Java и Go.
Индекс ниже — точка входа для любой сессии. Читай его первым, затем нужные тематические файлы.

## Индекс

- [Профиль кандидата](profile.md) — уровень, стек, цель, сроки
- [Предпочтения и формат](preferences.md) — как Алан любит готовиться, язык, формат сессий
- [Прогресс и оценки](progress.md) — журнал прокачки тем и оценок знаний
- [Лог агентов](agents-log.md) — какие агенты, на какой модели и с каким заданием запускались

## Банк вопросов (папка ../questions/)

- `questions/java.md` — Java core, JVM/GC, concurrency, collections, Spring (~2270 строк)
- `questions/go.md` — Go core, runtime, goroutines, GC, stdlib (~4171 строк)
- `questions/architecture.md` — system design, распределённые системы, 8 кейсов (~2097 строк)
- `questions/tools.md` — Kafka, K8s, PostgreSQL, Redis, observability, CI/CD, cloud (72 вопроса)
- `questions/algorithms-behavioral.md` — алгоритмы/структуры данных + behavioral/STAR (~2340 строк)
- `questions/trends-2026.md` — актуальные тренды собесов 2025-2026 (веб-ресёрч, 44 источника)

Формат банка: вопрос + эталонный ответ + follow-up'ы + trade-offs, на русском, Senior+Architect.

## Тренажёр-платформа (папка ../trainer/)

Геймифицированное веб-приложение для тренировки. Стек: Go (Gin+GORM+JWT) + PostgreSQL + React/Vite/Tailwind, всё в Docker Compose.
- 6 направлений отдельными кнопками, XP/20 уровней, стрики, 25 бейджей, SM-2 повторения, лидерборд, админка, мультиюзер, OAuth2-ready.
- Запуск: `cd trainer && cp .env.example .env && docker compose up --build` → фронт на :3000, API на :8080. Админ по умолчанию admin@trainer.local / admin12345.
- Контент: 48 seed-вопросов; правила геймификации в `trainer/shared/gamification.json`.
- Важно: Go/npm/Docker в песочнице не запускаются — сборка и проверка визуала только на машине Алана. Код провалидирован статически.

## Главное в двух строках

- Цель: пройти собес Senior→Architect (Java основной, Go второй), горизонт ~2-4 недели, интенсив.
- Банк вопросов готов (см. выше). Дальше: диагностика → роадмап на 2-4 недели → карточки по фактуре.

_Обновлено: 2026-06-14_
