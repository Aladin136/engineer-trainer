# Банк вопросов: System Design и Архитектура (Senior / Architect)

## Оглавление

1. [Основы распределённых систем](#1-основы-распределённых-систем)
2. [Масштабирование](#2-масштабирование)
3. [Кэширование](#3-кэширование)
4. [Микросервисы](#4-микросервисы)
5. [Взаимодействие сервисов](#5-взаимодействие-сервисов)
6. [Событийная архитектура](#6-событийная-архитектура)
7. [Надёжность](#7-надёжность)
8. [Согласованность данных](#8-согласованность-данных)
9. [Архитектурные паттерны](#9-архитектурные-паттерны)
10. [Базы данных и персистентность](#10-базы-данных-и-персистентность)
11. [Безопасность архитектуры](#11-безопасность-архитектуры)
12. [Нефункциональные требования и оценки](#12-нефункциональные-требования-и-оценки)
13. [System Design кейсы](#13-system-design-кейсы)

---

## 1. Основы распределённых систем

### Вопрос 1.1 — Объясните теорему CAP. Применима ли она к реальным системам?

**Эталонный ответ:**

Теорема CAP (Brewer, 2000) утверждает: распределённая система не может одновременно гарантировать все три свойства:

- **Consistency (C)** — каждый узел возвращает актуальные данные (последнее успешно подтверждённое значение).
- **Availability (A)** — каждый запрос получает ответ (не обязательно актуальные данные).
- **Partition Tolerance (P)** — система продолжает работать при потере сетевых сообщений между узлами.

В реальных системах сетевые разделения (network partition) неизбежны, поэтому P — обязательное условие. Выбор стоит между **CP** и **AP**:

- **CP** (Zookeeper, HBase, etcd): при partition система предпочтёт вернуть ошибку, чем рискнуть отдать стale-данные.
- **AP** (Cassandra, DynamoDB, CouchDB): при partition система отвечает, но данные могут быть устаревшими.

**Ограничения CAP:** теорема бинарна — в жизни это спектр. PACELC расширяет её: даже без partition существует trade-off между latency и consistency. Современные БД (Spanner, CockroachDB) называют себя «CA», используя TrueTime или HLC для минимизации window inconsistency.

**Follow-up вопросы:**
- Как Cassandra реализует eventual consistency? Что такое read repair и hinted handoff?
- Можете привести пример, когда CP-система всё равно может вернуть stale data?
- Как PACELC дополняет CAP?

**Trade-offs / на что смотрит интервьюер:**
- Понимание, что P не выбирается — она задана физикой сети.
- Способность соотнести теорему с конкретными продуктами.
- Осознание ограничений теоремы (бинарность, отсутствие учёта latency).

---

### Вопрос 1.2 — Объясните PACELC. Как он меняет принятие архитектурных решений?

**Эталонный ответ:**

PACELC (Daniel Abadi, 2012) — расширение CAP:
- **При Partition:** выбор между **A**vailability и **C**onsistency (как в CAP).
- **Else (нет partition):** выбор между **L**atency и **C**onsistency.

Формула: **PAC/ELC**.

Примеры классификации:
| Система | При partition | Без partition |
|---------|--------------|--------------|
| DynamoDB | AP | EL (низкая latency, eventual consistency) |
| Spanner | CP | EC (сильная consistency, выше latency) |
| Cassandra | AP | EL (tunable consistency) |
| MySQL (синхронная репликация) | CP | EC |
| Riak | AP | EL |

**Практическое значение:** при проектировании интернет-магазина счётчик просмотров товара — AP/EL (потеря нескольких просмотров допустима). Баланс денежного счёта — CP/EC (stale data недопустимы).

**Follow-up вопросы:**
- Как DynamoDB Strongly Consistent Reads решают проблему EL?
- Cassandra позволяет tunable consistency — как выбрать quorum?

**Trade-offs / на что смотрит интервьюер:**
- Понимание, что latency vs consistency актуально даже в «нормальной» работе системы.
- Умение применить модель к конкретному домену.

---

### Вопрос 1.3 — Виды консистентности: от сильной до eventual. Когда что выбирать?

**Эталонный ответ:**

Иерархия (от сильной к слабой):

1. **Linearizability (Strict Consistency)** — операция выглядит атомарной мгновенно. Все клиенты видят одно состояние. Стоит дорого (синхронный quorum). Пример: etcd, Zookeeper.

2. **Sequential Consistency** — все операции видны всем в одном порядке, но не обязательно реальном времени. Используется в некоторых distributed lock системах.

3. **Causal Consistency** — причинно связанные операции видны в правильном порядке. Независимые — могут быть в любом. MongoDB поддерживает causally consistent sessions.

4. **Read-Your-Writes / Monotonic Read** — клиент всегда видит свои записи; никогда не видит более старые версии, чем видел раньше. Важно для UX (пользователь изменил профиль — видит изменение).

5. **Eventual Consistency** — гарантия: если остановить запись, все реплики сойдутся. Без временного bound. DynamoDB default, Cassandra default.

6. **Session Consistency** — eventual consistency в рамках одной сессии. Компромисс между performance и UX.

**Выбор модели:**
- Финансы, инвентарь (критична корректность) → Linearizability или Sequential.
- Профиль пользователя, лента → Read-your-writes достаточно.
- Счётчики лайков, рейтинги → Eventual consistency.

**Follow-up вопросы:**
- Что такое conflict resolution в eventual consistent системах? Vector clocks vs last-write-wins?
- Как реализовать read-your-writes при горизонтальном масштабировании?

**Trade-offs / на что смотрит интервьюер:**
- Не просто перечисление, а понимание когда и почему.
- Знание конкретных реализаций.

---

### Вопрос 1.4 — Партиционирование данных: стратегии и их trade-offs.

**Эталонный ответ:**

Партиционирование (sharding) — разделение данных между узлами для горизонтального масштабирования.

**Стратегии:**

1. **Range partitioning** — по диапазону ключа (A-M → shard1, N-Z → shard2).
   - Плюс: эффективные range queries.
   - Минус: hotspot (все новые записи в последний shard, если ключ — timestamp).

2. **Hash partitioning** — `shard = hash(key) % N`.
   - Плюс: равномерное распределение.
   - Минус: range queries неэффективны; при добавлении узла — resharding.

3. **Consistent hashing** — узлы и ключи на кольце. При добавлении узла перемещается 1/N данных.
   - Плюс: минимальный resharding.
   - Минус: неравномерность (виртуальные узлы решают проблему).

4. **Directory-based** — lookup service хранит маппинг ключ→shard.
   - Плюс: гибкость, можно перемещать данные.
   - Минус: lookup service — single point of failure; дополнительный hop.

**Проблемы:**
- **Hotspot** — все запросы на один shard. Решение: compound key, случайный суффикс (но усложняет reads).
- **Cross-shard queries** — дорогие JOIN-ы. Решение: денормализация или scatter-gather.
- **Rebalancing** — при изменении числа shards. Consistent hashing минимизирует.

**Follow-up вопросы:**
- Как сделать cross-shard транзакцию?
- Cassandra использует consistent hashing с virtual nodes — как это работает?
- Как выбрать partition key в DynamoDB, чтобы избежать hot partition?

**Trade-offs / на что смотрит интервьюер:**
- Знание конкретных алгоритмов, а не просто «есть несколько стратегий».
- Понимание operational сложности resharding в продакшене.

---

### Вопрос 1.5 — Репликация: синхронная vs асинхронная. Leader-follower vs leaderless.

**Эталонный ответ:**

**Синхронная репликация:**
- Лидер ждёт подтверждения от follower(ов) перед ответом клиенту.
- Плюс: strong consistency, нет потери данных при failover.
- Минус: latency = latency лидера + сетевое RTT до follower; follower падает — весь write блокируется.
- Применение: банковские транзакции, критические метаданные.

**Асинхронная репликация:**
- Лидер отвечает клиенту сразу, реплицирует в фоне.
- Плюс: низкая latency, лидер не зависит от follower.
- Минус: при failover возможна потеря подтверждённых данных (если лидер упал до репликации).
- Применение: read replicas, analytics, logging.

**Semi-synchronous** (MySQL default): один follower синхронный, остальные асинхронные.

**Leader-Follower (Master-Replica):**
- Все записи → лидеру, чтения → follower (или лидеру для strong consistency).
- Failover: promotion follower в лидеры (автоматически — Raft/Paxos, вручную — риск split-brain).
- Пример: PostgreSQL, MySQL, MongoDB (replica set).

**Multi-Leader (Active-Active):**
- Несколько узлов принимают записи.
- Применение: мультирегиональные системы.
- Проблема: conflict resolution (last-write-wins, CRDTs, custom merge).

**Leaderless (Dynamo-style):**
- Клиент пишет на W узлов, читает с R узлов. При W + R > N гарантия overlap.
- Versioning: vector clocks или version numbers для conflict detection.
- Пример: Cassandra, DynamoDB, Riak.

**Follow-up вопросы:**
- Что такое replication lag и как он влияет на пользователя?
- Как Raft обеспечивает consensus при выборе нового лидера?
- Что такое split-brain и как его предотвратить?

**Trade-offs / на что смотрит интервьюер:**
- Понимание operational рисков каждого подхода.
- Способность выбрать стратегию под требования durability vs latency.

---

## 2. Масштабирование

### Вопрос 2.1 — Вертикальное vs горизонтальное масштабирование. Когда что применять?

**Эталонный ответ:**

**Вертикальное (Scale Up):**
- Добавление ресурсов к одному узлу: CPU, RAM, SSD, сеть.
- Плюсы: простота (нет изменений в коде), ACID без distributed overhead.
- Минусы: физический потолок (самый большой инстанс), единая точка отказа, downtime при апгрейде, стоимость растёт нелинейно.
- Когда: OLTP БД с нагрузкой до разумного предела, stateful legacy-системы, начальная стадия продукта.

**Горизонтальное (Scale Out):**
- Добавление узлов, распределение нагрузки между ними.
- Плюсы: теоретически неограниченный scale, высокая доступность, commodity hardware.
- Минусы: сложность (distributed systems проблемы), нужен stateless дизайн или distributed state management.
- Когда: веб-tier, stateless сервисы, большие данные, когда vertical limit достигнут.

**Гибридный подход (реальная практика):**
1. Сначала вертикально масштабируем до разумного предела (дёшево и просто).
2. Добавляем caching, read replicas.
3. Затем горизонтально масштабируем stateless слои.
4. В последнюю очередь — шардируем БД (это дорогостояще операционно).

**Follow-up вопросы:**
- Как сделать stateful сервис горизонтально масштабируемым?
- Что такое «shared nothing» архитектура?

**Trade-offs / на что смотрит интервьюер:**
- Практический прагматизм: не всегда нужно сразу горизонтальное.
- Понимание, что сложность — это тоже cost.

---

### Вопрос 2.2 — Load Balancing: L4 vs L7. Алгоритмы распределения.

**Эталонный ответ:**

**L4 Load Balancer (Transport Layer):**
- Работает с TCP/UDP пакетами без понимания содержимого.
- Распределяет на основе IP:port.
- Быстрый (аппаратный или kernel-level).
- Не может: sticky sessions по cookie, route по URL path, SSL termination (без дополнительной настройки).
- Примеры: AWS NLB, HAProxy в TCP-режиме, IPVS.

**L7 Load Balancer (Application Layer):**
- Понимает HTTP/HTTPS, gRPC, WebSocket.
- Может: route по URL, headers, cookie; SSL termination; request modification; health check по HTTP endpoint.
- Медленнее L4 (парсинг запроса), но крайне гибок.
- Примеры: Nginx, AWS ALB, Envoy, HAProxy в HTTP-режиме.

**Алгоритмы:**

| Алгоритм | Описание | Когда использовать |
|----------|----------|-------------------|
| Round Robin | По очереди | Однородные сервера, одинаковые запросы |
| Weighted Round Robin | С весами | Серверы разной мощности |
| Least Connections | К серверу с min активных conn | Долгие запросы (long-polling, streaming) |
| Least Response Time | К серверу с min latency + conn | Оптимизация latency |
| IP Hash | hash(client IP) → сервер | Sticky sessions без cookie (stateful) |
| Consistent Hashing | Кольцо для cache locality | CDN, cache clusters |
| Random | Случайный выбор | Прост, работает при гомогенном пуле |

**Health Checks:**
- Passive: наблюдение за ошибками реального трафика.
- Active: периодический ping/HTTP-запрос к health endpoint.

**Follow-up вопросы:**
- Как обеспечить sticky sessions без нарушения stateless принципа?
- Что происходит при failover: как LB обнаруживает, что сервер упал?
- Как работает Global Server Load Balancing (GSLB) через DNS?

**Trade-offs / на что смотрит интервьюер:**
- Понимание разницы L4/L7 не только теоретически, но в контексте (когда NLB, когда ALB).
- Знание алгоритмов и их применимости.

---

### Вопрос 2.3 — Stateless vs Stateful сервисы. Как хранить сессии при горизонтальном масштабировании?

**Эталонный ответ:**

**Stateless:**
- Сервис не хранит состояние между запросами.
- Любой инстанс может обработать любой запрос.
- Горизонтальное масштабирование тривиально.
- Примеры: REST API без server-side session, функции, serverless.

**Stateful:**
- Сервис хранит состояние (в памяти или локально).
- Требует sticky routing или external state.
- Сложнее в масштабировании и failover.
- Примеры: WebSocket-сессии, игровые серверы, stateful stream processors.

**Управление сессиями при scale-out:**

1. **Sticky Sessions (session affinity):** LB всегда роутит клиента на один сервер. Минус: неравномерное распределение, при падении сервера — потеря сессии.

2. **Centralized Session Store (рекомендовано):** Redis/Memcached хранит сессии. Любой инстанс получает сессию по session ID из cookie.
   ```
   Client → LB → Any App Server → Redis (session lookup) → Response
   ```

3. **JWT (stateless tokens):** состояние зашито в подписанном токене. Минус: нельзя инвалидировать без blacklist; размер токена растёт.

4. **Database-backed sessions:** медленно для высоконагруженных систем.

**Follow-up вопросы:**
- Как реализовать distributed rate limiting при stateless сервисах?
- JWT vs opaque session token: когда что предпочтительнее?

**Trade-offs / на что смотрит интервьюер:**
- Осознание, что «stateless» — это перенос состояния, а не его устранение.
- Понимание компромиссов JWT vs server-side sessions.

---

## 3. Кэширование

### Вопрос 3.1 — Стратегии кэширования: cache-aside, write-through, write-behind, read-through.

**Эталонный ответ:**

**Cache-Aside (Lazy Loading) — самый распространённый:**
```
Read: cache miss → DB → populate cache → return
Write: update DB → invalidate/update cache
```
- Плюс: кешируется только то, что реально читается; cache failure не блокирует операцию.
- Минус: первый запрос — cache miss (cold start); risk stale data при параллельных writes.
- Применение: большинство веб-приложений, Redis + PostgreSQL.

**Read-Through:**
```
App → Cache → (miss) → Cache загружает из DB → Cache → App
```
- Логика загрузки в самом cache (или cache library).
- Плюс: прозрачно для приложения.
- Минус: первый запрос медленный; нужен cache, поддерживающий этот паттерн.

**Write-Through:**
```
Write → Cache → (синхронно) → DB → ответ клиенту
```
- Каждая запись идёт в cache и DB синхронно.
- Плюс: cache всегда актуален, нет stale data.
- Минус: write latency выше; пишем в cache данные, которые возможно не будут читаться (cache pollution). Пример: write-heavy системы с редкими reads.

**Write-Behind (Write-Back):**
```
Write → Cache → ответ клиенту → (асинхронно) → DB
```
- Плюс: низкая write latency.
- Минус: риск потери данных если cache упадёт до flush в DB; eventual consistency.
- Применение: analytics counters, игровые очки, где небольшая потеря допустима.

**Refresh-Ahead:**
- Cache автоматически обновляет данные до истечения TTL на основе предсказания популярности.
- Сложно реализовать; используется в CDN.

**Follow-up вопросы:**
- Как решить проблему stale data при cache-aside?
- Как работает cache warming?

**Trade-offs / на что смотрит интервьюер:**
- Знание не только названий, но реальных последствий каждого паттерна.
- Умение выбрать паттерн под конкретный use case.

---

### Вопрос 3.2 — Инвалидация кэша: стратегии и проблемы. Cache stampede.

**Эталонный ответ:**

**Стратегии инвалидации:**

1. **TTL (Time-To-Live):** данные устаревают по времени. Просто, но может быть stale в течение TTL. Выбор TTL — баланс между freshness и hit rate.

2. **Event-based invalidation:** при изменении данных публикуется событие, cache подписан. Сложнее, но актуальнее. Риск: event потерян → stale cache forever.

3. **Write-through invalidation:** при записи в DB одновременно инвалидируется cache. Атомарность сложна: что если DB OK, cache error?

4. **Versioned keys:** `user:123:v45` — при изменении инкрементируется версия. Старые ключи постепенно вытесняются по LRU. Просто, но растёт количество ключей.

**Проблема: Cache Invalidation — одна из двух сложных проблем CS.**

**Cache Stampede (Thundering Herd):**
Сценарий: популярная запись в cache истекает (TTL). Одновременно 10 000 запросов идут в DB → DB перегружается.

**Решения:**
1. **Mutex/Lock:** первый запрос устанавливает lock и регенерирует cache; остальные ждут. Минус: ожидающие запросы блокируются.
2. **Probabilistic Early Expiration (XFetch):** с определённой вероятностью регенерировать cache чуть раньше истечения TTL. Вероятность растёт по мере приближения к TTL.
3. **Stale-While-Revalidate:** отдавать stale данные, пока cache обновляется в фоне.
4. **Background refresh:** не ждать TTL, обновлять cache по расписанию до истечения.

**Follow-up вопросы:**
- Как atomically invalidate cache при обновлении в распределённой системе?
- Что такое dog-piling и как оно связано со stampede?

**Trade-offs / на что смотрит интервьюер:**
- Понимание, что кэширование — не серебряная пуля.
- Знание XFetch или других нетривиальных решений stampede.

---

### Вопрос 3.3 — CDN: принципы работы, стратегии кэширования на edge.

**Эталонный ответ:**

**CDN (Content Delivery Network):** сеть edge-серверов, географически распределённых ближе к пользователям.

**Как работает:**
1. DNS-запрос → anycast routing → ближайший PoP (Point of Presence).
2. Edge-сервер проверяет cache. Cache hit → отвечает (минимальная latency).
3. Cache miss → origin pull (запрос к origin-серверу) → кешируется на edge → ответ клиенту.

**Типы контента:**
- **Static (images, JS, CSS):** идеально для CDN, длинный TTL (версионирование через hash в имени файла).
- **Dynamic (API responses):** CDN может кешировать при правильных Cache-Control headers; Surrogate-Control для edge-specific TTL.
- **Streaming:** CDN с поддержкой HLS/DASH chunked streaming (Akamai, CloudFront).

**Cache-Control для CDN:**
```
Cache-Control: public, max-age=86400, s-maxage=604800
```
- `max-age` — TTL в браузере.
- `s-maxage` — TTL на shared cache (CDN).
- `stale-while-revalidate` — позволяет CDN отдавать stale, пока обновляется.

**Cache Invalidation в CDN:**
- **Purge by URL:** дорого при масштабе.
- **Surrogate keys (Cache Tags):** тегируем контент, инвалидируем по тегу (Varnish, Fastly, CloudFront).
- **Versioning:** `style.v3.css` — старые файлы автоматически вытесняются.

**Edge Computing:** CDN как платформа для выполнения кода (Cloudflare Workers, Lambda@Edge) — логика ближе к пользователю.

**Follow-up вопросы:**
- Как обеспечить security при CDN (HTTPS, DDoS protection)?
- Как работает CDN для API (не только статики)?

**Trade-offs / на что смотрит интервьюер:**
- Понимание не только «CDN ускоряет», но и operational нюансов (invalidation, cost, security).

---

## 4. Микросервисы

### Вопрос 4.1 — Монолит vs Микросервисы. Когда переходить?

**Эталонный ответ:**

**Монолит:**
- Все компоненты в одном deployable unit.
- Плюсы: простота разработки и отладки, отсутствие network overhead, простые транзакции (local ACID), легче для маленьких команд.
- Минусы: масштабирование только целиком, deployment risk (изменение одного компонента — деплой всего), технологический lock-in, при росте — coupling и сложность.

**Микросервисы:**
- Независимые сервисы, развёртываемые отдельно, общающиеся через сеть.
- Плюсы: независимое масштабирование, независимые deployment, технологическое разнообразие, fault isolation.
- Минусы: distributed systems complexity (сеть ненадёжна, latency, partial failure), сложность тестирования, operational overhead (K8s, service discovery, observability).

**Distributed Monolith — антипаттерн:**
- Выглядит как микросервисы (отдельные процессы), но тесно связан (синхронные вызовы цепочкой, общая БД, нельзя деплоить независимо).
- Худшее из обоих миров: complexity микросервисов без их плюсов.

**Когда переходить к микросервисам:**
- Команда > 8-10 человек (правило двух пицц Amazon).
- Разные компоненты требуют разного масштабирования.
- Разные компоненты требуют разной скорости деплоя.
- Явно выраженные bounded contexts с чёткими boundaries.
- Уже есть strong DevOps-культура и tooling.

**Когда НЕ стоит:**
- Продукт не достиг product-market fit.
- Команда маленькая.
- Нет опыта в distributed systems.

**Follow-up вопросы:**
- Как разложить монолит на микросервисы? Strangler Fig Pattern.
- Что такое Modular Monolith и когда это лучшее из двух миров?

**Trade-offs / на что смотрит интервьюер:**
- Отсутствие dogmatism: микросервисы — не всегда лучше.
- Понимание organizational и operational аспектов, не только технических.

---

### Вопрос 4.2 — Декомпозиция на микросервисы: DDD и Bounded Contexts.

**Эталонный ответ:**

**Domain-Driven Design (DDD) как инструмент декомпозиции:**

**Bounded Context:** явная граница, внутри которой конкретная доменная модель последовательна. В разных контекстах одно слово может означать разное (Customer в Sales ≠ Customer в Delivery).

**Процесс декомпозиции:**

1. **Event Storming** — воркшоп: все domain events записываются на стикеры (оранжевые), команды (синие), агрегаты (жёлтые), policy (сиреневые). Выявляются natural boundaries.

2. **Идентификация Bounded Contexts** — группировка событий по cohesion. Каждый BC — кандидат в микросервис.

3. **Context Map** — отношения между контекстами:
   - **Shared Kernel:** общая модель (tight coupling, изменять вместе).
   - **Customer-Supplier:** upstream/downstream зависимость.
   - **Anti-Corruption Layer (ACL):** трансляция между моделями.
   - **Published Language:** открытый протокол (Swagger, Avro schema).

**Принципы правильной декомпозиции:**
- **High cohesion внутри сервиса:** всё, что меняется вместе — живёт вместе.
- **Loose coupling между сервисами:** минимальные зависимости, общение через события/API.
- **Single Responsibility:** сервис отвечает за один bounded context.
- **Размер сервиса:** не по строкам кода, а по команде (один сервис — одна небольшая команда).

**Antipatterns:**
- **Too fine-grained (nanoservices):** CRUD-сервис на каждую таблицу — overhead без выгоды.
- **Too coarse-grained:** один сервис = монолит.
- **Data-driven decomposition:** по таблицам БД, а не по бизнес-логике.

**Follow-up вопросы:**
- Как обрабатывать shared data (например, User существует во многих контекстах)?
- Что такое Aggregate в DDD и как он влияет на границы транзакций?

**Trade-offs / на что смотрит интервьюер:**
- Знание DDD не поверхностное, а применимое к реальной декомпозиции.
- Осознание, что правильные boundaries = залог успеха микросервисной архитектуры.

---

## 5. Взаимодействие сервисов

### Вопрос 5.1 — REST vs gRPC vs GraphQL: когда что выбирать?

**Эталонный ответ:**

**REST:**
- HTTP/1.1 (или 2), JSON/XML, stateless, ресурсо-ориентированный.
- Плюсы: универсальность, простота, cacheability (GET), огромная экосистема, понятен любому.
- Минусы: overfetching/underfetching, нет строгого типизирования без дополнительных инструментов (OpenAPI), HTTP/1.1 head-of-line blocking.
- Когда: публичные API, интеграция с third-party, browser clients, когда важна простота.

**gRPC:**
- HTTP/2, Protocol Buffers (binary), строгая типизация, кодогенерация.
- Плюсы: высокая производительность (binary < JSON, multiplexing), строгий контракт, bidirectional streaming, кодогенерация клиентов.
- Минусы: не поддерживается браузером нативно (нужен grpc-web), сложнее отладка (binary), не cacheable стандартными средствами.
- Когда: внутренние сервис-сервис коммуникации, low latency, streaming, polyglot системы.

**GraphQL:**
- Язык запросов для API, клиент указывает что хочет получить.
- Плюсы: нет overfetching/underfetching, один endpoint, self-documenting (introspection), идеально для BFF.
- Минусы: сложность сервера (N+1 problem, DataLoader), кэширование нетривиально, complexity запросов может нагрузить сервер.
- Когда: мобильные/веб-клиенты с разными потребностями, BFF (Backend-For-Frontend), агрегация данных из нескольких источников.

**Сравнительная таблица:**

| Критерий | REST | gRPC | GraphQL |
|---------|------|------|---------|
| Performance | Средняя | Высокая | Средняя |
| Typed contract | Опционально | Строго | Строго |
| Browser support | ✅ | Ограниченно | ✅ |
| Caching | ✅ HTTP cache | ❌ | Сложно |
| Streaming | ❌ (SSE) | ✅ native | ✅ subscriptions |
| Learning curve | Низкая | Средняя | Высокая |

**Follow-up вопросы:**
- Как решить N+1 проблему в GraphQL?
- Как обеспечить backward compatibility в gRPC при изменении proto?
- Как кэшировать GraphQL запросы?

**Trade-offs / на что смотрит интервьюер:**
- Реальное понимание trade-offs, не просто «gRPC быстрее».
- Способность выбрать под контекст (публичный API vs внутренний vs mobile client).

---

### Вопрос 5.2 — Синхронное vs Асинхронное взаимодействие.

**Эталонный ответ:**

**Синхронное (Request-Response):**
- Caller ждёт ответа. Temporal coupling: оба сервиса должны быть доступны одновременно.
- Плюс: простота, немедленная обратная связь, легко отлаживать.
- Минус: latency = sum of all downstream latencies; cascading failures (один сервис падает → вся цепочка).

**Асинхронное (Message-Based):**
- Caller отправляет сообщение и не ждёт. Temporal decoupling.
- Плюс: resilience (consumer недоступен — сообщение в очереди), throughput (можно буферизировать пики), независимый scale.
- Минус: сложность (eventual consistency, no immediate feedback, harder to debug), сложнее обработка ошибок.

**Паттерны асинхронного взаимодействия:**
1. **Fire and Forget:** отправили — забыли. Пример: logging, analytics.
2. **Request-Reply async:** отправили запрос с correlation ID, ждём ответ в reply queue. Имитирует sync через async.
3. **Publish-Subscribe:** producer публикует событие, несколько consumers подписаны. Loose coupling.
4. **Competing Consumers:** несколько consumers читают из одной очереди (work queue). Масштабирование через параллельную обработку.

**Когда синхронно:**
- Пользователь ждёт ответа.
- Операция требует немедленного подтверждения.
- Simple CRUD без сложной логики.

**Когда асинхронно:**
- Длительные операции (video processing, email sending).
- Высокий throughput с возможностью буферизации.
- Loose coupling важнее latency.
- Event-driven workflows.

**Follow-up вопросы:**
- Как реализовать async request-reply паттерн в Kafka?
- Как обеспечить ordering при async обработке?

**Trade-offs / на что смотрит интервьюер:**
- Понимание temporal coupling как ключевого риска синхронных систем.
- Умение выбрать паттерн под business requirement, не «async всегда лучше».

---

### Вопрос 5.3 — API Gateway и Service Mesh: роли и отличия.

**Эталонный ответ:**

**API Gateway:**
- Единая точка входа для внешних клиентов (North-South трафик).
- Функции: аутентификация/авторизация, rate limiting, request routing, protocol translation, SSL termination, request/response transformation, API versioning, caching, logging.
- Примеры: AWS API Gateway, Kong, Nginx, Apigee, Azure API Management.

**Service Mesh:**
- Управляет трафиком между сервисами внутри кластера (East-West трафик).
- Реализация: sidecar proxy (Envoy) рядом с каждым сервисом; control plane управляет конфигурацией.
- Функции: mTLS между сервисами, circuit breaker, retries, load balancing, distributed tracing, traffic shaping (canary, blue-green), observability.
- Примеры: Istio, Linkerd, Consul Connect.

**Ключевое различие:**
```
Клиент → [API Gateway] → Микросервис A
                              ↕ [Service Mesh]
                         Микросервис B
```
API Gateway — для внешних запросов. Service Mesh — для внутренней коммуникации.

**BFF (Backend For Frontend):**
- Специализированный API Gateway для конкретного клиента (mobile BFF, web BFF).
- Агрегирует вызовы к нескольким сервисам в один.
- Адаптирует ответ под нужды конкретного клиента (меньше данных для mobile).
- Позволяет frontend-команде контролировать BFF без зависимости от backend-команд.

**Follow-up вопросы:**
- Что лучше: API Gateway с rich функциональностью или thin proxy + service mesh?
- Как обеспечить observability в service mesh без изменения кода сервиса?

**Trade-offs / на что смотрит интервьюер:**
- Понимание, что это взаимодополняющие, а не конкурирующие подходы.
- Знание operational cost service mesh (Istio сложен в управлении).

---

## 6. Событийная архитектура

### Вопрос 6.1 — Event-Driven Architecture: основные паттерны и принципы.

**Эталонный ответ:**

**Event-Driven Architecture (EDA):** компоненты общаются через события, а не прямые вызовы.

**Типы событий:**
1. **Event Notification:** «что-то произошло» (OrderPlaced, UserRegistered). Минимум данных. Consumer должен сам запросить детали если нужно.
2. **Event-Carried State Transfer:** событие содержит полное состояние объекта. Consumer не обращается к producer. Минус: большие сообщения.
3. **Domain Event:** событие в контексте DDD, часть ubiquitous language.

**Паттерны:**

**Choreography vs Orchestration** (рассматривается подробнее в Saga):
- Choreography: каждый сервис реагирует на события сам.
- Orchestration: центральный оркестратор управляет потоком.

**Event Streaming vs Message Queue:**
- Queue (RabbitMQ): сообщение доставляется одному consumer, затем удаляется. Work queue.
- Stream (Kafka): сообщения хранятся (retention), consumer group читает с offset. Можно перечитать, несколько consumer groups.

**Преимущества EDA:**
- Temporal и spatial decoupling.
- Audit log (событие = history).
- Easy to add new consumers без изменения producer.

**Недостатки:**
- Eventual consistency.
- Сложность трассировки (distributed traces через события).
- Ordering гарантии нетривиальны.

**Follow-up вопросы:**
- Как обеспечить ordering событий в Kafka?
- Что делать, если consumer не может обработать событие (dead letter queue)?

**Trade-offs / на что смотрит интервьюер:**
- Понимание EDA не только как «Kafka», а как архитектурный стиль.

---

### Вопрос 6.2 — Event Sourcing и CQRS: когда применять вместе и по отдельности.

**Эталонный ответ:**

**Event Sourcing:**
- Состояние системы — это последовательность событий, а не текущий snapshot.
- Пример: `OrderCreated → ItemAdded → ItemRemoved → OrderConfirmed → OrderShipped`.
- Текущее состояние = replay всех событий.
- **Snapshot pattern:** периодически сохраняем snapshot, чтобы не replaying всё с начала.

**Плюсы:**
- Полный audit log из коробки.
- Возможность temporal queries («каким был заказ вчера в 15:00?»).
- Debug и root cause analysis через events.
- Event replay для создания новых read models.

**Минусы:**
- Сложность: query текущего состояния — rebuild из событий.
- Схема событий должна быть versioned и backward-compatible.
- Большой объём данных (все события хранятся вечно).
- Не подходит для простых CRUD-систем.

**CQRS (Command Query Responsibility Segregation):**
- Разделение write model (Commands → Aggregates → Events) и read model (Query → Optimized Read Store).
- Write side: нормализованная модель, проверка инвариантов бизнес-логики.
- Read side: денормализованные проекции, оптимизированные для конкретных queries.

**CQRS без Event Sourcing:** просто разные модели для read/write (две БД или схемы).
**Event Sourcing без CQRS:** теоретически возможно, но непрактично (rebuild state для каждого query).
**CQRS + Event Sourcing:** канонический вариант — события строят read projections.

**Когда применять:**
- ✅ Сложная бизнес-логика с аудитом (финансы, compliance).
- ✅ Разные паттерны нагрузки read vs write.
- ✅ Нужны temporal queries.
- ❌ Простой CRUD: лишняя сложность.
- ❌ Маленькие команды без опыта.

**Follow-up вопросы:**
- Как делать schema evolution событий в Event Sourcing?
- Как строить eventual consistent read projections?

**Trade-offs / на что смотрит интервьюер:**
- Осознание, что Event Sourcing — это операционная сложность, оправданная только для конкретных use cases.

---

### Вопрос 6.3 — Saga паттерн: Choreography vs Orchestration.

**Эталонный ответ:**

**Saga** — паттерн управления distributed транзакциями без 2PC. Транзакция = серия локальных транзакций, каждая публикует событие или вызывает следующий шаг. При сбое — compensating transactions.

**Choreography (хореография):**
- Каждый сервис реагирует на события и публикует следующее.
- Нет центрального координатора.

```
OrderService → OrderCreated → PaymentService → PaymentDone → InventoryService 
                                                            → PaymentFailed → OrderService (compensate)
```

**Плюсы:** loose coupling, нет single point of failure, легко добавить новый участник.
**Минусы:** сложно понять общий flow («где логика?»), risk циклических зависимостей, тяжело отлаживать, сложно мониторить состояние саги.

**Orchestration (оркестрация):**
- Центральный Saga Orchestrator управляет процессом, вызывает сервисы.

```
OrderOrchestrator:
  1. Reserve Inventory ✓
  2. Process Payment → Fail
  3. Release Inventory (compensate)
  4. Cancel Order
```

**Плюсы:** ясный flow в одном месте, легко мониторить, проще отлаживать.
**Минусы:** orchestrator — центральное место сложности, риск God Object, coupling через orchestrator.

**Compensating Transactions:**
- Не rollback в ACID-смысле (они уже применены). Это бизнес-операции отмены: «Release inventory» вместо «Undo reserve inventory».
- Должны быть idempotent.

**Реализация:**
- **Choreography:** Kafka topics, каждый сервис слушает свои события.
- **Orchestration:** workflow engine (Temporal, Conductor, Camunda), или state machine в самом сервисе.

**Follow-up вопросы:**
- Как обеспечить idempotency в compensating transactions?
- Что делать, если compensating transaction тоже падает?
- Как Temporal.io реализует orchestration?

**Trade-offs / на что смотрит интервьюер:**
- Понимание разницы не только теоретически, но практически.
- Знание реальных инструментов (Temporal, Kafka).

---

### Вопрос 6.4 — Transactional Outbox Pattern и Exactly-Once vs At-Least-Once доставка.

**Эталонный ответ:**

**Проблема dual write:**
```
Неправильно:
1. Save to DB ✓
2. Publish to Kafka ✗ (сеть упала)
→ Событие потеряно
```

**Transactional Outbox:**
1. В рамках одной локальной транзакции: сохранить в бизнес-таблицу + записать событие в outbox-таблицу.
2. Отдельный poller/relay читает outbox и публикует в Kafka.
3. После успешной публикации — помечает запись как отправленную.

```sql
BEGIN;
  INSERT INTO orders (id, ...) VALUES (...);
  INSERT INTO outbox (event_type, payload) VALUES ('OrderCreated', {...});
COMMIT;
-- Relay: SELECT * FROM outbox WHERE sent = false;
--        Publish to Kafka;
--        UPDATE outbox SET sent = true;
```

**Реализации:** Debezium (CDC-based outbox), polling relay.

**Delivery Semantics:**

**At-Most-Once:** сообщение доставляется 0 или 1 раз. Потеря возможна. Пример: UDP, fire-and-forget logging.

**At-Least-Once:** сообщение доставляется 1 или более раз. Дубли возможны (при retry). Consumer должен быть idempotent. Стандарт для большинства систем (Kafka default).

**Exactly-Once:** каждое сообщение обрабатывается ровно один раз. Самое сложное.
- Kafka Transactions + Idempotent Producer: `enable.idempotence=true`, транзакционный producer.
- Фактически: at-least-once + idempotent consumer = effectively exactly-once semantics.

**Idempotency ключ:** уникальный ID события; consumer проверяет, не обработано ли уже (deduplication table в БД).

**Follow-up вопросы:**
- Как реализовать idempotent consumer в Kafka?
- Чем Debezium отличается от polling-based outbox?

**Trade-offs / на что смотрит интервьюер:**
- Понимание, что «exactly-once» — это иллюзия без idempotency на стороне consumer.
- Знание конкретной реализации outbox pattern.

---

## 7. Надёжность

### Вопрос 7.1 — Circuit Breaker, Retry, Timeout, Bulkhead: паттерны устойчивости.

**Эталонный ответ:**

**Timeout:**
- Любой сетевой вызов должен иметь timeout. Без него — ресурсы (потоки, соединения) заняты навсегда.
- **Connect timeout** (время на установку соединения) vs **Read timeout** (время на получение ответа).
- Выбор значения: p99 latency downstream + запас. Не p50 — иначе слишком много timeouts.
- **Cascading timeouts:** если A вызывает B с timeout 5s, B вызывает C с timeout 10s — C работает дольше, чем B ждёт. C должен иметь timeout < B's timeout.

**Retry:**
- Повтор запроса при transient failure.
- **Exponential backoff:** `wait = base * 2^attempt` (1s, 2s, 4s, 8s...).
- **Jitter:** добавить случайность к backoff, чтобы не все клиенты ретраились одновременно (thundering herd).
- **Retry budget:** не более N% запросов могут быть ретраями (Google SRE практика).
- Опасность: retry при перегрузке downstream может усугубить ситуацию. Не retry на 503 (rate limited) без backoff.

**Circuit Breaker (по аналогии с электрическим):**
```
CLOSED → (при ошибках > threshold) → OPEN → (после timeout) → HALF-OPEN → (тест) → CLOSED / OPEN
```
- **CLOSED:** запросы проходят нормально.
- **OPEN:** все запросы немедленно отклоняются (fast fail). Upstream не нагружается.
- **HALF-OPEN:** пропускается пробный запрос. Если успешен — переход в CLOSED.
- Реализации: Resilience4j, Hystrix (deprecated), Polly (.NET), встроен в Istio/Envoy.

**Bulkhead (переборка):**
- Изоляция ресурсов для разных операций/потребителей. По аналогии с водонепроницаемыми переборками корабля.
- Thread pool isolation: разные thread pools для разных downstream сервисов. Падение одного не исчерпывает общий пул.
- Semaphore isolation: ограничение числа одновременных запросов к downstream.
- Пример: отдельный пул для Payment Service, отдельный для Inventory — падение Inventory не блокирует Payments.

**Follow-up вопросы:**
- Как выбрать threshold для Circuit Breaker?
- Retry idempotent vs non-idempotent операций — в чём разница?
- Как bulkhead реализован в Istio?

**Trade-offs / на что смотрит интервьюер:**
- Понимание этих паттернов как системы, а не отдельных инструментов.
- Осознание, что неправильный retry может усугубить каскадный сбой.

---

### Вопрос 7.2 — Rate Limiting: алгоритмы и архитектура.

**Эталонный ответ:**

**Алгоритмы:**

**1. Fixed Window Counter:**
- Считать запросы в текущем окне (минута, час). При превышении — reject.
- Минус: spike на стыке окон (999 запросов в конце минуты + 1000 в начале следующей = 1999 за 2 секунды).

**2. Sliding Window Log:**
- Хранить timestamp каждого запроса. Count запросов за последние N секунд.
- Точный, но много памяти (храним все timestamps).

**3. Sliding Window Counter (гибрид):**
- Комбинация фиксированных окон с интерполяцией.
- `count = prev_window_count * (1 - position_in_window) + curr_window_count`
- Хорошая аппроксимация с малой памятью.

**4. Token Bucket:**
- Ведро наполняется токенами с постоянной скоростью (rate). Каждый запрос потребляет токен. При пустом ведре — reject.
- Разрешает краткосрочные burst до размера ведра.
- Примеры: AWS API Gateway, банки.

**5. Leaky Bucket:**
- Запросы добавляются в очередь (ведро). Обрабатываются с постоянной скоростью (утечка). При переполнении — reject.
- Сглаживает трафик. Не разрешает burst.
- Плюс: стабильный outgoing rate. Минус: latency при burst.

**Распределённый Rate Limiter:**
- Проблема: несколько инстансов сервиса, каждый со своим counter.
- Решение: централизованный Redis (`INCR` + `EXPIRE` или RedisCell module).
- `INCR key; EXPIRE key 60; GET key` — атомарно через Lua script.
- Или Redis `CL.THROTTLE` (RedisCell): token bucket как native команда.

**Архитектура:**
- Rate limiting на уровне API Gateway (глобальный) vs на уровне сервиса (per endpoint).
- By user ID, by IP, by API key — разные гранулярности.

**Follow-up вопросы:**
- Как реализовать distributed rate limiting без Redis как SPOF?
- Как сообщить клиенту о rate limit (HTTP 429, Retry-After header)?

**Trade-offs / на что смотрит интервьюер:**
- Знание конкретных алгоритмов и их характеристик.
- Понимание distributed аспекта.

---

### Вопрос 7.3 — Idempotency: зачем и как реализовать.

**Эталонный ответ:**

**Idempotency:** повторное выполнение операции с теми же параметрами не изменяет результат. f(f(x)) = f(x).

**Зачем:** при retry, at-least-once доставке, network timeout (не знаем, дошёл ли запрос) — операция может выполниться дважды. Должно быть безопасно.

**Примеры:**
- `GET /user/123` — idempotent по природе.
- `PUT /user/123 {name: "John"}` — idempotent (устанавливает состояние).
- `POST /payments {amount: 100}` — НЕ idempotent без доп. механизма (каждый вызов создаёт новый платёж).

**Реализация через Idempotency Key:**
1. Клиент генерирует уникальный `Idempotency-Key` (UUID v4).
2. При первом запросе: сервер обрабатывает, сохраняет `{key → result}` в store.
3. При повторном запросе с тем же ключом: возвращает cached result без повторной обработки.

```
POST /payments
Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000
{amount: 100, to: "user456"}
```

**Реализация на уровне БД:**
- Unique constraint на natural key или idempotency key.
- `INSERT ... ON CONFLICT DO NOTHING` (PostgreSQL).
- Distributed: Redis `SET key result EX 86400 NX` (NX = only if not exists).

**Временное окно:** idempotency key хранится N часов/дней. После — expire.

**Follow-up вопросы:**
- Как обеспечить idempotency при частичных сбоях (DB OK, Kafka publish failed)?
- Как работает idempotency в Stripe API?

**Trade-offs / на что смотрит интервьюер:**
- Понимание, что idempotency — обязательное требование для финансовых операций.
- Знание конкретных механизмов реализации.

---

### Вопрос 7.4 — Backpressure и Graceful Degradation.

**Эталонный ответ:**

**Backpressure:**
- Механизм сигнализации upstream о перегрузке downstream.
- В reactive системах: producer замедляется, когда consumer не успевает.

**Стратегии при перегрузке:**
1. **Queue и drop:** ограниченная очередь, при переполнении — drop новых запросов.
2. **Rate limiting upstream:** возвращаем 429, клиент сам замедляется.
3. **Load shedding:** намеренно отбрасываем менее приоритетные запросы.
4. **Bounded queue с backpressure:** Kafka consumer processing lag = natural backpressure.

**Reactive Streams / Project Reactor:** встроенный механизм backpressure через demand signaling.

**Graceful Degradation:**
- При частичном сбое система продолжает работать в ограниченном режиме, а не падает целиком.

**Паттерны:**
1. **Fallback:** недоступен Recommendation Service → показать популярные товары (static list).
2. **Cached stale data:** основной источник недоступен → отдать данные из cache (пусть устаревшие).
3. **Feature flags / kill switches:** отключить дорогостоящую фичу под нагрузкой (dark launch).
4. **Reduced functionality:** при перегрузке отключить non-critical features (персонализация, рекомендации).

**Пример (Amazon):** при недоступности personalization → показать default recommendations. Страница всё равно загружается.

**Follow-up вопросы:**
- Как реализовать backpressure в Kafka consumer группе?
- Как определить, какие фичи «non-critical» для degradation?

**Trade-offs / на что смотрит интервьюер:**
- Зрелость: понимание, что система не должна «падать» от сбоев партнёров.

---

## 8. Согласованность данных

### Вопрос 8.1 — Распределённые транзакции: 2PC и его проблемы.

**Эталонный ответ:**

**Two-Phase Commit (2PC):**

**Phase 1 (Prepare/Voting):**
- Coordinator → все Participants: «готовы к commit?».
- Каждый Participant: выполняет транзакцию локально, записывает в WAL, отвечает «YES» или «NO».

**Phase 2 (Commit/Rollback):**
- Все ответили YES → Coordinator → «Commit».
- Хотя бы один NO → Coordinator → «Rollback».
- Все Participants: выполняют commit/rollback, освобождают locks.

**Проблемы 2PC:**
1. **Blocking protocol:** если Coordinator упал после Phase 1 — Participants заблокированы (держат locks) неопределённо долго. Решение: 3PC (non-blocking, но редко применяется).
2. **Single point of failure:** Coordinator = SPOF.
3. **Latency:** минимум 2 round trips.
4. **Не масштабируется:** нагрузка на Coordinator растёт с числом транзакций.

**Когда применяется:**
- JTA/XA транзакции (Java EE): распределённые транзакции между DB и JMS. Legacy enterprise.
- Не применяется в современных high-scale системах.

**Альтернативы 2PC:**
- **Saga:** eventual consistency через compensating transactions.
- **TCC (Try-Confirm-Cancel):** трёхфазный паттерн без глобального координатора.
- **Outbox pattern:** at-least-once доставка с idempotency.

**TCC:**
- Try: резервируем ресурсы (inventory.reserve, payment.hold).
- Confirm: финализируем (inventory.confirm, payment.capture).
- Cancel: отменяем резервирование при сбое.
- Каждый сервис реализует Try/Confirm/Cancel interface.

**Follow-up вопросы:**
- Как работает XA транзакция в Java?
- Почему NoSQL БД не поддерживают 2PC?

**Trade-offs / на что смотрит интервьюер:**
- Осознание, что 2PC — это legacy, и современные системы используют Saga/TCC.

---

### Вопрос 8.2 — Distributed Locks: реализация и подводные камни.

**Эталонный ответ:**

**Для чего:** взаимное исключение в распределённой системе (один инстанс выполняет задачу).

**Redis (Redlock алгоритм, Martin Kleppmann vs Antirez дебаты):**

**Простая реализация (одна нода):**
```
SET lock:resource owner_id NX EX 30
```
- `NX` — только если не существует.
- `EX 30` — TTL 30 секунд (auto-release при падении).
- Release: Lua script (проверить owner_id, затем DEL — атомарно).

**Redlock (несколько нод):**
- Попытаться получить lock на N/2+1 нодах из N за время < TTL/2.
- Если успешно — lock получен.
- Проблема (Martin Kleppmann): между получением lock и выполнением операции может произойти GC pause или сетевая задержка → lock истёк, другой процесс получил lock → race condition. Нужны fencing tokens.

**Fencing Token:**
- Зотонический (monotonically increasing) номер, выдаваемый при получении lock.
- Storage layer отвергает операции со старым token.
- ZooKeeper ephemeral nodes + зWatch обеспечивают это естественно.

**ZooKeeper distributed lock:**
- Создать ephemeral sequential node `/lock/node-000001`.
- Получить lock, если у тебя наименьший номер.
- Если нет — watch на предыдущий node.
- При падении держателя — ZooKeeper автоматически удаляет ephemeral node.

**Follow-up вопросы:**
- Когда distributed lock — антипаттерн?
- Как избежать нужды в distributed lock через design?

**Trade-offs / на что смотрит интервьюер:**
- Знание реальных проблем (fencing, clock skew).
- Способность предложить альтернативы (optimistic locking, event sourcing).

---

## 9. Архитектурные паттерны

### Вопрос 9.1 — Strangler Fig, Anti-Corruption Layer, Sidecar, Ambassador.

**Эталонный ответ:**

**Strangler Fig Pattern (миграция монолита):**
- Постепенно «захватываем» функциональность монолита новыми сервисами.
- Новые запросы → новый сервис. Старый код постепенно отмирает.
- Реализация: facade/proxy перед монолитом и новыми сервисами. Traffic routing по feature.
- Аналогия: дерево-душитель, которое постепенно обволакивает хозяина.
- Риски: facade становится сложной; integration между старым и новым.

**Anti-Corruption Layer (ACL):**
- Трансляционный слой между двумя системами с разными доменными моделями.
- Защищает новую систему от «заражения» legacy моделью.
- Реализация: адаптер, транслирующий объекты между моделями.
- Пример: микросервис Order интегрируется с legacy ERP. ACL переводит ERP-model → Order-model.

**Sidecar Pattern:**
- Отдельный контейнер/процесс рядом с основным, расширяющий функциональность без изменения кода.
- Примеры использования: logging (Fluentd sidecar), metrics (Prometheus exporter), TLS proxy, service mesh proxy (Envoy).
- В K8s: pod с двумя контейнерами — основной + sidecar.

**Ambassador Pattern:**
- Специализированный sidecar, выступающий прокси для исходящих соединений.
- Обеспечивает: retry logic, circuit breaking, service discovery, protocol translation.
- Отличие от sidecar: Ambassador специфичен для исходящих network calls.
- Пример: Envoy как ambassador для HTTP→gRPC translation.

**Follow-up вопросы:**
- Как мигрировать данные при Strangler Fig (DB синхронизация)?
- Когда ACL избыточен?

**Trade-offs / на что смотрит интервьюер:**
- Понимание enterprise integration patterns как реальных инструментов.

---

### Вопрос 9.2 — SOLID и Clean Architecture применительно к микросервисам.

**Эталонный ответ:**

**SOLID на уровне сервисов:**
- **SRP:** один сервис = один bounded context, одна ответственность.
- **OCP:** новая функциональность = новый сервис/consumer, не изменение существующих.
- **LSP:** в контексте API — версионирование без breaking changes.
- **ISP:** BFF вместо одного fat API; разные API для разных клиентов.
- **DIP:** сервисы зависят от абстракций (API contracts, event schemas), не от конкретных реализаций.

**Hexagonal Architecture (Ports & Adapters):**
- Domain (core) не зависит ни от чего.
- Ports — интерфейсы (inbound: use cases; outbound: repositories, event publishers).
- Adapters — реализации портов (HTTP controller, Kafka consumer, PostgreSQL repository).
- Позволяет тестировать domain logic без инфраструктуры.

**Clean Architecture применительно к микросервису:**
```
Domain Layer (Entities, Value Objects, Domain Events)
    ↑
Application Layer (Use Cases, Commands, Queries)
    ↑
Infrastructure Layer (DB, HTTP, Kafka, gRPC)
```
- Зависимости только внутрь.
- Domain не знает о HTTP, Kafka, PostgreSQL.

**Follow-up вопросы:**
- Как организовать пакеты Java/Go проекта под Clean Architecture?
- Как тестировать application layer без реальной БД?

**Trade-offs / на что смотрит интервьюер:**
- Умение применить принципы не теоретически, а к реальной структуре проекта.

---

## 10. Базы данных и персистентность

### Вопрос 10.1 — SQL vs NoSQL: принципы выбора.

**Эталонный ответ:**

**SQL (Relational):**
- ACID гарантии, strong consistency, JOINы, schema enforcement, зрелый SQL.
- Примеры: PostgreSQL, MySQL, Oracle.
- Когда: сложные relationships, транзакционная целостность, reporting/analytics, финансы.
- Масштабирование: вертикально + read replicas; horizontal sharding сложен.

**NoSQL — это не одна категория:**

| Тип | Примеры | Когда |
|-----|---------|-------|
| Document | MongoDB, Firestore | Flexible schema, вложенные объекты, CMS, каталоги |
| Key-Value | Redis, DynamoDB | Сессии, кэш, simple lookup, high throughput |
| Wide-Column | Cassandra, HBase | Time-series, high write throughput, IoT |
| Graph | Neo4j, Amazon Neptune | Social networks, recommendations, fraud detection |
| Time-Series | InfluxDB, TimescaleDB | Metrics, monitoring, финансовые данные |
| Search | Elasticsearch, Solr | Full-text search, log analytics |

**Полиглот-персистентность:**
- Разные части системы используют разные БД под свои нужды.
- Пример: User profiles (PostgreSQL) + Sessions (Redis) + Product catalog (Elasticsearch) + Orders (PostgreSQL) + Recommendations (Neo4j).
- Trade-off: operational complexity (разные бекапы, мониторинг, skillset).

**Выбор критериев:**
1. Структура данных (tabular / document / graph / key-value).
2. Consistency requirements (ACID vs eventual).
3. Query patterns (complex JOIN vs simple lookup vs full-text).
4. Scale requirements (write throughput, data volume).
5. Operational expertise в команде.

**Follow-up вопросы:**
- Когда использовать PostgreSQL вместо MongoDB несмотря на схожие use cases?
- Как синхронизировать данные между разными хранилищами?

**Trade-offs / на что смотрит интервьюер:**
- Отсутствие «NoSQL faster than SQL» мифов.
- Умение выбрать под конкретный use case.

---

### Вопрос 10.2 — Consensus: Raft и Paxos на уровне идей.

**Эталонный ответ:**

**Зачем нужен Consensus:** в распределённой системе с несколькими узлами нужно договориться о единственном значении (кто лидер? какое значение записать?) несмотря на сбои узлов и сетевые проблемы.

**CAP и consensus:** consensus = CP. Мы жертвуем availability ради safety.

**Paxos (Lamport, 1989):**
- Теоретически корректный, но сложен для реализации и понимания.
- Фазы: Prepare → Promise → Accept → Accepted.
- Single-decree Paxos: договориться об одном значении.
- Multi-Paxos: логи (Chubby, Zookeeper используют варианты).

**Raft (Ongaro & Ousterhout, 2013) — «understandable consensus»:**
- Разработан как более понятная альтернатива Paxos.
- Три роли: Leader, Follower, Candidate.

**Leader Election:**
- Начало: все Followers. Если нет heartbeat от Leader за election timeout → Candidate.
- Candidate запрашивает голоса (RequestVote RPC).
- Большинство голосов → становится Leader.
- Term number (монотонно растущий) предотвращает split votes.

**Log Replication:**
- Клиент → Leader. Leader добавляет запись в log.
- Leader → Followers (AppendEntries RPC).
- Большинство подтвердили → committed. Leader сообщает клиенту.
- Log consistency: Followers принимают только entries от текущего лидера.

**Safety:** committed entry никогда не теряется. Новый Leader всегда имеет все committed entries.

**Quorum:** для N нод: N/2 + 1. Для 3 нод — 2, для 5 нод — 3.

**Применения:** etcd (K8s), CockroachDB, TiKV, Consul, Kafka KRaft.

**Follow-up вопросы:**
- Что происходит при network partition в Raft (minority partition)?
- Почему ZooKeeper использует ZAB (не Raft) и чем отличается?

**Trade-offs / на что смотрит интервьюер:**
- Не нужно знать детали до байта, но понимание election + log replication + quorum — обязательно.

---

## 11. Безопасность архитектуры

### Вопрос 11.1 — OAuth2, JWT, OIDC: как работают и как правильно применять.

**Эталонный ответ:**

**OAuth2 — протокол авторизации (delegation):**
- Позволяет сервису (Client) получить доступ к ресурсам пользователя (Resource Owner) на другом сервисе (Resource Server) без передачи пароля.
- Authorization Server выдаёт токены.

**Grant Types:**
- **Authorization Code (+ PKCE):** для web и mobile apps. Пользователь авторизуется → code → exchange code for tokens. PKCE защищает от interception.
- **Client Credentials:** сервис-к-сервису (machine-to-machine). Нет пользователя.
- **Device Code:** для TV, IoT где нет браузера.
- **Implicit Flow:** устарел, не использовать.
- **Password Grant:** устарел, не использовать.

**OIDC (OpenID Connect):** надстройка над OAuth2 для аутентификации.
- Добавляет ID Token (JWT с информацией о пользователе).
- Стандартизирует user info endpoint, discovery endpoint.
- OAuth2 = «что вы можете делать» (authorization). OIDC = «кто вы» (authentication).

**JWT (JSON Web Token):**
- Три части: Header.Payload.Signature (base64 encoded).
- **Access Token** (короткоживущий, 15 мин) + **Refresh Token** (долгоживущий, 30 дней).
- Stateless: сервер валидирует подпись без обращения к БД.

**Правильное применение:**
- Храни Refresh Token в HttpOnly cookie (недоступен JS).
- Access Token — в памяти (переменная), не в localStorage (XSS-уязвимость).
- HTTPS всегда.
- Валидируй: signature, exp, iss, aud.
- Для инвалидации до истечения: token blacklist (Redis) или короткий exp.

**Zero Trust Architecture:**
- «Never trust, always verify». Нет понятия «внутренняя сеть».
- mTLS между сервисами (service mesh).
- JWT для каждого внутреннего API вызова.
- Минимальные привилегии (least privilege).

**Follow-up вопросы:**
- Как инвалидировать JWT до истечения срока?
- В чём разница между opaque tokens и JWT с точки зрения безопасности?

**Trade-offs / на что смотрит интервьюер:**
- Понимание difference between authentication и authorization.
- Знание реальных уязвимостей (XSS, token leakage).

---

### Вопрос 11.2 — Secrets Management. Как правильно хранить и ротировать секреты.

**Эталонный ответ:**

**Что такое secrets:** пароли, API keys, сертификаты, private keys, DB credentials.

**Антипаттерны:**
- Hardcode в коде (git history хранит навсегда).
- В environment variables напрямую (видны в `ps`, логах, /proc).
- В config files в репозитории.

**Правильные решения:**

**HashiCorp Vault:**
- Централизованное хранилище секретов.
- Dynamic secrets: Vault генерирует DB credentials по запросу (TTL 1 час). Если leaked — истекут сами.
- Secret leasing и renewal.
- Audit log всех обращений к секретам.
- Authentication: K8s ServiceAccount, AWS IAM, LDAP.

**Cloud-native:**
- AWS Secrets Manager / Parameter Store.
- GCP Secret Manager.
- Azure Key Vault.
- Интеграция с IAM → сервис получает секрет без hardcoded credentials.

**Kubernetes Secrets:**
- Базовый уровень: base64 encoded (НЕ зашифровано!). Нужен External Secrets Operator + Vault/AWS SM.
- sealed-secrets (Bitnami): зашифровано в git, расшифровывается в кластере.

**Ротация секретов:**
- Автоматическая ротация без downtime: dynamic secrets (Vault DB plugin).
- При ручной ротации: сначала update в secrets manager → rolling restart podов → verify → завершить.

**Follow-up вопросы:**
- Как реализовать zero-downtime rotation DB credentials?
- Как audit кто получал доступ к секрету?

**Trade-offs / на что смотрит интервьюер:**
- Осознание defense-in-depth.
- Знание конкретных инструментов.

---

## 12. Нефункциональные требования и оценки

### Вопрос 12.1 — SLA, SLO, SLI: как выстроить систему надёжности.

**Эталонный ответ:**

**SLI (Service Level Indicator):** измеримая метрика качества сервиса.
- Примеры: availability (% успешных запросов), latency (p50/p95/p99), throughput (RPS), error rate.
- Хороший SLI: измеряется на стороне пользователя, не сервера.

**SLO (Service Level Objective):** целевое значение SLI.
- Примеры: availability ≥ 99.9%, p99 latency < 500ms, error rate < 0.1%.
- Должен отражать реальную потребность пользователя.
- Не стремиться к 100% (дорого и невозможно).

**SLA (Service Level Agreement):** контракт с клиентом. Содержит SLO + последствия за нарушение (refund, credits).

**Error Budget:**
- `Error Budget = 1 - SLO`. Для 99.9% SLO — 0.1% времени, когда сервис может быть недоступен.
- В минутах: 0.1% × 43800 мин/мес = 43.8 мин/мес.
- Если error budget исчерпан → freeze features, фокус на reliability.
- Error budget политика: команда self-regulates скорость разработки vs надёжность.

**Availability «девятки»:**
| Availability | Downtime/год | Downtime/мес |
|-------------|-------------|-------------|
| 99% (2 nines) | 87.6 ч | 7.2 ч |
| 99.9% (3 nines) | 8.76 ч | 43.8 мин |
| 99.99% (4 nines) | 52.6 мин | 4.4 мин |
| 99.999% (5 nines) | 5.26 мин | 26 сек |

**Latency SLO — почему p99, а не average:**
- Average скрывает tail latency. 1% медленных запросов = 1 из 100 пользователей.
- p99 = 99-й процентиль. p99.9 для критических систем.

**Follow-up вопросы:**
- Как измерять SLI на стороне клиента (RUM — Real User Monitoring)?
- Как выставить SLO для новой системы без исторических данных?

**Trade-offs / на что смотрит интервьюер:**
- Понимание error budget как инструмента баланса скорость/надёжность (Google SRE book).

---

### Вопрос 12.2 — Back-of-Envelope оценки: методология и типовые числа.

**Эталонный ответ:**

**Методология:**
1. Уточнить assumptions (DAU, размер данных, read/write ratio).
2. QPS (Queries Per Second) = DAU × действий/день / 86400.
3. Пиковый QPS ≈ QPS × 2-3.
4. Storage = объект × кол-во × retention period.
5. Bandwidth = QPS × размер объекта.

**Типовые числа (нужно знать наизусть):**

**Латентности:**
| Операция | Время |
|---------|-------|
| L1 cache hit | ~0.5 ns |
| L2 cache hit | ~7 ns |
| RAM reference | ~100 ns |
| SSD random read | ~150 µs |
| HDD seek | ~10 ms |
| Network: same DC | ~0.5 ms |
| Network: cross-region | ~50-150 ms |
| Redis GET | ~0.1-1 ms |
| DB query (indexed) | ~1-10 ms |

**Степени двойки:**
```
2^10 = 1024 ≈ 1К
2^20 ≈ 1М
2^30 ≈ 1Г
2^40 ≈ 1Т
```

**Пример: Twitter-like система**
- 300M DAU, 10 tweets/user/day (read), 1 tweet/user/day (write).
- Write QPS: 300M × 1 / 86400 ≈ 3500 writes/s. Peak ≈ 10K.
- Read QPS: 300M × 10 / 86400 ≈ 35000 reads/s. Peak ≈ 100K.
- Tweet size: 140 chars UTF-8 = 280 bytes + metadata ≈ 1KB.
- Storage: 3500 tweets/s × 1KB × 86400 × 365 ≈ 110 TB/year.

**Follow-up вопросы:**
- Сколько серверов нужно для 100K RPS?
- Сколько хранить 10 лет видео YouTube?

**Trade-offs / на что смотрит интервьюер:**
- Умение работать с порядками величин, не точными числами.
- Структурированный подход, ясные assumptions.

---

## 13. System Design кейсы

### Кейс 13.1 — URL Shortener (TinyURL / bit.ly)

**Requirements:**

**Functional:**
- Создать короткий URL из длинного.
- Redirect с короткого URL на оригинальный.
- Custom alias (опционально).
- Expiration (опционально).

**Non-Functional:**
- 100M новых URL/день = ~1150 writes/s. Peak ~3K/s.
- Read/Write ratio = 100:1 → 115K redirects/s. Peak ~300K/s.
- Latency redirect < 10ms (p99).
- Availability 99.99%.
- URLs хранятся 10 лет.

**Estimations:**
- Short URL: 7 символов base62 → 62^7 ≈ 3.5 триллиона уникальных URL.
- Storage: 1 запись ≈ 500 bytes. 100M/day × 500B × 365 × 10 = ~182 TB.

**High-Level Design:**
```
Client → CDN (cache redirects) → API Gateway → 
  Write: URL Service → ID Generator → DB (PostgreSQL/DynamoDB)
  Read: URL Service → Cache (Redis) → DB
```

**Short URL Generation:**

**Вариант 1 — Hash (MD5/SHA256 → base62 первые 7 символов):**
- Коллизии возможны. Проверка в DB при коллизии.
- Детерминировано: одинаковый long URL → тот же short URL.

**Вариант 2 — Auto-increment ID → base62:**
- ID: 1 → «1», 1000000 → «4c92».
- Предсказуемо (не хорошо для безопасности).
- Нужен централизованный ID generator или distributed (snowflake-like).

**Вариант 3 — Pre-generated random codes:**
- Background job генерирует пул уникальных кодов, хранит в «available» таблице.
- URL Service берёт из пула → fast, no collision check needed.

**Рекомендация:** Snowflake ID → base62 encode. Уникален, распределён, не предсказуем.

**Database Schema:**
```sql
CREATE TABLE urls (
  id BIGINT PRIMARY KEY,  -- Snowflake ID → short_code
  short_code VARCHAR(10) UNIQUE,
  original_url TEXT NOT NULL,
  user_id BIGINT,
  created_at TIMESTAMP,
  expires_at TIMESTAMP,
  click_count BIGINT DEFAULT 0
);
```

**Redirect Flow:**
1. Client запрашивает `/abc1234`.
2. Check Redis: hit → 301/302 redirect.
3. Cache miss → DB lookup → populate Redis (TTL 24h) → redirect.
4. Async: increment click count (Kafka → analytics service).

**301 vs 302:**
- 301 Permanent: браузер кэширует — меньше нагрузки, но нельзя обновить mapping.
- 302 Temporary: каждый раз через сервис — больше нагрузки, но analytics работает корректно.

**CDN:** edge-кэш 302 с `s-maxage=3600`. Invalidate при URL update/delete.

**Deep Dive:**

**Scaling Write:**
- PostgreSQL с sharding по short_code hash.
- DynamoDB: partition key = short_code.
- Cassandra: high write throughput, wide-column.

**Scaling Read (redirect):**
- Redis Cluster: hot URLs в памяти. 99% traffic обслуживается из cache.
- CDN для статических redirects.

**Custom Aliases:**
- Проверять уникальность. Отдельный namespace или prefix.

**Analytics:**
- Click event → Kafka → Flink/Spark → ClickHouse для real-time analytics.
- Async, не блокирует redirect path.

**Bottlenecks:**
- ID generation при единственном генераторе → Snowflake distributed.
- DB hot spot при popular URL → Redis absorbs.
- Cache eviction strategy: LRU достаточен (Zipf distribution: 20% URLs = 80% трафика).

---

### Кейс 13.2 — Новостная лента (News Feed, Twitter-like)

**Requirements:**

**Functional:**
- Публиковать посты.
- Просматривать ленту (посты от людей, на которых подписан).
- Лайки, комментарии.
- Follow/Unfollow.

**Non-Functional:**
- 500M DAU. 5 posts/user/day read, 0.1 post/day write.
- Read QPS: 500M × 5 / 86400 ≈ 29K → peak 100K.
- Write QPS: 500M × 0.1 / 86400 ≈ 580.
- Read-heavy (100:1).
- Feed latency < 200ms.

**High-Level:**
```
Post Service → Fanout Service → Feed Cache (per user)
Follow Service → Follower Graph
```

**Два подхода к формированию ленты:**

**Push (Fanout on Write):**
- При публикации поста: найти всех follower-ов → добавить post ID в их feed cache.
- Плюсы: Read быстрый (просто достать из cache).
- Минусы: celebrities с 10M follower-ов → fanout занимает минуты. Write amplification.

**Pull (Fanout on Read):**
- При запросе ленты: найти всех following → получить их последние посты → merge и sort.
- Плюсы: нет write amplification.
- Минусы: чтение медленное (N запросов к N сервисам).

**Гибридный подход (рекомендуется):**
- Обычные пользователи (< 1000 follower): Push fanout.
- Celebrities (> 1000 follower, или по флагу): Pull at read time.
- При чтении ленты: взять cache ленты + pull от celebrities → merge.

**Feed Storage:**
- Redis sorted set: `ZADD feed:{user_id} {timestamp} {post_id}`.
- Score = timestamp → ZREVRANGE для pagination.
- Храним только последние ~1000 записей на пользователя.

**Post Storage:**
- Sharded PostgreSQL или Cassandra по post_id.
- Горячие посты дополнительно кешируются в Redis.

**Graph Storage:**
- Social graph: Redis Sets (`SMEMBERS followers:{user_id}`) или специализированная graph DB.
- Для крупных follower lists — Cassandra wide rows.

**Ranking:**
- Хронологическая или Ranked (ML model, учитывающий engagement, freshness, relationships).
- Ranked feed: отдельный ML pipeline обновляет scores.

**Deep Dive — Pagination:**
- Cursor-based (не offset): `cursor = last_post_timestamp`. Stable при добавлении новых постов.
- Offset pagination нестабилен (posts вставляются в начало ленты).

**Bottlenecks:**
- Fanout для celebrity: async через Kafka, fanout workers.
- Feed cache: размер. Для активных пользователей — pre-warm. Для inactive — reconstruct on demand.
- Write amplification: rate-limit fanout, batch updates.

---

### Кейс 13.3 — Чат-мессенджер (WhatsApp / Telegram)

**Requirements:**

**Functional:**
- One-to-one messaging.
- Group chats (до 1000 участников).
- Online/offline status.
- Message delivery receipts (sent/delivered/read).
- Медиафайлы.

**Non-Functional:**
- 500M DAU. 50 messages/user/day.
- Write QPS: 500M × 50 / 86400 ≈ 290K messages/s.
- Latency доставки < 100ms.
- Messages хранятся 5 лет.
- End-to-end encryption (optional deep dive).

**Estimations:**
- Message size ≈ 100 bytes. Storage: 290K × 100B × 86400 = ~2.5 TB/day.
- Media: отдельно, S3 + CDN.

**High-Level:**
```
Client → WebSocket Server (Chat Service) → Message Queue → Delivery Service → Client
                              ↓
                        Message Store
```

**Connection Management:**
- WebSocket для real-time двусторонней связи.
- Long-polling как fallback.
- Connection service хранит маппинг user_id → server_id в Redis.
- Миллионы concurrent connections: горизонтально масштабируемый WebSocket tier.

**Message Flow:**

**Online-to-Online:**
1. Alice → WS → Chat Service → сохранить в DB → найти Bob's server → relay → Bob.

**Online-to-Offline:**
1. Alice → Chat Service → DB → Push Notification (FCM/APNs) → Bob (когда онлайн: pull unread).

**Message Storage:**
- **Cassandra:** оптимальна. Partition key = `conversation_id`, clustering key = `message_id (time-based)`.
- Append-only, high write throughput.
- Range queries для pagination: `WHERE conv_id = X AND msg_id > cursor`.

**Delivery Receipts:**
- Sent: сохранено в DB.
- Delivered: получено на устройство (клиент ACK).
- Read: пользователь открыл чат.
- Обновляются асинхронно через отдельный acknowledgment поток.

**Group Chats:**
- Fanout: сообщение в группе → доставить всем участникам.
- Малые группы (< 100): push to all.
- Большие группы: Kafka topic на группу, delivery workers.

**Online Status:**
- Heartbeat каждые 30 секунд.
- Redis: `SET online:{user_id} 1 EX 60` (expire через 60 сек без heartbeat).
- Publish status change → Kafka → subscribers.

**Media:**
- Upload → S3 → URL в сообщении.
- CDN для download.
- Thumbnail generation async.

**Deep Dive — Message Ordering:**
- Проблема: на разных серверах клоки могут различаться.
- Решение: Snowflake-like message ID (monotonic per conversation) или Cassandra TimeUUID (включает timestamp + MAC address).
- Logical clock на стороне клиента: incrementing counter per conversation.

**Bottlenecks:**
- WebSocket connections: миллионы → горизонтальный scale, stateless routing через Redis.
- Message fanout для больших групп: Kafka + parallel workers.
- Hot conversations: Cassandra обрабатывает, Redis cache для recent messages.

---

### Кейс 13.4 — Система уведомлений

**Requirements:**

**Functional:**
- Push (FCM, APNs), Email, SMS уведомления.
- Различные типы: маркетинговые, транзакционные, системные.
- Шаблоны уведомлений.
- Приоритеты (critical: немедленно; marketing: можно задержать).
- Opt-out / preferences пользователя.

**Non-Functional:**
- 10M уведомлений/день.
- Транзакционные (OTP, payment confirmation): latency < 5s.
- Маркетинговые: можно задержать, но не потерять.
- At-least-once доставка.

**High-Level:**
```
Trigger Service → Notification Service → [Priority Queue] → Channel Workers
                         ↓                                       ↓
                   Template Service                    FCM / APNs / SendGrid / Twilio
                   User Preference Service
```

**Flow:**
1. Event (OrderShipped, PaymentFailed) → Notification Service.
2. Lookup user preferences (opt-in/out per channel).
3. Render template (user data + template = final content).
4. Route к нужному channel worker (по типу: push/email/SMS).
5. Channel Worker вызывает external provider (FCM, SendGrid).
6. Track delivery status.

**Priority Queues:**
- Отдельные Kafka topics по приоритету: `notifications.critical`, `notifications.marketing`.
- Critical обрабатывается с минимальной задержкой.
- Marketing ограничивается rate limit (не спамить).

**Templates:**
- Хранить в DB (с версионированием).
- Кешировать в Redis.
- Mustache / Handlebars для rendering.
- Мультиязычность: template per locale.

**Retry & Reliability:**
- FCM вернул error → Dead Letter Queue → retry с exponential backoff.
- После N retry → alert + skip + log.
- Idempotency: deduplicate по notification_id.

**User Preferences:**
- `notification_preferences` table: (user_id, channel, category, enabled).
- Cache в Redis: `prefs:{user_id}` hash.
- Важно: legal compliance — transactional уведомления нельзя отключить (только marketing).

**Rate Limiting:**
- Per user: не более 3 push уведомлений/час (маркетинговых).
- Per campaign: throttle sending, чтобы не перегрузить FCM.
- Token Bucket в Redis.

**Analytics:**
- Delivery rate, open rate, click rate.
- Events → Kafka → ClickHouse → dashboard.

**Bottlenecks:**
- External provider rate limits (FCM: 600K/min).
- Template rendering CPU → cache rendered templates.
- Surge notifications (акции, экстренные) → буферизация в Kafka.

---

### Кейс 13.5 — Rate Limiter (distributed)

**Requirements:**

**Functional:**
- Ограничить число запросов от клиента за период.
- Разные лимиты для разных endpoints / users / API keys.
- Возвращать 429 Too Many Requests.

**Non-Functional:**
- Минимальная latency (< 1ms overhead).
- Distributed (несколько инстансов).
- Высокая доступность (rate limiter не должен блокировать систему при своём сбое).

**Architecture:**

**Варианты размещения:**
1. В коде каждого сервиса (библиотека).
2. API Gateway (централизованно).
3. Sidecar (service mesh).

**Выбор алгоритма:** Sliding Window Counter (баланс точности и памяти) или Token Bucket (burst support).

**Redis Implementation (Token Bucket):**

```lua
-- Lua script (атомарный)
local key = KEYS[1]
local rate = tonumber(ARGV[1])       -- tokens per second
local capacity = tonumber(ARGV[2])   -- bucket size
local now = tonumber(ARGV[3])        -- current timestamp
local requested = tonumber(ARGV[4])  -- tokens requested

local last_tokens = tonumber(redis.call("HGET", key, "tokens") or capacity)
local last_time = tonumber(redis.call("HGET", key, "time") or now)

local delta = math.max(0, now - last_time)
local tokens = math.min(capacity, last_tokens + delta * rate)

if tokens >= requested then
  tokens = tokens - requested
  redis.call("HSET", key, "tokens", tokens, "time", now)
  redis.call("EXPIRE", key, math.ceil(capacity / rate) + 1)
  return 1  -- allowed
else
  return 0  -- denied
end
```

**Distributed Concerns:**
- Одна Redis нода = SPOF → Redis Cluster или Redis Sentinel.
- Если Redis недоступен: fail open (пропустить запрос) vs fail closed (отклонить). Обычно: fail open с алертом.
- Approximate distributed rate limiting: каждый инстанс имеет локальный счётчик + периодическая синхронизация с Redis. Небольшая over/under limit возможна, но tolerable.

**Sliding Window Counter (без Lua):**
```
key: rl:{user_id}:{window_id}
INCR key
EXPIRE key {window_size}
```

**Response Headers:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 42
X-RateLimit-Reset: 1699200000
Retry-After: 30
```

**Bottlenecks:**
- Redis latency: ~0.1ms. Приемлемо.
- Lua script bottleneck при очень высоком QPS → Redis Cluster sharding по user_id.
- Hot user (bot): отдельный shard для hot keys.

---

### Кейс 13.6 — Ride-sharing (Uber-like)

**Requirements:**

**Functional:**
- Пассажир запрашивает поездку.
- Сопоставление с ближайшим водителем (matching).
- Real-time tracking водителя.
- Расчёт маршрута и цены.
- Оплата.

**Non-Functional:**
- 10M поездок/день.
- Driver location updates: каждые 4 секунды.
- 5M активных водителей → 5M/4s = 1.25M location updates/s.
- Matching latency < 1s.
- Availability 99.99%.

**Estimations:**
- Driver locations: 5M drivers × 32 bytes = 160MB in memory.
- Location updates: 1.25M/s → нужны специализированные инструменты.

**High-Level:**
```
Driver App → Location Service → Driver Location Store (Redis)
Rider App  → Trip Request Service → Matching Service → Driver Location Store
                                  → Route Service (Google Maps / internal)
                                  → Pricing Service
                                  → Trip Service → DB
                                  → Payment Service
                                  → Notification Service
```

**Location Service:**
- Driver app пушит GPS каждые 4 секунды.
- WebSocket или HTTP (с учётом battery).
- Location Store: Redis Geo (GEOADD, GEORADIUS).

**Redis Geo:**
```
GEOADD drivers:online {lon} {lat} {driver_id}
GEORADIUS drivers:online {rider_lon} {rider_lat} 5 km ASC
```
- Позволяет находить водителей в радиусе мгновенно.

**Matching Algorithm:**
1. Найти водителей в радиусе R km.
2. Фильтр: статус (available), рейтинг, тип авто.
3. Ранжировать по расстоянию + ETA.
4. Предложить водителю. Timeout 10s. Если отказ/таймаут — следующий.

**Surge Pricing:**
- `surge_multiplier = f(demand / supply)` по geo zone.
- Geo zones: H3 hexagonal grid (Uber) или S2 (Google).
- Real-time: count drivers vs riders per cell → multiplier.

**Route Service:**
- Интеграция с Google Maps или собственный routing engine (OSRM).
- ETA calculation критична для matching и отображения.

**Trip State Machine:**
```
REQUESTED → DRIVER_ASSIGNED → DRIVER_EN_ROUTE → TRIP_IN_PROGRESS → COMPLETED / CANCELLED
```
- State хранится в PostgreSQL (ACID гарантии для billing).
- State transitions → Kafka events → downstream services.

**Payment:**
- Stripe / Braintree integration.
- Pre-authorization при старте поездки.
- Capture при завершении.
- Idempotency key = trip_id.

**Deep Dive — Location Scale:**
- 1.25M updates/s → Kafka для ingestion.
- Consumers обновляют Redis Geo.
- Redis Cluster: sharding по geo region (не по driver_id — иначе GEORADIUS cross-shard).

**Bottlenecks:**
- Location updates: Kafka + Redis Cluster по регионам.
- Matching при surge: множество riders → massive GEORADIUS calls → кешировать nearby drivers.
- Trip history: архивировать в cold storage (S3 + Athena) после 90 дней.

---

### Кейс 13.7 — Платёжная система

**Requirements:**

**Functional:**
- Перевод денег между счетами.
- История транзакций.
- Интеграция с банками/платёжными системами.
- Рефанды.

**Non-Functional:**
- Correctness превыше всего (деньги нельзя терять или задвоить).
- Availability 99.99%.
- Latency: < 3s для majority, некоторые async.
- Idempotency обязательна.
- Audit trail полный.

**Core Principle: «Double-Entry Bookkeeping»**
Каждая транзакция = дебет одного счёта + кредит другого. Сумма всех балансов = 0.

```sql
-- Debit from Alice, Credit to Bob
INSERT INTO ledger_entries VALUES
  (txn_id, alice_account, -100.00, 'USD', 'DEBIT'),
  (txn_id, bob_account,  +100.00, 'USD', 'CREDIT');
```

Текущий баланс = `SUM(amount) WHERE account_id = X`.

**ACID всегда для финансов:**
- PostgreSQL с serializable isolation для balance checks.
- Никогда не «eventual consistency» для балансов.

**Idempotency:**
- Клиент генерирует `Idempotency-Key` (UUID).
- Сервер хранит: `{idempotency_key → transaction_id, status, result}`.
- Повторный запрос → return cached result.

**Payment Flow:**
```
1. Validate (funds available, limits, fraud check)
2. Reserve funds (pending debit)
3. Call external payment processor (Stripe / bank)
4. Confirm or rollback reservation
5. Update ledger (final entries)
6. Notify parties
```

**External Payment Integration:**
- Webhook-based: payment processor → webhook → our system.
- Idempotency на обоих концах.
- Reconciliation job: сверка нашего ledger с выпиской от банка ежедневно.

**Saga для cross-bank transfer:**
- Saga: Debit Alice (our system) → External bank transfer → Credit Bob.
- Compensating: если external bank failed → Credit Alice back.
- Idempotent compensations.

**Fraud Detection:**
- Async: transaction event → ML fraud model → score.
- Sync для high-risk: score перед выполнением.
- Rules engine + ML ensemble.

**Compliance / Audit:**
- Все ledger entries immutable (append-only).
- Event Sourcing для полного audit trail.
- Encryption at rest для PII.

**Bottlenecks:**
- DB contention на popular accounts (celebrities, merchants) → row-level locking, partition by account range.
- External payment latency → async with polling/webhook.
- Reconciliation gaps → periodic batch reconciliation + alerting.

---

### Кейс 13.8 — Видеостриминг (YouTube-like)

**Requirements:**

**Functional:**
- Upload видео.
- Просмотр видео (streaming).
- Поиск.
- Рекомендации.
- Лайки, комментарии, подписки.

**Non-Functional:**
- 500h видео загружается каждую минуту.
- 2B пользователей, 1B часов просмотра/день.
- Видео хранится бессрочно.
- Streaming latency < 3s start time.

**Estimations:**
- Upload: 500h/мин = 8.3h/s. При 2GB/h → ~17GB/s ingestion.
- Storage: 1h видео × все качества (360p-4K) ≈ 10GB. 500h/мин × 60 × 24 = 720K часов/день × 10GB ≈ 7.2 PB/day raw.
- С учётом сжатия и dedup: ~1 PB/day.
- CDN bandwidth: 1B часов/день / 86400 × 2Mbps (avg) = ~23 Tbps.

**Video Upload & Processing:**

```
Client → Upload Service → S3 (raw video)
                              ↓
                        Processing Queue (SQS/Kafka)
                              ↓
                        Video Processor Workers
                        (transcode: 360p, 720p, 1080p, 4K)
                        (thumbnail generation)
                        (content moderation)
                              ↓
                        S3 (processed segments)
                        CDN (distribution)
```

**Transcoding:**
- Adaptive Bitrate Streaming: HLS (HTTP Live Streaming) или DASH.
- Видео делится на сегменты (2-10 секунд) разного качества.
- Client автоматически переключается между качествами по пропускной способности.
- Distributed transcoding: задача делится на segments, параллельная обработка (AWS Elastic Transcoder, custom FFmpeg workers).

**Video Storage:**
- Raw upload → S3 (temporary) → process → delete raw.
- Processed segments → S3.
- CDN (CloudFront/Akamai) кешируют popular segments у edge nodes.

**Streaming:**
```
Client → CDN Edge (cache hit для popular) → Origin (S3) для cache miss
```
- CDN предоставляет `manifest.m3u8` (HLS playlist) → client выбирает segments по пропускной способности.
- Video player: adaptive, buffered.

**Metadata Storage:**
- Video metadata (title, description, tags, uploader, status): PostgreSQL.
- Sharded по channel_id или video_id.
- Elasticsearch для поиска по тегам и описаниям.

**Recommendations:**
- ML pipeline: user watch history + video metadata → embedding vectors.
- Approximate Nearest Neighbor (FAISS, Milvus) для поиска похожих видео.
- Offline batch + online feature store.

**View Count:**
- Eventual consistency допустима.
- HyperLogLog в Redis для уникальных просмотров.
- Batch aggregate каждые N минут → update в DB.

**Deep Dive — CDN Strategy:**
- Long-tail: редко смотримые видео → pull from S3 (cache miss допустим).
- Popular videos: pre-populate CDN edge nodes.
- Live streaming: real-time ingest → CDN packaging → edge distribution (latency 10-30s).

**Bottlenecks:**
- Upload ingestion: S3 multipart upload, distributed workers.
- Transcoding: compute-intensive, auto-scaling GPU workers.
- CDN bandwidth: основная стоимость системы. Оптимизация кодеком (VP9, AV1 на 30-50% эффективнее H.264).
- Hot videos (viral): pre-warm CDN edge, predictive prefetching.

---

*Документ содержит 13 тематических разделов, более 35 вопросов с эталонными ответами и 8 детальных System Design кейсов.*
