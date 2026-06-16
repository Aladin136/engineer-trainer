# Лог запущенных агентов

Все агенты запускались на модели **Claude Sonnet** (subagent_type: general-purpose), формат вывода — вопрос + эталонный ответ + follow-up + trade-offs, язык русский, уровень Senior+Architect поровну.

## Сессия 2026-06-14 — сборка банка вопросов

| # | Агент / модель | Задание | Результат |
|---|----------------|---------|-----------|
| 1 | Java-эксперт (sonnet) | Банк вопросов по Java: core, generics, коллекции, concurrency, JVM internals, GC, профилирование, Java 8-21, Spring/Boot, тестирование, архитектура на Java | `questions/java.md` — ~2270 строк |
| 2 | Go-эксперт (sonnet) | Банк по Go: основы, интерфейсы, embedding, generics, concurrency (goroutines/channels/sync/context/паттерны), memory model, runtime/scheduler (GMP), GC, ошибки, stdlib, modules, профилирование, архитектура. Акцент на отличия от Java | `questions/go.md` — ~4171 строк, 55 вопросов |
| 3 | Архитектор (sonnet) | System design и взаимодействие сервисов: CAP/PACELC, масштабирование, кэширование, микросервисы, sync/async, event-driven (ES/CQRS/saga/outbox), надёжность, согласованность данных, паттерны, БД, безопасность, NFR + 8 System Design кейсов | `questions/architecture.md` — ~2097 строк, 35+ вопросов, 8 кейсов |
| 4 | Спец по инструментам (sonnet) | Kafka/очереди, Kubernetes/Docker, PostgreSQL, Redis, NoSQL, observability (Prometheus/Grafana/OTel), CI/CD, cloud/IaC | `questions/tools.md` — ~2830 строк, 72 вопроса |
| 5 | Алгоритмы + behavioral (sonnet) | Алгоритмы и структуры данных (код на Java и Go) + behavioral/leadership (STAR), вопросы кандидата | `questions/algorithms-behavioral.md` — ~2340 строк |
| 6 | Ресёрчер (sonnet) | Веб-ресёрч актуальных вопросов собесов 2025-2026 (Java/Go/system design/инструменты), форматы и тренды | `questions/trends-2026.md` — ~440 строк, 44 источника |

## Сессия 2026-06-14 — сборка тренажёра (trainer/)

| # | Агент / модель | Задание | Результат |
|---|----------------|---------|-----------|
| 7 | UI/UX дизайнер (sonnet) | Фронтенд React+TS+Vite+Tailwind+framer-motion+recharts: дашборд с 6 направлениями-кнопками, квиз, профиль, лидерборд, админка, тёмная/светлая тема, геймификация | 37 файлов в `trainer/frontend/` |
| 8 | Геймификатор (sonnet) | Механики: XP-формулы, 20 уровней, стрики, SM-2 повторения, 25 бейджей | `trainer/docs/GAMIFICATION.md` + `trainer/shared/gamification.json` |

Бэкенд (Go/Gin/GORM/JWT/Postgres), seed (48 вопросов), Docker/compose — написаны основным агентом.

## Сессия 2026-06-15 — доработки тренажёра (фидбэк Алана)

| # | Агент / модель | Задание | Результат |
|---|----------------|---------|-----------|
| 9 | UI-субагент (sonnet) | Тёмная палитра на CSS-переменных (убрать белые карточки), вкладки Ответ/Разобраться/Follow-up, textarea для self-ответа + история, фикс рассинхрона уровня (единый levelTitle) | переработан `trainer/frontend/` + react-markdown |
| 10 | Контент java/go/arch (sonnet) | explanation + ответы на follow-up из questions/*.md | parts/{java,go,architecture}.json (27 вопросов) |
| 11 | Контент tools/algo/trends (sonnet) | то же | parts/{tools,algorithms,trends}.json (21 вопрос) |

Part-файлы смержены в `trainer/backend/internal/seed/questions.json` (48 вопросов, explanation ~163 слова, 97 follow-up'ов). Контент-агент с одним общим файлом падал по лимиту вывода — разбили на части по направлениям.

## Сессия 2026-06-15 (вечер) — режимы и расширение банка

- Фикс белых карточек: причина — селектор `:not(.dark)` матчил каждый элемент и переопределял CSS-переменные светлыми. Исправлено на `html:not(.dark)`.
- Бэкенд: квиз = 10 случайных вопросов, обучение = весь банк направления.
- 6 контент-агентов (sonnet) расширили банк из questions/*.md → 152 вопроса (java 29, go 29, arch 27, tools 27, algo 26, trends 14), 89 self / 63 mcq. Мерж из parts/*_a.json,*_b.json с дедупом по prompt.
- UI-агент (sonnet): два разных режима — «Экзамен» (скрытые ответы, счёт, экран результатов) и «Обучение» (свободное изучение), ModePicker при входе. Файлы: DirectionPage.tsx, QuestionCard.tsx.

### Заметки по запуску
- Первый запуск агентов 3 (архитектура) частично упал: агент пытался вернуть весь текст в ответе и превысил лимит вывода 32K токенов. Перезапущен с инструкцией писать в файл частями и возвращать только короткое резюме — успешно.
- Агент 4 (инструменты) при первом успешном запуске записал файл по буквальному Windows-пути; файл вручную перенесён в `questions/tools.md`.

_Обновлено: 2026-06-14_
