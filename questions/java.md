# Java Interview Bank: Senior & Architect Level

## Оглавление
1. [Core Java](#1-core-java)
2. [Generics](#2-generics)
3. [Коллекции](#3-коллекции)
4. [Concurrency и многопоточность](#4-concurrency-и-многопоточность)
5. [JVM Internals](#5-jvm-internals)
6. [Garbage Collection](#6-garbage-collection)
7. [Производительность и профилирование](#7-производительность-и-профилирование)
8. [Современная Java (8→21)](#8-современная-java-821)
9. [Spring / Spring Boot](#9-spring--spring-boot)
10. [Тестирование](#10-тестирование)
11. [Архитектурные вопросы](#11-архитектурные-вопросы)

---

## 1. Core Java

### Q1. Объясни контракт equals/hashCode. Почему нарушение этого контракта критично?

**Эталонный ответ:**

Контракт состоит из двух взаимосвязанных правил:
1. Если `a.equals(b) == true`, то `a.hashCode() == b.hashCode()` — обязательно.
2. Если `a.hashCode() == b.hashCode()`, то `a.equals(b)` — не обязательно (коллизия допустима).

Нарушение ломает работу всех хэш-структур — `HashMap`, `HashSet`, `LinkedHashMap`. Пример: если переопределить `equals` без `hashCode`, два "равных" объекта попадут в разные бакеты HashMap, и `map.get(key)` вернёт `null` даже когда ключ "есть".

```java
// ПЛОХО: equals переопределён, hashCode — нет
public class User {
    String name;
    @Override public boolean equals(Object o) {
        return o instanceof User u && u.name.equals(name);
    }
    // hashCode не переопределён — наследуется от Object (по адресу)
}

Map<User, String> map = new HashMap<>();
User u1 = new User("Alice");
map.put(u1, "data");
User u2 = new User("Alice"); // equals == true, но hashCode разный
map.get(u2); // null! Ищет не в том бакете
```

Правила реализации `equals`: рефлексивность, симметричность, транзитивность, консистентность, `null`-безопасность.

**hashCode** должен быть стабильным (не меняться, пока объект в коллекции), и желательно равномерно распределять объекты.

```java
// Правильно: через Objects.hash
@Override public int hashCode() {
    return Objects.hash(name, age);
}
```

**Follow-up вопросы:**
- Что произойдёт, если поле, используемое в hashCode, изменится, пока объект является ключом в HashMap?
- Как IntelliJ/Lombok генерирует equals/hashCode, и какие у этого подводные камни с наследованием?
- Почему в records Java 16+ equals/hashCode генерируется автоматически, и как это работает?

**Trade-offs:**
- Включение большого числа полей в hashCode снижает коллизии, но увеличивает стоимость вычисления.
- В JPA-сущностях часто рекомендуют делать equals/hashCode только по бизнес-ключу (не по `id`), иначе поведение меняется до и после persist.

---

### Q2. В чём разница между == и equals для String? Как работает String pool?

**Эталонный ответ:**

`==` сравнивает ссылки (адреса в памяти). `equals` для String сравнивает содержимое посимвольно.

**String pool (String Intern Pool)** — область в heap (до Java 7 — в PermGen, с Java 7+ — в heap). JVM хранит там уникальные строковые литералы. Все литералы из кода автоматически интернируются.

```java
String a = "hello";        // из пула
String b = "hello";        // тот же объект из пула
String c = new String("hello"); // новый объект в heap, НЕ из пула
String d = c.intern();     // получить из пула (или добавить)

System.out.println(a == b);  // true
System.out.println(a == c);  // false
System.out.println(a == d);  // true
System.out.println(a.equals(c)); // true
```

Конкатенация через `+` с константами на этапе компиляции оптимизируется:
```java
String x = "hel" + "lo"; // компилятор свернёт в "hello" — из пула
String y = "hel";
String z = y + "lo"; // новый объект (runtime), НЕ из пула
```

**Follow-up вопросы:**
- Почему `intern()` может быть полезен и когда им злоупотреблять не стоит?
- Как изменение расположения пула с PermGen на heap в Java 7 повлияло на практику?
- Как StringBuilder отличается от конкатенации строк по производительности?

**Trade-offs:**
- `intern()` экономит память при большом числе одинаковых строк (например, коды стран), но вызов `intern()` сам по себе дорог (синхронизация на глобальной таблице).

---

### Q3. Что такое immutability? Как правильно создать immutable класс в Java?

**Эталонный ответ:**

Immutable объект — тот, чьё состояние не может измениться после создания. Это даёт thread-safety "бесплатно" и упрощает reasoning о коде.

**Правила создания immutable класса:**
1. Класс — `final` (нельзя унаследоваться и "сломать").
2. Все поля — `private final`.
3. Нет сеттеров.
4. Конструктор делает defensive copy мутабельных аргументов.
5. Геттеры возвращают defensive copy мутабельных полей (или неизменяемые обёртки).

```java
public final class ImmutablePerson {
    private final String name;
    private final List<String> hobbies;

    public ImmutablePerson(String name, List<String> hobbies) {
        this.name = name;
        // defensive copy — иначе клиент может изменить исходный список
        this.hobbies = List.copyOf(hobbies); // Java 10+, unmodifiable
    }

    public String getName() { return name; }

    public List<String> getHobbies() {
        return hobbies; // List.copyOf уже неизменяем, OK
    }
}
```

**Частые ошибки:**
- Поле `final`, но сам объект мутабельный (напр., `final List<String> list`) — поле нельзя переприсвоить, но `list.add(...)` работает.
- Забыть defensive copy в конструкторе или геттере.

**Follow-up вопросы:**
- Почему String в Java immutable, и какие это даёт преимущества (кэширование hashCode, безопасность в SecurityManager)?
- Как records (Java 16) реализуют immutability и чем они отличаются от ручного immutable класса?
- В каких сценариях immutability создаёт проблемы с производительностью?

---

### Q4. Расскажи о принципах ООП на практике: полиморфизм, наследование vs композиция.

**Эталонный ответ:**

**Полиморфизм** в Java — два вида:
- **Compile-time (static)**: перегрузка методов (overloading) — выбор метода на этапе компиляции по типу аргументов.
- **Runtime (dynamic)**: переопределение методов (overriding) — выбор реализации по фактическому типу объекта через vtable (таблица виртуальных методов).

```java
// Dynamic dispatch
Shape s = new Circle(5.0);
s.area(); // вызывается Circle.area(), несмотря на тип ссылки Shape
```

**Наследование vs Композиция:**

Наследование ("is-a") создаёт жёсткую связь. Проблемы:
- Хрупкий базовый класс (fragile base class): изменение родителя ломает детей.
- Java не поддерживает множественное наследование классов.
- Нарушение LSP (Liskov Substitution Principle) распространено.

Композиция ("has-a") предпочтительнее в большинстве случаев (принцип из GoF: "Favour composition over inheritance").

```java
// Плохо: наследование ради переиспользования кода
class Stack<T> extends ArrayList<T> { // Stack IS-NOT-A ArrayList
    public void push(T item) { add(item); }
}

// Хорошо: композиция
class Stack<T> {
    private final List<T> storage = new ArrayList<>();
    public void push(T item) { storage.add(item); }
    public T pop() { return storage.remove(storage.size() - 1); }
}
```

**Follow-up вопросы:**
- Когда наследование всё-таки оправдано?
- Как интерфейсы с `default` методами (Java 8) изменили баланс?
- Объясни принцип LSP на конкретном примере нарушения.

---

### Q5. Как работает autoboxing и какие подводные камни он несёт?

**Эталонный ответ:**

Autoboxing — автоматическое преобразование между примитивами (`int`, `long`, ...) и их обёртками (`Integer`, `Long`, ...). Компилятор вставляет вызовы `Integer.valueOf()` и `intValue()`.

**Подводный камень 1: кэш Integer**
```java
Integer a = 127;
Integer b = 127;
System.out.println(a == b); // true — из кэша [-128, 127]

Integer c = 128;
Integer d = 128;
System.out.println(c == d); // false — новые объекты
// ВСЕГДА используй equals для обёрток
```

**Подводный камень 2: NullPointerException**
```java
Map<String, Integer> map = new HashMap<>();
int value = map.get("key"); // NPE! null unboxing -> int
```

**Подводный камень 3: производительность в циклах**
```java
Long sum = 0L;
for (long i = 0; i < 1_000_000; i++) {
    sum += i; // autoboxing на каждой итерации — 1M объектов Long!
}
// Используй примитивный long sum = 0L;
```

**Подводный камень 4: перегрузка методов**
```java
List<Integer> list = new ArrayList<>();
list.add(1);
list.remove(1);    // remove(int index) — удаляет по индексу!
list.remove(Integer.valueOf(1)); // remove(Object) — удаляет элемент 1
```

**Follow-up вопросы:**
- Почему IntStream предпочтительнее Stream<Integer> для числовых вычислений?
- Как Valhalla (Project Valhalla) планирует решить проблему overhead обёрток?

---

### Q6. Расскажи об Optional: когда использовать, когда не стоит?

**Эталонный ответ:**

`Optional<T>` — контейнер, явно выражающий отсутствие значения. Цель — избежать NPE и сделать null-семантику явной в API.

**Правильное использование:**
```java
// Возвращаемый тип методов, которые могут не найти результат
public Optional<User> findByEmail(String email) {
    return userRepo.findByEmail(email); // Optional из Spring Data
}

// Цепочки вместо null-проверок
String city = findUser(id)
    .map(User::getAddress)
    .map(Address::getCity)
    .orElse("Unknown");
```

**Когда НЕ использовать Optional:**
1. **Поля классов** — Optional не сериализуется (не implements Serializable), увеличивает память.
2. **Параметры методов** — `void process(Optional<User> user)` — антипаттерн, используй перегрузку или null.
3. **Коллекции** — `Optional<List<T>>` — лучше вернуть пустой список.
4. **Примитивы** — есть `OptionalInt`, `OptionalLong`, `OptionalDouble`.

```java
// Методы Optional
optional.isPresent()       // проверка
optional.get()             // NPE-замена: NoSuchElementException если пусто
optional.orElse(default)   // значение по умолчанию (всегда вычисляется!)
optional.orElseGet(supplier) // ленивое вычисление
optional.orElseThrow()     // бросить исключение (Java 10+)
optional.ifPresent(consumer)
optional.map(fn)
optional.flatMap(fn)       // когда fn возвращает Optional
optional.filter(predicate)
```

**Follow-up вопросы:**
- В чём разница между `orElse` и `orElseGet`? Когда второй обязателен?
- Как Optional соотносится с монадой Maybe из функционального программирования?

---

### Q7. Расскажи о checked vs unchecked exceptions. Когда создавать свои исключения?

**Эталонный ответ:**

- **Checked exceptions** — наследники `Exception` (кроме RuntimeException). Компилятор требует явной обработки (`try-catch` или `throws`). Пример: `IOException`, `SQLException`.
- **Unchecked exceptions** — наследники `RuntimeException` или `Error`. Компилятор не требует обработки. Пример: `NullPointerException`, `IllegalArgumentException`.

**Когда использовать checked:**
- Восстановимые ситуации, где вызывающий код должен отреагировать (файл не найден, сеть недоступна).
- Когда ошибка — часть контракта API.

**Когда использовать unchecked:**
- Программные ошибки (неправильные аргументы, нарушение предусловий).
- В современных фреймворках (Spring, Hibernate) — тренд на unchecked, т.к. checked exceptions плохо работают с lambdas.

```java
// Checked не работает в лямбдах без обёртки
list.forEach(file -> {
    // process(file); // если throws IOException — не компилируется
    try { process(file); } catch (IOException e) { throw new UncheckedIOException(e); }
});
```

**Создание своих исключений:**
```java
// Иерархия для домена
public class OrderException extends RuntimeException {
    private final String orderId;
    public OrderException(String orderId, String message) {
        super(message);
        this.orderId = orderId;
    }
    public OrderException(String orderId, String message, Throwable cause) {
        super(message, cause); // всегда сохраняй cause!
        this.orderId = orderId;
    }
}
```

**Follow-up вопросы:**
- Почему потеря cause (`throw new MyException(e.getMessage())`) — антипаттерн?
- Как `try-with-resources` работает с несколькими исключениями (suppressed exceptions)?
- В чём проблема `catch (Exception e)` в production коде?

---

### Q8. Как работает varargs? Какие у него подводные камни?

**Эталонный ответ:**

Varargs (`...`) — синтаксический сахар: компилятор создаёт массив и передаёт его в метод. `void log(String... messages)` эквивалентно `void log(String[] messages)`.

```java
public void log(String... messages) {
    // messages — это String[]
    for (String m : messages) System.out.println(m);
}

log("a", "b", "c");  // OK
log(new String[]{"a","b"}); // OK — прямая передача массива
log(); // OK — пустой массив
```

**Подводные камни:**

1. **Heap pollution с generics:**
```java
@SafeVarargs
public static <T> List<T> asList(T... elements) { ... }

// Без @SafeVarargs — warning: возможен heap pollution
void dangerous(List<String>... lists) {
    Object[] arr = lists; // List<String>[] -> Object[]
    arr[0] = List.of(42); // без предупреждения компилятора!
    String s = lists[0].get(0); // ClassCastException в runtime
}
```

2. **Перегрузка + varargs = неоднозначность:**
```java
void print(String s) { }
void print(String... s) { }
print("hello"); // вызовет первый — конкретный метод приоритетнее
```

3. **Производительность:** создание массива на каждый вызов. `EnumSet.of()` решает это перегрузкой для 1-5 аргументов.

**Follow-up вопросы:**
- Почему `Arrays.asList(int[] arr)` не делает что ожидается (возвращает `List<int[]>`, а не `List<Integer>`)?

---

### Q9 (Architect). Принципы SOLID на конкретных Java-примерах: где нарушаются чаще всего?

**Эталонный ответ:**

**S — Single Responsibility:** класс должен иметь одну причину для изменения.
Нарушение: `UserService` сохраняет в БД, отправляет email, генерирует PDF — три причины для изменения.

**O — Open/Closed:** открыт для расширения, закрыт для модификации.
```java
// Нарушение: switch по типу — каждый новый тип требует изменения
double area(Shape s) {
    if (s instanceof Circle) return Math.PI * ...;
    if (s instanceof Rectangle) return ...;
    // добавить Triangle = изменить метод
}
// Правильно: полиморфизм — каждый Shape реализует area()
```

**L — Liskov Substitution:** подтип должен быть полностью заменяем базовым типом.
Классическое нарушение: `Square extends Rectangle`. Установка width квадрата меняет height, что нарушает контракт Rectangle.

**I — Interface Segregation:** не навязывай клиентам методы, которые им не нужны.
```java
// Плохо: "жирный" интерфейс
interface Animal { void eat(); void fly(); void swim(); }
// Хорошо: разделить на Flyable, Swimmable, Eatable
```

**D — Dependency Inversion:** зависеть от абстракций, а не от реализаций.
```java
// Плохо:
class OrderService {
    private MySQLOrderRepo repo = new MySQLOrderRepo(); // жёсткая зависимость
}
// Хорошо:
class OrderService {
    private final OrderRepository repo; // интерфейс
    public OrderService(OrderRepository repo) { this.repo = repo; } // DI
}
```

**Follow-up вопросы:**
- Как Spring реализует DIP через IoC контейнер?
- Можно ли нарушить SRP намеренно? В каких случаях это оправдано?

---

### Q10 (Architect). Когда использовать абстрактный класс vs интерфейс? Как изменила ситуацию Java 8?

**Эталонный ответ:**

До Java 8 разграничение было чётким: интерфейс — чистый контракт (только абстрактные методы), абстрактный класс — частичная реализация.

После Java 8 интерфейсы получили `default` и `static` методы. Но ключевые различия сохраняются:

| | Абстрактный класс | Интерфейс |
|---|---|---|
| Состояние | Поля (любые) | Только `public static final` |
| Конструкторы | Есть | Нет (Java 9+ private методы) |
| Множественное | Одиночное наследование | Множественная реализация |
| `default` методы | Конкретные методы | `default` с Java 8 |

**Когда абстрактный класс:**
- Нужно общее состояние (поля) для подклассов.
- Нужен шаблонный метод (Template Method pattern): алгоритм со шагами.
- Хочешь защитить конструктор (управлять созданием подклассов).

**Когда интерфейс:**
- Определяешь контракт для несвязанных классов.
- Нужна множественная реализация (класс может реализовать много интерфейсов).
- Marker interface (Serializable, Cloneable).

```java
// Шаблонный метод — абстрактный класс
abstract class DataProcessor {
    // Шаблонный метод — финальный, не переопределяется
    public final void process() {
        readData();
        processData(); // абстрактный шаг
        writeData();
    }
    protected abstract void processData();
    private void readData() { ... }
    private void writeData() { ... }
}
```

**Follow-up вопросы:**
- Что такое diamond problem и как Java его решает при наличии `default` методов в двух интерфейсах?
- Почему sealed классы (Java 17) иногда лучше абстрактного класса?

---

## 2. Generics

### Q11. Что такое type erasure и как это влияет на практику?

**Эталонный ответ:**

Type erasure — механизм, при котором компилятор удаляет информацию о generic-типах при компиляции для совместимости с pre-generics кодом (Java 1.4). В байткоде `List<String>` и `List<Integer>` — одно и то же `List`.

```java
// Исходный код
List<String> strings = new ArrayList<>();
List<Integer> ints = new ArrayList<>();
System.out.println(strings.getClass() == ints.getClass()); // true!

// После erasure компилятор вставляет касты:
// String s = (String) strings.get(0); — неявно
```

**Ограничения из-за erasure:**

```java
// 1. Нельзя: instanceof с generic параметром
if (obj instanceof List<String>) { } // ошибка компиляции

// 2. Нельзя: создать массив generic типа
T[] arr = new T[10]; // ошибка

// 3. Нельзя: new T()
T obj = new T(); // ошибка — тип неизвестен в runtime

// 4. Нельзя: перегрузить методы, отличающиеся только generic параметром
void process(List<String> list) { }
void process(List<Integer> list) { } // ошибка: одинаковый erasure

// 5. Нельзя: throw/catch generic exception
catch (T e) { } // ошибка
```

**Workarounds:**
```java
// Передать Class<T> для создания экземпляров
public <T> T create(Class<T> clazz) throws Exception {
    return clazz.getDeclaredConstructor().newInstance();
}

// Получить тип через рефлексию (TypeToken паттерн из Guava)
Type type = new TypeToken<List<String>>(){}.getType();
```

**Follow-up вопросы:**
- Как Jackson десериализует `List<MyDto>` если типы стёрты? (Ответ: ObjectMapper с TypeReference, который использует анонимный подкласс для захвата generic типа.)
- Что такое reifiable types?

---

### Q12. Объясни PECS (Producer Extends, Consumer Super).

**Эталонный ответ:**

PECS — мнемоника для выбора wildcard при работе с коллекциями:
- **Producer Extends** (`? extends T`): коллекция **производит** (отдаёт) элементы типа T — используй `extends`.
- **Consumer Super** (`? super T`): коллекция **потребляет** (принимает) элементы типа T — используй `super`.

```java
// Producer: читаем элементы — extends
public static <T> void copy(List<? extends T> src, List<? super T> dst) {
    for (T t : src) {
        dst.add(t);
    }
}

// Использование:
List<Integer> ints = List.of(1, 2, 3);
List<Number> numbers = new ArrayList<>();
copy(ints, numbers); // Integer extends Number — OK
```

**Почему это работает:**

`List<? extends Number>` — можно читать как `Number`, нельзя писать (компилятор не знает, Circle это или Integer).
`List<? super Integer>` — можно писать `Integer` (или подтип), читать только как `Object`.

```java
List<? extends Number> producer = List.of(1, 2.5, 3L);
Number n = producer.get(0); // OK
producer.add(1); // ОШИБКА компиляции — могли бы нарушить тип

List<? super Integer> consumer = new ArrayList<Number>();
consumer.add(42); // OK
Integer i = consumer.get(0); // ОШИБКА — тип неизвестен, только Object
Object o = consumer.get(0);  // OK
```

**Реальный пример из JDK:**
```java
// Collections.sort использует Comparator<? super T>
public static <T> void sort(List<T> list, Comparator<? super T> c)
// Компаратор для Number подойдёт для сортировки List<Integer>
```

**Follow-up вопросы:**
- Что такое unbounded wildcard `?`? Когда он используется?
- Почему `List<Object>` не является супертипом `List<String>` (invariance)?

---

### Q13. Bounded type parameters vs wildcards: в чём разница?

**Эталонный ответ:**

```java
// Bounded type parameter <T extends Number>
public <T extends Number> double sum(List<T> list) {
    return list.stream().mapToDouble(Number::doubleValue).sum();
}
// T — конкретный тип, можно использовать в нескольких местах
List<Integer> ints = List.of(1, 2, 3);
double s = sum(ints); // T = Integer, return type double

// Wildcard <? extends Number>
public double sumWild(List<? extends Number> list) {
    return list.stream().mapToDouble(Number::doubleValue).sum();
}
// Нельзя ссылаться на ? в других местах сигнатуры
```

**Когда что выбирать:**
- Если тип нужен только в одном месте — wildcard проще и выразительнее.
- Если тип нужен в нескольких местах (аргумент + return type, или два аргумента связаны) — type parameter.

```java
// Нужен type parameter — два места связаны
public <T> void swap(List<T> list, int i, int j) {
    T tmp = list.get(i);
    list.set(i, list.get(j));
    list.set(j, tmp);
}
```

**Multiple bounds:**
```java
public <T extends Comparable<T> & Serializable> T max(List<T> list) { ... }
// Класс всегда первый, интерфейсы — через &
```

**Follow-up вопросы:**
- Почему нельзя `<T super Number>`? (Нижние границы разрешены только для wildcard.)
- Как работает type inference в Java 8+? Когда компилятор не может вывести тип?

---

### Q14 (Architect). Как generic-код взаимодействует с рефлексией? Паттерн TypeToken.

**Эталонный ответ:**

Из-за type erasure `getClass()` и `.getClass().getGenericSuperclass()` возвращают разную информацию. Рефлексия может получить generic-информацию только из сигнатур классов и методов (хранятся в байткоде), но не из локальных переменных.

**Паттерн TypeToken (Guava / Jackson TypeReference):**
Анонимный подкласс "захватывает" generic-тип в байткоде:

```java
// Jackson TypeReference
JavaType type = mapper.getTypeFactory()
    .constructCollectionType(List.class, MyDto.class);
List<MyDto> list = mapper.readValue(json, type);

// Или через TypeReference (анонимный подкласс захватывает тип):
List<MyDto> list = mapper.readValue(json, new TypeReference<List<MyDto>>() {});

// Как это работает внутри:
class TypeReference<T> {
    protected TypeReference() {
        Type superClass = getClass().getGenericSuperclass();
        // superClass = TypeReference<List<MyDto>>
        type = ((ParameterizedType) superClass).getActualTypeArguments()[0];
        // type = List<MyDto>
    }
}
```

**Follow-up вопросы:**
- Как Spring использует рефлексию для DI с generic-типами? (ResolvableType)
- Что такое ParameterizedType, GenericArrayType, TypeVariable в java.lang.reflect?

---

## 3. Коллекции

### Q15. Расскажи о внутреннем устройстве HashMap. Что изменилось в Java 8?

**Эталонный ответ:**

**Структура HashMap:**
- Массив "бакетов" (buckets) — `Node<K,V>[] table`.
- Каждый бакет — linked list нод (при коллизиях).
- Ключ → `hashCode()` → индекс бакета через `(n-1) & hash`.
- Размер всегда степень двойки (для эффективного `&`).

**Операция put:**
```
1. hash = (key == null) ? 0 : (h = key.hashCode()) ^ (h >>> 16)
   (XOR старших и младших битов для лучшего распределения)
2. index = (table.length - 1) & hash
3. Если бакет пуст — вставить Node
4. Если нет — перебрать linked list, найти равный ключ или добавить в конец
5. Если load factor превышен (default 0.75) — resize (удвоение + rehash)
```

**Java 8: treeification (TREEIFY_THRESHOLD = 8)**
При коллизиях в одном бакете > 8 элементов linked list превращается в красно-чёрное дерево (TreeNode). Это меняет сложность в худшем случае:
- До Java 8: O(n) для get/put при плохом hashCode
- Java 8+: O(log n) для дерева

При уменьшении < 6 (UNTREEIFY_THRESHOLD) — обратно в список.

**Capacity и Load Factor:**
```java
HashMap<K,V> map = new HashMap<>(16, 0.75f); // default
// Resize при: size > capacity * loadFactor = 16 * 0.75 = 12 элементов
```

**Почему loadFactor 0.75?** Компромисс: низкий — меньше коллизий, больше памяти; высокий — больше коллизий, меньше памяти. 0.75 — оптимум по теореме Пуассона.

**Подводные камни:**
```java
// Если знаешь размер заранее — задай capacity чтобы избежать resize
int expectedSize = 1000;
Map<K,V> map = new HashMap<>(expectedSize * 4 / 3 + 1); // ceil(n / loadFactor)
// Или: Guava Maps.newHashMapWithExpectedSize(1000)
```

**Follow-up вопросы:**
- Что происходит при одновременной записи в HashMap из двух потоков? (infinite loop в Java 6, data corruption в Java 8+)
- Почему HashMap допускает один null-ключ, а Hashtable — нет?
- Как HashMap ведёт себя при изменении ключа после вставки?

**Trade-offs:**
- HashMap vs LinkedHashMap: LinkedHashMap поддерживает порядок вставки за счёт дополнительных prev/next ссылок.
- HashMap vs TreeMap: TreeMap — O(log n) для всех операций, но поддерживает навигацию (headMap, tailMap, floorKey).

---

### Q16. ConcurrentHashMap: как устроен и чем отличается от Hashtable?

**Эталонный ответ:**

**Hashtable** — просто HashMap с `synchronized` на каждом методе. Блокирует всю таблицу целиком — bottleneck при высокой нагрузке.

**ConcurrentHashMap Java 7:** Segment-based locking — таблица делится на 16 сегментов (по умолчанию), каждый сегмент — отдельный ReentrantLock. Параллельность = число сегментов.

**ConcurrentHashMap Java 8+:** Кардинальное переделывание:
- Нет сегментов — синхронизация на уровне отдельных бакетов.
- Для пустого бакета — CAS (Compare-And-Swap) без блокировки.
- Для непустого — `synchronized (firstNode)` — синхронизация только на головном узле бакета.
- Treeification как в HashMap.
- Запись `null` запрещена (в отличие от HashMap) — `null` означал бы "нет значения".

```java
ConcurrentHashMap<String, Integer> map = new ConcurrentHashMap<>();

// Атомарные операции:
map.putIfAbsent("key", 1);
map.computeIfAbsent("key", k -> expensiveCompute(k));
map.merge("key", 1, Integer::sum); // атомарный инкремент!
map.compute("key", (k, v) -> v == null ? 1 : v + 1);

// size() — приблизительный! (LongAdder-based счётчик)
// Используй mappingCount() для large maps
```

**Bulk operations (Java 8+):**
```java
// forEach, search, reduce с параллельностью
map.forEach(1, (k, v) -> System.out.println(k + "=" + v));
map.reduceValues(1, Integer::sum); // параллельная свёртка
```

**Follow-up вопросы:**
- Почему итерация по ConcurrentHashMap не бросает ConcurrentModificationException (fail-safe)?
- Как реализовать потокобезопасный счётчик в ConcurrentHashMap? (`merge` vs `computeIfAbsent` + AtomicLong)
- Что такое `LongAdder` и почему он лучше `AtomicLong` для счётчиков с высокой конкуренцией?

---

### Q17. ArrayList vs LinkedList: когда что выбирать? Реальные сложности операций.

**Эталонный ответ:**

**ArrayList:**
- Внутри: массив `Object[]` с автоувеличением (x1.5 при переполнении).
- get(i): O(1) — произвольный доступ по индексу.
- add(end): O(1) амортизированное.
- add(middle): O(n) — сдвиг элементов.
- remove(middle): O(n) — сдвиг элементов.
- Поиск: O(n).
- Память: только данные + небольшой overhead.

**LinkedList:**
- Внутри: doubly-linked list (prev, next, item на каждой ноде).
- get(i): O(n) — обход с начала или конца.
- add(начало/конец): O(1).
- add/remove по итератору в текущей позиции: O(1).
- Память: ~40-50 байт на элемент (две ссылки + объект Node + item).

**Практика:**
LinkedList почти всегда хуже на практике из-за:
1. Cache misses — узлы разбросаны по памяти (не contiguous), CPU prefetcher не помогает.
2. Overhead памяти в 3-4 раза больше.
3. get(i) — O(n), что делает многие паттерны неэффективными.

**Когда LinkedList оправдан:**
- Реализация Queue/Deque с частыми вставками/удалениями с обоих концов.
- Но: `ArrayDeque` обычно быстрее даже для этого.

```java
// Предпочти ArrayDeque для стека/очереди
Deque<String> stack = new ArrayDeque<>(); // быстрее Stack и LinkedList
Queue<String> queue = new ArrayDeque<>();
```

**Follow-up вопросы:**
- Как ArrayList растёт? Почему именно x1.5 (а не x2 как в некоторых реализациях)?
- Что такое `ensureCapacity` и когда его использовать?
- Почему итерация по ArrayList через индекс иногда быстрее for-each?

---

### Q18. Fail-fast vs fail-safe итераторы.

**Эталонный ответ:**

**Fail-fast** итераторы (ArrayList, HashMap, HashSet):
- Хранят `modCount` (счётчик структурных изменений).
- При каждом `next()` проверяют, что `modCount` не изменился.
- Если изменился (другой поток или тот же) — `ConcurrentModificationException`.
- Это best-effort гарантия, не для thread-safety!

```java
List<String> list = new ArrayList<>(List.of("a", "b", "c"));
for (String s : list) {
    if (s.equals("b")) list.remove(s); // ConcurrentModificationException!
}

// Правильно: Iterator.remove()
Iterator<String> it = list.iterator();
while (it.hasNext()) {
    if (it.next().equals("b")) it.remove(); // OK
}
// Или: list.removeIf(s -> s.equals("b")); // Java 8
```

**Fail-safe** итераторы (ConcurrentHashMap, CopyOnWriteArrayList):
- Итерируют по snapshot или слабо-согласованному состоянию.
- Не бросают CME.
- CopyOnWriteArrayList: итерация по копии на момент создания итератора.
- ConcurrentHashMap: weakly-consistent — увидит все изменения, сделанные до начала итерации, и может видеть (или не видеть) изменения после.

**Trade-offs:**
- CopyOnWriteArrayList: write O(n) (копирование), read O(1) — для read-heavy с редкими writes.
- ConcurrentHashMap итерация: не гарантирует "снимок", зато нет накладных расходов на копирование.

**Follow-up вопросы:**
- Как удалить элементы из Map во время итерации без CME?
- Что такое `spliterator` и как он связан с параллельными потоками?

---

### Q19 (Architect). Как выбрать правильную коллекцию для задачи? Принципы принятия решения.

**Эталонный ответ:**

**Дерево решений:**

1. **Нужен уникальность?** → Set
   - Порядок не важен → HashSet (O(1))
   - Нужна сортировка → TreeSet (O(log n))
   - Нужен порядок вставки → LinkedHashSet (O(1))

2. **Key-Value?** → Map
   - Без порядка → HashMap (O(1))
   - Сортировка по ключу → TreeMap (O(log n))
   - Порядок вставки → LinkedHashMap (O(1))
   - LRU cache → LinkedHashMap с `removeEldestEntry`

3. **Последовательность?** → List
   - Произвольный доступ → ArrayList
   - Частые insert/delete в начале → ArrayDeque

4. **Очередь/стек?** → ArrayDeque (не Stack, не LinkedList)
   - Priority Queue → PriorityQueue (O(log n) вставка/извлечение)

5. **Многопоточность?**
   - Map → ConcurrentHashMap
   - List read-heavy → CopyOnWriteArrayList
   - Queue → ConcurrentLinkedQueue, ArrayBlockingQueue, LinkedBlockingQueue

**Architect вопрос: как обрабатывать большой поток данных?**

Если данных больше памяти — не коллекция, а Stream / lazy iterator / Spliterator.
Если нужен in-memory индекс с range queries — TreeMap или специализированные структуры (Guava RangeMap, IntervalTree).

**Follow-up вопросы:**
- Как реализовать thread-safe LRU cache? (LinkedHashMap + synchronizedMap vs ConcurrentHashMap + ConcurrentLinkedDeque)
- Когда использовать EnumMap/EnumSet и почему они быстрее HashMap/HashSet?

---

### Q20. PriorityQueue: как устроена, сложности, применение.

**Эталонный ответ:**

`PriorityQueue<T>` — min-heap на основе массива. По умолчанию — натуральный порядок (min на вершине).

**Структура:**
- Бинарная куча в массиве: родитель `i`, дети `2i+1` и `2i+2`.
- `peek()` — O(1), смотрим `array[0]`.
- `poll()` — O(log n): извлекаем min, кладём последний элемент на вершину, "просеиваем вниз".
- `offer()/add()` — O(log n): добавляем в конец, "просеиваем вверх".
- `contains()`, `remove(object)` — O(n): нет индекса для произвольного элемента.

```java
// Min-heap (по умолчанию)
PriorityQueue<Integer> minHeap = new PriorityQueue<>();
// Max-heap
PriorityQueue<Integer> maxHeap = new PriorityQueue<>(Comparator.reverseOrder());

// Кастомный компаратор
PriorityQueue<Task> queue = new PriorityQueue<>(
    Comparator.comparing(Task::getPriority).reversed()
        .thenComparing(Task::getCreatedAt)
);
```

**Применение:**
- Dijkstra/A* — приоритетная очередь по расстоянию.
- Top K элементов: поддерживать heap размера K.
- Merge K sorted lists.
- Task scheduling.

**Подводный камень:** итерация по PriorityQueue не даёт отсортированный порядок! `iterator()` не гарантирует порядок, только `poll()` — по очереди.

**Follow-up вопросы:**
- Как найти K наибольших элементов из N? (min-heap размера K — O(N log K))
- DelayQueue и ScheduledExecutorService — как связаны?

---

## 4. Concurrency и многопоточность

### Q21. Что такое Java Memory Model (JMM)? Что такое happens-before?

**Эталонный ответ:**

JMM определяет, как потоки видят изменения памяти, сделанные другими потоками. Без JMM компилятор, JIT и CPU могут переупорядочивать операции для оптимизации, что делает поведение многопоточного кода непредсказуемым.

**Главная абстракция — happens-before (HB):**
Если операция A happens-before операции B, то B гарантированно видит все изменения, сделанные A.

**Правила happens-before:**
1. **Program order:** каждое действие в потоке HB следующему в том же потоке.
2. **Monitor lock:** `unlock` на мониторе HB `lock` того же монитора другим потоком.
3. **Volatile write/read:** запись в `volatile` поле HB любому последующему чтению этого поля.
4. **Thread start:** `Thread.start()` HB любому действию в запущенном потоке.
5. **Thread join:** любое действие в потоке HB возврату из `Thread.join()` на этом потоке.
6. **Transitivity:** если A HB B и B HB C, то A HB C.

```java
// Без volatile — гонка данных, поток может не увидеть изменение
class BrokenFlag {
    private boolean running = true; // нет HB!
    void stop() { running = false; }
    void run() { while (running) { /* может зависнуть */ } }
}

// С volatile — гарантия видимости
class CorrectFlag {
    private volatile boolean running = true;
    void stop() { running = false; }     // volatile write
    void run() { while (running) { } }  // volatile read — видит write
}
```

**Visibility vs Atomicity:**
- `volatile` гарантирует видимость и запрещает reordering, но НЕ атомарность составных операций.
- `volatile int counter; counter++` — не атомарно (read + increment + write — три операции).

**Follow-up вопросы:**
- Что такое "stale value" и "out-of-thin-air" в контексте JMM?
- Почему `double` и `long` без `volatile` могут читаться частично (word tearing) на 32-bit JVM?
- Как JIT может нарушить ожидаемое поведение без правильного использования JMM?

---

### Q22. volatile vs synchronized vs Lock: когда что использовать?

**Эталонный ответ:**

**volatile:**
- Гарантирует видимость изменений и запрещает reordering.
- Не обеспечивает атомарность составных операций.
- Без блокировки — нет contention.
- Применение: флаги, одиночные счётчики только для чтения, double-checked locking (правильная реализация).

```java
// Double-checked locking — правильно только с volatile
class Singleton {
    private static volatile Singleton instance;
    public static Singleton getInstance() {
        if (instance == null) {                     // first check (no lock)
            synchronized (Singleton.class) {
                if (instance == null) {             // second check (with lock)
                    instance = new Singleton();     // volatile нужен для
                }                                  // публикации частично
            }                                      // инициализированного объекта
        }
        return instance;
    }
}
```

**synchronized:**
- Взаимное исключение + видимость (happens-before на unlock/lock).
- Внутри: monitor (объектный заголовок), biased locking → thin lock → fat lock (OS mutex).
- Reentrant: поток, уже держащий замок, может войти снова.
- Минус: не позволяет попробовать lock с таймаутом, не прерываем (без tryLock).

**ReentrantLock:**
```java
Lock lock = new ReentrantLock();
lock.lock();
try {
    // критическая секция
} finally {
    lock.unlock(); // ВСЕГДА в finally!
}

// Дополнительные возможности:
lock.tryLock(100, TimeUnit.MILLISECONDS); // с таймаутом
lock.lockInterruptibly(); // можно прервать
new ReentrantLock(true); // fair lock — порядок FIFO (медленнее)
```

**ReadWriteLock:**
```java
ReadWriteLock rwLock = new ReentrantReadWriteLock();
// Много читателей одновременно, один писатель — взаимно исключают друг друга
rwLock.readLock().lock();   // несколько потоков могут держать read lock
rwLock.writeLock().lock();  // только один, и только при отсутствии readers
```

**StampedLock (Java 8+):**
Оптимистичное чтение — читаем без лока, проверяем validate, и только если изменилось — перечитываем с read lock.

```java
StampedLock sl = new StampedLock();
long stamp = sl.tryOptimisticRead();
int result = computeFromData(); // читаем данные
if (!sl.validate(stamp)) {     // кто-то писал?
    stamp = sl.readLock();
    try { result = computeFromData(); }
    finally { sl.unlockRead(stamp); }
}
```

**Follow-up вопросы:**
- В чём разница между synchronized method и synchronized(this)?
- Что такое lock striping и как это используется в ConcurrentHashMap?
- Когда fair lock предпочтительнее и почему он медленнее?

---

### Q23. CAS и AtomicXXX классы: как работают под капотом?

**Эталонный ответ:**

**CAS (Compare-And-Swap)** — атомарная аппаратная инструкция (`CMPXCHG` на x86). Операция: "если значение по адресу равно expected, записать newValue, вернуть true; иначе вернуть false" — атомарно без блокировки.

```java
// Псевдокод CAS (на уровне CPU — одна нераздельная инструкция)
boolean compareAndSet(long addr, long expected, long newValue) {
    if (*addr == expected) {
        *addr = newValue;
        return true;
    }
    return false;
}
```

**AtomicInteger, AtomicLong, AtomicReference:**
Используют `sun.misc.Unsafe` (Java 8) или `VarHandle` (Java 9+) для CAS.

```java
AtomicInteger counter = new AtomicInteger(0);

// Атомарный инкремент (CAS в цикле внутри):
counter.incrementAndGet(); // возвращает новое значение
counter.getAndIncrement(); // возвращает старое значение

// Атомарный update с функцией:
counter.updateAndGet(v -> v * 2);
counter.accumulateAndGet(5, Integer::sum);

// compareAndSet:
boolean success = counter.compareAndSet(10, 20);
// Если текущее == 10, устанавливает 20, возвращает true
```

**ABA-проблема:**
```
Поток A читает значение = "A"
Поток B меняет "A" → "B" → "A"
Поток A делает CAS("A", "new") — успешно, но состояние могло поменяться!
```
Решение: `AtomicStampedReference` — хранит значение + stamp (version counter).

**LongAdder vs AtomicLong:**
При высокой конкуренции `AtomicLong` деградирует из-за постоянных CAS-retry. `LongAdder` распределяет счётчики по ячейкам (cells), каждый поток инкрементирует свою ячейку, итог — сумма всех ячеек. Намного быстрее для чистых счётчиков, но `sum()` не атомарна.

**Follow-up вопросы:**
- Почему CAS-основанные алгоритмы называют lock-free, а не wait-free?
- В каких случаях synchronized лучше CAS? (Низкая конкуренция — JVM оптимизирует synchronized лучше.)

---

### Q24. ExecutorService: виды thread pools, когда что выбирать?

**Эталонный ответ:**

```java
// Фабричные методы Executors:
ExecutorService fixed   = Executors.newFixedThreadPool(10);     // фиксированный пул
ExecutorService cached  = Executors.newCachedThreadPool();       // растущий, idle threads живут 60s
ExecutorService single  = Executors.newSingleThreadExecutor();   // один поток, очередь
ScheduledExecutorService sched = Executors.newScheduledThreadPool(2); // по расписанию
```

**Но в production используй ThreadPoolExecutor напрямую:**
```java
ThreadPoolExecutor executor = new ThreadPoolExecutor(
    4,                          // corePoolSize
    10,                         // maximumPoolSize
    60L, TimeUnit.SECONDS,      // keepAliveTime для extra потоков
    new LinkedBlockingQueue<>(1000), // очередь задач
    new ThreadFactory() { ... },     // custom factory (имена потоков, daemon)
    new ThreadPoolExecutor.CallerRunsPolicy() // RejectedExecutionHandler
);
```

**RejectedExecutionHandler — что делать при переполнении:**
- `AbortPolicy` (default): бросить `RejectedExecutionException`.
- `CallerRunsPolicy`: задача выполняется в потоке вызывающего — natural backpressure.
- `DiscardPolicy`: тихо выбросить задачу.
- `DiscardOldestPolicy`: выбросить самую старую задачу в очереди.

**Проблема newCachedThreadPool:** неограниченное число потоков при нагрузке → OOM.
**Проблема newFixedThreadPool:** `LinkedBlockingQueue` без лимита → OOM по задачам.

**Правильный sizing:**
- CPU-bound: `threads = CPU_cores + 1` (один запасной на случай page fault).
- IO-bound: `threads = CPU_cores * (1 + W/C)` где W — время ожидания IO, C — время CPU.

```java
// Правильное завершение:
executor.shutdown(); // не принимает новые задачи
if (!executor.awaitTermination(60, TimeUnit.SECONDS)) {
    executor.shutdownNow(); // прерывает выполняющиеся
}
```

**Follow-up вопросы:**
- Как работает `Future.get()` и чем `CompletableFuture` лучше?
- Что произойдёт если задача бросает unchecked exception в ExecutorService?
- Как ThreadPoolExecutor обрабатывает Callable vs Runnable?

---

### Q25. CompletableFuture: как работает, основные паттерны.

**Эталонный ответ:**

`CompletableFuture<T>` — реализация `Future` с поддержкой неблокирующих callback-цепочек и явного завершения.

```java
// Базовые операции:
CompletableFuture<String> cf = CompletableFuture.supplyAsync(() -> "hello", executor);

// Трансформация:
cf.thenApply(s -> s.toUpperCase())        // синхронно в том же потоке
  .thenApplyAsync(s -> s + "!", executor) // асинхронно в executor

// Потребление:
cf.thenAccept(System.out::println)
  .thenRun(() -> System.out.println("done"))

// Комбинирование:
CompletableFuture<String> user = getUserAsync(id);
CompletableFuture<String> order = getOrderAsync(id);

// Ждать обоих:
user.thenCombine(order, (u, o) -> u + " -> " + o)

// Ждать первого:
CompletableFuture.anyOf(user, order)

// Ждать всех:
CompletableFuture.allOf(user, order).thenRun(() -> System.out.println("all done"))

// Обработка ошибок:
cf.exceptionally(ex -> "default value")
  .handle((result, ex) -> ex != null ? "error" : result) // оба случая
  .whenComplete((result, ex) -> log(result, ex))          // side-effect, не меняет результат
```

**Явное завершение:**
```java
CompletableFuture<String> promise = new CompletableFuture<>();
// В другом месте:
promise.complete("result");
promise.completeExceptionally(new RuntimeException("fail"));
```

**Подводные камни:**
1. По умолчанию `thenApply` выполняется в потоке, завершившем future (или вызывающем, если уже завершено). Для независимости — `thenApplyAsync`.
2. Исключения "глотаются" если не добавить `exceptionally` или `handle`.
3. `CompletableFuture` не поддерживает отмену вычислений (cancel() не прерывает поток).

**Follow-up вопросы:**
- Как реализовать timeout для CompletableFuture? (Java 9: `orTimeout`, `completeOnTimeout`)
- Как правильно передавать контекст (MDC, SecurityContext) через CompletableFuture?
- Как CompletableFuture соотносится с Project Reactor Mono?

---

### Q26. ForkJoinPool и work stealing: как работает?

**Эталонный ответ:**

`ForkJoinPool` — специализированный пул для divide-and-conquer задач. Отличие от обычного ThreadPool — **work stealing**:
- У каждого потока своя двусторонняя очередь (deque) задач.
- Поток берёт задачи из своего "головы" деки (LIFO — для локальности).
- Если поток простаивает — крадёт с "хвоста" деки другого потока (FIFO — для fairness).
- Это минимизирует contention при взаимодействии.

```java
// RecursiveTask — возвращает результат
class SumTask extends RecursiveTask<Long> {
    private final long[] arr;
    private final int from, to;
    private static final int THRESHOLD = 1000;

    @Override
    protected Long compute() {
        if (to - from <= THRESHOLD) {
            // Последовательное вычисление
            long sum = 0;
            for (int i = from; i < to; i++) sum += arr[i];
            return sum;
        }
        int mid = (from + to) / 2;
        SumTask left = new SumTask(arr, from, mid);
        SumTask right = new SumTask(arr, mid, to);
        left.fork();               // асинхронно запустить
        long rightResult = right.compute(); // вычислить правую часть в текущем потоке
        long leftResult = left.join();      // дождаться левой
        return leftResult + rightResult;
    }
}

ForkJoinPool pool = new ForkJoinPool();
long result = pool.invoke(new SumTask(arr, 0, arr.length));
```

**commonPool:**
`ForkJoinPool.commonPool()` — shared pool для parallel streams, `CompletableFuture.supplyAsync()` без executor, etc. По умолчанию parallelism = CPU_cores - 1.

**Проблема blocking tasks в ForkJoinPool:**
Если задача блокируется на IO — поток заблокирован, commonPool деградирует.
Решение: `ManagedBlocker` или отдельный executor для IO задач.

**Follow-up вопросы:**
- Почему `list.parallelStream()` иногда медленнее sequential? (Overhead разбиения + join > выигрыш от параллельности для малых объёмов)
- Как настроить параллелизм commonPool? (`-Djava.util.concurrent.ForkJoinPool.common.parallelism=N`)

---

### Q27. ThreadLocal: использование и подводные камни.

**Эталонный ответ:**

`ThreadLocal<T>` — переменная, у каждого потока своё независимое значение. Хранится в `Thread.threadLocals` (ThreadLocalMap — кастомная хэш-таблица с weak references на ключи).

```java
// Классический пример: SimpleDateFormat не thread-safe
private static final ThreadLocal<SimpleDateFormat> dateFormat =
    ThreadLocal.withInitial(() -> new SimpleDateFormat("yyyy-MM-dd"));

String formatted = dateFormat.get().format(new Date());
```

**Применения:**
- Передача контекста (транзакция, SecurityContext, MDC для логирования) без явных параметров.
- Кэширование дорогих объектов (не thread-safe) на уровне потока.

**Подводный камень — memory leak в thread pool:**
```java
// ПРОБЛЕМА: поток в пуле живёт долго
// ThreadLocal остаётся в Thread.threadLocals даже после завершения задачи
// Если значение содержит большой объект или ClassLoader — утечка!
threadLocal.set(new BigObject());
// В конце задачи ОБЯЗАТЕЛЬНО:
threadLocal.remove(); // иначе следующая задача в этом потоке увидит старое значение
```

**InheritableThreadLocal:**
Дочерний поток наследует значения от родительского на момент `new Thread()`. Не работает с thread pools (потоки создаются заранее).

**Для thread pools с наследованием контекста:**
- TransmittableThreadLocal (Alibaba TTL) — решает эту проблему через инструментацию.
- Java 21: `ScopedValue` — более безопасная альтернатива ThreadLocal.

**Follow-up вопросы:**
- Почему ThreadLocalMap использует weak references для ключей? Что происходит при GC? (стale entries)
- Как MDC в SLF4J использует ThreadLocal? Какие проблемы это создаёт с CompletableFuture?

---

### Q28. Проблемы многопоточности: deadlock, livelock, starvation, race condition.

**Эталонный ответ:**

**Deadlock:** два потока ждут ресурсы друг друга.
```java
// Классический deadlock
Thread t1: lock(A) → lock(B)
Thread t2: lock(B) → lock(A) // циклическое ожидание
```
Решение: всегда захватывать замки в одном порядке; использовать `tryLock` с таймаутом; lock ordering.

**Livelock:** потоки не блокированы, но бесконечно реагируют друг на друга без прогресса.
Пример: два процесса пытаются избежать конфликта, одновременно уступают друг другу и снова сталкиваются.

**Starvation:** поток постоянно вытесняется более приоритетными потоками и не получает CPU.
Решение: fair lock (`new ReentrantLock(true)`), использование `setPriority` с осторожностью.

**Race condition:** результат зависит от порядка выполнения потоков.
```java
// Классическая race condition: check-then-act
if (!map.containsKey(key)) {      // check
    map.put(key, compute(key));   // act (между ними другой поток мог вставить)
}
// Атомарное решение:
map.computeIfAbsent(key, k -> compute(k));
```

**Диагностика deadlock:**
- `jstack <pid>` — thread dump, покажет DEADLOCK секцию.
- JVisualVM, JConsole — обнаружение deadlock в GUI.
- `ThreadMXBean.findDeadlockedThreads()` — программно.

**Follow-up вопросы:**
- Как предотвратить deadlock в production? (Timeout, lock ordering, tryLock)
- Что такое "lock convoy"?
- Как выглядит типичный thread dump при deadlock?

---

### Q29. Virtual Threads (Project Loom, Java 21): как работают и когда применять?

**Эталонный ответ:**

**Проблема platform threads:**
Каждый `Thread` в Java = OS thread = ~1MB стека, переключение контекста дорого. Типичный сервер с 10 000 concurrent requests = 10 000 OS threads = проблема.

**Virtual Threads (Java 21 — stable):**
- Легковесные потоки, управляемые JVM, а не OS.
- Один OS thread (carrier thread) выполняет много virtual threads.
- При блокирующей операции (IO, `sleep`) virtual thread "отмонтируется" от carrier — carrier выполняет другие virtual threads.
- Стек — heap-allocated, начинается с нескольких сотен байт.

```java
// Создание virtual thread
Thread vt = Thread.ofVirtual().start(() -> {
    // блокирующий IO не блокирует carrier thread!
    String result = httpClient.get("https://api.example.com/data");
});

// Через ExecutorService:
try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
    // Один virtual thread на задачу — дёшево!
    for (int i = 0; i < 100_000; i++) {
        executor.submit(() -> processRequest());
    }
}
```

**Что меняется:**
- Thread-per-request модель снова работает при высоком concurrency.
- НЕ нужен reactive programming для масштабирования IO-bound кода.
- Код остаётся imperative (легче читать/отлаживать).

**Ограничения и подводные камни:**
1. **Pinning:** virtual thread "приколот" к carrier при `synchronized` блоке или native method — блокирует carrier. Решение: заменить `synchronized` на `ReentrantLock`.
2. **CPU-bound tasks:** не выигрывают от virtual threads (ограничение — CPU, не потоки).
3. **ThreadLocal** работает, но при миллионах virtual threads может стать bottleneck по памяти.
4. **ScopedValue** (Java 21 preview) — предпочтительная замена ThreadLocal для virtual threads.

```java
// Проверка pinning (-Djdk.tracePinnedThreads=full)
// Правильно: ReentrantLock вместо synchronized в критических path
ReentrantLock lock = new ReentrantLock();
lock.lock();
try { /* IO операция */ }
finally { lock.unlock(); }
```

**Follow-up вопросы:**
- Как virtual threads соотносятся с Kotlin Coroutines и Project Reactor?
- Стоит ли мигрировать существующий reactive стек на virtual threads?
- Как Spring Boot 3.2+ использует virtual threads?

**Trade-offs:**
- Virtual threads: проще код, хорошо для IO-bound, не помогает CPU-bound.
- Reactive (Reactor/WebFlux): сложнее, но даёт backpressure, операторы для потоков данных.

---

## 5. JVM Internals

### Q30. Опиши структуру памяти JVM: heap, stack, metaspace, code cache.

**Эталонный ответ:**

**Heap:**
- Хранит объекты и массивы.
- Делится на Young Generation и Old Generation (Tenured).
- Young: Eden + Survivor S0 + Survivor S1.
- Управляется GC.
- `-Xms` (начальный), `-Xmx` (максимальный).

**Stack (Thread Stack):**
- Каждый поток имеет свой stack.
- Хранит stack frames: локальные переменные, аргументы метода, return address, operand stack.
- Примитивы и ссылки (не объекты!) хранятся на стеке.
- `StackOverflowError` при переполнении (бесконечная рекурсия).
- `-Xss` — размер стека потока (default: 512KB-1MB).

**Metaspace (Java 8+, заменил PermGen):**
- Хранит метаданные классов (структура класса, методы, bytecode, constant pool).
- Выделяется из native memory (не heap) — нет OutOfMemoryError по умолчанию.
- `-XX:MaxMetaspaceSize` — ограничение (без него — весь нативный memory).
- PermGen был ограничен и был частой причиной `OutOfMemoryError: PermGen space`.

**Code Cache:**
- JIT-компилированный нативный код.
- `-XX:ReservedCodeCacheSize` — ограничение.
- При переполнении JIT отключается — резкая деградация производительности.

**Off-heap / Direct Memory:**
- `ByteBuffer.allocateDirect()`, NIO, Netty.
- Не управляется GC (нет GC pressure), но нужно явное управление.
- `-XX:MaxDirectMemorySize`.

```
JVM Memory Layout:
┌─────────────────────────────────────────┐
│              Native Memory              │
│  ┌──────────┐  ┌────────┐  ┌─────────┐ │
│  │Metaspace │  │  Code  │  │ Thread  │ │
│  │(class    │  │ Cache  │  │ Stacks  │ │
│  │metadata) │  │(JIT)   │  │         │ │
│  └──────────┘  └────────┘  └─────────┘ │
│  ┌───────────────────────────────────┐  │
│  │              HEAP                 │  │
│  │  ┌──────────────┐ ┌───────────┐  │  │
│  │  │Young Gen     │ │  Old Gen  │  │  │
│  │  │Eden|S0|S1    │ │(Tenured)  │  │  │
│  │  └──────────────┘ └───────────┘  │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

**Follow-up вопросы:**
- Что хранится в Object Header? (mark word, klass pointer, array length).
- Как узнать фактическое потребление памяти объектом? (Java Object Layout, jol-core)
- Чем отличается -Xss для virtual threads?

---

### Q31. Class Loading: механизм, иерархия загрузчиков, parent delegation.

**Эталонный ответ:**

**Три фазы загрузки класса:**
1. **Loading:** ClassLoader читает байткод, создаёт `Class<?>` объект.
2. **Linking:**
   - Verification: байткод корректен? (типы, стек).
   - Preparation: статические поля инициализируются значениями по умолчанию.
   - Resolution: символические ссылки → прямые ссылки.
3. **Initialization:** статические инициализаторы и `static` поля выполняются (один раз, thread-safe).

**Иерархия ClassLoader:**
```
Bootstrap ClassLoader (native, JDK core: java.lang.*, etc.)
        ↑
Platform ClassLoader (Java 9+, бывший Extension)
        ↑
Application ClassLoader (classpath/modulepath)
        ↑
Custom ClassLoader (OSGi, Tomcat, Spring DevTools)
```

**Parent Delegation Model:**
Каждый ClassLoader сначала делегирует загрузку родителю. Только если родитель не нашёл — загружает сам. Это обеспечивает:
- Безопасность: нельзя подменить `java.lang.String` своей версией.
- Уникальность: каждый класс загружается один раз (по видимости).

**Нарушение delegation (classloader isolation):**
Tomcat, OSGi нарушают parent delegation для изоляции webapp'ов — каждый webapp имеет свой ClassLoader с приоритетом над родительским.

**Динамическая загрузка:**
```java
Class<?> clazz = Class.forName("com.example.MyPlugin", true, customClassLoader);
Object instance = clazz.getDeclaredConstructor().newInstance();
```

**Follow-up вопросы:**
- Что такое ClassLoader leak? Как возникает в Tomcat при hot redeploy?
- Как работает Java 9 Module System (JPMS) и как он влияет на ClassLoaders?
- Почему `instanceof` может вернуть `false` для одного и того же class name из разных classloaders?

---

### Q32. JIT-компиляция: уровни, оптимизации, escape analysis.

**Эталонный ответ:**

**Уровни компиляции (Tiered Compilation, default в Java 8+):**
- **Level 0:** интерпретатор — выполняет байткод построчно, медленно.
- **Level 1-2:** C1 (client compiler) — быстрая компиляция с базовыми оптимизациями.
- **Level 3:** C1 с profiling — собирает информацию о типах, частоте ветвей.
- **Level 4:** C2 (server compiler) — агрессивная оптимизация на основе профиля.

"Hot" методы (по умолчанию >10 000 invocations) компилируются на уровень 4.

**Ключевые оптимизации C2:**

**Inlining** — вставка тела вызываемого метода на место вызова (eliminates call overhead, открывает путь для дальнейших оптимизаций).

**Escape Analysis:** если объект не "убегает" из метода (не сохраняется в heap, не передаётся в другой поток) — JIT может:
- **Stack allocation:** разместить объект на стеке (нет GC pressure).
- **Scalar replacement:** разложить объект на примитивные поля (нет объекта вообще).
- **Lock elision:** убрать `synchronized` если объект не разделяется между потоками.

```java
// Этот код после оптимизации может не создавать Point в heap вообще:
public int sumCoords(int x, int y) {
    Point p = new Point(x, y); // не уходит за пределы метода
    return p.x + p.y;          // scalar replacement: просто x + y
}
```

**Deoptimization (uncommon trap):**
JIT делает оптимистичные предположения (спекулятивная инлайнинг виртуальных методов). Если предположение нарушается (загрузился новый подкласс) — JIT deoptimizies и возвращается к интерпретатору.

**Follow-up вопросы:**
- Как JMH (Java Microbenchmark Harness) учитывает JIT при написании бенчмарков?
- Почему нельзя писать собственные бенчмарки без JMH? (Warmup, dead code elimination, OSR)
- Что такое On-Stack Replacement (OSR)?

---

### Q33 (Architect). Как диагностировать утечку памяти? Инструменты и методология.

**Эталонный ответ:**

**Симптомы:** медленно растущее потребление heap, частые Full GC, `OutOfMemoryError: Java heap space`.

**Методология диагностики:**

**1. Мониторинг GC:**
```bash
# Включить GC logging (Java 9+):
-Xlog:gc*:file=gc.log:time,level,tags:filecount=10,filesize=20m

# Анализ: GCEasy, GCViewer
```

**2. Heap dump:**
```bash
# Снять heap dump:
jmap -dump:format=b,file=heap.hprof <pid>
# Или при OOM:
-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp/

# Анализ: Eclipse MAT (Memory Analyzer Tool), VisualVM
```

В MAT: искать "Retained Heap" — кто держит больше всего памяти. "Leak Suspects Report" — автоматический анализ.

**3. Типичные причины утечек:**

- **Static коллекции:** `static Map<K,V> cache` без eviction — растут вечно.
- **Listener/Observer не отписан:** event bus держит ссылку на слушателя.
- **ThreadLocal без remove()** в thread pool.
- **Inner class:** анонимный inner class неявно держит ссылку на outer class.
- **ClassLoader leak:** в Tomcat при hot redeploy — старый ClassLoader не может быть GC'd.
- **Intern'd Strings:** `String.intern()` в loop без ограничений.
- **Finalizers:** объекты с `finalize()` не GC'd сразу, попадают в Finalizer queue.

```java
// Классика: listener не отписан
class EventBus {
    private List<Listener> listeners = new ArrayList<>();
    public void subscribe(Listener l) { listeners.add(l); }
    // Нет unsubscribe! Объекты накапливаются
}

// Решение: WeakReference
private List<WeakReference<Listener>> listeners = ...;
```

**4. Java Flight Recorder (JFR):**
```bash
-XX:StartFlightRecording=duration=60s,filename=recording.jfr
# Анализ: JDK Mission Control (JMC)
```

**Follow-up вопросы:**
- Как отличить memory leak от legitimate memory growth?
- Что такое Soft Reference и PhantomReference, и как они помогают с кэшами?
- Как работает Finalization queue и почему finalize() — антипаттерн?

---

## 6. Garbage Collection

### Q34. Как работает generational GC? Почему поколения?

**Эталонный ответ:**

**Гипотеза поколений (Generational Hypothesis):** большинство объектов умирают молодыми. Это наблюдение позволяет оптимизировать GC.

**Структура heap:**
```
Young Generation (Eden + S0 + S1) → Old Generation (Tenured)
```

**Minor GC (Young GC):**
1. Новые объекты аллоцируются в Eden.
2. При переполнении Eden — Minor GC: живые объекты из Eden + S0 копируются в S1, мёртвые — удаляются.
3. Survivor объекты инкрементируют счётчик выживания (age).
4. Объекты с age > `MaxTenuringThreshold` (default 15) — перемещаются в Old Gen (promotion).

**Major/Full GC (Old GC):**
- Old Gen переполнен — GC должен пройти по всему heap.
- Намного дольше Minor GC.
- Stop-the-world пауза (в классических коллекторах).

**Card Table и Remembered Set:**
Молодое поколение может содержать ссылки из Old Gen. GC нужно знать об этих cross-generation references. Card Table — битмап, где каждый бит обозначает "dirty" регион Old Gen (была запись). Minor GC проверяет dirty cards.

**TLAB (Thread-Local Allocation Buffer):**
Каждый поток получает свой буфер в Eden для быстрой аллокации без синхронизации. Аллокация объекта = bump pointer = O(1).

**Follow-up вопросы:**
- Что такое promotion failure и concurrent mode failure?
- Почему долгоживущие объекты — проблема для GC?
- Как large objects (> `-XX:G1HeapRegionSize/2`) обрабатываются в G1?

---

### Q35. Расскажи о разных алгоритмах GC: Serial, Parallel, CMS, G1, ZGC, Shenandoah.

**Эталонный ответ:**

**Serial GC** (`-XX:+UseSerialGC`):
- Однопоточный, stop-the-world.
- Только для single-CPU или маленьких heap (<100MB).
- Client-side Java.

**Parallel GC** (`-XX:+UseParallelGC`, default до Java 8):
- Multi-threaded Minor и Major GC.
- Throughput-oriented: максимизирует работу приложения в % от времени.
- Stop-the-world паузы, но короче чем Serial.
- `-XX:MaxGCPauseMillis`, `-XX:GCTimeRatio`.

**CMS (Concurrent Mark-Sweep)** (deprecated, удалён в Java 14):
- Большая часть Mark фазы — конкурентно с приложением.
- Проблемы: fragmentation (нет compaction), concurrent mode failure.

**G1 GC** (`-XX:+UseG1GC`, default с Java 9):
- Heap делится на регионы (~2048 регионов фиксированного размера).
- Mixed GC: собирает и Young, и часть Old регионов.
- Предсказуемые паузы: `-XX:MaxGCPauseMillis=200` (soft goal).
- Incremental compaction.
- Humongous regions для больших объектов.

```
G1 регионы:
[Eden][Eden][Surv][Old][Old][Humongous][Free][Eden]...
```

**ZGC** (`-XX:+UseZGC`, production-ready с Java 15):
- Паузы < 1ms (почти не зависят от размера heap).
- Конкурентное перемещение объектов (colored pointers + load barriers).
- Heap 8MB — 16TB.
- Минус: throughput немного ниже G1, больше native memory (ZPages).

**Shenandoah** (`-XX:+UseShenandoahGC`):
- Аналог ZGC, от Red Hat.
- Конкурентный compaction через Brooks pointers (forwarding pointer в каждом объекте).
- Pauses < 10ms.

**Сравнение:**
| GC | Паузы | Throughput | Latency | Heap |
|---|---|---|---|---|
| Serial | Высокие | Низкий | Высокая | Малый |
| Parallel | Средние | Высокий | Средняя | Любой |
| G1 | Предсказуемые ~200ms | Хороший | Хорошая | 6GB-50GB |
| ZGC | <1ms | Хуже G1 ~15% | Отличная | Любой |
| Shenandoah | <10ms | Схожий с G1 | Отличная | Любой |

**Follow-up вопросы:**
- Когда выбрать ZGC vs G1? (Latency vs Throughput требования)
- Что такое floating garbage в конкурентных коллекторах?
- Как работают write barriers и load barriers в ZGC?

---

### Q36. Как тюнить GC? Ключевые флаги и методология.

**Эталонный ответ:**

**Методология тюнинга:**
1. Измеряй, не гадай: включи GC logging, используй GCEasy или GCViewer.
2. Определи цель: throughput (меньше пауз итого) или latency (меньше пауз каждой).
3. Тюни heap size в первую очередь.
4. Затем поколения.
5. Последнее — алгоритм.

**Ключевые флаги:**
```bash
# Размер heap
-Xms4g -Xmx4g          # одинаковый — избежать resize, лучше для GC
-Xmn1g                  # Young Gen (обычно 1/3 - 1/4 heap)

# G1 настройки
-XX:+UseG1GC
-XX:MaxGCPauseMillis=200    # цель по паузам
-XX:G1HeapRegionSize=16m    # размер региона (1-32MB, степень 2)
-XX:InitiatingHeapOccupancyPercent=45 # когда начинать concurrent mark (default 45%)
-XX:G1ReservePercent=10     # резерв для to-space

# GC logging
-Xlog:gc*:file=gc.log:time,level,tags

# Heap dump при OOM
-XX:+HeapDumpOnOutOfMemoryError
-XX:HeapDumpPath=/tmp/heapdump.hprof

# String deduplication (G1)
-XX:+UseStringDeduplication  # дедупликация char[] у одинаковых строк

# ZGC
-XX:+UseZGC
-XX:SoftMaxHeapSize=8g       # "мягкий" лимит, ZGC старается укладываться
```

**Типичные проблемы и решения:**
- Frequent Full GC → увеличить heap или Young Gen.
- Long GC pauses → перейти на G1 или ZGC.
- High allocation rate → найти аллокацию (JFR allocation profiling) и оптимизировать.
- Metaspace OOM → `-XX:MaxMetaspaceSize=512m` или искать ClassLoader leak.

**Follow-up вопросы:**
- Как GC ergonomics (автоматический тюнинг) работает в G1?
- Что такое GC overhead limit exceeded?
- Как правильно интерпретировать GC log?

---

### Q37 (Architect). Как выбрать GC для production сервиса? Trade-offs.

**Эталонный ответ:**

**Вопросы для принятия решения:**

1. **Какой SLA по latency?**
   - p99 < 100ms → G1 с правильным тюнингом
   - p99 < 10ms → ZGC или Shenandoah
   - p99 < 1ms → ZGC (Java 17+)

2. **Какой приоритет: throughput или latency?**
   - Batch processing, offline → Parallel GC (максимальный throughput)
   - Online API, real-time → G1/ZGC

3. **Размер heap:**
   - < 4GB → G1
   - 4-50GB → G1 или ZGC
   - > 50GB → ZGC (G1 паузы растут с heap size)

4. **Версия Java:**
   - Java 8-10 → G1 или Parallel
   - Java 11+ → G1 (default), ZGC доступен
   - Java 15+ → ZGC production-ready
   - Java 21+ → ZGC Generational (лучший throughput)

**ZGC Generational (Java 21):**
ZGC получил поддержку поколений (`-XX:+UseZGC -XX:+ZGenerational`). Сочетает низкие паузы ZGC с throughput-выигрышем от generational hypothesis. Рекомендуется для новых проектов.

**Follow-up вопросы:**
- Как проводить нагрузочное тестирование с учётом GC поведения?
- Почему heap не нужно выделять больше физической памяти? (GC thrashing)

---

## 7. Производительность и профилирование

### Q38. Инструменты профилирования Java: JFR, async-profiler, JMH.

**Эталонный ответ:**

**Java Flight Recorder (JFR):**
Встроенный профилировщик JVM с минимальным overhead (<1-2%). Безопасен для production.

```bash
# Включить при старте:
-XX:StartFlightRecording=duration=120s,filename=recording.jfr,settings=profile

# Или динамически через jcmd:
jcmd <pid> JFR.start duration=60s filename=recording.jfr
jcmd <pid> JFR.stop

# Анализ: JDK Mission Control (JMC)
```

JFR собирает: CPU samples, аллокации, GC события, lock contentions, exceptions, network/IO.

**async-profiler:**
Низкоуровневый sampling profiler, использует `perf_events` + `AsyncGetCallTrace`. Не искажает результаты (JVM safepoint bias проблема в обычных JVMTI profilers).

```bash
# Профилирование 30 секунд, FlameGraph вывод:
./profiler.sh -d 30 -f flamegraph.html <pid>

# CPU профилирование:
./profiler.sh -e cpu -d 30 <pid>

# Аллокации:
./profiler.sh -e alloc -d 30 <pid>

# Lock contentions:
./profiler.sh -e lock -d 30 <pid>
```

**FlameGraph:** ширина столбца = % времени, вложенность = call stack. Ищи широкие "плато" — горячие пути.

**JMH (Java Microbenchmark Harness):**
Фреймворк для корректных микробенчмарков. Устраняет: JIT warmup, dead code elimination, OSR, constant folding.

```java
@BenchmarkMode(Mode.AverageTime)
@OutputTimeUnit(TimeUnit.NANOSECONDS)
@Warmup(iterations = 5, time = 1)
@Measurement(iterations = 10, time = 1)
@Fork(2)
@State(Scope.Benchmark)
public class StringBenchmark {

    @Param({"10", "100", "1000"})
    int size;

    @Benchmark
    public String concat() {
        String s = "";
        for (int i = 0; i < size; i++) s += "x"; // тест конкатенации
        return s; // Blackhole неявно — return предотвращает DCE
    }

    @Benchmark
    public String stringBuilder() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < size; i++) sb.append("x");
        return sb.toString();
    }
}
```

**Follow-up вопросы:**
- Что такое safepoint bias и почему async-profiler лучше JVMTI profilers?
- Как правильно интерпретировать FlameGraph для IO-bound приложений?
- Как использовать Blackhole в JMH?

---

### Q39. Типичные узкие места Java-приложений и как их находить.

**Эталонный ответ:**

**Категории проблем:**

**1. Высокая аллокация объектов:**
- Симптом: частые GC, высокий allocation rate в JFR.
- Диагностика: async-profiler `-e alloc`, JFR allocation profiling.
- Решения: object pooling, value types, primitive collections (Eclipse Collections, Koloboke), StringBuilder вместо +.

**2. Lock contention:**
- Симптом: высокий BLOCKED time в thread dumps, низкое CPU utilization при высокой нагрузке.
- Диагностика: `jstack`, async-profiler `-e lock`, JFR lock events.
- Решения: ConcurrentHashMap, LongAdder, lock striping, уменьшить критическую секцию.

**3. Избыточная сериализация/десериализация:**
- JSON parsing — часто top-1 CPU в REST сервисах.
- Диагностика: FlameGraph покажет Jackson/Gson в горячем пути.
- Решения: streaming API, кэширование, Protocol Buffers/Avro для внутренних API.

**4. N+1 запросы к БД:**
- Симптом: медленные страницы, много мелких SQL запросов.
- Диагностика: SQL logging, Datasource-proxy, p6spy.
- Решения: join fetch, batch loading (Hibernate batch_size), кэш второго уровня.

**5. Неэффективные алгоритмы/структуры данных:**
- `contains()` на ArrayList вместо HashSet — O(n) vs O(1).
- Создание нового `HashMap` в цикле.
- Диагностика: FlameGraph + code review.

**6. Blocking IO в event loop (Netty/WebFlux):**
- Симптом: деградация при нагрузке, blocking IO exceptions.
- Диагностика: thread dump — event loop threads в BLOCKING состоянии.
- Решения: перенести blocking в отдельный scheduler (`subscribeOn(Schedulers.boundedElastic())`).

**Follow-up вопросы:**
- Как найти "медленный" метод в production без остановки сервиса?
- Что такое coordinated omission в нагрузочном тестировании? (HDR Histogram)

---

## 8. Современная Java (8→21)

### Q40. Lambdas и functional interfaces: как работают под капотом?

**Эталонный ответ:**

Lambda — синтаксический сахар для functional interface (интерфейс с одним абстрактным методом). Но под капотом это НЕ анонимный класс.

**Механизм invokedynamic:**
Компилятор генерирует `invokedynamic` инструкцию. При первом вызове JVM запрашивает bootstrap method (`LambdaMetafactory.metafactory`), который генерирует реализацию интерфейса через ASM — **один раз**. Повторные вызовы используют закэшированную реализацию.

Преимущества перед анонимным классом:
- Не создаётся отдельный `.class` файл.
- JVM может оптимизировать под конкретный вызов.
- Меньше накладных расходов.

```java
// Эти три записи эквивалентны:
Runnable r1 = () -> System.out.println("hello");
Runnable r2 = new Runnable() {
    @Override public void run() { System.out.println("hello"); }
};

// Ключевые functional interfaces из java.util.function:
Function<T, R>      // T -> R         apply()
BiFunction<T,U,R>   // (T,U) -> R
Consumer<T>         // T -> void      accept()
Supplier<T>         // () -> T        get()
Predicate<T>        // T -> boolean   test()
UnaryOperator<T>    // T -> T
BinaryOperator<T>   // (T,T) -> T

// Composing:
Function<String, Integer> toLength = String::length;
Function<Integer, String> toStr = Object::toString;
Function<String, String> composed = toLength.andThen(toStr);

Predicate<String> notEmpty = Predicate.not(String::isEmpty); // Java 11
```

**Захват переменных (capture):**
Lambda может захватывать effectively final переменные. Если переменная изменяется — ошибка компиляции.

```java
String prefix = "Hello"; // effectively final
Function<String, String> greet = name -> prefix + " " + name; // OK
prefix = "Hi"; // ОШИБКА — нарушает effectively final
```

**Method references:**
```java
String::toUpperCase   // instance method ref (unbound)
"hello"::length       // instance method ref (bound)
Integer::parseInt     // static method ref
ArrayList::new        // constructor ref
```

**Follow-up вопросы:**
- Почему lambda с захватом переменной создаёт объект при каждом вызове, а без захвата — нет?
- Что такое SAM (Single Abstract Method) conversions?

---

### Q41. Stream API: как работает, параллельные стримы, pitfalls.

**Эталонный ответ:**

Stream — lazy pipeline операций над последовательностью элементов.

**Lazy evaluation:**
Intermediate операции (`filter`, `map`, `flatMap`, `sorted`, `distinct`) не выполняются до терминальной операции (`collect`, `forEach`, `reduce`, `count`). Это позволяет short-circuit оптимизации.

```java
// Ничего не выполнится — нет терминальной операции:
Stream.of(1, 2, 3).filter(n -> { System.out.println(n); return true; });

// Выполнится только до первого подходящего:
Optional<Integer> first = Stream.iterate(1, n -> n + 1)
    .filter(n -> n % 17 == 0)
    .findFirst(); // short-circuit — остановится на 17
```

**Ключевые операции:**
```java
list.stream()
    .filter(s -> s.startsWith("A"))           // Predicate
    .map(String::toUpperCase)                  // Function
    .flatMap(s -> Arrays.stream(s.split("")))  // Function<T, Stream<R>>
    .distinct()
    .sorted(Comparator.naturalOrder())
    .limit(10)
    .collect(Collectors.toList());

// Collectors:
Collectors.groupingBy(Person::getDept)         // Map<K, List<T>>
Collectors.counting()
Collectors.joining(", ", "[", "]")
Collectors.toMap(Person::getId, Person::getName)
Collectors.partitioningBy(p -> p.getAge() > 18) // Map<Boolean, List<T>>
Collectors.toUnmodifiableList()  // Java 10
```

**Параллельные стримы:**
```java
list.parallelStream() // использует ForkJoinPool.commonPool()
    .filter(...)
    .map(...)
    .collect(Collectors.toList()); // thread-safe collector нужен!
```

**Когда НЕ использовать parallelStream:**
- Малый размер данных (overhead > выигрыш).
- Операции с side effects (non-thread-safe).
- IO-bound операции (ForkJoinPool не для IO).
- Зависимые операции (sequential by nature).
- Ordered streams с limit() — parallel + ordered + limit = slow.

**Pitfalls:**
```java
// 1. Reuse stream — нельзя!
Stream<String> s = list.stream();
s.forEach(System.out::println);
s.forEach(System.out::println); // IllegalStateException!

// 2. Не используй Stream для простых for-each (overhead)

// 3. Бесконечный стрим без limit():
Stream.iterate(0, n -> n + 1).forEach(System.out::println); // никогда не завершится

// 4. collect(toList()) vs toList() (Java 16):
list.stream().toList(); // unmodifiable, без промежуточного ArrayList
```

**Follow-up вопросы:**
- Как работает Spliterator и как написать свой источник данных для Stream?
- В чём разница между `reduce` и `collect`?
- Когда использовать `IntStream` вместо `Stream<Integer>`?

---

### Q42. Records (Java 16), Sealed Classes (Java 17), Pattern Matching.

**Эталонный ответ:**

**Records:**
Компактный синтаксис для immutable data classes. Компилятор генерирует: конструктор, геттеры (без `get` префикса), `equals`, `hashCode`, `toString`.

```java
public record Point(double x, double y) {
    // Compact canonical constructor (валидация):
    Point {
        if (x < 0 || y < 0) throw new IllegalArgumentException("negative coordinates");
    }

    // Можно добавить методы:
    public double distanceTo(Point other) {
        return Math.sqrt(Math.pow(x - other.x, 2) + Math.pow(y - other.y, 2));
    }
}

Point p = new Point(1.0, 2.0);
p.x(); // геттер (не getX()!)
```

Ограничения records: нельзя наследовать (implicit final), нельзя добавить instance fields, нельзя объявить mutable fields.

**Sealed Classes (Java 17):**
Ограничивают, какие классы могут наследоваться. Позволяют exhaustive pattern matching.

```java
public sealed interface Shape permits Circle, Rectangle, Triangle {}

public record Circle(double radius) implements Shape {}
public record Rectangle(double width, double height) implements Shape {}
public record Triangle(double base, double height) implements Shape {}
```

**Pattern Matching for instanceof (Java 16):**
```java
// Старый способ:
if (obj instanceof String) {
    String s = (String) obj; // лишний cast
    System.out.println(s.length());
}

// Новый способ:
if (obj instanceof String s) { // pattern variable
    System.out.println(s.length());
}
```

**Switch Expressions + Pattern Matching (Java 21):**
```java
double area = switch (shape) {
    case Circle c    -> Math.PI * c.radius() * c.radius();
    case Rectangle r -> r.width() * r.height();
    case Triangle t  -> 0.5 * t.base() * t.height();
    // Exhaustive: sealed + все случаи покрыты — no default needed!
};

// Guarded patterns:
String result = switch (obj) {
    case Integer i when i > 0 -> "positive: " + i;
    case Integer i            -> "non-positive: " + i;
    case String s             -> "string: " + s;
    case null                 -> "null";
    default                   -> "other";
};
```

**Follow-up вопросы:**
- Чем records лучше Lombok @Value? (Компилятор понимает records, IDE поддержка, нет annotation processing)
- Как sealed классы помогают при моделировании ADT (Algebraic Data Types)?
- Что такое deconstruction patterns (Java 21 preview)?

---

### Q43. Text Blocks, Local Variable Type Inference (var), Switch Expressions.

**Эталонный ответ:**

**Text Blocks (Java 15):**
```java
// Старый способ:
String json = "{\n" +
              "  \"name\": \"Alice\",\n" +
              "  \"age\": 30\n" +
              "}";

// Text block:
String json = """
        {
          "name": "Alice",
          "age": 30
        }
        """; // закрывающие """ определяют indentation

// Методы для форматирования:
String html = """
        <html>
          <body>%s</body>
        </html>
        """.formatted("Hello"); // Java 15 String.formatted()
```

**var (Local Variable Type Inference, Java 10):**
```java
var list = new ArrayList<String>(); // тип выводится компилятором
var map = Map.of("key", 1);

// Правила: только локальные переменные с инициализатором
// Нельзя: поля класса, параметры методов, return type
// Нельзя: var x = null; (тип не определён)

// Лямбды: var для аннотаций параметров (Java 11)
Function<String, Integer> fn = (@NonNull var s) -> s.length();
```

**Switch Expressions (Java 14):**
```java
// Arrow syntax — без fall-through, implicit break:
int numLetters = switch (day) {
    case MONDAY, FRIDAY, SUNDAY -> 6;
    case TUESDAY -> 7;
    case THURSDAY, SATURDAY -> 8;
    case WEDNESDAY -> 9;
};

// yield для блоков:
int result = switch (x) {
    case 1 -> 10;
    default -> {
        int computed = x * 2;
        yield computed + 1; // yield вместо return
    }
};
```

**Follow-up вопросы:**
- Почему `var` не снижает type safety? (Тип определяется компилятором, не в runtime)
- Когда `var` ухудшает читаемость кода?

---

### Q44. Java Modules (JPMS, Java 9): зачем нужны, основные концепции.

**Эталонный ответ:**

JPMS (Java Platform Module System) решает проблемы classpath hell:
- Нет контроля доступа к пакетам между jar'ами (всё public доступно всем).
- "JAR hell" — конфликты версий, дублирование классов.
- Медленный startup — JVM загружает все классы.

**Ключевые концепции:**

```java
// module-info.java в корне модуля
module com.example.myapp {
    requires java.sql;              // зависимость
    requires transitive java.logging; // транзитивная — экспортируется потребителям
    requires static lombok;         // compile-time only

    exports com.example.api;        // публичное API
    exports com.example.internal to com.example.tests; // только для конкретного модуля

    opens com.example.model;        // открыть для рефлексии (JPA, Jackson)
    opens com.example.model to jackson.databind; // только для конкретного модуля

    uses com.example.spi.Plugin;    // ServiceLoader consumer
    provides com.example.spi.Plugin with com.example.impl.MyPlugin; // ServiceLoader provider
}
```

**Strong encapsulation:** без `exports` — пакет не виден извне модуля, даже public классы.

**Проблемы на практике:**
- Много библиотек используют рефлексию (Spring, Jackson, Hibernate) — нужны `opens`.
- Большинство приложений до сих пор на unnamed module (classpath) — модульность опциональна.
- Automatic modules — jar без module-info на module path.

**Follow-up вопросы:**
- В чём разница между `exports` и `opens`?
- Как JPMS взаимодействует с ClassLoaders?
- Почему Spring Framework перешёл на JPMS только в Spring 6?

---

### Q45 (Architect). Как оценить когда мигрировать с Java 8/11 на Java 17/21? Trade-offs.

**Эталонный ответ:**

**Что даёт Java 17 (LTS):**
- Records, Sealed Classes, Pattern Matching — лучший domain modelling.
- Text Blocks — читаемость шаблонов SQL/JSON/HTML.
- Switch Expressions — безопаснее switch statement.
- ZGC, Shenandoah production-ready.
- Strong encapsulation (JDK internals закрыты) — ломает старый код с `sun.*`.
- **Security patches** — Java 8 без коммерческой поддержки Oracle давно EOL.

**Что даёт Java 21 (LTS):**
- Virtual Threads — революция для IO-bound сервисов.
- Pattern Matching for Switch — exhaustive matching.
- Sequenced Collections (SequencedCollection, SequencedMap) — `getFirst()`, `getLast()`.
- String Templates (preview в 21).
- ZGC Generational.

**Риски миграции:**
- Removed APIs: `Thread.stop()`, `Thread.suspend()`, `finalize()`, `sun.*` internals.
- Reflection на приватные члены требует `--add-opens` или module refactoring.
- Библиотеки старых версий могут не поддерживать Java 17+ (Byte Buddy, cglib — нужны свежие версии).
- Build tool изменения: Maven 3.8+, Gradle 7+.

**Стратегия:**
1. Обновить зависимости сначала (Spring Boot 3+ → Java 17).
2. Запустить тесты на новой JVM с `--illegal-access=deny`.
3. Исправить `--add-opens` warnings.
4. Постепенно использовать новые features.

**Follow-up вопросы:**
- Как Project Amber (records, sealed, pattern matching) меняет стиль написания Java-кода?
- Как Virtual Threads влияют на архитектурные решения (нужен ли WebFlux)?

---

