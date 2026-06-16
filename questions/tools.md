# Банк вопросов: Инфраструктурный инструментарий (Senior/Architect, Java/Go)

---

## 1. Apache Kafka

### Q1. Объясни архитектуру Kafka: брокеры, топики, партиции, оффсеты.

**Эталонный ответ:**
Kafka — распределённый брокер сообщений, построенный на модели commit-log.

- **Broker** — сервер Kafka, хранящий данные. Кластер состоит из нескольких брокеров. Один из них является **Controller** (избирается через ZooKeeper или KRaft).
- **Topic** — логический канал сообщений. Данные записываются в топик и читаются из него.
- **Partition** — физическое разделение топика. Каждый топик состоит из N партиций. Партиция — это упорядоченный, иммутабельный append-only лог. Партиции распределяются по брокерам.
- **Offset** — монотонно возрастающий номер записи внутри партиции. Consumer сам управляет своим оффсетом (хранит в топике `__consumer_offsets`).
- **Leader / Follower** — у каждой партиции есть один leader-брокер (принимает запись/чтение) и N-1 follower-реплик.

Запись: producer → leader-партиция → синхронная репликация на ISR → acknowledge.
Чтение: consumer запрашивает у leader (или follower при включённом `fetch.from.follower`).

```
Topic: orders  (3 partitions, replication-factor=3)
  Partition 0: Broker1(leader), Broker2(follower), Broker3(follower)
  Partition 1: Broker2(leader), Broker1(follower), Broker3(follower)
  Partition 2: Broker3(leader), Broker1(follower), Broker2(follower)
```

**Follow-up вопросы:**
- Как Kafka гарантирует порядок сообщений?
- Что произойдёт, если leader-брокер упадёт?
- Как выбирается партиция при записи?

**Trade-offs / что смотрит интервьюер:**
Порядок гарантируется только внутри одной партиции. Чем больше партиций — тем выше параллелизм, но выше нагрузка на ZooKeeper/Controller и больше задержка при failover. Архитектор должен понимать компромисс между параллелизмом и порядком.

---

### Q2. Что такое Consumer Group и как работает rebalancing?

**Эталонный ответ:**
**Consumer Group** — группа консьюмеров, совместно читающих топик. Каждая партиция назначается ровно одному консьюмеру внутри группы. Это обеспечивает горизонтальное масштабирование чтения.

- Если консьюмеров меньше, чем партиций — некоторые консьюмеры читают несколько партиций.
- Если консьюмеров больше, чем партиций — лишние простаивают.

**Rebalancing** — перераспределение партиций между консьюмерами в группе. Триггеры:
1. Новый консьюмер вступает в группу.
2. Консьюмер умирает / не присылает heartbeat в течение `session.timeout.ms`.
3. Изменилось количество партиций топика.

Процесс (классический `eager` rebalancing):
1. Group Coordinator (брокер) инициирует rebalance.
2. Все консьюмеры отзывают текущие партиции и коммитят оффсеты.
3. Один из них становится **Group Leader** — он получает список консьюмеров и выбирает **Partition Assignor** (RangeAssignor, RoundRobinAssignor, StickyAssignor).
4. Новое назначение рассылается через брокер.

**Cooperative Incremental Rebalancing** (Kafka 2.4+): партиции, не меняющие владельца, не отзываются. Снижает stop-the-world паузу.

```java
// Конфиг для минимизации rebalancing
props.put("session.timeout.ms", "45000");
props.put("heartbeat.interval.ms", "15000");
props.put("max.poll.interval.ms", "300000");
props.put("partition.assignment.strategy",
  "org.apache.kafka.clients.consumer.CooperativeStickyAssignor");
```

**Follow-up вопросы:**
- Как статический memberID (`group.instance.id`) влияет на rebalancing?
- Что такое `max.poll.interval.ms` и как он связан с rebalancing?

**Trade-offs / что смотрит интервьюер:**
Частые rebalancing — главная причина задержек в обработке. Архитектор должен знать про Static Group Membership, cooperative rebalancing, правильный tuning heartbeat/session timeout.

---

### Q3. Объясни гарантии доставки: at-most-once, at-least-once, exactly-once.

**Эталонный ответ:**

| Гарантия | Producer | Consumer | Поведение при сбое |
|---|---|---|---|
| **At-most-once** | acks=0, retries=0 | auto-commit до обработки | Потеря сообщений возможна |
| **At-least-once** | acks=all, retries>0 | commit после обработки | Дубликаты возможны |
| **Exactly-once** | idempotent producer + transactions | read-process-write в транзакции | Нет потерь и дублей |

**At-least-once** — стандартный выбор для большинства систем. Требует идемпотентности на стороне потребителя (deduplication по ключу, upsert-семантика в БД).

**Exactly-once** в Kafka:
1. **Idempotent producer**: `enable.idempotence=true`. Каждый producer получает PID, каждое сообщение — sequence number. Брокер дедуплицирует.
2. **Transactions**: producer открывает транзакцию, записывает в несколько партиций/топиков атомарно. Консьюмер читает с `isolation.level=read_committed`.

```java
// Exactly-once producer
props.put("enable.idempotence", "true");
props.put("transactional.id", "my-transactional-producer-1");

producer.initTransactions();
producer.beginTransaction();
producer.send(new ProducerRecord<>("output-topic", key, value));
producer.sendOffsetsToTransaction(offsets, consumerGroupMetadata);
producer.commitTransaction();
```

**Follow-up вопросы:**
- Почему exactly-once дороже at-least-once по производительности?
- Как реализовать exactly-once семантику без транзакций Kafka (например, при записи в PostgreSQL)?

**Trade-offs / что смотрит интервьюер:**
Exactly-once снижает throughput на ~10-20%, требует транзакционного координатора, не работает для всех sink-систем. Архитектор должен понимать: часто дешевле сделать потребителя идемпотентным (at-least-once + idempotent sink), чем платить за EOS.

---

### Q4. Что такое ISR (In-Sync Replicas) и как это влияет на надёжность?

**Эталонный ответ:**
**ISR** — набор реплик, синхронизированных с leader'ом. Реплика входит в ISR, если она не отстаёт более чем на `replica.lag.time.max.ms` (по умолчанию 30 сек) и регулярно шлёт запросы на fetch.

**acks=all** гарантирует запись на все реплики из ISR. Если ISR = {leader}, то acks=all = acks=1 (одна реплика).

Настройка `min.insync.replicas` (default=1): минимальное число реплик в ISR для подтверждения записи. При `min.insync.replicas=2` и `replication-factor=3`:
- Если две реплики упали — producer получит `NotEnoughReplicasException`.

```
Рекомендуемые настройки для надёжности:
replication.factor=3
min.insync.replicas=2
acks=all
```

Это означает: терпим выпадение 1 из 3 брокеров без потери данных.

**Unclean leader election** (`unclean.leader.election.enable`): если все ISR упали, можно ли выбрать leader из out-of-sync реплик? По умолчанию — нет (false). Включение даёт доступность ценой потенциальной потери данных.

**Follow-up вопросы:**
- Как реплика выбывает из ISR?
- Разница между `acks=1` и `acks=all` при `min.insync.replicas=1`?

**Trade-offs / что смотрит интервьюер:**
Классический CAP-компромисс. `unclean.leader.election=true` — availability over consistency. Архитектор выбирает между потерей данных и недоступностью системы в зависимости от требований бизнеса.

---

### Q5. Как работают retention и log compaction?

**Эталонный ответ:**

**Retention по времени/размеру:**
- `retention.ms` — сообщения старше N мс удаляются.
- `retention.bytes` — при превышении размера партиции удаляются старые сегменты.
- Удаление происходит по **сегментам** (не по отдельным сообщениям). Сегмент закрывается при достижении `segment.bytes` или `segment.ms`.

**Log Compaction** (`cleanup.policy=compact`):
Kafka хранит последнее значение для каждого ключа. Старые версии с тем же ключом удаляются при компакции. Сообщение с `value=null` (tombstone) означает удаление ключа.

Применение: changelog топики (Kafka Streams, CDC), хранение последнего состояния.

```
До компакции:  K1:v1, K2:v1, K1:v2, K3:v1, K2:v2, K1:v3
После:         K1:v3, K2:v2, K3:v1
```

Оба режима можно комбинировать: `cleanup.policy=compact,delete`.

**Follow-up вопросы:**
- Может ли консьюмер прочитать «удалённое» сообщение из compacted топика?
- Как tombstone влияет на downstream-систему?

**Trade-offs / что смотрит интервьюер:**
Compaction не гарантирует мгновенного удаления старых записей — `min.cleanable.dirty.ratio` управляет агрессивностью. Tombstone-сообщения нужно правильно обработать в downstream (удалить запись в БД). Архитектор должен понимать, что compacted топик — не key-value store, а лог с семантикой «последнее значение».

---

### Q6. Как тюнить Kafka Producer для высокого throughput?

**Эталонный ответ:**

```properties
# Батчинг
batch.size=65536          # Размер батча (байты)
linger.ms=10              # Задержка для набора батча
buffer.memory=67108864    # Буфер продюсера (64 MB)

# Компрессия
compression.type=lz4      # lz4 быстрее, snappy/zstd лучше ratio

# Надёжность vs скорость
acks=1                    # Только leader (быстро, риск потери)
retries=3
retry.backoff.ms=100

# Параллелизм
max.in.flight.requests.per.connection=5  # При enable.idempotence=true макс=5
```

**Ключевые параметры throughput:**
- `linger.ms > 0` — ждём накопления батча (trade-off: latency vs throughput).
- `batch.size` — большой батч = меньше round-trips.
- `compression.type=lz4` — снижает сетевую нагрузку и IO на брокере.
- `buffer.memory` — если заполнен, `send()` блокируется на `max.block.ms`.

**Follow-up вопросы:**
- Как `max.in.flight.requests.per.connection=1` влияет на порядок и производительность?
- Когда нужен `partitioner.class` с кастомной логикой?

**Trade-offs / что смотрит интервьюер:**
`linger.ms` увеличивает latency ради throughput. Компрессия экономит сеть, но загружает CPU. Идемпотентность ограничивает `max.in.flight=5`. Архитектор балансирует latency/throughput/reliability по требованиям сервиса.

---

### Q7. Как тюнить Kafka Consumer для низкой latency и высокого throughput?

**Эталонный ответ:**

```properties
# Fetch
fetch.min.bytes=1          # Минимум байт перед ответом (1 = минимальная latency)
fetch.max.wait.ms=500      # Макс ожидание fetch (500ms по умолчанию)
max.poll.records=500       # Записей за один poll()

# Обработка
auto.offset.reset=earliest # При отсутствии оффсета
enable.auto.commit=false   # Ручное управление оффсетами

# Сессия
session.timeout.ms=45000
heartbeat.interval.ms=15000
max.poll.interval.ms=300000  # Время между poll() — если превышено, rebalance
```

**Паттерн обработки:**
```java
while (true) {
    ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(100));
    for (ConsumerRecord<String, String> record : records) {
        process(record);
    }
    consumer.commitSync(); // или commitAsync с callback
}
```

**Параллелизм:** один consumer thread на партицию — рекомендуемая модель. Для CPU-bound задач — thread pool для обработки, но осторожно с порядком коммитов.

**Follow-up вопросы:**
- Как обработать poison pill (сообщение, которое всегда падает)?
- Как реализовать pausе/resume партиции?

**Trade-offs / что смотрит интервьюер:**
`max.poll.interval.ms` — главная ловушка: если обработка одного батча занимает больше этого времени, консьюмер исключается из группы и начинается rebalancing. Решение: уменьшить `max.poll.records` или увеличить `max.poll.interval.ms`.

---

### Q8. Типичные проблемы Kafka в production и как их решать.

**Эталонный ответ:**

**1. Consumer lag растёт:**
- Причина: консьюмер медленнее продюсера.
- Решение: добавить консьюмеров (увеличить партиции), оптимизировать обработку, batch processing.
- Мониторинг: `kafka-consumer-groups.sh --describe`, метрика `records-lag-max`.

**2. Rebalancing storms:**
- Причина: slow consumers, GC pauses (Java), короткий `session.timeout.ms`.
- Решение: Static Group Membership, Cooperative Rebalancing, tuning GC/timeouts.

**3. Under-replicated partitions:**
- Причина: follower отстаёт (сетевые проблемы, I/O на брокере).
- Мониторинг: `kafka.server:type=ReplicaManager,name=UnderReplicatedPartitions`.
- Решение: проверить disk I/O, network, JVM heap на follower-брокере.

**4. Producer timeouts:**
- Причина: `buffer.memory` переполнен, брокер не успевает.
- Решение: backpressure на producer, увеличить `buffer.memory`, масштабировать брокеры.

**5. Message ordering нарушен:**
- Причина: `retries > 0` + `max.in.flight > 1` без idempotence.
- Решение: `enable.idempotence=true` (гарантирует порядок при retry).

**Follow-up вопросы:**
- Как найти "горячую" партицию (hotspot)?
- Как безопасно уменьшить количество партиций?

**Trade-offs / что смотрит интервьюер:**
Количество партиций нельзя уменьшить без пересоздания топика — это архитектурное решение надо принимать заранее. Горячие партиции (неравномерное распределение ключей) — классическая проблема при кастомном партиционировании.

---

### Q9. Kafka vs RabbitMQ vs NATS — когда что выбирать?

**Эталонный ответ:**

| Критерий | Kafka | RabbitMQ | NATS |
|---|---|---|---|
| **Модель** | Pull, log-based | Push, queue-based | Push/Pull |
| **Retention** | Настраиваемый (дни/недели) | Пока не consumed + ack | Нет (JetStream — есть) |
| **Throughput** | Очень высокий (млн/сек) | Средний (100K/сек) | Очень высокий |
| **Latency** | Миллисекунды | Sub-millisecond | Sub-millisecond |
| **Replay** | Да (по оффсету) | Нет | JetStream |
| **Ordering** | Внутри партиции | Внутри очереди | Зависит от конфигурации |
| **Routing** | По ключу/партиции | Exchanges (topic, direct, fanout, headers) | Subject-based wildcards |

**Kafka выбирают:**
- Event sourcing, event streaming.
- Нужен replay/аудит лог.
- Высокий throughput (аналитика, CDC, логи).
- Несколько independent consumers одного потока.

**RabbitMQ выбирают:**
- Task queues (job processing).
- Сложная маршрутизация (exchanges/bindings).
- Нужны приоритеты сообщений.
- Низкая latency для RPC-паттернов.

**NATS выбирают:**
- Очень низкая latency (IoT, edge).
- Простота и минимальный operational overhead.
- Service mesh / microservices signaling.

**Follow-up вопросы:**
- Почему Kafka плохо подходит для task queue с малым числом задач?
- Как RabbitMQ реализует exactly-once?

**Trade-offs / что смотрит интервьюер:**
Kafka — не очередь, а лог. Использовать Kafka как RabbitMQ (много маленьких задач, быстрое потребление) — антипаттерн. Архитектор должен выбирать инструмент под паттерн доступа, а не по популярности.

---

### Q10. Как работают Kafka Streams и когда их использовать?

**Эталонный ответ:**
Kafka Streams — библиотека для stream processing (не отдельный кластер). Приложение читает из топиков Kafka, обрабатывает, пишет обратно.

**Ключевые концепции:**
- **KStream** — бесконечный поток записей (каждая запись — событие).
- **KTable** — материализованное представление последнего состояния по ключу (compacted view).
- **GlobalKTable** — KTable, реплицированная на все инстансы приложения.
- **State stores** — локальное хранилище (RocksDB) для stateful операций (aggregations, joins).
- **Changelog topics** — резервная копия state store в Kafka.

```java
StreamsBuilder builder = new StreamsBuilder();
KStream<String, Order> orders = builder.stream("orders");
KTable<String, Long> orderCounts = orders
    .groupByKey()
    .count(Materialized.as("order-counts-store"));
orderCounts.toStream().to("order-counts-output");
```

**Когда использовать:**
- Stateful aggregations (windowed counts, joins).
- Enrichment (join stream с KTable).
- ETL между топиками.
- Когда не нужен отдельный Flink/Spark кластер.

**Альтернативы:** Apache Flink (более мощный, сложнее), Apache Spark Streaming (batch-ориентирован), ksqlDB (SQL поверх Kafka Streams).

---

### Q11. Объясни Kafka KRaft (без ZooKeeper). Архитектурные изменения.

**Эталонный ответ:**
До Kafka 2.8 метаданные кластера (топики, партиции, ACL, конфигурации) хранились в **ZooKeeper**. Это создавало:
- Дополнительный компонент для операционной поддержки.
- Ограничение на число партиций (~200K из-за ZK-нагрузки).
- Задержку propagation метаданных.

**KRaft (Kafka Raft)** — встроенный консенсус-протокол на базе Raft. Kafka 3.x: KRaft — production-ready, ZooKeeper deprecated. Kafka 4.0: ZooKeeper удалён полностью.

**Изменения архитектуры:**
- Метаданные хранятся в специальном **metadata log** (топик `@metadata`).
- Выделенные **Controller nodes** (quorum из 3-5 нод) управляют кластером через Raft.
- **Active Controller** — один, остальные — Observers.
- Брокеры получают метаданные напрямую от Controller через replicated log, без ZK-watch.

```
# Пример конфигурации KRaft (combined mode - broker+controller)
process.roles=broker,controller
node.id=1
controller.quorum.voters=1@host1:9093,2@host2:9093,3@host3:9093
```

**Преимущества:** поддержка миллионов партиций, быстрее failover (секунды вместо минут), проще operations.

---

### Q12. Что такое Kafka Connect и каковы паттерны его использования?

**Эталонный ответ:**
Kafka Connect — фреймворк для интеграции Kafka с внешними системами (БД, S3, Elasticsearch и т.д.) без написания кода.

**Компоненты:**
- **Source Connector** — читает из внешней системы, пишет в Kafka.
- **Sink Connector** — читает из Kafka, пишет во внешнюю систему.
- **Worker** — процесс, выполняющий коннекторы (distributed или standalone mode).
- **Task** — единица параллелизма внутри коннектора.
- **Converter** — сериализация (JSON, Avro, Protobuf).
- **SMT (Single Message Transform)** — лёгкие трансформации без написания коннектора.

**CDC с Debezium (популярный паттерн):**
```json
{
  "name": "postgres-connector",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "database.hostname": "postgres",
    "database.port": "5432",
    "database.user": "debezium",
    "database.dbname": "mydb",
    "table.include.list": "public.orders",
    "plugin.name": "pgoutput"
  }
}
```

**Паттерны:** CDC (Change Data Capture), data pipeline (RDBMS → Kafka → S3/DWH), log aggregation, cache invalidation.

---

## 2. Очереди (RabbitMQ и общие концепции)

### Q13. Объясни архитектуру RabbitMQ: exchanges, queues, bindings.

**Эталонный ответ:**
RabbitMQ реализует протокол **AMQP 0-9-1**. Ключевые компоненты:

- **Exchange** — точка входа сообщений от producer. Exchange не хранит сообщения — только маршрутизирует.
- **Queue** — буфер, хранящий сообщения до потребления.
- **Binding** — правило маршрутизации exchange → queue (с опциональным routing key / binding key).

**Типы exchanges:**
| Тип | Маршрутизация |
|---|---|
| **Direct** | По точному совпадению routing key |
| **Fanout** | Все очереди, привязанные к exchange (broadcast) |
| **Topic** | По шаблону (`orders.*`, `*.critical`) |
| **Headers** | По заголовкам сообщения (редко используется) |

```
Producer → Exchange(direct, routing_key="orders.new")
  → Binding(routing_key="orders.new") → Queue("new-orders-queue")
  → Consumer
```

**Virtual Host (vhost)** — логическая изоляция (отдельный namespace для exchanges/queues/users).

**Follow-up вопросы:**
- Что происходит с сообщением, если нет подходящего binding?
- Как реализовать priority queue в RabbitMQ?

**Trade-offs / что смотрит интервьюер:**
В отличие от Kafka, RabbitMQ **удаляет сообщения после ack**. Нет replay. Это ключевое архитектурное различие — RabbitMQ для задач, Kafka для событий.

---

### Q14. Как работают acknowledgements и Dead Letter Queue в RabbitMQ?

**Эталонный ответ:**

**Acknowledgements (acks):**
- **Auto-ack** (`autoAck=true`): сообщение удаляется сразу после отправки consumer'у. At-most-once.
- **Manual ack** (`basicAck`): consumer подтверждает после обработки. At-least-once.
- **Nack / Reject**: consumer отклоняет сообщение с флагом `requeue=true/false`.

```java
channel.basicConsume(queue, false, (tag, delivery) -> {
    try {
        process(delivery);
        channel.basicAck(delivery.getEnvelope().getDeliveryTag(), false);
    } catch (Exception e) {
        channel.basicNack(delivery.getEnvelope().getDeliveryTag(), false, false);
        // requeue=false → DLQ
    }
});
```

**Dead Letter Queue (DLQ):**
Сообщения попадают в DLX (Dead Letter Exchange) при:
1. `basicNack/basicReject` с `requeue=false`.
2. TTL сообщения истёк.
3. Очередь переполнена (`x-max-length`).

```
Queue config:
x-dead-letter-exchange: dlx.orders
x-dead-letter-routing-key: dead.orders
x-message-ttl: 30000
```

**Паттерн retry с backoff:** DLQ → задержка (TTL очередь) → retry очередь → оригинальная очередь.

**Follow-up вопросы:**
- Как реализовать exponential backoff retry?
- Как мониторить глубину DLQ в алертинге?

---

### Q15. Сравни push vs pull модели в очередях.

**Эталонный ответ:**

**Push модель (RabbitMQ default):**
- Брокер активно отправляет сообщения consumer'у.
- Consumer регистрирует callback (`basicConsume`).
- `prefetch count` (`basicQos`) ограничивает количество неподтверждённых сообщений.
- Низкая latency (сообщение доставляется мгновенно).
- Риск: overwhelm медленного consumer.

**Pull модель (Kafka):**
- Consumer сам запрашивает сообщения (`poll()`).
- Consumer контролирует скорость потребления.
- Лучше для батч-обработки.
- Выше latency (нужно периодически опрашивать).
- Естественный backpressure.

**RabbitMQ с basicGet** — pull для RabbitMQ (неэффективно, не рекомендуется для production).

**Trade-offs:**
- Push: меньше latency, но consumer может захлебнуться.
- Pull: consumer сам управляет нагрузкой, лучше для stateful processing.

---

### Q16. Паттерны работы с очередями: saga, outbox, competing consumers.

**Эталонный ответ:**

**Competing Consumers:** несколько consumer'ов читают из одной очереди. Автоматический load balancing. Стандартный паттерн масштабирования.

**Outbox Pattern** (решает dual write problem):
```
1. В одной транзакции с БД-изменением пишем запись в таблицу outbox.
2. Polling/CDC читает outbox и публикует в очередь.
3. Запись помечается как sent.
```
Гарантирует: либо и БД обновлена, и событие отправлено — либо ничего.

**Saga Pattern** (распределённые транзакции через очередь):
- **Choreography**: каждый сервис слушает события и публикует следующее.
- **Orchestration**: центральный orchestrator управляет шагами.

```
Order Saga (Choreography):
OrderService → order.created → PaymentService
PaymentService → payment.processed → InventoryService
InventoryService → inventory.reserved → ShippingService
```

**Compensating transactions:** при ошибке на шаге N выполняем компенсирующие действия для шагов 1..N-1.

**Trade-offs / что смотрит интервьюер:**
Outbox — must-have для надёжной интеграции с очередями. Saga без compensation — незавершённая архитектура. Архитектор должен уметь нарисовать полную Saga с happy path и error flows.

---

## 3. Kubernetes

### Q17. Объясни архитектуру Kubernetes: control plane и worker nodes.

**Эталонный ответ:**

**Control Plane:**
- **kube-apiserver** — единственная точка входа для всех операций. REST API + admission webhooks.
- **etcd** — distributed KV store, хранит всё состояние кластера. Консенсус через Raft.
- **kube-scheduler** — назначает Pod на Node (учитывает ресурсы, affinity, taints/tolerations).
- **kube-controller-manager** — запускает контроллеры (ReplicaSet, Deployment, Node, Service Account и т.д.).
- **cloud-controller-manager** — интеграция с cloud provider (LoadBalancer, PersistentVolume).

**Worker Node:**
- **kubelet** — агент на ноде. Получает PodSpec от API-server, запускает контейнеры через CRI.
- **kube-proxy** — сетевые правила (iptables/ipvs) для Service routing.
- **Container Runtime** — containerd, CRI-O (Docker deprecated в 1.24+).

```
kubectl apply → kube-apiserver → etcd (сохранить желаемое состояние)
                              ↓
                         kube-scheduler → выбрать Node
                              ↓
                         kubelet на Node → запустить Pod
```

**Follow-up вопросы:**
- Что произойдёт, если etcd недоступен?
- Как kube-apiserver обеспечивает высокую доступность?

---

### Q18. Жизненный цикл Pod и типы проб (probes).

**Эталонный ответ:**

**Lifecycle states:** Pending → Running → Succeeded/Failed/Unknown.

**Init Containers** — выполняются последовательно до запуска основных контейнеров. Используются для инициализации (миграции БД, ожидание зависимостей).

**Три типа проб:**

| Проба | Назначение | Действие при провале |
|---|---|---|
| **Liveness** | Контейнер жив? | Перезапустить контейнер |
| **Readiness** | Готов принимать трафик? | Убрать из Service Endpoints |
| **Startup** | Приложение запустилось? | Блокирует liveness/readiness |

```yaml
livenessProbe:
  httpGet:
    path: /health
    port: 8080
  initialDelaySeconds: 30
  periodSeconds: 10
  failureThreshold: 3

readinessProbe:
  httpGet:
    path: /ready
    port: 8080
  initialDelaySeconds: 5
  periodSeconds: 5

startupProbe:
  httpGet:
    path: /health
    port: 8080
  failureThreshold: 30
  periodSeconds: 10  # Даёт 5 минут на старт
```

**Follow-up вопросы:**
- Почему не стоит использовать одинаковый endpoint для liveness и readiness?
- Что такое `terminationGracePeriodSeconds` и как он взаимодействует с preStop hook?

**Trade-offs / что смотрит интервьюер:**
Liveness probe, которая проверяет зависимости (БД, кэш) — антипаттерн. При недоступности БД все поды перезапустятся, усугубив ситуацию. Readiness должна проверять зависимости, liveness — только жизнеспособность процесса.

---

### Q19. Как работают Services и DNS в Kubernetes?

**Эталонный ответ:**

**Service types:**
- **ClusterIP** (default) — виртуальный IP внутри кластера. DNS: `service-name.namespace.svc.cluster.local`.
- **NodePort** — пробрасывает порт на каждой ноде (30000-32767).
- **LoadBalancer** — создаёт cloud load balancer (AWS ELB, GCP LB).
- **ExternalName** — CNAME алиас на внешний DNS.
- **Headless** (`clusterIP: None`) — DNS возвращает IP подов напрямую (StatefulSet, service discovery).

**kube-proxy** реализует Service через:
- **iptables** (default): правила NAT для перехвата трафика на ClusterIP.
- **IPVS**: более производительный (L4 load balancing, больше алгоритмов: RR, least-conn, etc.).

**CoreDNS** — DNS-сервер кластера. Resolves:
- `service` → ClusterIP
- `pod-ip.namespace.pod.cluster.local` → IP пода
- Внешние запросы форвардятся upstream

**Ingress** — L7 HTTP(S) маршрутизация. Ingress Controller (nginx, traefik, envoy) реализует правила.

---

### Q20. PersistentVolume, PersistentVolumeClaim, StorageClass.

**Эталонный ответ:**

**Иерархия:**
```
StorageClass (тип хранилища: gp2, io1, standard)
    ↓ (dynamic provisioning)
PersistentVolume (PV) — реальный кусок хранилища
    ↑ (claim)
PersistentVolumeClaim (PVC) — запрос на хранилище от Pod
    ↑ (mount)
Pod (использует PVC)
```

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: postgres-data
spec:
  accessModes:
    - ReadWriteOnce    # RWO, ROX, RWX
  storageClassName: gp2
  resources:
    requests:
      storage: 100Gi
```

**Access Modes:**
- `ReadWriteOnce (RWO)` — одна нода, R/W (обычные блочные диски).
- `ReadOnlyMany (ROX)` — много нод, только чтение.
- `ReadWriteMany (RWX)` — много нод, R/W (NFS, EFS, CephFS).

**Reclaim Policy:**
- `Delete` — PV удаляется при удалении PVC (cloud volumes).
- `Retain` — PV остаётся, требует ручной очистки.

**StatefulSet + PVC:** volumeClaimTemplates автоматически создаёт PVC для каждого пода.

---

### Q21. Ресурсы (requests/limits), QoS классы, HPA/VPA.

**Эталонный ответ:**

```yaml
resources:
  requests:
    cpu: "500m"      # 0.5 CPU core — гарантированные ресурсы
    memory: "512Mi"  # для scheduling
  limits:
    cpu: "2000m"     # Hard limit
    memory: "1Gi"    # OOM killer при превышении
```

**QoS классы:**
- **Guaranteed**: requests == limits для всех контейнеров. Никогда не вытесняется (кроме System).
- **Burstable**: requests < limits. Вытесняется при нехватке.
- **BestEffort**: нет requests/limits. Вытесняется первым.

**CPU throttling** (не OOM!): при превышении CPU limit контейнер не убивается, а замедляется (CFS throttling). Следи за метрикой `container_cpu_cfs_throttled_seconds_total`.

**HPA (Horizontal Pod Autoscaler):**
```yaml
spec:
  scaleTargetRef:
    kind: Deployment
    name: myapp
  minReplicas: 2
  maxReplicas: 20
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
```

**VPA (Vertical Pod Autoscaler):** автоматически корректирует requests/limits. Три режима: Off (рекомендации), Initial (при создании пода), Auto (рестарт с новыми значениями).

**KEDA** — event-driven autoscaling (по метрикам Kafka lag, очереди и т.д.).

---

### Q22. Rolling Updates, Canary, Blue-Green в Kubernetes.

**Эталонный ответ:**

**Rolling Update (default):**
```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxUnavailable: 1    # Макс. недоступных подов
    maxSurge: 1          # Макс. сверх желаемого числа
```
Постепенно заменяет старые поды новыми. Автоматический rollback: `kubectl rollout undo deployment/myapp`.

**Blue-Green:** два идентичных окружения. Service переключается между ними.
```yaml
# Переключение: меняем selector
selector:
  app: myapp
  version: green  # было: blue
```
Плюсы: мгновенное переключение/откат. Минусы: двойные ресурсы.

**Canary:** постепенное направление трафика на новую версию.
- Kubernetes native: два Deployment с разным числом реплик (crude canary).
- Продвинуто: Istio/Argo Rollouts с весовой маршрутизацией.

```yaml
# Argo Rollouts canary
strategy:
  canary:
    steps:
    - setWeight: 10
    - pause: {duration: 10m}
    - setWeight: 50
    - pause: {duration: 10m}
    - setWeight: 100
```

---

### Q23. RBAC в Kubernetes. Как организовать безопасность кластера?

**Эталонный ответ:**

**RBAC объекты:**
- **ServiceAccount** — идентификатор для Pod.
- **Role** — набор разрешений в namespace.
- **ClusterRole** — набор разрешений в кластере.
- **RoleBinding / ClusterRoleBinding** — привязка Role к Subject.

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  namespace: production
  name: pod-reader
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["get", "list", "watch"]
---
kind: RoleBinding
subjects:
- kind: ServiceAccount
  name: myapp
  namespace: production
roleRef:
  kind: Role
  name: pod-reader
```

**Security Best Practices:**
1. `automountServiceAccountToken: false` — отключить автомонтирование токена.
2. **PodSecurity Standards** (Restricted/Baseline/Privileged).
3. **Network Policies** — запрет трафика по умолчанию, явное разрешение.
4. **Secrets** через External Secrets Operator (AWS SSM, Vault), не в YAML.
5. **OPA Gatekeeper / Kyverno** — policy enforcement (запрет latest тега, обязательные labels).
6. **Image scanning** (Trivy) в CI/CD.

---

### Q24. Как дебажить проблемы в Kubernetes?

**Эталонный ответ:**

**Pod не запускается:**
```bash
kubectl describe pod <name>    # Events, статус контейнера
kubectl logs <pod> --previous  # Логи предыдущего контейнера
kubectl get events --sort-by=.metadata.creationTimestamp
```

**Проблемы с сетью:**
```bash
# Debug pod
kubectl run debug --image=nicolaka/netshoot -it --rm
# В нём:
nslookup service-name.namespace
curl http://service-name:port/health
tcpdump -i eth0
```

**Ресурсы:**
```bash
kubectl top pods --sort-by=cpu
kubectl top nodes
kubectl describe node <name>  # Allocated resources
```

**Ephemeral Debug Containers (Kubernetes 1.23+):**
```bash
kubectl debug -it <pod> --image=busybox --target=<container>
```

**Частые причины:**
- `ImagePullBackOff` — нет доступа к registry, неверный тег.
- `CrashLoopBackOff` — приложение падает при старте (проверить logs --previous).
- `Pending` — нет ресурсов / не подходит ни одна нода (taint/affinity).
- `OOMKilled` — превышен memory limit.

---

### Q25. Service Mesh: Istio и Linkerd. Концепции и trade-offs.

**Эталонный ответ:**

**Service Mesh** — инфраструктурный слой для управления service-to-service коммуникацией. Реализуется через sidecar proxy (Envoy в Istio, Linkerd proxy в Linkerd).

**Возможности:**
- **Traffic management**: canary, retry, circuit breaker, timeout, rate limiting.
- **Observability**: метрики, трейсинг, логи — автоматически из sidecar.
- **Security**: mTLS между сервисами (zero-trust).
- **Policy**: AuthorizationPolicy — кто к кому может обращаться.

**Istio архитектура:**
- **istiod** (control plane): Pilot (конфиг), Citadel (сертификаты), Galley.
- **Envoy sidecar** (data plane): инжектируется в каждый Pod.

```yaml
# Istio VirtualService — canary 10%
spec:
  http:
  - match:
    - headers:
        x-canary: {exact: "true"}
    route:
    - destination:
        host: myservice
        subset: v2
  - route:
    - destination:
        host: myservice
        subset: v1
      weight: 90
    - destination:
        host: myservice
        subset: v2
      weight: 10
```

**Linkerd vs Istio:**
- Linkerd: проще, меньше overhead, Rust proxy (eBPF в v2.12+), меньше фич.
- Istio: больше возможностей, сложнее, выше ресурсопотребление.

**Trade-offs:** sidecar добавляет ~5ms latency и ~50-100MB RAM на pod. Ambient mesh (Istio 1.21+) — node-level proxy без sidecar injection.

---

## 4. Docker и контейнеризация

### Q26. Как устроены Docker-образы: слои, Union File System.

**Эталонный ответ:**

Docker образ — стек read-only **слоёв (layers)**. Каждая инструкция в Dockerfile (`RUN`, `COPY`, `ADD`) создаёт новый слой. Слои кэшируются и переиспользуются.

**Union File System (OverlayFS):**
```
Layer 4: COPY ./app /app  (rw layer - container)
Layer 3: RUN npm install  (ro layer)
Layer 2: COPY package.json (ro layer)
Layer 1: FROM node:18     (ro layer - base image)
```
При запуске контейнера добавляется тонкий read-write слой поверх. При изменении файла из нижних слоёв — copy-on-write в верхний слой.

**Шаринг слоёв:** разные образы могут использовать одни и те же базовые слои. Экономия диска и времени pull/push.

**Docker BuildKit:** параллельная сборка, монтирование кэша, BuildKit cache mounts.

```bash
# Просмотр слоёв
docker history myimage
docker inspect myimage --format='{{json .RootFS.Layers}}'
```

---

### Q27. Dockerfile best practices и multi-stage builds.

**Эталонный ответ:**

**Best Practices:**
1. **Минимальный базовый образ**: `gcr.io/distroless/java17`, `alpine`, `scratch`.
2. **Порядок инструкций**: редко меняющиеся слои — выше (зависимости до кода).
3. **Объединение RUN**: меньше слоёв, меньше размер.
4. **`.dockerignore`**: исключить `node_modules`, `.git`, `target/`.
5. **Non-root user**: безопасность.
6. **Фиксированные теги**: `FROM node:18.17.1-alpine` не `FROM node:latest`.

**Multi-stage build (Java пример):**
```dockerfile
# Stage 1: Build
FROM maven:3.9-eclipse-temurin-17 AS builder
WORKDIR /app
COPY pom.xml .
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn package -DskipTests -B

# Stage 2: Runtime
FROM gcr.io/distroless/java17-debian12
COPY --from=builder /app/target/myapp.jar /app/app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
```

**Go пример:**
```dockerfile
FROM golang:1.21 AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o myapp ./cmd/server

FROM scratch
COPY --from=builder /app/myapp /myapp
ENTRYPOINT ["/myapp"]
```

Результат: образ ~10MB вместо 500MB.

---

### Q28. Namespaces и cgroups: как контейнеры изолированы от хоста?

**Эталонный ответ:**

**Linux Namespaces** — изоляция ресурсов:
| Namespace | Изолирует |
|---|---|
| **pid** | Process IDs (PID 1 в контейнере) |
| **net** | Сетевые интерфейсы, маршруты, порты |
| **mnt** | Файловая система (mountpoints) |
| **uts** | Hostname |
| **ipc** | IPC (System V, POSIX message queues) |
| **user** | User/Group IDs (rootless containers) |
| **cgroup** | Видимость cgroup иерархии |

**cgroups (Control Groups)** — ограничение потребления ресурсов:
- CPU: `cpu.shares`, `cpu.max` (CFS bandwidth).
- Memory: `memory.max` → OOM killer.
- I/O: `blkio` throttling.
- Network: через traffic control (tc).

**Container vs VM:**
| | Container | VM |
|---|---|---|
| Изоляция | Namespace/cgroup (ядро общее) | Полная (hypervisor) |
| Размер | MB | GB |
| Старт | Секунды | Минуты |
| Overhead | Минимальный | ~5-10% |
| Security | Слабее (shared kernel) | Сильнее |

**gVisor, Kata Containers** — компромисс: контейнерная скорость + VM-изоляция.

---

## 5. PostgreSQL

### Q29. Типы индексов PostgreSQL: B-tree, Hash, GIN, GiST, BRIN.

**Эталонный ответ:**

**B-tree (default):**
- Сбалансированное дерево, O(log n) для поиска.
- Поддерживает: `=, <, <=, >, >=, BETWEEN, IN, LIKE 'prefix%'`.
- Поддерживает: `ORDER BY`, `MIN/MAX`.
- Подходит для: 95% случаев.

**Hash:**
- O(1) для `=`. Не поддерживает диапазоны.
- До Postgres 10 не WAL-логировался (небезопасен при crash).
- Редко используется (B-tree обычно лучше).

**GIN (Generalized Inverted Index):**
- Для составных типов: массивы, jsonb, tsvector (full-text search).
- `@>`, `<@`, `&&`, `@?` операторы.
- Медленная вставка, быстрый поиск.

```sql
CREATE INDEX idx_tags ON posts USING GIN(tags);  -- tags text[]
SELECT * FROM posts WHERE tags @> ARRAY['postgresql'];

CREATE INDEX idx_doc ON articles USING GIN(to_tsvector('english', body));
```

**GiST (Generalized Search Tree):**
- Для геометрических данных (PostGIS), range types, full-text (альтернатива GIN).
- Lossy (иногда нужна перепроверка).

**BRIN (Block Range Index):**
- Хранит min/max значений для диапазонов блоков (128 страниц по умолчанию).
- Крайне маленький размер (MB вместо GB).
- Эффективен для коррелированных с физическим расположением данных: временные метки, последовательные ID.

```sql
CREATE INDEX idx_created_at ON events USING BRIN(created_at);
```

**Follow-up:** Partial index, Expression index, Covering index (INCLUDE).

---

### Q30. EXPLAIN ANALYZE: как читать план запроса?

**Эталонный ответ:**

```sql
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT u.name, COUNT(o.id)
FROM users u
JOIN orders o ON u.id = o.user_id
WHERE u.created_at > '2024-01-01'
GROUP BY u.name;
```

**Ключевые элементы плана:**
- **Seq Scan** — последовательное чтение таблицы (плохо для больших таблиц без фильтра).
- **Index Scan** — использует B-tree, читает heap по указателям.
- **Index Only Scan** — данные берутся из индекса без heap (covering index).
- **Bitmap Heap Scan** — сначала строит bitmap из индекса, потом читает heap по блокам.
- **Hash Join / Merge Join / Nested Loop** — методы соединения.

**Читаем дерево снизу вверх:**
```
-> Hash Join (cost=520.00..1240.50 rows=1000 width=40)
                                    ^^^^ оценка планировщика
   -> Seq Scan on orders (actual time=0.05..45.2 rows=50000 loops=1)
                                          ^^^^^ реальное время
   -> Hash (actual time=12.3..12.3 rows=1000 loops=1)
      -> Index Scan on users (actual time=0.02..11.5 rows=1000 loops=1)
           Index Cond: (created_at > '2024-01-01')
```

**Красные флаги:**
- `rows=1000` в оценке vs `rows=1000000` реально → устаревшая статистика → `ANALYZE`.
- `Seq Scan` на большой таблице с фильтром → отсутствующий индекс.
- `Nested Loop` с большим outer set → рассмотреть `hash_join`.
- Высокий `Buffers: hit/read` ratio → много I/O.

---

### Q31. MVCC в PostgreSQL: как работает изоляция транзакций без блокировок.

**Эталонный ответ:**

**MVCC (Multi-Version Concurrency Control):** PostgreSQL хранит несколько версий каждой строки. Читатели не блокируют писателей, писатели не блокируют читателей.

**Структура строки (tuple):**
- `xmin` — ID транзакции, создавшей строку.
- `xmax` — ID транзакции, удалившей/обновившей строку (0 = актуальна).

**Snapshot:** при старте транзакции фиксируется список активных транзакций. Транзакция видит только строки, созданные завершёнными (committed) транзакциями, не входящими в snapshot.

```
T1 (xid=100): INSERT → row(xmin=100, xmax=0)
T2 (xid=101): UPDATE → row(xmin=100, xmax=101) + row(xmin=101, xmax=0)
T3 (snapshot при xid=99): видит только row с xmin < 99 → старую версию
```

**Уровни изоляции:**
| Уровень | Dirty Read | Non-repeatable Read | Phantom Read | Anomalies |
|---|---|---|---|---|
| READ UNCOMMITTED | нет (PG=RC) | да | да | - |
| READ COMMITTED (default) | нет | да | да | - |
| REPEATABLE READ | нет | нет | нет (PG!) | Write skew |
| SERIALIZABLE | нет | нет | нет | нет |

PostgreSQL REPEATABLE READ использует snapshot — phantoms тоже исключены (лучше стандарта).

**SSI (Serializable Snapshot Isolation):** уровень SERIALIZABLE в PG реализован через SSI — обнаруживает сериализационные аномалии (write skew) без блокировок. Overhead ~10-20%.

---

### Q32. Блокировки PostgreSQL: типы, deadlocks, мониторинг.

**Эталонный ответ:**

**Типы блокировок:**
- **Row-level**: `FOR UPDATE`, `FOR SHARE`, `FOR NO KEY UPDATE`, `FOR KEY SHARE`.
- **Table-level**: `ACCESS SHARE` (SELECT), `ROW EXCLUSIVE` (INSERT/UPDATE/DELETE), `ACCESS EXCLUSIVE` (ALTER TABLE, DROP).
- **Advisory locks**: явные application-level блокировки (`pg_try_advisory_lock`).

**Deadlock:** PG автоматически обнаруживает deadlock, откатывает одну транзакцию с ошибкой `ERROR: deadlock detected`. Алгоритм: поиск цикла в графе ожидания.

**Предотвращение:** всегда захватывать блокировки в одном порядке (по PK).

**Мониторинг:**
```sql
-- Текущие блокировки
SELECT pid, relation::regclass, mode, granted, query
FROM pg_locks l
JOIN pg_stat_activity a USING (pid)
WHERE NOT granted;

-- Ожидающие транзакции
SELECT pid, wait_event_type, wait_event, query, state
FROM pg_stat_activity
WHERE wait_event IS NOT NULL;

-- Обнаружение deadlock-потенциала
SELECT blocked_locks.pid AS blocked_pid,
       blocking_locks.pid AS blocking_pid,
       blocked_activity.query AS blocked_query
FROM pg_catalog.pg_locks AS blocked_locks
JOIN pg_catalog.pg_locks AS blocking_locks ON blocking_locks.locktype = blocked_locks.locktype
    AND blocking_locks.granted AND NOT blocked_locks.granted;
```

---

### Q33. VACUUM в PostgreSQL: зачем нужен и как тюнить.

**Эталонный ответ:**

**Проблема dead tuples:** при UPDATE/DELETE старые версии строк (dead tuples) остаются на диске (MVCC). Место не освобождается автоматически → **table bloat**.

**VACUUM:**
- Маркирует dead tuples как доступные для повторного использования.
- **НЕ** возвращает место ОС (кроме VACUUM FULL).
- Обновляет visibility map (ускоряет Index Only Scan).
- Обновляет Free Space Map.

**VACUUM FULL:**
- Перезаписывает таблицу полностью, возвращает место ОС.
- **ACCESS EXCLUSIVE lock** — таблица полностью недоступна.
- Альтернатива: `pg_repack` (работает без долгой блокировки).

**Autovacuum:** фоновый процесс, запускается при `n_dead_tup > threshold`.

```
autovacuum_vacuum_scale_factor = 0.02   # 2% мёртвых строк
autovacuum_vacuum_threshold = 50         # минимум 50 мёртвых строк
autovacuum_vacuum_cost_delay = 2ms       # "вежливость" к I/O
```

**XID Wraparound:** PostgreSQL использует 32-bit transaction ID (2 млрд). При приближении к wraparound (`age(relfrozenxid) > autovacuum_freeze_max_age`) — принудительный VACUUM FREEZE. Мониторинг:
```sql
SELECT relname, age(relfrozenxid) FROM pg_class
WHERE relkind='r' ORDER BY 2 DESC LIMIT 10;
```

---

### Q34. Репликация PostgreSQL: streaming vs logical.

**Эталонный ответ:**

**Streaming Replication (физическая):**
- Реплицируется WAL (Write-Ahead Log) побайтово.
- Replica — точная копия primary (binary level).
- **Синхронная**: primary ждёт подтверждения replica (`synchronous_commit=on`, `synchronous_standby_names`).
- **Асинхронная**: replica отстаёт, риск потери данных при failover (`synchronous_commit=off`).
- Hot Standby: replica доступна для чтения (SELECT).

```
primary:
wal_level = replica
max_wal_senders = 5
wal_keep_size = 1GB

replica:
primary_conninfo = 'host=primary port=5432 user=replicator'
```

**Logical Replication (PG 10+):**
- Реплицирует **логические изменения** (INSERT/UPDATE/DELETE) в виде строк.
- Позволяет: разные версии PG, разные структуры таблиц, фильтрация по таблицам.
- **Publication/Subscription модель**.

```sql
-- Primary
CREATE PUBLICATION my_pub FOR TABLE orders, users;

-- Replica
CREATE SUBSCRIPTION my_sub
CONNECTION 'host=primary dbname=mydb user=replicator'
PUBLICATION my_pub;
```

**Использование:** zero-downtime миграции между версиями PG, partial replication, CDC (как альтернатива Debezium для некоторых кейсов).

---

### Q35. Connection Pooling: PgBouncer и его режимы.

**Эталонный ответ:**

PostgreSQL держит по одному процессу на соединение. При 1000 соединений: 1000 процессов × ~10MB = 10GB RAM. **PgBouncer** — легковесный connection pooler.

**Режимы:**
| Режим | Когда pool возвращается | Совместимость |
|---|---|---|
| **Session** | При закрытии клиентского соединения | 100% |
| **Transaction** | После завершения транзакции | SET, advisory locks, prepared statements — ограничены |
| **Statement** | После каждого запроса | Только autocommit, без multi-statement |

**Transaction mode** — наиболее популярный. Один реальный PG-коннект обслуживает много клиентов.

```ini
[databases]
mydb = host=127.0.0.1 port=5432 dbname=mydb

[pgbouncer]
pool_mode = transaction
max_client_conn = 5000
default_pool_size = 25      # Реальных соединений к PG
server_pool_size = 100
```

**Pgpool-II** — альтернатива с балансировкой read/write, но сложнее в настройке.

**Connection pooling в приложении (HikariCP):**
```yaml
# application.yml Spring Boot
spring.datasource.hikari:
  maximum-pool-size: 10
  minimum-idle: 5
  connection-timeout: 30000
  idle-timeout: 600000
```

---

### Q36. Партиционирование и шардирование PostgreSQL.

**Эталонный ответ:**

**Партиционирование (одна БД, несколько таблиц):**

```sql
-- Range partitioning
CREATE TABLE orders (
    id BIGSERIAL,
    created_at TIMESTAMPTZ,
    amount DECIMAL
) PARTITION BY RANGE (created_at);

CREATE TABLE orders_2024_q1 PARTITION OF orders
FOR VALUES FROM ('2024-01-01') TO ('2024-04-01');

CREATE TABLE orders_2024_q2 PARTITION OF orders
FOR VALUES FROM ('2024-04-01') TO ('2024-07-01');
```

**Типы:** RANGE, LIST, HASH.

**Преимущества партиционирования:**
- Partition pruning: планировщик читает только нужные партиции.
- Параллельное сканирование партиций.
- Быстрое удаление старых данных (`DROP TABLE orders_2024_q1`).
- VACUUM по отдельным партициям.

**Шардирование** (данные на нескольких серверах):
- **Citus** (расширение PG): распределённые таблицы, sharding по distribution key.
- **postgres_fdw**: Foreign Data Wrappers для запросов к внешним PG.
- **Application-level sharding**: приложение само выбирает шард.

**Trade-offs шардирования:**
- Нет cross-shard JOIN (или дорого).
- Нет глобальных транзакций (2PC — медленно).
- Решардинг — сложная операция.
- Лучше сначала исчерпать вертикальное масштабирование и read replicas.

---

## 6. Redis

### Q37. Структуры данных Redis и их применение.

**Эталонный ответ:**

| Структура | Команды | Применение |
|---|---|---|
| **String** | GET/SET/INCR/APPEND | Кэш, счётчики, сессии |
| **Hash** | HGET/HSET/HMGET | Объекты (user profile), field-level TTL |
| **List** | LPUSH/RPOP/LRANGE | Очередь задач, activity feed |
| **Set** | SADD/SMEMBERS/SINTER | Уникальные элементы, tags |
| **Sorted Set (ZSet)** | ZADD/ZRANGE/ZRANGEBYSCORE | Лидерборды, rate limiting, delayed queue |
| **Bitmap** | SETBIT/GETBIT/BITCOUNT | Compact boolean массивы (DAU tracking) |
| **HyperLogLog** | PFADD/PFCOUNT | Приблизительный count unique (~0.81% погрешность) |
| **Stream** | XADD/XREAD/XGROUP | Kafka-like messaging в Redis |
| **Geo** | GEOADD/GEODIST/GEORADIUS | Геолокационные запросы |

**Примеры:**
```
# Rate limiting с Sorted Set
ZADD rate_limit:user:123 <timestamp> <request_id>
ZREMRANGEBYSCORE rate_limit:user:123 0 <window_start>
ZCARD rate_limit:user:123  # текущее количество запросов

# Delayed queue
ZADD delayed_jobs <execute_at_timestamp> <job_id>
ZRANGEBYSCORE delayed_jobs 0 <now>  # готовые к выполнению
```

---

### Q38. Персистентность Redis: RDB vs AOF.

**Эталонный ответ:**

**RDB (Redis Database Snapshot):**
- Периодический снимок (fork + dump).
- `save 900 1` — сохранить если 1 изменение за 900 сек.
- Компактный файл, быстрое восстановление.
- Возможна потеря данных с момента последнего snapshot.

**AOF (Append-Only File):**
- Логирует каждую команду записи.
- `appendfsync always/everysec/no`.
  - `always` — sync на каждую запись (медленно, максимальная надёжность).
  - `everysec` — sync раз в секунду (default, потеря до 1 сек).
  - `no` — OS решает когда flush.
- AOF rewrite: `BGREWRITEAOF` — компактификация лога.

**Сравнение:**
| | RDB | AOF |
|---|---|---|
| Потеря данных | Минуты | Секунды (everysec) |
| Размер файла | Меньше | Больше |
| Скорость восстановления | Быстрее | Медленнее |
| Overhead | fork() периодически | I/O постоянно |

**Рекомендация:** комбинировать RDB + AOF. RDB для быстрого восстановления, AOF для минимальной потери данных.

```redis
# redis.conf
save 900 1
save 300 10
appendonly yes
appendfsync everysec
```

---

### Q39. Redis Sentinel vs Redis Cluster: архитектура и отличия.

**Эталонный ответ:**

**Redis Sentinel (High Availability):**
- 1 master + N replicas + M sentinels (минимум 3 для quorum).
- Sentinel мониторит master, при падении голосует за failover.
- Клиент подключается к Sentinel для получения адреса master.
- **Данные НЕ шардируются** — всё в одном master.
- Подходит для: HA без партиционирования, простота.

**Redis Cluster (Sharding + HA):**
- Данные шардируются по **16384 hash slot'ам**.
- `slot = CRC16(key) % 16384`
- Минимум 3 master + 3 replica (6 нод).
- Каждый master отвечает за диапазон слотов.
- Клиент получает `MOVED` redirect при обращении к неправильному шарду.
- Multi-key операции работают только если ключи в одном слоте (hash tags: `{user:123}:cart`).

```
Node1: slots 0-5460    (replica: Node4)
Node2: slots 5461-10922 (replica: Node5)
Node3: slots 10923-16383 (replica: Node6)
```

**Trade-offs Cluster:**
- MULTI/EXEC, Lua scripts — только на одном шарде.
- Pub/Sub — только на одном шарде.
- Сложность операций (resharding, backup).

---

### Q40. Distributed Lock в Redis: Redlock и его критика.

**Эталонный ответ:**

**Простой distributed lock:**
```
SET lock:resource <random_uuid> NX EX 30
-- NX: только если не существует
-- EX 30: TTL 30 секунд

-- Освобождение (atomic Lua):
if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
else
    return 0
end
```

**Redlock (алгоритм Antirez для N Redis нод):**
1. Получить текущее время.
2. Попытаться установить lock на N/2+1 нодах (quorum).
3. Если кворум достигнут И общее время < TTL/2 — lock получен.
4. При неудаче — освободить lock на всех нодах.

**Критика Мартина Клеппмана:**
- Clock drift между нодами нарушает временны́е гарантии.
- Stop-the-world GC пауза может привести к работе двух клиентов с lock одновременно.
- Нет fencing token для защиты от работы после истечения TTL.

**Рекомендация:** для критической защиты ресурсов использовать **fencing token** (монотонно возрастающий номер от lock-сервиса), которым верифицируется каждый доступ к ресурсу. Или использовать ZooKeeper / etcd с настоящей Paxos/Raft-семантикой.

---

### Q41. Redis Eviction Policies и как выбирать.

**Эталонный ответ:**

При достижении `maxmemory` Redis применяет политику вытеснения:

| Policy | Поведение |
|---|---|
| `noeviction` | Ошибка на запись (default) |
| `allkeys-lru` | LRU среди всех ключей |
| `volatile-lru` | LRU среди ключей с TTL |
| `allkeys-lfu` | LFU (Least Frequently Used) |
| `volatile-lfu` | LFU среди ключей с TTL |
| `allkeys-random` | Random среди всех |
| `volatile-random` | Random среди ключей с TTL |
| `volatile-ttl` | Вытесняет ключи с наименьшим TTL |

**Когда что:**
- Кэш (все ключи одинаково "вытесняемы"): `allkeys-lru` или `allkeys-lfu`.
- Смешанное использование (часть ключей постоянные): `volatile-lru`.
- LFU лучше LRU для не-uniform access patterns (популярные ключи не вытесняются после scan).

```redis
maxmemory 4gb
maxmemory-policy allkeys-lfu
```

---

### Q42. Паттерн Cache-aside, Write-through, Write-behind.

**Эталонный ответ:**

**Cache-aside (Lazy Loading):**
```
Read: app → cache miss → DB → put in cache → return
Write: app → DB → invalidate cache (или update)
```
Плюсы: простота, кэшируются только читаемые данные.
Минусы: cache miss penalty (3 операции), stale data при конкурентных записях.

**Write-through:**
```
Write: app → cache → DB (синхронно)
Read: app → cache hit → return
```
Плюсы: кэш всегда актуален.
Минусы: write latency выше, кэшируются данные которые могут не читаться.

**Write-behind (Write-back):**
```
Write: app → cache (immediately) → DB (async, delayed)
```
Плюсы: минимальная write latency.
Минусы: риск потери данных при падении кэша до flush в БД.

**Read-through:** кэш сам обращается к БД при промахе (реализуется библиотеками: Spring Cache + Redis).

**Cache Stampede (thundering herd):** при истечении TTL популярного ключа, все запросы летят в БД. Решения:
- **Probabilistic early expiration** (перевычислять до истечения TTL).
- **Mutex/lock** при промахе (первый берёт лок, остальные ждут).
- **Stale-while-revalidate**: возвращать устаревшие данные пока идёт обновление.

---

## 7. NoSQL обзорно

### Q43. Когда выбирать NoSQL вместо PostgreSQL?

**Эталонный ответ:**

**Выбирай NoSQL когда:**
1. **Schema flexibility**: данные сильно разнятся по структуре (MongoDB JSONB).
2. **Horizontal write scaling**: нужны записи на многих нодах (Cassandra).
3. **Very high throughput + simple access patterns**: key-value lookups (DynamoDB, Redis).
4. **Graph queries**: социальные сети, рекомендации (Neo4j).
5. **Time-series**: метрики, события (InfluxDB, TimescaleDB — но последний на PG).

**Не выбирай NoSQL когда:**
- Нужны ACID-транзакции.
- Сложные JOIN-запросы.
- Команда незнакома с NoSQL операционным overhead.
- PostgreSQL справляется с нагрузкой.

**Типы NoSQL:**
| Тип | Примеры | Модель |
|---|---|---|
| Document | MongoDB, CouchDB | JSON документы |
| Key-Value | Redis, DynamoDB | Ключ → значение |
| Wide-Column | Cassandra, HBase | Строка → динамические колонки |
| Graph | Neo4j, Amazon Neptune | Узлы и рёбра |
| Time-Series | InfluxDB, TimescaleDB | Временны́е метрики |

---

### Q44. Cassandra: модель данных, партиционирование, консистентность.

**Эталонный ответ:**

**Ключи Cassandra:**
- **Partition Key**: определяет физическое расположение данных (hash → нода).
- **Clustering Key**: порядок строк внутри партиции (sorted on disk).
- Primary Key = Partition Key + Clustering Key.

```cql
CREATE TABLE user_events (
    user_id UUID,
    event_time TIMESTAMP,
    event_type TEXT,
    payload TEXT,
    PRIMARY KEY (user_id, event_time)
) WITH CLUSTERING ORDER BY (event_time DESC);
```

**Проектирование под запросы** (query-first design):
Cassandra не поддерживает JOIN. Таблица проектируется под конкретный access pattern. Денормализация — норма.

**Консистентность (настраиваемая per-request):**
- `CONSISTENCY ONE` — быстро, может читать stale данные.
- `CONSISTENCY QUORUM` — N/2+1 нод (баланс).
- `CONSISTENCY ALL` — максимальная консистентность, низкая доступность.

**Правило:** `W + R > N` → strong consistency (например, W=2, R=2, N=3).

**Tunable Consistency** — главное преимущество. Каждый запрос может иметь свой уровень.

**Избегать:** большие партиции (>100MB), unbounded clustering keys, частые DELETE (tombstones).

---

### Q45. DynamoDB: модели доступа, GSI/LSI, стратегии масштабирования.

**Эталонный ответ:**

**DynamoDB** — managed key-value/document store от AWS.

**Ключи:**
- **Partition Key (Hash Key)**: определяет партицию.
- **Sort Key (Range Key)**: упорядочивает в партиции.

**Индексы:**
- **GSI (Global Secondary Index)**: другой partition key. Данные реплицируются. Eventual consistency.
- **LSI (Local Secondary Index)**: тот же partition key, другой sort key. Strong consistency. Создаётся только при создании таблицы.

**Access patterns design:**
```
Таблица: Orders
PK: customerId, SK: orderId#timestamp
GSI: statusIndex (PK: status, SK: createdAt)

Запросы:
- Все заказы клиента: PK=customerId
- Заказы клиента за период: PK=customerId, SK BETWEEN ...
- Все pending заказы: GSI PK=PENDING
```

**Single-table design** — все сущности в одной таблице. PK/SK кодируют тип и ID. Эффективно, но сложно для разработчиков.

**Capacity modes:**
- **On-demand**: автомасштабирование, платишь за запрос.
- **Provisioned** + **Auto Scaling**: планируемая нагрузка.

**Ограничения:** item size ≤ 400KB, нет сложных запросов, нет агрегаций (нужен DynamoDB Streams + Lambda).

---

## 8. Observability

### Q46. Prometheus: архитектура, типы метрик, PromQL.

**Эталонный ответ:**

**Архитектура Prometheus:**
- **Pull модель**: Prometheus сам скрейпит `/metrics` endpoint у targets.
- **Pushgateway**: для batch-jobs, которые не живут постоянно.
- **AlertManager**: маршрутизация алертов (email, Slack, PagerDuty).
- **Service Discovery**: Kubernetes SD, Consul, EC2, static config.

**Типы метрик:**
| Тип | Описание | Пример |
|---|---|---|
| **Counter** | Монотонно возрастает, reset при restart | `http_requests_total` |
| **Gauge** | Произвольное значение (вверх/вниз) | `memory_usage_bytes`, `active_connections` |
| **Histogram** | Распределение значений (buckets + sum + count) | `request_duration_seconds` |
| **Summary** | Квантили на стороне приложения | (реже, квантили не агрегируемы) |

**PromQL основы:**
```promql
# Rate запросов за 5 минут
rate(http_requests_total{status="200"}[5m])

# Latency 99й перцентиль (histogram)
histogram_quantile(0.99, 
  rate(http_request_duration_seconds_bucket[5m]))

# Ошибки (%)
rate(http_requests_total{status=~"5.."}[5m]) /
rate(http_requests_total[5m]) * 100

# CPU usage по pod
sum by (pod) (rate(container_cpu_usage_seconds_total[5m]))

# Memory RSS
container_memory_rss{namespace="production"}
```

**Cardinality проблема:** не используй высококардинальные labels (user_id, request_id) — экспоненциально растёт число time series → OOM у Prometheus.

---

### Q47. Golden Signals и SLO/SLI/SLA.

**Эталонный ответ:**

**Four Golden Signals (Google SRE):**
1. **Latency** — время обработки запроса (разделять успешные и ошибочные).
2. **Traffic** — нагрузка (RPS, queries/sec, bytes/sec).
3. **Errors** — частота ошибок (5xx, timeouts, exceptions).
4. **Saturation** — насыщенность ресурсов (CPU%, memory%, queue depth).

**USE Method (Brendan Gregg) для инфраструктуры:**
- **Utilization**: % времени ресурс занят.
- **Saturation**: очередь ожидающих.
- **Errors**: количество ошибок.

**RED Method для сервисов:**
- **Rate**: запросы в секунду.
- **Errors**: ошибки в секунду.
- **Duration**: latency.

**SLI → SLO → SLA:**
- **SLI (Service Level Indicator)**: конкретная метрика (p99 latency < 200ms, availability > 99.9%).
- **SLO (Service Level Objective)**: цель для SLI (внутренний договор команды).
- **SLA (Service Level Agreement)**: юридический договор с клиентом (обычно SLO - буфер).

**Error Budget:** 99.9% availability → 8.7 часов downtime/год = error budget. При исчерпании — freeze features, фокус на reliability.

---

### Q48. Distributed Tracing: OpenTelemetry, Jaeger, корреляция.

**Эталонный ответ:**

**Distributed Tracing** решает проблему: запрос проходит через 10 сервисов — где тормозит?

**Концепции:**
- **Trace**: сквозная транзакция (один correlation ID).
- **Span**: единица работы внутри trace (один сервис, один вызов).
- **Parent-Child**: иерархия spans.
- **Baggage**: контекст, передаваемый между сервисами.

**OpenTelemetry (OTel)** — vendor-neutral стандарт для трейсинга, метрик, логов:
```java
// Java (OpenTelemetry SDK)
Tracer tracer = openTelemetry.getTracer("order-service");
Span span = tracer.spanBuilder("processOrder")
    .setAttribute("order.id", orderId)
    .startSpan();
try (Scope scope = span.makeCurrent()) {
    // бизнес-логика
    inventoryClient.reserve(item);  // дочерний span создаётся автоматически (если instrumented)
} catch (Exception e) {
    span.recordException(e);
    span.setStatus(StatusCode.ERROR);
} finally {
    span.end();
}
```

**Propagation:** `traceparent` header (W3C Trace Context) передаёт trace ID между сервисами.

**Jaeger / Tempo / Zipkin** — backend для хранения и визуализации traces.

**Корреляция логов с трейсами:**
```java
// Добавить trace_id в MDC для логов
MDC.put("trace_id", span.getSpanContext().getTraceId());
MDC.put("span_id", span.getSpanContext().getSpanId());
logger.info("Processing order {}", orderId);
// В Grafana: link from Loki log → Tempo trace by trace_id
```

---

### Q49. Логирование: структурные логи, ELK vs Loki.

**Эталонный ответ:**

**Структурные логи** вместо plain text:
```json
{
  "timestamp": "2024-01-15T10:30:00Z",
  "level": "ERROR",
  "service": "order-service",
  "trace_id": "abc123",
  "user_id": "u-456",
  "message": "Payment failed",
  "error": "CardDeclinedException",
  "amount": 99.99,
  "duration_ms": 1234
}
```

**ELK Stack:**
- **Elasticsearch**: хранение + индексация + поиск. Full-text search, aggregations.
- **Logstash** / **Filebeat**: сбор и парсинг логов.
- **Kibana**: визуализация.

Плюсы: мощный поиск, агрегации. Минусы: высокое потребление ресурсов, сложность операционной поддержки, стоимость.

**Grafana Loki:**
- Хранит логи как объекты (не индексирует содержимое).
- Индексирует только **labels** (metadata).
- Намного дешевле Elasticsearch.
- **LogQL** — язык запросов.

```logql
# Ошибки order-service за последний час
{service="order-service"} |= "ERROR" | json | duration_ms > 1000

# Rate ошибок
rate({service="order-service"} |= "ERROR" [5m])
```

**Promtail / Vector / Fluentbit** — агенты для отправки логов в Loki.

**Архитектурный выбор:**
- Loki + Tempo + Prometheus + Grafana = **LGTM stack** (легче, дешевле).
- ELK — если нужен full-text поиск по содержимому логов.

---

## 9. CI/CD

### Q50. Стратегии деплоя: Rolling, Blue-Green, Canary.

**Эталонный ответ:**

**Rolling Update:**
- Постепенная замена инстансов (N% за раз).
- Zero-downtime при корректных health checks.
- Требует backward-compatible API и DB-схемы (оба версии работают одновременно).
- Простота откатa (`kubectl rollout undo`).

**Blue-Green:**
```
Load Balancer → [Blue: v1.0] (production)
                [Green: v1.1] (staging → smoke tests → switch)
```
- Мгновенное переключение и откат.
- Двойные ресурсы.
- Нужна синхронизация состояния БД между окружениями.

**Canary:**
- 5% трафика → new version → мониторинг метрик → 25% → 50% → 100%.
- Минимальный риск (impact на малый % пользователей).
- Нужна метрическая автоматизация для auto-rollback.
- Инструменты: Argo Rollouts, Flagger (Flux/Flagger).

**Feature Flags** — ортогональный подход: деплой кода без активации фичи. Управление через LaunchDarkly, Unleash, Flipt.

**DB миграции при zero-downtime:**
1. Expand: добавить новую колонку (nullable).
2. Migrate: заполнить данные.
3. Contract: удалить старую колонку (после полного деплоя).

---

### Q51. GitOps: ArgoCD, принципы, reconciliation loop.

**Эталонный ответ:**

**GitOps принципы:**
1. Git — единственный источник истины для желаемого состояния инфраструктуры.
2. Изменения применяются через Pull Request (аудит, ревью, rollback = git revert).
3. Автоматическая синхронизация желаемого состояния с фактическим.

**ArgoCD:**
- Kubernetes controller, наблюдающий за Git-репозиторием.
- Сравнивает желаемое (Git) с фактическим (кластер).
- Применяет изменения автоматически (или уведомляет о расхождении).

```yaml
# ArgoCD Application
apiVersion: argoproj.io/v1alpha1
kind: Application
spec:
  source:
    repoURL: https://github.com/myorg/k8s-configs
    targetRevision: main
    path: apps/production/order-service
  destination:
    server: https://kubernetes.default.svc
    namespace: production
  syncPolicy:
    automated:
      prune: true      # Удалять ресурсы, отсутствующие в Git
      selfHeal: true   # Откатывать ручные изменения в кластере
```

**Reconciliation loop:** ArgoCD периодически (каждые 3 мин или по webhook) сравнивает Git с кластером → при расхождении — sync или alert.

**Push vs Pull в CI/CD:**
- Традиционный CI/CD: pipeline **пушит** в кластер (`kubectl apply`).
- GitOps: ArgoCD **пуллит** из Git. Кластер инициирует синхронизацию.

---

### Q52. Пайплайн CI/CD: структура, тестовые стадии, артефакты.

**Эталонный ответ:**

**Типичный пайплайн (GitHub Actions):**
```yaml
jobs:
  test:
    steps:
      - checkout
      - setup-java / setup-go
      - unit-tests          # Быстро, много, дёшево
      - integration-tests   # Тестовые контейнеры (Testcontainers)
      - lint / checkstyle / gosec

  build:
    needs: test
    steps:
      - docker-build
      - docker-push (to registry)
      - sign image (cosign)

  deploy-staging:
    needs: build
    steps:
      - update image tag in k8s-configs repo (GitOps)
      - wait for ArgoCD sync
      - smoke tests / API tests

  deploy-production:
    needs: deploy-staging
    when: manual / scheduled
    steps:
      - canary deploy (10%)
      - monitor SLOs
      - promote to 100%
```

**Тестовые стадии по пирамиде:**
1. **Unit** (70%): быстрые, изолированные. JUnit5, testify.
2. **Integration** (20%): Testcontainers (PostgreSQL, Kafka, Redis).
3. **E2E** (10%): реальное окружение, медленно.
4. **Contract tests**: Pact (consumer-driven contracts).

**Артефакты:** Docker image (тегированный по Git SHA), Helm chart, SBOMs, test reports.

**Trunk-based development vs GitFlow:**
- Trunk-based: все коммиты в main, feature flags. Рекомендуется для CI/CD.
- GitFlow: долгоживущие ветки, сложнее для автоматизации.

---

## 10. Cloud (AWS/GCP, IaC)

### Q53. Основные managed-сервисы AWS для backend Java/Go.

**Эталонный ответ:**

**Compute:**
- **EKS** (Elastic Kubernetes Service): managed Kubernetes. Fargate mode — serverless nodes.
- **ECS** (Elastic Container Service): проще EKS, менее гибкий.
- **Lambda**: serverless functions. Go и Java (GraalVM для cold start).

**Managed Databases:**
- **RDS** / **Aurora**: managed PostgreSQL/MySQL. Aurora — 3-6x быстрее RDS, Aurora Serverless v2 — автомасштабирование.
- **DynamoDB**: managed NoSQL.
- **ElastiCache** (Redis/Memcached): managed Redis.
- **Amazon Keyspaces**: managed Cassandra-compatible.

**Messaging:**
- **MSK** (Amazon Managed Streaming for Kafka): managed Kafka.
- **SQS**: managed queue (at-least-once, FIFO mode, DLQ).
- **SNS**: pub/sub, fan-out pattern (SNS → SQS).
- **EventBridge**: event bus с routing rules.

**Storage:**
- **S3**: object storage. Чекпоинты, артефакты, data lake.
- **EFS**: managed NFS (RWX для Kubernetes).
- **EBS**: block storage (RWO для StatefulSet).

**Networking:**
- **ALB** (Application Load Balancer): L7, HTTP/2, WebSocket, Ingress controller.
- **API Gateway**: managed API gateway с auth, rate limiting.
- **VPC, Security Groups, NAT Gateway**.

---

### Q54. Terraform: основные концепции и best practices.

**Эталонный ответ:**

**Terraform** — IaC инструмент (HashiCorp). Декларативное описание инфраструктуры.

**Ключевые концепции:**
- **Provider**: плагин для конкретного облака (aws, google, kubernetes).
- **Resource**: управляемый объект (aws_instance, google_container_cluster).
- **Data Source**: чтение существующих ресурсов (не создание).
- **Module**: переиспользуемый набор ресурсов.
- **State**: файл `.tfstate` — маппинг конфигурации на реальные ресурсы. Хранить в S3 + DynamoDB (locking).
- **Workspace**: разные окружения (staging, production).

```hcl
# main.tf
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 20.0"

  cluster_name    = "my-cluster"
  cluster_version = "1.29"
  vpc_id          = module.vpc.vpc_id
  subnet_ids      = module.vpc.private_subnets

  eks_managed_node_groups = {
    default = {
      instance_types = ["m5.xlarge"]
      min_size       = 2
      max_size       = 10
      desired_size   = 3
    }
  }
}
```

**Best Practices:**
1. Remote state в S3 + DynamoDB lock.
2. Modules для переиспользования.
3. Разные state файлы для разных окружений.
4. `terraform plan` в CI, `terraform apply` через GitOps (Atlantis).
5. Sensitive variables через AWS SSM/Secrets Manager.
6. Тестирование: `terratest` (Go), `terraform validate`, `tflint`, `checkov`.

**Drift detection:** `terraform plan` покажет расхождение между state и реальным облаком.

---

### Q55. 12-Factor App и как применять в Java/Go микросервисах.

**Эталонный ответ:**

**12-Factor App** (Heroku, 2011) — методология для cloud-native приложений:

1. **Codebase**: один репозиторий, много деплоев (не монорепо для разных сервисов).
2. **Dependencies**: явная декларация зависимостей (pom.xml, go.mod). Нет system-level зависимостей.
3. **Config**: конфигурация в environment variables. Не в коде, не в файлах.
4. **Backing services**: БД, кэш, очереди — как "attached resources" (swap through config).
5. **Build, release, run**: строгое разделение этапов. Docker image = build, image + config = release.
6. **Processes**: stateless, share-nothing. Состояние — только в backing services.
7. **Port binding**: сервис сам экспортирует HTTP (embedded server, не WAR).
8. **Concurrency**: масштабирование через запуск нескольких процессов (horizontal).
9. **Disposability**: быстрый старт, graceful shutdown. SIGTERM → drain → exit.
10. **Dev/prod parity**: минимальные различия между окружениями. Docker Compose для local dev.
11. **Logs**: пишем в stdout/stderr как stream. Агрегация — внешними инструментами.
12. **Admin processes**: одноразовые задачи (миграции) — как отдельный process в том же окружении.

**Graceful shutdown (Java Spring Boot):**
```yaml
server.shutdown: graceful
spring.lifecycle.timeout-per-shutdown-phase: 30s
```

**Graceful shutdown (Go):**
```go
quit := make(chan os.Signal, 1)
signal.Notify(quit, syscall.SIGTERM, syscall.SIGINT)
<-quit
ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
defer cancel()
server.Shutdown(ctx)
```

---

### Q56. Архитектурные паттерны cloud-native: Circuit Breaker, Bulkhead, Retry.

**Эталонный ответ:**

**Circuit Breaker (Hystrix, Resilience4j):**
Состояния: CLOSED → OPEN (при превышении error threshold) → HALF-OPEN (пробный запрос) → CLOSED/OPEN.

```java
// Resilience4j
CircuitBreakerConfig config = CircuitBreakerConfig.custom()
    .failureRateThreshold(50)           // 50% ошибок → OPEN
    .waitDurationInOpenState(Duration.ofSeconds(30))
    .slidingWindowSize(10)
    .build();

CircuitBreaker cb = CircuitBreaker.of("inventory", config);
Supplier<String> decorated = CircuitBreaker.decorateSupplier(cb, inventoryService::getStock);
```

**Bulkhead (изоляция ресурсов):**
- **Thread pool isolation**: разные thread pool для разных downstream сервисов. Падение одного не захватывает все потоки.
- **Semaphore isolation**: ограничение concurrent calls.

**Retry с exponential backoff + jitter:**
```java
RetryConfig retryConfig = RetryConfig.custom()
    .maxAttempts(3)
    .waitDuration(Duration.ofMillis(500))
    .intervalFunction(IntervalFunction.ofExponentialRandomBackoff(500, 2.0))
    .retryOnException(e -> e instanceof TransientException)
    .build();
```

**Timeout:**
- Обязателен для любого network call.
- Connection timeout + Read timeout (разные!).
- Не доверяй дефолтам (HTTP client по умолчанию часто без timeout или очень долгий).

**Идемпотентность retry:** retry безопасен только для идемпотентных операций (GET, PUT). POST → нужен idempotency key.

---

### Q57. Архитектор-уровень: как проектировать observability с нуля для нового сервиса?

**Эталонный ответ:**

**Шаг 1: Определить SLOs до написания кода**
- Какой SLI измеряем? (latency p99, availability, throughput)
- Какой target? (99.9% availability, p99 < 500ms)
- Какой error budget?

**Шаг 2: Инструментация приложения (OpenTelemetry)**
```java
// Spring Boot: micrometer + otel
// Go: otelhttp, otelsql
// Метрики: гистограммы latency, counters запросов/ошибок
// Трейсы: автоматически через interceptors
// Логи: структурный JSON + trace_id в MDC
```

**Шаг 3: Экспорт**
- Метрики → Prometheus (scrape) или OTLP Collector → Victoria Metrics/Thanos.
- Трейсы → OTLP Collector → Tempo/Jaeger.
- Логи → Promtail/Vector → Loki.

**Шаг 4: Дашборды**
- RED dashboard для сервиса (rate, errors, duration).
- Dependency health (downstream сервисы).
- Infrastructure (CPU, memory, GC, connection pool).

**Шаг 5: Алертинг**
- Alert on SLO burn rate (не на симптомы — на бюджет).
- Multi-window, multi-burn-rate alerts (Google SRE книга).
```yaml
# Быстрое сгорание: 5% бюджета за 1 час (требует немедленного ответа)
- alert: HighErrorBurnRate
  expr: |
    (
      rate(http_requests_total{status=~"5.."}[1h]) /
      rate(http_requests_total[1h])
    ) > (14.4 * 0.001)  # 1 - 0.999 SLO × 14.4x multiplier
```

**Шаг 6: Runbooks** — для каждого алерта: что значит, как диагностировать, как исправить.

---

### Q58. Как организовать multi-tenant архитектуру на Kubernetes?

**Эталонный ответ:**

**Уровни изоляции:**

**1. Namespace-level (soft isolation):**
- Каждый tenant — отдельный namespace.
- RBAC: tenant видит только свой namespace.
- Network Policy: запрет cross-namespace трафика.
- Resource Quotas: ограничение ресурсов на namespace.
- Подходит: небольшое число доверенных tenant'ов.

```yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: tenant-a-quota
  namespace: tenant-a
spec:
  hard:
    requests.cpu: "4"
    requests.memory: 8Gi
    limits.cpu: "8"
    limits.memory: 16Gi
    pods: "50"
```

**2. Cluster-level (hard isolation):**
- Каждый tenant — отдельный кластер.
- Максимальная изоляция (shared control plane, separate node pools → EKS managed node groups).
- Дороже, сложнее управлять.
- Virtual Cluster (vcluster) — компромисс: K8s кластер внутри namespace.

**3. Application-level:**
- Один кластер, один namespace, multi-tenant на уровне приложения.
- tenant_id в каждом запросе.
- Row-level security в БД.

**HNC (Hierarchical Namespace Controller):** иерархические namespace'ы с наследованием политик.

**Capsule / Loft / Rancher Projects** — платформы для enterprise multi-tenancy.

---

### Q59. Event-driven архитектура: Event Sourcing и CQRS.

**Эталонный ответ:**

**Event Sourcing:** состояние системы хранится как последовательность событий (не как текущее состояние).

```
Вместо: UPDATE orders SET status='shipped' WHERE id=123
Хранить: Event{type: "OrderShipped", orderId: 123, timestamp: ...}

Текущее состояние = replay всех событий для данного aggregate
```

**Преимущества:**
- Полный аудит лог (compliance).
- Возможность replay и отладки.
- Event-driven integration — события публикуются в Kafka.
- Temporal queries — состояние в любой момент времени.

**Недостатки:**
- Сложность (snapshots для оптимизации, schema evolution событий).
- Eventual consistency при CQRS.

**CQRS (Command Query Responsibility Segregation):**
- **Command side**: записывает события (Event Store).
- **Query side**: отдельная read-модель, оптимизированная для запросов (часто денормализованная).
- Event handler обновляет read-модель при новых событиях.

```
Command: PlaceOrder → OrderPlacedEvent → EventStore
                                       → Kafka → Read Model (PostgreSQL denormalized)
                                               → Read Model (Elasticsearch for search)
```

**Инструменты:** Axon Framework (Java), EventStoreDB, Kafka (как event store с retention=forever, compaction).

---

### Q60. Как проводить capacity planning и performance testing для backend?

**Эталонный ответ:**

**Performance Testing стратегия:**

```
1. Define SLOs: p99 < 200ms при 1000 RPS
2. Load Test: постепенно увеличиваем нагрузку до SLO limit
3. Stress Test: находим точку отказа (breaking point)
4. Soak Test: длительная нагрузка (8-24h) → утечки памяти, connection leaks
5. Spike Test: резкий spike нагрузки → autoscaling поведение
```

**Инструменты:** k6, Gatling, JMeter, wrk, hey (Go).

```javascript
// k6 example
export default function () {
  const res = http.post('https://api/orders', JSON.stringify({item: 'book'}));
  check(res, {
    'status 201': (r) => r.status === 201,
    'latency < 200ms': (r) => r.timings.duration < 200,
  });
}
export const options = {
  stages: [
    { duration: '5m', target: 100 },   // ramp up
    { duration: '10m', target: 1000 }, // steady state
    { duration: '5m', target: 0 },     // ramp down
  ],
};
```

**Capacity Planning:**
- Measure: throughput (RPS) и resource usage (CPU, memory, DB connections) при текущей нагрузке.
- Project: экстраполируй на ожидаемый рост (3x, 10x).
- Plan: когда нужно добавить ресурсы до достижения предела.
- Little's Law: `L = λ × W` (очередь = throughput × latency).

**Bottleneck analysis:**
- CPU-bound: оптимизируй алгоритмы, добавляй CPU/pods.
- I/O-bound: кэширование, индексы, connection pool tuning.
- Network-bound: compression, batching, протокол (gRPC vs REST).

---

### Q61. gRPC vs REST vs GraphQL: когда что выбирать?

**Эталонный ответ:**

| Критерий | REST | gRPC | GraphQL |
|---|---|---|---|
| Протокол | HTTP/1.1, HTTP/2 | HTTP/2 (binary) | HTTP/1.1, HTTP/2 |
| Сериализация | JSON (text) | Protobuf (binary) | JSON |
| Производительность | Средняя | Высокая | Средняя |
| Schema | OpenAPI (optional) | .proto (обязательно) | GraphQL Schema |
| Streaming | Ограничено | Bi-directional streaming | Subscriptions |
| Browser support | Отличная | Ограничено (grpc-web) | Отличная |
| Code generation | Optional | Обязательно (.proto) | Optional |

**gRPC выбирают:**
- Внутренние microservice-to-microservice (low latency, small payload).
- Streaming (server-streaming, bi-directional).
- Строгая типизация + code generation.
- Polyglot (Go, Java, Python — все из одного .proto).

**REST выбирают:**
- Public API (browser, external consumers).
- Простота, знакомость.
- Stateless, cacheable.

**GraphQL выбирают:**
- BFF (Backend for Frontend) — клиент запрашивает только нужные поля.
- Сложные запросы с разными наборами полей.
- Rapid frontend iteration без изменения API.

**Protobuf пример:**
```protobuf
service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);
  rpc StreamOrders(StreamOrdersRequest) returns (stream Order);
}

message Order {
  string id = 1;
  string customer_id = 2;
  repeated OrderItem items = 3;
  google.protobuf.Timestamp created_at = 4;
}
```

---

### Q62. Архитектор-уровень: как выбрать базу данных для нового проекта?

**Эталонный ответ:**

**Framework принятия решения:**

**1. Определи access patterns:**
- Какие запросы будут чаще всего (80/20)?
- Нужны ли JOIN? Агрегации? Full-text search?
- Какое соотношение read/write?

**2. Определи требования к консистентности:**
- Нужен ли ACID (финансовые операции, инвентарь)?
- Приемлема ли eventual consistency (лайки, просмотры)?

**3. Масштабирование:**
- Ожидаемый объём данных (GB vs TB vs PB)?
- Нужна ли горизонтальная масштабируемость записи?
- Geo-distribution?

**4. Операционная сложность:**
- Кто будет поддерживать? Managed service vs self-hosted?
- Опыт команды?

**Decision tree:**
```
Нужен ACID + сложные запросы + JOIN?
  ├─ Да → PostgreSQL
  └─ Нет
       ├─ Простые key-value / кэш, низкая latency?
       │    └─ Redis / DynamoDB
       ├─ Высокая запись, временны́е данные, IoT?
       │    └─ Cassandra / TimescaleDB
       ├─ Документы с гибкой схемой?
       │    └─ MongoDB (но сначала подумай о PostgreSQL JSONB)
       ├─ Full-text search?
       │    └─ Elasticsearch / Typesense
       └─ Графовые запросы?
            └─ Neo4j / Amazon Neptune
```

**Правило:** начинай с PostgreSQL. Отходи от него только с конкретным обоснованием, не потому что "NoSQL масштабируется лучше".

---

### Q63. Kafka Schema Registry и эволюция схем.

**Эталонный ответ:**

**Проблема:** producer и consumer должны договориться о формате сообщений. Без схем — хрупкая интеграция.

**Schema Registry** (Confluent или Apicurio) — централизованное хранилище схем (Avro, Protobuf, JSON Schema).

**Работа:**
1. Producer регистрирует схему при первом использовании → получает schema ID.
2. В каждом Kafka-сообщении: magic byte + schema ID (4 bytes) + payload.
3. Consumer получает schema ID, загружает схему из Registry, десериализует.

**Avro пример:**
```json
{
  "type": "record",
  "name": "Order",
  "namespace": "com.example",
  "fields": [
    {"name": "id", "type": "string"},
    {"name": "amount", "type": "double"},
    {"name": "currency", "type": "string", "default": "USD"}
  ]
}
```

**Совместимость схем (Compatibility modes):**
| Режим | Правила |
|---|---|
| BACKWARD | Новая схема читает сообщения старой (добавить default) |
| FORWARD | Старая схема читает сообщения новой (нельзя удалять без default) |
| FULL | Оба направления |
| NONE | Без проверок |

**Рекомендация:** FULL_TRANSITIVE — все версии совместимы. Нельзя удалять поля без default. Нельзя менять типы.

---

## Дополнительные вопросы уровня Architect

### Q64. Как обеспечить zero-downtime деплой с изменением схемы БД?

**Эталонный ответ:**

**Проблема:** ALTER TABLE может заблокировать таблицу. Во время деплоя работают два версии кода.

**Принцип Expand-Contract (Blue-Green для схем):**

**Фаза 1 — Expand (добавляем, не удаляем):**
```sql
-- Добавить nullable колонку без NOT NULL constraint
ALTER TABLE orders ADD COLUMN new_status VARCHAR(50);
-- Деплой v2 кода: пишет и читает new_status
-- v1 кода: игнорирует new_status
```

**Фаза 2 — Migrate:**
```sql
-- Batch update (не блокирует, по 1000 строк)
UPDATE orders SET new_status = status WHERE new_status IS NULL
  AND id BETWEEN X AND X+1000;
```

**Фаза 3 — Contract (удаляем старое):**
```sql
-- После полного деплоя v2 и удаления v1
ALTER TABLE orders DROP COLUMN status;
ALTER TABLE orders ALTER COLUMN new_status SET NOT NULL;
```

**Инструменты для online DDL:**
- **pt-online-schema-change** (Percona, MySQL).
- **pg_repack** (PostgreSQL): перестройка таблицы без ACCESS EXCLUSIVE lock.
- **Liquibase / Flyway**: версионирование миграций.

```
PostgreSQL: ALTER TABLE ... ADD COLUMN (без default или с constant default) 
→ не требует перезаписи (начиная с PG 11).
Но: ALTER TABLE ... ADD COLUMN NOT NULL без default → блокирует!
```

---

### Q65. Distributed Systems: консенсус, CAP, PACELC теоремы.

**Эталонный ответ:**

**CAP теорема (Brewer):** распределённая система не может одновременно гарантировать:
- **C**onsistency — каждое чтение видит последнюю запись.
- **A**vailability — каждый запрос получает ответ (не ошибку).
- **P**artition tolerance — система работает при network partition.

При partition нужно выбрать C или A:
- **CP**: ZooKeeper, etcd, HBase, PostgreSQL (приоритет консистентности).
- **AP**: Cassandra, CouchDB, DynamoDB (приоритет доступности).

**PACELC теорема (расширение CAP):**
```
if Partition: AP or CP
else (normal): Latency vs Consistency
```
Даже без partition есть trade-off: ниже latency = выше вероятность stale reads.

**Consistency models (от слабого к сильному):**
1. **Eventual consistency**: в конечном счёте все реплики сойдутся.
2. **Monotonic read**: если прочёл v2, не увидишь v1.
3. **Read-your-writes**: видишь свои записи.
4. **Causal consistency**: причина видна до следствия.
5. **Linearizability (Strong)**: операции как будто выполняются мгновенно в реальном времени.

**Raft consensus** (etcd, Kafka KRaft, CockroachDB):
- Leader получает запрос, пишет в лог, реплицирует на большинство (quorum).
- При failover новый leader выбирается из нод с актуальным логом.
- Гарантирует: нет двух leader'ов одновременно, нет потери committed данных.

---


---

### Q66. Как устроен мониторинг Kafka Consumer Lag и алертинг на него?

**Эталонный ответ:**

**Consumer Lag** = разница между последним оффсетом в партиции и оффсетом consumer'а.

```bash
# Мониторинг через CLI
kafka-consumer-groups.sh --bootstrap-server localhost:9092 \
  --describe --group my-consumer-group

# Вывод:
# GROUP          TOPIC   PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG
# my-group       orders  0          1000            1050            50
# my-group       orders  1          2000            2000            0
```

**Метрики Kafka:**
- `kafka_consumergroup_lag` (через kafka-exporter или confluent JMX).
- `records-lag-max` в JMX консьюмера.

**Алерт на consumer lag:**
```yaml
# Prometheus alerting rule
- alert: KafkaConsumerLagHigh
  expr: kafka_consumergroup_lag{topic="orders"} > 10000
  for: 5m
  labels:
    severity: warning
  annotations:
    summary: "Consumer lag > 10000 for topic {{ $labels.topic }}"
```

**Причины лага:**
1. Медленная обработка (CPU-bound, IO-bound downstream).
2. Rebalancing (временно).
3. Недостаточно партиций (параллелизм ограничен).
4. Downstream система (БД) не справляется.

**Решение:**
- Профилировать обработку (трейсинг!).
- Увеличить кол-во консьюмеров (до числа партиций).
- Оптимизировать downstream (батчинг в БД, async).
- Временно: увеличить `max.poll.records` при быстрой обработке.

---

### Q67. Как обеспечить идемпотентность в распределённых системах?

**Эталонный ответ:**

**Idempotency Key паттерн:**
```
POST /orders
Idempotency-Key: <uuid-v4>
{...order data...}

Server:
1. Проверить ключ в Redis/DB
2. Если есть → вернуть сохранённый ответ (HTTP 200)
3. Если нет → обработать, сохранить ответ с ключом (TTL 24h)
```

**Реализация хранилища idempotency keys:**
```sql
CREATE TABLE idempotency_keys (
    key UUID PRIMARY KEY,
    response_status INT,
    response_body JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
-- Index для TTL cleanup
CREATE INDEX ON idempotency_keys(created_at);
```

**Upsert (INSERT ON CONFLICT) — идемпотентная запись:**
```sql
INSERT INTO orders (external_id, customer_id, amount)
VALUES ($1, $2, $3)
ON CONFLICT (external_id) DO UPDATE
SET amount = EXCLUDED.amount
RETURNING id;
```

**Idempotent HTTP methods:**
- GET, HEAD, OPTIONS, PUT, DELETE — идемпотентны по RFC.
- POST — НЕ идемпотентен (требует idempotency key).
- PATCH — зависит от реализации.

**Уровни идемпотентности:**
1. **Network**: retry с тем же идемпотентным ключом.
2. **Application**: проверка на дубликат в бизнес-логике.
3. **Database**: UNIQUE constraints, ON CONFLICT.

---

### Q68. Service Discovery в Kubernetes и вне его.

**Эталонный ответ:**

**В Kubernetes:**
- **DNS-based**: CoreDNS резолвит `service-name.namespace.svc.cluster.local` → ClusterIP.
- **Environment variables**: K8s инжектирует `SERVICE_HOST` и `SERVICE_PORT` (устаревший подход).
- Headless Service + StatefulSet: DNS возвращает IP каждого pod'а (pod-0.service.namespace.svc).

**Вне Kubernetes (microservices без K8s):**

**Client-side discovery** (Eureka, Consul):
- Каждый сервис регистрируется в registry при старте.
- Client получает список инстансов, сам делает load balancing.
- Pluses: гибкость алгоритмов LB (Round Robin, least-conn, weighted).
- Minuses: library в каждом клиенте, polyglot-сложность.

**Server-side discovery** (ALB, Nginx, Envoy):
- Client обращается к LB, LB знает про инстансы.
- Client прост, логика в LB.

**Consul** — полнофункциональный service mesh + KV store + health checks.

```go
// Регистрация в Consul (Go)
registration := &consul.AgentServiceRegistration{
    ID:   "order-service-1",
    Name: "order-service",
    Port: 8080,
    Check: &consul.AgentServiceCheck{
        HTTP:     "http://localhost:8080/health",
        Interval: "10s",
    },
}
client.Agent().ServiceRegister(registration)
```

---

### Q69. Тюнинг JVM для Java backend в Kubernetes.

**Эталонный ответ:**

**Ключевые JVM параметры в контейнере:**
```
# Современный подход (JVM 17+)
JAVA_OPTS="-XX:+UseContainerSupport        # Авто-detect cgroup limits
           -XX:MaxRAMPercentage=75.0        # 75% от container memory limit
           -XX:InitialRAMPercentage=50.0
           -XX:+UseG1GC                    # G1 для latency
           -XX:MaxGCPauseMillis=200
           -XX:+HeapDumpOnOutOfMemoryError
           -XX:HeapDumpPath=/tmp/heapdump.hprof
           -XX:+ExitOnOutOfMemoryError"    # Рестарт контейнера при OOM
```

**Важно: JVM до Java 8u191 не знала про cgroup limits!**
Видела RAM хоста, а не контейнера → `-Xmx` мог превысить container limit → OOMKill.

**GC выбор:**
- **G1GC**: балансирует latency и throughput. Default с Java 9.
- **ZGC**: sub-millisecond pauses, хорош для latency-sensitive (Java 15+).
- **Shenandoah**: аналог ZGC от RedHat.

**Наблюдение за GC:**
```bash
# JVM метрики через JMX экспортер (Prometheus)
- jvm_gc_pause_seconds (histogram)
- jvm_memory_used_bytes
- jvm_memory_pool_bytes_used{pool="G1 Old Gen"}

# Флаги для GC логов
-Xlog:gc*:file=/var/log/gc.log:time,uptime:filecount=5,filesize=10m
```

**Native Image (GraalVM):** компиляция Java → нативный бинарник. Быстрый старт (< 1s), меньше memory. Ограничения: reflection, dynamic class loading.

---

### Q70. Архитектор: как проектировать Rate Limiting на уровне API Gateway?

**Эталонный ответ:**

**Алгоритмы:**

**Token Bucket (Kafka producer, API Gateway):**
- Корзина с токенами, пополняется с rate N/sec.
- Запрос потребляет токен. Нет токена → reject.
- Позволяет burst (если накопились токены).

**Leaky Bucket:**
- Очередь фиксированного размера, обрабатывается с константной скоростью.
- Сглаживает burst (в отличие от Token Bucket).

**Fixed Window:**
- Счётчик на окно (1 минута). Просто, но проблема boundary burst (двойной burst на стыке окон).

**Sliding Window Log / Sliding Window Counter:**
- Более точный, без boundary проблемы.

**Реализация на Redis:**
```lua
-- Sliding Window Counter (Lua для атомарности)
local key = "rate_limit:" .. user_id
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])  -- 60000 ms
local limit = tonumber(ARGV[3])

redis.call("ZREMRANGEBYSCORE", key, 0, now - window)
local count = redis.call("ZCARD", key)

if count < limit then
    redis.call("ZADD", key, now, now .. math.random())
    redis.call("EXPIRE", key, window / 1000 + 1)
    return 1  -- allowed
else
    return 0  -- rejected
end
```

**Уровни rate limiting:**
1. **API Gateway** (global): защита от DDoS.
2. **Per-user/API key**: fair use.
3. **Per-endpoint**: защита дорогих операций.
4. **Application-level**: бизнес-лимиты.

**Distributed rate limiting:** использовать Redis (Sentinel/Cluster). При Redis недоступности — fail open (пропускать запросы) vs fail closed (блокировать). Обычно fail open с логированием.

---

### Q71. Как организовать secrets management в Kubernetes?

**Эталонный ответ:**

**Проблемы с Kubernetes Secrets:**
- По умолчанию secrets хранятся в etcd в base64 (НЕ зашифрованы!).
- Secret values видны всем кто имеет доступ к etcd.

**Решения:**

**1. Encryption at Rest (etcd):**
```yaml
# EncryptionConfiguration
apiVersion: apiserver.config.k8s.io/v1
kind: EncryptionConfiguration
resources:
- resources: [secrets]
  providers:
  - aescbc:
      keys:
      - name: key1
        secret: <base64-encoded-32-byte-key>
  - identity: {}
```

**2. External Secrets Operator (рекомендуется):**
```yaml
apiVersion: external-secrets.io/v1beta1
kind: ExternalSecret
metadata:
  name: db-credentials
spec:
  refreshInterval: 1h
  secretStoreRef:
    kind: ClusterSecretStore
    name: aws-secrets-manager
  target:
    name: db-credentials  # K8s Secret
  data:
  - secretKey: password
    remoteRef:
      key: production/db/password
```

**3. HashiCorp Vault + Agent Sidecar / Vault CSI Provider:**
- Vault хранит секреты.
- Vault Agent Injector добавляет sidecar, который монтирует секреты как файлы.
- Dynamic secrets: Vault генерирует временные БД-credentials на лету.

**4. AWS Secrets Manager CSI Driver (ASCP):**
- Монтирует секреты из AWS SM как volume.

**Best Practice:**
- Никогда не коммить секреты в Git.
- Sealed Secrets (Bitnami) — если нужен GitOps и secrets в Git (шифруются публичным ключом кластера).

---

### Q72. Observability для Go-сервисов: специфика.

**Эталонный ответ:**

**Go pprof — встроенное профилирование:**
```go
import _ "net/http/pprof"

// Эндпоинт /debug/pprof/
// CPU profile: go tool pprof http://localhost:6060/debug/pprof/profile?seconds=30
// Memory: go tool pprof http://localhost:6060/debug/pprof/heap
// Goroutines: http://localhost:6060/debug/pprof/goroutine
```

**GODEBUG и GC tuning:**
```bash
GODEBUG=gctrace=1 ./myapp
# Выводит: gc 1 @0.5s 5%: 0.05+2.3+0.03 ms clock, ...

GOGC=100        # Default: GC при 100% heap growth
GOMEMLIMIT=1GiB # Soft memory limit (Go 1.19+)
```

**Goroutine leak detection:**
- Метрика `go_goroutines` в Prometheus.
- `goleak` библиотека в тестах.

```go
// OpenTelemetry для Go
import "go.opentelemetry.io/otel"

tracer := otel.Tracer("order-service")
ctx, span := tracer.Start(ctx, "ProcessOrder",
    trace.WithAttributes(attribute.String("order.id", orderID)))
defer span.End()
```

**Структурное логирование (slog, Go 1.21+):**
```go
logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
    Level: slog.LevelInfo,
}))
logger.InfoContext(ctx, "order processed",
    slog.String("order_id", order.ID),
    slog.Int("amount", order.Amount),
    slog.String("trace_id", trace.SpanFromContext(ctx).SpanContext().TraceID().String()),
)
```

---

## Итоговая таблица тем и вопросов

| Раздел | Вопросы | Уровни |
|---|---|---|
| Apache Kafka | Q1–Q12 (12 вопросов) | Senior + Architect |
| Очереди (RabbitMQ) | Q13–Q16 (4 вопроса) | Senior + Architect |
| Kubernetes | Q17–Q25 (9 вопросов) | Senior + Architect |
| Docker | Q26–Q28 (3 вопроса) | Senior |
| PostgreSQL | Q29–Q36 (8 вопросов) | Senior + Architect |
| Redis | Q37–Q42 (6 вопросов) | Senior + Architect |
| NoSQL | Q43–Q45 (3 вопроса) | Senior + Architect |
| Observability | Q46–Q49 (4 вопроса) | Senior + Architect |
| CI/CD | Q50–Q52 (3 вопроса) | Senior + Architect |
| Cloud / IaC | Q53–Q55 (3 вопроса) | Senior + Architect |
| Architect (cross-cutting) | Q56–Q72 (17 вопросов) | Architect |
| **Итого** | **72 вопроса** | **Senior + Architect** |

