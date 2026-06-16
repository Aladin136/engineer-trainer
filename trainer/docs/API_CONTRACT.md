# API Contract v1 (база: `/api`)

Аутентификация — Bearer JWT в заголовке `Authorization: Bearer <accessToken>`.

## Auth
- `POST /api/auth/register` `{email, password, displayName}` → 201 `{user, accessToken, refreshToken}`
- `POST /api/auth/login` `{email, password}` → `{user, accessToken, refreshToken}`
- `POST /api/auth/refresh` `{refreshToken}` → `{accessToken}`
- `GET  /api/auth/me` → `{user}`
- OAuth2 (заготовка): `GET /api/auth/oauth/:provider`, `GET /api/auth/oauth/:provider/callback`

`user = {id, email, displayName, role: "user"|"admin", xp, level, levelTitle, streakCount, createdAt}`
(`levelTitle` — единственный источник названия уровня, фронт не хардкодит свои названия)

## Directions
- `GET /api/directions` → `[{id, slug, title, description, icon, color, totalQuestions, answeredCount, masteredCount, progressPct}]`
- slugs: `java`, `go`, `architecture`, `tools`, `algorithms`, `trends`

## Questions
- `GET /api/directions/:slug/questions?mode=study|quiz` → `[Question]`
- `GET /api/questions/:id` → `Question`

`Question = {id, directionSlug, level: "senior"|"architect", type: "self"|"mcq", prompt, referenceAnswer, explanation, options:[{id,text,correct?}], followUps:[{question,answer}], tags:[string]}`
- `explanation` — развёрнутый разбор темы с примерами (вкладка «Разобраться»), markdown.
- `followUps` — массив объектов `{question, answer}` (отдельные карточки с пояснениями).
- `correct` у options отдаётся только в режиме study/после ответа.

## История ответов (для self-сравнения)
- `GET /api/questions/:id/history` → `[{userAnswer, selfRating, correct, xpGained, at}]` (последние 20 попыток пользователя по этому вопросу)

## Attempts
- `POST /api/attempts` `{questionId, selfRating?: "again"|"hard"|"good"|"easy", userAnswer?: string, selectedOptionId?}`
  → `{correct, xpGained, totalXp, level, levelTitle, leveledUp, newAchievements:[{code,title,icon,description}], streakCount, nextReviewAt}`
  (`userAnswer` — свободный текст ответа пользователя для self-вопросов, сохраняется в истории)

## Прогресс / геймификация
- `GET /api/me/progress` → `{totalXp, level, levelTitle, levelProgressPct, xpToNext, streakCount, longestStreak, byDirection:[{slug,answered,mastered,total,pct}], achievements:[Achievement], recentActivity:[{questionId,directionSlug,correct,at}]}`
- `GET /api/me/achievements` → `[Achievement]`
- `GET /api/leaderboard` → `[{rank, displayName, xp, level}]`

`Achievement = {code, title, description, icon, unlocked, unlockedAt?, progress: {current,target}}`

## Admin (role=admin)
- `GET /api/admin/users`, `PATCH /api/admin/users/:id` `{role?, active?}`
- `GET /api/admin/questions`, `POST /api/admin/questions`, `PUT /api/admin/questions/:id`, `DELETE /api/admin/questions/:id`
- `GET /api/admin/stats` → агрегаты

## Прочее
- `GET /api/health` → `{status:"ok"}`
- Frontend env: `VITE_API_BASE=/api`
