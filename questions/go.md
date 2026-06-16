# Банк вопросов: Go для Senior/Architect (Java-background)

## Оглавление
1. [Основы языка](#1-основы-языка)
2. [Интерфейсы](#2-интерфейсы)
3. [Структуры, методы, embedding](#3-структуры-методы-embedding)
4. [Generics](#4-generics)
5. [Concurrency](#5-concurrency)
6. [Memory Model](#6-memory-model-go)
7. [Runtime и Scheduler](#7-runtime-и-scheduler)
8. [Garbage Collection](#8-garbage-collection)
9. [Обработка ошибок](#9-обработка-ошибок)
10. [Стандартная библиотека](#10-стандартная-библиотека)
11. [Go Modules](#11-go-modules)
12. [Производительность и профилирование](#12-производительность-и-профилирование)
13. [Архитектура на Go](#13-архитектура-на-go)

---

## 1. Основы языка

### Q1. Чем отличаются value semantics и pointer semantics в Go? Когда использовать каждый подход?

**Эталонный ответ:**

В Go каждое присваивание, передача в функцию и возврат из функции по умолчанию копирует значение (value semantics). Pointer semantics означает передачу адреса значения.

```go
// Value semantics — копия
type Point struct{ X, Y float64 }

func scale(p Point, factor float64) Point {
    p.X *= factor
    p.Y *= factor
    return p // возвращается новая копия
}

// Pointer semantics — мутирование оригинала
func scaleInPlace(p *Point, factor float64) {
    p.X *= factor
    p.Y *= factor
}
```

**Когда value semantics:**
- Маленькие неизменяемые структуры (Point, Color, Time)
- Примитивные типы (int, float64, bool)
- Структуры, которые семантически являются значениями (не идентичностями)

**Когда pointer semantics:**
- Большие структуры (дорого копировать)
- Нужна мутация оригинала
- Структуры с полями-мьютексами (sync.Mutex нельзя копировать!)
- Полиморфизм через интерфейсы с pointer-ресиверами

**Критическое правило:** если хотя бы один метод на типе использует pointer receiver — все методы должны использовать pointer receiver для консистентности.

**Follow-up вопросы:**
- Что произойдёт, если скопировать `sync.Mutex`?
- Может ли метод с value receiver изменить поле структуры?
- Как escape analysis влияет на то, где окажется значение — на стеке или куче?

**Отличия от Java:** В Java объекты всегда передаются по ссылке (точнее, передаётся копия ссылки). В Go примитивы и структуры копируются по умолчанию. Нет понятия "reference type" для пользовательских типов — только явные указатели.

---

### Q2. Как устроен slice внутри? Какие подводные камни связаны с append и sub-slicing?

**Эталонный ответ:**

Slice — это структура из трёх полей:
```
type SliceHeader struct {
    Data uintptr // указатель на базовый массив
    Len  int     // количество элементов
    Cap  int     // ёмкость (от Data до конца массива)
}
```

```go
arr := [5]int{1, 2, 3, 4, 5}
s := arr[1:3] // Data=&arr[1], Len=2, Cap=4
```

**Подводный камень 1: shared backing array**
```go
a := []int{1, 2, 3, 4, 5}
b := a[1:3]    // b разделяет массив с a
b[0] = 99      // изменяет a[1] тоже!
fmt.Println(a) // [1 99 3 4 5]
```

**Подводный камень 2: append и утечка памяти**
```go
func getFirst(s []int) []int {
    return s[:1] // Cap всё ещё равен len(s)!
}
// Исправление: использовать full slice expression
func getFirstSafe(s []int) []int {
    return s[:1:1] // ограничиваем Cap
}
```

**Подводный камень 3: append после sub-slice**
```go
a := make([]int, 3, 5) // len=3, cap=5
b := a[:2]
b = append(b, 99) // записывает в a[2], т.к. cap позволяет!
fmt.Println(a)    // [0 0 99]
```

**Рост capacity:**
- До 256 элементов: удваивается
- После 256: растёт на ~25% (начиная с Go 1.18, формула изменилась)
- При росте — новый backing array, копирование элементов

**Follow-up вопросы:**
- Как безопасно скопировать slice? (`copy()`)
- Что вернёт `len(nil)` и `cap(nil)` для nil-слайса?
- Как избежать утечки памяти при работе с большими слайсами?

**Отличия от Java:** Java ArrayList тоже имеет внутренний массив, но в Go слайс — языковая конструкция со специальным синтаксисом. В Java нельзя создать "sub-view" на массив так же просто, как в Go.

---

### Q3. Как устроена map в Go? Каковы гарантии и ограничения?

**Эталонный ответ:**

Map в Go реализована как hash table с открытой адресацией (bucket-based). Каждый bucket хранит 8 пар ключ-значение.

```go
m := make(map[string]int, 100) // hint для начального размера
m["key"] = 1

// Безопасное чтение (comma-ok idiom)
v, ok := m["missing"] // v=0, ok=false — нет паники!
```

**Ключевые особенности:**
- Map — reference type (как указатель на runtime-структуру)
- Порядок итерации намеренно рандомизирован
- Конкурентный доступ без синхронизации — data race (в Go 1.6+ runtime детектирует и паникует)
- Ключи должны быть comparable (поддерживать ==)
- nil map — чтение безопасно (возвращает zero value), запись паникует

```go
var m map[string]int // nil map
_ = m["key"]        // OK, возвращает 0
m["key"] = 1        // panic: assignment to entry in nil map
```

**Удаление и итерация:**
```go
delete(m, "key") // безопасно, даже если ключа нет

// Нельзя брать адрес элемента map:
// &m["key"] — ошибка компиляции
```

**Конкурентная карта:**
```go
// sync.Map для read-heavy случаев
var sm sync.Map
sm.Store("key", 1)
v, ok := sm.Load("key")

// Или обычная map + RWMutex
type SafeMap struct {
    mu sync.RWMutex
    m  map[string]int
}
```

**Follow-up вопросы:**
- Почему в Go нет ordered map в стандартной библиотеке?
- Как реализовать set в Go?
- Когда использовать `sync.Map` vs `map + RWMutex`?

**Отличия от Java:** В Java `HashMap` thread-safe при read-only, но Go runtime детектирует concurrent writes и паникует. Java имеет `LinkedHashMap` (ordered), Go — нет. В Go нет generics-версии map в стандартной библиотеке (до 1.18), используется встроенный тип.

---

### Q4. Что такое zero value в Go и как это влияет на дизайн API?

**Эталонный ответ:**

Каждый тип в Go имеет zero value — значение по умолчанию без явной инициализации:

| Тип | Zero Value |
|-----|-----------|
| bool | false |
| int, float64 | 0 |
| string | "" |
| pointer | nil |
| slice | nil |
| map | nil |
| channel | nil |
| interface | nil |
| struct | все поля — zero values |

```go
var i int       // 0
var s string    // ""
var p *int      // nil
var sl []int    // nil (но len=0, cap=0, итерация безопасна)
var m map[string]int // nil (чтение OK, запись — panic)
```

**Дизайн-принцип "zero value should be useful":**
```go
// sync.Mutex — можно использовать сразу, без инициализации
var mu sync.Mutex
mu.Lock()

// bytes.Buffer — zero value пригоден к использованию
var buf bytes.Buffer
buf.WriteString("hello")

// sync.WaitGroup — то же
var wg sync.WaitGroup
wg.Add(1)
```

**Паттерн для опциональных полей:**
```go
// Вместо Optional<T> из Java — указатель или специальный тип
type Config struct {
    Timeout *time.Duration // nil означает "не задан"
    Debug   bool           // false — по умолчанию выключен
}
```

**Follow-up вопросы:**
- Как zero value влияет на дизайн структур?
- Чем nil slice отличается от пустого slice `[]int{}`?
- Как проверить, является ли interface nil?

**Отличия от Java:** В Java поля объекта инициализируются (null, 0, false), но локальные переменные требуют явной инициализации. В Go все переменные всегда инициализированы zero value. Java не имеет концепции "useful zero value" как дизайн-паттерна.

---

### Q5. Как работают strings, runes и bytes в Go? Почему len("привет") != 6?

**Эталонный ответ:**

Строка в Go — неизменяемая последовательность байт (не символов). Тип `rune` — это псевдоним для `int32`, представляет Unicode code point.

```go
s := "привет"
fmt.Println(len(s))        // 12 (байт, не символов!)
fmt.Println(len([]rune(s))) // 6 (символов)

// Итерация по байтам vs рунам
for i, b := range []byte(s) {
    fmt.Printf("%d: %x\n", i, b)
}

// range по строке — итерация по рунам
for i, r := range s {
    fmt.Printf("%d: %c\n", i, r) // i — байтовый индекс
}
```

**Индексирование:**
```go
s := "hello"
fmt.Println(s[0])       // 104 (byte, тип uint8)
fmt.Println(string(s[0])) // "h"

// Срез строки — по байтам, может разрезать UTF-8!
s2 := "привет"
fmt.Println(s2[0:2]) // невалидный UTF-8 для кириллицы
```

**Конвертации:**
```go
s := "hello"
b := []byte(s)   // копирование
r := []rune(s)   // копирование, декодирование UTF-8
s2 := string(b)  // копирование обратно
s3 := string(65) // "A" — из rune, не числа!
```

**Эффективная конкатенация:**
```go
// Плохо — O(n²), создаёт новые строки
result := ""
for _, s := range parts {
    result += s
}

// Хорошо — strings.Builder
var sb strings.Builder
for _, s := range parts {
    sb.WriteString(s)
}
result := sb.String()
```

**Follow-up вопросы:**
- Как правильно реверсировать строку с Unicode-символами?
- Что такое string interning в Go?
- Как избежать лишних аллокаций при конвертации string↔[]byte?

**Отличия от Java:** В Java `String` — последовательность UTF-16 `char` (2 байта). `length()` возвращает количество `char`, не символов. В Go строки — UTF-8, `len()` — байты. В Java строки immutable и интернируются, в Go тоже immutable, но без гарантированного interning.

---

### Q6. Объясните разницу между массивом и слайсом. Когда использовать массив?

**Эталонный ответ:**

```go
// Массив — тип включает размер, всегда на стеке (если не убежал)
var a [5]int     // [5]int и [6]int — разные типы!
b := [3]int{1, 2, 3}
c := [...]int{1, 2, 3, 4} // компилятор считает размер

// Слайс — reference на backing array
s := []int{1, 2, 3}
```

**Ключевые отличия:**

| | Array | Slice |
|---|---|---|
| Размер | Часть типа, фиксирован | Динамический |
| Семантика | Value (копируется весь) | Reference |
| Comparable | Да (==) | Нет (только с nil) |
| Использование | Редко, специальные случаи | Основной инструмент |

**Когда массив предпочтителен:**
```go
// Фиксированные данные: SHA256, IP-адрес
type SHA256Hash [32]byte
type IPv4 [4]byte

// Матрицы фиксированного размера
type Matrix4x4 [4][4]float64

// Ключи map (slice нельзя использовать как ключ)
cache := make(map[[32]byte]Result)
```

**Передача в функцию:**
```go
func sumArray(a [5]int) int { ... } // копирует весь массив
func sumSlice(s []int) int  { ... } // передаёт 3 слова (Data, Len, Cap)

// Передача массива по указателю
func fillArray(a *[5]int) { a[0] = 1 }
```

**Follow-up вопросы:**
- Можно ли получить слайс из массива?
- Почему нельзя использовать слайс как ключ map?
- Как сравнить два слайса?

---

### Q7. Что такое type alias и type definition? В чём разница?

**Эталонный ответ:**

```go
// Type definition — новый тип
type Celsius float64
type Fahrenheit float64

// Нельзя смешивать без явного преобразования:
var c Celsius = 100
var f Fahrenheit = c // ошибка компиляции!
f = Fahrenheit(c)    // OK

// Type alias — другое имя для того же типа (Go 1.9+)
type MyInt = int // алиас, полностью взаимозаменяем
var x MyInt = 5
var y int = x // OK, это один и тот же тип
```

**Практическое применение type definition:**
```go
// Типобезопасные ID
type UserID int64
type OrderID int64

func getUser(id UserID) *User { ... }

var orderID OrderID = 123
getUser(orderID) // ошибка компиляции — не перепутаешь ID!
```

**Методы на новых типах:**
```go
type StringSlice []string

func (s StringSlice) Contains(target string) bool {
    for _, v := range s {
        if v == target { return true }
    }
    return false
}
// На []string такой метод не добавить — встроенный тип
```

**Follow-up вопросы:**
- Когда использовать type alias vs type definition?
- Можно ли добавить методы к встроенному типу `int`?
- Как type definition помогает с документацией?

**Отличия от Java:** В Java нет различия между alias и definition — `typedef` отсутствует. Для типобезопасности нужно создавать классы-обёртки. Go позволяет создавать новые типы на основе любого существующего.

---

### Q8. [Architect] Объясните escape analysis. Как компилятор решает — стек или куча?

**Эталонный ответ:**

Escape analysis — статический анализ компилятора, определяющий, "убегает" ли переменная за пределы функции. Если да — аллоцируется на куче (GC управляет), иначе — на стеке (освобождается автоматически).

```go
// Остаётся на стеке
func stackAlloc() int {
    x := 42
    return x // копия значения, x не убегает
}

// Убегает на кучу
func heapAlloc() *int {
    x := 42
    return &x // x убегает — возвращаем адрес
}

// Убегает через интерфейс
func escape(v interface{}) {
    // v хранится на куче, т.к. interface содержит указатель
}
```

**Диагностика:**
```bash
go build -gcflags="-m -m" ./...
# Вывод:
# x escapes to heap
# moved to heap: x
# does not escape
```

**Типичные причины escape:**
```go
// 1. Возврат указателя
func f() *T { t := T{}; return &t }

// 2. Присвоение в interface
var i interface{} = myStruct // если myStruct > pointer size

// 3. Замыкание захватывает переменную
func f() func() int {
    x := 0
    return func() int { x++; return x } // x на куче
}

// 4. Слайс с append за пределами capacity
s := make([]int, 0, 10)
for i := 0; i < 100; i++ {
    s = append(s, i) // переаллокация — новый массив на куче
}

// 5. Отправка в channel
ch <- myLargeStruct // может убежать
```

**Оптимизации:**
```go
// Вместо возврата указателя — принять указатель
func fillPoint(p *Point) { p.X = 1; p.Y = 2 }

// sync.Pool для переиспользования объектов с кучи
var pool = sync.Pool{
    New: func() interface{} { return &Buffer{} },
}
```

**Follow-up вопросы:**
- Всегда ли локальные переменные находятся на стеке?
- Как escape analysis влияет на производительность?
- Что такое inlining и как он взаимодействует с escape analysis?

**Отличия от Java:** JVM всегда аллоцирует объекты на куче (Scalar Replacement — оптимизация JIT, но не гарантия). Go по умолчанию стремится к стеку — аллокации дешевле, меньше давления на GC.

---

## 2. Интерфейсы

### Q9. Как устроен интерфейс внутри (iface/eface)? Что происходит при type assertion?

**Эталонный ответ:**

Интерфейс в Go — пара указателей в памяти:

**Пустой интерфейс `interface{}`** (или `any` в Go 1.18+):
```
type eface struct {
    _type *_type  // указатель на type descriptor
    data  unsafe.Pointer // указатель на данные (или сами данные если ≤ pointer size)
}
```

**Непустой интерфейс:**
```
type iface struct {
    tab  *itab         // interface table (тип + методы)
    data unsafe.Pointer
}

type itab struct {
    inter *interfacetype // описание интерфейса
    _type *_type         // конкретный тип
    hash  uint32         // для type switch
    _     [4]byte
    fun   [1]uintptr     // таблица методов (variable size)
}
```

**Type assertion:**
```go
var i interface{} = "hello"

// Unsafe (panic при неверном типе)
s := i.(string)

// Safe (comma-ok)
s, ok := i.(string) // ok=true
n, ok := i.(int)    // ok=false, n=0, нет паники

// Type switch
switch v := i.(type) {
case string:
    fmt.Println("string:", v)
case int:
    fmt.Println("int:", v)
default:
    fmt.Printf("unknown: %T\n", v)
}
```

**Производительность:** itab кэшируется глобально — первое создание дорогое, последующие — O(1) lookup.

**Follow-up вопросы:**
- Чем `any` отличается от `interface{}`?
- Как работает type assertion для nil interface?
- Почему boxing (упаковка в interface) может быть дорогим?

**Отличия от Java:** Java использует vtable на уровне класса (статически привязана к классу). Go itab создаётся для конкретной пары (тип, интерфейс) — более гибко. В Java все объекты уже "в интерфейсе" (Object), в Go примитивы требуют boxing при помещении в interface.

---

### Q10. Классическая ловушка: почему `nil != nil` для интерфейсов?

**Эталонный ответ:**

Это одна из самых коварных ловушек Go. Интерфейс nil только когда оба поля (тип И данные) равны nil.

```go
type MyError struct{ msg string }
func (e *MyError) Error() string { return e.msg }

func getError() error {
    var err *MyError = nil // typed nil pointer
    return err             // возвращает interface с type=*MyError, data=nil
}

func main() {
    err := getError()
    fmt.Println(err == nil) // false! Тип не nil!
    fmt.Println(err)        // <nil> (метод Error() вызывается на nil pointer)
}
```

**Визуализация:**
```
nil interface:     | type=nil  | data=nil  | → == nil: TRUE
typed nil:         | type=*MyError | data=nil | → == nil: FALSE
```

**Правильный паттерн:**
```go
// Неправильно
func mayFail() error {
    var err *MyError
    if somethingFailed {
        err = &MyError{"failed"}
    }
    return err // всегда non-nil interface!
}

// Правильно
func mayFail() error {
    if somethingFailed {
        return &MyError{"failed"}
    }
    return nil // возвращаем untyped nil
}
```

**Проверка типа nil pointer:**
```go
func isNilInterface(i interface{}) bool {
    if i == nil {
        return true
    }
    v := reflect.ValueOf(i)
    return v.Kind() == reflect.Ptr && v.IsNil()
}
```

**Follow-up вопросы:**
- Как эта проблема проявляется с error returns из функций?
- Можно ли вызывать методы на nil pointer receiver?
- Как линтеры помогают поймать этот баг?

---

### Q11. Что такое неявная реализация интерфейса? Преимущества и недостатки.

**Эталонный ответ:**

В Go тип реализует интерфейс автоматически, если имеет все требуемые методы. Нет ключевого слова `implements`.

```go
type Stringer interface {
    String() string
}

type Person struct{ Name string }

// Person автоматически реализует Stringer
func (p Person) String() string { return p.Name }

// Проверка на этапе компиляции (идиома Go)
var _ Stringer = Person{}    // value receiver
var _ Stringer = (*Person)(nil) // pointer receiver
```

**Преимущества:**
- Loose coupling — библиотека не зависит от клиентского кода
- Retroactive implementation — реализуй интерфейс для чужого типа
- Тестирование — легко мокать без фреймворков

```go
// io.Reader — реализуется тысячами типов без объявления
type Reader interface {
    Read(p []byte) (n int, err error)
}
// bytes.Buffer, os.File, net.Conn — все реализуют без явного объявления
```

**Недостатки:**
- Тяжелее найти всех implementors
- Случайная реализация интерфейса (имя метода совпало)
- IDE поддержка хуже (хотя gopls справляется)

**Идиома проверки реализации:**
```go
// Compile-time check — добавляй в файл с типом
var _ io.ReadWriter = (*MyBuffer)(nil)
// Если MyBuffer не реализует интерфейс — ошибка компиляции
```

**Follow-up вопросы:**
- Как найти все типы, реализующие интерфейс?
- Что произойдёт при случайном совпадении сигнатуры метода?
- Как делать dependency injection в Go без явных интерфейсов?

**Отличия от Java:** Java требует `implements Interface`. Go — duck typing с compile-time проверкой. В Java нельзя задним числом добавить реализацию интерфейса для чужого класса. В Go — можно через wrapper.

---

### Q12. Когда интерфейс стоит встраивать, а когда — нет? Проектирование маленьких интерфейсов.

**Эталонный ответ:**

Философия Go: "Accept interfaces, return structs" и "The bigger the interface, the weaker the abstraction" (Rob Pike).

```go
// Хорошо — маленькие, composable интерфейсы
type Reader interface { Read(p []byte) (n int, err error) }
type Writer interface { Write(p []byte) (n int, err error) }
type ReadWriter interface { Reader; Writer } // embedding

// Плохо — "God interface"
type DatabaseManager interface {
    Connect() error
    Disconnect() error
    Query(sql string) (Rows, error)
    Execute(sql string) error
    BeginTx() (Tx, error)
    CommitTx(tx Tx) error
    RollbackTx(tx Tx) error
    // ... 20 методов
}
```

**Когда встраивать интерфейсы:**
```go
// Расширение стандартных интерфейсов
type ReadCloser interface {
    Reader
    Closer
}

// Добавление поведения в тест-моки
type MockReadWriter struct {
    io.ReadWriter // встраиваем, реализуем только нужные методы
}
func (m *MockReadWriter) Read(p []byte) (int, error) {
    return copy(p, m.data), nil
}
// Write не реализован — паникует, если вызвать (для тестов OK)
```

**Интерфейс в параметре vs конкретный тип:**
```go
// Предпочитай интерфейс в параметре — testability
func ProcessData(r io.Reader) error { ... }

// Возвращай конкретный тип — caller знает возможности
func NewFileReader(path string) (*os.File, error) { ... }
```

**Follow-up вопросы:**
- Что значит "accept interfaces, return structs" на практике?
- Как определить правильный размер интерфейса?
- Можно ли встраивать интерфейс в структуру?

---

### Q13. [Architect] Как использовать интерфейсы для dependency injection и тестирования?

**Эталонный ответ:**

```go
// Определяем интерфейс там, где используем (не там, где реализуем!)
package order

type PaymentProcessor interface {
    Charge(amount int, currency string) (TransactionID, error)
}

type OrderService struct {
    payments PaymentProcessor // зависимость через интерфейс
    db       Repository
}

func NewOrderService(p PaymentProcessor, db Repository) *OrderService {
    return &OrderService{payments: p, db: db}
}

// В тестах:
type mockPayments struct {
    charged []int
}
func (m *mockPayments) Charge(amount int, currency string) (TransactionID, error) {
    m.charged = append(m.charged, amount)
    return "tx-123", nil
}

func TestOrderService(t *testing.T) {
    mock := &mockPayments{}
    svc := NewOrderService(mock, newTestDB())
    // ...
}
```

**Паттерн functional options для конфигурации:**
```go
type Server struct {
    timeout time.Duration
    logger  Logger // интерфейс
}

type Option func(*Server)

func WithTimeout(d time.Duration) Option {
    return func(s *Server) { s.timeout = d }
}

func WithLogger(l Logger) Option {
    return func(s *Server) { s.logger = l }
}

func NewServer(opts ...Option) *Server {
    s := &Server{timeout: 30 * time.Second, logger: defaultLogger}
    for _, opt := range opts {
        opt(s)
    }
    return s
}
```

**Follow-up вопросы:**
- Почему интерфейс лучше определять в пакете-потребителе?
- Как избежать circular imports при DI?
- Когда стоит использовать wire или другой DI-фреймворк?

---

## 3. Структуры, методы, embedding

### Q14. Как работает embedding в Go? Чем отличается от наследования?

**Эталонный ответ:**

Embedding — встраивание типа без имени поля. Методы встроенного типа "поднимаются" (promoted) во внешнюю структуру.

```go
type Animal struct {
    Name string
}

func (a Animal) Speak() string { return a.Name + " speaks" }

type Dog struct {
    Animal      // embedded — не named field!
    Breed string
}

d := Dog{Animal: Animal{Name: "Rex"}, Breed: "Husky"}
fmt.Println(d.Speak())  // "Rex speaks" — promoted method
fmt.Println(d.Name)     // promoted field
fmt.Println(d.Animal.Name) // явное обращение к embedded
```

**Отличие от наследования:**
```go
// Нет полиморфизма! Dog НЕ является Animal
func makeSpeak(a Animal) { fmt.Println(a.Speak()) }
makeSpeak(d)        // ошибка компиляции!
makeSpeak(d.Animal) // OK

// Для полиморфизма нужен интерфейс
type Speaker interface { Speak() string }
func makeSpeak(s Speaker) { fmt.Println(s.Speak()) }
makeSpeak(d) // OK — Dog реализует Speaker через промоушн
```

**Shadowing методов:**
```go
type Logger struct{}
func (l Logger) Log(msg string) { fmt.Println("Logger:", msg) }

type DebugLogger struct {
    Logger
}
// Переопределение (не override — нет виртуальных методов)
func (d DebugLogger) Log(msg string) {
    fmt.Println("[DEBUG]")
    d.Logger.Log(msg) // вызов embedded метода явно
}
```

**Embedding интерфейсов в структуры:**
```go
// Мощный паттерн для тестов
type Server struct {
    http.Handler // встраиваем интерфейс
}

// Или для реализации части интерфейса
type PartialImpl struct {
    io.ReadWriter // паникует если Write вызвать без реализации
}
func (p *PartialImpl) Read(b []byte) (int, error) { ... } // только Read
```

**Follow-up вопросы:**
- Что произойдёт при конфликте имён promoted полей?
- Можно ли встраивать указатель на структуру?
- Как embedding взаимодействует с JSON маршалингом?

**Отличия от Java:** Java наследование создаёт IS-A отношение и полиморфизм через vtable. Go embedding — HAS-A с делегацией. В Go нет `super`, нет виртуальных методов, нет переопределения — только shadowing. Полиморфизм только через интерфейсы.

---

### Q15. Value receiver vs pointer receiver — правила выбора.

**Эталонный ответ:**

```go
type Counter struct{ count int }

// Value receiver — работает с копией
func (c Counter) Value() int { return c.count }

// Pointer receiver — мутирует оригинал
func (c *Counter) Increment() { c.count++ }
```

**Правила выбора:**

1. **Используй pointer receiver, если:**
   - Метод мутирует структуру
   - Структура большая (дорого копировать)
   - Содержит sync.Mutex или другие не-копируемые типы
   - Нужна консистентность (если хоть один метод pointer — все pointer)

2. **Используй value receiver, если:**
   - Метод не мутирует, структура маленькая
   - Семантика значения (копия независима, как time.Time)
   - Работа с map, string, int — встроенные типы

**Важное правило — consistency:**
```go
// Плохо — смешанные receivers
func (c Counter) Value() int    { return c.count }    // value
func (c *Counter) Increment()   { c.count++ }          // pointer
// Counter не удовлетворяет интерфейсу с обоими методами
// для значения (не указателя)

// Хорошо — всё pointer
func (c *Counter) Value() int   { return c.count }
func (c *Counter) Increment()   { c.count++ }
```

**Адресуемость:**
```go
type T struct{}
func (t *T) Method() {}

// Работает — переменная адресуема
var t T
t.Method() // Go автоматически берёт &t

// Не работает — не адресуемо
T{}.Method() // ошибка: cannot take address of T{}
```

**Follow-up вопросы:**
- Почему метод с pointer receiver нельзя вызвать на неадресуемом значении?
- Как interface set для T и *T различается?
- Что такое method set?

---

### Q16. [Architect] Паттерны композиции в Go вместо наследования. Примеры реального кода.

**Эталонный ответ:**

**Паттерн 1: Decorator через embedding**
```go
type DB interface {
    Query(sql string, args ...interface{}) (*Rows, error)
    Exec(sql string, args ...interface{}) (Result, error)
}

// Логирующий decorator
type LoggedDB struct {
    DB     // встраиваем интерфейс
    logger *log.Logger
}

func (l *LoggedDB) Query(sql string, args ...interface{}) (*Rows, error) {
    start := time.Now()
    rows, err := l.DB.Query(sql, args...)
    l.logger.Printf("query=%q duration=%v err=%v", sql, time.Since(start), err)
    return rows, err
}
// Exec наследуется от DB без изменений
```

**Паттерн 2: Mixin через несколько embedded типов**
```go
type Timestamps struct {
    CreatedAt time.Time
    UpdatedAt time.Time
}

func (t *Timestamps) Touch() { t.UpdatedAt = time.Now() }

type SoftDelete struct {
    DeletedAt *time.Time
}

func (s *SoftDelete) Delete() { now := time.Now(); s.DeletedAt = &now }

type User struct {
    ID    int
    Name  string
    Timestamps  // CreatedAt, UpdatedAt, Touch()
    SoftDelete  // DeletedAt, Delete()
}

u := User{Name: "Alice"}
u.Touch()   // из Timestamps
u.Delete()  // из SoftDelete
```

**Паттерн 3: Strategy через поле-функцию**
```go
type Sorter struct {
    Less func(i, j interface{}) bool // стратегия
}

// Или через интерфейс
type Comparator interface {
    Less(a, b interface{}) bool
}

type SortedList struct {
    cmp  Comparator
    data []interface{}
}
```

**Паттерн 4: Chain of responsibility**
```go
type Middleware func(http.Handler) http.Handler

func Chain(h http.Handler, middlewares ...Middleware) http.Handler {
    for i := len(middlewares) - 1; i >= 0; i-- {
        h = middlewares[i](h)
    }
    return h
}

// Использование
handler := Chain(
    myHandler,
    LoggingMiddleware,
    AuthMiddleware,
    RateLimitMiddleware,
)
```

**Follow-up вопросы:**
- Как реализовать паттерн Template Method без наследования?
- Когда embedding становится анти-паттерном?
- Как организовать иерархию типов в Go?

---

## 4. Generics

### Q17. Что такое generics в Go 1.18+? Синтаксис type parameters и constraints.

**Эталонный ответ:**

Generics позволяют писать функции и типы, параметризованные типами, с compile-time проверкой.

```go
// Базовый синтаксис — type parameter в квадратных скобках
func Map[T, U any](s []T, f func(T) U) []U {
    result := make([]U, len(s))
    for i, v := range s {
        result[i] = f(v)
    }
    return result
}

// Использование — тип выводится автоматически
nums := []int{1, 2, 3}
strs := Map(nums, strconv.Itoa) // []string{"1", "2", "3"}
```

**Constraints (ограничения):**
```go
// Встроенные constraints
func Sum[T constraints.Integer | constraints.Float](s []T) T {
    var total T
    for _, v := range s {
        total += v
    }
    return total
}

// Пакет golang.org/x/exp/constraints или самописный
type Number interface {
    ~int | ~int32 | ~int64 | ~float32 | ~float64
}

// ~ означает "тип и все типы с таким underlying type"
type MyInt int
func Sum[T Number](s []T) T { ... }
Sum([]MyInt{1, 2, 3}) // работает благодаря ~int
```

**Constraint с методами:**
```go
type Stringer interface {
    String() string
}

func PrintAll[T Stringer](items []T) {
    for _, item := range items {
        fmt.Println(item.String())
    }
}
```

**Параметризованные типы:**
```go
type Stack[T any] struct {
    items []T
}

func (s *Stack[T]) Push(item T) { s.items = append(s.items, item) }

func (s *Stack[T]) Pop() (T, bool) {
    if len(s.items) == 0 {
        var zero T
        return zero, false
    }
    item := s.items[len(s.items)-1]
    s.items = s.items[:len(s.items)-1]
    return item, true
}

// Использование
var intStack Stack[int]
intStack.Push(1)
intStack.Push(2)
v, _ := intStack.Pop() // v = 2
```

**Follow-up вопросы:**
- Что такое `comparable` constraint?
- Почему нельзя сделать generic метод (только generic тип/функцию)?
- Как generics реализованы в рантайме Go (GCShape stenciling)?

**Отличия от Java:** Java generics стираются (type erasure) в рантайме. Go generics реализованы через GCShape stenciling — частичная специализация. В Java `List<Integer>` в рантайме — `List<Object>`. В Go `Stack[int]` реально работает с int. В Java нельзя использовать примитивы в generics напрямую (нужен Integer), в Go — можно.

---

### Q18. Когда использовать generics, а когда — interface{}? Trade-offs.

**Эталонный ответ:**

```go
// До generics — interface{}
func ContainsOld(slice []interface{}, item interface{}) bool {
    for _, v := range slice {
        if v == item { return true }
    }
    return false
}
// Проблемы: нет type safety, boxing (аллокации), runtime errors

// С generics
func Contains[T comparable](slice []T, item T) bool {
    for _, v := range slice {
        if v == item { return true }
    }
    return false
}
// Преимущества: type safety, нет boxing, compile-time ошибки
```

**Когда generics лучше:**
- Алгоритмы над коллекциями (Map, Filter, Reduce)
- Типобезопасные контейнеры (Queue, Stack, Set)
- Функциональные утилиты (Optional, Result)
- Когда тип важен на compile-time

**Когда interface лучше:**
```go
// Поведение разное для разных типов
type Animal interface { Speak() string }
// Здесь полиморфизм через интерфейс правильнее

// Runtime dispatch нужен
func handle(v interface{}) {
    switch v.(type) { ... }
}

// Смешанные типы в одной коллекции
mixed := []interface{}{1, "hello", true}
```

**Когда generics — антипаттерн:**
```go
// Излишняя сложность
func GetFirst[T any](s []T) T { return s[0] }
// Лучше: просто s[0] или конкретный тип

// Generic wrapper над interface — двойная косвенность
type Container[T any] struct{ value interface{} } // бессмысленно
```

**Ограничения текущей реализации Go generics:**
- Нет специализации методов
- Нет вариадиков в type parameters
- Нет Higher-Kinded Types
- Нет generic методов (только generic типы)

**Follow-up вопросы:**
- Как работает GCShape stenciling в Go?
- Когда стоит писать кодогенерацию вместо generics?
- Что такое `comparable` и почему `any` не comparable?

**Отличия от Java:** Java стирает типы — нельзя делать `new T[]` или `instanceof T`. Go generics реальны в рантайме для примитивных форм. Java имеет wildcards (`? extends T`), Go — только явные constraints.

---

### Q19. [Architect] Проектирование generic библиотек. Реальные примеры из стандартной библиотеки и экосистемы.

**Эталонный ответ:**

**Пример 1: Generic Set**
```go
type Set[T comparable] struct {
    m map[T]struct{}
}

func NewSet[T comparable](items ...T) Set[T] {
    s := Set[T]{m: make(map[T]struct{})}
    for _, item := range items {
        s.Add(item)
    }
    return s
}

func (s *Set[T]) Add(item T)          { s.m[item] = struct{}{} }
func (s *Set[T]) Contains(item T) bool { _, ok := s.m[item]; return ok }
func (s *Set[T]) Remove(item T)        { delete(s.m, item) }

func (s Set[T]) Intersect(other Set[T]) Set[T] {
    result := NewSet[T]()
    for item := range s.m {
        if other.Contains(item) {
            result.Add(item)
        }
    }
    return result
}
```

**Пример 2: Generic Result type (Railway-oriented programming)**
```go
type Result[T any] struct {
    value T
    err   error
}

func Ok[T any](v T) Result[T]      { return Result[T]{value: v} }
func Err[T any](e error) Result[T] { return Result[T]{err: e} }

func (r Result[T]) Unwrap() (T, error) { return r.value, r.err }

func Map[T, U any](r Result[T], f func(T) Result[U]) Result[U] {
    if r.err != nil {
        return Err[U](r.err)
    }
    return f(r.value)
}
```

**Из стандартной библиотеки Go 1.21:**
```go
// slices.Sort, slices.Contains, slices.Map
import "slices"
slices.Sort([]int{3, 1, 2}) // [1 2 3]
slices.Contains([]string{"a","b"}, "a") // true

// maps.Keys, maps.Values
import "maps"
keys := maps.Keys(m) // []K

// sync.Map — не generic, но cmp, slices, maps пакеты — generic
```

**Дизайн-принципы generic API:**
```go
// 1. Минимальные constraints — чем шире, тем лучше
func Filter[T any](s []T, pred func(T) bool) []T { ... }
// Не ограничивай T comparable если можно обойтись

// 2. Возвращай конкретные типы
func NewCache[K comparable, V any]() *Cache[K, V] { ... }

// 3. Явные zero values
func Zero[T any]() T { var z T; return z }
```

**Follow-up вопросы:**
- Как реализовать generic функцию с разным поведением для разных типов (без type switch)?
- Что такое type inference и где он работает?
- Как generics взаимодействуют с reflection?

---

## 5. Concurrency

### Q20. Что такое goroutine? Чем отличается от OS thread и Java Thread?

**Эталонный ответ:**

Goroutine — легковесная единица конкурентного выполнения, управляемая Go runtime (не OS).

**Ключевые характеристики:**
- Начальный стек: 2-8 KB (растёт динамически до 1 GB по умолчанию)
- OS thread: 1-8 MB стека фиксированного размера
- Переключение контекста: в user space (не syscall), намного быстрее
- Можно запустить миллионы goroutines; тысячи OS threads — уже проблема

```go
// Запуск goroutine
go func() {
    fmt.Println("hello from goroutine")
}()

// С аргументами (захват по значению!)
x := 10
go func(val int) {
    fmt.Println(val) // безопасно — копия x
}(x)

// Опасно — захват переменной цикла (классическая ошибка до Go 1.22)
for i := 0; i < 5; i++ {
    go func() {
        fmt.Println(i) // race condition! все печатают 5
    }()
}

// Исправление (Go < 1.22)
for i := 0; i < 5; i++ {
    i := i // shadow переменная цикла
    go func() {
        fmt.Println(i)
    }()
}
// Go 1.22+: переменная цикла per-iteration, проблема решена
```

**Goroutine leak — типичный баг:**
```go
func leak() {
    ch := make(chan int)
    go func() {
        val := <-ch // никто не пишет — блокируется навсегда
        fmt.Println(val)
    }()
    // ch не используется, goroutine утекает
}
```

**Follow-up вопросы:**
- Как детектировать goroutine leaks? (goleak, pprof)
- Что происходит со стеком goroutine при росте?
- Как goroutine взаимодействует со scheduler?

**Отличия от Java:** Java Thread — 1:1 с OS thread. Go goroutine — M:N scheduling. Java Virtual Threads (Project Loom, Java 21) — похожая идея, но goroutines появились в 2009. Создание goroutine: `go f()` vs Java `new Thread(f).start()`.

---

### Q21. Как работают channels? Buffered vs unbuffered. Nil-каналы, закрытие.

**Эталонный ответ:**

Channel — typed conduit для передачи значений между goroutines с синхронизацией.

```go
// Unbuffered — синхронная передача (rendezvous)
ch := make(chan int)
go func() { ch <- 42 }() // блокируется, пока кто-то не прочитает
v := <-ch                 // блокируется, пока кто-то не запишет

// Buffered — асинхронная до заполнения буфера
bch := make(chan int, 5)
bch <- 1 // не блокирует (буфер свободен)
bch <- 2
v := <-bch // 1

// Направленные каналы (compile-time safety)
func producer(out chan<- int) { out <- 42 }
func consumer(in <-chan int)  { v := <-in; _ = v }
```

**Закрытие канала:**
```go
ch := make(chan int, 3)
ch <- 1; ch <- 2; ch <- 3
close(ch)

v, ok := <-ch // ok=true пока есть данные
v, ok = <-ch  // ok=false когда закрыт и пуст

for v := range ch { fmt.Println(v) } // 1, 2, 3

// ПРАВИЛО: только sender закрывает channel!
```

**Nil-каналы:**
```go
var ch chan int // nil

// Чтение из nil — блокируется вечно
// Запись в nil — блокируется вечно
// close(nil) — паника

// ПОЛЕЗНО в select: отключить case динамически
var optionalCh chan int = nil
select {
case v := <-optionalCh: // никогда не выбирается
case v := <-activeCh:
    _ = v
}
```

**Паника при работе с каналами:**
```go
close(ch)
ch <- 1   // panic: send on closed channel
close(ch) // panic: close of closed channel
```

**Follow-up вопросы:**
- Как реализовать timeout с каналом?
- Что происходит при записи в закрытый канал?
- Как nil-канал помогает динамически управлять select cases?

**Отличия от Java:** Java не имеет встроенных типизированных каналов. Аналоги: `BlockingQueue`, `SynchronousQueue` (unbuffered). Go channels — первоклассные объекты языка.

---

### Q22. Как работает select? Приоритеты, default, таймауты.

**Эталонный ответ:**

`select` — как `switch`, но для channel операций. Если несколько case готовы — выбирается псевдослучайно.

```go
select {
case v := <-ch1:
    fmt.Println("got from ch1:", v)
case ch2 <- data:
    fmt.Println("sent to ch2")
case <-time.After(1 * time.Second):
    fmt.Println("timeout")
default:
    fmt.Println("no channel ready") // non-blocking
}
```

**Паттерн: таймаут**
```go
func doWithTimeout(ch <-chan Result, timeout time.Duration) (Result, error) {
    select {
    case result := <-ch:
        return result, nil
    case <-time.After(timeout):
        return Result{}, errors.New("timeout")
    }
}
```

**Паттерн: отмена через context**
```go
func worker(ctx context.Context, jobs <-chan Job) {
    for {
        select {
        case <-ctx.Done():
            return
        case job, ok := <-jobs:
            if !ok { return }
            process(job)
        }
    }
}
```

**Паттерн: non-blocking send/receive**
```go
select {
case ch <- value:
    // отправлено
default:
    // канал полон, пропускаем
}
```

**Приоритетный select (через вложение):**
```go
// Высокоприоритетный канал проверяется первым
func prioritySelect(highPri, lowPri <-chan Task) Task {
    select {
    case t := <-highPri:
        return t
    default:
    }
    select {
    case t := <-highPri:
        return t
    case t := <-lowPri:
        return t
    }
}
```

**Follow-up вопросы:**
- Как реализовать строго приоритетный select?
- Что происходит если все cases блокируются и нет default?
- Как time.After может вызвать goroutine leak?

---

### Q23. Пакет sync: Mutex, RWMutex, WaitGroup, Once, Pool, Cond.

**Эталонный ответ:**

**sync.Mutex:**
```go
type SafeCounter struct {
    mu    sync.Mutex
    count int
}

func (c *SafeCounter) Inc() {
    c.mu.Lock()
    defer c.mu.Unlock() // всегда с defer!
    c.count++
}
```

**sync.RWMutex — для read-heavy:**
```go
type Cache struct {
    mu   sync.RWMutex
    data map[string]string
}

func (c *Cache) Get(key string) string {
    c.mu.RLock()
    defer c.mu.RUnlock()
    return c.data[key]
}

func (c *Cache) Set(key, value string) {
    c.mu.Lock()
    defer c.mu.Unlock()
    c.data[key] = value
}
```

**sync.WaitGroup:**
```go
var wg sync.WaitGroup
for _, url := range urls {
    wg.Add(1)
    go func(u string) {
        defer wg.Done()
        fetch(u)
    }(url)
}
wg.Wait()
```

**sync.Once — singleton инициализация:**
```go
var (
    instance *DB
    once     sync.Once
)

func GetDB() *DB {
    once.Do(func() {
        instance = connectDB()
    })
    return instance
}
```

**sync.Pool — переиспользование объектов:**
```go
var bufPool = sync.Pool{
    New: func() interface{} {
        return bytes.NewBuffer(make([]byte, 0, 1024))
    },
}

func process(data []byte) {
    buf := bufPool.Get().(*bytes.Buffer)
    buf.Reset()
    defer bufPool.Put(buf)
    buf.Write(data)
}
// GC может очищать Pool между сборками мусора
```

**sync.Cond — условные переменные:**
```go
type Queue struct {
    mu    sync.Mutex
    cond  *sync.Cond
    items []int
}

func NewQueue() *Queue {
    q := &Queue{}
    q.cond = sync.NewCond(&q.mu)
    return q
}

func (q *Queue) Push(item int) {
    q.mu.Lock()
    q.items = append(q.items, item)
    q.mu.Unlock()
    q.cond.Signal()
}

func (q *Queue) Pop() int {
    q.mu.Lock()
    defer q.mu.Unlock()
    for len(q.items) == 0 {
        q.cond.Wait() // атомарно: разблокирует mutex, ждёт signal
    }
    item := q.items[0]
    q.items = q.items[1:]
    return item
}
```

**Follow-up вопросы:**
- Почему sync.Mutex нельзя копировать?
- Когда использовать sync.Cond vs channel?
- Как sync.Pool ведёт себя при GC?

**Отличия от Java:** Java `synchronized`, `ReentrantLock`, `ReadWriteLock` — аналоги, но с checked exceptions. Go `defer mu.Unlock()` — элегантнее try-finally. Java не имеет прямого аналога sync.Pool.

---

### Q24. atomic пакет: когда использовать вместо mutex?

**Эталонный ответ:**

```go
import "sync/atomic"

var counter int64
atomic.AddInt64(&counter, 1)
val := atomic.LoadInt64(&counter)
atomic.StoreInt64(&counter, 0)
swapped := atomic.CompareAndSwapInt64(&counter, 100, 200)

// Go 1.19+: typed atomics (рекомендуется)
var atomicCounter atomic.Int64
atomicCounter.Add(1)
atomicCounter.Load()
atomicCounter.Store(0)
```

**Когда atomic лучше mutex:**
```go
// Счётчики, флаги — один примитив, простые операции
var ready atomic.Bool
ready.Store(true)
if ready.Load() { ... }

// Версионирование (optimistic locking)
var version atomic.Uint64
func update() bool {
    old := version.Load()
    // ... делаем изменение ...
    return version.CompareAndSwap(old, old+1)
}
```

**Когда mutex лучше:**
```go
// Несколько полей должны меняться атомарно
type State struct {
    mu    sync.Mutex
    count int
    name  string
}

func (s *State) Update(count int, name string) {
    s.mu.Lock()
    defer s.mu.Unlock()
    s.count = count
    s.name = name // оба поля вместе
}
```

**atomic.Value — для любых типов:**
```go
var config atomic.Value
config.Store(&Config{Timeout: 30 * time.Second})
cfg := config.Load().(*Config)
```

**Follow-up вопросы:**
- Что такое CAS (Compare-And-Swap) и где применяется?
- Как реализовать lock-free структуру данных?
- Когда atomic медленнее mutex (false sharing)?

**Отличия от Java:** Java `AtomicInteger`, `AtomicLong`, `AtomicReference`. `volatile` в Java — видимость без атомарности составных операций. Go `atomic` пакет явно показывает намерение.

---

### Q25. Context: отмена, дедлайны, передача значений.

**Эталонный ответ:**

```go
ctx := context.Background()
ctx, cancel := context.WithCancel(ctx)
ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
ctx, cancel := context.WithDeadline(ctx, time.Now().Add(5*time.Second))
defer cancel() // ВСЕГДА вызывай cancel!

// Значения в контексте — типизированные ключи
type contextKey string
const userKey contextKey = "user"

ctx = context.WithValue(ctx, userKey, &User{ID: 1})
user, ok := ctx.Value(userKey).(*User)
```

**Правильная передача контекста:**
```go
// ПРАВИЛО: ctx — первый параметр, всегда
func FetchData(ctx context.Context, id int) (*Data, error) {
    req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
    if err != nil { return nil, err }

    // Проверка отмены в loop
    for {
        select {
        case <-ctx.Done():
            return nil, ctx.Err()
        default:
        }
        // ... работа
    }
}
```

**Антипаттерны:**
```go
// ПЛОХО: хранить context в структуре
type Service struct {
    ctx context.Context // неправильно!
}

// ПЛОХО: передавать nil context
FetchData(nil, id) // panic возможна

// ПЛОХО: context.TODO() в production
// context.TODO() — временная заглушка при рефакторинге
```

**Graceful shutdown с context:**
```go
ctx, cancel := signal.NotifyContext(context.Background(),
    syscall.SIGTERM, syscall.SIGINT)
defer cancel()

// Запускаем сервер
go srv.ListenAndServe()

// Ждём сигнала
<-ctx.Done()

// Graceful shutdown
shutdownCtx, shutdownCancel := context.WithTimeout(
    context.Background(), 30*time.Second)
defer shutdownCancel()
srv.Shutdown(shutdownCtx)
```

**Follow-up вопросы:**
- Чем context.WithValue отличается от глобальных переменных?
- Почему context нельзя хранить в структуре?
- Как errgroup расширяет стандартный context?

**Отличия от Java:** Java не имеет встроенного propagation механизма. Аналоги: `ThreadLocal` (не propagates через async), MDC в SLF4J (только логирование). Go context — стандарт для всей экосистемы.

---

### Q26. Паттерны конкурентности: Worker Pool, Fan-in/Fan-out, Pipeline, Semaphore.

**Эталонный ответ:**

**Worker Pool:**
```go
func WorkerPool(ctx context.Context, numWorkers int, jobs <-chan Job) <-chan Result {
    results := make(chan Result, numWorkers)
    var wg sync.WaitGroup

    for i := 0; i < numWorkers; i++ {
        wg.Add(1)
        go func() {
            defer wg.Done()
            for {
                select {
                case <-ctx.Done():
                    return
                case job, ok := <-jobs:
                    if !ok { return }
                    results <- process(job)
                }
            }
        }()
    }

    go func() { wg.Wait(); close(results) }()
    return results
}
```

**Pipeline:**
```go
func generator(ctx context.Context, nums ...int) <-chan int {
    out := make(chan int)
    go func() {
        defer close(out)
        for _, n := range nums {
            select {
            case out <- n:
            case <-ctx.Done():
                return
            }
        }
    }()
    return out
}

func square(ctx context.Context, in <-chan int) <-chan int {
    out := make(chan int)
    go func() {
        defer close(out)
        for n := range in {
            select {
            case out <- n * n:
            case <-ctx.Done():
                return
            }
        }
    }()
    return out
}
```

**Fan-out / Fan-in:**
```go
func fanIn(ctx context.Context, channels ...<-chan Result) <-chan Result {
    out := make(chan Result)
    var wg sync.WaitGroup
    for _, ch := range channels {
        wg.Add(1)
        go func(c <-chan Result) {
            defer wg.Done()
            for v := range c {
                select {
                case out <- v:
                case <-ctx.Done():
                    return
                }
            }
        }(ch)
    }
    go func() { wg.Wait(); close(out) }()
    return out
}
```

**Semaphore через buffered channel:**
```go
type Semaphore chan struct{}

func NewSemaphore(n int) Semaphore { return make(chan struct{}, n) }

func (s Semaphore) Acquire(ctx context.Context) error {
    select {
    case s <- struct{}{}:
        return nil
    case <-ctx.Done():
        return ctx.Err()
    }
}
func (s Semaphore) Release() { <-s }

// Использование
sem := NewSemaphore(5)
for _, url := range urls {
    if err := sem.Acquire(ctx); err != nil { break }
    go func(u string) {
        defer sem.Release()
        fetch(u)
    }(url)
}
```

**errgroup — идиоматичный WaitGroup с ошибками:**
```go
import "golang.org/x/sync/errgroup"

g, ctx := errgroup.WithContext(context.Background())
for _, url := range urls {
    url := url
    g.Go(func() error {
        return fetch(ctx, url)
    })
}
if err := g.Wait(); err != nil {
    log.Fatal(err)
}
```

**Follow-up вопросы:**
- Как обрабатывать ошибки в pipeline?
- Когда использовать errgroup vs WaitGroup?
- Как реализовать bounded parallelism?

---

### Q27. Типичные баги конкурентности: goroutine leaks, race conditions, deadlocks.

**Эталонный ответ:**

**Goroutine Leak:**
```go
// УТЕЧКА: goroutine блокируется навсегда
func leak(ctx context.Context) {
    ch := make(chan Result)
    go func() {
        result := doSlowWork()
        ch <- result // блокируется если caller ушёл по таймауту!
    }()

    select {
    case r := <-ch:
        use(r)
    case <-ctx.Done():
        return // goroutine утекла!
    }
}

// ИСПРАВЛЕНИЕ
func noLeak(ctx context.Context) {
    ch := make(chan Result, 1) // buffered — goroutine не заблокируется
    go func() {
        result := doSlowWork()
        select {
        case ch <- result:
        case <-ctx.Done():
        }
    }()
    select {
    case r := <-ch:
        use(r)
    case <-ctx.Done():
        return
    }
}
```

**Race condition:**
```go
var counter int
for i := 0; i < 1000; i++ {
    go func() { counter++ }() // DATA RACE!
}
// Детектирование: go run -race main.go

// Исправление — atomic
var counter atomic.Int64
go func() { counter.Add(1) }()
```

**Deadlock:**
```go
// Классический deadlock — обратный порядок блокировок
var mu1, mu2 sync.Mutex

go func() {
    mu1.Lock(); defer mu1.Unlock()
    mu2.Lock(); defer mu2.Unlock() // ждёт mu2
}()

go func() {
    mu2.Lock(); defer mu2.Unlock()
    mu1.Lock(); defer mu1.Unlock() // ждёт mu1 — DEADLOCK
}()

// Go runtime детектирует "all goroutines are asleep - deadlock!"
// только если ВСЕ goroutines заблокированы
```

**Классика — time.After leak:**
```go
// ПЛОХО: time.After создаёт goroutine, которая живёт timeout
for {
    select {
    case <-ch:
        // ...
    case <-time.After(1 * time.Second): // новый timer каждую итерацию!
        // утечка goroutines
    }
}

// ХОРОШО: переиспользовать timer
timer := time.NewTimer(1 * time.Second)
defer timer.Stop()
for {
    timer.Reset(1 * time.Second)
    select {
    case <-ch:
        // ...
    case <-timer.C:
        // ...
    }
}
```

**Follow-up вопросы:**
- Как golang.org/x/tools/cmd/deadcode помогает найти deadlock?
- Как работает goleak для тестов?
- Что такое livelock?

---

## 6. Memory Model Go

### Q28. Что такое Go memory model? Happens-before гарантии.

**Эталонный ответ:**

Go Memory Model определяет условия, при которых чтение переменной в одной goroutine гарантированно видит запись из другой goroutine.

**Гарантированные happens-before (HB) отношения:**
- Инициализация пакетов HB перед запуском main
- `go f()` HB начало выполнения f
- `wg.Wait()` видит все записи из goroutines
- Channel: send HB receive (unbuffered); close HB receive нулевого значения
- Mutex: Unlock HB Lock (следующий Lock видит всё что было до Unlock)
- sync.Once.Do: первый Do HB все последующие Do

```go
var a string

// ПЛОХО — нет happens-before
go func() { a = "hello" }()
fmt.Println(a) // data race!

// ХОРОШО — channel создаёт HB
var ch = make(chan struct{})
go func() {
    a = "hello"
    ch <- struct{}{} // send HB receive
}()
<-ch
fmt.Println(a) // гарантированно видит "hello"
```

**Data race vs race condition:**
```go
// Data race — concurrent access без синхронизации — UB!
// даже "простое" int++ может дать неверный результат

// Детектирование:
// go test -race ./...
// go run -race main.go
```

**Что НЕ является HB:**
```go
// time.Sleep — НЕ создаёт happens-before
go func() { a = "hello" }()
time.Sleep(time.Second) // надежда, не гарантия!
fmt.Println(a) // undefined behavior
```

**Follow-up вопросы:**
- Какие операции sync создают happens-before?
- Как Go memory model изменилась в Go 1.19?
- Чем Go MM отличается от Java Memory Model?

**Отличия от Java:** Java Memory Model более детальна: volatile, final, synchronized. Go: либо синхронизируй явно, либо data race (undefined behavior). Java `volatile` = видимость; Go `atomic` = похожие гарантии.

---

### Q29. [Architect] Как детектировать data races? Race detector внутри.

**Эталонный ответ:**

**Использование:**
```bash
go run -race main.go
go test -race ./...
go build -race ./... # продакшн с детектором (дорого — только для staging)
```

**Как работает:**
- Использует ThreadSanitizer (TSan) от Google
- Инструментирует каждый memory access
- Shadow memory: метаданные для каждого адреса памяти
- Vector clocks для отслеживания happens-before
- Оверхед: ~5-10x память, 2-20x время — не для продакшна

**Типичный вывод:**
```
WARNING: DATA RACE
Write at 0x00c0000b4010 by goroutine 7:
  main.main.func1()
      /tmp/race.go:8 +0x3c

Previous read at 0x00c0000b4010 by goroutine 6:
  main.main.func2()
      /tmp/race.go:13 +0x3c

Goroutine 7 (running) created at:
  main.main()
      /tmp/race.go:6 +0x5a
```

**Что НЕ поймает race detector:**
- Логические race conditions (неверный порядок операций, но без concurrent access)
- Races через неинструментированный код (CGo)
- Races в программах, которые не воспроизводят race в тестах

**В production — альтернативы:**
```go
// Fuzzing + race: go test -race -fuzz=.
// Continuous testing с -race в CI
// Sanitizers: -asan (address), -msan (memory) — Go 1.18+
```

**Follow-up вопросы:**
- Может ли программа с data race работать "правильно" на практике?
- Как race detector взаимодействует с CGo?
- Как настроить GORACE переменную окружения?

---

## 7. Runtime и Scheduler

### Q30. Объясните GMP-модель планировщика Go.

**Эталонный ответ:**

GMP — основа планировщика Go runtime:
- **G (Goroutine)** — выполняемая единица со стеком и PC
- **M (Machine)** — OS thread
- **P (Processor)** — виртуальный процессор, контекст планирования

```
Local Run Queues (P):
P0: [G3 G5 G8]   P1: [G2 G6]   P2: [G9]
     |                 |              |
     M0                M1            M2 (парковка)
     |                 |
  OS thread         OS thread
           |
    Global Run Queue: [G10 G11 ...]
```

**Как работает:**
1. P имеет local run queue (LRQ, до 256 goroutines)
2. Global run queue (GRQ) — overflow
3. M берёт goroutines из LRQ своего P
4. Если LRQ пуста — **work stealing**: берёт половину из другого P
5. GOMAXPROCS = количество P

**Системные вызовы (handoff):**
```
Goroutine делает blocking syscall:
1. M "отсоединяет" P
2. P подхватывает другой M (из кэша или создаёт новый)
3. M1 продолжает syscall без P (больше не планирует goroutines)
4. После syscall: M1 пытается вернуть P, если нет — goroutine в GRQ
```

**Network poller — netpoller:**
```
IO-bound goroutines (network) не блокируют M:
1. Goroutine вызывает Read/Write
2. Runtime регистрирует fd в netpoller (epoll/kqueue)
3. Goroutine переходит в Gwaiting
4. M свободна для других goroutines
5. netpoller уведомляет runtime когда fd готов
6. Goroutine → Grunnable
```

**Follow-up вопросы:**
- Что такое GOMAXPROCS и как его настраивать в Kubernetes?
- Как work stealing влияет на cache locality?
- Что такое spinning threads?

**Отличия от Java:** Java 1:1 (OS thread). Java Virtual Threads (Java 21) — похожи, но реализация через Continuation. Go GMP существует с 2009, намного более зрелый.

---

### Q31. Preemption в Go: cooperative vs асинхронный. GOMAXPROCS.

**Эталонный ответ:**

**До Go 1.14 — cooperative preemption:**
```go
// Goroutine не отдаёт управление без function call!
func tightLoop() {
    for { /* планировщик НЕ может прервать; GC не может начаться! */ }
}
// Решение: runtime.Gosched() — явная уступка
```

**Go 1.14+: Asynchronous preemption:**
- Runtime посылает SIGURG в OS thread с goroutine
- Goroutine прерывается в "safe point"
- Safe point: где GC может сканировать стек (stackmap известен)
- Теперь любая goroutine может быть прервана

```go
// Теперь это безопасно — планировщик прервёт
func tightLoop() {
    for {
        // асинхронный preemption сработает
    }
}
```

**GOMAXPROCS:**
```go
runtime.GOMAXPROCS(0) // читаем (0 = не меняем)
runtime.GOMAXPROCS(4) // устанавливаем 4 P

// В контейнерах — проблема!
// runtime.NumCPU() видит ВСЕ CPU хоста, не ограничение контейнера
// Решение: uber-go/automaxprocs
import _ "go.uber.org/automaxprocs"
// Читает cpu.cfs_quota_us / cpu.cfs_period_us из cgroups
```

**runtime.Gosched():**
```go
// Явная уступка планировщику — как Thread.yield() в Java
// Полезно в busy-wait loops
for !condition.Load() {
    runtime.Gosched()
}
```

**Follow-up вопросы:**
- Что такое safe point в контексте GC?
- Как SIGURG используется для preemption?
- Когда tight loop мешает GC?

---

## 8. Garbage Collection

### Q32. Как работает GC в Go? Трёхцветный mark-and-sweep.

**Эталонный ответ:**

Go использует concurrent tricolor mark-and-sweep с write barrier.

**Три цвета:**
- **Белый** — не посещён, кандидат на удаление
- **Серый** — посещён, дочерние ещё не просканированы
- **Чёрный** — посещён, все дочерние просканированы (не указывает на белое)

**Фазы GC:**
```
1. STW start:       корни (стеки, globals) → серые; write barrier ON
2. Concurrent mark: GC goroutines: серые → чёрные; app goroutines работают
3. STW termination: флэш write barrier буферов; финализация mark
4. Concurrent sweep: белые объекты освобождаются параллельно с app
```

**Write barrier (Dijkstra + Yuasa hybrid):**
```
Цель: "чёрный объект никогда не указывает на белый"
При записи ссылки: закрасить target-объект в серый
Гарантирует что GC не пропустит живые объекты
```

**GC trigger:**
```
target_heap_size = live_set * (1 + GOGC/100)
// GOGC=100 (default): GC когда heap = 2 * live_set
```

**GC Pauses (Go 1.21+):**
- STW: обычно < 500 μs, часто < 100 μs
- Цель runtime: < 1ms

**Follow-up вопросы:**
- Что такое GC assist и как он влияет на latency?
- Что такое scavenger?
- Почему у Go нет generational GC (пока)?

**Отличия от Java:** Java G1/ZGC/Shenandoah — region-based, generational, сложнее. Go GC проще, специализирован для низкой латентности. Java — сотни GC параметров; Go — GOGC и GOMEMLIMIT.

---

### Q33. Как тюнить GC? GOGC, GOMEMLIMIT, паузы.

**Эталонный ответ:**

**GOGC:**
```bash
# GOGC=100 (default) — GC когда heap удвоился
# GOGC=200 — GC реже, больше память, меньше CPU
# GOGC=off — GC отключён (batch jobs, CLIs)
GOGC=200 ./myapp

# Программно:
debug.SetGCPercent(200)
```

**GOMEMLIMIT (Go 1.19+):**
```bash
# Жёсткий лимит памяти — GC агрессивнее при приближении
GOMEMLIMIT=900MiB ./myapp

# Программно:
debug.SetMemoryLimit(900 * 1024 * 1024)
```

**Стратегия для latency-sensitive сервисов в Kubernetes:**
```bash
# Высокий GOGC (меньше GC runs = меньше паузы)
# + GOMEMLIMIT как safety net от OOM
GOGC=400 GOMEMLIMIT=1800MiB ./myservice
# container memory limit = 2GiB → GOMEMLIMIT = 0.9 * 2GiB
```

**Диагностика:**
```bash
# GC trace
GODEBUG=gctrace=1 ./myapp
# gc 1 @0.012s 2%: 0.026+1.1+0.003 ms clock
# формат: gc N @Ts CPU%: STW1+conc+STW2 ms

# runtime.ReadMemStats
var stats runtime.MemStats
runtime.ReadMemStats(&stats)
```

**Снижение GC pressure:**
```go
// 1. sync.Pool для часто создаваемых объектов
// 2. Предаллокация слайсов
slice := make([]Item, 0, expectedSize)
// 3. Переиспользование буферов
buf = buf[:0] // очищаем, сохраняем capacity
// 4. strings.Builder вместо конкатенации
// 5. Избегать interface boxing
```

**Follow-up вопросы:**
- Что такое GC assist и как он влияет на tail latency?
- Как GOMEMLIMIT изменил подход к GC tuning?
- Как ballast object trick работал до GOMEMLIMIT?

---

### Q34. [Architect] Escape analysis и оптимизация аллокаций.

**Эталонный ответ:**

```bash
# Диагностика
go build -gcflags="-m -m" ./...
go test -bench=BenchmarkFoo -benchmem .
# BenchmarkFoo-8   1000000  1234 ns/op  128 B/op  3 allocs/op
```

**Типичные паттерны escape:**
```go
// 1. Возврат указателя — уходит на heap
func f() *T { t := T{}; return &t }

// 2. Interface boxing
var i interface{} = MyStruct{} // struct > pointer → heap

// 3. Замыкание захватывает переменную
func counter() func() int {
    n := 0 // n на heap — захвачено замыканием
    return func() int { n++; return n }
}

// 4. Отправка в channel
ch <- largeStruct // может escaped

// 5. fmt.Println/Sprintf — всё через interface{}
fmt.Println(x) // x может escaped
```

**Оптимизации:**
```go
// 1. Принимать указатель вместо возврата
func fill(p *Point) { p.X = 1; p.Y = 2 }
// вместо: func newPoint() *Point { return &Point{1,2} }

// 2. []byte для промежуточных строк
buf := make([]byte, 0, 256)
buf = append(buf, prefix...)
buf = strconv.AppendInt(buf, id, 10)
result := string(buf) // одна аллокация

// 3. Struct embedding вместо pointer field
type Request struct {
    Header Header // value, не *Header
}

// 4. Named return + pre-alloc
func getItems() (items []Item) {
    items = make([]Item, 0, 100)
    return
}
```

**pprof для аллокаций:**
```bash
go test -bench=. -benchmem -memprofile=mem.prof .
go tool pprof -alloc_objects mem.prof
# top10, list functionName, web
```

**Follow-up вопросы:**
- Как inlining влияет на escape analysis?
- Что такое stack growth и segmented stack vs contiguous stack?
- Как профилировать аллокации в production без остановки?


## 9. Обработка ошибок

### Q35. Как работает обработка ошибок в Go? error как значение.

**Эталонный ответ:**

В Go ошибки — обычные значения, а не исключения. `error` — встроенный интерфейс:
```go
type error interface {
    Error() string
}
```

```go
// Функция возвращает (результат, ошибка)
func divide(a, b float64) (float64, error) {
    if b == 0 {
        return 0, errors.New("division by zero")
    }
    return a / b, nil
}

// Caller обязан обработать ошибку
result, err := divide(10, 0)
if err != nil {
    log.Printf("error: %v", err)
    return
}
fmt.Println(result)
```

**Кастомные ошибки:**
```go
// Структурная ошибка с контекстом
type ValidationError struct {
    Field   string
    Message string
}

func (e *ValidationError) Error() string {
    return fmt.Sprintf("validation error: field %s: %s", e.Field, e.Message)
}

// Использование
func validate(name string) error {
    if name == "" {
        return &ValidationError{Field: "name", Message: "required"}
    }
    return nil
}

// Проверка типа ошибки
err := validate("")
var ve *ValidationError
if errors.As(err, &ve) {
    fmt.Println("field:", ve.Field)
}
```

**Sentinel errors:**
```go
// Именованные ошибки для сравнения
var (
    ErrNotFound   = errors.New("not found")
    ErrPermission = errors.New("permission denied")
)

func getUser(id int) (*User, error) {
    if id <= 0 { return nil, ErrNotFound }
    // ...
}

if errors.Is(err, ErrNotFound) {
    // обрабатываем 404
}
```

**Follow-up вопросы:**
- Как обрабатывать ошибки в loop?
- Когда использовать sentinel errors vs custom types?
- Как `errors.Is` и `errors.As` работают с wrapping?

**Отличия от Java:** Java checked exceptions принуждают к обработке на уровне компилятора, но часто игнорируются через `catch(Exception e)`. Go — явный `if err != nil`. Java exceptions — дорого (stack unwind); Go errors — просто значения. Java нет аналога wrapping через `%w`.

---

### Q36. Wrapping ошибок: fmt.Errorf %w, errors.Is, errors.As.

**Эталонный ответ:**

```go
// Wrapping добавляет контекст, сохраняя цепочку
func readConfig(path string) error {
    data, err := os.ReadFile(path)
    if err != nil {
        return fmt.Errorf("readConfig %s: %w", path, err) // %w — wrap
    }
    // ...
    return nil
}

func setupApp() error {
    err := readConfig("/etc/app/config.json")
    if err != nil {
        return fmt.Errorf("setupApp: %w", err)
    }
    return nil
}

// Цепочка: setupApp: readConfig /etc/app/config.json: open ...: no such file
```

**errors.Is — проверка по цепочке:**
```go
var ErrNotFound = errors.New("not found")

// errors.Is рекурсивно разворачивает (Unwrap) цепочку
err := fmt.Errorf("operation failed: %w", ErrNotFound)
fmt.Println(errors.Is(err, ErrNotFound)) // true!
```

**errors.As — извлечение типа из цепочки:**
```go
type DBError struct {
    Code    int
    Message string
}
func (e *DBError) Error() string { return fmt.Sprintf("DB[%d]: %s", e.Code, e.Message) }

wrapped := fmt.Errorf("query failed: %w", &DBError{Code: 1001, Message: "timeout"})

var dbErr *DBError
if errors.As(wrapped, &dbErr) {
    fmt.Println("DB error code:", dbErr.Code) // 1001
}
```

**Кастомный Unwrap:**
```go
type MultiError struct {
    Errors []error
}

func (m *MultiError) Error() string {
    msgs := make([]string, len(m.Errors))
    for i, e := range m.Errors { msgs[i] = e.Error() }
    return strings.Join(msgs, "; ")
}

// Для errors.Is/As по нескольким ошибкам:
func (m *MultiError) Unwrap() []error { return m.Errors } // Go 1.20+
```

**Антипаттерны:**
```go
// ПЛОХО: потеря оригинальной ошибки
return fmt.Errorf("failed: %v", err) // %v вместо %w — не wrapping!

// ПЛОХО: wrapping без контекста
return fmt.Errorf("%w", err) // бесполезно

// ХОРОШО: значимый контекст
return fmt.Errorf("createUser(email=%s): %w", email, err)
```

**Follow-up вопросы:**
- Чем `%w` отличается от `%v` в fmt.Errorf?
- Как реализовать errors.Join (Go 1.20)?
- Как логировать ошибки с сохранением stack trace?

---

### Q37. panic и recover: когда использовать, паттерны.

**Эталонный ответ:**

`panic` останавливает выполнение текущей функции, разматывает стек (deferred функции вызываются), завершает программу или перехватывается через `recover`.

**Когда panic уместна:**
```go
// 1. Нарушение инварианта — программа в невалидном состоянии
func NewServer(port int) *Server {
    if port <= 0 || port > 65535 {
        panic(fmt.Sprintf("invalid port: %d", port))
    }
    return &Server{port: port}
}

// 2. Инициализация — неудача означает невозможность работы
var re = regexp.MustCompile(`^\d+$`) // паникует если неверный regex

// 3. Unreachable code
switch direction {
case North, South, East, West:
default:
    panic(fmt.Sprintf("unknown direction: %v", direction))
}
```

**recover — перехват паники:**
```go
// recover работает только в defer!
func safeExecute(f func()) (err error) {
    defer func() {
        if r := recover(); r != nil {
            err = fmt.Errorf("panic: %v", r)
            // Печать stack trace:
            debug.PrintStack()
        }
    }()
    f()
    return nil
}

// HTTP middleware — recover от паники в handlers
func recoveryMiddleware(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        defer func() {
            if rec := recover(); rec != nil {
                log.Printf("panic: %v\n%s", rec, debug.Stack())
                http.Error(w, "Internal Server Error", 500)
            }
        }()
        next.ServeHTTP(w, r)
    })
}
```

**Паттерн: panic/recover для internal errors (только внутри пакета):**
```go
// Некоторые парсеры используют panic для внутреннего flow control
// и recover на границе пакета — конвертируют в error
func parseJSON(data []byte) (result interface{}, err error) {
    defer func() {
        if r := recover(); r != nil {
            err = fmt.Errorf("parse failed: %v", r)
        }
    }()
    result = doParse(data) // внутри может паниковать
    return
}
```

**Антипаттерны:**
```go
// ПЛОХО: panic вместо error для ожидаемых ситуаций
func getUser(id int) *User {
    user, err := db.Get(id)
    if err != nil { panic(err) } // НЕПРАВИЛЬНО — ошибка DB ожидаема
    return user
}

// ПЛОХО: recover без logging
defer func() { recover() }() // проглатываем панику молча
```

**Follow-up вопросы:**
- Почему recover работает только в defer?
- Как передать panic через goroutine boundary?
- Как debug.Stack() помогает при диагностике?

**Отличия от Java:** Java checked exceptions дают compile-time safety, но ведут к паттерну `catch(Exception e) {}`. Go panic/recover — для действительно нештатных ситуаций. В Java нет аналога "превращения паники в ошибку" на границе пакета.

---

### Q38. [Architect] Стратегии обработки ошибок в больших системах.

**Эталонный ответ:**

**Ошибки с типами и кодами:**
```go
// Domain error types
type ErrorCode string

const (
    ErrCodeNotFound     ErrorCode = "NOT_FOUND"
    ErrCodeUnauthorized ErrorCode = "UNAUTHORIZED"
    ErrCodeValidation   ErrorCode = "VALIDATION"
    ErrCodeInternal     ErrorCode = "INTERNAL"
)

type AppError struct {
    Code    ErrorCode
    Message string
    Cause   error
    Fields  map[string]interface{} // structured context
}

func (e *AppError) Error() string {
    if e.Cause != nil {
        return fmt.Sprintf("[%s] %s: %v", e.Code, e.Message, e.Cause)
    }
    return fmt.Sprintf("[%s] %s", e.Code, e.Message)
}

func (e *AppError) Unwrap() error { return e.Cause }

func NotFound(msg string, cause error) *AppError {
    return &AppError{Code: ErrCodeNotFound, Message: msg, Cause: cause}
}
```

**Обработка на границах (HTTP handler):**
```go
func (h *Handler) GetUser(w http.ResponseWriter, r *http.Request) {
    id := chi.URLParam(r, "id")
    user, err := h.svc.GetUser(r.Context(), id)
    if err != nil {
        h.writeError(w, err)
        return
    }
    json.NewEncoder(w).Encode(user)
}

func (h *Handler) writeError(w http.ResponseWriter, err error) {
    var appErr *AppError
    if errors.As(err, &appErr) {
        switch appErr.Code {
        case ErrCodeNotFound:
            http.Error(w, appErr.Message, http.StatusNotFound)
        case ErrCodeValidation:
            http.Error(w, appErr.Message, http.StatusBadRequest)
        default:
            h.log.Error("internal error", "err", err)
            http.Error(w, "internal error", http.StatusInternalServerError)
        }
        return
    }
    h.log.Error("unexpected error", "err", err)
    http.Error(w, "internal error", http.StatusInternalServerError)
}
```

**Логирование ошибок:**
```go
// Логировать один раз, на верхнем уровне
// Нижние уровни — только wrap с контекстом

// BAD — дублирование логов
func getUser(id int) (*User, error) {
    user, err := db.Query(id)
    if err != nil {
        log.Error("db error", err) // логируем здесь
        return nil, fmt.Errorf("getUser: %w", err)
    }
    return user, nil
}

// GOOD — только wrap
func getUser(id int) (*User, error) {
    user, err := db.Query(id)
    if err != nil {
        return nil, fmt.Errorf("getUser(id=%d): %w", id, err)
    }
    return user, nil
}
// Логирует handler на границе системы
```

**Follow-up вопросы:**
- Как структурировать ошибки для gRPC (status codes)?
- Как интегрировать с distributed tracing при ошибках?
- Когда стоит использовать github.com/pkg/errors vs stdlib?

---

## 10. Стандартная библиотека

### Q39. Как устроен net/http сервер? Middleware паттерн.

**Эталонный ответ:**

```go
// Минимальный HTTP сервер
mux := http.NewServeMux()
mux.HandleFunc("GET /users/{id}", getUser)
mux.HandleFunc("POST /users", createUser)

srv := &http.Server{
    Addr:         ":8080",
    Handler:      mux,
    ReadTimeout:  5 * time.Second,
    WriteTimeout: 10 * time.Second,
    IdleTimeout:  120 * time.Second,
}
if err := srv.ListenAndServe(); err != http.ErrServerClosed {
    log.Fatal(err)
}
```

**Как работает сервер внутри:**
```
1. ListenAndServe создаёт net.Listener (TCP)
2. Для каждого соединения — новая goroutine (go c.serve(ctx))
3. Читает HTTP request
4. Вызывает Handler.ServeHTTP
5. Пишет response
```

**Middleware через http.Handler:**
```go
type Middleware func(http.Handler) http.Handler

// Logging middleware
func LoggingMiddleware(logger *slog.Logger) Middleware {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            start := time.Now()
            // Wrap ResponseWriter для перехвата status code
            wrapped := &responseWriter{ResponseWriter: w, statusCode: 200}
            next.ServeHTTP(wrapped, r)
            logger.Info("request",
                "method", r.Method,
                "path", r.URL.Path,
                "status", wrapped.statusCode,
                "duration", time.Since(start),
            )
        })
    }
}

type responseWriter struct {
    http.ResponseWriter
    statusCode int
}
func (rw *responseWriter) WriteHeader(code int) {
    rw.statusCode = code
    rw.ResponseWriter.WriteHeader(code)
}

// Chaining middlewares
func Chain(h http.Handler, middlewares ...Middleware) http.Handler {
    for i := len(middlewares) - 1; i >= 0; i-- {
        h = middlewares[i](h)
    }
    return h
}

// Использование
handler := Chain(mux,
    LoggingMiddleware(logger),
    AuthMiddleware(authSvc),
    RateLimitMiddleware(limiter),
)
```

**Go 1.22 — новый ServeMux с method и path params:**
```go
// Go 1.22+: method routing и path parameters
mux.HandleFunc("GET /users/{id}", func(w http.ResponseWriter, r *http.Request) {
    id := r.PathValue("id")
    // ...
})
```

**Follow-up вопросы:**
- Как реализовать graceful shutdown?
- Как http.Server обрабатывает keep-alive соединения?
- Чем http.DefaultServeMux опасен?

**Отличия от Java:** Java (Spring) — annotation-driven, IoC container. Go — explicit, no magic. Go stdlib HTTP — production-ready без фреймворков для простых случаев. Goroutine per connection vs Java thread pool (подробнее в NIO/Virtual Threads).

---

### Q40. encoding/json: маршалинг, кастомизация, производительность.

**Эталонный ответ:**

```go
type User struct {
    ID        int       `json:"id"`
    Name      string    `json:"name"`
    Email     string    `json:"email,omitempty"` // пропускаем если пусто
    Password  string    `json:"-"`               // игнорируем всегда
    CreatedAt time.Time `json:"created_at"`
}

// Marshal
user := User{ID: 1, Name: "Alice"}
data, err := json.Marshal(user)
// {"id":1,"name":"Alice","created_at":"0001-01-01T00:00:00Z"}

// Unmarshal
var u User
err = json.Unmarshal(data, &u)

// Streaming — эффективнее для больших данных
encoder := json.NewEncoder(w) // w — io.Writer
encoder.SetIndent("", "  ")
err = encoder.Encode(user)

decoder := json.NewDecoder(r.Body)
decoder.DisallowUnknownFields() // строгий режим
err = decoder.Decode(&u)
```

**Кастомный маршалинг:**
```go
type Duration struct {
    time.Duration
}

func (d Duration) MarshalJSON() ([]byte, error) {
    return json.Marshal(d.String()) // "1h30m"
}

func (d *Duration) UnmarshalJSON(data []byte) error {
    var s string
    if err := json.Unmarshal(data, &s); err != nil { return err }
    dur, err := time.ParseDuration(s)
    if err != nil { return err }
    d.Duration = dur
    return nil
}
```

**Производительность:**
```go
// Стандартный json медленный (reflection)
// Альтернативы:
// - encoding/json/v2 (Go experimental)
// - github.com/json-iterator/go (совместим с stdlib API)
// - github.com/bytedance/sonic (CGo, x86)
// - github.com/goccy/go-json

// json.RawMessage — отложенный unmarshal
type Response struct {
    Status string          `json:"status"`
    Data   json.RawMessage `json:"data"` // не декодируем сразу
}
```

**Follow-up вопросы:**
- Как сериализовать interface{}?
- Что происходит с nil slice vs empty slice в JSON?
- Как безопасно декодировать из недоверенного input?

---

### Q41. io интерфейсы: Reader, Writer, Closer и композиция.

**Эталонный ответ:**

```go
// Фундаментальные интерфейсы
type Reader interface { Read(p []byte) (n int, err error) }
type Writer interface { Write(p []byte) (n int, err error) }
type Closer interface { Close() error }

type ReadWriter  interface { Reader; Writer }
type ReadCloser  interface { Reader; Closer }
type WriteCloser interface { Writer; Closer }
type ReadWriteCloser interface { Reader; Writer; Closer }
```

**Реализаторы Reader:**
- `os.File`, `bytes.Buffer`, `strings.Reader`
- `net.Conn`, `http.Response.Body`
- `bufio.Reader` (буферизация)
- `io.LimitedReader` (ограничение размера)
- `gzip.Reader` (деcompression)

**Паттерны:**
```go
// Копирование между Reader и Writer
written, err := io.Copy(dst, src)
io.CopyN(dst, src, 1024) // только N байт

// Читать всё
data, err := io.ReadAll(r)

// TeeReader — читаем и пишем одновременно
var buf bytes.Buffer
tee := io.TeeReader(r, &buf) // всё прочитанное копируется в buf
io.ReadAll(tee)

// MultiReader — объединить несколько readers
combined := io.MultiReader(strings.NewReader("header"), body)

// MultiWriter — писать в несколько Writers
multi := io.MultiWriter(os.Stdout, file, &buf)
fmt.Fprintln(multi, "logged everywhere")
```

**bufio — буферизация:**
```go
// bufio.Reader — эффективное построчное чтение
scanner := bufio.NewScanner(r)
for scanner.Scan() {
    line := scanner.Text()
    process(line)
}
if err := scanner.Err(); err != nil { ... }

// bufio.Writer — буферизованная запись (flush на Close/Flush)
bw := bufio.NewWriter(w)
bw.WriteString("hello")
bw.Flush() // не забыть!
```

**Follow-up вопросы:**
- Как io.Pipe работает между goroutines?
- Когда использовать bufio.Scanner vs bufio.Reader?
- Как реализовать кастомный Reader?

---

### Q42. testing пакет: table-driven tests, benchmarks, subtests, fuzzing.

**Эталонный ответ:**

**Table-driven tests:**
```go
func TestDivide(t *testing.T) {
    tests := []struct {
        name    string
        a, b    float64
        want    float64
        wantErr bool
    }{
        {"normal division", 10, 2, 5, false},
        {"division by zero", 10, 0, 0, true},
        {"negative", -6, 2, -3, false},
    }

    for _, tt := range tests {
        t.Run(tt.name, func(t *testing.T) {
            got, err := divide(tt.a, tt.b)
            if (err != nil) != tt.wantErr {
                t.Errorf("divide() error = %v, wantErr %v", err, tt.wantErr)
                return
            }
            if got != tt.want {
                t.Errorf("divide() = %v, want %v", got, tt.want)
            }
        })
    }
}
```

**Benchmarks:**
```go
func BenchmarkDivide(b *testing.B) {
    for i := 0; i < b.N; i++ {
        divide(10.0, 3.0)
    }
}

// С предалокацией
func BenchmarkJSON(b *testing.B) {
    data := []byte(`{"name":"Alice","age":30}`)
    b.ResetTimer()
    b.ReportAllocs()
    for i := 0; i < b.N; i++ {
        var u User
        json.Unmarshal(data, &u)
    }
}

// go test -bench=. -benchmem -count=3 -benchtime=5s
// BenchmarkJSON-8  1000000  1234 ns/op  256 B/op  4 allocs/op
```

**Subtests и параллельные тесты:**
```go
func TestProcess(t *testing.T) {
    t.Run("concurrent", func(t *testing.T) {
        t.Parallel() // запускать параллельно с другими Parallel тестами
        // ...
    })
}
```

**Fuzzing (Go 1.18+):**
```go
func FuzzParse(f *testing.F) {
    // Seed corpus
    f.Add("hello world")
    f.Add("")
    f.Add("123")

    f.Fuzz(func(t *testing.T, input string) {
        result, err := Parse(input)
        if err != nil { return }
        // Инварианты
        if result.Value == "" {
            t.Error("result should not be empty for valid input")
        }
    })
}
// go test -fuzz=FuzzParse -fuzztime=30s
```

**testify — популярные assertion:**
```go
import "github.com/stretchr/testify/assert"

func TestUser(t *testing.T) {
    user, err := createUser("Alice")
    assert.NoError(t, err)
    assert.Equal(t, "Alice", user.Name)
    assert.NotNil(t, user.ID)
}
```

**Follow-up вопросы:**
- Как тестировать HTTP handlers?
- Как использовать httptest.Server?
- Как мерить coverage и что считается хорошим процентом?

---

### Q43. [Architect] Graceful shutdown HTTP сервера.

**Эталонный ответ:**

```go
func main() {
    mux := http.NewServeMux()
    mux.HandleFunc("/", handler)

    srv := &http.Server{
        Addr:    ":8080",
        Handler: mux,
    }

    // Запуск в goroutine
    go func() {
        if err := srv.ListenAndServe(); err != http.ErrServerClosed {
            log.Fatalf("ListenAndServe: %v", err)
        }
    }()
    log.Println("Server started on :8080")

    // Ожидание сигнала остановки
    ctx, stop := signal.NotifyContext(context.Background(),
        syscall.SIGTERM, syscall.SIGINT)
    defer stop()
    <-ctx.Done()
    log.Println("Shutdown signal received")

    // Graceful shutdown с таймаутом
    shutdownCtx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
    defer cancel()

    if err := srv.Shutdown(shutdownCtx); err != nil {
        log.Printf("Shutdown error: %v", err)
    }
    log.Println("Server stopped")
}
```

**Что делает srv.Shutdown:**
1. Прекращает принимать новые соединения
2. Ждёт завершения активных обработчиков
3. Закрывает idle соединения
4. Возвращает nil или ошибку таймаута

**Завершение фоновых задач:**
```go
// Используем context для фоновых goroutines
appCtx, appCancel := context.WithCancel(context.Background())

// Фоновые worker'ы
go backgroundWorker(appCtx)
go metricsCollector(appCtx)

// При shutdown
<-signalCtx.Done()
appCancel() // отменяем все фоновые задачи
srv.Shutdown(shutdownCtx)
// Ждём завершения goroutines
wg.Wait()
```

**Follow-up вопросы:**
- Как обработать in-flight запросы при shutdown?
- Как сделать health check endpoint для Kubernetes?
- Как настроить ReadHeaderTimeout для защиты от Slowloris?

---

## 11. Go Modules

### Q44. Как работает система модулей Go? go.mod, go.sum, версионирование.

**Эталонный ответ:**

```bash
# Инициализация модуля
go mod init github.com/myorg/myservice

# go.mod
module github.com/myorg/myservice

go 1.22

require (
    github.com/gin-gonic/gin v1.9.1
    golang.org/x/sync v0.6.0
)

require (
    // indirect зависимости
    github.com/bytedance/sonic v1.11.1 // indirect
)
```

**Семантическое версионирование:**
```
v1.2.3
│ │ └── patch: bugfix, backwards compatible
│ └──── minor: new features, backwards compatible
└────── major: breaking changes

// Major version > 1 — в import path!
import "github.com/myorg/mylib/v2"
```

**Основные команды:**
```bash
go get github.com/pkg/errors@v0.9.1  # добавить/обновить зависимость
go get github.com/pkg/errors@latest  # последняя версия
go get github.com/pkg/errors@v0.9   # minor version
go mod tidy                          # удалить неиспользуемые, добавить missing
go mod download                      # скачать все зависимости
go mod vendor                        # скопировать в ./vendor
go list -m all                       # список всех зависимостей
```

**go.sum — checksums:**
```
# go.sum содержит cryptographic hashes
github.com/gin-gonic/gin v1.9.1 h1:4idEAncQnU5cB7BeOkPtxjfCSye0AAm1R0RVIqJ+Jmg=
github.com/gin-gonic/gin v1.9.1/go.mod h1:hPrL7YrpYKXt5YId3A/Tnip5kqbEAP+KLuI3SUcPTeU=
```

**Replace directive (для локальной разработки):**
```
# go.mod
replace github.com/myorg/shared => ../shared
replace github.com/gin-gonic/gin => github.com/fork/gin v1.9.2
```

**GOPATH vs Modules:**
```bash
# Старый GOPATH режим — всё в $GOPATH/src
# Modules — любая директория, версионирование

# GOMODCACHE — кэш загруженных модулей
# По умолчанию: $GOPATH/pkg/mod
```

**Workspaces (Go 1.18+):**
```bash
# Разработка нескольких взаимосвязанных модулей
go work init
go work use ./serviceA ./serviceB ./shared

# go.work
go 1.22
use ./serviceA
use ./serviceB
use ./shared
# Локальные замены без редактирования go.mod
```

**Follow-up вопросы:**
- Как работает minimal version selection (MVS)?
- Как обновить только одну зависимость?
- Как работать с приватными репозиториями (GONOSUMCHECK, GOPRIVATE)?

**Отличия от Java:** Java Maven/Gradle — nearest wins или версия из BOM. Go MVS — всегда берёт минимально достаточную версию из требований. Go не имеет конфликтов версий одной библиотеки (в отличие от Maven diamond dependency).

---

### Q45. [Architect] Работа с приватными зависимостями, GOPROXY, GONOSUMCHECK.

**Эталонный ответ:**

```bash
# GOPROXY — где скачивать модули
GOPROXY=https://proxy.golang.org,direct  # default
GOPROXY=off                               # только локальный кэш
GOPROXY=https://goproxy.corp.example.com,direct  # корпоративный прокси

# GONOSUMCHECK — пропустить проверку checksums
GONOSUMCHECK=github.com/myorg/*
GONOSUMDB=github.com/myorg/*   # не проверять через sum database

# GOPRIVATE — приватные модули (не через прокси, не через sum db)
GOPRIVATE=github.com/myorg/*,gitlab.corp.example.com/*
# Аналогично установке GONOSUMDB и GONOPROXY

# GOAUTH — аутентификация для приватных репо (Go 1.24)
# или настройка через .netrc / git config
```

**Корпоративный GOPROXY (Athens, Nexus, Artifactory):**
```bash
# Athens — open source Go module proxy
GOPROXY=https://athens.corp.example.com,direct

# Настройка аутентификации
# ~/.netrc:
machine gitlab.corp.example.com login myuser password mytoken

# или git config
git config --global url."https://mytoken@gitlab.corp.example.com/".insteadOf \
    "https://gitlab.corp.example.com/"
```

**Vendoring для reproducible builds:**
```bash
go mod vendor       # копирует все зависимости в ./vendor
go build -mod=vendor # строим из vendor
go test -mod=vendor ./...

# В CI — проверить актуальность vendor:
go mod verify
go mod tidy && git diff --exit-code go.sum vendor/
```

**Follow-up вопросы:**
- Как настроить GOPROXY в Kubernetes/Docker?
- Как работает sum database (sum.golang.org)?
- Что такое retract directive в go.mod?


## 12. Производительность и профилирование

### Q46. pprof: как профилировать Go-приложение?

**Эталонный ответ:**

```go
// Добавить HTTP endpoint для pprof
import _ "net/http/pprof"

go func() {
    log.Println(http.ListenAndServe(":6060", nil))
}()
```

**Типы профилей:**

| Profile | Что измеряет |
|---------|-------------|
| cpu | Где процессор тратит время |
| heap | Аллокации на куче (живые и total) |
| goroutine | Стеки всех goroutines |
| mutex | Конкуренция на мьютексах |
| block | Blocking операции (channel, mutex) |
| trace | Полный trace выполнения |

```bash
# CPU профиль на 30 секунд
go tool pprof http://localhost:6060/debug/pprof/profile?seconds=30

# Heap профиль
go tool pprof http://localhost:6060/debug/pprof/heap

# Goroutines
curl http://localhost:6060/debug/pprof/goroutine?debug=2

# Сохранить и открыть в браузере
go tool pprof -http=:8081 http://localhost:6060/debug/pprof/heap
```

**pprof в тестах:**
```bash
go test -bench=BenchmarkFoo -cpuprofile=cpu.prof -memprofile=mem.prof .
go tool pprof cpu.prof
# top10, list functionName, web, svg
```

**Команды в pprof interactive mode:**
```
(pprof) top10          # топ 10 по cumulative
(pprof) top10 -cum     # по cumulative (включая callees)
(pprof) list Foo       # аннотированный исходный код функции
(pprof) web            # открыть граф в браузере
(pprof) traces         # пример стеки
```

**Trace — более детально:**
```go
import "runtime/trace"

f, _ := os.Create("trace.out")
trace.Start(f)
defer trace.Stop()
// ...

// go tool trace trace.out
// Показывает goroutine scheduling, GC, network, etc.
```

**Follow-up вопросы:**
- Что такое flat vs cumulative в pprof?
- Как настроить sampling rate для CPU профиля?
- Как профилировать production сервис без остановки?

---

### Q47. Benchmarks: как правильно писать, избегать ошибок.

**Эталонный ответ:**

```go
func BenchmarkSha256(b *testing.B) {
    data := make([]byte, 1024)
    rand.Read(data)
    b.SetBytes(int64(len(data))) // для отчёта MB/s
    b.ResetTimer()               // сброс после setup
    b.ReportAllocs()             // показать аллокации

    for i := 0; i < b.N; i++ {
        sha256.Sum256(data)
    }
}

// go test -bench=BenchmarkSha256 -benchtime=10s -count=5 -benchmem
```

**Избегать ложных оптимизаций (compiler eliminating dead code):**
```go
// ПЛОХО — компилятор может выбросить вызов
func BenchmarkBad(b *testing.B) {
    for i := 0; i < b.N; i++ {
        expensiveCalc(42) // результат не используется!
    }
}

// ХОРОШО — глобальная переменная предотвращает оптимизацию
var result int
func BenchmarkGood(b *testing.B) {
    var r int
    for i := 0; i < b.N; i++ {
        r = expensiveCalc(42)
    }
    result = r // присваиваем глобальной переменной
}
```

**Sub-benchmarks:**
```go
func BenchmarkConcat(b *testing.B) {
    sizes := []int{10, 100, 1000, 10000}
    for _, n := range sizes {
        n := n
        b.Run(fmt.Sprintf("size=%d", n), func(b *testing.B) {
            data := make([]string, n)
            for i := range data { data[i] = "x" }
            b.ResetTimer()
            for i := 0; i < b.N; i++ {
                strings.Join(data, "")
            }
        })
    }
}
```

**benchstat — статистическое сравнение:**
```bash
go test -bench=. -count=10 > old.txt
# ... вносим изменения ...
go test -bench=. -count=10 > new.txt
benchstat old.txt new.txt

# Вывод:
# name      old time/op    new time/op    delta
# Foo-8      1.23ms ± 2%   0.98ms ± 3%   -20.3% (p=0.000 n=10+10)
```

**Follow-up вопросы:**
- Как benchstat помогает оценить значимость изменений?
- Что такое -benchtime и -count?
- Как измерить allocation per operation?

---

### Q48. Типичные оптимизации в Go: что профилировать в первую очередь.

**Эталонный ответ:**

**Правило #1: Measure first, optimize second**
```bash
# Сначала найти горячее место
go tool pprof -http=:8081 cpu.prof
# Затем оптимизировать только его
```

**Топ оптимизаций (в порядке влияния):**

**1. Снижение аллокаций:**
```go
// Предаллокация слайсов
result := make([]Item, 0, len(input)) // знаем размер заранее

// sync.Pool для часто создаваемых объектов
// strings.Builder вместо fmt.Sprintf для строк
// bytes.Buffer вместо конкатенации
```

**2. Эффективная работа со строками:**
```go
// Конвертация []byte→string без копирования (небезопасно, только для read)
func bytesToString(b []byte) string {
    return unsafe.String(unsafe.SliceData(b), len(b))
}
// Безопасно: только если b не мутируется пока жив string

// strings.Builder для конкатенации
var sb strings.Builder
sb.Grow(estimatedLen)
```

**3. Структуры данных:**
```go
// map с known size
m := make(map[string]int, 1000) // hint для bucket count

// Struct field ordering (alignment, cache lines)
// ПЛОХО — padding
type Bad struct {
    a bool    // 1 byte
    b int64   // 8 bytes — 7 байт padding перед b!
    c bool    // 1 byte
}
// ХОРОШО — большие поля первыми
type Good struct {
    b int64
    a bool
    c bool
}
```

**4. Параллелизм:**
```go
// Правильный GOMAXPROCS (automaxprocs)
// errgroup для параллельных операций
// sync.Pool для shared буферов
```

**5. CGo — избегать в hot path:**
```go
// CGo вызов: ~>100ns overhead vs pure Go: ~nanoseconds
// Minimize CGo calls, batch operations
```

**6. Interface в hot path:**
```go
// Вызов через interface — indirect call, может мешать inlining
// В критическом коде — конкретные типы

// Но: преждевременная оптимизация vs maintainability
```

**Follow-up вопросы:**
- Как struct padding влияет на производительность?
- Что такое false sharing и как его избежать?
- Как использовать SIMD в Go?

---

### Q49. [Architect] Производительность в production: метрики, SLO, профилирование.

**Эталонный ответ:**

**Continuous profiling в production:**
```go
// Pyroscope (Grafana) — continuous profiling
import "github.com/grafana/pyroscope-go"

pyroscope.Start(pyroscope.Config{
    ApplicationName: "myservice",
    ServerAddress:   "http://pyroscope:4040",
    ProfileTypes: []pyroscope.ProfileType{
        pyroscope.ProfileCPU,
        pyroscope.ProfileAllocObjects,
        pyroscope.ProfileAllocSpace,
        pyroscope.ProfileInuseObjects,
        pyroscope.ProfileInuseSpace,
        pyroscope.ProfileGoroutines,
    },
})
```

**Метрики через Prometheus:**
```go
import "github.com/prometheus/client_golang/prometheus"

var (
    requestDuration = prometheus.NewHistogramVec(prometheus.HistogramOpts{
        Name:    "http_request_duration_seconds",
        Help:    "HTTP request duration in seconds",
        Buckets: []float64{.001, .005, .01, .025, .05, .1, .25, .5, 1, 2.5},
    }, []string{"method", "path", "status"})

    gcPause = prometheus.NewSummary(prometheus.SummaryOpts{
        Name:       "go_gc_pause_seconds",
        Objectives: map[float64]float64{0.5: 0.05, 0.9: 0.01, 0.99: 0.001},
    })
)

// Экспортировать GC метрики
func collectGCMetrics() {
    var stats runtime.MemStats
    runtime.ReadMemStats(&stats)
    // stats.PauseNs, stats.NumGC, etc.
}
```

**SLO и SLI:**
```
SLI: p99 latency < 100ms
SLO: 99.9% запросов за последние 30 дней

# В коде: histogram с правильными buckets
# Alerting: увеличение error budget consumption
```

**Flamegraph интерпретация:**
```
Широкие блоки = много времени в функции (flat time)
Высокие стеки = глубокий call stack
Hotspot = широкий блок без широких дочерних (самостоятельно тратит время)
```

**Follow-up вопросы:**
- Как настроить алерты на GC pause?
- Как correlate traces с профилями (Pyroscope + Tempo)?
- Когда горизонтальное масштабирование лучше оптимизации?

---

## 13. Архитектура на Go

### Q50. Как строят микросервисы на Go? Типичная структура проекта.

**Эталонный ответ:**

**Стандартная структура (Standard Go Project Layout):**
```
myservice/
├── cmd/
│   └── server/
│       └── main.go           # точка входа
├── internal/
│   ├── domain/               # бизнес-сущности и интерфейсы
│   │   ├── user.go
│   │   └── repository.go
│   ├── service/              # бизнес-логика
│   │   └── user_service.go
│   ├── handler/              # HTTP handlers
│   │   └── user_handler.go
│   ├── repository/           # реализации repository
│   │   └── postgres/
│   │       └── user_repo.go
│   └── middleware/
├── pkg/                      # публичные пакеты (переиспользуемые)
│   ├── logger/
│   └── validator/
├── api/                      # proto/openapi definitions
│   └── v1/
│       └── user.proto
├── configs/
├── migrations/
├── docker/
├── go.mod
├── go.sum
└── Makefile
```

**Принципы:**
```go
// internal/ — нельзя импортировать снаружи модуля (enforce by compiler)
// pkg/ — можно использовать внешними модулями
// Dependency direction: handler → service → domain ← repository
// Dependency inversion: service зависит от интерфейса, не от реализации
```

**Dependency Injection:**
```go
// main.go — "wiring" всего приложения
func main() {
    cfg := config.Load()
    logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))

    db, err := postgres.Connect(cfg.DatabaseURL)
    if err != nil { log.Fatal(err) }

    // Wire зависимости
    userRepo := postgres.NewUserRepository(db)
    userSvc := service.NewUserService(userRepo, logger)
    userHandler := handler.NewUserHandler(userSvc)

    mux := http.NewServeMux()
    userHandler.Register(mux)

    // ... запуск сервера
}
```

**Follow-up вопросы:**
- Чем internal/ отличается от pkg/?
- Как организовать domain layer без зависимостей на инфраструктуру?
- Когда использовать google/wire vs ручной DI?

---

### Q51. Popular frameworks: Gin, Echo, Chi. Когда что выбирать.

**Эталонный ответ:**

**Стандартная библиотека (net/http) — Go 1.22+:**
```go
mux := http.NewServeMux()
// Теперь поддерживает method routing и path params
mux.HandleFunc("GET /users/{id}", getUser)
mux.HandleFunc("POST /users", createUser)
// Достаточно для многих случаев без фреймворка
```

**Chi — легковесный, stdlib-совместимый:**
```go
import "github.com/go-chi/chi/v5"

r := chi.NewRouter()
r.Use(middleware.Logger)
r.Use(middleware.Recoverer)

r.Route("/users", func(r chi.Router) {
    r.Get("/{id}", getUser)
    r.Post("/", createUser)
    r.Delete("/{id}", deleteUser)
})

// Плюсы: stdlib-совместим, middleware из stdlib работают
// Минусы: меньше фич чем Gin
```

**Gin — самый популярный:**
```go
import "github.com/gin-gonic/gin"

r := gin.New()
r.Use(gin.Logger(), gin.Recovery())

v1 := r.Group("/api/v1")
v1.Use(AuthMiddleware())
{
    v1.GET("/users/:id", getUser)
    v1.POST("/users", createUser)
}
r.Run(":8080")

// Плюсы: быстрый (httprouter), много фич, большая экосистема
// Минусы: не stdlib-совместим по middleware, "gin.Context" везде
```

**gRPC-go:**
```go
import "google.golang.org/grpc"

type UserServiceServer struct {
    pb.UnimplementedUserServiceServer
    svc *service.UserService
}

func (s *UserServiceServer) GetUser(ctx context.Context, req *pb.GetUserRequest) (*pb.User, error) {
    user, err := s.svc.GetUser(ctx, req.Id)
    if err != nil { return nil, status.Errorf(codes.NotFound, err.Error()) }
    return toProto(user), nil
}

lis, _ := net.Listen("tcp", ":50051")
grpcServer := grpc.NewServer(
    grpc.UnaryInterceptor(loggingInterceptor),
)
pb.RegisterUserServiceServer(grpcServer, &UserServiceServer{})
grpcServer.Serve(lis)
```

**Когда что выбирать:**
| Ситуация | Выбор |
|---------|-------|
| Простой REST API | stdlib (Go 1.22+) |
| REST с routing + middleware | Chi |
| Много endpoints, нужна скорость | Gin |
| Внутренние сервисы, строгий контракт | gRPC |
| Public API + документация | Gin + Swagger или stdlib + OpenAPI |

**Follow-up вопросы:**
- Как интегрировать OpenTelemetry в Gin/Chi?
- Чем connect-go отличается от grpc-go?
- Как организовать versioned API?

---

### Q52. [Architect] Graceful shutdown, health checks, observability в production.

**Эталонный ответ:**

**Полный graceful shutdown:**
```go
func run(ctx context.Context) error {
    cfg := config.Load()

    // Infrastructure
    db, err := connectDB(ctx, cfg)
    if err != nil { return err }
    defer db.Close()

    redis, err := connectRedis(ctx, cfg)
    if err != nil { return err }
    defer redis.Close()

    // Observability
    tp := initTracing(cfg) // OpenTelemetry
    defer tp.Shutdown(ctx)

    mp := initMetrics(cfg) // Prometheus
    defer mp.Shutdown(ctx)

    // Application
    svc := service.New(db, redis)
    srv := httpserver.New(svc, cfg.HTTPAddr)

    // Background workers
    g, gCtx := errgroup.WithContext(ctx)
    g.Go(func() error { return srv.Run(gCtx) })
    g.Go(func() error { return worker.Run(gCtx) })

    return g.Wait()
}

func main() {
    ctx, stop := signal.NotifyContext(context.Background(),
        syscall.SIGTERM, syscall.SIGINT)
    defer stop()

    if err := run(ctx); err != nil && !errors.Is(err, context.Canceled) {
        log.Fatal(err)
    }
}
```

**Health checks для Kubernetes:**
```go
// /healthz — liveness: сервис запущен
// /readyz — readiness: сервис готов принимать трафик
// /livez  — альтернативное именование

mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
    w.WriteHeader(http.StatusOK)
    w.Write([]byte("ok"))
})

mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) {
    // Проверяем зависимости
    if err := db.PingContext(r.Context()); err != nil {
        http.Error(w, "db unavailable", http.StatusServiceUnavailable)
        return
    }
    w.WriteHeader(http.StatusOK)
    json.NewEncoder(w).Encode(map[string]string{"status": "ready"})
})
```

**OpenTelemetry — трейсинг:**
```go
import "go.opentelemetry.io/otel"

func (s *UserService) GetUser(ctx context.Context, id string) (*User, error) {
    ctx, span := otel.Tracer("user-service").Start(ctx, "GetUser")
    defer span.End()

    span.SetAttributes(attribute.String("user.id", id))

    user, err := s.repo.FindByID(ctx, id)
    if err != nil {
        span.RecordError(err)
        span.SetStatus(codes.Error, err.Error())
        return nil, err
    }
    return user, nil
}
```

**Structured logging с slog (Go 1.21+):**
```go
logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
    Level: slog.LevelInfo,
}))
slog.SetDefault(logger)

// Структурированное логирование
slog.Info("user created",
    "user_id", user.ID,
    "email", user.Email,
    "duration", time.Since(start),
    "trace_id", tracing.TraceID(ctx),
)
```

**Follow-up вопросы:**
- Как реализовать circuit breaker в Go?
- Как настроить rate limiting (token bucket, sliding window)?
- Как организовать config management (Viper, environment vars)?

---

### Q53. [Architect] Паттерн outbox, saga, distributed transactions в Go.

**Эталонный ответ:**

**Transactional Outbox:**
```go
// Проблема: запись в DB + отправка в Kafka — не атомарно
// Решение: сохранить событие в outbox table в той же транзакции

func (s *OrderService) CreateOrder(ctx context.Context, req CreateOrderRequest) error {
    return s.db.InTransaction(ctx, func(tx *sql.Tx) error {
        // 1. Создаём заказ
        order, err := s.orderRepo.Create(ctx, tx, req)
        if err != nil { return err }

        // 2. Записываем событие в outbox (та же транзакция)
        event := OutboxEvent{
            AggregateID: order.ID,
            EventType:   "order.created",
            Payload:     mustMarshal(OrderCreatedEvent{OrderID: order.ID}),
        }
        return s.outboxRepo.Insert(ctx, tx, event)
        // Если транзакция откатится — событие тоже не сохранится
    })
}

// Отдельный процесс — relay
func (r *OutboxRelay) Run(ctx context.Context) error {
    for {
        events, err := r.outboxRepo.FetchPending(ctx, 100)
        // ...
        for _, e := range events {
            if err := r.kafka.Publish(ctx, e); err != nil { continue }
            r.outboxRepo.MarkSent(ctx, e.ID)
        }
        time.Sleep(100 * time.Millisecond)
    }
}
```

**Saga — оркестрация:**
```go
type OrderSaga struct {
    orderSvc   OrderService
    paymentSvc PaymentService
    stockSvc   StockService
}

func (s *OrderSaga) Execute(ctx context.Context, req OrderRequest) error {
    // Step 1
    order, err := s.orderSvc.Create(ctx, req)
    if err != nil { return err }

    // Step 2
    payment, err := s.paymentSvc.Reserve(ctx, order)
    if err != nil {
        s.orderSvc.Cancel(ctx, order.ID) // compensate step 1
        return err
    }

    // Step 3
    err = s.stockSvc.Reserve(ctx, order)
    if err != nil {
        s.paymentSvc.Release(ctx, payment.ID) // compensate step 2
        s.orderSvc.Cancel(ctx, order.ID)       // compensate step 1
        return err
    }

    return nil
}
```

**Follow-up вопросы:**
- Как обеспечить idempotency в event handlers?
- Choreography vs Orchestration saga — когда что?
- Как тестировать distributed transactions?

---

### Q54. [Architect] Архитектурные решения: когда Go, а когда — нет?

**Эталонный ответ:**

**Go хорош для:**
- Микросервисы с высокой нагрузкой (Kubernetes, Docker, Istio написаны на Go)
- CLI инструменты (простота бинарей)
- Network services (HTTP, gRPC, TCP)
- DevOps/Infrastructure tools
- Data pipelines
- Системное программирование

**Go менее подходит для:**
- Data science / ML (Python доминирует с numpy/torch)
- GUI приложения (нет зрелого UI фреймворка)
- Сложные enterprise workflow с многоуровневыми транзакциями (Java/Spring более зрелый)
- JVM-экосистема интеграции (Kafka Streams, Spark)

**Trade-offs при выборе Go vs Java:**

| Критерий | Go | Java |
|---------|-----|------|
| Время компиляции | Быстрое | Медленное (Maven) |
| Startup time | Мгновенный | JVM warmup |
| Memory footprint | Низкий | Высокий (JVM) |
| Concurrency model | CSP (goroutines) | Threads / Virtual Threads |
| Ecosystem | Меньше библиотек | Огромная экосистема |
| Generics | Go 1.18+, ограничены | Зрелые, но type erasure |
| Error handling | Явный return | Exceptions |
| Рефлексия | Есть, медленная | Мощная |
| GC pauses | <1ms (цель) | G1/ZGC: <5ms |

**Follow-up вопросы:**
- Как организовать polyglot microservices (Go + Java + Python)?
- Когда стоит переписать Java сервис на Go?
- Как Go решает проблему dependency hell, с которой сталкиваются в Java?

---

### Q55. [Architect] Типичные антипаттерны Go-кода из Java-background.

**Эталонный ответ:**

**1. OOP-мышление вместо composition:**
```go
// ПЛОХО — Java-стиль
type AbstractRepository interface { ... }
type BaseRepository struct { ... }
type UserRepository struct {
    BaseRepository // "наследование" ради наследования
}

// ХОРОШО — compose behaviours
type UserRepository struct {
    db     *sql.DB
    logger *slog.Logger
    cache  Cache
}
```

**2. Конструкторы с длинными аргументами:**
```go
// ПЛОХО — Java builder pattern через конструктор
func NewServer(host string, port int, timeout time.Duration, maxConns int,
    tlsConfig *tls.Config, logger *log.Logger) *Server { ... }

// ХОРОШО — functional options
func NewServer(opts ...Option) *Server {
    s := &Server{host: "localhost", port: 8080, timeout: 30 * time.Second}
    for _, opt := range opts { opt(s) }
    return s
}
```

**3. Чрезмерное использование reflection:**
```go
// ПЛОХО — DI framework через reflection как в Java Spring
// ХОРОШО — явный wiring в main.go (или wire codegen)
```

**4. Игнорирование ошибок:**
```go
// ПЛОХО (часто из Java-привычки к checked exceptions)
result, _ := doSomething() // игнорируем ошибку

// ХОРОШО
result, err := doSomething()
if err != nil { return fmt.Errorf("doSomething: %w", err) }
```

**5. Goroutine без cleanup:**
```go
// ПЛОХО — goroutine без возможности остановить
func start() {
    go func() {
        for { doWork() } // как остановить?
    }()
}

// ХОРОШО — context для управления жизненным циклом
func start(ctx context.Context) {
    go func() {
        for {
            select {
            case <-ctx.Done(): return
            default: doWork()
            }
        }
    }()
}
```

**6. Большие интерфейсы (Java-стиль):**
```go
// ПЛОХО — из Java DAO/Repository паттерна
type UserRepository interface {
    FindByID(id int) (*User, error)
    FindByEmail(email string) (*User, error)
    FindAll(page, size int) ([]*User, error)
    Create(u *User) error
    Update(u *User) error
    Delete(id int) error
    Count() (int, error)
    // ...10 методов
}

// ХОРОШО — маленькие интерфейсы по use case
type UserFinder interface { FindByID(id int) (*User, error) }
type UserCreator interface { Create(u *User) error }
// Каждый consumer использует только то что нужно
```

**7. Везде указатели:**
```go
// ПЛОХО — Java-привычка к ссылкам
func process(u *User) { ... } // всегда указатель как в Java

// ХОРОШО — value semantics когда уместно
func format(u User) string { return u.Name } // User маленький, не мутируется
```

**Follow-up вопросы:**
- Как убедить команду Java-разработчиков писать идиоматичный Go?
- Какие Go линтеры помогают поймать антипаттерны?
- Как organize code review для Go в Java-команде?

---

*Конец банка вопросов. Всего: 13 разделов, 55+ вопросов (Senior + Architect уровни).*

