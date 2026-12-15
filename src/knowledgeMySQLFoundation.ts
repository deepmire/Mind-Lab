import type { KnowledgeModule } from './knowledgeTypes'

/**
 * MySQL 基础的前四个模块。
 * 七章顺序固定为 philosophy、design、capabilities、path、costs、example、boundaries。
 * 两条命令均为 Python 标准库内存模拟：离线、确定、无子进程、不连接 MySQL。
 * 书店角色、商品表和订单表全部虚构；任何密码标记都只用于教学，不是真实凭据。
 */
export const mysqlFoundationModules: KnowledgeModule[] = [
  {
    id: 'mysql-mental-model',
    track: 'mysql',
    group: '数据库基础',
    dependencies: [],
    dependents: [],
    icon: 'database',
    title: 'MySQL 心智模型：一条 SQL 怎样穿过服务器',
    english: 'CLIENT / SERVER / ENGINE',
    summary: '数据库是按预先约定的结构长期保存数据、并支持多人同时使用的系统；MySQL 是数据库服务器软件，也就是在服务器上接收查询并管理数据的程序。SQL（结构化查询语言）是人们用来查询和修改数据的共同语言。本模块先回答一条查询从提出到返回经过了哪些角色，再逐步解释这些角色怎样协作。',
    philosophy: {
      problem: '书店停业后，商品价格、库存和订单仍要保留；营业时又可能同时有下单、改库存和查订单。收银程序就是使用数据库的应用（软件）。普通文件虽然能保存文字，却没有天然的列规则、并发（多人同时操作）协调和故障恢复（重新打开后找回已提交变化）。若只在脑中想象“SQL 去数据库拿一行”，就无法解释多人同时写入时谁先谁后，也无法解释断电后哪些改动还在。',
      rejects: 'MySQL 不是普通文件的别名，更不是一块永远不会出错、永远不会满的万能硬盘。服务器会宕机，磁盘会损坏，账号可能无权限（没有读取或修改的授权），约束（数据库强制检查的写入规则）可能拒绝写入，并发操作也可能等待或失败。把“执行了一条 SQL”直接等同于“永久成功”，会掩盖错误与恢复边界。',
      counter: '先把书店想成有柜台和仓库的机构：收银员把写清要求的单据交给柜台，服务器核对身份并安排仓库组件取货，取货变化写入记录，最后把清单交回收银员。这个比喻只建立职责分工；真正的表、约束、事务和日志会在后续模块逐步补上。',
    },
    design: {
      abstractions: [
        { name: '表', role: '数据库中按固定字段保存同类记录的结构，例如一张商品表；可以把它想成列名固定、每行一件商品的电子表格，但数据库会额外检查规则。' },
        { name: '客户端', role: '代表用户发送 SQL 的程序，例如书店收银程序；它不自己保存整座数据库，而是向服务器提出请求。' },
        { name: '服务器', role: '接收连接、检查账号和权限（账号能执行哪些操作）、协调查询与写入的 MySQL 软件进程；一台物理电脑可以运行多个这样的服务。' },
        { name: '连接', role: '客户端与服务器之间为连续通信建立的通道，SQL 通过它发送，结果也通过它返回。' },
        { name: '事务', role: '把一组数据库操作当作一个工作单元，通常要么整体提交（确认完成），要么整体撤销；它是理解并发与恢复的重要边界。' },
        { name: '存储引擎', role: 'MySQL 内部真正保存和读取表数据的组件，不同引擎在事务、锁（临时限制其他操作访问的机制）和恢复方面有不同能力。' },
        { name: '结果集', role: '查询返回的一组列定义和多行数据，相当于一张只在本次请求中交付的临时清单。' },
        { name: '日志', role: '服务器追加记录变化或事件的顺序文件；重做日志服务崩溃恢复（重新打开后重做已提交变化），撤销日志支持回滚（撤销尚未提交的操作），二进制日志记录可对外复制（同步到其他服务器）的数据变化，错误日志记录服务诊断事件。' },
      ],
      principles: [
        '客户端负责表达意图，服务器负责授权和执行：写出 SQL 不代表一定有权限（读取或修改数据的授权）。',
        '连接是通信通道，不是数据本身：断线会结束当前会话（这次登录后的工作上下文），但已提交且已写入长期存储的数据不会随通道一起消失。',
        '存储引擎承担数据落地：SQL 的逻辑结果与数据如何存盘、加锁、恢复是两个相关但不同的问题。',
        '并发需要协调：多人同时操作时，数据库决定哪些操作可同时进行、哪些必须等待，以及冲突如何暴露。',
        '日志是恢复证据而非魔法：恢复依赖完整日志、正确配置和可用备份（另行保存的可恢复副本），不能推导出永不出错。',
      ],
      history: [
        { when: '1995 年', what: 'MySQL 的首个公开版本发布', why: '它以客户端/服务器方式提供用表组织数据的能力，让应用通过网络提交 SQL，而不是直接编辑数据文件。' },
        { when: '2005 年', what: 'MySQL 5.0 加入在服务器端保存复杂操作规则的能力', why: '数据库不再只是存取表，还能在服务器端表达更复杂的业务规则与操作组合。' },
        { when: '2010 年', what: 'MySQL 5.5 将 InnoDB（一种存储引擎）设为默认存储引擎', why: 'InnoDB 提供事务与崩溃恢复能力，使“提交”和“故障后恢复”成为更核心的使用边界。' },
      ],
    },
    capabilities: [
      { name: '定位请求角色', sentence: '看到一条查询时，能指出客户端、服务器、连接和存储引擎各自负责什么。' },
      { name: '区分数据与通道', sentence: '能解释 SQL 和结果集为什么必须经过连接，而长期数据并不住在客户端程序里。' },
      { name: '理解并发来源', sentence: '能说明多个收银窗口同时下单为什么需要数据库协调，而不是各自改同一份普通文件。' },
      { name: '读懂结果边界', sentence: '看到查询结果时，知道它只是本次返回的清单，不等于数据库永久保证这些值不会变化。' },
      { name: '识别恢复证据', sentence: '遇到断电或崩溃时，能提出检查提交状态、日志、备份和引擎配置，而不是盲目宣称数据一定还在。' },
    ],
    path: {
      intent: '让店员小周从收银客户端查询有货商品，依次穿过连接、服务器、InnoDB 存储引擎和日志层，最后得到有序结果集；再加入两个窗口同时扣库存与崩溃恢复分支。',
      environment: '纯内存教学模拟：客户端、服务器、商品行、连接状态和日志均由 Python 字典与列表表示；不创建套接字，不读写磁盘，不连接 MySQL。',
      steps: [
        { title: '客户端写清查询意图', description: '小周输入 SELECT，意思是“读取”；WHERE 表示只保留库存大于零的行，ORDER BY 表示按商品编号排序。客户端把这段 SQL 交给连接，不自己去仓库找数据。', terms: [{ name: 'SQL', definition: '结构化查询语言，用固定关键字表达读取、新增、修改或删除数据的意图。' }, { name: 'SELECT', definition: 'SQL 中用于读取数据的关键字；它不是修改商品库存的命令。' }], state: '客户端=收银程序；SQL=读取有货商品；商品表尚未被访问。' },
        { title: '连接把 SQL 送到服务器', description: '客户端先与服务器建立连接，再把 SQL 文本发送过去。这里使用 TCP（传输控制协议），即两台程序之间可靠双向通信的一套规则；连接只负责搬运，不理解商品含义。', terms: [{ name: 'TCP', definition: '传输控制协议，为通信双方提供可靠、有序的双向字节传输。' }, { name: '连接', definition: '客户端与服务器之间持续通信的逻辑通道，SQL 和结果都沿它传递。' }], state: '客户端→服务器：连接已建立；待处理消息=SELECT 查询。' },
        { title: '服务器安排执行', description: '服务器接收 SQL，检查语句结构与账号权限，再决定由哪个存储引擎处理。这里把 InnoDB 作为实际存取表行的组件；它不是另一个独立网络服务。', terms: [{ name: '权限', definition: '服务器对某个账号能否读取或修改指定对象的授权；语句正确不代表有权执行。' }, { name: 'InnoDB', definition: 'MySQL 常用的事务型存储引擎，负责行数据、锁以及崩溃恢复等工作。' }], state: '服务器=语句结构合法且权限通过；执行者=InnoDB；尚未返回清单。' },
        { title: '存储引擎筛选商品行', description: 'InnoDB 在 bookstore_products 表中逐行比较 stock，保留大于零的商品，再按 product_id 从小到大排列。这一步产生列定义和行数据，也就是结果集。', terms: [{ name: '行', definition: '表中代表一件商品或一张订单的一条记录。' }, { name: '列', definition: '表中每行都有的一个命名字段，例如商品编号或库存。' }, { name: '结果集', definition: '一次查询返回的列定义与多行数据，是本次响应的内容。' }], state: '筛选 stock>0；按 product_id 升序；结果集包含 3 件商品。' },
        { title: '写入变化与日志分层', description: '查询通常不改数据；两个窗口同时下单时，会竞争同一商品库存。数据库可用行锁（暂时限制某一行被其他操作修改的机制）协调先后。事务把一组操作当作一个工作单元；重做日志记住已提交变化以支持崩溃恢复，撤销日志保存回滚所需信息，二进制日志保存可对外复制的数据变化。', terms: [{ name: '事务', definition: '把一组数据库操作当作一个工作单元，通常要么整体提交，要么整体撤销。' }, { name: '重做日志', definition: '记录表数据块的变化、帮助服务器崩溃后重做已提交工作的日志。' }, { name: '撤销日志', definition: '记录修改前的信息，用于撤销尚未提交的操作。' }], state: '正常查询：只读、无库存扣减；并发分支：窗口甲先提交，窗口乙因库存不足拒绝；恢复分支：重放已提交变化。' },
        { title: '结果返回，连接继续或关闭', description: '服务器把结果集编码后沿连接返回，客户端得到列名和数据行。一次查询完成不等于连接立即关闭；程序可以复用连接，也可以在结束工作时主动关闭。', terms: [{ name: '会话', definition: '一次认证成功后，服务器为连接保留的工作上下文，可包含账号身份和会话设置。' }, { name: '关闭连接', definition: '结束客户端与服务器之间的通信通道；它不直接删除已经持久化的商品和订单。' }], state: '客户端收到 3 行有序结果；当前会话可复用；若关闭，服务器释放该会话资源。' },
      ],
      stateTable: {
        columns: ['阶段', '客户端', '服务器 / 引擎', '数据与日志', '输出 / 分支'],
        rows: [
          ['表达查询', '生成 SELECT', '尚未收到', '商品表不变', '只提出读取意图'],
          ['建立并发送', '通过 TCP 发送 SQL', '接收消息', '商品表不变', '通道已连接'],
          ['授权与安排', '等待响应', '检查权限，调用 InnoDB', '准备读取行', '执行者已确定'],
          ['筛选与排序', '等待响应', '比较 stock 并排序', '读取商品行', '得到 3 行结果集'],
          ['并发与日志', '两个窗口提出扣减', '协调先后顺序', '已提交变化进重做日志；二进制日志记录变化', '一个成功，一个因无库存拒绝'],
          ['交付结果', '收到列与行', '编码并发送', '查询不改商品表', '清单返回；会话可复用或关闭'],
        ],
      },
      summary: '一条 SQL 由客户端表达，经连接进入服务器，再由存储引擎处理并返回结果集。长期数据、并发协调和日志恢复属于服务器职责；“查询成功”与“任何故障下永久不丢数据”不是同一个承诺。',
    },
    costs: [
      { choice: '客户端/服务器分工', cost: '客户端无需保存整座数据库，但每次访问都依赖网络、服务器容量与权限配置。', misread: 'SQL 是客户端直接在本地商品文件里翻找数据。' },
      { choice: '存储引擎管理数据与恢复', cost: '获得约束、并发和恢复能力，但增加内存、日志、维护和备份成本。', misread: '使用 MySQL 后不需要监控磁盘，也不需要备份。' },
      { choice: '用日志记录变化', cost: '提高崩溃恢复与数据复制能力，但日志写入会增加磁盘开销并需要保留空间。', misread: '日志越多越好，删除或缩短日志不会影响恢复。' },
    ],
    example: {
      title: '一条有货商品查询的服务器旅程',
      intent: '固定书店角色和两张自定义表，展示读取查询的完整路径，再让两个收银窗口竞争最后一件商品，并在教学崩溃点重放已提交变化。',
      setup: '角色：顾客小林选书，店员小周操作收银程序。自定义表 bookstore_products 保存商品编号、书名、价格、库存和备注；bookstore_orders 保存订单编号、商品编号、数量与状态。所有数据、账号标签和连接编号均为虚构。',
      terms: [{ name: '教学模拟', definition: '用固定规则在内存里重演关键状态，帮助观察职责与顺序；它不是真实 MySQL 的性能或网络测试。' }],
      diagram: {
        kind: 'flow',
        title: '查询向上返回，日志向下落地',
        caption: 'SQL 从客户端流向服务器；结果集沿原连接返回。写入路径才需要同步记录相应日志。',
        items: [
          { title: '收银客户端', detail: '小周提交读取有货商品的 SQL。', tag: '意图', tone: 'blue' },
          { title: '连接与服务器', detail: 'TCP 搬运消息，服务器检查权限。', tag: '通道', tone: 'blue' },
          { title: 'InnoDB', detail: '筛选 bookstore_products 的商品行。', tag: '执行', tone: 'green' },
          { title: '结果集', detail: '按商品编号返回列名与 3 行数据。', tag: '响应', tone: 'green' },
          { title: '日志层', detail: '重做、撤销和二进制日志各负其责。', tag: '写入', tone: 'orange' },
          { title: '崩溃恢复', detail: '依据已提交变化重做，不伪造未提交成功。', tag: '边界', tone: 'muted' },
        ],
        footnote: '真实 MySQL 还有语句结构检查、执行方式选择、缓存（临时保存重复计算的结果）、权限和网络通信细节；本图只突出最小心智模型。',
      },
      commands: [
        {
          title: 'Python 模拟 SQL 从客户端到结果集',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

products = [
    {"product_id": 1, "title": "MySQL 入门", "price_fen": 5900, "stock": 8, "note": None},
    {"product_id": 2, "title": "SQL 练习册", "price_fen": 4200, "stock": 0, "note": None},
    {"product_id": 3, "title": "数据库原理", "price_fen": 7800, "stock": 3, "note": "教材"},
    {"product_id": 4, "title": "书店帆布袋", "price_fen": 1200, "stock": 12, "note": None},
]
sql = "SELECT product_id,title,price_fen FROM bookstore_products WHERE stock > 0 ORDER BY product_id"
events = [
    {"layer": "客户端", "action": "构造并发送 SQL", "value": sql},
    {"layer": "连接", "action": "通过虚构 TCP 通道传输"},
    {"layer": "服务器", "action": "检查权限", "value": "shop_app 读取权限通过"},
    {"layer": "InnoDB", "action": "读取行、筛选 stock>0、按 product_id 排序"},
]
columns = ["product_id", "title", "price_fen"]
rows = [[row[column] for column in columns] for row in products if row["stock"] > 0]
events.append({"layer": "结果集", "action": "沿连接返回列定义和行", "columns": columns, "rows": rows})
result = {
    "scenario": "书店有货商品查询",
    "connection": {"tcp": "教学通道", "state": "已建立"},
    "events": events,
    "engine": "InnoDB 内存模拟",
    "mutated_tables": [],
    "result_set": {"column_count": len(columns), "columns": columns, "row_count": len(rows), "rows": rows},
    "session_after_query": "保持可复用",
}
print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
PY`,
          output: `{"connection":{"state":"已建立","tcp":"教学通道"},"engine":"InnoDB 内存模拟","events":[{"action":"构造并发送 SQL","layer":"客户端","value":"SELECT product_id,title,price_fen FROM bookstore_products WHERE stock > 0 ORDER BY product_id"},{"action":"通过虚构 TCP 通道传输","layer":"连接"},{"action":"检查权限","layer":"服务器","value":"shop_app 读取权限通过"},{"action":"读取行、筛选 stock>0、按 product_id 排序","layer":"InnoDB"},{"action":"沿连接返回列定义和行","columns":["product_id","title","price_fen"],"layer":"结果集","rows":[[1,"MySQL 入门",5900],[3,"数据库原理",7800],[4,"书店帆布袋",1200]]}],"mutated_tables":[],"result_set":{"column_count":3,"columns":["product_id","title","price_fen"],"row_count":3,"rows":[[1,"MySQL 入门",5900],[3,"数据库原理",7800],[4,"书店帆布袋",1200]]},"scenario":"书店有货商品查询","session_after_query":"保持可复用"}
`,
          expect: '结果集列序严格为 product_id、title、price_fen，行序为 1、3、4，且查询没有修改商品表。',
          note: '已在 Git Bash 用 Python 3.11.9 实跑；Python 只在内存中筛选固定列表；连接和 InnoDB 均为教学标签，没有真实协议或数据库调用。',
        },
        {
          title: 'Python 模拟并发扣库存与已提交恢复',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

stock = 1
attempts = [
    {"window": "窗口甲", "transaction": "tx-1", "requested": 1},
    {"window": "窗口乙", "transaction": "tx-2", "requested": 1},
]
decisions = []
committed = []
for attempt in attempts:
    if stock >= attempt["requested"]:
        stock -= attempt["requested"]
        attempt["decision"] = "提交成功"
        committed.append({"transaction": attempt["transaction"], "before": 1, "after": 0, "committed": True})
    else:
        attempt["decision"] = "拒绝：库存不足，未提交"
    decisions.append(attempt)
crash_stock = 1
recovered_stock = crash_stock
for change in committed:
    recovered_stock = change["after"]
result = {
    "scenario": "两个收银窗口同时购买最后一件商品",
    "schedule": "固定为窗口甲先获得行锁，窗口乙后检查",
    "attempts": decisions,
    "stock_before_crash": stock,
    "simulated_crash": True,
    "recovery": {
        "redo": [{"transaction": "tx-1", "action": "重放已提交的库存变化"}],
        "undo": [{"transaction": "tx-2", "action": "无已提交变化可保留"}],
        "binlog": [{"transaction": "tx-1", "action": "记录可复制的已提交变化"}],
        "recovered_stock": recovered_stock,
    },
    "orders_committed": 1,
    "orders_rejected": 1,
}
print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
PY`,
          output: `{"attempts":[{"decision":"提交成功","requested":1,"transaction":"tx-1","window":"窗口甲"},{"decision":"拒绝：库存不足，未提交","requested":1,"transaction":"tx-2","window":"窗口乙"}],"orders_committed":1,"orders_rejected":1,"recovery":{"binlog":[{"action":"记录可复制的已提交变化","transaction":"tx-1"}],"recovered_stock":0,"redo":[{"action":"重放已提交的库存变化","transaction":"tx-1"}],"undo":[{"action":"无已提交变化可保留","transaction":"tx-2"}]},"scenario":"两个收银窗口同时购买最后一件商品","schedule":"固定为窗口甲先获得行锁，窗口乙后检查","simulated_crash":true,"stock_before_crash":0}
`,
          expect: '窗口甲提交后库存为 0，窗口乙明确被拒绝；崩溃后从旧值 1 恢复为已提交的 0，订单成功数与拒绝数都为 1。',
          note: '已在 Git Bash 用 Python 3.11.9 实跑；固定调度展示最简竞争，不模拟真实数据库更复杂的竞争处理；重做日志恢复已提交变化，拒绝分支没有被伪装成成功订单。',
        },
      ],
      checkpoints: [
        '能按顺序说出客户端、连接、服务器、存储引擎和结果集的职责',
        '能解释只读查询为什么不修改商品表',
        '能说明两个窗口为什么不能同时把同一件库存扣成负数',
        '能区分重做日志、撤销日志与二进制日志的教学职责',
      ],
      safety: '命令只操作内存中的虚构商品，不连接 MySQL、不写数据库文件。不要在真实书店数据库里故意制造崩溃、删除日志或并发抢库存来复现本示例。',
    },
    boundaries: {
      blocks: ['不能由流程图推出真实 MySQL 的网络通信格式', '不能解释所有存储引擎的差异与内部数据结构', '不能替代权限、备份、监控和故障演练方案', '不能保证日志存在就一定完整恢复所有数据'],
      notBlocks: ['不要求读者学过编程，命令可直接复制运行', '不阻止继续学习连接、SQL 与表结构', '不把 MySQL 局限在某一款操作系统或客户端', '不意味着必须先掌握所有内部模块才能使用数据库'],
    },
  },
  {
    id: 'mysql-client-protocol',
    track: 'mysql',
    group: '数据库基础',
    dependencies: ['mysql-mental-model'],
    dependents: [],
    icon: 'lock',
    title: '连接、认证与会话',
    english: 'TCP / AUTH / SESSION',
    summary: '客户端与 MySQL 服务器先通过 TCP（传输控制协议）建立通信通道，再完成握手：双方说明连接版本与能力。认证是服务器核对账号和密码的过程；只有认证成功，才会建立会话，也就是这条连接独有的工作上下文。会话变量影响当前会话，关闭连接后服务器释放相应资源。',
    philosophy: {
      problem: '书店收银程序知道 SQL，却还不知道自己正在和哪台服务器说话。网络连接成功只说明两个程序能通信，不说明账号正确、权限（能读取或修改哪些数据）足够或可以开始查订单。若把“端口（服务器上的通信入口编号）能连上”当作“已经登录”，就会把网络故障、密码错误和无权限混为一谈。',
      rejects: '认证不是把密码当公开标签发送就结束，也不是所有账号都能从任意地址登录。错误密码必须被拒绝，且不能在失败后留下一个可用会话；同样，连接成功也不等于以后每次 SQL 都自动拥有权限。',
      counter: '把登录想成进入仓库：先找到仓库大门相当于 TCP 连接；门卫核对协议和身份相当于握手与认证；进门后拿到的工作牌、当前语言和时区相当于会话状态；离开时交回工作牌并释放位置。工作牌只在这次进入期间有效。',
    },
    design: {
      abstractions: [
        { name: 'TCP 连接', role: '客户端与服务器之间的可靠双向通信通道；本模块只模拟建立与关闭，不发送真实网络数据。' },
        { name: '握手', role: '建立连接初期双方交换协议版本、能力和认证相关信息的约定过程，让双方确认如何继续通信并选择兼容的认证流程。' },
        { name: '账号', role: '服务器中用于登录的身份记录，可包含账号名、允许来源主机和认证方式；它与数据库内的业务权限相关但不等同。' },
        { name: '认证插件', role: '服务器与客户端约定的密码验证方法；本模块只模拟验证成功或失败，不实现真实算法。' },
        { name: '认证', role: '服务器验证来访者是否确实对应某个账号的过程；失败时应拒绝建立会话。' },
        { name: '会话变量', role: '只对当前会话生效的设置，例如时区；不同连接可以拥有不同值。' },
        { name: '连接生命周期', role: '从建立、握手、认证、使用到关闭或异常断开的状态序列；每个阶段都有不同失败原因。' },
      ],
      principles: [
        '先连通再认证再使用：TCP 成功只证明通道建立，不能跳过账号验证直接查询。',
        '失败不创建会话：密码错误或账号不存在时，服务器记录拒绝原因，但不分配可用会话状态。',
        '会话设置局部生效：修改当前连接的时区不会自动修改其他连接的时区。',
        '连接需要释放：程序结束或异常断开后应关闭连接，避免长期占用服务器资源。',
        '模拟不替代认证实现：教学脚本只展示状态分支，不实现真实密码插件、TLS（保护网络通信的加密协议）或防重放（阻止旧消息被重复利用）机制。',
      ],
      history: [
        { when: '20 世纪 90 年代', what: '早期 MySQL 采用客户端/服务器架构提供网络访问', why: '应用与数据库分离后，连接和登录成为访问数据库的必经步骤。' },
        { when: '2004 年', what: 'MySQL 4.1 扩展服务器端语句处理能力，并演进客户端连接与认证协议', why: '更长连接寿命和更丰富的交互需要更清晰的握手、认证与命令协议。' },
        { when: '2018 年', what: 'MySQL 8.0 将 caching_sha2_password 认证插件作为默认选择', why: '身份验证需要结合现代加密与安全连接机制，而不是依赖最简单的密码比对模型。' },
      ],
    },
    capabilities: [
      { name: '分清连通与登录', sentence: '看到 TCP 连接建立后，仍会继续等待握手和认证结果。' },
      { name: '判断认证失败', sentence: '能把错误密码导致的拒绝与网络不通、账号无权限分别定位。' },
      { name: '管理会话状态', sentence: '知道时区等会话变量只影响当前连接，并能在关闭时释放它。' },
      { name: '理解复用连接', sentence: '能解释一次登录后为什么可以连续执行多条 SQL，而不是每条都重新认证。' },
      { name: '安全使用模拟凭据', sentence: '能识别脚本中的密码标记只用于教学，不能复制为真实账号密码。' },
    ],
    path: {
      intent: '让店员小周的收银客户端连接虚构书店服务器，依次建立 TCP、接收握手、核对 shop_app 账号和教学密码标记、设置当前会话时区、执行查询，最后关闭；同时展示错误密码不建会话。',
      environment: 'Python 内存状态机：虚构地址 192.0.2.50:3306 只作标签，不创建套接字；密码仅使用明显虚构的教学标记，不读取环境变量或任何真实凭据。',
      steps: [
        { title: '发起 TCP 连接', description: '客户端请求连接服务器的 3306 端口。TCP 建立后只说明通道可用，服务器还没有验证小周是否有权登录。', terms: [{ name: '端口', definition: '服务器上区分不同网络服务的编号；3306 是 MySQL 常用端口。' }, { name: 'TCP 连接', definition: '两个程序之间可靠、有序的双向通信通道。' }], state: '目标=192.0.2.50:3306（虚构）；TCP=已连接；认证=尚未开始。' },
        { title: '交换握手信息', description: '服务器先发送协议版本和能力，客户端回应兼容的认证请求。这一步决定后续怎样继续，不代表账号已经通过。', terms: [{ name: '握手', definition: '连接建立初期双方交换版本、能力和认证信息的约定过程。' }, { name: '协议版本', definition: '双方约定的消息格式版本，版本不兼容时无法继续正常通信。' }], state: '服务器握手=已发送；客户端能力=已回应；认证请求=待验证。' },
        { title: '核对账号与认证标记', description: '服务器按账号名和来源地址寻找 shop_app 的账号记录，再验证客户端提供的密码标记。真实 MySQL 使用认证插件和安全通信；这里只模拟验证结果。', terms: [{ name: '账号', definition: '服务器保存的登录身份及其来源、认证方式等规则。' }, { name: '认证插件', definition: '服务器与客户端约定的密码验证方法；本模拟只判断验证结果，不实现真实算法。' }], state: '正确标记：认证通过；错误标记：认证失败，错误码 1045；可用会话数=0（失败时）。' },
        { title: '创建会话并设置局部变量', description: '认证成功后，服务器创建会话。小周把 time_zone 设为 +08:00，只影响当前连接显示和解释时间的方式，不改变其他窗口的设置。', terms: [{ name: '会话', definition: '一次成功登录后，服务器为该连接保留的身份与工作状态。' }, { name: '会话变量', definition: '只在当前会话生效的设置，例如 time_zone 时区。' }], state: '会话编号=1001；time_zone=+08:00；其他连接不受影响。' },
        { title: '在同一会话执行 SQL', description: '小周连续查询商品和订单，消息沿已有连接发送，不必为每条 SQL 重新登录。每次执行仍要检查相应权限。', terms: [{ name: '权限', definition: '服务器允许账号对指定数据执行哪些操作的授权。' }, { name: '连接复用', definition: '在一条已建立的连接上连续发送多条请求，减少重复握手与认证。' }], state: '连接 1001 上已执行 2 条读取；会话仍存活；业务权限逐条检查。' },
        { title: '关闭或异常断开', description: '工作完成后客户端发送退出，服务器关闭会话并释放资源；网络突然中断也可能结束会话。关闭连接不会删除已经提交的订单。', terms: [{ name: '连接生命周期', definition: '连接从建立、握手、认证、使用到关闭或断开的状态序列。' }, { name: '已提交', definition: '事务的变化已按数据库规则成为持久结果，不随连接关闭而自动消失。' }], state: '正常分支：客户端退出→会话关闭；异常分支：连接中断→会话失效；已提交订单保留。' },
      ],
      stateTable: {
        columns: ['阶段', 'TCP / 握手', '账号认证', '会话状态', '结果 / 失败分支'],
        rows: [
          ['请求连接', '向虚构 3306 端口建立 TCP', '未开始', '不存在', '只看通道是否建立'],
          ['交换握手', '版本与能力兼容', '等待凭据', '不存在', '继续认证或协议失败'],
          ['验证账号', '保持连接', '正确标记通过；错误标记拒绝', '成功后才创建', '错误密码不建会话'],
          ['设置变量', '通道有效', '已通过', '1001，time_zone=+08:00', '修改只影响当前连接'],
          ['执行查询', '复用同一通道', '身份仍有效', '连续执行并检查权限', '2 条 SQL 完成'],
          ['结束连接', '主动退出或异常断开', '不再接受新 SQL', '关闭并释放', '已提交订单不随连接删除'],
        ],
      },
      summary: 'TCP、握手、认证和会话是四个不同阶段。连接只提供通道，认证决定能否进入，会话保存当前工作状态；错误密码必须在创建会话前被拒绝。',
    },
    costs: [
      { choice: '保持长连接', cost: '减少重复握手并支持连续查询，但空闲连接会长期占用服务器资源。', misread: '连接越多越好，不需要限制数量或关闭空闲连接。' },
      { choice: '为每个连接保存会话状态', cost: '允许局部设置与独立身份，但增加了服务器内存和管理复杂度。', misread: '修改一个会话的时区会自动修改所有连接。' },
      { choice: '严格账号认证', cost: '阻止未授权访问，但账号、来源地址和认证插件配置错误也会阻止正常登录。', misread: '网络能连通就说明账号和密码一定正确。' },
    ],
    example: {
      title: '正确登录、错误密码与会话关闭',
      intent: '用同一虚构 shop_app 账号完成一次成功登录和一次错误密码尝试，明确对比“连接已建立但认证失败”与“会话创建成功”。',
      setup: '角色：店员小周使用 shop_app 教学账号登录，顾客小林只通过收银程序查看商品。自定义表仍为 bookstore_products 与 bookstore_orders。密码标记 demo-only-not-a-real-password 和 wrong-demo-token 是虚构字符串，不是真实凭据。',
      terms: [{ name: '连接编号', definition: '服务器为区分不同连接而分配的教学标识；它不是账号密码，也不代表连接永远有效。' }],
      diagram: {
        kind: 'flow',
        title: '先过认证门，再分配会话',
        caption: 'TCP 和握手可以成功，但密码错误时仍必须停在认证阶段。',
        items: [
          { title: 'TCP 建立', detail: '客户端找到虚构服务器端口。', tag: '连通', tone: 'blue' },
          { title: '握手兼容', detail: '双方确认协议版本与能力。', tag: '协商', tone: 'blue' },
          { title: '账号验证', detail: '核对 shop_app 与密码标记。', tag: '认证', tone: 'orange' },
          { title: '成功分支', detail: '分配连接 1001 与会话变量。', tag: '进入', tone: 'green' },
          { title: '失败分支', detail: '错误密码返回 1045，不分配会话。', tag: '拒绝', tone: 'orange' },
          { title: '关闭释放', detail: '成功会话用完后也主动关闭。', tag: '结束', tone: 'muted' },
        ],
        footnote: '脚本的密码标记比较不是 MySQL 真实认证插件；真实连接还应按部署要求使用 TLS 等安全措施。',
      },
      commands: [
        {
          title: 'Python 模拟成功连接、认证、会话与关闭',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import hashlib
import hmac
import json
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

account = "shop_app"
allowed_host = "127.0.0.1"
supplied_password = "demo-only-not-a-real-password"
stored_digest = hashlib.sha256(("teaching-account:" + "demo-only-not-a-real-password").encode("utf-8")).hexdigest()
candidate_digest = hashlib.sha256(("teaching-account:" + supplied_password).encode("utf-8")).hexdigest()
password_matches = hmac.compare_digest(stored_digest, candidate_digest)
session = None
if password_matches:
    session = {"connection_id": 1001, "account": account, "session_variables": {"time_zone": "+08:00"}}
queries = ["SELECT COUNT(*) FROM bookstore_products", "SELECT COUNT(*) FROM bookstore_orders"] if session else []
close_state = "客户端退出，会话关闭" if session else "未创建会话"
result = {
    "scenario": "店员小周登录书店数据库",
    "endpoint": "192.0.2.50:3306 (虚构，未连接)",
    "tcp_connected": True,
    "handshake": {"server_version": "teaching-mysql", "protocol_version": 10, "compatible": True},
    "authentication": {"account": account, "allowed_host": allowed_host, "password_verified": password_matches, "error_code": None},
    "session_created": session is not None,
    "session": session,
    "queries_on_same_connection": len(queries),
    "connection_close": close_state,
    "persisted_tables": ["bookstore_orders", "bookstore_products"],
}
print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
PY`,
          output: `{"authentication":{"account":"shop_app","allowed_host":"127.0.0.1","error_code":null,"password_verified":true},"connection_close":"客户端退出，会话关闭","endpoint":"192.0.2.50:3306 (虚构，未连接)","handshake":{"compatible":true,"protocol_version":10,"server_version":"teaching-mysql"},"persisted_tables":["bookstore_orders","bookstore_products"],"queries_on_same_connection":2,"scenario":"店员小周登录书店数据库","session":{"account":"shop_app","connection_id":1001,"session_variables":{"time_zone":"+08:00"}},"session_created":true,"tcp_connected":true}
`,
          expect: 'TCP 与握手成功、密码验证通过、会话编号为 1001、同一连接执行 2 条查询，最后明确关闭会话。',
          note: '已在 Git Bash 用 Python 3.11.9 实跑；哈希（把文本转成固定长度摘要的运算）只用于模拟“验证成功”分支，不实现 MySQL 认证插件；固定虚构地址没有产生任何网络访问。',
        },
        {
          title: 'Python 对比正确与错误密码的会话结果',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

expected_token = "demo-only-not-a-real-password"
sessions = []
attempts = []
for label, supplied in [("正确教学密码标记", expected_token), ("错误教学密码标记", "wrong-demo-token")]:
    tcp_connected = True
    handshake_complete = True
    authenticated = supplied == expected_token
    connection_id = 1001 if not sessions else None
    session_created = authenticated
    if authenticated:
        sessions.append(connection_id)
        error_code = None
    else:
        error_code = 1045
    attempts.append({
        "case": label,
        "tcp_connected": tcp_connected,
        "handshake_complete": handshake_complete,
        "authenticated": authenticated,
        "session_created": session_created,
        "connection_id": connection_id,
        "error_code": error_code,
        "server_action": "创建会话" if authenticated else "拒绝请求，不分配会话",
    })
result = {
    "scenario": "相同账号的两次登录尝试",
    "account": "shop_app",
    "attempts": attempts,
    "created_sessions": sessions,
    "created_session_count": len(sessions),
    "failure_invariant": "错误密码时 tcp_connected=True 且 session_created=False",
    "credential_notice": "所有密码标记均为虚构教学数据",
}
print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
PY`,
          output: `{"account":"shop_app","attempts":[{"authenticated":true,"case":"正确教学密码标记","connection_id":1001,"error_code":null,"handshake_complete":true,"server_action":"创建会话","session_created":true,"tcp_connected":true},{"authenticated":false,"case":"错误教学密码标记","connection_id":null,"error_code":1045,"handshake_complete":true,"server_action":"拒绝请求，不分配会话","session_created":false,"tcp_connected":true}],"created_session_count":1,"created_sessions":[1001],"credential_notice":"所有密码标记均为虚构教学数据","failure_invariant":"错误密码时 tcp_connected=True 且 session_created=False","scenario":"相同账号的两次登录尝试"}
`,
          expect: '正确标记创建 1 个会话；错误标记虽然 TCP 与握手成功，却返回 1045，且 session_created 为 false。',
          note: '已在 Git Bash 用 Python 3.11.9 实跑；脚本只比较内存中的虚构标记；没有真实账号、认证服务器或网络连接。失败分支没有连接编号。',
        },
      ],
      checkpoints: [
        '能说出 TCP、握手、认证、会话的先后顺序',
        '能解释为什么错误密码时 TCP 已连接但会话不存在',
        '能说明会话变量为什么不会自动影响其他连接',
        '能识别关闭连接与删除已提交订单是两件不同的事',
      ],
      safety: '不要尝试用真实 MySQL 密码、生产账号或真实网络端点运行教学脚本。真实登录排障也应避免在命令历史、日志和截图中暴露凭据。',
    },
    boundaries: {
      blocks: ['不能由 TCP 连通推出账号认证成功', '不能由认证成功推出每条 SQL 都有权限', '不能实现真实 TLS、认证插件或防重放协议', '不能替代统一管理连接的工具、等待时间上限与服务器容量规划'],
      notBlocks: ['不要求读者先学网络编程，状态由脚本直接展示', '不阻止继续学习 SQL 和结果集', '不局限于 MySQL 命令行客户端或图形界面', '不意味着必须手工编写协议报文才能理解登录'],
    },
  },
  {
    id: 'mysql-sql-result-set',
    track: 'mysql',
    group: '数据库基础',
    dependencies: ['mysql-client-protocol'],
    dependents: [],
    icon: 'code',
    title: 'SQL、执行结果与结果集',
    english: 'SQL / ROWS / RESULT SET',
    summary: 'SQL 用不同语句表达不同工作：SELECT 读取，INSERT 新增，UPDATE 修改，DELETE 删除。表由列和行组成，列定义每行有哪些字段，行代表一件具体记录；NULL 表示“没有值”，不是空字符串或数字 0。SELECT 返回结果集，即列定义加多行数据；写入语句通常返回受影响行数（实际新增、修改或删除的行数）。',
    philosophy: {
      problem: '店员小周既要查有货商品，也要登记新书、改库存和下架商品。若只会把 SQL 当成“取数据”，就会在新增、修改和删除时误判结果；若不看列顺序（各列从左到右的排列位置）和行内容，又会把书名和价格读错位置。数据库返回的不是一句自然语言，而是有结构的数据。',
      rejects: 'SQL 不是英语对话，也不是每条语句都返回商品清单。SELECT 的列顺序必须按语句和结果集核对；UPDATE 即使匹配多行，也不意味着每行都真的变化。NULL 不是空白文本，不能直接当作 0 参与算术比较。',
      counter: '把结果集想成餐厅订单回执：表头写清每列是什么，下面每行是一件商品，顺序由查询规则决定。回执上的“没有备注”可以明确写成 NULL；而“新增 1 行”是数量回执，不是商品表本身。',
    },
    design: {
      abstractions: [
        { name: '列定义', role: '结果集中每一列的名称、顺序和类型等描述信息；它告诉客户端第几列该按什么含义读取。' },
        { name: '行', role: '表中或结果集中的一条记录；一行可以同时包含商品编号、书名和价格。' },
        { name: 'NULL', role: '表示该位置没有可用的值；它不等同于空字符串、0 或 false，比较时需要专门处理。' },
        { name: 'SELECT', role: '读取数据的 SQL 语句，可指定列、筛选条件和排序，并返回结果集。' },
        { name: 'INSERT', role: '向表新增行的 SQL 语句，通常报告新增行数。' },
        { name: 'UPDATE', role: '修改符合条件的现有行，通常报告实际发生变化的行数。' },
        { name: 'DELETE', role: '删除符合条件的现有行，通常报告删除行数。' },
        { name: '结果集协议', role: '服务器与客户端约定的结果传递格式，通常先说明列数与各列信息，再发送行数据与结束信息。' },
      ],
      principles: [
        '先看语句类型再看返回结构：读取返回结果集，写入通常返回状态与受影响行数。',
        '列序是协议的一部分：客户端应按返回列定义解释数据，不能凭肉眼猜测位置。',
        '筛选与排序分别负责不同工作：筛选条件决定哪些行留下，排序规则决定留下后怎样排列。',
        'NULL 需要显式判断：未知值不能悄悄当作 0、空字符串或普通字符串比较。',
        '匹配行数与变化行数不同：UPDATE 找到一行但新值与旧值相同时，受影响行数可能为 0。',
      ],
      history: [
        { when: '1974 年', what: 'IBM 研究人员发表 SEQUEL 语言研究，后来改称 SQL', why: '它尝试用较接近英语的结构表达关系数据查询，而不是让每个应用自己编写底层访问过程。' },
        { when: '1986 年', what: 'ANSI 发布 SQL-86 标准', why: '不同数据库需要共同的查询语言基础，以提升应用与数据的可移植性。' },
        { when: '1995 年', what: 'MySQL 首个公开版本发布', why: 'SQL 与客户端/服务器数据库结合，让网络应用以统一语句访问长期数据。' },
      ],
    },
    capabilities: [
      { name: '区分四类语句', sentence: '能判断 SELECT、INSERT、UPDATE、DELETE 分别是读取、新增、修改还是删除。' },
      { name: '核对结果列序', sentence: '能按结果集的列定义读取第几列，而不是只按显示宽度猜字段。' },
      { name: '解释行与 NULL', sentence: '能把一行当成完整记录，并把 NULL 当成没有值而不是空文本。' },
      { name: '验证筛选与排序', sentence: '能根据 WHERE 和 ORDER BY 检查应该留下哪些行、按什么顺序返回。' },
      { name: '读取写入回执', sentence: '能区分结果集与受影响行数，并检查新增、修改和删除后的实际表状态。' },
    ],
    path: {
      intent: '在固定书店商品表上查询有货商品，严格验证返回列序和行；随后新增一本书、把一件商品库存减一、删除一本无库存练习册，观察写入回执和最终数据。',
      environment: 'Python 标准库内存执行器：只识别示例中固定的四条 SQL 及其必要子句，不连接 MySQL；初始表 bookstore_products 含 4 件商品，bookstore_orders 暂为空。',
      steps: [
        { title: '先认清列与行', description: 'bookstore_products 的每行是一件商品，product_id、title、price_fen、stock、note 是五列。price_fen 用“分”保存整数价格，避免把 59 元写成含糊的小数文本。', terms: [{ name: '表', definition: '按固定列保存同类记录的数据结构。' }, { name: '列', definition: '每行都具有的命名字段，例如 title 书名。' }, { name: '行', definition: '一条具体记录，例如编号 1 的《MySQL 入门》。' }], state: '商品表=4 行×5 列；订单表=0 行；初始数据固定。' },
        { title: 'SELECT 指定列与筛选', description: '查询只选 product_id、title、price_fen 三列；WHERE stock > 0 排除无库存商品。SELECT 不会自动返回所有列，也不会改变库存。', terms: [{ name: 'SELECT', definition: 'SQL 中读取数据并返回结果集的关键字。' }, { name: 'WHERE', definition: 'SQL 中用来筛选满足条件的行的部分。' }], state: '候选 4 行；排除 product_id=2；保留 1、3、4；商品表未修改。' },
        { title: 'ORDER BY 固定行序并检查结果集', description: 'ORDER BY product_id 让结果按商品编号升序。服务器先返回列数和列定义，再发送行数据，最后发送结束信息；客户端按这一结构接收。', terms: [{ name: 'ORDER BY', definition: 'SQL 中用来规定结果行排列顺序的部分；不写时不能假定数据库会按某种顺序返回。' }, { name: '结果集协议', definition: '服务器和客户端约定的列信息、行数据与结束信息的传递格式。' }], state: '列序=[product_id,title,price_fen]；行序=[1,3,4]；行数=3。' },
        { title: 'INSERT 新增并读取回执', description: '小周把《MySQL 实战》作为商品 5 加入，列顺序按 INSERT 列表明确写出。新增成功返回受影响行数 1，而不是自动返回整张商品表。', terms: [{ name: 'INSERT', definition: '向表新增行的 SQL 语句。' }, { name: '受影响行数', definition: '服务器报告实际新增、修改或删除的行数，用于判断写入结果。' }], state: '商品表 4→5 行；INSERT 回执=1；新商品库存=2。' },
        { title: 'UPDATE 与 DELETE 修改数据', description: 'UPDATE 把商品 1 的库存减一；DELETE 删除已无库存的商品 2。两条语句都先找符合条件的行，再实际改变表，并返回各自的影响数量。', terms: [{ name: 'UPDATE', definition: '修改表中符合条件的现有行的 SQL 语句。' }, { name: 'DELETE', definition: '删除表中符合条件的现有行的 SQL 语句。' }], state: 'UPDATE 回执=1，商品 1 库存 8→7；DELETE 回执=1；表从 5→4 行。' },
        { title: '再次查询并处理 NULL', description: '最终查询读取书名与备注。商品 5 的 note 是 NULL，表示“没有填写备注”；它不是字符串 NULL，也不是空书名。客户端必须能区分无值与空文本。', terms: [{ name: 'NULL', definition: '数据库中的无值标记，表示该位置没有可用值；它不同于空字符串和数字 0。' }], state: '最终 4 行；商品 5 的 note=NULL；其他商品 note 为具体文本或 NULL；订单表仍为空。' },
      ],
      stateTable: {
        columns: ['阶段', 'SQL 类型', '商品表变化', '返回内容', '校验重点'],
        rows: [
          ['认识结构', '尚无 SQL', '4 行×5 列', '无', '一行是一件商品'],
          ['读取筛选', 'SELECT + WHERE', '不变，保留 1、3、4', '列信息与待选行', 'stock>0 才保留'],
          ['排序交付', 'ORDER BY product_id', '不变', '3 行按 1、3、4 排列', '列序与行序都核对'],
          ['新增商品', 'INSERT', '4→5 行', '受影响行数=1', '商品 5 库存为 2'],
          ['修改与删除', 'UPDATE + DELETE', '库存变化；5→4 行', '两个回执均为 1', '商品 2 已删除'],
          ['最终读取', 'SELECT title,note', '不变', '4 行，含 NULL', 'NULL 不是空字符串'],
        ],
      },
      summary: 'SQL 的类型决定返回结构：SELECT 交付列定义和行，写入语句通常交付受影响行数。验证结果必须同时检查列序、筛选、排序、实际变化和 NULL，不能只看“执行完毕”。',
    },
    costs: [
      { choice: '只返回需要的列', cost: '减少不必要的数据传输，但客户端必须按明确列序映射字段。', misread: 'SELECT 一定按表里的原始列顺序返回。' },
      { choice: '返回多行结果集', cost: '一次查询可交付整批数据，但结果过大时会占用网络、内存和客户端处理时间。', misread: '查询成功就表示结果很小、客户端已全部处理。' },
      { choice: '用 NULL 表示无值', cost: '能明确区分未填写与 0、空字符串，但比较、算术和统计时需要额外处理。', misread: 'NULL 就是空字符串，可以直接当 0 计算。' },
    ],
    example: {
      title: '书店查询与三类写入的逐行校验',
      intent: '固定商品数据，先验证 SELECT 的列序和三行结果，再依次执行 INSERT、UPDATE、DELETE，最后读取包含 NULL 的结果。',
      setup: '角色：顾客小林查看商品，店员小周维护目录。自定义表 bookstore_products 的列为 product_id、title、price_fen、stock、note；bookstore_orders 的列为 order_id、product_id、quantity、status。价格统一用整数“分”，订单表本例保持为空。',
      terms: [{ name: '结果集列顺序', definition: '结果集中各列从左到右的排列位置；客户端必须按它读取每一列。' }],
      diagram: {
        kind: 'compare',
        title: '读取返回清单，写入返回数量',
        caption: 'SELECT 的结果是列加行；INSERT、UPDATE、DELETE 的回执说明实际改变了多少行。',
        items: [
          { title: 'SELECT 列定义', detail: 'product_id、title、price_fen 按此顺序返回。', tag: '读取', tone: 'blue' },
          { title: 'SELECT 行数据', detail: '过滤库存 0 后返回商品 1、3、4。', tag: '3 行', tone: 'green' },
          { title: 'INSERT', detail: '新增《MySQL 实战》，回执 1 行。', tag: '新增', tone: 'green' },
          { title: 'UPDATE / DELETE', detail: '库存减一与删除商品 2 各有回执。', tag: '变化', tone: 'orange' },
          { title: 'NULL', detail: '商品 5 未填写备注，结果明确标记为无值。', tag: '无值', tone: 'muted' },
        ],
        footnote: '真实客户端还会处理列长度、文字处理、警告和更多执行状态；这里只保留教学必需字段。',
      },
      commands: [
        {
          title: 'Python 模拟 SELECT 并验证列序与行',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

products = [
    {"product_id": 1, "title": "MySQL 入门", "price_fen": 5900, "stock": 8, "note": None},
    {"product_id": 2, "title": "SQL 练习册", "price_fen": 4200, "stock": 0, "note": None},
    {"product_id": 3, "title": "数据库原理", "price_fen": 7800, "stock": 3, "note": "教材"},
    {"product_id": 4, "title": "书店帆布袋", "price_fen": 1200, "stock": 12, "note": None},
]
selected_columns = ["product_id", "title", "price_fen"]
selected_rows = sorted(
    ([row[column] for column in selected_columns] for row in products if row["stock"] > 0),
    key=lambda row: row[0],
)
column_order_ok = selected_columns == ["product_id", "title", "price_fen"]
rows_ok = selected_rows == [[1, "MySQL 入门", 5900], [3, "数据库原理", 7800], [4, "书店帆布袋", 1200]]
result = {
    "sql": "SELECT product_id,title,price_fen FROM bookstore_products WHERE stock > 0 ORDER BY product_id",
    "statement_kind": "SELECT",
    "protocol": ["列数量", "各列描述信息", "逐行数据", "结果结束"],
    "result_set": {"column_count": 3, "columns": selected_columns, "row_count": len(selected_rows), "rows": selected_rows},
    "checks": {"column_order_ok": column_order_ok, "rows_ok": rows_ok, "excluded_product_ids": [2]},
    "changed_row_count": 0,
}
print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
PY`,
          output: `{"changed_row_count":0,"checks":{"column_order_ok":true,"excluded_product_ids":[2],"rows_ok":true},"protocol":["列数量","各列描述信息","逐行数据","结果结束"],"result_set":{"column_count":3,"columns":["product_id","title","price_fen"],"row_count":3,"rows":[[1,"MySQL 入门",5900],[3,"数据库原理",7800],[4,"书店帆布袋",1200]]},"sql":"SELECT product_id,title,price_fen FROM bookstore_products WHERE stock > 0 ORDER BY product_id","statement_kind":"SELECT"}
`,
          expect: '返回 3 列、3 行；列序为 product_id、title、price_fen，行序为 1、3、4；两项校验均为 true，changed_row_count 为 0。',
          note: '已在 Git Bash 用 Python 3.11.9 实跑；脚本用固定列表模拟过滤和排序，并逐项断言教学预期；没有解释并执行任意 SQL，也没有连接数据库。',
        },
        {
          title: 'Python 模拟 INSERT、UPDATE、DELETE 与 NULL',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

products = [
    {"product_id": 1, "title": "MySQL 入门", "price_fen": 5900, "stock": 8, "note": None},
    {"product_id": 2, "title": "SQL 练习册", "price_fen": 4200, "stock": 0, "note": None},
    {"product_id": 3, "title": "数据库原理", "price_fen": 7800, "stock": 3, "note": "教材"},
    {"product_id": 4, "title": "书店帆布袋", "price_fen": 1200, "stock": 12, "note": None},
]
orders = []
inserted = {"product_id": 5, "title": "MySQL 实战", "price_fen": 6900, "stock": 2, "note": None}
products.append(inserted)
updated = 0
for row in products:
    if row["product_id"] == 1:
        row["stock"] = row["stock"] - 1
        updated = 1
deleted = 0
for index, row in enumerate(products):
    if row["product_id"] == 2:
        del products[index]
        deleted = 1
        break
final_rows = [[row["title"], row["note"]] for row in products]
result = {
    "statements": [
        {"kind": "INSERT", "affected_rows": 1, "new_product_id": 5},
        {"kind": "UPDATE", "affected_rows": updated, "product_id": 1, "stock": 7},
        {"kind": "DELETE", "affected_rows": deleted, "deleted_product_id": 2},
    ],
    "final_products_count": len(products),
    "final_select": {"columns": ["title", "note"], "row_count": len(final_rows), "rows": final_rows},
    "null_check": {"product_id": 5, "note_is_null": inserted["note"] is None, "note_is_empty_string": inserted["note"] == ""},
    "orders_count": len(orders),
}
print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
PY`,
          output: `{"final_products_count":4,"final_select":{"columns":["title","note"],"row_count":4,"rows":[["MySQL 入门",null],["数据库原理","教材"],["书店帆布袋",null],["MySQL 实战",null]]},"null_check":{"note_is_empty_string":false,"note_is_null":true,"product_id":5},"orders_count":0,"statements":[{"affected_rows":1,"kind":"INSERT","new_product_id":5},{"affected_rows":1,"kind":"UPDATE","product_id":1,"stock":7},{"affected_rows":1,"deleted_product_id":2,"kind":"DELETE"}]}
`,
          expect: '三条写入语句的 affected_rows 都为 1；最终商品 4 行，商品 5 的 note_is_null 为 true、note_is_empty_string 为 false。',
          note: '已在 Git Bash 用 Python 3.11.9 实跑；脚本逐项执行固定写入并立即检查表状态；NULL 用 Python 的 None（无值标记）表示，只在结果输出中显示为 null。',
        },
      ],
      checkpoints: [
        '能说出 SELECT、INSERT、UPDATE、DELETE 各自的工作',
        '能按结果集列定义解释第几列是什么',
        '能检查 WHERE 与 ORDER BY 对行集合和行顺序的影响',
        '能区分 NULL、空字符串和 0，并能读取写入回执',
      ],
      safety: '所有 SQL 都只是 Python 中的教学字符串，不会发给 MySQL。不要在真实数据库用 DELETE 或不带 WHERE 的 UPDATE 验证结果，以免误删或误改业务数据。',
    },
    boundaries: {
      blocks: ['不能由四条示例 SQL 推出全部 SQL 语法', '不能替代真实 SQL 的意思解析、执行方式选择和权限检查', '不能保证不写 ORDER BY 时结果的排列顺序', '不能把模拟受影响行数当作真实客户端的所有状态信息'],
      notBlocks: ['不要求读者先背 SQL 关键字，命令展示固定语义', '不阻止继续学习表结构与约束', '不局限于某一种图形化数据库工具', '不意味着只有 SELECT 才是真正的 SQL'],
    },
  },
  {
    id: 'mysql-schema-types',
    track: 'mysql',
    group: '数据库基础',
    dependencies: ['mysql-sql-result-set'],
    dependents: [],
    icon: 'shield',
    title: '表、主键、约束与数据类型',
    english: 'SCHEMA / KEYS / CONSTRAINTS',
    summary: '表不是任意行列表，而是先定义每列名称与类型，再由约束检查每一行。主键唯一标识一行，外键保证引用对象存在，唯一约束防止重复值，非空约束拒绝 NULL，默认值在未提供值时补上。整数类型保存价格与数量等整数，字符串类型保存书名等文本。',
    philosophy: {
      problem: '书店允许店员录入商品，却不能允许两件商品共用同一编号，也不能允许订单引用不存在的商品。若只在应用里口头提醒“别填错”，多人并发和不同程序仍会写入冲突数据。表结构需要把规则交给数据库持续检查。',
      rejects: '约束不是装饰性说明，也不是数据库成功后就再也无需关心。主键拒绝重复，外键拒绝悬空引用，非空列拒绝 NULL；类型检查也不能把任意文本当数字。反过来，约束不会自动证明业务金额合理，更不能代替权限与备份。',
      counter: '把表结构想成仓库货架标签：每层格子标明只能放书还是只能放日用品，每件商品有唯一货位码，订单必须引用真实货位。重复货位、空书名或指向不存在货位的订单，都在入库前被门卫拒绝。',
    },
    design: {
      abstractions: [
        { name: '表结构', role: '表的列、类型和约束定义，决定哪些数据可以存入；它先于业务行存在。' },
        { name: '主键', role: '一列或多列的组合，其值能唯一标识每一行；本示例使用单个 product_id 或 order_id。' },
        { name: '外键', role: '从一张表指向另一张表主键的约束，保证订单引用的商品确实存在。' },
        { name: '唯一约束', role: '保证一列或列组合不出现重复的非 NULL 值，例如商品编码 product_code。' },
        { name: '非空约束', role: '要求指定列必须有值，明确拒绝 NULL，例如商品名和订单编号。' },
        { name: '默认值', role: '插入行时若未给某列提供值，数据库自动采用的值，例如库存默认 0 或订单状态默认 PENDING。' },
        { name: '整数类型', role: '保存没有小数部分的数值；本例价格用“分”作单位的整数，数量也用整数。' },
        { name: '字符串类型', role: '保存文本并受长度等规则限制；本例书名和状态都是文本。' },
      ],
      principles: [
        '先定义结构再插入行：列名、类型与约束共同构成表，不是每行临时决定字段。',
        '主键保证可识别与不重复：商品编号和订单编号不能为空，也不能指向两行。',
        '引用必须指向真实对象：订单的 product_id 必须能在商品表中找到。',
        '约束逐行检查：重复主键、非法 NULL、重复唯一值或不存在的外键都应整行拒绝。',
        '类型与业务规则分层：整数和字符串类型保证基本表示，价格是否合理、库存是否足够还需业务规则或其他约束。',
      ],
      history: [
        { when: '1970 年', what: 'E. F. Codd 发表关系数据模型论文', why: '关系模型用表、行、列和键组织数据，为唯一标识与引用完整性提供理论基础。' },
        { when: '1986 年', what: 'ANSI 发布 SQL-86 标准', why: '标准语言开始涵盖数据定义，使表结构和约束不只依赖单个厂商的私有做法。' },
        { when: '1995 年', what: 'MySQL 首个公开版本发布', why: '关系表、SQL 与约束能力进入更广泛的网络应用开发实践。' },
      ],
    },
    capabilities: [
      { name: '设计最小表结构', sentence: '能为书店商品与订单选择列、整数或字符串类型，并说明每列含义。' },
      { name: '使用主键定位行', sentence: '能解释为什么 product_id 和 order_id 必须唯一且非空。' },
      { name: '建立可靠引用', sentence: '能用外键保证订单指向实际存在的商品。' },
      { name: '组合业务约束', sentence: '能联合使用唯一、非空和默认值规则，并知道各自拒绝什么。' },
      { name: '验证拒绝分支', sentence: '能模拟重复主键与非法 NULL 被拒绝，并确认失败没有偷偷改写原表。' },
    ],
    path: {
      intent: '先定义书店商品与订单的列和类型，再加入主键、外键、唯一、非空和默认值；成功写入两件商品与一张订单后，故意提交重复主键、非法 NULL、重复编码和悬空外键，检查全部拒绝且原表不变。',
      environment: 'Python 内存校验器：数据结构固定，只接受真正的整数，不把真/假值当成整数；不连接 MySQL。商品金额单位为分，product_code 是商品专用编码。',
      steps: [
        { title: '先定义表的列', description: 'bookstore_products 有商品编号、商品编码、书名、价格、库存和备注六列；bookstore_orders 有订单编号、商品编号、数量和状态四列。列定义先写好，插入行不能临时增加字段。', terms: [{ name: '表结构', definition: '一张表的列、类型与约束定义，规定哪些数据可以存入。' }, { name: '列', definition: '表中每行都具有的命名字段，例如 product_code 商品编码。' }], state: '商品=6 列；订单=4 列；尚无业务行。' },
        { title: '为列选择数值与文本类型', description: '商品编号、价格和数量用整数；书名、商品编码和状态用有长度限制的字符串。价格 5900 表示 59 元，不用含糊的“59元”文本参与计算。', terms: [{ name: '整数类型', definition: '只能保存没有小数部分的数值，适合编号、价格“分”和数量。' }, { name: '字符串类型', definition: '保存文本并受长度限制的数据类型，例如书名最多 120 个字符。' }], state: 'product_id/price_fen/stock/quantity=整数；title/product_code/status=字符串；类型规则已启用。' },
        { title: '添加主键', description: '商品表的 product_id 和订单表的 order_id 都是主键。主键同时要求唯一与非空，服务器可用它精确定位一行。', terms: [{ name: '主键', definition: '唯一标识表中每一行的一列或多列；本例使用单个编号列。' }], state: '商品主键=product_id；订单主键=order_id；重复或 NULL 编号均拒绝。' },
        { title: '用外键保证引用存在', description: 'bookstore_orders.product_id 是外键，引用 bookstore_products.product_id。订单必须先有真实商品，不能凭空引用商品 999。', terms: [{ name: '外键', definition: '要求一张表的引用值能在另一张表中找到的约束。' }, { name: '引用完整性', definition: '表与表之间的引用保持有效，不出现指向不存在对象的悬空记录。' }], state: '订单 product_id→商品 product_id；商品 999 不存在；对应订单拒绝。' },
        { title: '补上唯一、非空与默认值', description: 'product_code 唯一，title 与 order_id 非空；未填 stock 时补 0，未填 status 时补 PENDING（待处理）。note 允许 NULL，表示可选备注。', terms: [{ name: '唯一约束', definition: '防止一列或列组合出现重复的非 NULL 值。' }, { name: '非空约束', definition: '要求该列必须有值，明确拒绝 NULL。' }, { name: '默认值', definition: '插入时未提供该列值时自动采用的值。' }], state: 'product_code 唯一；title/order_id 禁止 NULL；stock 默认 0；status 默认 PENDING；note 可空。' },
        { title: '成功写入与非法写入对照', description: '商品 1、2 和订单 9001 按规则通过；重复主键 1、NULL 书名、重复商品编码和悬空商品 999 被整行拒绝。校验失败不能留下半行或改变已有库存。', terms: [{ name: '整行拒绝', definition: '当前插入不满足任一约束时，不把这行加入表中，也不留下部分字段。' }, { name: 'NULL', definition: '无值标记；可空列接受它，非空列必须拒绝它。' }], state: '成功：商品 2 行、订单 1 行；失败 4 次；失败后仍为商品 2 行、订单 1 行。' },
        { title: '再检查数值和文本边界', description: '价格写字符串“5900”不符合整数类型，商品编码超过 32 个字符也不符合字符串长度。默认值只补未提供的列，不会把显式非法 NULL 改成 0。', terms: [{ name: '类型检查', definition: '写入前确认值的表示符合列类型，例如价格必须是整数而不是数字文本。' }, { name: '长度限制', definition: '字符串类型允许的最大字符数，超出时应拒绝或按数据库规则处理。' }], state: '价格文本拒绝；超长编码拒绝；显式 NULL 库存拒绝；未提供库存才使用默认 0。' },
      ],
      stateTable: {
        columns: ['阶段', '商品表规则', '订单表规则', '允许的写入', '拒绝 / 校验结果'],
        rows: [
          ['定义列', '6 列', '4 列', '按固定结构提供字段', '不能临时增加列'],
          ['选择类型', '编号价格库存为整数；文本有长度', '编号数量为整数；状态为文本', '价格 5900 与整数数量', '价格文本“5900”拒绝'],
          ['主键', 'product_id 唯一且非空', 'order_id 唯一且非空', '商品 1、2；订单 9001', '重复主键 1 或 NULL 编号拒绝'],
          ['外键', '提供可引用商品行', 'product_id 引用商品主键', '订单引用商品 1', '商品 999 不存在，订单拒绝'],
          ['其他约束', '编码唯一；书名非空；库存默认 0', '订单编号非空；状态默认 PENDING', '省略库存或状态时补默认值', '重复编码、NULL 书名拒绝'],
          ['对照写入', '成功 2 行', '成功 1 行', '合法商品与订单通过', '4 次约束失败，表保持不变'],
          ['边界复核', '整数与长度仍生效', '整数类型仍生效', '合法整数与短文本', '超长编码、价格文本、显式 NULL 拒绝'],
        ],
      },
      summary: '表结构先定义列和类型，再用主键、外键、唯一、非空和默认值逐行把关。合法行进入表，重复主键、非法 NULL 和悬空引用必须被拒绝；类型正确也不代表业务规则已完整。',
    },
    costs: [
      { choice: '严格主键与外键', cost: '避免重复标识和悬空引用，但写入顺序、被引用商品的删除和一次写入多行需要更多规划。', misread: '约束只影响查询速度，与写入正确性无关。' },
      { choice: '非空与唯一约束', cost: '让数据库持续拒绝坏数据，但历史上已有的重复值或空值可能阻碍直接加约束。', misread: '加上约束会自动清理或修复旧数据。' },
      { choice: '整数与有长度字符串', cost: '数据表示明确且便于计算，但超长文本或非整数输入会被拒绝，需要应用提前校验。', misread: 'MySQL 会把任何输入自动转成正确类型。' },
    ],
    example: {
      title: '书店两表约束与四次拒绝',
      intent: '定义 bookstore_products 与 bookstore_orders，成功写入固定商品和订单，再提交重复主键、NULL 书名、重复编码、悬空外键与类型错误，核对原表不变。',
      setup: '角色：店员小周维护商品和订单，顾客小林提供购买需求。自定义表 bookstore_products 用 product_id 作主键、product_code 作唯一编码；bookstore_orders 用 order_id 作主键、product_id 作外键。所有编号、书名和订单均为教学虚构数据。',
      terms: [{ name: '商品编码', definition: '书店给每种商品分配的业务编号 product_code；它与数据库行标识 product_id 是不同用途的列。' }],
      diagram: {
        kind: 'flow',
        title: '每一行先过结构检查，再进入表',
        caption: '任一约束失败都整行拒绝；默认值只处理“未提供”，不处理显式非法值。',
        items: [
          { title: '类型检查', detail: '价格必须是整数，文本不能超长。', tag: '表示', tone: 'blue' },
          { title: '主键与唯一', detail: '编号和商品编码都不能重复。', tag: '身份', tone: 'orange' },
          { title: '非空检查', detail: '书名与订单编号不得为 NULL。', tag: '必填', tone: 'orange' },
          { title: '默认值补齐', detail: '省略库存补 0，省略状态补 PENDING。', tag: '默认', tone: 'green' },
          { title: '外键检查', detail: '订单引用的商品必须已经存在。', tag: '引用', tone: 'green' },
          { title: '整行入库', detail: '全部通过才加入表，否则保持原样。', tag: '完成', tone: 'muted' },
        ],
        footnote: '真实 MySQL 还有更多类型、存储结构和约束选项；本示例只模拟明确写出的规则。',
      },
      commands: [
        {
          title: 'Python 模拟表结构、默认值与合法写入',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

product_columns = [
    {"name": "product_id", "kind": "integer", "primary_key": True},
    {"name": "product_code", "kind": "string:32", "unique": True},
    {"name": "title", "kind": "string:120", "not_null": True},
    {"name": "price_fen", "kind": "integer", "not_null": True},
    {"name": "stock", "kind": "integer", "not_null": True, "default": 0},
    {"name": "note", "kind": "string:200", "not_null": False, "default": None},
]
order_columns = [
    {"name": "order_id", "kind": "integer", "primary_key": True},
    {"name": "product_id", "kind": "integer", "not_null": True, "foreign_key": "bookstore_products.product_id"},
    {"name": "quantity", "kind": "integer", "not_null": True},
    {"name": "status", "kind": "string:20", "not_null": True, "default": "PENDING"},
]
products = []
orders = []

def validate_product(row):
    for column in product_columns:
        name = column["name"]
        if name not in row:
            if "default" in column:
                row[name] = column["default"]
            else:
                return "缺少必填列 " + name
        value = row[name]
        if value is None:
            if column.get("not_null") or column.get("primary_key"):
                return name + " 不允许 NULL"
            continue
        if column["kind"] == "integer" and type(value) is not int:
            return name + " 必须是整数"
        if column["kind"].startswith("string:") and type(value) is not str:
            return name + " 必须是字符串"
        if column["kind"].startswith("string:") and len(value) > int(column["kind"].split(":")[1]):
            return name + " 超出长度"
    if any(item["product_id"] == row["product_id"] for item in products):
        return "重复主键 product_id"
    if any(item["product_code"] == row["product_code"] for item in products):
        return "重复唯一值 product_code"
    return None

def insert_product(row):
    row = dict(row)
    error = validate_product(row)
    if error:
        return {"accepted": False, "error": error}
    products.append(row)
    return {"accepted": True, "product_id": row["product_id"]}

new_product = {"product_id": 1, "product_code": "BK-MYSQL-01", "title": "MySQL 入门", "price_fen": 5900, "stock": 8, "note": None}
default_product = {"product_id": 3, "product_code": "BK-DB-01", "title": "数据库原理", "price_fen": 7800}
product_results = [insert_product(new_product), insert_product(default_product)]
order = {"order_id": 9001, "product_id": 1, "quantity": 1}
if "status" not in order:
    order["status"] = next(column["default"] for column in order_columns if column["name"] == "status")
if not any(item["product_id"] == order["product_id"] for item in products):
    raise ValueError("教学数据引用错误")
orders.append(order)
result = {
    "schema": {"bookstore_products": product_columns, "bookstore_orders": order_columns},
    "product_results": product_results,
    "order_results": [{"accepted": True, "order_id": 9001}],
    "products": products,
    "orders": orders,
    "defaults_applied": {"product_id": 3, "stock": 0, "order_id": 9001, "status": "PENDING"},
    "counts": {"products": len(products), "orders": len(orders)},
}
print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
PY`,
          output: `{"counts":{"orders":1,"products":2},"defaults_applied":{"order_id":9001,"product_id":3,"status":"PENDING","stock":0},"order_results":[{"accepted":true,"order_id":9001}],"orders":[{"order_id":9001,"product_id":1,"quantity":1,"status":"PENDING"}],"product_results":[{"accepted":true,"product_id":1},{"accepted":true,"product_id":3}],"products":[{"note":null,"price_fen":5900,"product_code":"BK-MYSQL-01","product_id":1,"stock":8,"title":"MySQL 入门"},{"note":null,"price_fen":7800,"product_code":"BK-DB-01","product_id":3,"stock":0,"title":"数据库原理"}],"schema":{"bookstore_orders":[{"kind":"integer","name":"order_id","primary_key":true},{"foreign_key":"bookstore_products.product_id","kind":"integer","name":"product_id","not_null":true},{"kind":"integer","name":"quantity","not_null":true},{"default":"PENDING","kind":"string:20","name":"status","not_null":true}],"bookstore_products":[{"kind":"integer","name":"product_id","primary_key":true},{"kind":"string:32","name":"product_code","unique":true},{"kind":"string:120","name":"title","not_null":true},{"kind":"integer","name":"price_fen","not_null":true},{"default":0,"kind":"integer","name":"stock","not_null":true},{"default":null,"kind":"string:200","name":"note","not_null":false}]}}
`,
          expect: '两次商品写入与一次订单写入均被接受；商品 3 自动补 stock=0，订单 9001 自动补 status=PENDING，最终商品 2 行、订单 1 行。',
          note: '已在 Git Bash 用 Python 3.11.9 实跑；校验器按列定义逐项检查整数、字符串、长度、必填和唯一性；省略字段时才应用默认值。',
        },
        {
          title: 'Python 模拟重复主键、非法 NULL 与悬空外键',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

products = [
    {"product_id": 1, "product_code": "BK-MYSQL-01", "title": "MySQL 入门", "price_fen": 5900, "stock": 8, "note": None},
    {"product_id": 2, "product_code": "BK-SQL-01", "title": "SQL 练习册", "price_fen": 4200, "stock": 0, "note": None},
]
orders = [{"order_id": 9001, "product_id": 1, "quantity": 1, "status": "PENDING"}]
baseline_products = json.dumps(products, ensure_ascii=False, sort_keys=True)
baseline_orders = json.dumps(orders, ensure_ascii=False, sort_keys=True)

def insert_product(row):
    row = dict(row)
    row.setdefault("stock", 0)
    row.setdefault("note", None)
    if type(row["product_id"]) is not int:
        return "product_id 必须是整数"
    if row["product_id"] is None or type(row["product_id"]) is not int:
        return "product_id 不允许 NULL"
    if any(item["product_id"] == row["product_id"] for item in products):
        return "重复主键 product_id"
    if type(row["title"]) is not str or not row["title"]:
        return "title 必须是非空字符串"
    if type(row["price_fen"]) is not int:
        return "price_fen 必须是整数"
    if type(row["stock"]) is not int or row["stock"] is None:
        return "stock 必须是非 NULL 整数"
    if type(row["product_code"]) is not str or len(row["product_code"]) > 32:
        return "product_code 必须是长度不超过 32 的字符串"
    if any(item["product_code"] == row["product_code"] for item in products):
        return "重复唯一值 product_code"
    products.append(row)
    return None

def insert_order(row):
    row = dict(row)
    row.setdefault("status", "PENDING")
    if row["order_id"] is None:
        return "order_id 不允许 NULL"
    if type(row["order_id"]) is not int:
        return "order_id 必须是整数"
    if any(item["order_id"] == row["order_id"] for item in orders):
        return "重复主键 order_id"
    if type(row["product_id"]) is not int:
        return "product_id 必须是整数"
    if not any(item["product_id"] == row["product_id"] for item in products):
        return "外键失败：商品不存在"
    if type(row["quantity"]) is not int:
        return "quantity 必须是整数"
    orders.append(row)
    return None

attempts = [
    {"case": "重复商品主键", "accepted": insert_product({"product_id": 1, "product_code": "BK-DUP-01", "title": "重复商品", "price_fen": 1000}) is None},
    {"case": "商品书名为 NULL", "accepted": insert_product({"product_id": 6, "product_code": "BK-NULL-01", "title": None, "price_fen": 1000}) is None},
    {"case": "重复商品编码", "accepted": insert_product({"product_id": 7, "product_code": "BK-SQL-01", "title": "重复编码商品", "price_fen": 1000}) is None},
    {"case": "订单引用不存在商品", "accepted": insert_order({"order_id": 9002, "product_id": 999, "quantity": 1}) is None},
    {"case": "订单编号为 NULL", "accepted": insert_order({"order_id": None, "product_id": 1, "quantity": 1}) is None},
    {"case": "价格写成字符串", "accepted": insert_product({"product_id": 8, "product_code": "BK-TYPE-01", "title": "类型错误商品", "price_fen": "5900"}) is None},
    {"case": "商品编码超长", "accepted": insert_product({"product_id": 9, "product_code": "X" * 33, "title": "超长编码商品", "price_fen": 1000}) is None},
    {"case": "显式 NULL 库存", "accepted": insert_product({"product_id": 10, "product_code": "BK-STOCK-01", "title": "空库存商品", "price_fen": 1000, "stock": None}) is None},
]
result = {
    "scenario": "约束拒绝分支",
    "attempts": attempts,
    "accepted_count": sum(1 for attempt in attempts if attempt["accepted"]),
    "rejected_count": sum(1 for attempt in attempts if not attempt["accepted"]),
    "tables_unchanged": json.dumps(products, ensure_ascii=False, sort_keys=True) == baseline_products and json.dumps(orders, ensure_ascii=False, sort_keys=True) == baseline_orders,
    "counts": {"products": len(products), "orders": len(orders)},
    "default_value_notice": "默认值只补未提供字段，不把显式 NULL 改成 0",
}
print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
PY`,
          output: `{"accepted_count":0,"attempts":[{"accepted":false,"case":"重复商品主键"},{"accepted":false,"case":"商品书名为 NULL"},{"accepted":false,"case":"重复商品编码"},{"accepted":false,"case":"订单引用不存在商品"},{"accepted":false,"case":"订单编号为 NULL"},{"accepted":false,"case":"价格写成字符串"},{"accepted":false,"case":"商品编码超长"},{"accepted":false,"case":"显式 NULL 库存"}],"counts":{"orders":1,"products":2},"default_value_notice":"默认值只补未提供字段，不把显式 NULL 改成 0","rejected_count":8,"scenario":"约束拒绝分支","tables_unchanged":true}
`,
          expect: '8 次非法写入全部被拒绝，accepted_count=0、rejected_count=8、tables_unchanged=true，商品仍为 2 行、订单仍为 1 行。',
          note: '已在 Git Bash 用 Python 3.11.9 实跑；每次校验失败都在加入表之前返回，因此不留下半行；显式 NULL 库存不会被默认值覆盖。',
        },
      ],
      checkpoints: [
        '能解释主键、外键、唯一和非空约束分别防止什么',
        '能说明默认值只在未提供字段时使用',
        '能判断价格、数量等整数与书名等字符串的类型边界',
        '能确认重复主键和非法 NULL 被拒绝后原表没有变化',
      ],
      safety: '脚本只验证内存中的虚构行。不要向真实表随意添加约束或删除被其他表引用的商品；真实变更前应检查已有数据、引用关系和备份（另行保存的可恢复副本），避免外键或非空约束导致业务写入中断。',
    },
    boundaries: {
      blocks: ['不能由类型正确推出业务金额一定合理', '不能替代真实 MySQL 的全部类型检查与错误处理规则', '不能保证约束自动修复历史无效数据', '不能替代权限、备份和应用层业务校验'],
      notBlocks: ['不要求读者已经会设计数据库，示例从两张表开始', '不阻止继续学习事务与存储引擎', '不局限于单列主键或某一种业务领域', '不意味着所有可选字段都必须允许 NULL'],
    },
  },
]
