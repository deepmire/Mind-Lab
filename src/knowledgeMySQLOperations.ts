/**
 * MySQL 查询治理、连接复用、性能诊断、复制与安全课程。
 * 每个模块严格遵循“哲学—设计—能力—机制—成本—示例—边界”七章契约。
 */
import type { KnowledgeModule } from './knowledgeTypes'

/**
 * 导出 MySQL 生产操作模块；dependents 留空，由全站聚合器反向计算。
 * 不变量：示例只使用 Python 标准库与固定的 12 本内存图书数据，不连接 MySQL、不联网、不启动子进程。
 */
export const mysqlOperationsModules: KnowledgeModule[] = [
  {
    id: 'mysql-query-optimizer',
    track: 'mysql',
    title: '查询优化器与执行计划',
    english: 'QUERY OPTIMIZER / ACCESS PATH / EXPLAIN',
    summary: '优化器为同一条 SQL 选择代价较低的读取路径；EXPLAIN 展示估算计划，EXPLAIN ANALYZE 进一步展示真实执行测量。',
    icon: 'workflow',
    group: '查询与治理',
    dependencies: ['mysql-index-btree', 'mysql-transactions'],
    dependents: [],
    philosophy: {
      problem: 'SQL 只声明“要什么数据”，没有直接规定“怎样读”。面对全表扫描、索引查找和临时排序，数据库必须选择一条代价可接受的执行路径。',
      rejects: '执行计划不是 SQL 的逐字翻译。写了 WHERE 不代表一定走索引，看到 type=index 也不代表只读了几行；优化器的估算还可能因统计信息过期而偏离实际。',
      counter: '把查询执行分成“估算选路”和“实测验证”：先理解优化器比较了哪些访问方式，再用 EXPLAIN 的 rows、Extra 与 EXPLAIN ANALYZE 的实际行数、耗时修正判断。',
    },
    design: {
      abstractions: [
        { name: '成本估算', role: '优化器用扫描行数、随机读取、排序等近似成本比较候选路径；它是预测，不是精确计时。' },
        { name: '访问路径', role: '数据读取方式，包括全表扫描 ALL、覆盖索引扫描 index、普通索引扫描 ref 和索引范围扫描 range。' },
        { name: 'EXPLAIN 与 rows', role: 'EXPLAIN 解释将怎样执行；rows 是优化器预计检查的行数估计，不等于最终返回行数。' },
        { name: 'Extra 与 EXPLAIN ANALYZE', role: 'Extra 补充是否用到索引条件下推、临时表或 filesort；EXPLAIN ANALYZE 会真正执行查询并报告各算子的实测行数与时间。' },
      ],
      principles: [
        '先比较扫描量再下结论：选择性越高、能定位的范围越窄，索引通常越有价值；返回表中大部分行时全表扫描可能更便宜。',
        '联合索引遵守最左前缀：按 (category, title) 建索引时，可先利用 category 的范围，再继续匹配 title；跳过前面的列会削弱或失去定位能力。',
        'filesort 不一定是磁盘排序：它表示结果需要额外排序，可能由排序算法在内存完成；ORDER BY 顺序与索引顺序一致才可能免去这一步。',
        '估算与实测必须分开：EXPLAIN rows 用于选路，EXPLAIN ANALYZE 的 actual 行数和耗时用于验证；差异过大时检查统计信息、数据分布和执行环境。',
        '成本不只是读取行数：回表（通过主键再读取完整数据行）的磁盘读写（I/O）、排序、连接顺序、缓存状态与返回字节数都会影响总成本，因此优化器可能放弃“行数最少”的候选。',
      ],
      history: [
        { when: '1970 年代', what: '关系数据库开始采用基于代价的查询优化', why: '同一查询存在多种等价执行方式，需要系统自动比较并降低计算与读取成本。' },
        { when: '1990 年代起', what: 'EXPLAIN 成为关系数据库分析执行计划的常用工具', why: '让开发者看到连接顺序、访问方法和估算行数，而不是只能猜测索引是否生效。' },
        { when: 'MySQL 8.0.18 起', what: 'EXPLAIN ANALYZE 提供实际执行测量', why: '在估算计划之外补充真实迭代次数与耗时，便于发现估算偏差和具体算子瓶颈。' },
      ],
    },
    capabilities: [
      { name: '比较扫描路径', sentence: '区分全表扫描、索引扫描与范围扫描，理解为什么减少检查行数通常能降低延迟。' },
      { name: '阅读基础计划', sentence: '逐步查看 table、type、key、rows 与 filtered，定位查询实际打算从哪张表、用什么索引读多少行。' },
      { name: '解释 Extra', sentence: '识别 Using index condition、Using index 与 Using filesort，分别理解条件下推、覆盖读取和额外排序。' },
      { name: '验证真实执行', sentence: '用 EXPLAIN ANALYZE 对比预计行数与实际行数、各算子耗时，避免只凭优化器估算调优。' },
      { name: '设计联合索引', sentence: '根据等值条件、范围条件和排序顺序安排索引列，并用固定数据验证扫描行数变化。' },
    ],
    path: {
      intent: '在固定书店表中查询“技术类且书名以数据分析开头的书”，比较无索引、单列范围与联合索引范围，再用排序和实测解释计划。',
      environment: '内存中有 12 本图书，字段为 id、title、category、price、stock；技术类共 4 本。模拟计划不等于真实 MySQL 的精确成本模型。',
      steps: [
        { title: '明确查询与选择性', description: '查询条件是 category="技术" 且 title 以“数据”开头。选择性指条件能排除多少数据；只命中一本书时，逐行检查 12 行就是明显的无效工作。', terms: [{ name: '选择性', definition: '查询条件筛选结果的能力；选择性高意味着满足条件的行占比较小。' }], state: '目标返回 1 行，候选全表读取 12 行。' },
        { title: '查看无索引全表扫描', description: '没有可用索引时，优化器逐行检查 category 与 title。EXPLAIN 可能显示 type=ALL、key=NULL、rows=12，Extra 显示使用了 WHERE 过滤。', terms: [{ name: '全表扫描', definition: '从表的数据页逐行读取并判断条件，不能依靠索引直接缩小读取范围。' }], state: 'ALL 扫描 12 行，过滤后返回 1 行。' },
        { title: '用 category 做索引范围', description: '只有 category 索引时，可以先定位技术类的 4 行，再逐行判断书名。rows 预计为 4，比全表少，但还不是最小读取范围。', terms: [{ name: '范围扫描', definition: '索引按区间读取连续条目，适合等值、大于、小于、BETWEEN 或前缀等条件。' }], state: 'range/ref 读取 4 行，返回 1 行。' },
        { title: '用联合索引缩小范围', description: '索引 (category, title) 同时利用两个条件：先限定技术类，再在技术类内部按书名定位“数据分析”前缀。模拟扫描行数从 12 降到 4。', terms: [{ name: '联合索引', definition: '由多列按固定顺序组成的索引；查找时通常从最左列开始利用其顺序。' }], state: '联合索引读取 4 行，结果仍为同一本书。' },
        { title: '检查排序是否另收费', description: '把查询改成技术类按 price 排序。若索引只按 (category, title) 排列，价格顺序不一致，计划可能需要 Using filesort 对候选结果重新排序。', terms: [{ name: 'filesort', definition: '执行计划中表示需要额外排序的标记，不保证一定使用磁盘，也不保证只排序最终结果。' }], state: '4 行候选进入 filesort，再输出有序结果。' },
        { title: '用 ANALYZE 核对实测', description: 'EXPLAIN ANALYZE 会执行 SELECT，并显示每个算子的 actual 行数与时间。若实际扫描远超 rows，先检查统计信息、数据倾斜与索引选择，不立即断言索引无效。', terms: [{ name: '算子', definition: '执行计划中负责读取、过滤、连接或排序的一个处理阶段。' }], state: '预计行数与实测行数并列，瓶颈算子可定位。' },
      ],
      stateTable: {
        columns: ['阶段', '可用索引', '访问方式', '预计扫描行数', 'Extra 关键信息', '结果'],
        rows: [
          ['明确条件', '无', '待选择', '未知', '目标 1 行', 'category=技术且书名以数据分析开头'],
          ['全表读取', '无', 'ALL', '12', 'Using where', '1 行'],
          ['单列定位', 'category', 'ref/range', '4', 'Using index condition', '1 行'],
          ['联合定位', '(category, title)', 'range', '4', 'Using index condition', '1 行'],
          ['价格排序', '(category, title)', 'range + sort', '4', 'Using filesort', '1 行，按 price 排序'],
          ['实测核对', '按上一阶段', '执行并测量', '与 actual 对比', 'actual rows/time', '确认或修正估算判断'],
        ],
      },
      summary: '执行计划的核心是“少读、少排序、可验证”；rows 是估算线索，Extra 是补充行为，EXPLAIN ANALYZE 才是实际执行证据。',
    },
    costs: [
      { choice: '为每条查询添加索引', cost: '写入、更新和删除需要维护更多索引，并占用存储与 Buffer Pool；收益必须与写入成本一起计算。', misread: '“索引越多，所有查询都会更快。”' },
      { choice: '运行 EXPLAIN ANALYZE', cost: '能取得真实测量，但会真正执行语句；对 UPDATE、DELETE 或昂贵 SELECT 直接执行可能增加负载或改变数据。', misread: '“EXPLAIN 系列命令都绝不执行 SQL。”' },
      { choice: '按单次计划调索引', cost: '数据分布和参数会变化，测试集上的最优计划不一定代表生产；需要统计信息、慢查询与持续验证。', misread: '“这次 type 不是 ALL，以后就不会退化。”' },
    ],
    example: {
      title: '离线比较扫描行数，并生成 EXPLAIN 与 EXPLAIN ANALYZE 示意',
      intent: '用同一组 12 本图书验证索引减少检查行数，再观察 filesort 和实际行数、耗时的表达方式。',
      setup: '在 Git Bash 中直接运行 Python 命令；只使用标准库和内存列表，不安装驱动、不启动数据库、不访问网络。',
      terms: [
        { name: 'EXPLAIN', definition: 'MySQL 用来展示一条语句执行计划的命令；普通 EXPLAIN 通常不执行 SELECT。' },
        { name: '覆盖索引', definition: '索引本身包含查询所需的全部列，可避免回到主表读取数据行。' },
        { name: 'Buffer Pool', definition: 'InnoDB 缓存数据页与索引页的内存区域；本模块只把它作为真实执行耗时的背景，不在离线脚本中模拟。' },
      ],
      diagram: {
        kind: 'compare',
        title: '同一结果，不同检查行数',
        caption: '固定数据与结果保证可比性：无索引检查 12 行，联合索引只检查技术类的 4 行。',
        items: [
          { title: '无索引', detail: '逐行检查 12 本，再按两个条件过滤。', tag: 'ALL / 12 行', tone: 'orange' },
          { title: '联合索引', detail: '先按类别定位 4 本，再匹配书名前缀。', tag: 'range / 4 行', tone: 'green' },
          { title: '实测验证', detail: 'ANALYZE 补充 actual 行数与算子耗时，不替代估算。', tag: 'EXPLAIN ANALYZE', tone: 'blue' },
        ],
        footnote: '模拟值用于说明机制；真实 rows 和成本取决于表结构、统计信息、MySQL 版本与执行环境。',
      },
      commands: [
        {
          title: '用 Python 比较无索引与联合索引的扫描行数',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
books = [
    (1, '数据库系统概念', '技术', 72.00, 6),
    (2, '算法导论', '技术', 88.00, 4),
    (3, '数据结构', '技术', 56.00, 9),
    (4, '数据分析基础', '技术', 42.00, 5),
    (5, '小王子', '文学', 28.00, 12),
    (6, '活着', '文学', 32.00, 8),
    (7, '人类简史', '历史', 48.00, 7),
    (8, '万历十五年', '历史', 39.00, 3),
    (9, '经济学原理', '经济', 68.00, 5),
    (10, '思考，快与慢', '心理', 45.00, 6),
    (11, '海底两万里', '文学', 36.00, 10),
    (12, '时间简史', '科普', 52.00, 4),
]
matches = [book for book in books if book[2] == '技术' and book[1].startswith('数据分析')]
no_index_rows = len(books)
index_candidates = [book for book in books if book[2] == '技术']
print(f'books={len(books)}')
print(f'no-index type=ALL rows={no_index_rows} matches={len(matches)}')
print(f'composite type=range rows={len(index_candidates)} matches={len(matches)}')
print('index=(category,title)')
match = matches[0]
print(f'result=id={match[0]} title={match[1]} price={match[3]:.2f}')
PY`,
          output: 'books=12\nno-index type=ALL rows=12 matches=1\ncomposite type=range rows=4 matches=1\nindex=(category,title)\nresult=id=4 title=数据分析基础 price=42.00\n',
          expect: '两种方式返回同一本书；全表检查 12 行，联合索引只检查技术类 4 行，扫描量下降 8 行。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；只遍历内存列表，没有连接 MySQL。',
        },
        {
          title: '用 Python 模拟 EXPLAIN 的 Extra 与 EXPLAIN ANALYZE 实测',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
prices = [72.00, 88.00, 56.00, 42.00]
estimated_rows = len(prices)
actual_rows = len(prices)
sort_ms = 0.18
scan_ms = 0.42
total_ms = scan_ms + sort_ms
print('EXPLAIN')
print(f'type=range key=idx_category_title rows={estimated_rows} Extra=Using index condition; Using filesort')
print('EXPLAIN ANALYZE')
print(f'category range actual rows={actual_rows} time={scan_ms:.2f}ms')
print(f'sort actual rows={actual_rows} time={sort_ms:.2f}ms')
print(f'total actual rows={actual_rows} time={total_ms:.2f}ms')
print(f'ordered_prices={sorted(prices)}')
print('estimate_matches_actual=True')
PY`,
          output: 'EXPLAIN\ntype=range key=idx_category_title rows=4 Extra=Using index condition; Using filesort\nEXPLAIN ANALYZE\ncategory range actual rows=4 time=0.42ms\nsort actual rows=4 time=0.18ms\ntotal actual rows=4 time=0.60ms\nordered_prices=[42.0, 56.0, 72.0, 88.0]\nestimate_matches_actual=True\n',
          expect: 'rows=4 是估算；ANALYZE 的 actual rows=4 与之一致，filesort 对应额外排序算子，耗时按扫描加排序累计。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；计划和时间是固定教学模拟，没有执行真实 SQL。',
        },
      ],
      checkpoints: ['能区分全表扫描、索引扫描和范围扫描', '知道 rows 是预计检查行数而不是返回行数', '能解释 filesort 与 Using index condition', '知道 EXPLAIN ANALYZE 会真实执行并测量'],
      safety: 'EXPLAIN ANALYZE 会执行目标语句；生产环境优先使用只读 SELECT 或测试副本，避免直接分析昂贵写入与大范围查询。',
    },
    boundaries: {
      blocks: ['逐行读取全部图书', '无法按条件缩小索引范围', '额外排序候选结果', '只凭估算行数判断真实瓶颈'],
      notBlocks: ['保证优化器永远选中理想索引', '消除所有慢查询', '让索引不增加写入与存储成本', '在未授权时安全执行所有 ANALYZE 语句'],
    },
  },
  {
    id: 'mysql-connection-pool',
    track: 'mysql',
    title: '连接池：复用连接而不是无限创建',
    english: 'CONNECTION POOL / BORROW / WAIT QUEUE',
    summary: '连接池保存少量已建立的数据库连接，让请求排队借用、用完归还，以限制并发、复用会话并暴露超时与泄漏。',
    icon: 'link',
    group: '查询与治理',
    dependencies: ['mysql-client-protocol', 'mysql-query-optimizer'],
    dependents: [],
    philosophy: {
      problem: '每次请求都新建连接，就要重复认证、握手与资源分配；但若每个请求都长期占住连接，连接数又会超过数据库承载能力。',
      rejects: '连接池不是“并发越大越好”。把池调大可能让更多查询同时进入 InnoDB，放大锁竞争与内存压力；连接创建成功也不代表会话一直健康。',
      counter: '把连接看成有上限、有借有还的有限资源：请求先进入池，忙时排队，等待超时就失败，归还要触发健康检查和泄漏检测。',
    },
    design: {
      abstractions: [
        { name: '连接借用与归还', role: '借用让一个请求独占一条会话直到使用完毕；归还把连接标记为空闲，使其他等待者可以继续使用。' },
        { name: 'max_connections 与池上限', role: 'max_connections 是 MySQL 服务端的总连接上限，应用池上限只是其中一部分；池上限约束本应用同时借出的数量。' },
        { name: '等待队列与超时', role: '没有空闲连接时请求按策略排队；超过等待期限必须返回错误，不能无限阻塞线程或请求。' },
        { name: '健康检查与泄漏检测', role: '健康检查剔除失效会话，泄漏检测识别借出超过最长时间仍未归还的连接，防止池被慢慢耗尽。' },
      ],
      principles: [
        '上限要匹配数据库总预算：所有应用实例、管理工具和保留连接都要占用 max_connections，单个池过大反而会挤占其他服务。',
        '借还必须成对且异常安全：查询失败、取消或超时也要释放连接，优先使用上下文管理器或 try/finally，避免正常路径归还、异常路径遗漏。',
        '排队需要边界：设置等待超时并监控队列长度；超时是保护措施，不是可以无限调大来消除问题的旋钮。',
        '复用不等于永久信任：连接可能被服务端断开、网络中断或 wait_timeout 回收，借出前验证、归还时清理事务状态。',
        '池指标必须可观察：记录借用数、空闲数、等待时长、超时次数和泄漏次数，才能区分容量不足、慢查询与归还遗漏。',
      ],
      history: [
        { when: '1990 年代', what: '企业应用服务器普及数据库连接池', why: '减少昂贵连接创建，支持大量短请求共享有限数据库会话。' },
        { when: '2000 年代起', what: '连接池与语句缓存成为常见应用中间件能力', why: '在复用连接的同时降低重复解析等开销，并加入空闲回收与健康检查。' },
        { when: '云原生部署阶段', what: '池预算需要按实例数统一规划', why: '自动扩容会线性增加实例与连接，必须用总预算防止数据库连接耗尽。' },
      ],
    },
    capabilities: [
      { name: '限制借用数量', sentence: '通过池上限让本应用最多同时占用指定条数连接，保护数据库与自身线程。' },
      { name: '复用空闲连接', sentence: '请求结束后归还可信连接，下一位等待者直接复用，省去认证和握手。' },
      { name: '管理等待队列', sentence: '在池满时按顺序或优先级等待，并用超时和队列长度约束阻塞。' },
      { name: '维护连接健康', sentence: '通过轻量检查和失效替换避免把已断开的会话交给业务，同时清理上次事务状态。' },
      { name: '发现连接泄漏', sentence: '记录借出时长，对超过期限的连接告警或强制回收，定位未归还的代码路径。' },
    ],
    path: {
      intent: '把池上限设为 2，观察三个并发请求如何从两条在用连接、一条等待，过渡到归还唤醒和最终空闲。',
      environment: '固定池 max_size=2，请求 A、B、C 同时到达；逻辑时间从 0ms 开始，不创建真实线程或数据库连接。',
      steps: [
        { title: '初始化池与预算', description: '创建 2 条健康连接，在用数和等待数都为 0。池上限属于应用配置，真实环境还必须确认它不会让所有实例的总连接超过 max_connections。', terms: [{ name: '池上限', definition: '应用最多允许同时借出的连接数；它不是 MySQL 服务端 max_connections 的同义词。' }], state: 'idle=2 in_use=0 waiting=0。' },
        { title: 'A 借走第一条连接', description: 'A 从空闲集合取走 conn-1，并记录借用开始时间。业务持有连接期间，其他请求不能使用同一会话。', terms: [{ name: '借用', definition: '把一条空闲连接临时分配给一个请求，并禁止其他请求同时使用它。' }], state: 'idle=1 in_use=1 waiting=0。' },
        { title: 'B 借走第二条连接', description: 'B 借走 conn-2，池达到上限。此时没有空闲连接，但数据库仍可处理 A 与 B 正在执行的查询。', terms: [{ name: '在用连接', definition: '已经被请求借出、尚未归还的连接；它可能正在查询，也可能被业务异常占用。' }], state: 'idle=0 in_use=2 waiting=0。' },
        { title: 'C 进入等待队列', description: 'C 到达时两条连接都在用，只能排队并记录等待开始时间。等待不能无限持续，必须设置超时上限。', terms: [{ name: '等待队列', definition: '保存暂时无法获得连接请求的有序集合，释放连接后按策略唤醒其中一个。' }], state: 'idle=0 in_use=2 waiting=1。' },
        { title: 'A 归还并唤醒 C', description: 'A 在 5ms 完成，连接回到池中。C 等待了 5ms 后立即借走该连接，池仍保持 2 条在用。', terms: [{ name: '唤醒', definition: '有连接可用时，从等待队列取出一个请求并把连接分配给它。' }], state: 'in_use=2 waiting=0，C 等待 5ms。' },
        { title: 'B、C 依次归还', description: 'B 在 8ms 归还，C 在 11ms 归还。峰值在用数始终为 2，第三个请求没有被拒绝，而是通过排队获得连接。', terms: [{ name: '峰值在用数', definition: '观察窗口内同时被借出的最大连接数，用于判断池容量是否被充分且安全地利用。' }], state: 'idle=2 in_use=0 waiting=0。' },
      ],
      stateTable: {
        columns: ['事件', '逻辑时间', '空闲', '在用', '等待', '连接去向'],
        rows: [
          ['初始化池', '0ms', '2', '0', '0', 'conn-1、conn-2 空闲'],
          ['A 借用', '0ms', '1', '1', '0', 'A 持有 conn-1'],
          ['B 借用', '0ms', '0', '2', '0', 'B 持有 conn-2'],
          ['C 到达', '0ms', '0', '2', '1', 'C 排队'],
          ['A 归还、C 唤醒', '5ms', '0', '2', '0', 'C 复用 conn-1'],
          ['B、C 归还', '8ms、11ms', '2', '0', '0', '连接恢复空闲'],
        ],
      },
      summary: '池用“有限连接 + 借用状态 + 等待队列”吸收短时并发；真正的保护来自上限、超时、异常归还和健康检查共同生效。',
    },
    costs: [
      { choice: '扩大池上限', cost: '减少排队，却增加数据库会话、内存和锁竞争；实例扩容后总连接数可能成倍上升。', misread: '“池越大，吞吐量就越高。”' },
      { choice: '设置等待队列', cost: '提高突发请求成功率，却让请求等待更久；队列过长会把数据库压力转化为应用线程和响应延迟。', misread: '“排队不用限制，超时越大越好。”' },
      { choice: '每次借出都做健康检查', cost: '能减少失效会话错误，但会增加一次往返；需要按网络稳定性、wait_timeout 与错误率选择检查强度。', misread: '“连接昨天健康，今天就一定可用。”' },
    ],
    example: {
      title: '模拟池上限 2 的三请求竞争，以及超时、健康检查和泄漏',
      intent: '用确定性的逻辑时间展示峰值、等待、超时拒绝与连接回收，不依赖真实并发线程。',
      setup: '两条命令均可在 Git Bash 中直接运行；只使用 Python 标准库、列表与 collections.deque。',
      terms: [
        { name: '逻辑时间', definition: '脚本按事件顺序推进的虚拟毫秒数，用于稳定复现等待，不使用真实时钟或睡眠。' },
        { name: 'wait_timeout', definition: 'MySQL 允许非交互连接空闲的最长时间，超时后服务端可能关闭该会话。' },
        { name: '连接泄漏', definition: '连接借出后没有按约定归还，导致可用连接逐渐减少的现象。' },
      ],
      diagram: {
        kind: 'flow',
        title: '两个在用，一个等待',
        caption: 'A、B 占满池，C 排队；A 归还后 C 复用连接，峰值保持为 2。',
        items: [
          { title: '① A、B 借用', detail: '两条连接进入 in_use，池达到 max_size=2。', tag: '容量', tone: 'blue' },
          { title: '② C 等待', detail: '无空闲连接，C 记录等待开始时间并进入队列。', tag: '队列', tone: 'orange' },
          { title: '③ A 归还', detail: '连接直接交给 C，随后 B、C 归还将池恢复为空闲。', tag: '复用', tone: 'green' },
        ],
        footnote: '池只限制本应用借用数量；真实部署还需为所有实例与运维连接保留服务端预算。',
      },
      commands: [
        {
          title: '用 Python 模拟池上限 2、并发 3 的峰值与等待',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
from collections import deque
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
idle = ['conn-1', 'conn-2']
in_use = {}
waiting = deque()
wait_started = {}
wait_ms = {}
peak = 0
waiting_peak = 0

def request(name, now):
    global peak, waiting_peak
    if idle:
        conn = idle.pop(0)
        in_use[name] = conn
        print(f'{name} t={now} action=BORROW conn={conn} in_use={len(in_use)} waiting={len(waiting)}')
    else:
        waiting.append(name)
        wait_started[name] = now
        print(f'{name} t={now} action=WAIT in_use={len(in_use)} waiting={len(waiting)}')
    peak = max(peak, len(in_use))
    waiting_peak = max(waiting_peak, len(waiting))

def release(name, now):
    if waiting:
        next_name = waiting.popleft()
        wait_ms[next_name] = now - wait_started[next_name]
        in_use[next_name] = in_use.pop(name)
        print(f'{name} t={now} action=RETURN wake={next_name} wait_ms={wait_ms[next_name]} in_use={len(in_use)}')
    else:
        idle.append(in_use.pop(name))
        print(f'{name} t={now} action=RETURN idle={len(idle)} in_use={len(in_use)}')

request('A', 0)
request('B', 0)
request('C', 0)
release('A', 5)
release('B', 8)
release('C', 11)
print(f'pool_max=2 peak_in_use={peak} waiting_peak={waiting_peak} C_wait_ms={wait_ms["C"]}')
PY`,
          output: 'A t=0 action=BORROW conn=conn-1 in_use=1 waiting=0\nB t=0 action=BORROW conn=conn-2 in_use=2 waiting=0\nC t=0 action=WAIT in_use=2 waiting=1\nA t=5 action=RETURN wake=C wait_ms=5 in_use=2\nB t=8 action=RETURN idle=1 in_use=1\nC t=11 action=RETURN idle=2 in_use=0\npool_max=2 peak_in_use=2 waiting_peak=1 C_wait_ms=5\n',
          expect: '三条请求共享两条连接；峰值在用数为 2，等待峰值为 1，C 等待 5ms 后获得复用连接。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；事件按逻辑时间推进，没有创建线程或数据库连接。',
        },
        {
          title: '用 Python 模拟等待超时、健康检查替换与泄漏回收',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
from collections import deque
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
capacity = 2
connections = {'conn-1': 'healthy', 'conn-2': 'healthy'}
idle = deque(['conn-1', 'conn-2'])
in_use = {}
waiting = deque()
wait_since = {}

def borrow(name, now, timeout=3):
    if idle:
        conn = idle.popleft()
        in_use[name] = (conn, now)
        print(f'{name} borrow={conn}')
        return 'borrowed'
    waiting.append(name)
    wait_since[name] = now
    print(f'{name} wait_timeout_ms={timeout}')
    return 'waiting'

def release(name, now):
    conn = in_use.pop(name)[0]
    expired = [item for item in list(waiting) if now - wait_since[item] >= 3]
    for item in expired:
        waiting.remove(item)
        print(f'{item} result=timeout')
    if waiting:
        nxt = waiting.popleft()
        in_use[nxt] = (conn, now)
        print(f'release={name} wake={nxt}')
    else:
        idle.append(conn)
        print(f'release={name} idle={len(idle)}')

borrow('A', 0)
borrow('B', 0)
borrow('C', 0)
release('A', 4)
release('B', 5)
borrow('D', 5)
stale = idle[0]
connections[stale] = 'stale'
idle.popleft()
idle.append('conn-3')
connections['conn-3'] = 'healthy'
print(f'health old={stale} replacement=conn-3 healthy={sum(v == "healthy" for v in connections.values())}')
now = 16
leaked_conn, borrowed_at = in_use['D']
print(f'leak owner=D age_ms={now - borrowed_at} limit_ms=10 action=force-close conn={leaked_conn}')
in_use.pop('D')
connections.pop('conn-1')
print(f'final idle={len(idle)} in_use={len(in_use)} waiting={len(waiting)} healthy={sum(v == "healthy" for v in connections.values())}')
PY`,
          output: 'A borrow=conn-1\nB borrow=conn-2\nC wait_timeout_ms=3\nC result=timeout\nrelease=A idle=1\nrelease=B idle=2\nD borrow=conn-1\nhealth old=conn-2 replacement=conn-3 healthy=2\nleak owner=D age_ms=11 limit_ms=10 action=force-close conn=conn-1\nfinal idle=1 in_use=0 waiting=0 healthy=1\n',
          expect: 'C 等到 4ms 才发现已超过 3ms 期限并被移除；失效 conn-2 被替换，D 借出后超过 10ms 未归还被强制回收。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；健康与泄漏状态均为内存模拟，没有 ping 数据库。',
        },
      ],
      checkpoints: ['能解释借还、池上限与 max_connections 的区别', '知道池满时请求进入等待并受超时约束', '理解异常路径也必须归还连接', '知道健康检查和泄漏检测保护长期可用性'],
      safety: '生产调参前汇总所有实例的连接预算；不要用强制杀会话代替定位泄漏代码，也不要让健康检查频繁到淹没数据库。',
    },
    boundaries: {
      blocks: ['每个短请求重复创建连接', '本应用无限制占用数据库会话', '池满时无边界地阻塞请求', '失效连接与未归还连接长期积累'],
      notBlocks: ['提高 MySQL 的 max_connections 总上限', '自动修复业务中遗漏的归还代码', '消除锁竞争和慢查询', '保证池越大吞吐越高'],
    },
  },
  {
    id: 'mysql-performance',
    track: 'mysql',
    title: '性能治理：从延迟与扫描证据定位瓶颈',
    english: 'PERFORMANCE / P95 / EVIDENCE',
    summary: '性能治理把吞吐、尾延迟、扫描量、缓存命中、锁等待与复制延迟放在同一证据链中，先定位瓶颈，再做可回归的优化。',
    icon: 'chart',
    group: '查询与治理',
    dependencies: ['mysql-query-optimizer', 'mysql-connection-pool'],
    dependents: [],
    philosophy: {
      problem: '用户说“数据库慢”，可能是一次查询扫描太多、连接排队、锁等待、缓存未命中或读到了落后从库。只优化 CPU 或加索引无法覆盖这些不同原因。',
      rejects: '吞吐量高不等于每个用户都快，平均延迟低也不等于没有长尾。一次 p95 下降如果返回结果变了，只是错误地少做了工作，不能称为优化。',
      counter: '先用相同负载和结果集建立基线，再把延迟分布与扫描、排队、锁、缓存和复制证据对应起来；每次只改一个因素并验证结果一致性。',
    },
    design: {
      abstractions: [
        { name: '吞吐量与 QPS/TPS', role: '吞吐量描述单位时间完成的工作量；QPS 是每秒查询数，TPS 是每秒提交事务数，二者统计对象不同。' },
        { name: '延迟与 p95', role: '延迟是单个请求的耗时；p95 是排序后第 95% 位置的耗时，比平均值更关注较慢请求。' },
        { name: '慢查询与扫描证据', role: '慢查询日志记录超过阈值的语句，执行计划补充扫描行数、排序与索引证据，用来解释为什么慢。' },
        { name: '缓存、锁与复制延迟', role: 'Buffer Pool 命中反映数据页是否常驻内存，锁等待反映并发争用，复制延迟反映从库尚未应用到主库最新日志。' },
      ],
      principles: [
        '先固定场景再比较：查询参数、数据量、并发、缓存状态和时间窗口必须一致，否则优化前后的数字不可比。',
        '平均值与尾延迟一起看：p95 能暴露少量慢请求，但仍需结合 p99、最大值和失败率判断影响范围。',
        '扫描与等待分别取证：rows 高提示读取工作多，lock time 高提示事务争用，pool wait 高提示应用连接排队，不能都归为 SQL 慢。',
        '正确性先于速度：对比返回行、关键字段和业务摘要，结果一致且尾延迟下降，才证明优化有效。',
        '尾延迟需要分布解释：p95 升高时继续检查错误率、p99、最大值和慢请求聚类，判断是普遍退化还是少数长尾。',
      ],
      history: [
        { when: '1990 年代起', what: '数据库逐步提供慢查询日志与执行计划', why: '把“系统慢”转化为具体语句、执行路径和资源消耗证据。' },
        { when: '2000 年代', what: '事务处理性能委员会（TPC）等基准推动 QPS、TPS 与响应时间联合测量', why: '避免只看单一速度值，强调负载、正确性和吞吐响应关系。' },
        { when: '2010 年代以来', what: '应用性能监控（APM）与可观测性平台普及分位数延迟', why: '集中展示 p95/p99、追踪与资源指标，更容易识别长尾和跨服务瓶颈。' },
      ],
    },
    capabilities: [
      { name: '建立性能基线', sentence: '在固定数据与负载下记录吞吐、延迟分布、扫描行数和结果摘要，形成可比较起点。' },
      { name: '计算核心指标', sentence: '分别计算 QPS、TPS、p95 与 Buffer Pool 命中率，避免混淆查询、事务和缓存页。' },
      { name: '识别慢查询证据', sentence: '把慢日志中的语句与 EXPLAIN 的范围、rows、filesort 和实际耗时关联起来。' },
      { name: '定位并发瓶颈', sentence: '通过连接池等待、锁等待与事务时长区分应用排队、数据库争用和查询执行慢。' },
      { name: '检查读取新鲜度', sentence: '用复制延迟和一致性路由避免把从库旧读误判为数据错误或主库性能问题。' },
    ],
    path: {
      intent: '对同一书店查询做优化前后对比，再把 p95、QPS/TPS、缓存命中、锁等待与复制延迟用于瓶颈分类。',
      environment: '固定 20 次只读查询、4 秒观察窗口与相同结果集；延迟为教学样本，不是真实数据库计时。',
      steps: [
        { title: '固定负载与正确结果', description: '确定查询参数、并发数、样本量和观察窗口，并保存结果摘要。否则请求变少或返回变少也会让延迟数字“变好”。', terms: [{ name: '基线', definition: '在明确且可重复负载下记录的初始指标与正确结果，用作后续比较标准。' }], state: '20 次查询、4 秒、结果集固定。' },
        { title: '记录吞吐与延迟', description: 'QPS 用查询数除以秒数；延迟样本排序后计算 p95。若平均延迟不高但 p95 很高，说明少数请求严重拖慢体验。', terms: [{ name: 'p95', definition: '95% 的请求耗时不超过的值；本例用最近秩法，在 20 个样本中取第 19 个。' }], state: '吞吐与 p50/p95 基线形成。' },
        { title: '用扫描证据找查询瓶颈', description: '把慢请求与 EXPLAIN 关联，检查是否 ALL、rows 过多、filesort 或估算失真。扫描减少而结果不变，才能支持索引优化判断。', terms: [{ name: '慢查询', definition: '执行耗时超过设定阈值的查询；阈值只是筛查线索，仍需计划证据确认原因。' }], state: '慢语句与具体执行算子对应。' },
        { title: '区分池等待与锁等待', description: '池等待发生在应用获得连接之前，锁等待发生在连接内部等待行锁或元数据锁。前者查容量与连接生命周期，后者查事务范围与访问顺序。', terms: [{ name: '锁等待', definition: '事务因需要的锁被其他事务持有而暂停等待；等待过久会增加响应时间和长事务风险。' }], state: '等待被归入连接池、行锁或元数据锁。' },
        { title: '检查缓存与复制延迟', description: 'Buffer Pool 命中低表示更多数据页需要磁盘读取；复制延迟表示从库应用日志落后。读请求打到旧从库时，不能仅凭延迟解释结果差异。', terms: [{ name: 'Buffer Pool 命中率', definition: 'InnoDB 在内存中直接找到所需数据页的比例；高命中通常有利于降低读取延迟。' }, { name: '复制延迟', definition: '主库已经产生日志、从库尚未应用的时间差或日志差。' }], state: '磁盘读取与旧读风险分别量化。' },
        { title: '单项优化并回归', description: '只修改索引、池大小、事务范围或读写路由中的一个因素，重复相同负载。比较 p95、吞吐、等待与结果摘要，无效则回滚。', terms: [{ name: '回归验证', definition: '在相同条件下重新测试性能与正确性，确认改动有效且没有破坏原结果。' }], state: '优化后的指标与结果一致性同时成立。' },
      ],
      stateTable: {
        columns: ['阶段', '主要指标', '取证方式', '优化前', '优化后', '判据'],
        rows: [
          ['固定场景', '负载与结果', '参数、窗口、摘要', '20 次/4s', '相同', '可比且结果一致'],
          ['吞吐延迟', 'QPS、p95', '样本排序计算', 'p95=300ms', 'p95=18ms', '尾延迟下降'],
          ['扫描证据', 'rows、filesort', 'EXPLAIN', '逐行检查', '范围读取', '扫描减少'],
          ['并发等待', 'pool/lock wait', '等待事件', '待分类', '针对性降低', '不混淆等待来源'],
          ['缓存复制', '命中率、延迟', '缓存与日志位置', '待检查', '分开验证', '排除 I/O 与旧读'],
          ['回归结论', '性能与正确性', '同负载复测', '基线', 'p95=18ms', '结果相同且无回归'],
        ],
      },
      summary: '性能治理不是追逐单个更高数字，而是让延迟、吞吐、扫描、等待、缓存和新鲜度共同支持同一个瓶颈结论。',
    },
    costs: [
      { choice: '以吞吐为唯一目标', cost: '可能通过提高并发获得更高 QPS，却让 p95、错误率和数据库争用恶化。', misread: '“QPS 上升就一定代表用户体验改善。”' },
      { choice: '为压测扩大连接池', cost: '能减少应用排队，但可能制造更多数据库锁竞争与内存压力，使尾延迟反而上升。', misread: '“等待长就应该继续加连接。”' },
      { choice: '频繁重建索引', cost: '可能短期改善读取，却带来长事务、额外 I/O、空间膨胀与复制延迟。', misread: '“定期重建所有索引一定更健康。”' },
    ],
    example: {
      title: '离线计算优化前后 p95，并分类吞吐、缓存、锁与复制证据',
      intent: '保持 20 次查询和结果不变，展示索引优化后的尾延迟差异，再用固定指标练习定位瓶颈。',
      setup: '两条命令只使用 Python 标准库；延迟、慢查询数量、缓存计数与复制延迟均为固定教学输入。',
      terms: [
        { name: '最近秩法', definition: '把 n 个样本升序排列后，取第 ceil(0.95×n) 个作为 p95；不同监控系统可能采用插值法。' },
        { name: 'TPS', definition: '每秒提交成功的事务数；只读 SELECT 可以增加 QPS，但通常不计入业务事务提交 TPS。' },
        { name: '长事务', definition: '执行或持有锁时间较长的事务，可能长期阻塞其他事务并推迟日志应用与清理。' },
      ],
      diagram: {
        kind: 'compare',
        title: '优化必须同时证明更快与相同',
        caption: '相同 20 次查询、相同书名结果：p95 从 300ms 降到 18ms，QPS 不变，因为窗口固定。',
        items: [
          { title: '延迟证据', detail: '优化前 20 个样本的 p95 为 300ms，优化后为 18ms。', tag: 'P95', tone: 'green' },
          { title: '吞吐证据', detail: '20 次查询都落在 4 秒窗口，QPS 均为 5.0。', tag: 'QPS', tone: 'blue' },
          { title: '正确性证据', detail: '返回标题列表逐项相同，避免用少读错数据伪装性能提升。', tag: 'RESULT', tone: 'orange' },
        ],
        footnote: 'p95 是样本统计值，不是所有用户的上限；生产还需要结合错误率、p99 与负载变化。',
      },
      commands: [
        {
          title: '用 Python 比较固定负载优化前后的 p95 与结果一致性',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import math
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
before_ms = [40, 45, 50, 55, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320]
after_ms = [8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15, 16, 16, 18, 18]
before_result = ['数据库系统概念', '算法导论', '数据结构', '数据分析基础']
after_result = ['数据库系统概念', '算法导论', '数据结构', '数据分析基础']
window_seconds = 4.0

def p95(samples):
    ordered = sorted(samples)
    rank = math.ceil(len(ordered) * 0.95)
    return ordered[rank - 1]

before_p95 = p95(before_ms)
after_p95 = p95(after_ms)
print(f'requests={len(before_ms)} window_s={window_seconds:.1f}')
print(f'before_p95_ms={before_p95} after_p95_ms={after_p95}')
print(f'before_qps={len(before_ms) / window_seconds:.1f} after_qps={len(after_ms) / window_seconds:.1f}')
print(f'result_equal={before_result == after_result}')
print('verdict=index-reduces-latency')
PY`,
          output: 'requests=20 window_s=4.0\nbefore_p95_ms=300 after_p95_ms=18\nbefore_qps=5.0 after_qps=5.0\nresult_equal=True\nverdict=index-reduces-latency\n',
          expect: '最近秩法取第 19 个样本，因此 p95 从 300ms 降到 18ms；固定窗口内 QPS 不变，返回结果逐项一致。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；只计算固定样本，没有运行真实压测。',
        },
        {
          title: '用 Python 计算 QPS、TPS、命中率并提示锁等待与复制延迟',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
queries = 1000
slow_queries = 80
committed = 120
rollback = 3
seconds = 10.0
buffer_hits = 92
buffer_accesses = 100
lock_wait_ms = 180
replica_lag_s = 3
qps = queries / seconds
tps = committed / seconds
slow_pct = slow_queries * 100 / queries
hit_pct = buffer_hits * 100 / buffer_accesses
verdict = 'lock-wait-and-lag' if lock_wait_ms > 100 and replica_lag_s > 0 else 'query-scan'
print(f'qps={qps:.1f} slow_pct={slow_pct:.1f} tps={tps:.1f} rollback={rollback}')
print(f'buffer_hit_pct={hit_pct:.1f} lock_wait_ms={lock_wait_ms} replica_lag_s={replica_lag_s}')
print(f'verdict={verdict}')
PY`,
          output: 'qps=100.0 slow_pct=8.0 tps=12.0 rollback=3\nbuffer_hit_pct=92.0 lock_wait_ms=180 replica_lag_s=3\nverdict=lock-wait-and-lag\n',
          expect: '1000 次查询/10 秒得到 QPS=100，120 次提交/10 秒得到 TPS=12；180ms 锁等待和 3 秒复制延迟提示不能只查索引。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；没有读取 MySQL 状态、日志或性能表。',
        },
      ],
      checkpoints: ['能区分吞吐量、QPS 与 TPS', '能用样本计算 p95 并解释长尾', '知道扫描、池等待、锁等待是不同证据', '优化回归必须同时检查结果一致性'],
      safety: '压测会消耗真实资源并影响业务；应使用隔离环境、限速和明确停止条件，分享诊断数据前脱敏。',
    },
    boundaries: {
      blocks: ['用平均值掩盖少量慢请求', '把吞吐提升当成正确优化', '混淆连接排队与锁等待', '把从库旧读误判为主库丢数据'],
      notBlocks: ['自动定位所有性能问题', '保证每个查询都命中 Buffer Pool', '消除写入、备份与复制带来的资源竞争', '让单个 p95 代表全部用户体验'],
    },
  },
  {
    id: 'mysql-replication',
    track: 'mysql',
    title: '主从复制、延迟与故障切换',
    english: 'REPLICATION / RELAY LOG / GTID / FAILOVER',
    summary: '复制把主库日志传到从库并重新应用；全量快照建立起点，IO 线程负责接收，SQL 线程负责重放，偏移、延迟与 GTID 用于判断进度和一致性。',
    icon: 'network',
    group: '复制与安全',
    dependencies: ['mysql-binlog'],
    dependents: [],
    philosophy: {
      problem: '业务需要横向读取、故障冗余和数据分发，但网络传输与日志重放不可能瞬间完成。主库已经更新的数据，读请求可能仍读到从库旧版本。',
      rejects: '从库“已连接”不等于“已追平”，GTID 集合相等也不自动代表所有业务状态都符合预期；半同步确认降低丢失窗口，却不等于分布式强一致。',
      counter: '把复制看成可度量的流水线：快照给起点，binlog 给增量，relay log 做中转，重放给当前状态；读写路由必须参考延迟和一致性要求。',
    },
    design: {
      abstractions: [
        { name: '全量快照与日志偏移', role: '全量复制建立一致的数据起点，binlog 偏移标记从哪一条日志之后开始接收增量，避免重复或遗漏。' },
        { name: 'IO 线程与 relay log', role: '从库 IO 线程连接主库并接收 binlog，写入本地中继日志；接收完成不代表 SQL 已经应用。' },
        { name: 'SQL 线程、GTID 与延迟', role: 'SQL 线程按顺序重放 relay log；GTID 标识已执行事务集合，偏移差和 Seconds_Behind_Master 帮助观察落后程度。' },
        { name: '半同步、读写分离与故障切换', role: '半同步等待至少一台从库确认日志；读写分离把部分读路由到从库，故障切换则把新主库角色与客户端路由一起迁移。' },
      ],
      principles: [
        '全量与增量必须衔接：快照对应的日志位置要准确，增量从该位置开始；位置错误会造成数据重复或缺失。',
        '接收位置与应用位置分开：IO 已下载到 relay log 的日志仍需 SQL 线程重放，单看连接状态无法证明从库可提供最新读。',
        '旧读是设计选择：允许异步从库承担普通查询可扩容，但要求读己之写的业务应走主库、等待追平或使用一致性路由。',
        '切换先防脑裂再改路由：确认旧主库停止写入或隔离，提升数据最完整的从库，并让所有客户端切换到同一新主库。',
        '延迟指标不能替代数据核验：Seconds_Behind_Master 可能因重放停滞或网络显示为零而失真，应同时比较日志位置、GTID 与关键数据。',
      ],
      history: [
        { when: '2000 年', what: 'MySQL 3.23 引入基础主从复制能力', why: '用二进制日志重放实现数据分发、冗余读取和备份基础。' },
        { when: '2008—2010 年', what: 'MySQL 5.1 引入基于行的日志，5.5 引入半同步复制', why: '行格式更易保证复杂数据的一致性，半同步降低提交后尚未到达从库的丢失窗口。' },
        { when: 'MySQL 5.6—5.7 时期', what: 'GTID 成为重要复制定位机制', why: '用全局事务标识替代单纯的文件与位置，简化故障切换和复制拓扑管理。' },
      ],
    },
    capabilities: [
      { name: '建立复制起点', sentence: '用全量快照与一致日志位置搭建从库，再从该位置持续接收增量日志。' },
      { name: '跟踪接收与应用', sentence: '分别理解 IO 线程写入 relay log 与 SQL 线程重放，避免把已下载误认为已生效。' },
      { name: '度量延迟与旧读', sentence: '通过主从偏移、GTID 集合与 Seconds_Behind_Master 判断追平程度和从库旧读风险。' },
      { name: '配置半同步确认', sentence: '在写入确认前等待从库接收日志，降低异步复制在主机故障时的数据丢失窗口。' },
      { name: '规划读写路由与切换', sentence: '按一致性要求选择主库或从库，并在故障切换时隔离旧主、提升新主和迁移客户端路由。' },
    ],
    path: {
      intent: '固定主库日志偏移为 10、从库已应用到 7，观察两笔更新造成的旧读、追平后的当前读，以及切换期间的路由变化。',
      environment: '主库有 12 本图书和两条增量更新；偏移 8 把《MySQL》价格从 45 改为 48，偏移 9 把库存从 8 改为 6。',
      steps: [
        { title: '全量快照建立偏移 10 起点', description: '从库先获得与某一日志位置一致的全量数据，再从该位置开始增量复制。快照完成不代表之后没有新日志。', terms: [{ name: '全量复制', definition: '把快照时刻的数据整体复制到从库，再衔接后续日志的复制方式。' }], state: '从库具备完整起点，主库继续产生日志。' },
        { title: 'IO 线程收到偏移 7', description: '主库当前已到偏移 10，但从库 IO 线程当前只收到偏移 7。relay log 是从库本地的日志中转文件。', terms: [{ name: 'relay log', definition: '中继日志，保存从主库接收、等待 SQL 线程应用的二进制日志。' }], state: '主库 10，从库接收 7，偏移差 3。' },
        { title: 'SQL 线程只应用到 7', description: '偏移 8 和 9 尚未重放，因此从库《MySQL》仍是 45 元、库存 8。此时读从库会得到旧版本，而不是主库最新状态。', terms: [{ name: 'SQL 线程', definition: '从库中读取并重放 relay log、把变更应用到本地数据的线程。' }], state: '从库应用 7，旧读价格 45、库存 8。' },
        { title: '应用两条增量后追平', description: 'SQL 线程依次应用偏移 8 和 9，从库位置变成 10，偏移差归零。再次读从库可得到价格 48、库存 6。', terms: [{ name: '日志偏移', definition: '二进制日志文件中的位置标记，用于精确说明从哪里开始接收或已经应用到哪里。' }], state: '从库应用 10，延迟偏移 0，读到最新值。' },
        { title: '半同步等待与超时分支', description: '主库提交前等待从库接收确认，可缩小丢失窗口；等待超时后可能按配置降级为异步，此时复制正常不代表确认一定到达。', terms: [{ name: '半同步复制', definition: '主库等待至少一台从库确认已接收日志后才完成提交确认的复制模式，仍不是所有节点强一致。' }], state: '及时收到确认（ACK）则返回提交成功；超时则降级或报错。' },
        { title: '隔离旧主并切换读写路由', description: '主库不可用时，选择 GTID 最完整的候选提升为新主。先隔离旧主避免双写，再把写请求指向新主；从库尚未追平时不提供强一致读。', terms: [{ name: '故障切换', definition: '把复制成员提升为新主并迁移客户端路由的过程；GTID 是用于核验候选进度的事务标识集合。' }, { name: '脑裂', definition: '两个节点同时接受写入且彼此不知情，造成数据分叉的危险状态。' }], state: '单一新主接受写，旧主被隔离，读路由按延迟选择。' },
      ],
      stateTable: {
        columns: ['阶段', '主库位置', '从库位置', '落后量', '《MySQL》从库读数', '路由结论'],
        rows: [
          ['全量起点', '继续增长', '快照位置', '随后增长', '快照值', '准备接收增量'],
          ['IO 接收', '10', '接收 7', '3', '价格 45/库存 8', '尚未追平'],
          ['SQL 应用', '10', '应用 7', '3', '旧版本', '强一致读走主库'],
          ['增量追平', '10', '应用 10', '0', '价格 48/库存 6', '从库可提供当前读'],
          ['半同步', '提交待确认', '接收待确认', '依网络而变', '可能旧', 'ACK 或超时降级'],
          ['故障切换', '旧主隔离', '候选提升', '按 GTID 核验', '选最完整候选', '写路由迁往新主'],
        ],
      },
      summary: '复制的健康不只看线程是否运行，而看日志是否接收、是否应用、落后多少以及读写路由是否符合一致性要求。',
    },
    costs: [
      { choice: '异步读写分离', cost: '读扩展性好、主库压力低，但普通从库可能返回旧数据，不适合未加约束的读己之写。', misread: '“查询打到从库，就一定和主库一样新。”' },
      { choice: '开启半同步', cost: '降低主机故障时的丢失窗口，但提交要多等一次网络确认，远端延迟或确认节点故障会影响写入。', misread: '“半同步就是所有从库都强一致。”' },
      { choice: '自动故障切换', cost: '缩短恢复时间，却引入误判、脑裂与路由一致性风险；需要隔离、仲裁、GTID 核验和演练。', misread: '“主库一超时就立刻提升任意从库。”' },
    ],
    example: {
      title: '模拟偏移 10 对 7 的旧读与追平，再演示 GTID 和切换路由',
      intent: '用固定两笔更新展示“收到日志”和“应用日志”的差异，并观察半同步超时后的风险与单一写主路由。',
      setup: '脚本只使用 Python 标准库和内存字典；偏移、GTID、ACK 与切换事件都是确定性的教学模拟。',
      terms: [
        { name: 'binlog', definition: 'MySQL 记录数据变更的二进制日志，是增量复制与恢复的重要输入。' },
        { name: 'GTID', definition: '全局事务标识，由源标识和事务序号组成，用于标记一个事务在复制拓扑中的身份。' },
        { name: 'Seconds_Behind_Master', definition: '复制状态中估计从库落后主库的秒数；为零不保证网络无延迟，也不替代一致性校验。' },
      ],
      diagram: {
        kind: 'flow',
        title: '接收、应用与路由是三个不同状态',
        caption: '主库偏移 10、从库应用 7 时出现旧读；应用 8、9 后追平，切换后只允许新主接受写。',
        items: [
          { title: '① IO 接收', detail: '日志进入 relay log，但本地数据尚未改变。', tag: 'relay log', tone: 'blue' },
          { title: '② SQL 应用', detail: '重放偏移 8、9，价格和库存更新为最新值。', tag: 'apply', tone: 'green' },
          { title: '③ 故障切换', detail: '隔离旧主、提升最完整候选，再迁移客户端写路由。', tag: 'single writer', tone: 'orange' },
        ],
        footnote: '从库位置追平只说明本地已应用这些日志；业务一致性仍需事务、数据校验和正确路由。',
      },
      commands: [
        {
          title: '用 Python 模拟主库偏移 10、从库偏移 7 的追平与旧读',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
master = {1: {'title': 'MySQL', 'price': 45.00, 'stock': 8}}
replica = {1: {'title': 'MySQL', 'price': 45.00, 'stock': 8}}
master_pos = 10
replica_pos = 7
events = [
    (8, 8, {'price': 48.00}),
    (9, 10, {'stock': 6}),
]

def read_row(db):
    row = db[1]
    return f'id=1 title={row["title"]} price={row["price"]:.2f} stock={row["stock"]}'

print(f'master_pos={master_pos} replica_pos={replica_pos} lag={master_pos - replica_pos}')
print(f'old_read {read_row(replica)}')
for event_offset, end_position, changes in events:
    replica[1].update(changes)
    replica_pos = end_position
    print(f'apply offset={event_offset} replica_pos={replica_pos}')
print(f'current_read {read_row(replica)}')
print(f'replica_pos={replica_pos} lag={master_pos - replica_pos} caught_up={replica_pos == master_pos}')
PY`,
          output: 'master_pos=10 replica_pos=7 lag=3\nold_read id=1 title=MySQL price=45.00 stock=8\napply offset=8 replica_pos=8\napply offset=9 replica_pos=10\ncurrent_read id=1 title=MySQL price=48.00 stock=6\nreplica_pos=10 lag=0 caught_up=True\n',
          expect: '从库落后 3 个日志位置时读到 45 元、库存 8；依次应用偏移 8 和 9 后变为 48 元、库存 6，偏移差归零。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；只更新内存字典，没有连接主库或从库。',
        },
        {
          title: '用 Python 模拟 GTID、半同步 ACK 与故障切换后的读写路由',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
master_gtid = {'mysql-a:1', 'mysql-a:2', 'mysql-a:3'}
replica_gtid = {'mysql-a:1', 'mysql-a:2'}
print(f'gtid_before={";".join(sorted(replica_gtid))}')
replica_gtid.add('mysql-a:3')
print(f'gtid_after={";".join(sorted(replica_gtid))}')
ack_received = True
print(f'semi_sync={"ack-received" if ack_received else "async-risk"}')
print(f'read_route={"replica" if replica_gtid == master_gtid else "primary"} lag=0')
ack_timeout = True
print(f'failure_semi_sync={"async-risk" if ack_timeout else "ack-received"}')
old_primary_isolated = True
new_primary = 'mysql-a'
print(f'old_primary_isolated={old_primary_isolated}')
print(f'write_route={new_primary}')
print('consistency=stale-read-possible')
PY`,
          output: 'gtid_before=mysql-a:1;mysql-a:2\ngtid_after=mysql-a:1;mysql-a:2;mysql-a:3\nsemi_sync=ack-received\nread_route=replica lag=0\nfailure_semi_sync=async-risk\nold_primary_isolated=True\nwrite_route=mysql-a\nconsistency=stale-read-possible\n',
          expect: '从库补齐 mysql-a:3 后读路由可到从库；另一分支模拟 ACK 超时并标记异步风险，切换时旧主被隔离，写路由只指向 mysql-a。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；没有网络 ACK、真实提升或客户端路由变更。',
        },
      ],
      checkpoints: ['能解释全量快照与增量日志如何衔接', '知道 IO 接收 relay log 不等于 SQL 已应用', '能用偏移和 GTID 判断复制进度', '理解旧读、半同步风险与防脑裂切换'],
      safety: '真实故障切换可能造成数据分叉和路由混乱；应在隔离环境演练，先确认旧主停止写入，再提升候选并迁移全部客户端。',
    },
    boundaries: {
      blocks: ['横向扩展只读查询', '为故障恢复提供复制副本', '按日志位置持续同步增量变更', '用 GTID 与延迟核验复制进度'],
      notBlocks: ['自动保证从库读取最新数据', '用半同步实现所有节点强一致', '在未隔离旧主时安全提升新主', '替代逻辑备份与恢复验证'],
    },
  },
  {
    id: 'mysql-security',
    track: 'mysql',
    title: '数据库安全：最小权限与输入边界',
    english: 'SECURITY / LEAST PRIVILEGE / PARAMETERIZED QUERY',
    summary: '数据库安全同时约束身份、权限、传输和输入：账号只能从允许主机连接，TLS 保护链路，最小权限限制动作，参数化让用户输入保持为数据。',
    icon: 'lock',
    group: '复制与安全',
    dependencies: ['mysql-client-protocol', 'mysql-sql-result-set', 'mysql-backup-recovery'],
    dependents: [],
    philosophy: {
      problem: '数据库保存业务数据，任何越权账号、明文链路、恶意书名或未加密备份都可能造成泄露与破坏。安全不能只依赖“SQL 写得小心”。',
      rejects: '认证通过不代表有权执行任意语句，主机白名单不等于应用授权；字符串转义也不是参数化的同义词，备份有副本更不等于备份安全。',
      counter: '把输入和权限当作多层边界：连接阶段验证账号、主机与 TLS，语句阶段验证最小权限，数据阶段使用参数绑定，操作阶段保留审计并加密备份。',
    },
    design: {
      abstractions: [
        { name: '账号与主机范围', role: 'MySQL 账号由用户名和允许连接的主机范围共同标识；reader@localhost 与 reader@应用网段 不是同一个登录身份。' },
        { name: '最小权限与 TLS', role: '最小权限只授予完成任务所需的操作；TLS 在客户端与服务端之间加密传输并验证服务端身份，减少窃听和冒充。' },
        { name: '参数化查询与注入边界', role: '参数化查询把 SQL 结构与参数分开传输；恶意书名再像命令，也只会作为普通字符串值参与比较。' },
        { name: '审计与备份加密', role: '审计记录谁在何时从何处执行了什么；备份加密保护离线副本，密钥必须与备份分开管理并验证可恢复性。' },
      ],
      principles: [
        '身份、位置与权限分别校验：先确认账号可从当前主机建立 TLS 连接，再由权限位决定该会话能执行哪些语句。',
        '默认只读、按需提权：查询服务不需要 UPDATE、建表或删表（DDL）、读写服务器文件（FILE）；临时提权要有期限、审批和回收记录。',
        '结构永由代码控制：表名、列名等结构部分只能来自固定白名单，书名和价格等值必须绑定为参数，不能拼进 SQL。',
        '副本也要安全：备份会集中更多数据，应加密、限制访问、记录审计并定期恢复验证，不能只检查文件是否存在。',
        '错误信息不泄露内部细节：向用户返回通用失败，把账号、主机、SQL 结构与权限证据写入受保护的审计日志。',
      ],
      history: [
        { when: '1990 年代末', what: 'MySQL 引入基于用户名和主机的账号体系', why: '让同一服务器区分不同来源与用途的登录者，实施差异化权限。' },
        { when: '2000 年代', what: 'Prepared Statement 成为常见数据库接口能力', why: '把 SQL 结构与参数分离，降低拼接导致的 SQL 注入风险。' },
        { when: 'MySQL 5.7—8.0 时期', what: 'TLS、加密与审计能力持续完善', why: '应对传输窃听、身份冒充、合规审计和备份副本泄露风险。' },
      ],
    },
    capabilities: [
      { name: '限定账号来源', sentence: '按用户与主机范围创建账号，使数据库只接受预期客户端来源的连接。' },
      { name: '落实最小权限', sentence: '为查询服务只授予必要的表或视图读取权限，越权更新在数据库层直接拒绝。' },
      { name: '保护传输链路', sentence: '用 TLS 加密客户端与服务器通信并验证服务端证书，拒绝不符合策略的明文连接。' },
      { name: '阻断注入边界', sentence: '用参数绑定处理书名等值输入，即使用户内容包含引号、分号或 DROP 也只作为数据。' },
      { name: '审计与保护备份', sentence: '记录连接和越权操作，使用生产级加密保护备份并分离管理密钥与访问权限。' },
    ],
    path: {
      intent: '验证 reader 账号只能从 localhost 经 TLS 登录，恶意书名被当作参数，越权更新被拒绝，并留下审计与加密备份状态。',
      environment: '固定书店有 12 本书；reader@localhost 只有 SELECT，连接要求 TLS，所有操作都在内存中模拟。',
      steps: [
        { title: '限定账号与主机', description: '应用使用 reader@localhost，而不是可以远程登录的宽泛账号。客户端还必须来自允许主机，账号存在不代表任何来源都能连接。', terms: [{ name: '账号主机范围', definition: 'MySQL 登录身份的主机部分，用于限制该账号允许从哪些客户端地址或主机连接。' }], state: 'reader@localhost 仅允许预期来源。' },
        { title: '要求 TLS 连接', description: '客户端校验服务端证书并建立加密通道。未启用 TLS 时，即使账号密码正确，也应按连接策略拒绝。', terms: [{ name: 'TLS', definition: '传输层安全协议，提供加密、完整性保护和身份验证；本模块不自行实现 TLS。' }], state: 'TLS 连接允许，明文连接拒绝。' },
        { title: '把恶意书名当参数', description: '书名 Python\'; DROP TABLE books; -- 被作为普通参数与 title 列比较。SQL 结构仍是固定 SELECT，引号和分号不会改变语句边界。', terms: [{ name: '参数化查询', definition: '先确定 SQL 结构，再通过协议绑定值；数据库不把参数内容重新解析为 SQL。' }], state: '匹配 0 行，12 本书与表结构保持不变。' },
        { title: '拒绝越权更新', description: 'reader 只有 SELECT。即使它成功登录，也无法把《MySQL》价格改成 99；权限检查发生在数据库执行层。', terms: [{ name: '最小权限', definition: '只授予完成工作所必需的权限，不用管理员账号承担普通查询任务。' }], state: 'UPDATE 被拒绝，价格仍为 45.00。' },
        { title: '记录审计证据', description: '审计记录账号、来源、动作、对象、结果与时间。这里只记录固定教学事件，不在输出中写入密码或敏感参数原文。', terms: [{ name: '审计日志', definition: '记录数据库身份与操作事件的安全证据，用于追溯、告警和合规检查。' }], state: 'reader UPDATE DENIED 可追溯。' },
        { title: '加密备份并保护密钥', description: '备份副本使用生产级 AES-256-GCM 等认证加密，密钥由独立密钥系统管理。教学脚本只用异或演示“密文不等于原文”，不能用于真实安全。', terms: [{ name: '认证加密', definition: '同时保护数据机密性与完整性、可检测篡改的加密方式；教学异或示例不提供这些保证。' }], state: '备份以教学密文保存，生产方案明确为 AES-256-GCM。' },
      ],
      stateTable: {
        columns: ['检查点', '身份/输入', '执行条件', '模拟结果', '数据变化', '证据'],
        rows: [
          ['账号主机', 'reader@localhost', '来源匹配', '允许认证', '无', '账号范围'],
          ['TLS 策略', 'reader 会话', '加密通道', 'TLS 允许/明文拒绝', '无', '连接策略'],
          ['恶意书名', '绑定参数', 'SELECT 权限', '匹配 0 行', '仍 12 本书', '参数未解析为 SQL'],
          ['越权更新', 'reader 会话', '缺少 UPDATE', 'DENIED', '价格仍 45.00', '权限拒绝'],
          ['操作审计', 'reader UPDATE', '记录事件', '已记录', '无', '审计摘要'],
          ['备份保护', 'CSV 字节', '加密与独立密钥', '教学密文', '原文不在密文中', 'AES-256-GCM 生产建议'],
        ],
      },
      summary: '安全边界必须同时覆盖连接身份、TLS、权限、输入与副本保护；任何一层都不能替代其他层。',
    },
    costs: [
      { choice: '使用高权限共享账号', cost: '配置简单，却扩大被盗后的破坏范围，并使审计难以归属到具体应用或人员。', misread: '“所有服务都用管理员账号最省事。”' },
      { choice: '强制 TLS 与证书校验', cost: '降低窃听和冒充风险，但增加证书签发、轮换、时钟与信任链运维成本。', misread: '“加密通道开启后就不需要验证证书。”' },
      { choice: '加密备份并管理密钥', cost: '保护离线副本，却要求密钥轮换、权限分离与恢复演练；备份和密钥一起泄露会失去保护。', misread: '“备份文件加密了，密钥放同目录也没关系。”' },
    ],
    example: {
      title: '离线验证恶意输入、越权拒绝、TLS 策略与备份教学密文',
      intent: '证明书名只作为数据、reader 不能更新，并观察审计和备份加密的操作边界。',
      setup: '脚本只使用 Python 标准库与固定 12 本图书；不连接 MySQL、不生成真实 TLS 证书、不使用第三方加密库。',
      terms: [
        { name: 'SQL 注入', definition: '攻击者把输入内容变成 SQL 结构的一部分，从而改变查询意图或执行额外命令。' },
        { name: 'SELECT 权限', definition: '允许读取指定对象的权限；它不包含 UPDATE、INSERT、DELETE 或建表权限。' },
        { name: '教学异或', definition: '把每个字节与固定值做异或的演示变换；它没有安全密钥管理，不能替代生产加密。' },
      ],
      diagram: {
        kind: 'layers',
        title: '四道边界，各回答一个问题',
        caption: '身份与 TLS 决定能否连接，权限决定能做什么，参数化决定输入是不是数据，加密与审计保护事后证据。',
        items: [
          { title: '连接边界', detail: 'reader@localhost 来源匹配，TLS 允许、明文拒绝。', tag: '身份', tone: 'blue' },
          { title: '执行边界', detail: 'SELECT 可读，UPDATE 因缺少权限被拒绝。', tag: '权限', tone: 'orange' },
          { title: '输入边界', detail: '恶意书名作为参数比较，不改变 SQL 结构。', tag: '参数', tone: 'green' },
        ],
        footnote: '备份加密与审计是另外两层保护；教学异或只展示密文形式，不可用于生产。',
      },
      commands: [
        {
          title: '用 Python 模拟恶意书名被当作数据而不是 SQL 命令',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
books = [
    (1, '数据库系统概念'), (2, '算法导论'), (3, '数据结构'),
    (4, '数据分析基础'), (5, '小王子'), (6, '活着'),
    (7, '人类简史'), (8, '万历十五年'), (9, '经济学原理'),
    (10, '思考，快与慢'), (11, '海底两万里'), (12, '时间简史'),
]
malicious_title = "Python'; DROP TABLE books; --"

def parameterized_select(title):
    sql = 'SELECT id,title FROM books WHERE title = ?'
    return [book for book in books if book[1] == title]

matches = parameterized_select(malicious_title)
print('query=SELECT id,title FROM books WHERE title = ?')
print(f'param={malicious_title}')
print(f'matched={len(matches)} books_after={len(books)}')
print('table_exists=True')
print('injection=treated-as-data')
PY`,
          output: "query=SELECT id,title FROM books WHERE title = ?\nparam=Python'; DROP TABLE books; --\nmatched=0 books_after=12\ntable_exists=True\ninjection=treated-as-data\n",
          expect: '问号和参数分离，恶意内容只参与字符串等值比较；没有匹配行，12 本书和表都保持不变。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；没有构造或执行真实 SQL，也没有启动数据库。',
        },
        {
          title: '用 Python 模拟 TLS 准入、越权更新拒绝、审计与备份教学密文',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
account = {'user': 'reader', 'host': 'localhost', 'permissions': {'SELECT'}}
price = 45.00

def connect(source, tls):
    return source == account['host'] and tls

def update(current, value):
    if 'UPDATE' not in account['permissions']:
        return current, 'DENIED'
    return value, 'ALLOWED'

def teaching_xor(data):
    return bytes(value ^ 0x5A for value in data)

print(f'account={account["user"]} host={account["host"]} tls=True')
print(f'connect_tls={"allowed" if connect("localhost", True) else "denied"}')
print(f'connect_plaintext={"denied" if not connect("localhost", False) else "allowed"}')
price, decision = update(price, 99.00)
print(f'update id=1 price=99.00 result={decision}')
print(f'price_after={price:.2f}')
print(f'audit={account["user"]} UPDATE {decision}')
payload = b'id,title,price\\n1,MySQL,45.00\\n'
ciphertext = teaching_xor(payload)
print(f'backup_encrypted={ciphertext != payload} cipher=teaching-xor bytes={len(ciphertext)}')
print('production_cipher=AES-256-GCM')
PY`,
          output: 'account=reader host=localhost tls=True\nconnect_tls=allowed\nconnect_plaintext=denied\nupdate id=1 price=99.00 result=DENIED\nprice_after=45.00\naudit=reader UPDATE DENIED\nbackup_encrypted=True cipher=teaching-xor bytes=29\nproduction_cipher=AES-256-GCM\n',
          expect: '来源和 TLS 都满足才允许连接；reader 缺少 UPDATE 权限，价格保持 45.00；审计记录拒绝，备份以 29 字节教学密文保存。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；TLS 与权限是策略模拟，异或变换不可用于真实备份加密。',
        },
      ],
      checkpoints: ['能区分账号主机范围与语句权限', '知道 TLS 需要加密与证书身份验证', '理解参数化查询为什么能阻断 SQL 注入', '知道审计与备份加密是独立保护层'],
      safety: '不要在生产使用共享管理员账号或自行实现加密；备份密钥应独立管理，恢复演练与权限审计需要定期执行。',
    },
    boundaries: {
      blocks: ['任意来源使用同一高权限账号', '把用户输入拼接进 SQL 结构', '明文传输数据库凭据与数据', '未加密、未审计地保存备份副本'],
      notBlocks: ['替代应用层业务授权', '自动阻止所有合法但危险的高负载查询', '用教学异或提供生产机密性', '保证证书、密钥与备份永不泄露'],
    },
  },
]
