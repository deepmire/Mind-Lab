import type { KnowledgeModule } from './knowledgeTypes'

/**
 * Redis 键与命令基础模块。
 * 七章顺序固定为 philosophy、design、capabilities、path、costs、example、boundaries。
 * 所有示例均使用 Python 标准库做离线内存模拟，不连接 Redis、不联网、不启动子进程。
 * 固定商品：P100 机械键盘 299 元、P200 人体工学鼠标 159 元、P300 27 英寸显示器 1299 元。
 */
export const redisFoundationModules: KnowledgeModule[] = [
  {
    id: 'redis-mental-model',
    track: 'redis',
    title: 'Redis 心智模型：一个键怎样进入内存',
    english: 'KEYS / VALUES / RESP',
    summary: 'Redis 是一个主要把数据放在内存里的键值数据库。键（key）是查找用的名字，值（value）是这个名字对应的数据；客户端把命令交给服务端，服务端在键空间（keyspace）中查找或修改键。本模块用固定商品橱窗跟踪一次 SET 与 GET，并理解缓存、nil 和内存上限。',
    icon: 'database',
    group: '键与命令',
    dependencies: [],
    dependents: [],
    philosophy: {
      problem: '零基础读者常把 Redis 想成“更快的硬盘”或一张自动共享的魔法表格。但商品价格为什么能按名字取出？客户端（发送命令的应用或工具）发出的文字怎样被服务器理解？键不存在时返回什么？数据又在哪一步真正进入内存？不知道这些，就难以判断一次读写究竟发生了什么。',
      rejects: 'Redis 不是无限大的公共记事本，也不是每条命令都自动把数据写到硬盘的数据库。键值数据库不要求值是一张有固定列的表，但应用仍需自己设计键名、数据形状与更新规则。缓存只是 Redis 的一种用途，不是 Redis 本身。',
      counter: '先把它想成餐厅取餐柜：每份商品贴有唯一名字牌，服务员按名字牌找餐。商品相当于值，名字牌相当于键，所有柜位相当于键空间。柜子容量有限，取餐口相当于客户端，管理柜子的服务端按约定格式接收请求；没找到时不会凭空造出一份餐。',
    },
    design: {
      abstractions: [
        { name: '键与值', role: '键是字符串名字，例如 product:P100:price；值是该键保存的数据，本例是字符串 "299"。键用于定位，值承载内容，两者不是同一层概念。' },
        { name: '客户端与服务端', role: '客户端是应用或工具中负责发送请求的一端；服务端是运行 Redis、保存键空间并执行命令的一端。客户端把数据“交给”服务端，不代表两端共享同一块 Python 字典。' },
        { name: 'RESP 协议', role: 'RESP 是 Redis Serialization Protocol（Redis 序列化协议）的缩写，规定请求和回复怎样编码成字节，包括数组、批量字符串、整数与空回复。' },
        { name: '键空间、缓存与内存边界', role: '键空间是服务端保存的全部键值的逻辑集合；缓存是应用把常用数据临时放在高速存储中的策略。两者都受运行内存约束，maxmemory 为数据使用设定上限，达到后可能按策略淘汰。' },
      ],
      principles: [
        '键值分离：先确定用什么名字定位，再确定这个名字保存什么内容；改名不等于修改了商品本身。',
        '请求经协议到达服务端：客户端不是直接修改远端变量，而是发送命令，由服务端解析、执行并返回回复。',
        '读写是不同动作：SET 把值写入或替换已有值，GET 读取值；发送成功与键存在必须分别观察。',
        '不存在是一种正常结果：GET 未找到键时返回 nil（空值），它不是字符串 "nil"，也不等于数字 0。',
        '内存带来速度也带来容量约束：键、值、对象元数据和运行开销都占内存，缓存内容应有寿命与预算。',
      ],
      history: [
        { when: '2009 年', what: 'Redis 最初发布，以内存中的键值结构提供快速数据访问', why: '早期网站应用需要低延迟读写与适合简单业务对象的存储，而不是为所有操作承担完整表结构。' },
        { when: '2010 年代', what: '列表、集合、有序集合、过期与持久化能力逐步完善', why: '真实应用需要队列、去重、排行榜和重启恢复，仅有简单字符串无法覆盖全部问题。' },
        { when: '持续演进', what: ' RESP 协议、内存编码与部署工具随版本扩展', why: '客户端需要稳定通信格式，服务端需要在高吞吐与小对象开销之间持续取舍。' },
      ],
    },
    capabilities: [
      { name: '拆解读写角色', sentence: '看到一次商品查询，能指出客户端、服务端、键、值和键空间分别在哪里。' },
      { name: '选择键名', sentence: '能用固定命名 product:商品编号:字段 表达用途，并理解键名本身也占内存。' },
      { name: '解释命令回复', sentence: '能区分 SET 的 OK、GET 的字符串值与不存在的 nil，不把三种结果混为一谈。' },
      { name: '理解协议位置', sentence: '知道 RESP 负责把命令编码为字节，不负责决定商品价格或缓存策略。' },
      { name: '规划缓存边界', sentence: '能为商品价格说明权威数据源、缓存回填和内存不足时的处理方向。' },
    ],
    path: {
      intent: '让客户端把 P100 与 P200 的价格写入固定键，再读取 P100 和缺失的 P999，并检查内存预算。所有价格都是教学常量，不连接任何数据库。',
      environment: 'Python 标准库内存模拟。商品固定为 P100 机械键盘 299 元、P200 人体工学鼠标 159 元、P300 27 英寸显示器 1299 元；脚本只操作普通变量。',
      steps: [
        { title: '客户端决定写什么', description: '应用要把机械键盘价格 299 保存到 product:P100:price。此时数据只在客户端内存中，远端服务端尚未收到任何内容。', terms: [{ name: '客户端', definition: '发送 Redis 命令的一端，例如你的应用程序；它不直接拥有服务端的键空间。' }, { name: '键', definition: '用于查找数据的字符串名字，例如 product:P100:price。' }], state: '客户端准备 SET product:P100:price 299；服务端键空间仍为空。' },
        { title: '按 RESP 编码请求', description: '客户端把命令和参数编码成 RESP 数组。协议只规定字节怎样排列，不关心 299 是一件商品的价格。', terms: [{ name: 'RESP', definition: 'Redis 序列化协议，用长度和类型标记表示命令与回复，避免仅靠空格猜测参数边界。' }], state: '请求字节=*3、$3 SET、$18 product:P100:price、$3 299；尚未发送。' },
        { title: '服务端接收并解析', description: '服务端从网络字节流中识别出三个参数：命令名 SET、键和值。真实 Redis 能复用连接处理多个请求，本模拟把一次连接简化为一次函数调用。', terms: [{ name: '服务端', definition: '运行 Redis 并负责保存数据、执行命令的一端。' }], state: '服务端已解析命令=SET、键=product:P100:price、值=299；键空间尚未改变。' },
        { title: '执行 SET 写入键空间', description: '服务端把值放入键空间并返回 OK。若同名键已经存在，SET 会替换它的值，而不是自动保留旧价格。', terms: [{ name: '键空间', definition: 'Redis 当前保存的键和值的逻辑集合，由服务端管理。' }, { name: 'OK', definition: 'SET 成功时常见的简单字符串回复，表示命令执行成功。' }], state: '键空间={product:P100:price:"299", product:P200:price:"159"}；SET 回复=OK。' },
        { title: 'GET 找到商品价格', description: '客户端发送 GET product:P100:price，服务端按键取出值 299。缓存命中表示这一步直接在 Redis 找到数据，不必再查权威商品库。', terms: [{ name: 'GET', definition: '读取指定键值的 Redis 命令。' }, { name: '缓存命中', definition: '请求的数据已在缓存中找到，可以直接使用；本模拟中就是键存在。' }], state: 'product:P100:price="299"；GET 回复="299"；缓存状态=命中。' },
        { title: 'GET 遇到不存在的键', description: '查询 product:P999:price 时键空间没有该名字，服务端返回 nil。nil 表示没有值，不是价格为零，也不能当作一个名叫 nil 的商品。', terms: [{ name: 'nil', definition: '空值结果；在 RESP2 中，nil 批量字符串编码为 $-1，在客户端常显示为 None 或 (nil)。' }], state: 'product:P999:price 不存在；GET 回复=nil；缓存状态=未命中。' },
        { title: '未命中后决定回填与容量', description: '应用可以向权威商品库查询 P999；只有确认商品存在，才把价格写入缓存。写回前还要检查预算，因为内存有限，不能把全部历史商品永久缓存。', terms: [{ name: '权威数据源', definition: '数据正式归属、可持续更新的来源，例如商品数据库；缓存中的副本需要与它协调。' }, { name: '内存预算', definition: '为缓存数据、连接和运行开销预先分配的容量计划，避免把“放进内存”误认为没有成本。' }], state: 'P999 权威结果=未确认，不回填；当前 2 个键；教学预算=10 个键；剩余=8。' },
      ],
      stateTable: {
        columns: ['阶段', '客户端动作', '服务端 / 键空间', '回复', '结果 / 分支'],
        rows: [
          ['准备命令', '生成 SET 与参数', '尚未收到', '无', '数据只在客户端'],
          ['RESP 编码', '把三部分编码为字节', '等待接收', '无', '参数边界由长度标记'],
          ['接收解析', '提交请求字节', '解析出 SET、键、值', '尚未回复', '命令尚未执行'],
          ['执行 SET', '等待回复', '写入 P100、P200 价格', 'OK', '同名键会被替换'],
          ['GET P100', '读取价格', '键存在，值为 299', '299', '缓存命中'],
          ['GET P999', '读取未知商品', '键不存在', 'nil', '未命中，不等于 0'],
          ['容量决策', '查权威源并判断预算', '保持 2 个键', '等待权威源', '未确认不写回；预算有限'],
        ],
      },
      summary: '客户端把命令按 RESP 编码交给服务端，服务端执行后才改变键空间。SET 写入值，GET 找到时返回值、找不到时返回 nil；缓存定位与有限内存预算属于应用设计，不是协议自动完成的事情。',
    },
    costs: [
      { choice: '把数据放在内存', cost: '读写延迟通常较低，但进程重启或淘汰会丢失未持久化内容，而且容量受物理内存约束。', misread: '内存数据库没有容量上限，也不需要设计数据寿命。' },
      { choice: '用字符串键定位', cost: '键名直观、查询方便，但大量长键和元数据也消耗内存。', misread: '键只是标签，完全不占空间，可以任意增长。' },
      { choice: '缓存商品价格', cost: '减少权威数据源读取并降低延迟，但副本可能过期，需要处理未命中、回填与一致性。', misread: 'Redis 返回了价格，就证明它永远与商品库同步。' },
      { choice: 'GET 不存在返回 nil', cost: '客户端能用统一方式处理空结果，但必须继续查权威源或返回业务错误。', misread: 'nil 表示价格为零，或 Redis 会自动创建这个商品。' },
    ],
    example: {
      title: '固定商品橱窗中的 SET、GET 与 nil',
      intent: '第一段代码模拟 SET/GET、键空间、缓存命中和 nil；第二段代码实际构造并解析 RESP 字节。两段都不访问网络。',
      setup: '可直接复制到 Git Bash 运行。命令会自动选择 python3 或 python；Python 是一门编程语言，代码由解释器逐行执行，不需要先安装 Redis。固定商品价格为 P100=299、P200=159、P300=1299。',
      terms: [{ name: '内存模拟', definition: '用程序中的普通变量表示真实系统角色，只展示机制，不建立真实连接或修改真实 Redis。' }, { name: '字符串', definition: '按字符保存的文本数据；本例价格 "299" 是文本，不是可直接做加法的数字。' }],
      diagram: {
        kind: 'flow',
        title: '一次 SET 与两次 GET',
        caption: '服务端是唯一修改键空间的角色；nil 与字符串值都是合法回复。',
        items: [
          { title: '客户端准备命令', detail: 'SET product:P100:price 299，参数尚在本地。', tag: '客户端', tone: 'blue' },
          { title: 'RESP 编码', detail: '数组与长度信息把命令转换为字节。', tag: '协议', tone: 'muted' },
          { title: '服务端执行', detail: '在键空间写入或替换对应值。', tag: 'SET', tone: 'green' },
          { title: 'GET 命中', detail: 'product:P100:price 返回字符串 299。', tag: '值', tone: 'green' },
          { title: 'GET 未命中', detail: 'product:P999:price 返回 nil，不自动回填。', tag: '空值', tone: 'orange' },
        ],
        footnote: '真实客户端会维护连接和错误处理；本图只突出键怎样进入服务端内存。',
      },
      commands: [
        {
          title: 'Python 模拟 SET、GET、缓存定位与 nil',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

# 普通字典模拟服务端键空间；不连接 Redis。
products = {"P100": "机械键盘", "P200": "人体工学鼠标", "P300": "27英寸显示器"}
prices = {"P100": "299", "P200": "159", "P300": "1299"}
keyspace = {}

def set_value(key, value):
    keyspace[key] = value
    return "OK"

def get_value(key):
    return keyspace.get(key, None)

print("固定商品=P100机械键盘/P200人体工学鼠标/P30027英寸显示器")
print(f"SET product:P100:price 299 回复={set_value('product:P100:price', prices['P100'])}")
print(f"SET product:P200:price 159 回复={set_value('product:P200:price', prices['P200'])}")
value = get_value("product:P100:price")
print(f"GET product:P100:price 回复={value} 缓存={'命中' if value is not None else '未命中'}")
missing = get_value("product:P999:price")
print(f"GET product:P999:price 回复={'nil' if missing is None else missing} 缓存=未命中")
print(f"键空间键数={len(keyspace)} 当前键={','.join(sorted(keyspace))}")
print("权威源决策 P999=未确认 回填=否 内存预算=10个键 剩余=8")
print("结论=SET把值写入键空间 GET按键取值 不存在返回nil 内存容量有限")
PY`,
          output: `固定商品=P100机械键盘/P200人体工学鼠标/P30027英寸显示器
SET product:P100:price 299 回复=OK
SET product:P200:price 159 回复=OK
GET product:P100:price 回复=299 缓存=命中
GET product:P999:price 回复=nil 缓存=未命中
键空间键数=2 当前键=product:P100:price,product:P200:price
权威源决策 P999=未确认 回填=否 内存预算=10个键 剩余=8
结论=SET把值写入键空间 GET按键取值 不存在返回nil 内存容量有限
`,
          expect: 'SET 两次都得到 OK；P100 得到 299；P999 得到 nil，且键空间仍只有两个键。',
          note: '已用 Python 3 标准库离线实跑。价格是固定文本，模拟不连接 Redis，也不判断真实商品是否存在。',
        },
        {
          title: 'Python 构造并解析 RESP 请求与回复',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

def encode_command(*parts):
    encoded = [part.encode("utf-8") for part in parts]
    chunks = [f"*{len(encoded)}\\r\\n".encode("ascii")]
    for part in encoded:
        chunks.extend([f"\${len(part)}\\r\\n".encode("ascii"), part, b"\\r\\n"])
    return b"".join(chunks)

def parse_bulk_lines(data):
    lines = data.split(b"\\r\\n")
    if lines[0] != b"*3":
        raise ValueError("本示例只解析三项数组")
    return lines[6].decode("utf-8")

request = encode_command("SET", "product:P100:price", "299")
assert parse_bulk_lines(request) == "299"
reply = b"$3\\r\\n299\\r\\n"
nil_reply = b"$-1\\r\\n"
print(f"请求参数=SET product:P100:price 299 数组长度=3")
print(f"RESP请求={json.dumps(request.decode('ascii'))}")
print(f"解析后值={parse_bulk_lines(request)}")
print(f"GET命中RESP2={json.dumps(reply.decode('ascii'))} 解码值=299")
print(f"GET未命中RESP2={json.dumps(nil_reply.decode('ascii'))} 解码值=nil")
print("结论=RESP用类型标记和长度描述字节 客户端仍需把命令交给服务端执行")
PY`,
          output: `请求参数=SET product:P100:price 299 数组长度=3
RESP请求="*3\\r\\n$3\\r\\nSET\\r\\n$18\\r\\nproduct:P100:price\\r\\n$3\\r\\n299\\r\\n"
解析后值=299
GET命中RESP2="$3\\r\\n299\\r\\n" 解码值=299
GET未命中RESP2="$-1\\r\\n" 解码值=nil
结论=RESP用类型标记和长度描述字节 客户端仍需把命令交给服务端执行
`,
          expect: '看到带长度标记的 RESP 请求；GET 命中编码为批量字符串 299，未命中编码为 $-1。',
          note: '已用 Python 3 标准库离线实跑。解析器只处理本示例格式，不是完整 Redis 客户端；json.dumps 让回车换行以可读转义显示。',
        },
      ],
      checkpoints: [
        '能指出键、值、客户端、服务端与键空间分别承担什么职责',
        '能解释 SET 的 OK、GET 的 299 与 nil 为什么是不同结果',
        '能说明 RESP 负责通信格式，不负责商品业务与缓存策略',
        '能说出缓存未命中后的权威源回填步骤，并承认内存有限',
      ],
      safety: '示例只操作本地 Python 变量。不要为了验证而向未知 Redis 地址发送商品数据或清空键空间；真实操作应先确认实例与键范围。',
    },
    boundaries: {
      blocks: ['不能由 nil 判断权威商品库中是否存在商品', '不能由一次 GET 证明缓存永久一致', '不能由 RESP 格式推导认证、TLS 与连接池机制', '不能据此确定真实 Redis 的内存占用或淘汰结果'],
      notBlocks: ['不要求先会编程，两个 Python 示例可直接运行', '不要求先安装 Redis 或学习网络分层', '不阻止继续学习五类数据结构与命令执行', '不把键值数据库局限在商品价格这一种场景'],
    },
  },
  {
    id: 'redis-data-types',
    track: 'redis',
    title: '五类数据结构：按问题选择值的形状',
    english: 'STRING / HASH / LIST / SET / ZSET',
    summary: 'Redis 的值不只有一段文本：string（字符串）适合单个值，hash（哈希）适合字段集合，list（列表）保留顺序与重复，set（集合）负责无序去重，zset（有序集合）保存成员到分数的映射并支持排序。命令必须匹配键当前的数据类型，时间复杂度只是增长直觉，不是秒表读数。',
    icon: 'layers',
    group: '键与命令',
    dependencies: ['redis-mental-model'],
    dependents: [],
    philosophy: {
      problem: '同一组商品信息可以塞进一个大字符串，也可以拆成价格、库存、标签和浏览记录。若只图省事全部拼接，应用就要反复解析文本、自己排序或去重，并发更新时还容易破坏边界。值的形状选错，会把简单问题做成复杂程序。',
      rejects: '五类数据结构不是五种 Redis 产品，也不意味着一个键只能服务一个业务动作。列表不是“自动去重的集合”，集合没有可靠插入顺序，有序集合不是按商品价格自动排序，除非应用把价格维护成分数。',
      counter: '把商品柜台想成不同收纳工具：价格贴是一张单签，商品详情卡按字段排列，到货清单按顺序叠放，标签盒自动去掉重复标签，排行榜则给每件商品挂一个可比较的分数。先看问题需要顺序、去重还是排名，再选容器。',
    },
    design: {
      abstractions: [
        { name: 'string 与 hash', role: 'string（字符串）保存单个值，例如 product:P100:price="299"；hash（哈希）在一个键下保存多个字段，例如 product:P100:fields 的 name、price、stock。字段不是另一层 Redis 键。' },
        { name: 'list', role: '列表类型，按位置保存元素，允许重复；LPUSH 从左侧加入，RPUSH 从右侧加入，LPOP/RPOP 从对应端取出。' },
        { name: 'set', role: '集合类型，成员无序且不重复；SADD 重复加入同一成员不会产生第二份，适合 product:P100:tags 的去重标签。' },
        { name: 'zset 与命令语义', role: 'zset（有序集合）让每个成员对应分数，ZINCRBY 增加分数，ZREVRANGE 从高到低取成员。命令必须匹配键类型；HGET 对 string 或 set 执行会得到 WRONGTYPE（类型不匹配）错误。' },
      ],
      principles: [
        '先确定操作再选类型：要单值就用 string，要字段读取用 hash，要顺序队列用 list，要去重用 set，要按分数排名用 zset。',
        '类型与键绑定：同一键在某时刻属于一种逻辑类型，用错命令会报错，不能把 hash 当 string 强行拼接。',
        '顺序、重复、排序是三种不同需求：list 保留顺序与重复，set 只保证成员唯一，zset 增加分数排序。',
        '命令只承诺自己的原子操作：SADD 去重单个成员，ZINCRBY 修改单个分数；多个独立命令仍可能被其他客户端穿插。',
        '用增长阶看复杂度：O(1) 表示近似恒定，O(log N) 表示随元素数缓慢增长，O(N) 表示可能要遍历 N 个元素；N 是元素数量。',
      ],
      history: [
        { when: '2009 年起', what: 'Redis 从字符串键值服务起步，随后支持列表、集合与有序集合', why: '队列、去重和排行榜是常见内存操作，需要由服务端提供高效原语而不是全部交给应用扫描。' },
        { when: '2012 年', what: 'Redis 2.6 加入 Lua（一种嵌入程序的小型脚本语言）脚本等能力', why: '应用有时需要把多个操作作为一段逻辑交给服务端，减少来回通信并控制执行边界。' },
        { when: '持续演进', what: '新增哈希字段过期、集合与有序集合等命令，并调整底层紧凑编码', why: '业务需要更细粒度管理，版本升级也要求外部命令语义与内部存储表示保持区分。' },
      ],
    },
    capabilities: [
      { name: '选择值的形状', sentence: '面对价格、详情、浏览历史、标签或排行榜时，能从五种类型中说明选择理由。' },
      { name: '读写哈希字段', sentence: '能用 HSET/HGET 在 product:P100:fields 下更新和读取字段，而不是把整张详情卡反复拼接。' },
      { name: '利用列表顺序', sentence: '能说明 LPUSH 后最新浏览记录位于左端，以及 LPOP 为什么适合按加入顺序取出。' },
      { name: '执行去重与排名', sentence: '能用 SADD 去掉重复标签，用 ZINCRBY 与 ZREVRANGE 维护固定商品浏览量排行。' },
      { name: '识别类型与复杂度', sentence: '能解释 WRONGTYPE，并把 LINDEX 扫描与 SADD 平均去重区分成不同增长成本。' },
    ],
    path: {
      intent: '为固定三件商品选择值形状：字符串存价格，哈希存 P100 详情，列表存浏览历史，集合去重标签，有序集合按浏览量排名；最后故意用错命令观察类型边界。',
      environment: 'Python 标准库用 str、dict、list、set、dict 加排序模拟五类逻辑结构。价格固定为 P100=299、P200=159、P300=1299，初始浏览量固定为 P100=120、P200=95、P300=70。',
      steps: [
        { title: '单值价格选 string', description: '价格只需要按商品编号读取，不需要在一个值里枚举多个字段，因此 product:P100:price 保存字符串 "299"。数字文本用于展示；计数场景可用 INCR 按整数解释。', terms: [{ name: 'string', definition: 'Redis 字符串类型，可保存文本或字节；是否可按整数递增取决于内容与命令。' }], state: 'product:P100:price="299"；product:P200:price="159"；product:P300:price="1299"。' },
        { title: '字段详情选 hash', description: '机械键盘有名称、价格和库存，读取时通常只要其中一个字段。product:P100:fields 用字段名定位，避免每次取库存都解析整张商品卡。', terms: [{ name: 'hash', definition: '一个键下包含多个字段到值的映射，适合表示属性明确的对象。' }, { name: 'HSET', definition: '设置哈希键中一个或多个字段并返回本次新增字段数的命令。' }], state: 'product:P100:fields={name:"机械键盘", price:"299", stock:"12"}；字段数=3。' },
        { title: '有顺序历史选 list', description: '浏览历史按发生顺序排列，且同一商品可以出现多次。LPUSH 把 P300 放到左端，LRANGE 从左到右读取，因此最新记录在最前。', terms: [{ name: 'list', definition: '有序且允许重复的列表，可按位置或两端存取元素。' }, { name: 'LPUSH', definition: '从列表左侧加入一个或多个元素，最新元素位于左侧。' }], state: 'product:P100:view-history=["P300","P100","P200","P100"]；重复 P100 保留。' },
        { title: '唯一标签选 set', description: '标签 “新品” 无论添加几次都只保留一份。product:P100:tags 与 product:P200:tags 都有 “新品”，可用于共同标签查询，但集合本身不承诺输出顺序。', terms: [{ name: 'set', definition: '成员唯一且无序的集合，重复加入不会增加成员。' }, { name: 'SADD', definition: '向集合加入成员，并返回实际新增成员数量的命令。' }], state: 'P100 标签={新品, 外设}；P200 标签={新品, 办公}；重复新增新品=0。' },
        { title: '可比较排名选 zset', description: '浏览量是随时间变化的数字，适合作为分数。ZINCRBY 把 P200 从 95 加到 100，ZREVRANGE 按分数从高到低返回 P100、P200、P300。', terms: [{ name: 'zset', definition: '有序集合，成员唯一且每个成员有一个分数，按分数排序。' }, { name: 'ZREVRANGE', definition: '按分数从高到低返回指定范围成员的命令；同分时再按成员排序。' }], state: 'product:views:ranking={P100:120, P200:100, P300:70}；排名=P100,P200,P300。' },
        { title: '命令匹配与增长成本', description: 'HGET 只能读 hash；对标签 set 使用它应得到 WRONGTYPE。LINDEX 取中间位置可能要走到该位置，随列表增长接近 O(N)；SADD 判断成员通常接近平均 O(1)，但哈希扩容等仍有成本。', terms: [{ name: 'WRONGTYPE', definition: '命令要求的键类型与实际类型不一致时返回的错误。' }, { name: '时间复杂度', definition: '描述操作所需时间或步骤怎样随输入规模增长，不是固定毫秒数。' }], state: 'HGET product:P100:tags name=WRONGTYPE；LINDEX 直觉=O(N)；SADD 平均直觉=O(1)；ZINCRBY 直觉=O(log N)。' },
      ],
      stateTable: {
        columns: ['阶段 / 键', '数据类型', '固定操作', '逻辑值', '结果 / 边界'],
        rows: [
          ['product:P100:price', 'string', 'SET / GET', '299', '单值直接读取'],
          ['product:P100:fields', 'hash', 'HSET / HGET', 'name=机械键盘，price=299，stock=12', '字段数=3'],
          ['product:P100:view-history', 'list', 'LPUSH P300', 'P300,P100,P200,P100', '顺序保留，重复保留'],
          ['product:P100:tags', 'set', 'SADD 新品（重复）', '新品, 外设', '新增=0，无序'],
          ['product:views:ranking', 'zset', 'ZINCRBY P200 5', 'P100=120，P200=100，P300=70', '高到低=P100,P200,P300'],
          ['标签键用 HGET', '类型不匹配', 'HGET name', '标签集合不变', 'WRONGTYPE；不同命令成本不同'],
        ],
      },
      summary: '五类值分别服务单值、字段、顺序、去重和排序问题。键的类型决定哪些命令合法；命令复杂度只是增长直觉，不能代替真实测量，也不能把多个独立命令误认为一个原子操作。',
    },
    costs: [
      { choice: '把详情存进 hash', cost: '按字段读写更自然，但每个字段也有编码与内存开销，超大哈希还要关注底层转换。', misread: '字段越多，任何 HGET 都会越慢；实际上平均字段查找通常接近 O(1)。' },
      { choice: '用 list 保存历史', cost: '保留顺序与重复，但按下标访问或删除中间元素可能要移动或遍历很多元素。', misread: '列表像数组一样，任何位置的读取都永远恒定成本。' },
      { choice: '用 set 去重', cost: '自动保证成员唯一，但失去插入顺序，也不保存每个成员的附带分数。', misread: '集合会按照加入顺序稳定返回成员。' },
      { choice: '用 zset 排名', cost: '分数更新与范围查询高效，但应用必须定义分数含义、同分规则和更新时机。', misread: 'zset 会自动知道应该按价格、销量还是浏览量排序。' },
    ],
    example: {
      title: '商品详情、标签与浏览量排行榜',
      intent: '第一段模拟 string、hash、list、set；第二段模拟 zset、分数更新、排名与 WRONGTYPE。所有键名与商品数值在各段保持一致。',
      setup: '两段代码均可直接在 Git Bash 运行。代码只用 Python 标准库和内置类型，print 表示把教学结果打印到屏幕；lambda 是 Python 中表示简短排序规则的小函数，不需要安装 Redis。',
      terms: [{ name: '字段', definition: '哈希键内部的一项属性名，例如 name 或 stock；它不是独立键。' }, { name: '分数', definition: 'zset 中与成员关联、用于比较排序的数字；业务含义由应用决定。' }],
      diagram: {
        kind: 'compare',
        title: '同一商品，不同问题，不同容器',
        caption: '先判断需要单值、字段、顺序、去重还是排序，再选择逻辑类型。',
        items: [
          { title: 'string：价格', detail: 'product:P100:price → "299"', tag: '单值', tone: 'blue' },
          { title: 'hash：详情字段', detail: 'product:P100:fields → name、price、stock', tag: '字段', tone: 'green' },
          { title: 'list：浏览历史', detail: '最新 P300 在左，重复 P100 保留', tag: '顺序', tone: 'muted' },
          { title: 'set：商品标签', detail: '“新品”添加两次仍只有一个成员', tag: '去重', tone: 'green' },
          { title: 'zset：浏览量', detail: 'P100=120、P200=100、P300=70', tag: '排序', tone: 'orange' },
        ],
        footnote: '这里是逻辑类型模拟；小对象的实际内存表示可能由 Redis 自动选择紧凑编码。',
      },
      commands: [
        {
          title: 'Python 模拟商品字段、浏览列表与标签去重',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

# 固定商品与价格；用内置类型模拟 Redis 逻辑结构。
prices = {"P100": "299", "P200": "159", "P300": "1299"}
fields = {"name": "机械键盘", "price": prices["P100"], "stock": "12"}
history = ["P100", "P200", "P100"]
tags = {"新品", "外设"}
print(f"string product:P100:price={prices['P100']}")
print(f"hash product:P100:fields 字段数={len(fields)} name={fields['name']} price={fields['price']} stock={fields['stock']}")
history.insert(0, "P300")
print(f"list LPUSH P300 product:P100:view-history={history}")
before = len(tags)
tags.add("新品")
print(f"set SADD 新品 实际新增={len(tags) - before} product:P100:tags={[tag for tag in ['新品', '外设'] if tag in tags]}")
print(f"list LINDEX 1 结果={history[1]} 直觉=O(N)")
print("结论=字符串存单值 哈希存字段 列表保留顺序和重复 集合自动去重")
PY`,
          output: `string product:P100:price=299
hash product:P100:fields 字段数=3 name=机械键盘 price=299 stock=12
list LPUSH P300 product:P100:view-history=['P300', 'P100', 'P200', 'P100']
set SADD 新品 实际新增=0 product:P100:tags=['新品', '外设']
list LINDEX 1 结果=P100 直觉=O(N)
结论=字符串存单值 哈希存字段 列表保留顺序和重复 集合自动去重
`,
          expect: '哈希有三个字段；列表左端为 P300 且保留重复 P100；重复添加“新品”后标签仍只有两个。',
          note: '已用 Python 3 标准库离线实跑。通过添加前后成员数之差得到 SADD 返回值；展示顺序由固定列表过滤，不表示 Redis set 有序。',
        },
        {
          title: 'Python 模拟浏览量排行榜与类型错误',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

ranking = {"P100": 120, "P200": 95, "P300": 70}
tags = {"新品", "外设"}
print(f"zset product:views:ranking 初始={ranking}")
ranking["P200"] = ranking.get("P200", 0) + 5
print(f"ZINCRBY product:views:ranking 5 P200 P200分数={ranking['P200']}")
order = sorted(ranking, key=lambda member: (-ranking[member], member))
print(f"ZREVRANGE product:views:ranking 0 2 排名={','.join(order)}")
try:
    tags["name"]
except TypeError:
    print("HGET product:P100:tags name 回复=WRONGTYPE 原因=键的实际类型是set")
print("复杂度直觉 GET平均=O(1) SADD平均=O(1) ZINCRBY=O(log N) LINDEX=O(N)")
print("结论=有序集合保存成员分数并按分数排名 命令必须匹配键的类型")
PY`,
          output: `zset product:views:ranking 初始={'P100': 120, 'P200': 95, 'P300': 70}
ZINCRBY product:views:ranking 5 P200 P200分数=100
ZREVRANGE product:views:ranking 0 2 排名=P100,P200,P300
HGET product:P100:tags name 回复=WRONGTYPE 原因=键的实际类型是set
复杂度直觉 GET平均=O(1) SADD平均=O(1) ZINCRBY=O(log N) LINDEX=O(N)
结论=有序集合保存成员分数并按分数排名 命令必须匹配键的类型
`,
          expect: 'P200 从 95 增至 100，排名仍为 P100、P200、P300；对 set 使用 HGET 得到 WRONGTYPE。',
          note: '已用 Python 3 标准库离线实跑。Python 字典保留插入顺序，因此初始文本稳定；模拟中的排序显式按分数降序、成员升序。',
        },
      ],
      checkpoints: [
        '能为价格、详情、历史、标签和排行榜分别选出正确逻辑类型',
        '能解释 list 保留重复、set 去重、zset 按分数排序的差别',
        '能读懂 HSET、LPUSH、SADD、ZINCRBY 示例中的固定键与商品',
        '能说明 WRONGTYPE 与 O(1)、O(log N)、O(N) 分别描述什么',
      ],
      safety: '模拟只改变脚本内变量。真实 Redis 中先确认键类型再写命令；不要在生产商品键上试用 KEYS、FLUSHDB 或批量删除来验证类型。',
    },
    boundaries: {
      blocks: ['不能由逻辑类型确定小对象的真实内存编码', '不能由平均复杂度推出每次请求的固定延迟', '不能由一条命令的原子性推出多条命令整体不可穿插', '不能由 zset 自动决定业务分数应该代表什么'],
      notBlocks: ['不要求先学习数据库查询语言或表结构设计', '不要求记住全部命令参数才能开始', '不阻止用真实只读命令继续观察', '不把五种逻辑类型与底层紧凑编码混成同一概念'],
    },
  },
  {
    id: 'redis-command-execution',
    track: 'redis',
    title: '命令执行：为什么单条命令不会被插入',
    english: 'EVENT LOOP / COMMAND QUEUE / ATOMICITY',
    summary: 'Redis 的事件循环持续接收可读事件、解析命令并执行回复。传统 Redis 的主要命令执行由单线程（一个执行流一次推进一条命令）完成，因此一条已经开始的命令不会被另一条命令插进中间；网络读写可以交给 I/O（输入/输出）线程处理，但不等于命令可以并行执行。慢命令仍会延长其他命令的等待。',
    icon: 'workflow',
    group: '键与命令',
    dependencies: ['redis-mental-model', 'redis-data-types'],
    dependents: [],
    philosophy: {
      problem: '两个客户端同时增加商品浏览量时，如果“读取当前值”和“写回新值”之间能插入另一条命令，更新就可能丢失。业务需要知道 Redis 为什么能让一条 INCR 从头到尾不被分开，也需要知道为什么两条独立 INCR 之间仍可能有其他客户端命令。',
      rejects: '“Redis 单线程”不等于整个进程只有一个线程，也不等于所有版本、模块和后台任务都同一种执行方式。网络 I/O 多线程只负责读写字节，不把普通命令变成多个并行修改共享键的操作。慢命令不是例外，它正是单执行线程可能被占住的原因。',
      counter: '想象只有一个收银员的柜台：顾客可以同时排队，但收银员一次完整结清一件商品。另一顾客不能在新商品扫码到付款之间插进来改价格。队伍外面可以有多名工作人员搬运行李，对应网络 I/O；可柜台上的结账动作仍按顺序执行。',
    },
    design: {
      abstractions: [
        { name: '事件循环', role: '服务端反复检查连接是否可读或可写、处理定时事件并推进请求的主调度结构；它不是每来一个客户端就新建一条命令执行线程。' },
        { name: '命令队列', role: '已接收但尚未执行的命令按调度规则等待的集合；排队顺序由事件处理与实现细节决定，不保证不同客户端严格轮流。' },
        { name: '串行执行与网络 I/O', role: '主要命令在单个执行线程上运行到结束；线程是操作系统同时运行代码的执行流。Redis 6.0 起可用 I/O 线程分担部分网络读写与协议解析，但数据修改仍在主要执行路径。' },
        { name: '原子边界与慢命令', role: '一条命令不会被其他普通命令插入；INCR 的读改写属于同一命令，先 GET 再 SET 是两条边界。慢命令如大量键扫描会占用执行线程，让后续命令排队等待。' },
      ],
      principles: [
        '命令级串行：普通命令的执行不被其他普通命令插入，共享数据的读改写因此有清晰的原子边界。',
        '多命令不自动原子：GET 后 SET、先判断后写入都是多个边界，客户端交替发送时可能发生相互覆盖。',
        'I/O 与执行分工：网络等待和收发可以由多个线程处理，但不能据此推断多条修改命令并行。',
        '单点执行带来排队：慢命令占用执行线程时，后面的快命令也只能等待，吞吐和尾延迟都会受影响。',
        '连接顺序不等于业务公平：事件循环按就绪状态调度，不能承诺两个客户端严格一人一条地轮转。',
      ],
      history: [
        { when: '2009 年起', what: 'Redis 早期采用事件驱动与单线程命令执行路径', why: '内存操作快、共享数据模型简单，串行执行减少锁竞争并便于维持命令原子性。' },
        { when: 'Redis 6.0', what: '引入可配置的 I/O 线程用于部分网络处理', why: '高并发连接下协议解析和网络收发可能成为瓶颈，需要分担工作而不改变命令执行模型。' },
        { when: '持续演进', what: '后台任务、模块与新版本执行能力继续发展', why: '释放过期键、持久化等工作需要与前台命令协作，但“单线程”始终需要说明具体范围。' },
      ],
    },
    capabilities: [
      { name: '描述事件循环', sentence: '能按接收就绪事件、解析命令、执行、回复的顺序说明请求怎样被推进。' },
      { name: '解释计数不丢失', sentence: '能说明同一键上的 1000 条 INCR 为什么依次得到 1 到 1000，而不是两个客户端同时覆盖。' },
      { name: '区分线程职责', sentence: '能解释网络 I/O 可以多线程，而主要命令执行仍保持串行。' },
      { name: '识别原子边界', sentence: '能指出一条 INCR 与 GET 加 SET 两条命令在并发插入上的根本差别。' },
      { name: '预判慢命令影响', sentence: '看到 KEYS 或大范围排序时，能推断它可能阻塞后续商品计数并造成尾延迟。' },
    ],
    path: {
      intent: '客户端 A 与 B 交替排入 1000 条 INCR product:P100:views，服务端逐条执行，验证计数中间状态恰好覆盖 1 到 1000；再插入一条教学慢命令，观察其他命令等待。',
      environment: 'Python 标准库列表模拟命令队列，用整数模拟浏览量；不创建线程、不访问网络、不连接 Redis。A、B 只是客户端名字，排队与执行都确定性发生。',
      steps: [
        { title: '两个客户端产生请求', description: 'A 和 B 都要增加 P100 浏览量。每条 INCR product:P100:views 是一个完整命令，不需要应用先读取旧值。', terms: [{ name: 'INCR', definition: '把键中可解释为整数的值加一并返回新值的 Redis 命令；键不存在时按 0 开始。' }], state: 'product:P100:views 初始=0；A、B 各准备 500 条 INCR；尚未执行。' },
        { title: '命令进入等待队列', description: '模拟按 A、B、A、B 的固定顺序把 1000 条请求放入队列。真实 Redis 的跨客户端排队顺序由事件就绪和调度决定，本模拟不把它说成固定轮转。', terms: [{ name: '命令队列', definition: '等待服务端执行的命令集合；队列中的命令还没有修改数据。' }], state: '待执行=1000；前四条=A,B,A,B；计数仍为 0。' },
        { title: '事件循环取出首条命令', description: '执行线程取出第一条 INCR。其他 999 条仍在队列中，不能进入这条命令的读改写过程。', terms: [{ name: '事件循环', definition: '反复处理连接事件、推进命令并发送回复的调度结构。' }], state: '当前命令=A:INCR 第1次；待执行=999；计数=0。' },
        { title: '单条 INCR 完整执行', description: '服务端读取 0、加 1、写回 1 并生成回复，整个过程没有插入 B 的命令。下一条 B 的命令此时才从 1 开始。', terms: [{ name: '原子边界', definition: '一条命令从开始到结束、不会被其他普通命令插入的范围。' }], state: '第1条后计数=1；第2条后计数=2；第3条后计数=3；第4条后计数=4。' },
        { title: '继续执行剩余计数', description: '重复相同过程直到队列为空。1000 条命令之间有先后，但每一条内部都不被插入，因此中间结果恰好是 1 到 1000，没有重复或缺失。', terms: [{ name: '串行执行', definition: '操作按顺序一个接一个完成，不是同时修改同一份数据。' }], state: '执行边界数=1000；中间状态集合=1..1000；最终 product:P100:views=1000。' },
        { title: '慢命令阻塞后续请求', description: '教学把 KEYS product:* 设为需要 3 个时间片的扫描。它开始后，后面的 INCR 与 GET 必须等待；网络字节可能已经到达，但命令尚未执行。', terms: [{ name: '慢命令', definition: '耗时足以明显延迟其他命令的操作；扫描大量键是常见风险。' }, { name: '尾延迟', definition: '一小部分请求特别慢所造成的延迟，例如快命令排在慢命令后面。' }], state: 'KEYS 开始；A 的 INCR 与 B 的 GET 已排队；P100 计数暂时不增加。' },
        { title: '慢命令结束后恢复', description: 'KEYS 返回匹配键，A 的 INCR 才把 1000 增至 1001，随后 B 读取 P200 价格 159。整个过程中普通命令仍没有互相插入。', terms: [{ name: '网络 I/O', definition: '连接上的字节读取与写入；它可以与命令执行分工，但收到字节不等于命令已执行。' }], state: 'KEYS 完成；A INCR 回复=1001；B GET 回复=159；队列空。' },
      ],
      stateTable: {
        columns: ['阶段', '队列 / 当前命令', 'P100 计数', '执行边界', '结果 / 等待'],
        rows: [
          ['请求产生', 'A、B 各 500 条待入队', '0', '未开始', '跨客户端顺序尚未确定'],
          ['固定入队', '1000 条，前四条 A,B,A,B', '0', '未开始', '模拟顺序不是 Redis 公平保证'],
          ['取首条', '当前 A:INCR，余 999', '0', '即将开始', '其他命令不能插入'],
          ['前四条完成', '余 996', '4', '4 个完整命令', 'A:1、B:2、A:3、B:4'],
          ['全部完成', '空', '1000', '1..1000 无缺失', '1000 次更新无丢失'],
          ['慢命令运行', '当前 KEYS，A/B 等待', '1000', 'KEYS 未结束', '后续命令排队'],
          ['恢复执行', 'A INCR，随后 B GET', '1001', 'KEYS 已结束', 'A=1001，B 读取 159'],
        ],
      },
      summary: '主要命令执行保持串行，所以单条 INCR 的读改写不会被其他普通命令插入；但多条独立命令之间仍可插入其他客户端命令。I/O 线程分担网络工作，不改变这一执行边界，慢命令会通过队列影响后续快命令。',
    },
    costs: [
      { choice: '单线程执行命令', cost: '共享数据操作有清晰原子边界，但一条慢命令会占用唯一主要执行路径并拖慢后续请求。', misread: '单线程意味着任何命令都不会影响其他客户端。' },
      { choice: '多线程处理网络 I/O', cost: '提高部分连接与协议处理能力，但增加配置和实现复杂度，命令仍不能随意并行。', misread: '开启 I/O 线程后，两条 INCR 可以同时修改同一个键。' },
      { choice: '一条命令完成读改写', cost: '避免应用先检查、再写入时相互覆盖的风险，但单次命令的业务范围有限，复杂流程需要额外设计。', misread: '连续发送多条命令会自动拥有一个总原子边界。' },
      { choice: '使用 KEYS 等扫描命令', cost: '教学上直观，但生产环境可能遍历大量键，阻塞命令执行并放大尾延迟。', misread: 'Redis 在内存中，所以扫描再多键也一定很快。' },
    ],
    example: {
      title: '1000 次计数无交错，慢命令制造等待',
      intent: '第一段确实执行 1000 条 INCR 并检查全部中间状态；第二段展示网络读取、慢命令、后续排队与恢复。输出固定，不使用 sleep 或真实并发。',
      setup: '两段代码均可直接在 Git Bash 运行。range(1, 1001) 生成从 1 到 1000 的整数序列；assert 是 Python 的断言，条件不成立就立即报错。',
      terms: [{ name: '交错', definition: '其他命令插入一条命令尚未完成的读改写过程；本模拟要验证的正是没有这种插入。' }, { name: '客户端名字', definition: '请求来源的教学标签 A 或 B，不代表两个真实连接或两台机器。' }],
      diagram: {
        kind: 'flow',
        title: '柜台一次结清一件商品',
        caption: '多个客户端可以同时排队，但主要命令执行一次只推进一条。',
        items: [
          { title: 'A、B 提交请求', detail: '固定生成各 500 条 INCR。', tag: '入队', tone: 'blue' },
          { title: '执行首条 INCR', detail: '读取 0、加 1、写回并回复。', tag: '原子', tone: 'green' },
          { title: '下一条才能开始', detail: 'B 从 1 开始，不会改写 A 的中间状态。', tag: '串行', tone: 'green' },
          { title: '慢命令占用柜台', detail: '教学 KEYS 扫描期间后续命令等待。', tag: '阻塞', tone: 'orange' },
          { title: '网络工作可分担', detail: 'I/O 线程读写字节，不等于命令并行。', tag: '边界', tone: 'muted' },
        ],
        footnote: '真实 Redis 还有客户端输出缓冲、定时事件与后台任务；本图只解释普通命令执行顺序。',
      },
      commands: [
        {
          title: 'Python 依次执行 1000 条 INCR 并检查中间状态',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

queue = []
for _ in range(500):
    queue.append(("A", "INCR", "product:P100:views"))
    queue.append(("B", "INCR", "product:P100:views"))
views = 0
states = []
trace = []
print(f"入队完成 命令数={len(queue)} 前四个客户端={','.join(item[0] for item in queue[:4])}")
for index, (client, command, key) in enumerate(queue, 1):
    if command == "INCR" and key == "product:P100:views":
        views += 1
        states.append(views)
    if index <= 4 or index > 998:
        trace.append(f"{client}:{views}")
assert len(states) == 1000
assert states == list(range(1, 1001))
print(f"执行边界抽样={','.join(trace)}")
print(f"命令总数=1000 不同中间状态={len(set(states))} 缺失=0 重复=0")
print(f"最终 product:P100:views={views} 队列剩余={len(queue) - index}")
print("结论=单条INCR的读改写不被插入 1000条命令仍按各自边界依次执行")
PY`,
          output: `入队完成 命令数=1000 前四个客户端=A,B,A,B
执行边界抽样=A:1,B:2,A:3,B:4,A:999,B:1000
命令总数=1000 不同中间状态=1000 缺失=0 重复=0
最终 product:P100:views=1000 队列剩余=0
结论=单条INCR的读改写不被插入 1000条命令仍按各自边界依次执行
`,
          expect: '确实循环 1000 次，中间状态集合为 1..1000，最终值为 1000；没有用简单打印代替计数。',
          note: '已用 Python 3 标准库离线实跑。用已执行序号计算剩余命令数；固定交替仅为教学可重复，不是 Redis 的跨客户端公平承诺。',
        },
        {
          title: 'Python 模拟事件循环、慢命令与后续排队',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

keyspace = {"product:P100:views": 1000, "product:P100:price": "299", "product:P200:price": "159"}
network_reads = [("A", "INCR", "product:P100:views"), ("B", "GET", "product:P200:price")]
queue = [("慢查询", "KEYS", "product:*")] + network_reads
print("网络I/O A与B字节=可并行读写 本模拟=按固定完成顺序入队")
print(f"命令队列={queue[0][1]},{queue[1][1]},{queue[2][1]} P100计数={keyspace['product:P100:views']}")
client, command, key = queue.pop(0)
matched = sorted(name for name in keyspace if name.startswith("product:"))
print(f"开始执行 {command} 扫描={len(matched)} 个键 教学耗时=3个时间片 后续=等待")
print(f"完成执行 {command} 匹配键={','.join(matched)}")
client, command, key = queue.pop(0)
keyspace[key] += 1
print(f"开始并完成 {client} {command} {key} 回复={keyspace[key]}")
client, command, key = queue.pop(0)
print(f"开始并完成 {client} {command} {key} 回复={keyspace[key]}")
print(f"队列剩余={len(queue)} 慢命令期间A与B=等待 命令执行=没有互相插入")
print("结论=网络IO可多线程 普通命令主要串行执行 慢命令会延迟后续快命令")
PY`,
          output: `网络I/O A与B字节=可并行读写 本模拟=按固定完成顺序入队
命令队列=KEYS,INCR,GET P100计数=1000
开始执行 KEYS 扫描=3 个键 教学耗时=3个时间片 后续=等待
完成执行 KEYS 匹配键=product:P100:price,product:P100:views,product:P200:price
开始并完成 A INCR product:P100:views 回复=1001
开始并完成 B GET product:P200:price 回复=159
队列剩余=0 慢命令期间A与B=等待 命令执行=没有互相插入
结论=网络IO可多线程 普通命令主要串行执行 慢命令会延迟后续快命令
`,
          expect: 'KEYS 完成前 A、B 保持等待；KEYS 完成后 A 得到 1001，B 得到 159。',
          note: '已用 Python 3 标准库离线实跑。“3 个时间片”和网络并行均是教学模型，不使用 sleep、线程或真实连接；生产环境应避免无边界 KEYS。',
        },
      ],
      checkpoints: [
        '能说明单条 INCR 的原子边界怎样避免计数更新被插入',
        '能区分命令排队顺序、命令执行顺序与跨客户端公平性',
        '能解释网络 I/O 多线程为什么不改变主要命令串行执行',
        '能指出慢命令通过队列增加后续请求的等待时间',
      ],
      safety: '模拟不创建真实线程。不要在共享生产实例执行 KEYS、大范围 SORT 或长时间脚本来“体验阻塞”；排障应使用合适的采样、监控与授权范围。',
    },
    boundaries: {
      blocks: ['不能把单条命令原子性扩展到多条独立命令', '不能把所有 Redis 版本、模块和后台任务概括为绝对单线程', '不能由本模拟得出真实客户端的精确排队顺序', '不能据此设计持久化、复制或 Lua 脚本的完整执行模型'],
      notBlocks: ['不要求先学操作系统线程课程', '不要求真实安装两个客户端才能理解队列', '不阻止继续学习事务、脚本与 pipeline', '不把“主要命令串行”误解为 Redis 只能服务一个连接'],
    },
  },
  {
    id: 'redis-memory-objects',
    track: 'redis',
    title: '内存对象与紧凑编码',
    english: 'redisObject / ENCODING / REFCOUNT',
    summary: 'Redis 的逻辑类型描述“怎样操作数据”，内部编码描述“这些字节怎样摆放”。redisObject 保存类型、编码、数据指针和引用计数等元数据。小整数集合可从 intset 转为哈希表，小哈希可使用 listpack，大结构使用哈希表；版本与配置会改变阈值。编码改变不应改变逻辑值，但内存占用可能变化。',
    icon: 'box',
    group: '键与命令',
    dependencies: ['redis-data-types', 'redis-command-execution'],
    dependents: [],
    philosophy: {
      problem: '一个只有三个整数的集合，与一个有几百万成员的集合，如果都按相同方式存储，要么小对象浪费指针，要么大对象无法高效查找。应用只看到 SCARD 或 SMEMBERS 的逻辑结果，却可能突然发现内存增长、延迟变化或明明内容一样却占用不同空间。',
      rejects: 'intset、listpack 和 hashtable 不是三套新的逻辑数据类型，也不能用“看到 set 就一定是 intset”来概括所有情况。紧凑编码有适用条件；版本升级、配置阈值与数据变化都可能让 Redis 转换表示。内存申请量大也不等于应用逻辑值变大。',
      counter: '想象同一份商品规格先写在紧凑编号卡上，只有 1、2、3 三个编号；当编号变多或不再都是整数时，换成可查表的抽屉。抽屉里的规格没有变，找东西的方式和占用的柜子空间变了。redisObject 像贴在收纳盒外的说明纸，记录它是哪类数据、用哪种装法以及还有谁在引用。',
    },
    design: {
      abstractions: [
        { name: 'redisObject 与逻辑类型', role: 'redisObject 是值对象的元数据结构，记录逻辑类型 type、编码 encoding、数据指针 ptr 与引用计数 refcount。应用看到 string、hash、list、set 或 zset，编码描述字节怎样摆放。' },
        { name: 'intset 与 listpack', role: 'intset 用紧凑整数布局保存集合，要求成员是整数；listpack 连续紧凑保存多个元素，可用于部分小型列表、哈希和有序集合。适用条件随版本与配置变化。' },
        { name: 'hashtable', role: '通过哈希计算位置并处理冲突的字典表示，可用于较大或较复杂的哈希、集合和有序集合；平均查找快，但指针和桶带来额外开销。' },
        { name: '引用计数与内存碎片', role: 'refcount 记录对象还被多少处引用，用于生命周期管理；碎片是进程保留内存与 Redis 实际使用内存的差异。总 Resident Set Size（RSS，常驻内存）变大不等于逻辑数据同比变大。' },
      ],
      principles: [
        '逻辑与编码分层：先看应用需要哪种类型，再看 Redis 为当前大小和内容选择哪种内部表示。',
        '紧凑编码有条件：小且元素格式合适时可节省内存；增长、异构内容或版本配置变化会触发转换。',
        '转换保持语义：intset 转 hashtable 后仍是 set，成员集合与 SADD、SMEMBERS 等逻辑结果不变。',
        '元数据也占内存：redisObject、键对象、指针、长度信息和分配器开销都不能忽略。',
        '碎片看差额也看比例：实际使用内存 used_memory 与常驻内存 rss 的比值是 frag_ratio（内存碎片率）；持续升高要结合分配器、负载变化和版本排查。',
      ],
      history: [
        { when: 'Redis 早期', what: '整数集合 intset 与紧凑列表表示用于减少小对象开销', why: '大量小键值是内存数据库的常态，通用大结构会在小数据上浪费太多空间。' },
        { when: 'Redis 6.2', what: 'listpack 作为 ziplist 的后续紧凑实现引入并逐步替换相关用途', why: '在保留紧凑布局的同时改进设计与安全性，适应更多数据类型和版本演进。' },
        { when: '后续版本', what: '更多数据类型与配置项支持 listpack，并保留按大小转换到哈希结构的能力', why: '小数据需要省内存，大数据需要查找与操作效率，编码必须在两种目标间自动权衡。' },
      ],
    },
    capabilities: [
      { name: '区分类型与编码', sentence: '能解释一个 set 可以使用 intset 或 hashtable，而逻辑类型仍然是 set。' },
      { name: '描述对象元数据', sentence: '能指出 redisObject 的类型、编码、数据指针和引用计数分别管理什么。' },
      { name: '理解编码转换', sentence: '能说明小整数集合增长后为什么可能转换表示，以及逻辑成员为何保持不变。' },
      { name: '选择容量观察指标', sentence: '能结合 used_memory、rss 与内存碎片率判断占用变化，而不只看商品数量。' },
      { name: '识别版本相关性', sentence: '看到 listpack 或转换阈值时，知道应核对 Redis 版本和配置，不把教学阈值当普遍常量。' },
    ],
    path: {
      intent: '先为 product:P100:size-ids 建立含整数 1、2、3 的 intset，加入 4 后按教学阈值转 hashtable；再把小型 product:P100:fields 从 listpack 转为 hashtable，并模拟共享引用与内存碎片。',
      environment: 'Python 标准库字典和整数模拟 redisObject。尺寸编号固定为 1=61 键、2=87 键、3=104 键、4=96 键；它们与字符串标签 product:P100:tags 是不同键。紧凑阈值 4 只为教学，不是任何 Redis 版本的保证值。',
      steps: [
        { title: '建立逻辑集合与对象', description: 'product:P100:size-ids 是 set，保存尺寸编号 {1,2,3}。因为都是整数且很小，教学模型选择 intset；redisObject 同时记录 type=set、encoding=intset 和 refcount=1。', terms: [{ name: 'redisObject', definition: 'Redis 描述值对象的元数据容器；本模拟只保留类型、编码、载荷和引用计数。' }, { name: '编码', definition: '同一逻辑类型在内部采用的存储表示，应用通常无需直接选择。' }], state: '键=product:P100:size-ids；type=set；encoding=intset；refcount=1；成员=[1,2,3]。' },
        { title: '集合尚在紧凑范围', description: '再次 SADD 已有成员 2 不会增加集合大小，也不会无故改变编码。重复成员会被逻辑集合排除。', terms: [{ name: 'intset', definition: '以紧凑整数布局保存的集合编码；要求成员可表示为整数。' }, { name: 'SCARD', definition: '返回集合成员数量的命令；数量是逻辑结果，不显示内存字节数。' }], state: 'SADD 2 返回新增=0；成员=[1,2,3]；encoding=intset；refcount=1。' },
        { title: '新增整数触发教学转换', description: 'SADD 4 后成员数达到教学阈值 4。模拟把载荷从有序整数列表换成字典，并把 encoding 更新为 hashtable；真实 Redis 的阈值与触发条件依版本和配置而定。', terms: [{ name: 'hashtable', definition: '用哈希表定位成员的字典表示；平均查找接近 O(1)，但有额外指针和桶开销。' }], state: 'SADD 4 返回新增=1；成员=[1,2,3,4]；encoding=intset→hashtable；refcount=1。' },
        { title: '检查转换前后逻辑等价', description: '对转换后的成员排序，得到与预期完全相同的 [1,2,3,4]。SCARD 仍为 4，SISMEMBER 3 仍为真；变化的只是内部表示，不是集合定义。', terms: [{ name: '逻辑等价', definition: '在应用可见的命令结果上保持一致，即使底层编码或内存布局不同。' }], state: 'SCARD=4；SISMEMBER 3=True；逻辑成员=[1,2,3,4]；校验=通过。' },
        { title: '小哈希使用 listpack', description: 'product:P100:fields 只有 name、price、stock 三个短字段，模拟选择 listpack。加入第 4 个较长字段后达到教学阈值，转换为 hashtable；name 仍是机械键盘、price 仍是 299、stock 仍是 12。', terms: [{ name: 'listpack', definition: '连续紧凑保存多个元素的编码，适合部分小型列表、哈希和有序集合；适用规则随版本变化。' }], state: 'fields：字段数 3→4；encoding=listpack→hashtable；name=机械键盘；price=299；stock=12。' },
        { title: '共享引用不能提前释放', description: '两个变量名指向同一个 redisObject 时，教学 refcount 为 2。删除一个别名后降为 1，只有最后一个引用消失才释放载荷；避免仍被使用的商品详情突然失效。', terms: [{ name: '引用计数', definition: '对象被引用次数的计数，用于判断何时可以回收；本模拟手工维护，不读取 Python 真实引用计数。' }], state: '同一 fields 对象被两个别名引用：refcount=2→1；释放载荷=否；价格仍为 299。' },
        { title: '编码之外还有内存碎片', description: '即使字段内容不变，分配器也可能保留更大的空闲块，使 rss 高于 used_memory。教学用载荷 84 字节、分配器已用 148 字节、进程保留 276 字节展示保留差 128；真实指标还包含对象与其他开销。', terms: [{ name: 'used_memory', definition: 'Redis 向内存分配器申请并使用的内存统计，不等同于进程全部常驻内存。' }, { name: 'RSS', definition: 'Resident Set Size，进程当前驻留在物理内存中的总量；本段缩写指常驻内存。' }, { name: '内存碎片率', definition: 'Redis 的 frag_ratio，即 used_memory 除以 rss；比值偏离 1 的方向需要结合指标解释。' }], state: '教学载荷=84 字节；分配器已用=148；进程保留=276；保留差=128； frag_ratio≈0.54。' },
      ],
      stateTable: {
        columns: ['阶段', '键 / 对象', '逻辑内容', '编码 / 引用', '结果 / 边界'],
        rows: [
          ['创建 size-ids', 'product:P100:size-ids', '[1,2,3]', 'set / intset；refcount=1', '小整数集合'],
          ['重复 SADD 2', 'product:P100:size-ids', '[1,2,3]', 'set / intset', '新增=0，无需转换'],
          ['SADD 4', 'product:P100:size-ids', '[1,2,3,4]', 'set / hashtable；refcount=1', '教学阈值触发转换'],
          ['逻辑校验', 'product:P100:size-ids', 'SCARD=4，包含 3', 'set / hashtable', '转换前后等价'],
          ['fields 增长', 'product:P100:fields', 'name=机械键盘，price=299，stock=12，note', 'hash / listpack→hashtable', '字段数 3→4'],
          ['删除一个别名', '同一 fields 对象', '价格仍为 299', 'refcount 2→1', '仍有引用，不释放'],
          ['教学容量观察', '分配器与进程', '逻辑载荷不变', 'used=148，保留=276', '保留差=128；frag_ratio≈0.54'],
        ],
      },
      summary: 'redisObject 把逻辑类型、内部编码、数据指针和引用计数分开管理。小结构可用 intset 或 listpack，增长后可能转 hashtable；转换必须保持逻辑结果。容量分析还要计入元数据与内存碎片，并核对具体版本和配置。',
    },
    costs: [
      { choice: '使用 intset 紧凑编码', cost: '小整数集合节省空间且有序存放，但成员必须适合整数表示，增长或异构时需要转换。', misread: '所有 set 永远使用 intset，字符串标签也会被塞进整数集合。' },
      { choice: '使用 listpack', cost: '小型哈希、列表或有序集合减少指针开销，但达到大小阈值后要转换，临界点附近会有额外工作。', misread: 'listpack 是一种新的逻辑类型，所有版本对所有键都默认使用。' },
      { choice: '转换为 hashtable', cost: '适合更大或更复杂的结构并保持平均查找效率，但桶、指针和节点会增加内存开销。', misread: '成员数量没变，编码转换就一定不会影响内存。' },
      { choice: '保留分配器内存', cost: '复用已申请块可以减少反复申请，但 RSS 可能高于 used_memory，需要区分碎片与真实数据增长。', misread: 'RSS 增加多少，就代表商品逻辑值增加了多少。' },
    ],
    example: {
      title: '整数集合转换、哈希紧凑表示与碎片',
      intent: '第一段真实执行集合增长和 intset→hashtable 转换并断言逻辑值不变；第二段模拟 listpack→hashtable、引用计数和确定性的教学内存差额。',
      setup: '两段代码只使用 Python 标准库。所有阈值和字节数均为教学假设，不是 Redis 默认配置或实测值；Python 变量只表示 redisObject 的简化模型。',
      terms: [{ name: '载荷', definition: '对象实际保存的业务内容；本模拟用整数成员或字段字典表示，不包含真实 Redis 的全部字节。' }, { name: '释放', definition: '在对象不再被引用后回收其内存；仍有别名引用时不能提前释放。' }],
      diagram: {
        kind: 'flow',
        title: '内容不变，装法改变',
        caption: '逻辑命令观察成员和字段；编码与引用计数管理这些内容怎样存活。',
        items: [
          { title: 'redisObject 元数据', detail: 'type、encoding、ptr、refcount。', tag: '外壳', tone: 'blue' },
          { title: '小整数 intset', detail: 'product:P100:size-ids=[1,2,3]', tag: '紧凑', tone: 'green' },
          { title: '增长触发转换', detail: '加入 4 后教学模型改用 hashtable。', tag: '变化', tone: 'orange' },
          { title: '逻辑值保持不变', detail: '仍是 [1,2,3,4]，SCARD=4。', tag: '等价', tone: 'green' },
          { title: '碎片是另一层成本', detail: '进程保留可大于分配器已用。', tag: '容量', tone: 'muted' },
        ],
        footnote: '实际转换阈值取决于 Redis 版本、数据类型与配置；图示不提供通用配置建议。',
      },
      commands: [
        {
          title: 'Python 模拟小整数集合扩为哈希表',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

def make_object(type_name, encoding, payload, refcount=1):
    return {"type": type_name, "encoding": encoding, "payload": payload, "refcount": refcount}

key = "product:P100:size-ids"
obj = make_object("set", "intset", [1, 2, 3])
print(f"初始 键={key} type={obj['type']} encoding={obj['encoding']} refcount={obj['refcount']} 成员={obj['payload']}")
if 2 in obj["payload"]:
    print("SADD 2 回复=0 成员未增加 编码不变")
if 4 not in obj["payload"]:
    obj["payload"].append(4)
    print("SADD 4 回复=1 达到教学阈值=4")
compact_limit = 4
if len(obj["payload"]) >= compact_limit:
    obj["payload"] = {value: True for value in obj["payload"]}
    obj["encoding"] = "hashtable"
logical_values = sorted(obj["payload"])
assert logical_values == [1, 2, 3, 4]
print(f"转换后 键={key} type={obj['type']} encoding={obj['encoding']} refcount={obj['refcount']}")
print(f"SCARD={len(logical_values)} SISMEMBER3={3 in obj['payload']} 逻辑成员={logical_values} 校验=通过")
print("结论=紧凑编码可按版本配置和大小转换 编码变化不改变集合逻辑值")
PY`,
          output: `初始 键=product:P100:size-ids type=set encoding=intset refcount=1 成员=[1, 2, 3]
SADD 2 回复=0 成员未增加 编码不变
SADD 4 回复=1 达到教学阈值=4
转换后 键=product:P100:size-ids type=set encoding=hashtable refcount=1
SCARD=4 SISMEMBER3=True 逻辑成员=[1, 2, 3, 4] 校验=通过
结论=紧凑编码可按版本配置和大小转换 编码变化不改变集合逻辑值
`,
          expect: '重复加入 2 返回 0；加入 4 后编码变为 hashtable；成员逻辑校验仍通过。',
          note: '已用 Python 3 标准库离线实跑。compact_limit=4 是教学阈值，不声称等于某个 Redis 版本默认值；模拟对象不是真实 redisObject 的内存镜像。',
        },
        {
          title: 'Python 模拟 listpack、引用计数与内存碎片',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

fields = {"name": "机械键盘", "price": "299", "stock": "12"}
obj = {"type": "hash", "encoding": "listpack", "payload": fields, "refcount": 1}
alias = obj
obj["refcount"] = 2
print(f"初始 product:P100:fields encoding={obj['encoding']} refcount={obj['refcount']} 字段数={len(fields)}")
fields["note"] = "87键布局 支持有线连接"
if len(fields) >= 4:
    fields = dict(fields)
    obj["payload"] = fields
    obj["encoding"] = "hashtable"
print(f"增长后 product:P100:fields encoding={obj['encoding']} 字段数={len(fields)} name={fields['name']} price={fields['price']} stock={fields['stock']}")
assert fields["price"] == "299" and len(fields) == 4
del alias
obj["refcount"] = 1
print(f"删除别名 refcount={obj['refcount']} 释放载荷=否 价格={fields['price']}")
payload_bytes = 84
allocator_used = payload_bytes + 64
process_reserved = allocator_used + 128
print(f"教学内存 逻辑载荷={payload_bytes}字节 分配器已用={allocator_used}字节 进程保留={process_reserved}字节 保留差={process_reserved - allocator_used}字节 frag_ratio={allocator_used / process_reserved:.2f}")
print("结论=listpack适合部分小结构 hashtable处理增长 引用计数管理共享对象 RSS不等于逻辑值大小")
PY`,
          output: `初始 product:P100:fields encoding=listpack refcount=2 字段数=3
增长后 product:P100:fields encoding=hashtable 字段数=4 name=机械键盘 price=299 stock=12
删除别名 refcount=1 释放载荷=否 价格=299
教学内存 逻辑载荷=84字节 分配器已用=148字节 进程保留=276字节 保留差=128字节 frag_ratio=0.54
结论=listpack适合部分小结构 hashtable处理增长 引用计数管理共享对象 RSS不等于逻辑值大小
`,
          expect: '字段从 3 增至 4 后编码变为 hashtable，价格仍为 299；删除一个别名后 refcount 从 2 降为 1，并显示教学碎片差额。',
          note: '已用 Python 3 标准库离线实跑。84、64、128 是教学字节假设；frag_ratio 展示 used/rss 的方向，真实统计还受分配器、版本和其他内存项影响。',
        },
      ],
      checkpoints: [
        '能区分逻辑 set 与 intset、hashtable 两种内部编码',
        '能解释 redisObject 中类型、编码、指针和引用计数的分工',
        '能复述集合转换后 SCARD 与成员结果为什么不变',
        '能说明 used_memory、RSS 和碎片率为什么需要一起观察',
      ],
      safety: '模拟不读取真实内存。不要在生产环境通过 CONFIG SET 修改编码阈值或强制释放内存来复现；先记录版本、配置和 INFO MEMORY 指标，再评估容量变化。',
    },
    boundaries: {
      blocks: ['不能把教学阈值当作所有 Redis 版本的固定默认值', '不能由编码名称精确推算真实对象字节数', '不能由 RSS 增长直接判定逻辑数据增长', '不能替代内存分配器（如 jemalloc）行为、碎片诊断与容量测试'],
      notBlocks: ['不要求先学 C 语言或 redisObject 源码', '不要求真实安装 Redis 才能验证逻辑转换', '不阻止继续学习过期、淘汰与容量规划', '不把版本相关编码细节当成应用命令的全部语义'],
    },
  },
]
