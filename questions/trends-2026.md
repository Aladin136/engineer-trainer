# Тренды технических собеседований 2025–2026: Java Senior/Architect + Go

> Документ подготовлен на основе веб-ресёрча (15+ источников, июнь 2026).
> Цель: актуальная картина для кандидата уровня Senior → Architect (Java основной, Go второй стек).

---

## 1. Краткое саммари: главные тренды 2025–2026

| Тренд | Суть |
|---|---|
| **Modern Java обязателен** | Java 17 и 21 (LTS) — минимальный базовый уровень. Незнание Virtual Threads, records, sealed classes отсекает на первом раунде |
| **AI в самом процессе собеса** | Meta, Google, Canva разрешают и даже требуют использовать AI-ассистентов (Claude, Copilot, GPT) прямо во время coding round |
| **System Design стал сложнее** | Теперь ждут обсуждения не только архитектуры, но и observability, FinOps (стоимость), reliability budget |
| **Observability — отдельная тема** | OpenTelemetry, три столпа (logs/metrics/traces), Prometheus+Grafana+Loki+Tempo — уже мейнстрим, не бонус |
| **FinOps и cost-awareness** | Для Architect-уровня отсутствие ответа на вопрос «как оптимизировать cloud spend» — красный флаг |
| **AI-интеграция в бэкенд** | Вопросы про RAG, LLM-оркестрацию, rate-limiting для LLM API появились в 2025 году и активно растут |
| **Go набирает вес** | Go стал основным языком microservices/DevOps-инфраструктуры; senior-вопросы по Go усложнились (generics, memory model) |

---

## 2. Что нового спрашивают по Java

### 2.1 Virtual Threads / Project Loom (топ-1 тема 2025–2026)

Virtual Threads (Java 21, Project Loom) — самое важное нововведение в concurrency со времён `java.util.concurrent` в Java 5. Интервьюеры проверяют понимание модели, а не просто факт «слышал».

**Типичные вопросы:**
- Чем Virtual Thread отличается от Platform Thread (OS thread)? (размер стека ~1MB vs. несколько КБ, управление JVM vs. ОС)
- Когда Virtual Threads выигрывают, когда проигрывают? (выигрыш: IO-bound; проигрыш: CPU-heavy, использование `ThreadLocal` в пулах)
- Как соотносятся Virtual Threads и реактивный подход (Project Reactor, RxJava, WebFlux)?
- Что такое «pinning» виртуальных потоков и как его избежать?
- Как Virtual Threads меняют необходимость в reactive-стеке (WebFlux vs. обычный MVC + virtual threads)?

**Источники:**
- [Java Concurrency Interview Questions for Senior Developers (Medium, Apr 2026)](https://medium.com/@sparsh187/java-concurrency-interview-questions-for-senior-developers-7415d2aeaefe)
- [Virtual Threads in Java (Project Loom) — Medium](https://medium.com/@alxkm/virtual-threads-in-java-project-loom-a-new-era-of-concurrency-post-java-21-c371844d37a4)
- [Java 21 Advanced Interview Questions (Medium)](https://medium.com/@ganeshbn/java-21-advanced-interview-questions-20-must-know-topics-for-senior-developers-91266755aedf)

### 2.2 Modern Java Language Features (Java 17–21)

По данным BellSoft 2024: 55% разработчиков используют records, 45% перешли на Java 21, 35% на Java 17.
Незнание этих фич в 2026 году — сигнал «не следит за стеком».

**Темы и вопросы:**
- **Records**: иммутабельные data-классы, автогенерация `equals/hashCode/toString`; чем отличаются от Lombok `@Value`?
- **Sealed Classes + Pattern Matching**: как вместе обеспечивают exhaustive matching; отличие от традиционного `instanceof`
- **Pattern Matching в switch (Java 21)**: примеры с guard conditions
- **Text Blocks, `var`, enhanced switch** — понимание, когда применять
- **SequencedCollections (Java 21)**: `getFirst()`, `getLast()`, reversedView

**Источники:**
- [Modern Java Language Features: Records, Sealed Classes, Pattern Matching — Java Code Geeks](https://www.javacodegeeks.com/2025/12/modern-java-language-features-records-sealed-classes-pattern-matching.html)
- [Java 21 Sealed Classes Interview Questions — Medium](https://medium.com/@myexamcloud123/java-21-sealed-classes-interview-questions-ea949726b4dc)
- [Top Java 21 Interview Questions (2026) — javainuse](https://www.javainuse.com/interview/java21)
- [Java Interview Questions for Senior Level (Medium, Jan 2026)](https://medium.com/@poojadeepa14/java-interview-questions-answers-senior-level-d868aab9d852)

### 2.3 GC: ZGC, Shenandoah, G1GC (Architect-уровень)

**Типичные вопросы:**
- Когда выбрать ZGC vs. Shenandoah vs. G1GC? (ZGC — ultra-low latency, sub-10ms pauses даже на TB heap; Shenandoah — concurrent evacuation+compaction, чуть выше CPU; G1 — универсальный для heap > 4GB)
- Как читать GC-логи? Как диагностировать memory leak в production?
- ZGC использует colored pointers — что это значит?
- Как влияет выбор GC на throughput vs. latency trade-off?
- `-Xms = -Xmx` — зачем это делают в production?

**Источники:**
- [Java GC Performance: G1 vs ZGC vs Shenandoah — Java Code Geeks](https://www.javacodegeeks.com/2025/08/java-gc-performance-g1-vs-zgc-vs-shenandoah.html)
- [ZGC vs Shenandoah Java GC — blog.gceasy.io](https://blog.gceasy.io/zgc-vs-shenandoah-java-gc/)
- [G1 vs ZGC vs Shenandoah: The Best Java GC for Large Heaps (2025) — DEV Community](https://dev.to/webmethodman/g1-vs-zgc-vs-shenandoah-the-best-java-garbage-collector-for-large-heaps-2025-guide-n1i)
- [Advanced Java Performance Tuning for Low-Latency Systems — Java Code Geeks](https://www.javacodegeeks.com/2025/02/advanced-java-performance-tuning-for-low-latency-systems.html)
- [Top 10 Java Interview Questions for 10 Years Experience in 2026 — tekrecruiter](https://www.tekrecruiter.com/post/top-10-java-interview-questions-for-10-years-experience-in-2026)

### 2.4 Spring Boot & Microservices (обязательный уровень)

**Ключевые темы 2025:**
- **Spring WebFlux vs. Spring MVC + Virtual Threads**: когда что выбирать? (WebFlux: реактивные цепочки, back-pressure; MVC + VT: проще код, тот же результат для IO-bound)
- **R2DBC**: зачем нужен в reactive стеке, как работает с PostgreSQL
- **Spring Security, OAuth2, JWT**: детали flow, refresh tokens, PKCE
- **Spring Cloud**: Service Discovery (Eureka/Consul), API Gateway, Config Server, Circuit Breaker (Resilience4j)
- **Distributed Tracing** в Spring Boot с Micrometer + Zipkin/Jaeger
- **@Transactional** подводные камни в microservices (2PC не работает → Saga pattern)

**Источники:**
- [Ace Your Spring Boot Interview: 450+ Questions (Medium, Nov 2025)](https://codefarm0.medium.com/ace-your-spring-boot-interview-450-questions-with-detailed-answers-9e35784388bc)
- [Top 20 Microservice Interview Questions for Advanced Spring Boot Developers 2025 — Coding Shuttle](https://www.codingshuttle.com/blogs/top-20-microservice-interview-questions-for-advanced-spring-boot-developers-in-2025/)
- [35 Advanced Java Spring Boot Interview Questions — Second Talent](https://www.secondtalent.com/interview-guide/spring-boot/)
- [100+ Senior Java Developer Interview Questions 2025 — DEV Community](https://dev.to/haraf/100-senior-java-developer-interview-questions-and-answers-2025-edition-4f6n)

### 2.5 JVM Internals (для Architect)

- Как работает JIT (C1/C2 компиляторы), что такое tiered compilation
- Escape Analysis: когда объект размещается в стеке, а не в heap
- ClassLoader иерархия, динамическая загрузка классов
- Java Memory Model (happens-before, volatile, synchronized)
- `synchronized` vs. `ReentrantLock` vs. `StampedLock` — когда что

**Источник:**
- [The Ultimate Java Performance Tuning Playbook — developersvoice](https://developersvoice.com/blog/java/java-performance-tuning-playbook-jvm-gc-jit/)

---

## 3. Что нового спрашивают по Go

### 3.1 Concurrency: Goroutines, Channels, Context (топ-тема)

Go-собесы на Senior уровне почти всегда начинаются с concurrency.

**Типичные вопросы:**
- Как работает Go scheduler (GMP model)? Чем горутина отличается от OS thread?
- Когда использовать channel, когда `sync.Mutex`? (правило: «share memory by communicating»)
- Что такое data race? Как обнаружить (`go run -race`)? Как предотвратить?
- Как работает `context.Context`? Когда и зачем передавать через весь call chain?
- Паттерн worker pool: зачем, как реализовать без утечек горутин?
- `select` с `default`: как реализовать non-blocking send/receive?
- `sync.Once`, `sync.Pool`, `sync.WaitGroup` — когда применять каждый?
- Deadlock: как возникает, как debugger/runtime его обнаруживает?
- `atomic.AddInt64` vs. channel для счётчиков — trade-offs

**Источники:**
- [Golang Concurrency Interview Questions and Answers — Medium](https://medium.com/@abhigyandwivedi/golang-concurrency-interview-questions-and-answers-80c688904471)
- [Go Interview Mastery: Advanced Goroutines and Channels Patterns](https://interviews.techkoalainsights.com/golang/go-interview-mastery-advanced-goroutines-and-channels-patterns-with-real-examples-k7m9x3/)
- [Go 2025: Master Concurrency — blog.madrigan.com](https://blog.madrigan.com/en/blog/202511301341/)
- [Goroutines in Go: A Practical Guide — getstream.io](https://getstream.io/blog/goroutines-go-concurrency-guide/)
- [23 Advanced Golang Backend Interview Questions for Senior Role — Second Talent](https://www.secondtalent.com/interview-guide/golang/)

### 3.2 Go Generics (Go 1.18–1.25)

Generics в Go — активная тема с 2022, к 2025–2026 вопросы усложнились.

**Типичные вопросы:**
- Когда generics оправданы в Go, а когда они overengineering?
- Что такое type constraints? Как написать generic-функцию для `Ordered` типов?
- Go 1.22: что изменилось в поведении переменных в `for`-цикле при запуске горутин?
- Go 1.22: расширенный HTTP routing в `net/http` (method matching, wildcards)
- Go 1.25: удаление концепции «Core Types» — что это меняет?
- Ограничения дженерик-системы Go по сравнению с Java/Kotlin generics

**Источники:**
- [100+ Golang Interview Questions 2025 — Turing](https://www.turing.com/interview-questions/golang)
- [Top 50+ Golang Interview Questions 2026 — igmGuru](https://www.igmguru.com/blog/golang-interview-questions-answers)
- [Go 1.25 Highlights: Generics and Performance — DEV Community](https://dev.to/leapcell/go-125-highlights-how-generics-and-performance-define-the-future-of-go-4pdh)

### 3.3 Memory, GC, Profiling в Go

- Как работает GC в Go (tricolor mark-and-sweep)?
- Escape analysis: как понять, что переменная уходит в heap (`go build -gcflags="-m"`)?
- `pprof`: heap, CPU, goroutine profiling — как читать граф
- `sync.Pool`: как снизить давление на GC
- Зачем и как использовать `go test -benchmem`?

**Источники:**
- [Go Interview Questions: Concurrency, Channel, GC, Escape Analysis — gankinterview.com](https://www.gankinterview.com/en/blog/golang-interview-questions-30-questions-on-concurrency-channel-gc-and-escape-ana)
- [Top 15 Golang Interview Questions [2026] — Boot.dev](https://www.boot.dev/blog/golang/top-golang-interview-questions/)

### 3.4 Error handling, Interfaces, идиоматический Go

- Почему Go использует error как значение, а не исключения?
- `errors.Is` vs. `errors.As` — разница и применение
- `fmt.Errorf("...: %w", err)` — wrapping и unwrapping
- Interface design в Go: «принимай интерфейс, возвращай конкретный тип»
- Почему `interface{}` (any) считается запахом кода в современном Go?
- Пустой интерфейс vs. generics: когда что выбрать

**Источники:**
- [98 Golang Interview Questions — Adaface](https://www.adaface.com/blog/golang-interview-questions/)
- [GitHub - golang-interview-questions — Devinterview-io](https://github.com/Devinterview-io/golang-interview-questions)

---

## 4. System Design: актуальные кейсы и акценты

### 4.1 Популярные кейсы (по частоте упоминания 2025)

| Кейс | Что проверяют |
|---|---|
| URL Shortener | Hashing, Base62, redirect, высокий read/write ratio |
| Distributed Cache (как Redis) | TTL, eviction policies, consistency vs. availability |
| Chat (Messenger/WhatsApp) | WebSockets, message queues, storage model, fan-out |
| Rate Limiter | Token bucket vs. sliding window, distributed state |
| News Feed (Facebook/Twitter) | Fan-out on write vs. read, caching, CDN |
| Payment/Transaction System | Idempotency, exactly-once, saga vs. 2PC |
| Notification Service | Push vs. pull, Kafka, deduplication |
| Ride-sharing (Uber/Lyft) | Geo-indexing, real-time, dynamic pricing |
| Search Autocomplete | Trie, inverted index, latency budget |
| Distributed Job Scheduler | Leader election, idempotency, at-least-once vs. exactly-once |

**Источники:**
- [System Design Interview Questions 2025 — educative.io](https://www.educative.io/blog/system-design-interview-questions)
- [Top 10 System Design Interview Questions in 2025 — designgurus.substack.com](https://designgurus.substack.com/p/top-10-system-design-interview-questions)
- [Ultimate System Design Interview Guide for 2025 — Medium](https://medium.com/@fahimulhaq/ultimate-system-design-interview-guide-for-2025-c5dfa0ca6557)

### 4.2 Новые акценты (2025–2026)

**Microservices patterns (активно спрашивают на Architect):**
- **Saga Pattern**: как управлять распределёнными транзакциями? Choreography vs. Orchestration Saga.
- **CQRS**: разделение команд и запросов, когда это оправдано, когда overkill
- **Event Sourcing**: хранение последовательности событий вместо состояния; audit trail, восстановление состояния
- **Outbox Pattern**: гарантированная доставка сообщений в Kafka без 2PC
- **Modular Monolith vs. Microservices**: маятник качнулся обратно — интервьюеры теперь часто спрашивают «когда НЕ стоит дробить на сервисы?»

**Observability (теперь ожидается у Senior+):**
- Три столпа: logs, metrics, traces; как они дополняют друг друга
- OpenTelemetry как vendor-neutral стандарт (API + SDK + Collector + Exporters)
- Distributed tracing: как propagate trace context через Kafka, HTTP, gRPC
- Sampling strategies (head-based vs. tail-based)
- Стек: Prometheus + Grafana + Loki + Tempo — стандарт 2025

**FinOps / Cost Awareness (для Architect):**
- Как архитектурные решения влияют на cloud cost? (serverless vs. containers, spot instances, right-sizing)
- AWS Graviton 4 (ARM) — до 40% лучше price/performance vs. x86
- Tagging policies, Cost Explorer, Reserved Instances vs. Savings Plans
- Observability как статья расходов: как контролировать retention и объём метрик

**Источники:**
- [19 Microservices Patterns for System Design Interviews — DEV Community](https://dev.to/somadevtoo/19-microservices-patterns-for-system-design-interviews-3o39)
- [21 Advanced CQRS Interview Questions 2025 — Second Talent](https://www.secondtalent.com/interview-guide/cqrs/)
- [Five Microservices Trends in 2025 — Charter Global](https://www.charterglobal.com/microservices-trends/)
- [Latest AWS Cost Optimization Interview Questions — Cloudsoft Solutions](https://cloudsoftsol.com/interview-questions/latest-aws-cost-optimization-interview-questions-for-senior-devops-cloud-architect-roles-2025/)
- [FinOps and Cost Optimization Interview Questions — shyam.kubeify.com](https://shyam.kubeify.com/2025/12/finops-and-cost-optimization-interview.html)

---

## 5. Инструменты: на что сейчас упор

### 5.1 Apache Kafka

Senior-вопросы 2025–2026:
- Partitions, Consumer Groups, Rebalancing (Cooperative vs. Eager rebalancing)
- **Exactly-once semantics (EOS)**: как работает, зачем нужен `enable.idempotence`, transactional producer
- **Kafka Streams vs. ksqlDB**: когда что
- **Schema Registry + Avro/Protobuf**: зачем нужен, schema evolution strategies (backward/forward compat)
- **Outbox + Kafka**: как обеспечить transactional outbox pattern
- Throughput vs. Latency tuning: `linger.ms`, `batch.size`, `compression.type`
- Consumer lag monitoring, dead letter queue

**Источники:**
- [Top Kafka Interview Questions 2025–2026 — Medium](https://ramakrishna-01.medium.com/top-kafka-interview-questions-for-experienced-professionals-in-2025-to-2026-part-1-a92f53b30fe5)
- [52 Kafka Interview Questions 2026 — MentorCruise](https://mentorcruise.com/questions/kafka/)
- [100+ Kafka Interview Questions 2026 — WeCreateProblems](https://www.wecreateproblems.com/interview-questions/kafka-interview-questions)

### 5.2 Kubernetes

Architect-уровень вопросы 2025–2026:
- **Custom Resource Definitions (CRDs) и Operators**: как расширить Kubernetes API
- **StatefulSets**: когда vs. Deployments, stable network identities, persistent storage
- **Multi-cluster management**: Federation, Argo CD для GitOps
- **Pod Disruption Budgets, HPA, VPA**: как обеспечить SLO при масштабировании
- **Network Policies, mTLS (Istio/Linkerd)**: zero-trust networking
- **RBAC**: принцип наименьших привилегий в Kubernetes
- **Resource requests vs. limits**: последствия неправильной настройки (OOMKilled, throttling)

**Источники:**
- [33 Kubernetes Interview Questions 2026 — Spacelift](https://spacelift.io/blog/kubernetes-interview-questions)
- [Kubernetes Interview Questions 2026 — DataCamp](https://www.datacamp.com/blog/kubernetes-interview-questions)
- [Cloud Architect Interview Questions 2026 — resumegeni](https://resumegeni.com/blog/cloud-architect-interview-questions)

### 5.3 PostgreSQL

Senior-уровень вопросы 2025–2026:
- **EXPLAIN ANALYZE**: чтение execution plan, почему выбран seq scan вместо index scan?
- **Типы индексов**: B-tree (по умолчанию), Hash (equality), GIN (arrays, full-text), GiST (geo), BRIN (large ordered tables)
- **Index-only scan**: когда возможен и как его добиться
- **Partitioning**: range vs. list vs. hash, partition pruning
- **Logical Replication** vs. physical: use cases
- **pg_stat_statements**: мониторинг медленных запросов
- **MVCC**: как работает, что такое bloat, VACUUM и AUTOVACUUM
- **Materialized Views**: refresh strategies, trade-offs
- **pg_bouncer / pgpool**: connection pooling зачем и как

**Источники:**
- [30 Advanced PostgreSQL Interview Questions for Senior Backend Developers — Second Talent](https://www.secondtalent.com/interview-guide/postgresql/)
- [72 PostgreSQL Interview Questions 2026 — MentorCruise](https://mentorcruise.com/questions/postgresql/)
- [Top 50 PostgreSQL Interview Questions 2026 — index.dev](https://www.index.dev/interview-questions/postgresql)

### 5.4 Observability Stack

- **OpenTelemetry**: инструментация приложений (Java agent, Go SDK), настройка Collector, экспорт в OTLP
- **Prometheus + Grafana**: кастомные метрики, alerting, dashboards
- **Loki**: structured logging, LogQL
- **Tempo / Jaeger / Zipkin**: distributed tracing
- **Correlation**: как связать trace_id через logs, metrics, traces

**Источники:**
- [Top 10 Observability Interview Questions for SREs — Medium](https://medium.com/@sre-devops-interview/top-10-observability-interview-questions-for-sres-cf03516f3b48)
- [20 Advanced Observability Interview Questions — Second Talent](https://www.secondtalent.com/interview-guide/observability/)
- [OpenTelemetry ELK Senior Interview Questions — Scribd](https://www.scribd.com/document/975146924/OpenTelemetry-ELK-Senior-Interview-Questions)

### 5.5 AI-интеграция в бэкенд (новая тема 2025–2026)

Вопросы активно появляются в Architect-раундах:
- **RAG (Retrieval-Augmented Generation)**: архитектура, vector store, chunking, re-ranking
- **LLM Orchestration**: LangChain, Semantic Kernel — когда применять
- **Rate limiting для LLM API**: как бюджетировать токены, backpressure
- **LLM-as-Judge**: как оценивать качество ответов LLM в production
- **Prompt Engineering**: few-shot, chain-of-thought — базовое понимание для архитекторов
- **AI Agent patterns**: handoff между autonomous agents и humans, human-in-the-loop

**Источники:**
- [How a Backend Engineer Can Become an LLM Engineer — interviewpackage.com](https://interviewpackage.com/blog/backend-developer/llm-engineer-roadmap)
- [50 AI Engineer Interview Questions 2026 — Let's Data Science](https://letsdatascience.com/blog/50-llm-and-ai-engineer-interview-questions-for-2026)

---

## 6. Форматы собесов и их веса

### 6.1 Как изменились форматы в 2025–2026

| Формат | Вес (оценка) | Изменения 2025–2026 |
|---|---|---|
| **System Design** | Очень высокий (Senior+) | Усложнился: теперь ждут observability, FinOps, SLO/SLA |
| **Live Coding** | Высокий | Крупные компании (Meta, Canva) переходят на AI-assisted coding |
| **Behavioral (STAR)** | Высокий | Без изменений; для Architect — вес вырос |
| **Take-home task** | Средний | Популярен в стартапах; оценивается качество кода, не скорость |
| **Technical Deep Dive** | Высокий (Architect) | Обсуждение реальных решений из прошлого опыта |
| **Whiteboard Design** | Средний | Постепенно уступает место виртуальным доскам (Excalidraw, Miro) |

### 6.2 AI-assisted Coding Round (новый формат 2025–2026)

- **Meta** (с октября 2025): один из coding раундов заменён на «AI-enabled coding» — кандидат использует AI (GPT/Claude/Gemini/Llama по выбору)
- **Canva** (июнь 2025): ожидают использование Copilot/Cursor/Claude в интервью
- **Google**: тестирует AI-assisted формат
- **HackerRank**: платформа обновлена с AI copilot + transcript использования

**Как оценивают** при AI-enabled coding:
1. Problem solving (декомпозиция, постановка задачи)
2. Code quality (умение оценить и улучшить AI-предложение)
3. Verification (тесты, edge cases)
4. Communication (объяснение reasoning)

**Источники:**
- [Google's AI-Assisted Coding Interview 2026 — Exponent](https://www.tryexponent.com/blog/google-ai-coding-interview)
- [Meta's AI-Enabled Coding Interview — Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding)
- [How Tech Coding Assessments Are Splintering in 2025 — hellointerview.substack.com](https://hellointerview.substack.com/p/how-tech-coding-assessments-are-splintering)
- [HackerRank AI-Assisted IDE 2025 Guide](https://www.hackerrank.com/writing/how-to-prepare-hackerrank-ai-assisted-ide-technical-assessment-interview-2025)
- [Companies Allowing AI in Interviews — LockedIn AI](https://www.lockedinai.com/blog/companies-allowing-ai-in-interviews)

### 6.3 Типичная структура Architect-раунда (3–5 интервью)

1. **Coding Round** (иногда AI-assisted): алгоритмы среднего уровня; фокус на clean code
2. **System Design Round 1**: проектирование с нуля (URL shortener, Kafka pipeline и т.п.)
3. **System Design Round 2 / Architecture Deep Dive**: разбор реального кейса из опыта кандидата
4. **Technical Deep Dive**: JVM internals / GC / concurrency / конкретный стек
5. **Behavioral / Leadership**: STAR, конфликты в команде, tech decisions

---

## 7. Список источников с URL

1. [Java Concurrency Interview Questions for Senior Developers (Medium, Apr 2026)](https://medium.com/@sparsh187/java-concurrency-interview-questions-for-senior-developers-7415d2aeaefe)
2. [Java 21 Advanced Interview Questions — Medium](https://medium.com/@ganeshbn/java-21-advanced-interview-questions-20-must-know-topics-for-senior-developers-91266755aedf)
3. [Java Interview Questions & Answers Senior Level (Medium, Jan 2026)](https://medium.com/@poojadeepa14/java-interview-questions-answers-senior-level-d868aab9d852)
4. [Virtual Threads in Java / Project Loom — Medium](https://medium.com/@alxkm/virtual-threads-in-java-project-loom-a-new-era-of-concurrency-post-java-21-c371844d37a4)
5. [Top Java Interview Questions & Answers 2026 — DataCamp](https://www.datacamp.com/blog/java-interview-questions)
6. [100+ Senior Java Developer Interview Questions 2025 — DEV Community](https://dev.to/haraf/100-senior-java-developer-interview-questions-and-answers-2025-edition-4f6n)
7. [Modern Java Language Features: Records, Sealed Classes, Pattern Matching — Java Code Geeks](https://www.javacodegeeks.com/2025/12/modern-java-language-features-records-sealed-classes-pattern-matching.html)
8. [Top Java 21 Interview Questions (2026) — javainuse](https://www.javainuse.com/interview/java21)
9. [Java GC Performance: G1 vs ZGC vs Shenandoah — Java Code Geeks](https://www.javacodegeeks.com/2025/08/java-gc-performance-g1-vs-zgc-vs-shenandoah.html)
10. [ZGC vs Shenandoah Java GC — blog.gceasy.io](https://blog.gceasy.io/zgc-vs-shenandoah-java-gc/)
11. [G1 vs ZGC vs Shenandoah 2025 Guide — DEV Community](https://dev.to/webmethodman/g1-vs-zgc-vs-shenandoah-the-best-java-garbage-collector-for-large-heaps-2025-guide-n1i)
12. [Advanced Java Performance Tuning — Java Code Geeks](https://www.javacodegeeks.com/2025/02/advanced-java-performance-tuning-for-low-latency-systems.html)
13. [Ace Your Spring Boot Interview 450+ Questions (Medium, Nov 2025)](https://codefarm0.medium.com/ace-your-spring-boot-interview-450-questions-with-detailed-answers-9e35784388bc)
14. [Top 20 Microservice Interview Questions 2025 — Coding Shuttle](https://www.codingshuttle.com/blogs/top-20-microservice-interview-questions-for-advanced-spring-boot-developers-in-2025/)
15. [35 Advanced Spring Boot Interview Questions — Second Talent](https://www.secondtalent.com/interview-guide/spring-boot/)
16. [100+ Golang Interview Questions 2025 — Turing](https://www.turing.com/interview-questions/golang)
17. [23 Advanced Golang Backend Interview Questions — Second Talent](https://www.secondtalent.com/interview-guide/golang/)
18. [Golang Concurrency Interview Q&A — Medium](https://medium.com/@abhigyandwivedi/golang-concurrency-interview-questions-and-answers-80c688904471)
19. [Top 15 Golang Interview Questions 2026 — Boot.dev](https://www.boot.dev/blog/golang/top-golang-interview-questions/)
20. [Go 1.25 Generics and Performance — DEV Community](https://dev.to/leapcell/go-125-highlights-how-generics-and-performance-define-the-future-of-go-4pdh)
21. [Go Interview Questions: Concurrency, Channel, GC — gankinterview](https://www.gankinterview.com/en/blog/golang-interview-questions-30-questions-on-concurrency-channel-gc-and-escape-ana)
22. [Top Kafka Interview Questions 2025–2026 — Medium](https://ramakrishna-01.medium.com/top-kafka-interview-questions-for-experienced-professionals-in-2025-to-2026-part-1-a92f53b30fe5)
23. [52 Kafka Interview Questions 2026 — MentorCruise](https://mentorcruise.com/questions/kafka/)
24. [33 Kubernetes Interview Questions 2026 — Spacelift](https://spacelift.io/blog/kubernetes-interview-questions)
25. [Kubernetes Interview Questions 2026 — DataCamp](https://www.datacamp.com/blog/kubernetes-interview-questions)
26. [30 Advanced PostgreSQL Interview Questions — Second Talent](https://www.secondtalent.com/interview-guide/postgresql/)
27. [72 PostgreSQL Interview Questions 2026 — MentorCruise](https://mentorcruise.com/questions/postgresql/)
28. [System Design Interview Questions 2025 — educative.io](https://www.educative.io/blog/system-design-interview-questions)
29. [Top 10 System Design Interview Questions 2025 — designgurus](https://designgurus.substack.com/p/top-10-system-design-interview-questions)
30. [Ultimate System Design Interview Guide 2025 — Medium](https://medium.com/@fahimulhaq/ultimate-system-design-interview-guide-for-2025-c5dfa0ca6557)
31. [19 Microservices Patterns for System Design Interviews — DEV Community](https://dev.to/somadevtoo/19-microservices-patterns-for-system-design-interviews-3o39)
32. [21 Advanced CQRS Interview Questions 2025 — Second Talent](https://www.secondtalent.com/interview-guide/cqrs/)
33. [Five Microservices Trends in 2025 — Charter Global](https://www.charterglobal.com/microservices-trends/)
34. [Top 10 Observability Trends 2025 — Middleware.io](https://middleware.io/blog/observability/trends/)
35. [20 Advanced Observability Interview Questions — Second Talent](https://www.secondtalent.com/interview-guide/observability/)
36. [Latest AWS Cost Optimization Interview Questions — Cloudsoft Solutions](https://cloudsoftsol.com/interview-questions/latest-aws-cost-optimization-interview-questions-for-senior-devops-cloud-architect-roles-2025/)
37. [FinOps and Cost Optimization Interview Questions — shyam.kubeify.com](https://shyam.kubeify.com/2025/12/finops-and-cost-optimization-interview.html)
38. [Google's AI-Assisted Coding Interview 2026 — Exponent](https://www.tryexponent.com/blog/google-ai-coding-interview)
39. [Meta's AI-Enabled Coding Interview — Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding)
40. [How Tech Coding Assessments Are Splintering in 2025 — hellointerview.substack.com](https://hellointerview.substack.com/p/how-tech-coding-assessments-are-splintering)
41. [50 AI Engineer Interview Questions 2026 — Let's Data Science](https://letsdatascience.com/blog/50-llm-and-ai-engineer-interview-questions-for-2026)
42. [Senior Java Developer Study Plan 2025 — Medium](https://rathod-ajay.medium.com/senior-java-developer-interview-study-plan-2025-topic-wise-6b89d5e6a4cb)
43. [Java Interview Questions That Actually Matter in 2025 — Medium/Javarevisited](https://medium.com/javarevisited/java-interview-questions-that-actually-matter-in-2025-from-real-hiring-rooms-8f4955e68c9f)
44. [Cloud Architect Interview Questions 2026 — resumegeni](https://resumegeni.com/blog/cloud-architect-interview-questions)

---

## 8. Рекомендации для кандидата Senior → Architect (Java основной, Go второй, 2–4 недели)

### Приоритет 1 — Неделя 1: Закрыть «обязательные» пробелы

**Java:**
- [ ] Virtual Threads (Project Loom): прочитать JEP 444, написать демо с `Executors.newVirtualThreadPerTaskExecutor()`; понять pinning, ThreadLocal ловушки
- [ ] Modern Java: практика с records, sealed classes, pattern matching в switch (Java 21)
- [ ] GC: разобрать ZGC vs. Shenandoah vs. G1 на конкретных числах; научиться читать GC-логи (GCEasy.io)
- [ ] JVM Internals: JIT (C1/C2), escape analysis, Java Memory Model (happens-before)

**Go:**
- [ ] GMP scheduler model — объяснить за 3 минуты
- [ ] Паттерны concurrency: worker pool, pipeline, cancellation via context
- [ ] Generics: написать 2–3 generic-функции с constraints; знать Go 1.22 for-loop change

### Приоритет 2 — Неделя 2: System Design до Architect-уровня

- [ ] Отработать 5–6 кейсов по схеме: requirements → capacity estimation → high-level design → data model → bottlenecks → observability → cost
- [ ] Глубоко разобрать: Saga (choreography + orchestration), CQRS, Event Sourcing, Outbox Pattern
- [ ] Знать OpenTelemetry: как инструментировать Java Spring Boot с OTEL agent; как Go-сервис экспортирует трейсы
- [ ] Подготовить ответ на вопрос «Когда НЕ стоит использовать микросервисы?»

### Приоритет 3 — Неделя 3: Инструменты и интеграции

- [ ] Kafka: exactly-once semantics, Schema Registry, consumer group rebalancing, Outbox
- [ ] PostgreSQL: EXPLAIN ANALYZE, типы индексов, partitioning, MVCC + VACUUM, pg_stat_statements
- [ ] Kubernetes: CRDs, Operators, HPA/VPA, PodDisruptionBudget, RBAC
- [ ] Spring Boot: WebFlux vs. MVC + Virtual Threads; R2DBC; Spring Cloud Circuit Breaker

### Приоритет 4 — Неделя 4: Тренды + Подготовка к формату

- [ ] **AI в интервью**: потренироваться использовать Claude/Copilot для coding задач; научиться объяснять что и зачем просишь у AI
- [ ] **FinOps baseline**: знать 3–4 принципа cloud cost optimization; уметь оценить стоимость архитектурных решений
- [ ] **AI-интеграция в бэкенд**: базовое понимание RAG, rate-limiting LLM API, LLM-as-Judge
- [ ] **Behavioral**: подготовить 4–5 STAR-историй о технических решениях уровня Architect (trade-offs, влияние на бизнес, команду)
- [ ] Прочитать 2–3 реальных отчёта с TeamBlind/Blind по Java/Go собесам в целевых компаниях

### Общие советы

- **Не готовьтесь по Java 8/11**: интервьюеры в 2026 ждут Java 17–21 как минимум
- **System design — самый весомый раунд** для Architect; потратьте на него 40% времени подготовки
- **Go-вопросы** у большинства работодателей идут «вторым слоем» — достаточно уверенного уровня без глубин компилятора
- **Observability** перестала быть «бонусом» — это обязательный раздел любого system design
- **AI-assisted coding** — если целевая компания его использует, потренируйтесь заранее (не бойтесь, это в вашу пользу)
