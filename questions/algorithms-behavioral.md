# Банк вопросов: Algorithms, Data Structures, Behavioral & Leadership
## Уровень: Senior / Architect | BigTech Interview Preparation

---

# ЧАСТЬ 1. АЛГОРИТМЫ И СТРУКТУРЫ ДАННЫХ

---

## 0. КАК ВЕСТИ СЕБЯ НА CODING-СЕКЦИИ: ЧЕКЛИСТ

```
1. CLARIFY   — уточни ограничения: размер входа, типы данных, можно ли мутировать,
               edge cases (пустой массив, null, отрицательные числа, переполнение)
2. EXAMPLES  — приведи 2-3 примера сам, покажи ожидаемый вывод
3. APPROACH  — расскажи словами подход ПЕРЕД кодом; спроси: "Хочешь услышать брут-форс
               сначала или сразу оптимум?"
4. CODE      — пиши чисто, называй переменные осмысленно, комментируй нетривиальные шаги
5. TEST      — прогони вручную: нормальный кейс → edge case → один элемент → пустой вход
6. COMPLEXITY — объяви Time + Space, объясни почему
7. IMPROVE   — предложи альтернативу или скажи "здесь можно улучшить X если …"
```

**Красные флаги, которых нужно избегать:**
- Молчать и кодить — интервьюер должен слышать твои мысли
- Прыгать к коду без clarification
- Давать только брут-форс без объяснения, как его улучшить
- Не проверять edge cases
- Паниковать при подсказке — подсказка это нормально, прими её спокойно

---

## 1. СЛОЖНОСТЬ: BIG-O, АМОРТИЗИРОВАННЫЙ АНАЛИЗ

### Теория

| Класс | Название | Пример |
|---|---|---|
| O(1) | Константное | Доступ к элементу массива |
| O(log n) | Логарифмическое | Бинарный поиск |
| O(n) | Линейное | Один проход по массиву |
| O(n log n) | Линеарифмическое | Merge sort |
| O(n²) | Квадратичное | Bubble sort |
| O(2ⁿ) | Экспоненциальное | Все подмножества |
| O(n!) | Факториальное | Все перестановки |

**Правила упрощения Big-O:**
- Константы отбрасываются: O(3n) → O(n)
- Младшие члены отбрасываются: O(n² + n) → O(n²)
- Разные входы — разные переменные: O(a + b), не O(n)

### Амортизированный анализ

**Задача:** Объясни, почему `ArrayList.add()` в Java — O(1) амортизированно, хотя иногда происходит расширение O(n).

**Эталонный разбор:**
- При добавлении элемента в полный ArrayList создаётся новый массив вдвое большего размера, и все элементы копируются — O(n).
- Однако это происходит редко. Если добавить n элементов, копирований будет: 1 + 2 + 4 + … + n = 2n — 1 = O(n) суммарно.
- Делим суммарную стоимость на количество операций: O(n) / n = O(1) амортизированно.

**Аналогично:** `HashMap` resize, `Stack` с динамическим массивом, union-find с path compression.

### Вопрос 1.1

**Задача:** Какова сложность следующего кода?

```java
for (int i = 0; i < n; i++) {
    for (int j = i; j < n; j++) {
        // O(1) работа
    }
}
```

**Эталонный разбор:**
- Внешний цикл: n итераций.
- Внутренний цикл при i=0: n итераций; при i=1: n-1; … при i=n-1: 1.
- Суммарно: n + (n-1) + … + 1 = n(n+1)/2 = **O(n²)**.
- Space: O(1).

### Вопрос 1.2

**Задача:** Рекурсия `T(n) = 2T(n/2) + O(n)`. Какова сложность?

**Эталонный разбор:**
- Применяем Master Theorem: a=2, b=2, f(n)=n.
- log_b(a) = log_2(2) = 1. f(n) = n = n^1 → второй случай MT.
- **T(n) = O(n log n)**. Это сложность merge sort.

---

## 2. МАССИВЫ И СТРОКИ

### 2.1 Two Pointers

**Задача: Two Sum II (sorted array)**
Найди два числа в отсортированном массиве, которые дают target.

```java
// Java
public int[] twoSum(int[] numbers, int target) {
    int left = 0, right = numbers.length - 1;
    while (left < right) {
        int sum = numbers[left] + numbers[right];
        if (sum == target) return new int[]{left + 1, right + 1};
        else if (sum < target) left++;
        else right--;
    }
    return new int[]{-1, -1}; // не найдено
}
// Time: O(n), Space: O(1)
```

```go
// Go
func twoSum(numbers []int, target int) []int {
    left, right := 0, len(numbers)-1
    for left < right {
        sum := numbers[left] + numbers[right]
        if sum == target {
            return []int{left + 1, right + 1}
        } else if sum < target {
            left++
        } else {
            right--
        }
    }
    return nil
}
```

**Типичные ошибки:** не учесть что массив 1-indexed (в LeetCode), не обработать случай отсутствия ответа.

---

**Задача: Container With Most Water**
Дан массив высот, найди максимальный объём воды между двумя столбцами.

```java
public int maxArea(int[] height) {
    int left = 0, right = height.length - 1, max = 0;
    while (left < right) {
        int area = Math.min(height[left], height[right]) * (right - left);
        max = Math.max(max, area);
        if (height[left] < height[right]) left++;
        else right--;
    }
    return max;
}
// Time: O(n), Space: O(1)
```

**Ключевой инсайт:** двигаем указатель с меньшей высотой — только так есть шанс найти большую площадь.

---

**Задача: 3Sum**
Найди все уникальные тройки, сумма которых равна 0.

```java
public List<List<Integer>> threeSum(int[] nums) {
    Arrays.sort(nums);
    List<List<Integer>> result = new ArrayList<>();
    for (int i = 0; i < nums.length - 2; i++) {
        if (i > 0 && nums[i] == nums[i-1]) continue; // пропуск дублей
        int left = i + 1, right = nums.length - 1;
        while (left < right) {
            int sum = nums[i] + nums[left] + nums[right];
            if (sum == 0) {
                result.add(Arrays.asList(nums[i], nums[left], nums[right]));
                while (left < right && nums[left] == nums[left+1]) left++;
                while (left < right && nums[right] == nums[right-1]) right--;
                left++; right--;
            } else if (sum < 0) left++;
            else right--;
        }
    }
    return result;
}
// Time: O(n²), Space: O(1) не считая вывода
```

---

### 2.2 Sliding Window

**Задача: Longest Substring Without Repeating Characters**

```java
public int lengthOfLongestSubstring(String s) {
    Map<Character, Integer> map = new HashMap<>();
    int max = 0, left = 0;
    for (int right = 0; right < s.length(); right++) {
        char c = s.charAt(right);
        if (map.containsKey(c)) {
            left = Math.max(left, map.get(c) + 1);
        }
        map.put(c, right);
        max = Math.max(max, right - left + 1);
    }
    return max;
}
// Time: O(n), Space: O(min(n, alphabet))
```

---

**Задача: Minimum Window Substring**
Найди минимальную подстроку s, содержащую все символы t.

```java
public String minWindow(String s, String t) {
    int[] need = new int[128];
    for (char c : t.toCharArray()) need[c]++;
    int left = 0, right = 0, have = 0, total = t.length();
    int minLen = Integer.MAX_VALUE, minStart = 0;
    while (right < s.length()) {
        char c = s.charAt(right++);
        if (need[c] > 0) have++;
        need[c]--;
        while (have == total) {
            if (right - left < minLen) { minLen = right - left; minStart = left; }
            char lc = s.charAt(left++);
            need[lc]++;
            if (need[lc] > 0) have--;
        }
    }
    return minLen == Integer.MAX_VALUE ? "" : s.substring(minStart, minStart + minLen);
}
// Time: O(|s| + |t|), Space: O(1) — alphabet fixed size
```

---

### 2.3 Префиксные суммы

**Задача: Subarray Sum Equals K**
Количество подмассивов с суммой равной k.

```java
public int subarraySum(int[] nums, int k) {
    Map<Integer, Integer> prefixCount = new HashMap<>();
    prefixCount.put(0, 1);
    int sum = 0, count = 0;
    for (int num : nums) {
        sum += num;
        count += prefixCount.getOrDefault(sum - k, 0);
        prefixCount.merge(sum, 1, Integer::sum);
    }
    return count;
}
// Time: O(n), Space: O(n)
// Ключевой инсайт: если prefix[j] - prefix[i] = k, то subarray [i+1..j] имеет сумму k
```

```go
func subarraySum(nums []int, k int) int {
    prefixCount := map[int]int{0: 1}
    sum, count := 0, 0
    for _, num := range nums {
        sum += num
        count += prefixCount[sum-k]
        prefixCount[sum]++
    }
    return count
}
```

**Типичная ошибка:** забыть добавить `prefixCount[0] = 1` (случай, когда сам подмассив с начала равен k).

---

**Задача: Product of Array Except Self**
Массив произведений всех элементов кроме текущего. Без деления, O(n).

```java
public int[] productExceptSelf(int[] nums) {
    int n = nums.length;
    int[] result = new int[n];
    result[0] = 1;
    // левый проход
    for (int i = 1; i < n; i++) result[i] = result[i-1] * nums[i-1];
    // правый проход
    int right = 1;
    for (int i = n-1; i >= 0; i--) {
        result[i] *= right;
        right *= nums[i];
    }
    return result;
}
// Time: O(n), Space: O(1) (не считая вывода)
```

---

## 3. ХЕШ-ТАБЛИЦЫ И СЕТЫ

### Теория

- **HashMap** (Java) / **map** (Go): среднее O(1) get/put, worst O(n) при коллизиях.
- **HashSet**: хранит уникальные ключи, проверка contains — O(1) среднее.
- **LinkedHashMap**: сохраняет порядок вставки — нужен для LRU Cache.
- **TreeMap**: сортированный порядок, O(log n) для всех операций.

### Вопрос 3.1: Two Sum (несортированный)

```java
public int[] twoSum(int[] nums, int target) {
    Map<Integer, Integer> map = new HashMap<>();
    for (int i = 0; i < nums.length; i++) {
        int complement = target - nums[i];
        if (map.containsKey(complement)) {
            return new int[]{map.get(complement), i};
        }
        map.put(nums[i], i);
    }
    throw new IllegalArgumentException("No solution");
}
// Time: O(n), Space: O(n)
```

### Вопрос 3.2: LRU Cache

Реализуй LRU Cache с get(key) и put(key, value) за O(1).

```java
class LRUCache {
    private final int capacity;
    private final Map<Integer, Node> map;
    private final Node head, tail; // dummy nodes

    public LRUCache(int capacity) {
        this.capacity = capacity;
        map = new LinkedHashMap<>();
        head = new Node(0, 0);
        tail = new Node(0, 0);
        head.next = tail;
        tail.prev = head;
    }

    public int get(int key) {
        if (!map.containsKey(key)) return -1;
        Node node = map.get(key);
        remove(node);
        insertFront(node);
        return node.val;
    }

    public void put(int key, int value) {
        if (map.containsKey(key)) remove(map.get(key));
        if (map.size() == capacity) {
            Node lru = tail.prev;
            remove(lru);
            map.remove(lru.key);
        }
        Node node = new Node(key, value);
        insertFront(node);
        map.put(key, node);
    }

    private void remove(Node n) {
        n.prev.next = n.next;
        n.next.prev = n.prev;
    }

    private void insertFront(Node n) {
        n.next = head.next;
        n.prev = head;
        head.next.prev = n;
        head.next = n;
    }

    static class Node {
        int key, val;
        Node prev, next;
        Node(int k, int v) { key = k; val = v; }
    }
}
// Time: O(1) для get и put, Space: O(capacity)
```

**Типичная ошибка:** использовать только LinkedHashMap (не даёт O(1) remove по узлу без индекса).

### Вопрос 3.3: Group Anagrams

```java
public List<List<String>> groupAnagrams(String[] strs) {
    Map<String, List<String>> map = new HashMap<>();
    for (String s : strs) {
        char[] chars = s.toCharArray();
        Arrays.sort(chars);
        String key = new String(chars);
        map.computeIfAbsent(key, k -> new ArrayList<>()).add(s);
    }
    return new ArrayList<>(map.values());
}
// Time: O(n * k log k) где k — макс длина строки, Space: O(n*k)
```

---

## 4. СВЯЗНЫЕ СПИСКИ

### Вопрос 4.1: Reverse Linked List

```java
// Iterative
public ListNode reverse(ListNode head) {
    ListNode prev = null, curr = head;
    while (curr != null) {
        ListNode next = curr.next;
        curr.next = prev;
        prev = curr;
        curr = next;
    }
    return prev;
}

// Recursive
public ListNode reverseRecursive(ListNode head) {
    if (head == null || head.next == null) return head;
    ListNode newHead = reverseRecursive(head.next);
    head.next.next = head;
    head.next = null;
    return newHead;
}
// Time: O(n), Space: O(1) iterative, O(n) recursive (стек)
```

### Вопрос 4.2: Cycle Detection (Floyd's Algorithm)

```java
public boolean hasCycle(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
        if (slow == fast) return true;
    }
    return false;
}

// Найти начало цикла
public ListNode detectCycleStart(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
        if (slow == fast) {
            slow = head; // сбрасываем slow на начало
            while (slow != fast) { slow = slow.next; fast = fast.next; }
            return slow; // точка входа в цикл
        }
    }
    return null;
}
// Time: O(n), Space: O(1)
```

**Математическое обоснование:** пусть расстояние до цикла = F, длина цикла = C, fast обгоняет slow на 1 шаг в итерации. После встречи, если перевести slow в head и двигать обоих на 1 шаг — встретятся на входе в цикл.

### Вопрос 4.3: Merge Two Sorted Lists

```java
public ListNode mergeTwoLists(ListNode l1, ListNode l2) {
    ListNode dummy = new ListNode(0), curr = dummy;
    while (l1 != null && l2 != null) {
        if (l1.val <= l2.val) { curr.next = l1; l1 = l1.next; }
        else { curr.next = l2; l2 = l2.next; }
        curr = curr.next;
    }
    curr.next = (l1 != null) ? l1 : l2;
    return dummy.next;
}
// Time: O(n+m), Space: O(1)
```

### Вопрос 4.4: Find Middle of Linked List

```java
public ListNode middleNode(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
    }
    return slow; // для чётного n — правый средний
}
// Time: O(n), Space: O(1)
```

---

## 5. СТЕК / ОЧЕРЕДЬ / DEQUE

### Вопрос 5.1: Valid Parentheses

```java
public boolean isValid(String s) {
    Deque<Character> stack = new ArrayDeque<>();
    for (char c : s.toCharArray()) {
        if (c == '(' || c == '[' || c == '{') {
            stack.push(c);
        } else {
            if (stack.isEmpty()) return false;
            char top = stack.pop();
            if (c == ')' && top != '(') return false;
            if (c == ']' && top != '[') return false;
            if (c == '}' && top != '{') return false;
        }
    }
    return stack.isEmpty();
}
// Time: O(n), Space: O(n)
```

### Вопрос 5.2: Monotonic Stack — Daily Temperatures

Дан массив температур, найди для каждого дня сколько дней ждать более тёплой погоды.

```java
public int[] dailyTemperatures(int[] temperatures) {
    int n = temperatures.length;
    int[] result = new int[n];
    Deque<Integer> stack = new ArrayDeque<>(); // хранит индексы
    for (int i = 0; i < n; i++) {
        while (!stack.isEmpty() && temperatures[i] > temperatures[stack.peek()]) {
            int idx = stack.pop();
            result[idx] = i - idx;
        }
        stack.push(i);
    }
    return result;
}
// Time: O(n), Space: O(n)
// Инвариант стека: монотонно убывающий (по значению температур)
```

### Вопрос 5.3: Largest Rectangle in Histogram

```java
public int largestRectangleArea(int[] heights) {
    Deque<Integer> stack = new ArrayDeque<>();
    int maxArea = 0;
    int n = heights.length;
    for (int i = 0; i <= n; i++) {
        int h = (i == n) ? 0 : heights[i];
        while (!stack.isEmpty() && h < heights[stack.peek()]) {
            int height = heights[stack.pop()];
            int width = stack.isEmpty() ? i : i - stack.peek() - 1;
            maxArea = Math.max(maxArea, height * width);
        }
        stack.push(i);
    }
    return maxArea;
}
// Time: O(n), Space: O(n)
```

### Вопрос 5.4: Sliding Window Maximum (Deque)

Максимум в каждом окне размера k.

```java
public int[] maxSlidingWindow(int[] nums, int k) {
    int n = nums.length;
    int[] result = new int[n - k + 1];
    Deque<Integer> deque = new ArrayDeque<>(); // хранит индексы в убывающем порядке
    for (int i = 0; i < n; i++) {
        // удаляем элементы вне окна
        while (!deque.isEmpty() && deque.peekFirst() < i - k + 1) deque.pollFirst();
        // удаляем элементы меньше текущего
        while (!deque.isEmpty() && nums[deque.peekLast()] < nums[i]) deque.pollLast();
        deque.addLast(i);
        if (i >= k - 1) result[i - k + 1] = nums[deque.peekFirst()];
    }
    return result;
}
// Time: O(n), Space: O(k)
```

---

## 6. ДЕРЕВЬЯ

### Теория: виды обходов

```
Inorder   (Left, Root, Right): даёт отсортированный порядок для BST
Preorder  (Root, Left, Right): сериализация, копирование дерева
Postorder (Left, Right, Root): удаление, вычисление высоты
BFS       (Level by level): кратчайший путь в невзвешенном графе
```

### Вопрос 6.1: Binary Tree Inorder Traversal (итеративно)

```java
public List<Integer> inorderTraversal(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    Deque<TreeNode> stack = new ArrayDeque<>();
    TreeNode curr = root;
    while (curr != null || !stack.isEmpty()) {
        while (curr != null) { stack.push(curr); curr = curr.left; }
        curr = stack.pop();
        result.add(curr.val);
        curr = curr.right;
    }
    return result;
}
// Time: O(n), Space: O(h) где h — высота
```

### Вопрос 6.2: Level Order Traversal (BFS)

```java
public List<List<Integer>> levelOrder(TreeNode root) {
    List<List<Integer>> result = new ArrayList<>();
    if (root == null) return result;
    Queue<TreeNode> queue = new LinkedList<>();
    queue.offer(root);
    while (!queue.isEmpty()) {
        int size = queue.size();
        List<Integer> level = new ArrayList<>();
        for (int i = 0; i < size; i++) {
            TreeNode node = queue.poll();
            level.add(node.val);
            if (node.left != null) queue.offer(node.left);
            if (node.right != null) queue.offer(node.right);
        }
        result.add(level);
    }
    return result;
}
// Time: O(n), Space: O(w) где w — максимальная ширина уровня
```

### Вопрос 6.3: Maximum Depth of Binary Tree

```java
public int maxDepth(TreeNode root) {
    if (root == null) return 0;
    return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}
// Time: O(n), Space: O(h)
```

### Вопрос 6.4: Validate BST

```java
public boolean isValidBST(TreeNode root) {
    return validate(root, Long.MIN_VALUE, Long.MAX_VALUE);
}
private boolean validate(TreeNode node, long min, long max) {
    if (node == null) return true;
    if (node.val <= min || node.val >= max) return false;
    return validate(node.left, min, node.val) && validate(node.right, node.val, max);
}
// Time: O(n), Space: O(h)
// Типичная ошибка: проверять только node.left < node < node.right,
// не учитывая глобальные ограничения
```

### Вопрос 6.5: Lowest Common Ancestor (LCA)

```java
public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
    if (root == null || root == p || root == q) return root;
    TreeNode left  = lowestCommonAncestor(root.left,  p, q);
    TreeNode right = lowestCommonAncestor(root.right, p, q);
    if (left != null && right != null) return root; // p и q в разных поддеревьях
    return left != null ? left : right;
}
// Time: O(n), Space: O(h)
```

### Вопрос 6.6: Serialize and Deserialize Binary Tree

```java
public String serialize(TreeNode root) {
    if (root == null) return "null";
    return root.val + "," + serialize(root.left) + "," + serialize(root.right);
}

public TreeNode deserialize(String data) {
    Queue<String> queue = new LinkedList<>(Arrays.asList(data.split(",")));
    return buildTree(queue);
}
private TreeNode buildTree(Queue<String> q) {
    String val = q.poll();
    if ("null".equals(val)) return null;
    TreeNode node = new TreeNode(Integer.parseInt(val));
    node.left  = buildTree(q);
    node.right = buildTree(q);
    return node;
}
// Time: O(n), Space: O(n)
```

### Вопрос 6.7: Binary Tree Maximum Path Sum

```java
int maxSum = Integer.MIN_VALUE;
public int maxPathSum(TreeNode root) {
    dfs(root);
    return maxSum;
}
private int dfs(TreeNode node) {
    if (node == null) return 0;
    int left  = Math.max(0, dfs(node.left));
    int right = Math.max(0, dfs(node.right));
    maxSum = Math.max(maxSum, node.val + left + right); // путь через текущий узел
    return node.val + Math.max(left, right); // возвращаем только одну ветвь
}
// Time: O(n), Space: O(h)
```

---

## 7. КУЧИ / PRIORITY QUEUE

### Теория

- Min-Heap: родитель ≤ детей; `PriorityQueue` в Java по умолчанию min-heap.
- Max-Heap: `PriorityQueue<>(Collections.reverseOrder())`.
- Insert/delete: O(log n). Peek (min/max): O(1).

### Вопрос 7.1: Kth Largest Element

```java
public int findKthLargest(int[] nums, int k) {
    PriorityQueue<Integer> minHeap = new PriorityQueue<>();
    for (int num : nums) {
        minHeap.offer(num);
        if (minHeap.size() > k) minHeap.poll(); // убираем самый маленький
    }
    return minHeap.peek(); // k-й по величине
}
// Time: O(n log k), Space: O(k)
// Альтернатива: QuickSelect — O(n) среднее, O(n²) worst case
```

### Вопрос 7.2: Merge K Sorted Lists

```java
public ListNode mergeKLists(ListNode[] lists) {
    PriorityQueue<ListNode> heap = new PriorityQueue<>(Comparator.comparingInt(n -> n.val));
    for (ListNode node : lists) if (node != null) heap.offer(node);
    ListNode dummy = new ListNode(0), curr = dummy;
    while (!heap.isEmpty()) {
        curr.next = heap.poll();
        curr = curr.next;
        if (curr.next != null) heap.offer(curr.next);
    }
    return dummy.next;
}
// Time: O(N log k) где N — всего узлов, k — число списков, Space: O(k)
```

### Вопрос 7.3: Find Median from Data Stream

```java
class MedianFinder {
    PriorityQueue<Integer> low  = new PriorityQueue<>(Collections.reverseOrder()); // max-heap
    PriorityQueue<Integer> high = new PriorityQueue<>(); // min-heap

    public void addNum(int num) {
        low.offer(num);
        high.offer(low.poll());
        if (low.size() < high.size()) low.offer(high.poll());
    }

    public double findMedian() {
        return low.size() > high.size() ? low.peek() : (low.peek() + high.peek()) / 2.0;
    }
}
// Time: O(log n) per addNum, O(1) per findMedian, Space: O(n)
```

---

## 8. ГРАФЫ

### Теория: представления

```
Список смежности: Map<Integer, List<Integer>> — O(V+E) память, эффективен для разреженных графов
Матрица смежности: int[][] — O(V²) память, быстрая проверка наличия ребра O(1)
```

### Вопрос 8.1: Number of Islands (DFS)

```java
public int numIslands(char[][] grid) {
    int count = 0;
    for (int i = 0; i < grid.length; i++) {
        for (int j = 0; j < grid[0].length; j++) {
            if (grid[i][j] == '1') { dfs(grid, i, j); count++; }
        }
    }
    return count;
}
private void dfs(char[][] grid, int i, int j) {
    if (i < 0 || i >= grid.length || j < 0 || j >= grid[0].length || grid[i][j] != '1') return;
    grid[i][j] = '0'; // помечаем посещённым
    dfs(grid, i+1, j); dfs(grid, i-1, j);
    dfs(grid, i, j+1); dfs(grid, i, j-1);
}
// Time: O(m*n), Space: O(m*n) в худшем (стек рекурсии)
```

### Вопрос 8.2: Топологическая сортировка (Kahn's Algorithm / BFS)

```java
public int[] topologicalSort(int numCourses, int[][] prerequisites) {
    List<List<Integer>> adj = new ArrayList<>();
    int[] inDegree = new int[numCourses];
    for (int i = 0; i < numCourses; i++) adj.add(new ArrayList<>());
    for (int[] pre : prerequisites) {
        adj.get(pre[1]).add(pre[0]);
        inDegree[pre[0]]++;
    }
    Queue<Integer> queue = new LinkedList<>();
    for (int i = 0; i < numCourses; i++) if (inDegree[i] == 0) queue.offer(i);
    int[] order = new int[numCourses];
    int idx = 0;
    while (!queue.isEmpty()) {
        int node = queue.poll();
        order[idx++] = node;
        for (int neighbor : adj.get(node)) {
            if (--inDegree[neighbor] == 0) queue.offer(neighbor);
        }
    }
    return idx == numCourses ? order : new int[]{}; // пустой — цикл обнаружен
}
// Time: O(V+E), Space: O(V+E)
```

### Вопрос 8.3: Dijkstra's Algorithm (кратчайший путь)

```java
public int[] dijkstra(int n, int[][] edges, int src) {
    List<int[]>[] adj = new List[n];
    for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
    for (int[] e : edges) {
        adj[e[0]].add(new int[]{e[1], e[2]});
        adj[e[1]].add(new int[]{e[0], e[2]});
    }
    int[] dist = new int[n];
    Arrays.fill(dist, Integer.MAX_VALUE);
    dist[src] = 0;
    PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[0]));
    pq.offer(new int[]{0, src});
    while (!pq.isEmpty()) {
        int[] curr = pq.poll();
        int d = curr[0], u = curr[1];
        if (d > dist[u]) continue; // устаревшая запись
        for (int[] neighbor : adj[u]) {
            int v = neighbor[0], w = neighbor[1];
            if (dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                pq.offer(new int[]{dist[v], v});
            }
        }
    }
    return dist;
}
// Time: O((V+E) log V), Space: O(V+E)
// Важно: Dijkstra не работает с отрицательными весами — используй Bellman-Ford
```

### Вопрос 8.4: Union-Find (Disjoint Set Union)

```java
class UnionFind {
    int[] parent, rank;

    UnionFind(int n) {
        parent = new int[n];
        rank = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
    }

    int find(int x) {
        if (parent[x] != x) parent[x] = find(parent[x]); // path compression
        return parent[x];
    }

    boolean union(int x, int y) {
        int px = find(x), py = find(y);
        if (px == py) return false; // уже в одном множестве
        if (rank[px] < rank[py]) { int tmp = px; px = py; py = tmp; }
        parent[py] = px;
        if (rank[px] == rank[py]) rank[px]++;
        return true;
    }
}
// Time: O(α(n)) ≈ O(1) amortized с path compression + union by rank
// Применение: обнаружение циклов, MST (Kruskal), количество связных компонент
```

### Вопрос 8.5: Обнаружение циклов в ориентированном графе (DFS)

```java
public boolean hasCycle(int n, int[][] edges) {
    List<List<Integer>> adj = new ArrayList<>();
    for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
    for (int[] e : edges) adj.get(e[0]).add(e[1]);

    // 0 = не посещён, 1 = в текущем пути (серый), 2 = полностью обработан (чёрный)
    int[] color = new int[n];
    for (int i = 0; i < n; i++) {
        if (color[i] == 0 && dfs(adj, color, i)) return true;
    }
    return false;
}
private boolean dfs(List<List<Integer>> adj, int[] color, int u) {
    color[u] = 1;
    for (int v : adj.get(u)) {
        if (color[v] == 1) return true;  // back edge → цикл
        if (color[v] == 0 && dfs(adj, color, v)) return true;
    }
    color[u] = 2;
    return false;
}
// Time: O(V+E), Space: O(V)
```

---

## 9. РЕКУРСИЯ И BACKTRACKING

### Принцип backtracking

```
backtrack(state):
    if goal(state): record solution; return
    for each choice in choices(state):
        make choice
        backtrack(new state)
        undo choice  ← КЛЮЧЕВОЙ ШАГ
```

### Вопрос 9.1: Permutations

```java
public List<List<Integer>> permute(int[] nums) {
    List<List<Integer>> result = new ArrayList<>();
    backtrack(nums, new ArrayList<>(), new boolean[nums.length], result);
    return result;
}
private void backtrack(int[] nums, List<Integer> current, boolean[] used, List<List<Integer>> result) {
    if (current.size() == nums.length) { result.add(new ArrayList<>(current)); return; }
    for (int i = 0; i < nums.length; i++) {
        if (used[i]) continue;
        used[i] = true;
        current.add(nums[i]);
        backtrack(nums, current, used, result);
        current.remove(current.size() - 1);
        used[i] = false;
    }
}
// Time: O(n! * n), Space: O(n)
```

### Вопрос 9.2: Subsets

```java
public List<List<Integer>> subsets(int[] nums) {
    List<List<Integer>> result = new ArrayList<>();
    backtrack(nums, 0, new ArrayList<>(), result);
    return result;
}
private void backtrack(int[] nums, int start, List<Integer> current, List<List<Integer>> result) {
    result.add(new ArrayList<>(current));
    for (int i = start; i < nums.length; i++) {
        current.add(nums[i]);
        backtrack(nums, i + 1, current, result);
        current.remove(current.size() - 1);
    }
}
// Time: O(2^n * n), Space: O(n)
```

### Вопрос 9.3: N-Queens

```java
public List<List<String>> solveNQueens(int n) {
    List<List<String>> result = new ArrayList<>();
    int[] queens = new int[n]; // queens[i] = col of queen in row i
    Arrays.fill(queens, -1);
    Set<Integer> cols = new HashSet<>(), diag1 = new HashSet<>(), diag2 = new HashSet<>();
    backtrack(n, 0, queens, cols, diag1, diag2, result);
    return result;
}
private void backtrack(int n, int row, int[] queens,
        Set<Integer> cols, Set<Integer> diag1, Set<Integer> diag2, List<List<String>> result) {
    if (row == n) { result.add(buildBoard(queens, n)); return; }
    for (int col = 0; col < n; col++) {
        if (cols.contains(col) || diag1.contains(row - col) || diag2.contains(row + col)) continue;
        queens[row] = col;
        cols.add(col); diag1.add(row - col); diag2.add(row + col);
        backtrack(n, row + 1, queens, cols, diag1, diag2, result);
        queens[row] = -1;
        cols.remove(col); diag1.remove(row - col); diag2.remove(row + col);
    }
}
// Time: O(n!), Space: O(n)
```

### Вопрос 9.4: Word Search (2D grid)

```java
public boolean exist(char[][] board, String word) {
    int m = board.length, n = board[0].length;
    for (int i = 0; i < m; i++)
        for (int j = 0; j < n; j++)
            if (dfs(board, word, i, j, 0)) return true;
    return false;
}
private boolean dfs(char[][] board, String word, int i, int j, int k) {
    if (k == word.length()) return true;
    if (i < 0 || i >= board.length || j < 0 || j >= board[0].length || board[i][j] != word.charAt(k)) return false;
    char tmp = board[i][j];
    board[i][j] = '#'; // помечаем посещённым
    boolean found = dfs(board, word, i+1, j, k+1) || dfs(board, word, i-1, j, k+1)
                 || dfs(board, word, i, j+1, k+1) || dfs(board, word, i, j-1, k+1);
    board[i][j] = tmp; // восстанавливаем
    return found;
}
// Time: O(m*n*4^L) где L — длина слова, Space: O(L)
```

---

## 10. ДИНАМИЧЕСКОЕ ПРОГРАММИРОВАНИЕ

### Как распознать задачу на DP

```
Признаки DP:
1. Задача просит оптимум (min/max) или подсчёт способов
2. Содержит "overlapping subproblems" — одни и те же подзадачи решаются многократно
3. Имеет "optimal substructure" — решение складывается из оптимальных решений подзадач
4. Ключевые слова: "количество способов", "минимальная стоимость", "максимальная прибыль",
   "можно ли", "сколько путей"

Шаблон решения:
1. Определи состояние dp[i] или dp[i][j]
2. Запиши рекуррентное соотношение
3. Определи базовые случаи
4. Определи порядок вычисления
5. Ответ находится в dp[n] или max(dp)
```

### Мемоизация vs Табуляция

```
Мемоизация (top-down):  рекурсия + кэш (HashMap/массив)
  + Естественная, вычисляет только нужные состояния
  - Накладные расходы на рекурсию, риск stack overflow

Табуляция (bottom-up): итерационное заполнение таблицы
  + Без рекурсии, часто быстрее, нет stack overflow
  - Требует правильного порядка заполнения
```

### Вопрос 10.1: Fibonacci (мемоизация)

```java
Map<Integer, Long> memo = new HashMap<>();
public long fib(int n) {
    if (n <= 1) return n;
    if (memo.containsKey(n)) return memo.get(n);
    long result = fib(n-1) + fib(n-2);
    memo.put(n, result);
    return result;
}
// Time: O(n), Space: O(n)
// Без мемоизации: O(2^n) — классический пример overlapping subproblems
```

### Вопрос 10.2: Coin Change (минимальное количество монет)

```java
public int coinChange(int[] coins, int amount) {
    int[] dp = new int[amount + 1];
    Arrays.fill(dp, amount + 1); // инициализируем "бесконечностью"
    dp[0] = 0;
    for (int i = 1; i <= amount; i++) {
        for (int coin : coins) {
            if (coin <= i) dp[i] = Math.min(dp[i], dp[i - coin] + 1);
        }
    }
    return dp[amount] > amount ? -1 : dp[amount];
}
// Time: O(amount * n), Space: O(amount)
// dp[i] = минимальное число монет для суммы i
```

### Вопрос 10.3: 0/1 Knapsack

```java
public int knapsack(int[] weights, int[] values, int capacity) {
    int n = weights.length;
    int[][] dp = new int[n+1][capacity+1];
    for (int i = 1; i <= n; i++) {
        for (int w = 0; w <= capacity; w++) {
            dp[i][w] = dp[i-1][w]; // не берём предмет i
            if (weights[i-1] <= w) {
                dp[i][w] = Math.max(dp[i][w], dp[i-1][w - weights[i-1]] + values[i-1]);
            }
        }
    }
    return dp[n][capacity];
}
// Time: O(n * capacity), Space: O(n * capacity)
// Оптимизация пространства: можно свести к O(capacity) идя справа налево
```

### Вопрос 10.4: Longest Common Subsequence (LCS)

```java
public int longestCommonSubsequence(String text1, String text2) {
    int m = text1.length(), n = text2.length();
    int[][] dp = new int[m+1][n+1];
    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (text1.charAt(i-1) == text2.charAt(j-1))
                dp[i][j] = dp[i-1][j-1] + 1;
            else
                dp[i][j] = Math.max(dp[i-1][j], dp[i][j-1]);
        }
    }
    return dp[m][n];
}
// Time: O(m*n), Space: O(m*n)
```

### Вопрос 10.5: Edit Distance (Levenshtein)

```java
public int minDistance(String word1, String word2) {
    int m = word1.length(), n = word2.length();
    int[][] dp = new int[m+1][n+1];
    for (int i = 0; i <= m; i++) dp[i][0] = i;
    for (int j = 0; j <= n; j++) dp[0][j] = j;
    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (word1.charAt(i-1) == word2.charAt(j-1))
                dp[i][j] = dp[i-1][j-1];
            else
                dp[i][j] = 1 + Math.min(dp[i-1][j-1], Math.min(dp[i-1][j], dp[i][j-1]));
            //                         замена              удаление     вставка
        }
    }
    return dp[m][n];
}
// Time: O(m*n), Space: O(m*n)
```

### Вопрос 10.6: Longest Increasing Subsequence (LIS)

```java
// O(n²) решение
public int lengthOfLIS(int[] nums) {
    int n = nums.length;
    int[] dp = new int[n];
    Arrays.fill(dp, 1);
    int max = 1;
    for (int i = 1; i < n; i++) {
        for (int j = 0; j < i; j++) {
            if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
        }
        max = Math.max(max, dp[i]);
    }
    return max;
}

// O(n log n) решение с patience sort
public int lengthOfLIS_nlogn(int[] nums) {
    List<Integer> tails = new ArrayList<>();
    for (int num : nums) {
        int pos = Collections.binarySearch(tails, num);
        if (pos < 0) pos = -(pos + 1);
        if (pos == tails.size()) tails.add(num);
        else tails.set(pos, num);
    }
    return tails.size();
}
```

### Вопрос 10.7: House Robber

```java
public int rob(int[] nums) {
    if (nums.length == 1) return nums[0];
    int prev2 = 0, prev1 = 0;
    for (int num : nums) {
        int curr = Math.max(prev1, prev2 + num);
        prev2 = prev1;
        prev1 = curr;
    }
    return prev1;
}
// Time: O(n), Space: O(1) — оптимизировано от O(n)
```

### Вопрос 10.8: Unique Paths (dp на сетке)

```java
public int uniquePaths(int m, int n) {
    int[] dp = new int[n];
    Arrays.fill(dp, 1);
    for (int i = 1; i < m; i++) {
        for (int j = 1; j < n; j++) {
            dp[j] += dp[j-1];
        }
    }
    return dp[n-1];
}
// Time: O(m*n), Space: O(n)
```

---

## 11. СОРТИРОВКИ И БИНАРНЫЙ ПОИСК

### Quicksort

```java
void quickSort(int[] arr, int lo, int hi) {
    if (lo >= hi) return;
    int p = partition(arr, lo, hi);
    quickSort(arr, lo, p - 1);
    quickSort(arr, p + 1, hi);
}
int partition(int[] arr, int lo, int hi) {
    int pivot = arr[hi], i = lo;
    for (int j = lo; j < hi; j++) {
        if (arr[j] <= pivot) { int tmp = arr[i]; arr[i++] = arr[j]; arr[j] = tmp; }
    }
    int tmp = arr[i]; arr[i] = arr[hi]; arr[hi] = tmp;
    return i;
}
// Time: O(n log n) average, O(n²) worst (уже отсортированный), Space: O(log n) стек
// Улучшение: random pivot, 3-way partition для дублей
```

### Merge Sort

```java
void mergeSort(int[] arr, int lo, int hi) {
    if (lo >= hi) return;
    int mid = lo + (hi - lo) / 2;
    mergeSort(arr, lo, mid);
    mergeSort(arr, mid + 1, hi);
    merge(arr, lo, mid, hi);
}
void merge(int[] arr, int lo, int mid, int hi) {
    int[] tmp = Arrays.copyOfRange(arr, lo, hi + 1);
    int i = 0, j = mid - lo + 1, k = lo;
    while (i <= mid - lo && j <= hi - lo) {
        arr[k++] = (tmp[i] <= tmp[j]) ? tmp[i++] : tmp[j++];
    }
    while (i <= mid - lo) arr[k++] = tmp[i++];
    while (j <= hi - lo)  arr[k++] = tmp[j++];
}
// Time: O(n log n) всегда, Space: O(n) — стабильная сортировка
```

### Бинарный поиск и вариации

```java
// Классика: найти элемент
int binarySearch(int[] arr, int target) {
    int lo = 0, hi = arr.length - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2; // избегаем переполнения
        if (arr[mid] == target) return mid;
        else if (arr[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

// Найти левую границу (first occurrence)
int lowerBound(int[] arr, int target) {
    int lo = 0, hi = arr.length;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (arr[mid] < target) lo = mid + 1;
        else hi = mid;
    }
    return lo; // первая позиция >= target
}

// Найти правую границу (last occurrence + 1)
int upperBound(int[] arr, int target) {
    int lo = 0, hi = arr.length;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (arr[mid] <= target) lo = mid + 1;
        else hi = mid;
    }
    return lo; // первая позиция > target
}
```

**Вопрос 11.1: Search in Rotated Sorted Array**

```java
public int search(int[] nums, int target) {
    int lo = 0, hi = nums.length - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (nums[mid] == target) return mid;
        if (nums[lo] <= nums[mid]) { // левая половина отсортирована
            if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
            else lo = mid + 1;
        } else { // правая половина отсортирована
            if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
            else hi = mid - 1;
        }
    }
    return -1;
}
// Time: O(log n), Space: O(1)
```

**Вопрос 11.2: Find Minimum in Rotated Sorted Array**

```java
public int findMin(int[] nums) {
    int lo = 0, hi = nums.length - 1;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (nums[mid] > nums[hi]) lo = mid + 1; // минимум в правой части
        else hi = mid;                            // минимум в левой части (включая mid)
    }
    return nums[lo];
}
// Time: O(log n), Space: O(1)
```

---

## 12. ЖАДНЫЕ АЛГОРИТМЫ И BIT MANIPULATION

### Жадные алгоритмы

**Вопрос 12.1: Jump Game**

```java
public boolean canJump(int[] nums) {
    int maxReach = 0;
    for (int i = 0; i < nums.length; i++) {
        if (i > maxReach) return false;
        maxReach = Math.max(maxReach, i + nums[i]);
    }
    return true;
}
// Time: O(n), Space: O(1)
```

**Вопрос 12.2: Meeting Rooms II (минимум залов)**

```java
public int minMeetingRooms(int[][] intervals) {
    Arrays.sort(intervals, (a, b) -> a[0] - b[0]);
    PriorityQueue<Integer> endTimes = new PriorityQueue<>();
    for (int[] interval : intervals) {
        if (!endTimes.isEmpty() && endTimes.peek() <= interval[0])
            endTimes.poll(); // освобождаем зал
        endTimes.offer(interval[1]);
    }
    return endTimes.size();
}
// Time: O(n log n), Space: O(n)
```

**Вопрос 12.3: Gas Station**

```java
public int canCompleteCircuit(int[] gas, int[] cost) {
    int totalGas = 0, currentGas = 0, startStation = 0;
    for (int i = 0; i < gas.length; i++) {
        totalGas += gas[i] - cost[i];
        currentGas += gas[i] - cost[i];
        if (currentGas < 0) { startStation = i + 1; currentGas = 0; }
    }
    return totalGas >= 0 ? startStation : -1;
}
// Time: O(n), Space: O(1)
// Ключевой инсайт: если суммарный газ >= 0, решение существует и это greedy даёт его
```

### Bit Manipulation

```java
// Основные операции
x & 1           // проверить чётность (0 — чётное)
x >> 1          // деление на 2
x << 1          // умножение на 2
x & (x - 1)    // убрать младший установленный бит
x & (-x)        // получить младший установленный бит (lowest set bit)
x ^ x = 0      // XOR с собой даёт 0
x ^ 0 = x      // XOR с нулём даёт x
~x + 1 = -x    // дополнение до двух
```

**Вопрос 12.4: Single Number**

```java
public int singleNumber(int[] nums) {
    int result = 0;
    for (int num : nums) result ^= num; // все дубли уничтожают друг друга
    return result;
}
// Time: O(n), Space: O(1)
```

**Вопрос 12.5: Count Bits (количество единиц)**

```java
public int hammingWeight(int n) {
    int count = 0;
    while (n != 0) { count++; n &= (n - 1); } // убираем младший бит
    return count;
}
// Time: O(k) где k — число единичных битов, Space: O(1)
```

**Вопрос 12.6: Reverse Bits**

```java
public int reverseBits(int n) {
    int result = 0;
    for (int i = 0; i < 32; i++) {
        result = (result << 1) | (n & 1);
        n >>= 1;
    }
    return result;
}
```

---

---

# ЧАСТЬ 2. BEHAVIORAL И LEADERSHIP

---

## 1. МЕТОД STAR — ОБЪЯСНЕНИЕ И ШАБЛОН

**STAR = Situation → Task → Action → Result**

```
S — Situation: Контекст. Где, когда, что за проект/команда?
    "Я работал в компании X, команда из 8 человек, Q3 2023..."

T — Task: Твоя конкретная роль/задача. Что было твоей ответственностью?
    "Мне было поручено / я взял на себя..."

A — Action: Что КОНКРЕТНО ты сделал? Твои решения, шаги, почему именно такой путь?
    Используй "Я сделал", не "Мы сделали" — интервьюер оценивает тебя
    Это самая важная часть — 60-70% ответа

R — Result: Измеримый результат. Цифры, метрики, влияние на бизнес.
    "В итоге latency снизился на 40%, TTM сократился на 2 недели..."
    + "Чему я научился / что бы сделал иначе"
```

**Частые ошибки:**
- Говорить "мы" вместо "я"
- Нет конкретики в Action — "я поговорил с командой" (что именно сказал?)
- Нет числовых результатов
- Слишком длинный Situation, мало Action
- Забыть "уроки"

**Шаблон ответа для Senior/Architect:**
```
"В [компания/проект], [год], наша команда столкнулась с [проблема]. 
Моя роль была [конкретная роль]. 
Я проанализировал [что] и принял решение [что именно]. 
Я также [дополнительные действия]. 
В результате [метрики]. 
Это научило меня [вывод]."
```

---

## 2. ТИПОВЫЕ ВОПРОСЫ И ЭТАЛОННЫЕ ОТВЕТЫ

---

### Вопрос B-1: "Расскажи о сложном техническом решении, которое ты принял"

**Что хочет услышать интервьюер:**
- Умение анализировать trade-offs, не просто реализовывать
- Системное мышление (не только код, но и impact)
- Ownership — сам нашёл проблему или ждал задачи?
- Как коммуницировал с заинтересованными сторонами

**Структура ответа (STAR):**

```
S: "В [компания], мы имели монолитный сервис обработки заказов, 
    который при пиковых нагрузках давал timeout каждые 5 минут. 
    Это приводило к потере ~3% транзакций и жалобам пользователей."

T: "Как tech lead команды из 4 разработчиков, я взял на себя 
    ответственность за архитектурное решение этой проблемы."

A: "Я начал с профилирования: обнаружил, что 80% времени тратится 
    на синхронные вызовы к сервису нотификаций. 
    Проанализировал три варианта:
    1) Вертикальное масштабирование — быстро, но дорого и не решает корень
    2) Выделение notification service + async (Kafka) — правильно, но 3 месяца
    3) Circuit breaker + булевый флаг timeout — компромисс, 2 недели
    
    Я выбрал вариант 3 как первый шаг, обосновал его перед stakeholders: 
    это снимет боль за 2 недели, а параллельно мы начнём event-driven migration.
    Я написал ADR (Architecture Decision Record), получил согласование."

R: "Через 2 недели timeout'ы снизились с 3% до 0.1%. 
    Параллельно мы реализовали event-driven архитектуру за 2.5 месяца.
    Итог: p99 latency упал с 8s до 1.2s, жалобы исчезли.
    Урок: иногда временное решение снижает давление и даёт время 
    для правильного долгосрочного."
```

---

### Вопрос B-2: "Расскажи о конфликте в команде и как ты его разрешил"

**Что хочет услышать интервьюер:**
- Зрелость и эмоциональный интеллект
- Умение слушать разные точки зрения
- Достижение результата, а не "выигрыш" в споре
- Избегание ad hominem, фокус на проблеме

**Структура ответа:**

```
S: "В ходе проекта миграции на микросервисы, у нас с коллегой X 
    (senior developer) возникли разногласия по выбору inter-service 
    communication: я предлагал gRPC, он настаивал на REST."

T: "Нам нужно было принять решение за неделю — дедлайн проекта поджимал."

A: "Вместо того чтобы спорить на митинге (что уже начиналось), 
    я предложил: давай каждый напишет one-pager с pros/cons + 
    сравним по конкретным критериям нашего сценария.
    
    Я составил матрицу: latency, типизация контракта, поддержка в командах, 
    debugging, ecosystem.
    
    Оказалось, что для internal services gRPC лучше по latency и типизации,
    но для public API нашего сервиса REST предпочтительнее (простота интеграции).
    
    Я предложил гибридное решение: gRPC для internal, REST для external.
    Организовал встречу с архитектором для третьего мнения."

R: "Архитектор поддержал гибридный подход. Коллега X согласился — 
    данные убедили его. Мы реализовали оба варианта. 
    Отношения с коллегой улучшились — он увидел что я не 'продавливаю' 
    своё мнение, а ищу лучшее решение.
    
    Урок: технические споры должны разрешаться данными и критериями, 
    не авторитетом."
```

---

### Вопрос B-3: "Расскажи о своём провале / крупной ошибке"

**Что хочет услышать интервьюер:**
- Честность и самосознание (не перекладывать вину)
- Что ты извлёк из ситуации
- Что изменил в своей практике после
- Системное мышление: не только "моя ошибка", но и "как процесс мог её предотвратить"

**Красные флаги:** выбрать "ошибку" которая на самом деле достижение ("я слишком много работал"). Говорить что виноваты другие.

**Структура ответа:**

```
S: "В 2022 году я выкатил изменение в production без полноценного 
    нагрузочного тестирования. Сервис упал через 20 минут после деплоя 
    под реальной нагрузкой, мы были down 45 минут."

T: "Я был ответственным за деплой этого изменения."

A: "В момент инцидента: я быстро сделал rollback, организовал war room, 
    через 45 минут сервис работал. 
    
    Post-mortem: я провёл его честно. Корневая причина — я пропустил 
    нагрузочное тестирование под предлогом 'мы торопились к дедлайну'. 
    Это было моим решением, и это было неправильно.
    
    Что изменил: написал checklist деплоя с обязательным пунктом 
    'load test passed'. Ввёл canary deployment для всех критичных изменений. 
    Добавил автоматические load tests в CI/CD pipeline."

R: "За следующие 12 месяцев — 0 production incidents от этой причины.
    
    Урок: дедлайны не оправдывают пропуск safety checks. 
    Правильно было сказать менеджеру: 'мы можем выкатить вовремя, 
    но тогда без нагрузочного теста — это риск'. Пусть бизнес решает 
    осознанно."
```

---

### Вопрос B-4: "Как ты принимал архитектурное решение с trade-offs?"

**Что хочет услышать интервьюер:**
- Структурированный подход к принятию решений
- Понимание что perfect solution не существует
- Умение документировать решения (ADR)
- Вовлечение stakeholders

**Структура ответа:**

```
S: "Нам нужно было выбрать storage решение для нашего event-sourcing 
    сервиса: ожидаемый объём — 50M событий в день, требования к 
    retention — 7 лет."

T: "Я возглавил техническое исследование и должен был представить 
    рекомендацию CTO и product team."

A: "Я определил критерии: write throughput, read latency для analytics, 
    стоимость хранения, поддержка команды, operational complexity.
    
    Оценивал 4 варианта: PostgreSQL, Cassandra, Apache Kafka (как storage), EventStoreDB.
    
    Trade-offs:
    - PostgreSQL: знакомый, но не масштабируется до нашего throughput
    - Cassandra: отличный write throughput, но сложная операционка, нет у нас экспертизы
    - Kafka: не предназначен для long-term storage, retention дорогой
    - EventStoreDB: спроектирован для event-sourcing, умеренная сложность
    
    Я выбрал EventStoreDB + S3 для cold archiving (>1 year).
    Написал ADR с обоснованием, провёл RFC (Request for Comments) — 
    собрал фидбек от 5 разработчиков, скорректировал решение."

R: "Команда приняла решение. Через 6 месяцев — write throughput 
    60K events/sec, p99 read latency 12ms. Стоимость хранения на 40% 
    ниже чем PostgreSQL альтернатива.
    
    Урок: ADR + RFC — это не бюрократия, это способ принять лучшее 
    решение коллективно и задокументировать 'почему'."
```

---

### Вопрос B-5: "Как ты влиял на решения без формальной власти?"

**Что хочет услышать интервьюер:**
- Влияние через данные, убеждение, коалиции — не через иерархию
- Умение "продавать" идеи технически и нетехнически
- Терпение и стратегическое мышление

**Структура ответа:**

```
S: "Я видел что наш процесс code review занимает в среднем 3 дня, 
    блокируя доставку фич. Я не был tech lead, просто senior developer."

T: "Мне хотелось изменить культуру code review, но у меня не было 
    формальных полномочий назначать процессы."

A: "Я начал с данных: вытащил метрики из GitLab за 3 месяца, 
    построил гистограмму времени review. Показал что 70% PR'ов 
    ждут первого ревью >24 часов.
    
    Затем провёл неформальные 1:1 разговоры с коллегами — 
    выяснил причины: 'не знаю когда смотреть PR', 
    'не хочу прерывать flow'.
    
    Предложил решение (не навязывал): daily 'review hour' 9:00-10:00, 
    автоматический slack-бот с напоминаниями о старых PR.
    Провёл пилот на нашей команде 2 недели."

R: "Среднее время review упало с 3 дней до 6 часов. 
    Tech lead увидел результаты и распространил практику на весь отдел.
    
    Урок: изменения принимаются легче когда ты показываешь данные, 
    предлагаешь пилот (без риска для других) и даёшь людям самим 
    'открыть' решение."
```

---

### Вопрос B-6: "Расскажи об опыте менторства"

**Что хочет услышать интервьюер:**
- Инвестиция в других, не только в себя
- Конкретные методы (не "я помогал")
- Результат для менти и для команды

**Структура ответа:**

```
S: "К нам пришёл Junior developer, Антон. Хороший потенциал, 
    но не понимал production-grade code quality: PR'ы с 200+ файлов, 
    нет тестов, непонятные коммиты."

T: "Я взял его как mentee на 6 месяцев."

A: "Я выстроил structured подход:
    1) Еженедельные 1:1 (30 мин) — не просто status update, 
       а конкретная тема: эту неделю — тестирование, следующую — Git workflow
    2) Код-ревью как обучение: не просто 'это неправильно' а 'почему так 
       лучше' + ссылки на литературу
    3) Дал Антону ownership маленького сервиса — с поддержкой, 
       но он principal engineer этого компонента
    4) Пара-программирование раз в неделю — он видит как я думаю"

R: "Через 6 месяцев Антон самостоятельно провёл технический дизайн, 
    его PR'ы стали образцовыми. Через год он сам стал ментором для 
    новых джунов. 
    
    Для меня: я сам лучше разобрался в том, что объяснял — 
    'best way to learn is to teach'."
```

---

### Вопрос B-7: "Как ты договариваешься о технических компромиссах с продуктом/бизнесом?"

**Что хочет услышать интервьюер:**
- Понимание бизнес-контекста (не только технические идеалы)
- Умение переводить технический долг в бизнес-риски
- Умение находить win-win

**Структура ответа:**

```
S: "Product manager хотел выкатить фичу через 2 недели. 
    Я видел что без правильной архитектуры это создаст технический долг, 
    который замедлит нас на 3-6 месяцев."

T: "Нужно было или договориться об объёме, или принять риски осознанно."

A: "Я не пришёл с 'нет, так нельзя'. 
    Я подготовил 3 варианта с явными trade-offs:
    
    Вариант 1: 2 недели, 'quick and dirty' — выполним дедлайн, 
    но следующие 2 спринта уйдут на рефакторинг
    
    Вариант 2: 3.5 недели, правильная архитектура — небольшая задержка, 
    без долга
    
    Вариант 3: 2 недели с scope reduction — выкатываем MVP без X и Y 
    фич, остальное в следующей итерации
    
    PM выбрал вариант 3 — ему нужна была конкретная дата для 
    маркетингового анонса. Мы согласились что X и Y войдут в 
    следующий sprint с правильной архитектурой."

R: "Фича вышла в срок. X и Y добавлены через 2 недели. 
    Никакого критического долга.
    
    Урок: бизнес почти никогда не хочет технического долга намеренно. 
    Если показать стоимость долга в понятных единицах (время, деньги, 
    риск), переговоры становятся конструктивными."
```

---

### Вопрос B-8: "Как ты работаешь с дедлайнами и приоритизацией?"

```
S: "У нас был квартал с одновременно: срочный security patch (требование 
    compliance), migration на новую infra, и новая feature для крупного клиента."

T: "Как tech lead, мне нужно было расставить приоритеты и распределить ресурсы."

A: "Использовал ICE / MoSCoW:
    - Security patch: Must Have (compliance deadline юридически обязателен) → P0
    - Feature для клиента: Should Have (контрактное обязательство) → P1  
    - Infra migration: Could Have (важно, но нет внешнего дедлайна) → P2
    
    Я честно сказал команде: infra migration откладывается на Q2. 
    Объяснил почему — не просто 'бизнес так решил', а логику.
    
    Для feature: разбил на deliverables, согласовал с клиентом 
    промежуточный milestone."

R: "Security patch — в срок. Feature — в срок (клиент доволен). 
    Infra migration — в Q2 с правильной подготовкой.
    
    Урок: прозрачная приоритизация с объяснением причин вызывает 
    меньше сопротивления чем 'просто так надо'."
```

---

### Вопрос B-9: "Как ты работаешь с техническим долгом?"

**Что хочет услышать интервьюер:**
- Системный подход, не ad hoc
- Умение коммуницировать долг продукту
- Не перфекционизм ("никогда не выкатываю с долгом") и не пофигизм

**Структура ответа:**

```
S: "В нашем проекте накопился значительный технический долг: 
    устаревшие зависимости, отсутствие тестов в core модулях, 
    монолитный service с 20K строк."

T: "Я предложил системный подход к работе с долгом."

A: "Ввели три практики:
    
    1) Инвентаризация: создали Tech Debt Backlog в Jira с severity, 
       impact on velocity и estimated effort. Это позволило PM'у 
       видеть долг как реальные задачи.
    
    2) Правило 20%: каждый спринт 20% capacity резервируется для 
       tech debt. Это не negotiable, заложено в velocity команды.
    
    3) 'Boy Scout Rule' в code review: при изменении модуля — оставь 
       его чуть лучше чем нашёл. Не полный рефакторинг, но постепенно."

R: "За год: тестовое покрытие core modules выросло с 12% до 71%. 
    Монолит разбит на 4 сервиса. Velocity команды выросла на ~25% 
    (меньше time on debugging legacy code).
    
    Урок: техдолг надо делать видимым. Невидимый долг не приоритизируется 
    и растёт."
```

---

### Вопрос B-10: "Расскажи о ситуации когда ты не соглашался с руководством (Disagree and Commit)"

**Что хочет услышать интервьюер:**
- Умение отстаивать позицию с данными
- Готовность принять решение команды и полностью его поддержать
- Зрелость: "несогласие" без саботажа

**Структура ответа:**

```
S: "Руководство приняло решение использовать MongoDB для нашего 
    billing сервиса. Я считал что для financial data нужна ACID-транзакционность 
    и PostgreSQL подходит лучше."

T: "Я должен был либо убедить изменить решение, либо принять его."

A: "Я не промолчал. Подготовил письменный аргумент: 
    'Billing требует ACID — MongoDB до версии 4.0 не поддерживал 
    multi-document transactions, версия 4.0 поддерживает, но с ограничениями'.
    
    Провёл встречу с CTO — изложил риски. CTO выслушал, взвесил и 
    решил идти с MongoDB по причинам которые я не знал: другие команды 
    уже на Mongo, операционная экспертиза есть.
    
    Я принял решение полностью: на следующем командном митинге 
    я сказал 'мы идём с MongoDB, вот наш план митигации рисков...' 
    Не 'я был против, но...'"

R: "Проект реализован успешно. Мои опасения по транзакциям 
    мы митигировали через idempotency keys и компенсационные транзакции.
    
    Урок: Disagree and Commit означает что ты даёшь своё мнение честно и 
    вовремя, но после решения — полная поддержка. Публичное несогласие 
    после решения разрушает доверие."
```

---

### Вопрос B-11: "Как доносишь сложное техническое до нетехнических стейкхолдеров?"

```
S: "Нам нужно было объяснить CFO почему миграция на Kubernetes 
    стоит $200K и 6 месяцев работы команды."

T: "Я должен был подготовить и провести презентацию для CFO и VP Product."

A: "Принципы которые я использовал:
    
    1) No jargon: не 'контейнеризация и orchestration' а 
       'автоматическое управление серверами как авиадиспетчер — 
       распределяет ресурсы оптимально'
    
    2) Business language: вместо 'высокая доступность' → 
       'downtime стоит нам $15K/час, Kubernetes снижает его с 
       3 часов/месяц до 20 минут'
    
    3) Аналогии: инфраструктура как дорогая спортивная машина vs 
       rental car — иногда аренда эффективнее
    
    4) Three slides: проблема → решение → ROI. 
       Не deck на 30 слайдов."

R: "CFO одобрил бюджет. После встречи сказал: 
    'Впервые IT-команда говорила на языке бизнеса'.
    
    Урок: технические решения принимают люди с разным background. 
    Твоя задача — перевести, не упростить до неправды."
```

---

### Вопрос B-12: "Расскажи о ситуации с Ownership"

**Что хочет услышать интервьюер:**
- Ты не ждёшь что проблему решит кто-то другой
- Можешь взять ответственность за то что формально не в твоей зоне
- Доводишь до конца

```
S: "В 3 часа ночи наш monitoring показал деградацию сервиса. 
    Формально я был on-call только для своего компонента, 
    но деградировал смежный сервис другой команды."

T: "Я мог сказать 'не моё дежурство' и разбудить другого on-call'а."

A: "Я начал диагностировать сам — у меня был доступ к логам. 
    Нашёл причину за 20 минут: misconfigured rate limit после их деплоя.
    Написал им в slack с диагнозом и rollback-инструкцией.
    
    Параллельно — поднял временный circuit breaker со своей стороны 
    чтобы наши клиенты не получали errors.
    
    Разбудил их on-call только когда у меня был готов diagnosis + 
    предложение по fix — не просто 'у вас что-то сломано'."

R: "Сервис восстановлен за 35 минут. Без Ownership — 
    пока бы нашли правильного on-call, передали контекст — 
    это ещё +1-2 часа.
    
    Урок: Ownership не значит одиночество. Это значит не отпускать 
    ситуацию пока проблема не решена."
```

---

### Вопрос B-13: "Как ты масштабировал команду или процесс?"

```
S: "Наша команда выросла с 4 до 12 человек за 8 месяцев. 
    Процессы которые работали для 4 человек — broken for 12."

T: "Как tech lead, я должен был перестроить engineering процессы."

A: "Диагностика: провёл retrospective специально про процессы. 
    Обнаружил: code review bottleneck (всё шло через меня), 
    no documentation (онбординг = 3 недели), 
    unclear ownership модулей.
    
    Изменения:
    1) Ввёл модель CODEOWNERS — каждый модуль имеет 2 reviewers, 
       не один. Я больше не в CODEOWNERS по умолчанию.
    2) Создал Engineering Handbook — 20 страниц: как мы деплоим, 
       тестируем, называем вещи. Онбординг → 1 неделя.
    3) Ввёл Team Lead роли для двух подкоманд — делегирование с поддержкой.
    4) Weekly Architecture Review — 30 минут, все ключевые решения 
       обсуждаются публично."

R: "Velocity команды не упала при росте (обычно падает при scaling).
    Время онбординга: с 3 недель до 5 дней.
    
    Урок: процессы для команды 4 и команды 12 — разные системы. 
    Надо переизобретать, не масштабировать старое."
```

---

## 3. ВОПРОСЫ ДЛЯ УРОВНЯ ARCHITECT

---

### Вопрос A-1: "Как ты выстраиваешь культуру code review в команде?"

**Что хочет услышать интервьюер:**
- Системный подход к качеству кода
- Баланс между quality gates и velocity
- Умение менять культуру, не только процессы

**Эталонный ответ (каркас):**

```
Принципы которые я закладываю:

1) CODE REVIEW = LEARNING, не GATEKEEPING
   Тон: "Что думаешь о варианте X?" вместо "Это неправильно"
   Explicit labels: [nit] — minor, [must] — blocker, [question] — просто вопрос

2) БЫСТРЫЕ REVIEW (SLA)
   Договорились: первый review в течение 4 рабочих часов
   PR'ы не висят больше 24 часов — это уважение к автору

3) ЧЁТКИЕ КРИТЕРИИ что является блокером
   Блокер: security issue, breaking correctness, missing tests для critical path
   Не блокер: стиль (за это отвечает linter), субъективные предпочтения

4) AUTHOR PERSPECTIVE
   Автор объясняет в description: "Что сделано и почему именно так"
   Reviewer не должен читать телепатически

5) METRICS
   Отслеживаем: avg review time, % PR'ов с >5 comments (сигнал о проблемах)
   
6) РЕГУЛЯРНЫЙ retrospective по code review — что работает, что нет
```

---

### Вопрос A-2: "Как ты принимаешь решения в условиях неопределённости?"

**Эталонный ответ:**

```
Framework который я использую:

1) REVERSIBLE vs IRREVERSIBLE (Amazon two-way/one-way door)
   Если решение обратимо — действуй быстро с неполной информацией
   Если необратимо — инвестируй больше в анализ

2) GATHER SIGNAL FAST
   Не ждать полной информации — искать: есть ли аналог в индустрии?
   Можно ли провести spike/PoC за 1-2 дня?

3) EXPLICIT ASSUMPTIONS
   "Мы принимаем это решение предполагая X, Y, Z. 
   Если они окажутся неверными — вот наш план B"

4) TIME-BOX DECISION
   Если дедлайна нет — ставлю сам: "Нам нужно решение к пятнице"
   Analysis paralysis дороже неидеального решения

5) ДОКУМЕНТИРУЙ
   ADR: что решено, почему, какие альтернативы отвергнуты и почему

Пример: при выборе message broker (Kafka vs RabbitMQ vs Pulsar) 
при неясных требованиях по throughput — я провожу 3-дневный spike 
с benchmark под нашу нагрузку, а не читаю benchmarks в интернете.
```

---

### Вопрос A-3: "Как ты устанавливаешь технические стандарты для организации?"

```
Framework:

1) START WITH WHY — стандарт должен решать реальную проблему, 
   не быть ради порядка. Объясняй зачем.

2) RFC PROCESS (Request for Comments)
   Любой может предложить стандарт. Draft → Public Review (2 недели) → 
   Adoption → Living Document (пересматривается каждые 6 месяцев)

3) ENFORCEMENT через tooling, не ревью
   Лучший стандарт — тот который соблюдается автоматически:
   linter rules, pre-commit hooks, CI/CD gates

4) EXCEPTIONS должны быть легальными
   Если нет пути отступить от стандарта — люди его обходят неявно.
   Explicit exception process лучше.

5) EVOLVE — технологии меняются
   Стандарт написанный 2 года назад может быть устаревшим.
   Schedule regular review.

Примеры стандартов которые я вводил:
- Naming conventions для сервисов и API
- Observability checklist (каждый сервис должен иметь: health endpoint, 
  structured logging, key business metrics)
- Dependency upgrade policy (major upgrades — через approval)
```

---

### Вопрос A-4: "Как ты строишь технический roadmap?"

```
Мой подход к tech roadmap:

1) INPUT GATHERING
   - Текущий tech debt inventory (с severity)
   - Product roadmap на ближайшие 6-12 месяцев
   - Reliability / security issues из production
   - Team skills gaps

2) CATEGORIZATION
   - Reliability: влияет на uptime, data integrity
   - Velocity: замедляет delivery
   - Security: compliance, vulnerabilities
   - Innovation: competitive advantage

3) PRIORITIZATION
   ICE score: Impact × Confidence × Ease
   Или более простой: Business Value / Effort

4) ALIGNMENT
   Roadmap согласовывается с Engineering Manager, CTO, Product.
   Tech roadmap — не отдельный мир, он встроен в product roadmap.

5) QUARTERLY REVIEW
   Roadmap живой документ. Каждый квартал — reassess.

6) COMMUNICATION
   Разные аудитории — разный уровень детали:
   - Team: sprint-level breakdown
   - Leadership: quarterly milestones
   - Executives: annual themes
```

---

## 4. ВОПРОСЫ КАНДИДАТА ИНТЕРВЬЮЕРУ

**Эти вопросы демонстрируют глубину твоего мышления. Выбери 3-5 по ситуации.**

### Про техническую культуру

```
1. "Как выглядит типичный путь фичи от идеи до production? 
    Где чаще всего возникают задержки?"

2. "Как команда принимает архитектурные решения? 
    Есть ли формальный процесс (ADR, RFC)?"

3. "Как выглядит post-mortem культура после production incidents? 
    Это blame-free или есть давление на виновных?"

4. "Насколько автоматизирован ваш deployment pipeline? 
    Как часто вы деплоите в production?"

5. "Как вы работаете с техническим долгом — есть ли выделенное время?"
```

### Про команду и процессы

```
6. "Как выглядит онбординг нового инженера? 
    Когда он может сделать первый деплой самостоятельно?"

7. "Как структурированы code review? Есть ли SLA на первый отзыв?"

8. "Какова ожидаемая автономность на этой позиции: 
    насколько детально направляются задачи?"

9. "Как команда балансирует между feature delivery и tech health?"
```

### Про рост и стратегию

```
10. "Каковы главные технические вызовы, с которыми команда столкнётся 
     в следующие 12 месяцев?"

11. "Как выглядит карьерный рост для senior/architect в вашей компании?"

12. "Что вы считаете самым важным качеством для успеха на этой роли, 
     исходя из вашего опыта с предыдущими людьми на этой позиции?"

13. "Что вам нравится в работе здесь, что вас удерживает?"
     (вопрос для интервьюера-человека, не HR)

14. "Если бы вы могли изменить одну вещь в технических процессах 
     прямо сейчас — что бы это было?"
```

### Вопросы которые НЕ стоит задавать в конце первого интервью

```
- "Сколько платят?" (оставь для offer stage)
- "Сколько vacation days?" (выглядит как демотивация)
- "Могу ли я работать только remote?" (прояснить до, не после)
- Вопросы, ответы на которые есть на сайте компании (покажет что не готовился)
```

---

## 5. ДОПОЛНИТЕЛЬНЫЕ BEHAVIORAL ВОПРОСЫ (краткие каркасы)

### "Расскажи о проекте которым ты гордишься больше всего"

```
Фокус на: личный вклад, преодолённые технические вызовы, 
impact на бизнес/пользователей, что узнал нового.
Избегай: говорить только о технологии, забыть про результат.
```

### "Как ты справляешься с неопределённостью в требованиях?"

```
Ключевые тезисы:
- Clarify ранее, не позже (дорожайшая неопределённость — в конце)
- Итеративный подход: MVP → feedback → iterate
- Документируй предположения явно
- Прозрачность с stakeholders о том что неопределённо
```

### "Опиши ситуацию когда ты улучшил процесс без просьбы"

```
Это вопрос про proactivity и ownership.
Структура: заметил проблему → инициатива без разрешения → 
реализация → результат.
```

### "Как ты работаешь с людьми с очень разными техническими уровнями?"

```
Ключевые тезисы:
- Разный уровень объяснений для разных людей (без снисхождения)
- Pair programming с джунами, не просто review
- С senior коллегами: уважение к опыту, конструктивная дискуссия
- Psychological safety: "глупых вопросов нет"
```

### "Как ты учишься и остаёшься в курсе технологий?"

```
Конкретные источники (не "читаю интернет"):
- Specific blogs: Martin Fowler, High Scalability, Netflix Tech Blog
- Conferences: QCon, GOTO
- Книги (назови 2-3 последних прочитанных)
- Side projects / Open source
- Internal learning: читать PR'ы других команд
```

---

## 6. КРАСНЫЕ ФЛАГИ В BEHAVIORAL ОТВЕТАХ

```
❌ Нет конкретики — "я улучшил performance" без цифр
❌ "Мы" вместо "я" — размытие ответственности
❌ Нет рефлексии — "всё прошло отлично" без уроков
❌ Негатив про предыдущего работодателя/коллег
❌ Ответ не по STAR — монолог без структуры
❌ Ответ <1 минуты или >4 минут — либо неглубокий, либо нет фокуса
❌ "У меня никогда не было конфликтов" — неверибельно или red flag
❌ Нет примеров провалов — значит нет growth mindset
```

---

## 7. СИСТЕМНЫЕ ВОПРОСЫ ДЛЯ ARCHITECT (System Design mini-topics)

### "Как бы ты спроектировал rate limiter?"

```
Алгоритмы:
- Fixed Window Counter: просто, но burst на границе окна
- Sliding Window Log: точно, но память O(requests)
- Token Bucket: хорошо для burst, сложнее в distributed
- Leaky Bucket: ровный поток, теряет burst capacity

Distributed rate limiter:
- Redis + Lua script для атомарных операций
- Проблема: clock skew между серверами
- Решение: Redis INCR + EXPIRE, или sliding window с sorted sets

Trade-offs:
- Точность vs Memory vs Distributed complexity
```

### "Как бы ты спроектировал distributed lock?"

```
Варианты:
1) Redis SETNX + TTL: просто, но split-brain при failover
2) Redlock (Redis): 5 нод, majority quorum — спорно (Martin Kleppmann critique)
3) ZooKeeper/etcd: надёжнее, выше latency
4) Database optimistic lock: version field, подходит для low contention

Ключевые вопросы:
- Что произойдёт если lock holder умрёт? (TTL)
- Что произойдёт при network partition?
- Нужна ли fencing (monotonically increasing token)?
```

### "Расскажи о CAP теореме применительно к реальным системам"

```
C = Consistency (все узлы видят одни данные одновременно)
A = Availability (каждый запрос получает ответ)
P = Partition tolerance (система работает при потере связи между узлами)

P — обязателен в distributed systems (сети ненадёжны)
Поэтому выбор: CP или AP

CP системы: ZooKeeper, etcd, HBase
  → При partition: отказывают (нет availability)

AP системы: Cassandra, CouchDB, DynamoDB (по умолчанию)
  → При partition: дают potentially stale данные

PACELC (расширение CAP): даже без partition есть trade-off latency vs consistency

Реальность: большинство систем позволяют настраивать consistency level
(например, Cassandra: QUORUM, ONE, ALL)
```

---

## ИТОГОВЫЙ ЧЕКЛИСТ ДЛЯ ПОДГОТОВКИ

```
АЛГОРИТМЫ:
□ Two pointers, sliding window — решить 5+ задач LeetCode Medium
□ Binary search и вариации (lower/upper bound)
□ DFS/BFS на графах и деревьях
□ Dynamic programming: coin change, LCS, knapsack, LIS
□ Union-Find с path compression
□ Monotonic stack
□ Heap / Priority Queue patterns
□ Знать Big-O для всех стандартных структур данных

BEHAVIORAL:
□ Подготовить 8-10 историй по STAR (каждая история может отвечать на несколько вопросов)
□ Каждая история: конкретные числа и метрики
□ Истории охватывают: провал, конфликт, техническое решение, менторство, ownership
□ Подготовить 5-7 вопросов кандидата

SYSTEM DESIGN (для Architect):
□ Знать паттерны: rate limiting, distributed lock, caching strategies
□ Понимать CAP, PACELC
□ Знать messaging patterns: event sourcing, CQRS, saga
□ Уметь рассказать о trade-offs любого архитектурного решения

MINDSET:
□ Думай вслух — интервьюер оценивает процесс мышления
□ Задавай вопросы перед решением задачи
□ При ступоре: озвучь "я подумаю о brute force сначала"
□ Принимай подсказки с благодарностью
□ Будь конкретным в behavioral — не обобщай
```
