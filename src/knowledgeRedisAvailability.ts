import type { KnowledgeModule } from './knowledgeTypes'

/**
 * Redis 可用性与分片课程：用离线状态模拟解释过期、恢复、复制、故障转移和哈希槽路由。
 * 每个模块严格遵循“哲学—设计—能力—机制—成本—示例—边界”七章契约。
 * dependents 统一留空，由全站聚合器依据 dependencies 重算。
 */
export const redisAvailabilityModules: KnowledgeModule[] = [
  {
    id: 'redis-expiration-eviction',
    track: 'redis',
    title: '过期与淘汰：键为什么会消失',
    english: 'EXPIRATION / EVICTION / TTL / MEMORY POLICY',
    summary: '过期时间回答“这个键允许活到什么时候”，内存淘汰回答“容量不足时牺牲谁”；两条删除路径不同，监控计数也不同。',
    icon: 'pause',
    group: '生命周期与持久化',
    dependencies: ['redis-memory-objects'],
    dependents: [],
    philosophy: {
      problem: '缓存键需要按期失效，内存也不能无限增长。Redis 同时面对时间到期和容量不足两种压力，若把二者混为一谈，就会误判数据丢失原因。',
      rejects: '键消失不等于被淘汰。到期是键自身的寿命约束，淘汰是实例在内存压力下执行的容量策略；没有访问过期键也不代表它会永远留下。',
      counter: '先查键有没有绝对过期时间，再查实例是否触及内存上限和淘汰策略。用 expired_keys 与 evicted_keys 两个分别累计的计数，区分到期删除与容量淘汰。',
    },
    design: {
      abstractions: [
        { name: 'TTL 与绝对过期时间', role: 'TTL（Time To Live，剩余生存时间）是相对秒数或毫秒数；Redis 内部保存由当前时间加 TTL 得到的绝对到期时间戳。' },
        { name: '主动过期与惰性过期', role: '主动过期由后台定期抽查并删除到期键；惰性过期在访问某键时检查其到期时间，已到期就当作不存在。' },
        { name: 'maxmemory 与淘汰策略', role: 'maxmemory 是内存容量上限；达到上限后，noeviction 拒绝写入，LRU（最近最少使用）、LFU（最少使用频率）或 TTL 策略选择牺牲键。' },
        { name: 'expired_keys 与 evicted_keys', role: '前者累计过期删除数，后者累计内存淘汰数；它们是定位“为什么少了一个键”的两种独立证据。' },
      ],
      principles: [
        '先区分时间与容量：未到期的键也可能被淘汰，已到期的键即使没有触发惰性删除也不应继续对外可见。',
        'TTL 不是定时器保证：后台过期是抽样执行，删除可能稍晚；访问到已过期键时会立即按不存在处理。',
        '策略必须有容量前提：noeviction 在超限时让写命令报错；LRU、LFU、TTL 等淘汰策略牺牲键为新写入腾空间。',
        '候选范围决定保护对象：allkeys 策略允许从全部键中选择，volatile 策略只从带 TTL 的键中选择；没有合格候选时写入仍可能失败。',
        '业务应把过期当正常行为：缓存需要处理未命中并回源，不能假设设了 TTL 的数据在到期前一定还在。',
      ],
      history: [
        { when: '2009 年起', what: '早期 Redis 版本提供带过期时间的键', why: '让缓存和临时会话可以自动失效，减少手工清理。' },
        { when: '2010 年前后', what: '主动过期与惰性过期配合工作', why: '兼顾后台回收与访问时的即时正确性，而不是依赖精确唤醒每个键。' },
        { when: '随后持续演进', what: 'maxmemory 与 LRU、LFU、volatile-ttl 等策略逐步完善', why: '在有限内存下提供拒绝写入或选择性淘汰的能力，并保留独立统计证据。' },
      ],
    },
    capabilities: [
      { name: '设置寿命', sentence: '用相对 TTL 或绝对到期时间控制键允许存在的范围。' },
      { name: '理解双路径删除', sentence: '解释后台主动抽查和访问时惰性检查如何共同隐藏过期键。' },
      { name: '选择容量策略', sentence: '在 noeviction、LRU、LFU 与 TTL 等策略之间按数据价值做取舍。' },
      { name: '识别删除证据', sentence: '用 expired_keys 和 evicted_keys 的增量判断键为何消失。' },
      { name: '设计缓存兜底', sentence: '让业务在键未命中时重新加载数据，并避免把过期当成持久化故障。' },
    ],
    path: {
      intent: '观察一个键因到期消失，另一个未到期键因 LRU 容量淘汰消失，并把两种计数分开记录。',
      environment: '使用单进程内存模型，时间以整数秒表示，maxmemory 以键个数近似表示；不连接真实 Redis。',
      steps: [
        { title: '写入键并设置 TTL', description: '写入缓存键时设置 10 秒 TTL。Redis 会记录当前时间与剩余时间，并换算成绝对到期时间，例如当前 30 秒时到期时间为 40 秒。', terms: [{ name: 'TTL', definition: '键的剩余生存时间；相对 TTL 从设置时刻开始倒数，不是数据内容的保质期证明。' }], state: 'temp 键存在，绝对到期时间为 40。' },
        { title: '时间推进但暂不访问', description: '当前时间从 30 秒走到 40 秒，期间不读取 temp。后台主动过期会定期抽样检查；未被抽中的过期键可能暂时仍占内存。', terms: [{ name: '主动过期', definition: 'Redis 后台周期性抽查一批带到期时间的键，并删除其中已经到期的键。' }], state: 'temp 已到到期时间，逻辑上不应再对外可见。' },
        { title: '主动过期实际删除', description: '抽样命中 temp 后，实例删除该键并增加 expired_keys。删除由寿命触发，与内存是否紧张无关，也不增加 evicted_keys。', terms: [{ name: 'expired_keys', definition: 'Redis 统计的过期删除键数，用于观察寿命到期造成的清理规模。' }], state: 'temp 被删除，expired_keys 增加 1。' },
        { title: '写入触发容量检查', description: '假设实例有两个键的容量上限。加入一个新键后超出上限，配置为 LRU 的实例会检查哪些键最久未被访问，准备牺牲候选。', terms: [{ name: 'maxmemory', definition: 'Redis 可使用的内存上限；超过限制时需要由淘汰策略或写入错误处理。' }], state: '容量从 2 增至 3，需要回收 1 个键。' },
        { title: 'LRU 淘汰未到期键', description: 'cold 最近一次使用时间最早，因此被删除并增加 evicted_keys。它没有到期，删除原因是容量策略，不是 TTL 正常结束。', terms: [{ name: 'LRU', definition: 'Least Recently Used，最近最少使用；优先淘汰最久没有访问的键。' }], state: 'cold 被淘汰，evicted_keys 增加 1，新键保留。' },
        { title: '按策略解释不同结果', description: '若使用 noeviction，超限写入会失败而不是自动牺牲 cold；LFU 会看访问频率，TTL 策略看剩余寿命。不同策略改变数据损失分布。', terms: [{ name: 'noeviction', definition: '达到 maxmemory 后不删除现有键，返回内存不足错误并拒绝需要更多内存的写入。' }], state: 'LRU 模型保留 hot 与 new；noeviction 模型保留原键但拒绝新写。' },
      ],
      stateTable: {
        columns: ['事件', '到期时间', '容量状态', '删除路径', '键集合', '计数变化'],
        rows: [
          ['建立 hot、cold', '无', '2/2', '无', 'hot、cold', '无'],
          ['temp 到期并主动删除', '已过 40', '2/2', '主动过期', 'hot、cold', 'expired_keys +1'],
          ['LRU 写入 new', '无', '3/2', '准备容量淘汰', 'hot、cold + new', '尚未删除'],
          ['LRU 选择 cold', '无', '恢复 2/2', 'LRU 淘汰 cold', 'hot、new', 'evicted_keys +1'],
          ['noeviction 写入 new', '无', '3/2', '拒绝写入', '仍为 hot、cold', '无删除计数'],
          ['LFU 或 TTL 策略超限', '按候选而定', '3/2', '按频率或寿命选键', '取决于候选', 'evicted_keys +1'],
        ],
      },
      summary: 'TTL 决定键的时间边界，maxmemory 与策略决定容量边界；主动、惰性和淘汰都可能让键消失，但原因和计数不能混用。',
    },
    costs: [
      { choice: '设置 TTL', cost: '自动回收临时数据，但访问未命中会增多；TTL 过短可能导致回源风暴，过长则占用内存。', misread: '“设了 TTL，后台一定在指定那一秒精确删除。”' },
      { choice: '启用 LRU 或 LFU 淘汰', cost: '能继续服务部分写入，但会主动丢失数据，近似元数据和抽样实现也会影响候选公平性。', misread: '“开了淘汰，所有重要数据都会保留，只删最旧的。”' },
      { choice: '使用 noeviction', cost: '不因容量自动丢键，但超限后写入报错，必须及时扩容或清理，且可能拒绝关键业务。', misread: '“noeviction 会拒绝读请求，所以现有数据一定不可读。”' },
      { choice: '选择 TTL 淘汰策略', cost: '优先牺牲更早到期的键，适合临时缓存，但关键长期键与普通缓存混放时需限制候选范围。', misread: '“TTL 策略会删除所有已经过期的键，因此容量检查不再需要。”' },
    ],
    example: {
      title: '对比到期删除与 LRU 淘汰，再对比 noeviction',
      intent: '用两个标准库脚本展示时间删除和容量删除的区别，不安装 Redis，也不访问网络。',
      setup: '在 Git Bash 中运行；脚本只使用 Python 标准库和内存数据结构，输出固定为教学状态。',
      terms: [
        { name: 'OrderedDict', definition: 'Python 标准库中有顺序的字典；这里保存键及最近使用时间，用比较和删除模拟 LRU。' },
        { name: 'OOM', definition: 'Out Of Memory，内存不足；在 noeviction 下写入会因此失败，但已有键通常仍可读取。' },
      ],
      diagram: {
        kind: 'compare',
        title: '到期与淘汰是两条独立删除线',
        caption: '左边由绝对到期时间触发，右边由容量上限和策略触发。',
        items: [
          { title: '时间线', detail: 'TTL 换算为绝对到期时间，后台主动删除或访问时惰性检查。', tag: 'expired_keys', tone: 'blue' },
          { title: '容量线', detail: '达到 maxmemory 后，noeviction 拒绝写，LRU 等策略牺牲候选。', tag: 'evicted_keys', tone: 'orange' },
        ],
        footnote: '两种删除都可能表现为 GET 未命中，必须结合到期时间和计数判断。',
      },
      commands: [
        {
          title: '模拟主动到期删除与 LRU 容量淘汰',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
from collections import OrderedDict
sys.stdout.reconfigure(newline='\\n')
store = OrderedDict([
    ('hot', {'expires_at': None, 'last_used': 50}),
    ('cold', {'expires_at': None, 'last_used': 20}),
    ('temp', {'expires_at': 30, 'last_used': 25}),
])
max_keys = 2
expired_keys = 0
evicted_keys = 0

def active_expire(now):
    global expired_keys
    for key in list(store):
        deadline = store[key]['expires_at']
        if deadline is not None and deadline <= now:
            del store[key]
            expired_keys += 1
            print(f'EXPIRE key={key} reason=expired')

active_expire(40)
print('AFTER_EXPIRE keys=' + ','.join(store))
store['new'] = {'expires_at': None, 'last_used': 60}
while len(store) > max_keys:
    victim = min(store, key=lambda key: store[key]['last_used'])
    del store[victim]
    evicted_keys += 1
    print(f'EVICT key={victim} reason=LRU')
print('AFTER_EVICT keys=' + ','.join(store))
print(f'expired_keys={expired_keys} evicted_keys={evicted_keys}')
print('RULE=expired_time_not_policy')
PY`,
          output: 'EXPIRE key=temp reason=expired\nAFTER_EXPIRE keys=hot,cold\nEVICT key=cold reason=LRU\nAFTER_EVICT keys=hot,new\nexpired_keys=1 evicted_keys=1\nRULE=expired_time_not_policy\n',
          expect: 'temp 因到期删除，cold 因 LRU 淘汰；两个计数分别为 1，说明删除原因不同。',
          note: '只操作内存 OrderedDict，没有连接 Redis、联网或启动子进程。',
        },
        {
          title: '对比 noeviction 拒绝写入与 allkeys-lru 淘汰',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
from collections import OrderedDict
sys.stdout.reconfigure(newline='\\n')
max_keys = 2

def write(store, key, last_used, policy):
    store[key] = last_used
    while len(store) > max_keys and policy == 'allkeys-lru':
        victim = min(store, key=store.get)
        del store[victim]
        print(f'EVICT key={victim} policy=allkeys-lru')
    if len(store) > max_keys:
        del store[key]
        print(f'OOM key={key} policy=noeviction')
        return False
    print(f'OK key={key} keys={",".join(store)}')
    return True

store = OrderedDict([('hot', 50), ('cold', 20)])
print('CASE=noeviction')
write(store, 'new', 60, 'noeviction')
print('FINAL=hot,cold')
store = OrderedDict([('hot', 50), ('cold', 20)])
print('CASE=allkeys-lru')
write(store, 'new', 60, 'allkeys-lru')
print('FINAL=' + ','.join(store))
PY`,
          output: 'CASE=noeviction\nOOM key=new policy=noeviction\nFINAL=hot,cold\nCASE=allkeys-lru\nEVICT key=cold policy=allkeys-lru\nOK key=new keys=hot,new\nFINAL=hot,new\n',
          expect: '相同容量下，noeviction 保留原键并拒绝新写，allkeys-lru 删除最久未使用的 cold 后接受新写。',
          note: '只模拟策略分支，不执行真实 Redis 配置，不产生网络或磁盘副作用。',
        },
      ],
      checkpoints: ['能解释 TTL 如何换算成绝对过期时间', '能区分主动过期、惰性过期与容量淘汰', '知道 expired_keys 与 evicted_keys 含义不同', '能说明 noeviction、LRU、LFU 和 TTL 策略的取舍'],
      safety: '不要在共享生产实例上为了观察 OOM 故意写满内存；应先用离线模型或隔离实例验证策略，并确认业务可接受的数据损失范围。',
    },
    boundaries: {
      blocks: ['解释 TTL 到期后的键为何不可见', '区分正常过期与内存淘汰', '按容量和业务价值选择淘汰策略', '用删除计数定位缓存损失'],
      notBlocks: ['保证缓存键在到期前绝不丢失', '替代持久化备份', '防止所有缓存未命中与回源风暴', '让淘汰策略自动理解业务数据的重要性'],
    },
  },
  {
    id: 'redis-rdb-aof',
    track: 'redis',
    title: 'RDB 与 AOF：两种恢复证据',
    english: 'RDB SNAPSHOT / AOF APPEND / FSYNC / REWRITE',
    summary: 'RDB 保存某一时刻的内存快照，AOF 记录写命令序列；恢复点、丢失窗口和资源成本不同，组合使用也不能消除全部风险。',
    icon: 'database',
    group: '生命周期与持久化',
    dependencies: ['redis-memory-objects', 'redis-command-execution'],
    dependents: [],
    philosophy: {
      problem: '进程重启后，内存中的键必须从磁盘证据恢复。不同证据记录的是不同时间点：快照可能缺一段写入，命令日志也可能尚未刷入磁盘。',
      rejects: '“开启持久化”不等于“重启后零丢失”。RDB 是时间切片，AOF 是追加记录；fsync（把缓冲数据写入持久存储）频率决定最近写入暴露多久。',
      counter: '先明确恢复目标允许丢多少时间，再选择 RDB、AOF 或二者组合。检查快照时间、AOF 文件位置和刷盘策略，才能解释恢复后为何少一次写入。',
    },
    design: {
      abstractions: [
        { name: 'RDB 快照', role: '把某一时刻的内存数据编码为恢复文件；文件紧凑、恢复快，但快照时刻之后的修改不在该文件中。' },
        { name: 'fork 与写时复制', role: 'fork 创建共享内存页的子进程用于写快照；写时复制在页面被修改时复制页面，避免父子立即共享同一可写页。' },
        { name: 'AOF 追加与 fsync', role: 'AOF（Append Only File，仅追加文件）记录写命令；fsync 把操作系统缓冲中的记录推到持久存储，everysec 通常最多暴露约一秒窗口。' },
        { name: 'AOF 重写与丢失窗口', role: '重写用当前状态生成更短的新日志并原子替换；从最后一次持久化记录到故障之间的未刷盘写入就是丢失窗口。' },
      ],
      principles: [
        '快照只覆盖一个时间点：RDB 开始或完成时点必须明确，期间的写入需要额外日志或下一次快照补上。',
        'fork 不是免费备份：子进程共享页面，但持续写入会触发写时复制，短暂增加内存与 CPU、磁盘压力。',
        'AOF 追加不等于已经落盘：always、everysec、no 在耐久性与延迟之间取舍，断电风险不能只看文件大小增长。',
        '恢复按证据链进行：RDB 提供基线，AOF 提供后续命令；重写失败时必须保留旧文件，避免破坏唯一可恢复证据。',
        '恢复前先检查文件完整性：损坏快照、写到一半的 AOF 或错误偏移都可能让重放失败，应保留副本并明确截断与回退边界。',
      ],
      history: [
        { when: '2009—2010 年', what: 'Redis 早期提供快照式持久化', why: '用较简单的文件格式在重启后恢复内存状态。' },
        { when: '2010 年前后', what: 'AOF 持久化与定期重写逐步加入', why: '通过记录写命令缩小重启丢失窗口，并控制不断增长的日志。' },
        { when: '2014 年起', what: 'RDB 与 AOF 组合恢复受到重视并持续改进', why: '兼顾快照恢复速度与写日志耐久性，明确加载顺序和丢失边界。' },
      ],
    },
    capabilities: [
      { name: '生成恢复基线', sentence: '用 RDB 快照保存某一时刻的数据状态，获得紧凑的恢复起点。' },
      { name: '记录后续写入', sentence: '用 AOF 保存快照之后执行的修改命令，支持增量重放。' },
      { name: '控制耐久窗口', sentence: '按 always、everysec 或 no 的 fsync 策略权衡写入延迟与丢失风险。' },
      { name: '压缩日志体积', sentence: '用 AOF 重写把历史操作收敛为当前状态所需的较短命令序列。' },
      { name: '解释恢复缺口', sentence: '通过快照时刻、偏移和刷盘记录判断哪些写入可能在故障后缺失。' },
    ],
    path: {
      intent: '对比只有 RDB 与 RDB 加 AOF 的恢复结果，观察快照缺口和 everysec 未刷盘窗口。',
      environment: '使用内存字典模拟数据，用列表模拟 AOF，用离线文件状态表示已刷盘记录；不创建真实 RDB，也不执行 fork。',
      steps: [
        { title: '在时刻 10 做快照', description: '此刻内存只有 stock=5。RDB 将这个状态保存为恢复基线，之后的 SET stock=8 不会自动进入已经完成的快照。', terms: [{ name: 'RDB 快照', definition: '某个时间点的 Redis 内存状态文件，可用于重建该时间点的数据。' }], state: '快照基线为 stock=5。' },
        { title: '快照后追加写命令', description: '时刻 11 执行 SET stock=8，时刻 12 执行 SET audit=ok。内存状态更新，写命令也按顺序追加到 AOF 缓冲区。', terms: [{ name: 'AOF', definition: 'Append Only File，记录修改数据命令的仅追加日志，恢复时按顺序重放。' }], state: '内存 stock=8、audit=ok，AOF 有两条待持久记录。' },
        { title: '只恢复 RDB', description: '若只有时刻 10 的快照，重启后只能得到 stock=5。时刻 11 和 12 的写入位于快照缺口，audit 键也不会出现。', terms: [{ name: '快照缺口', definition: '快照时间点之后到故障之间发生、但未被其他持久证据覆盖的写入。' }], state: '仅 RDB 恢复：stock=5，无 audit。' },
        { title: 'everysec 执行刷盘', description: '后台每秒调用 fsync，把此前缓冲的 AOF 记录写入持久存储。刷盘前断电可能丢失这一段，因此 everysec 是耐久性和延迟的折中。', terms: [{ name: 'fsync', definition: '要求存储设备持久保存文件数据的系统操作；只追加到文件缓冲区并不等于完成 fsync。' }], state: 'stock=8 与 audit=ok 已刷盘，可参与恢复。' },
        { title: '用 AOF 补齐快照之后', description: '重启先加载 RDB 基线，再重放快照偏移之后的 AOF 命令。按顺序应用 SET stock=8 和 SET audit=ok 后恢复内存状态。', terms: [{ name: '重放', definition: '从日志中按原顺序再次执行写命令，使内存状态追上日志记录的时间点。' }], state: 'RDB + AOF 恢复：stock=8，audit=ok。' },
        { title: '重写生成新基线', description: '日志很长时，AOF 重写读取当前状态并生成较短新文件，再替换旧文件。重写期间的新写入仍需记录，否则会产生新缺口。', terms: [{ name: 'AOF 重写', definition: '把当前数据状态写成更紧凑的新 AOF 文件，以历史命令序列替代大量重复操作。' }], state: '新 AOF 更短，旧文件保留到替换成功。' },
      ],
      stateTable: {
        columns: ['时间', '内存状态', 'RDB 基线', 'AOF 缓冲', '已刷盘 AOF', '仅 RDB 恢复'],
        rows: [
          ['10', 'stock=5', 'stock=5', '空', '空', 'stock=5'],
          ['11', 'stock=8', 'stock=5', 'SET stock=8', '空', 'stock=5'],
          ['12', 'stock=8、audit=ok', 'stock=5', '两条命令', '空', 'stock=5'],
          ['每秒刷盘后', '不变', 'stock=5', '空', '两条命令', '仍为 stock=5'],
          ['RDB + AOF 恢复', '恢复完成', '用作基线', '无', '用于重放', '不适用此恢复方式'],
          ['重写替换后', '不变', '可继续作基线', '记录新写入', '新文件持久化', '由新日志覆盖更多状态'],
        ],
      },
      summary: 'RDB 是时间点快照，AOF 是写入序列；恢复速度、缺口和 fsync 频率共同决定能回到多近，重写则用于控制日志体积。',
    },
    costs: [
      { choice: '只使用 RDB', cost: '文件紧凑、加载快，但两次快照之间的写入可能丢失，且 fork 与写时复制会带来内存和 CPU 压力。', misread: '“快照文件存在，就代表故障前最后一毫秒的数据都在。”' },
      { choice: 'AOF everysec', cost: '通常把丢失窗口控制在一秒左右，但断电时仍可能丢未刷盘写入，并增加日志写盘与重放开销。', misread: '“append 写进文件缓冲区就已经保证断电不丢。”' },
      { choice: 'AOF always', cost: '每次写都要求持久化，耐久性更强，但 fsync 会显著增加写入延迟并受磁盘性能限制。', misread: '“always 能抵消磁盘故障或所有分布式复制延迟。”' },
      { choice: 'AOF 重写', cost: '缩小日志并加快恢复，但重写消耗 CPU、内存和磁盘，替换期间还要持续记录新写入。', misread: '“重写只是压缩文本，不会发生额外写入或资源竞争。”' },
    ],
    example: {
      title: '模拟 RDB 快照缺口与 AOF 刷盘恢复',
      intent: '第一条脚本展示快照后写入为何丢失，第二条脚本展示 fsync 边界如何改变恢复结果。',
      setup: '两个脚本均只使用 Python 标准库，状态全在内存中；不需要数据库、网络或额外进程。',
      terms: [
        { name: '缓冲区', definition: '尚未要求存储设备持久保存的临时数据区域，进程或系统故障时内容可能消失。' },
        { name: '持久存储', definition: '在进程重启后仍可读取的存储；本课只用布尔状态模拟是否已完成刷盘。' },
      ],
      diagram: {
        kind: 'flow',
        title: '快照基线与后续日志',
        caption: 'RDB 保存时刻 10，AOF 保存时刻 11、12 的写命令，是否刷盘决定能否用于恢复。',
        items: [
          { title: '① 快照', detail: 'stock=5 成为紧凑恢复基线。', tag: '时间点', tone: 'blue' },
          { title: '② 追加', detail: 'SET stock=8 与 SET audit=ok 进入 AOF。', tag: '写序列', tone: 'orange' },
          { title: '③ 恢复', detail: '加载 RDB 后重放已刷盘且位于快照之后的命令。', tag: '证据链', tone: 'green' },
        ],
        footnote: 'AOF 缓冲区里的命令只有完成约定刷盘后，才计入本模型的耐久证据。',
      },
      commands: [
        {
          title: '模拟 RDB 快照之后的写入缺口',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
memory = {'stock': 5}
rdb = dict(memory)
print('SNAPSHOT t=10 state=stock:5')
memory['stock'] = 8
print('WRITE t=11 set=stock:8')
memory['audit'] = 'ok'
print('WRITE t=12 set=audit:ok')
recovered = dict(rdb)
print('BEFORE_CRASH memory=stock:8,audit:ok')
print('RDB_ONLY stock=' + str(recovered['stock']))
print('RDB_ONLY audit=' + str(recovered.get('audit', 'missing')))
print('GAP=writes_after_snapshot')
PY`,
          output: 'SNAPSHOT t=10 state=stock:5\nWRITE t=11 set=stock:8\nWRITE t=12 set=audit:ok\nBEFORE_CRASH memory=stock:8,audit:ok\nRDB_ONLY stock=5\nRDB_ONLY audit=missing\nGAP=writes_after_snapshot\n',
          expect: '故障前内存有两项最新状态，但只恢复 RDB 时 stock 回到 5，audit 缺失，缺口就是快照后的两次写入。',
          note: '用 dict 复制模拟快照，没有创建文件、连接 Redis 或调用 fork。',
        },
        {
          title: '模拟 AOF everysec 刷盘边界与组合恢复',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
rdb = {'stock': 5}
memory = dict(rdb)
buffer = []
durable = []

def set_value(key, value):
    memory[key] = value
    buffer.append((key, value))
    print(f'APPEND set={key}:{value} durable=no')

def fsync():
    durable.extend(buffer)
    buffer.clear()
    print(f'FSYNC durable={len(durable)} pending={len(buffer)}')

set_value('stock', 8)
fsync()
set_value('audit', 'ok')
print('CRASH pending=1')
recovered = dict(rdb)
for key, value in durable:
    recovered[key] = value
print('RECOVER stock=' + str(recovered['stock']))
print('RECOVER audit=' + str(recovered.get('audit', 'missing')))
print('WINDOW=unflushed_audit_write')
PY`,
          output: 'APPEND set=stock:8 durable=no\nFSYNC durable=1 pending=0\nAPPEND set=audit:ok durable=no\nCRASH pending=1\nRECOVER stock=8\nRECOVER audit=missing\nWINDOW=unflushed_audit_write\n',
          expect: 'stock 的写入已完成 fsync 所以恢复为 8；audit 仍在缓冲区，故障后缺失，形成未刷盘丢失窗口。',
          note: '只操作内存列表模拟追加、刷盘与重放，不访问磁盘、Redis 或网络。',
        },
      ],
      checkpoints: ['能解释 RDB 是时间点快照而非实时备份', '知道 fork 后写时复制会带来资源成本', '能区分 AOF 追加、fsync 与重放', '能解释 everysec 的未刷盘丢失窗口'],
      safety: '恢复演练应使用隔离副本，先保留原始快照和日志再加载；不要在生产实例上直接重写、删除或替换唯一持久化文件。',
    },
    boundaries: {
      blocks: ['用快照建立恢复基线', '用 AOF 缩小快照之后的写入缺口', '按耐久性目标选择 fsync 策略', '用重写控制日志体积'],
      notBlocks: ['保证故障前所有写入都不丢失', '消除 fork、写时复制和重放的资源开销', '替代异地备份与灾难恢复', '修复损坏或缺失的恢复文件'],
    },
  },
  {
    id: 'redis-replication',
    track: 'redis',
    title: '主从复制：副本怎样追平',
    english: 'FULL SYNC / PARTIAL RESYNC / REPLICATION OFFSET / BACKLOG',
    summary: '主节点产生写入，副本通过全量或部分同步追平；复制偏移和待同步缓冲区决定能否续传，异步机制决定读旧值的窗口。',
    icon: 'link',
    group: '高可用与分片',
    dependencies: ['redis-rdb-aof'],
    dependents: [],
    philosophy: {
      problem: '主节点处理写入后，副本需要获得相同数据以承担读取和故障接管。网络会中断，重连后既不能盲目重传全部数据，也不能假设本地状态已经一致。',
      rejects: '副本显示“已连接”不等于数据追平。异步复制允许主节点先确认写入，副本稍后才应用，因此读副本可能得到旧值。',
      counter: '用复制偏移量比较主从进度，用 backlog（复制积压缓冲区）保存最近写命令。能补齐就从缺口续传，不能补齐就重新全量同步。',
    },
    design: {
      abstractions: [
        { name: '主节点与副本', role: '主节点接收并传播写入，副本应用相同写命令；副本角色用于读取扩展和故障接管准备。' },
        { name: '复制偏移（offset）', role: '主节点和副本分别记录已处理复制流的字节位置；从节点偏移 7、主节点偏移 10 表示还缺 3 字节。' },
        { name: 'backlog', role: '主节点保留最近复制命令的环形积压缓冲区；只有副本偏移之后的所需记录仍在其中，才能部分重同步。' },
        { name: '全量与部分重同步', role: '全量同步传快照并重建副本；部分重同步从复制偏移缺口续传缺失命令，减少重复数据传输。' },
      ],
      principles: [
        '先比偏移再选同步方式：副本落后且 backlog 覆盖缺口时部分续传，否则需要快照和全量初始化。',
        '偏移必须对应同一复制历史：主节点复制 ID 改变时，旧偏移不能证明属于新历史，应重新全量同步。',
        '异步传播带来读旧值：WAIT 可等待指定数量副本确认偏移，但不把复制变成强一致共识，也不保证副本永不故障。',
        '积压缓冲区是有限窗口：写入量过大或网络中断过久会挤掉旧记录，使原本很小的偏移差也无法部分恢复。',
        '追平是持续过程而非永久保证：offset 相等只代表某一位置一致，之后主节点新写入仍会制造新的传播延迟。',
      ],
      history: [
        { when: '2009—2010 年', what: 'Redis 早期支持主从复制', why: '让多个实例共享主节点写入，提供读取扩展与手工灾备基础。' },
        { when: '2010 年起', what: '复制积压区与断线重连机制逐步完善', why: '避免短暂断线后总是传输完整数据集，提高追平效率。' },
        { when: '2012 年起', what: 'PSYNC 部分重同步与复制偏移机制完善', why: '用复制 ID 和 offset 判断能否从缺口续传，并处理主节点切换后的历史变化。' },
      ],
    },
    capabilities: [
      { name: '扩展读能力', sentence: '把可接受旧值的读请求交给副本，减轻主节点压力。' },
      { name: '建立全量副本', sentence: '用快照和后续复制流把新副本初始化到可追踪状态。' },
      { name: '断线后续传', sentence: '在 backlog 覆盖缺口时从复制偏移继续发送缺失命令。' },
      { name: '观察复制延迟', sentence: '用主从 offset 差和复制积压判断副本落后程度。' },
      { name: '控制确认等待', sentence: '用 WAIT 等待指定副本数确认指定偏移，同时理解异步复制仍有风险。' },
    ],
    path: {
      intent: '主节点复制偏移为 10，副本为 7；比较缺口、检查 backlog，再增量追平并处理旧读与超时。',
      environment: '把每个复制命令抽象为 1 字节，backlog 保存最近 3 字节；主从偏移和命令内容均在内存中。',
      steps: [
        { title: '副本连接并核对身份', description: '副本重连后报告自己的复制 ID 与 offset=7。主节点先确认它属于当前复制历史，再判断 offset 是否有意义。', terms: [{ name: '复制 ID', definition: '标识一段复制历史的编号；主节点切换或历史重置后可能变化。' }], state: '副本身份匹配，当前 offset=7。' },
        { title: '比较主从复制偏移', description: '主节点当前 offset=10，说明主节点已传播 10 字节而副本只应用 7 字节，缺口为 3。offset 是复制流位置，不是键数量。', terms: [{ name: '复制偏移', definition: '复制流中已处理的字节位置，用于量化副本与主节点之间的进度差。' }], state: 'master_offset=10，replica_offset=7，lag=3。' },
        { title: '检查 backlog 是否覆盖缺口', description: '主节点 backlog 保存位置 8 到 10 的三条命令，刚好覆盖 offset 7 之后的全部内容，因此可以发起部分重同步。', terms: [{ name: 'backlog', definition: '主节点保留最近复制命令的有限缓冲区，用于断线后的增量补发。' }], state: '缺口 7→10 被 backlog 覆盖。' },
        { title: '补发三条增量命令', description: '主节点按顺序发送位置 8、9、10 的命令。副本逐条应用并推进自己的 offset，直到与主节点本次告知的位置一致。', terms: [{ name: '部分重同步', definition: '不清空重建副本，而从已有复制偏移之后补发 backlog 中缺失的命令。' }], state: 'replica_offset 从 7 前进到 10。' },
        { title: '追平前与追平后都可能读旧值', description: '增量到达前，副本可能仍是旧状态。即使 offset 追平，之后的新写入也可能尚未异步到达，因此副本读不保证最新。', terms: [{ name: '异步复制', definition: '主节点先执行写入并继续服务，副本在后台稍后接收和应用，不等待每个副本完成。' }], state: '追平瞬间一致；新写之后仍可能短暂读旧值。' },
        { title: '用 WAIT 等待指定确认', description: '客户端可执行 WAIT 2 500，要求两个副本在 500 毫秒内确认 offset 10，返回实际确认数量。超时或副本不足时结果小于 2，需要业务决定是否接受。', terms: [{ name: 'WAIT', definition: '等待指定数量副本确认至少某个复制偏移的阻塞命令；超时后返回已完成确认的副本数。' }], state: '两个副本确认则返回 2；超时或不足则返回较小值。' },
        { title: '缺口超出 backlog 时全量同步', description: '若 backlog 只保留位置 9、10，offset 7 之后的位置 8 已丢失，部分续传不完整；副本必须接收新快照并重新建立复制状态。', terms: [{ name: '全量同步', definition: '主节点提供数据快照，副本清空并重建本地数据，再进入后续增量复制。' }], state: '缺口不可覆盖，切换为全量同步。' },
      ],
      stateTable: {
        columns: ['阶段', '主 offset', '从 offset', 'backlog 范围', '同步动作', '读取风险'],
        rows: [
          ['连接核对身份', '10', '7', '8—10', '比较复制 ID', '副本仍是旧状态'],
          ['计算缺口', '10', '7', '8—10', 'lag=3', '旧值窗口存在'],
          ['backlog 覆盖', '10', '7', '8—10', '选择部分重同步', '尚未追平'],
          ['补发位置 8、9、10', '10', '10', '8—10', '逐条应用三条命令', '追平瞬间一致'],
          ['主节点新增写入', '12', '10', '11—12', '副本等待异步接收', '仍可能读旧值'],
          ['WAIT 2 500', '12', '10 或 12', '11—12', '成功返回确认数；超时可能不足 2', '不能假定所有副本追平'],
          ['缺口不在 backlog', '20', '7', '18—20', '切换全量同步', '重建完成前不可用于最新读'],
        ],
      },
      summary: '复制追平的核心是身份、offset 和 backlog 三者共同成立；异步复制提高主节点响应，但把读旧值和故障丢失窗口留给业务处理。',
    },
    costs: [
      { choice: '异步复制', cost: '主节点无需等待副本即可响应，写入延迟低，但故障切换可能丢失尚未传播的写入。', misread: '“主节点返回成功，所有副本一定已经有相同数据。”' },
      { choice: '扩大 backlog', cost: '能让更久断线的副本继续部分同步，但会占用更多内存，且不能覆盖无限长的网络中断。', misread: '“backlog 越大，复制就变成强一致。”' },
      { choice: '使用 WAIT', cost: '可等待指定副本确认指定 offset，但会增加客户端等待；超时、副本故障和后续失联仍可能发生。', misread: '“WAIT 返回 2 就保证永远不会丢这两个副本的数据。”' },
      { choice: '从副本读取', cost: '分担主节点读压力，但可能读到旧值；关键读需要指定主节点或设计可接受的一致性窗口。', misread: '“副本 offset 相等后，以后所有读都会自动是最新值。”' },
    ],
    example: {
      title: '模拟偏移 10 对 7 的增量追平与全量回退',
      intent: '第一条脚本补发 3 字节并追平，第二条脚本展示 backlog 缺口丢失后必须全量同步。',
      setup: '命令仅使用 Python 标准库；偏移、命令和副本状态均为内存模拟。',
      terms: [
        { name: '复制流', definition: '主节点持续发送给副本的命令字节序列，offset 标记其中已处理的位置。' },
        { name: '环形缓冲区', definition: '空间固定、写满后覆盖最旧内容的缓冲区；这里简化为只保留最近三条记录。' },
      ],
      diagram: {
        kind: 'flow',
        title: '从偏移缺口选择复制路径',
        caption: '缺口被 backlog 覆盖就增量追平，否则用快照重建。',
        items: [
          { title: '① 比较', detail: '主 offset=10，从 offset=7，lag=3。', tag: '身份与偏移', tone: 'blue' },
          { title: '② 续传', detail: '发送位置 8、9、10，从节点逐条应用。', tag: '部分重同步', tone: 'green' },
          { title: '③ 回退', detail: '缺口记录被覆盖，清空本地状态并全量同步。', tag: '无法续传', tone: 'orange' },
        ],
        footnote: 'offset 相同只说明追到同一位置，不代表后续异步写入也已完成。',
      },
      commands: [
        {
          title: '模拟主偏移 10、从偏移 7 并增量追平',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
commands = {8: 'SET stock=8', 9: 'SET audit=ok', 10: 'SET zone=b'}
master_offset = 10
replica_offset = 7
backlog = {8: commands[8], 9: commands[9], 10: commands[10]}
replica = {'stock': 5}
print(f'CONNECT replica={replica_offset} master={master_offset}')
print(f'LAG={master_offset - replica_offset} backlog={min(backlog)}-{max(backlog)}')
missing = list(range(replica_offset + 1, master_offset + 1))
if all(position in backlog for position in missing):
    print('MODE=partial')
    for position in missing:
        key, value = backlog[position].split('=', 1)
        key = key.split()[1]
        replica[key] = value
        replica_offset = position
        print(f'APPLY offset={position} command={backlog[position]} replica={replica_offset}')
else:
    print('MODE=full')
print(f'CAUGHT_UP={replica_offset == master_offset} stock={replica["stock"]} audit={replica["audit"]}')
print('READ_NOTE=async_replica_can_be_stale')
PY`,
          output: 'CONNECT replica=7 master=10\nLAG=3 backlog=8-10\nMODE=partial\nAPPLY offset=8 command=SET stock=8 replica=8\nAPPLY offset=9 command=SET audit=ok replica=9\nAPPLY offset=10 command=SET zone=b replica=10\nCAUGHT_UP=True stock=8 audit=ok\nREAD_NOTE=async_replica_can_be_stale\n',
          expect: '3 字节缺口被 backlog 覆盖，副本逐条应用位置 8 到 10 后 offset 追平到 10，并补上 stock 与 audit。',
          note: '只模拟命令应用，没有真实主从连接、网络传输或 Redis 进程。',
        },
        {
          title: '模拟 backlog 不覆盖缺口时回退全量同步',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
master_offset = 20
replica_offset = 7
backlog = {18: 'SET n=18', 19: 'SET n=19', 20: 'SET n=20'}
missing = list(range(replica_offset + 1, master_offset + 1))
covered = all(position in backlog for position in missing)
print(f'LAG={master_offset - replica_offset} backlog={min(backlog)}-{max(backlog)}')
print(f'PARTIAL_POSSIBLE={covered}')
if covered:
    print('MODE=partial')
else:
    print('MODE=full')
    snapshot = {'stock': 8, 'n': 20}
    replica = dict(snapshot)
    replica_offset = master_offset
    print('SNAPSHOT stock=8 n=20')
    print(f'REBUILD offset={replica_offset} lag={master_offset - replica_offset}')
print('RULE=missing_backlog_requires_full_sync')
PY`,
          output: 'LAG=13 backlog=18-20\nPARTIAL_POSSIBLE=False\nMODE=full\nSNAPSHOT stock=8 n=20\nREBUILD offset=20 lag=0\nRULE=missing_backlog_requires_full_sync\n',
          expect: '从偏移 7 到 20 的缺口中，位置 8 到 17 已不在 backlog，因此不能部分重同步，只能用快照重建。',
          note: '只比较内存偏移和字典，不创建快照文件、不联网、不启动子进程。',
        },
      ],
      checkpoints: ['能说出全量同步与部分重同步的区别', '能用主从 offset 差计算复制缺口', '知道 backlog 是有限窗口而非永久日志', '理解异步复制、WAIT 和读旧值的关系'],
      safety: '故障切换前应检查副本 offset、backlog 和复制延迟；不要在未确认数据一致性时把有旧值的副本直接用于关键读写。',
    },
    boundaries: {
      blocks: ['扩展可接受旧值的读请求', '断线后按 offset 增量追平', '用 backlog 判断能否部分重同步', '量化异步复制的延迟窗口'],
      notBlocks: ['把异步复制变成强一致共识', '保证 WAIT 后副本永不掉线', '替代持久化与异地备份', '在 backlog 缺口消失后凭空补回历史命令'],
    },
  },
  {
    id: 'redis-sentinel',
    track: 'redis',
    title: 'Sentinel：怎样发现故障并提升副本',
    english: 'SENTINEL / QUORUM / LEADER ELECTION / FAILOVER',
    summary: 'Sentinel 是独立监控进程，通过主观与客观下线、多数投票和领导者选举协调故障转移；它减少人工介入，但不能杜绝误判。',
    icon: 'workflow',
    group: '高可用与分片',
    dependencies: ['redis-replication'],
    dependents: [],
    philosophy: {
      problem: '主节点故障时，人工发现、选择副本和修改客户端入口可能太慢。Sentinel 用多个监控进程共同观察，并在达成安全条件后提升副本为新主。',
      rejects: '一个监控进程 ping 不通不等于主节点真的故障。网络分区会让不同观察者得出不同结论，误提升还可能造成两个同时可写的主节点。',
      counter: '把故障判断拆成单进程主观意见、多进程客观投票和故障转移授权三层。只有达到 quorum 并选出领导者，才执行提升与客户端入口更新。',
    },
    design: {
      abstractions: [
        { name: 'Sentinel 与主观下线', role: 'Sentinel 是独立运行的健康监控进程；主观下线（SDOWN）只表示某个 Sentinel 根据自身检查认为主节点不可用。' },
        { name: '客观下线与 quorum', role: '客观下线（ODOWN）需要达到法定数量；quorum 是同意主节点下线的 Sentinel 数量门槛，不一定是简单多数。' },
        { name: '领导者选举', role: '多个 Sentinel 用投票选出一个故障转移领导者，由它选择合适副本并执行提升，避免多进程同时操作。' },
        { name: '故障转移与客户端发现', role: '提升副本后更新其角色，并让客户端通过 Sentinel 查询或订阅发现新主；网络分区和误判仍可能造成旧主继续服务。' },
      ],
      principles: [
        '主观意见不能单独触发提升：先用多个 Sentinel 的可达性报告形成客观下线，再进入授权流程。',
        'quorum 与领导者选举多数是不同门槛：前者决定能否判定客观下线，后者决定由谁执行转移，两者都要满足。',
        '副本选择看复制进度：优先排除长期离线或不健康副本，并尽量选择 offset 最接近主节点、数据风险最小的候选。',
        '故障转移不是全局共识：网络分区、旧主恢复和客户端缓存旧入口都可能造成脑裂式双写，需要业务防护与 fencing（隔离旧主写入）。',
        '部署要同时考虑 quorum 与多数：常见三 Sentinel 部署中 quorum=2 与领导者选举多数一致，但修改任一门槛前都应重新推演失联场景。',
      ],
      history: [
        { when: '2012 年', what: 'Redis Sentinel 正式发布', why: '为主从复制提供自动监控、通知和故障转移，减少手工切换。' },
        { when: '2013—2014 年', what: 'Sentinel 运维与客户端集成逐步成熟', why: '让应用通过 Sentinel 获取主节点地址，并理解客观下线和选举流程。' },
        { when: '2015 年起', what: 'Sentinel 成为常见高可用方案并进入 Redis 文档体系', why: '为不具备分片需求的小规模部署提供可复制的故障自动化基础。' },
      ],
    },
    capabilities: [
      { name: '持续健康检查', sentence: '由多个 Sentinel 定期探测主节点和副本，形成可达性证据。' },
      { name: '聚合故障意见', sentence: '把单个 SDOWN 报告聚合为达到 quorum 的 ODOWN 判断。' },
      { name: '选举转移领导者', sentence: '用投票确定唯一 Sentinel 负责后续提升，减少并发冲突。' },
      { name: '提升合适副本', sentence: '根据健康状态和复制偏移选择候选，执行新主角色切换。' },
      { name: '更新客户端入口', sentence: '让客户端发现新主地址，并认识误判与网络分区造成的双写风险。' },
    ],
    path: {
      intent: '观察三个 Sentinel 中两个报告主节点不可达，达到 quorum=2 后选举领导者并把副本提升为新主。',
      environment: '三个 Sentinel、一个主节点 master-a、两个副本 replica-a 与 replica-b；所有探测和投票均为内存事件。',
      steps: [
        { title: 'Sentinel 开始独立监控', description: '三个 Sentinel 分别周期性探测 master-a，同时发现其副本。每个进程维护自己的主观状态，不直接共享一个“主节点已死”的结论。', terms: [{ name: 'Sentinel', definition: '独立于 Redis 数据节点的监控进程，负责健康检查、通知、选举和故障转移协调。' }], state: 'S1、S2、S3 正在监控 master-a。' },
        { title: '单个进程判主观下线', description: 'S1 的探测连续失败，先把 master-a 标为 SDOWN。这只是 S1 的意见，不能据此直接把 replica-a 提升为主。', terms: [{ name: 'SDOWN', definition: 'Subjective Down，主观下线；某个 Sentinel 根据自身探测认为节点不可达。' }], state: 'S1 报告 SDOWN，其余 Sentinel 尚未确认。' },
        { title: '收集其他 Sentinel 报告', description: 'S1 询问其他 Sentinel 对同一主节点的判断，S2 也报告 SDOWN。两个独立观察者同意，达到配置的 quorum=2。', terms: [{ name: 'quorum', definition: '判定节点客观下线所需的 Sentinel 同意数量门槛，需要结合部署规模设置。' }], state: 'S1、S2 同意，ODOWN 票数为 2。' },
        { title: '标记客观下线并启动选举', description: 'Sentinel 们确认 ODOWN 后进入领导者选举。每个 Sentinel 先投给自己，再根据轮次和投票规则改票，最终必须获得多数。', terms: [{ name: 'ODOWN', definition: 'Objective Down，客观下线；节点收到达到 quorum 的 Sentinel 下线报告后形成的集群判断。' }], state: 'master-a 为 ODOWN，开始选举。' },
        { title: '选出唯一故障转移领导者', description: '三个 Sentinel 的多数为 2。假设第一轮各投自己，无人达到多数；第二轮 S1 和 S3 改投 S2，S2 以 3 票胜出，由 S2 独占本次提升流程，其他 Sentinel 观察结果。', terms: [{ name: '领导者选举', definition: '多个 Sentinel 通过多轮投票选出一个执行故障转移的进程，避免同时提升多个副本。' }], state: 'leader=S2，votes=3。' },
        { title: '检查并提升副本', description: 'S2 排除离线或不健康副本，比较复制偏移。replica-a 的 offset 更接近 master-a，因此被提升为新主；replica-b 改为跟随 replica-a。', terms: [{ name: '故障转移', definition: '把健康副本提升为新主、调整其余副本跟随关系，并恢复写入入口的过程。' }], state: 'replica-a 成为 master-b，replica-b 成为其副本。' },
        { title: '客户端发现新主并检查分区', description: '客户端向 Sentinel 查询并切换到 master-b。若原 master-a 只是被网络分区隔离，恢复后可能仍自认为是主，需要 fencing 与租约等防护。', terms: [{ name: '网络分区', definition: '节点之间链路断开，使各 side 不能正常通信，可能产生不同的故障判断。' }, { name: '脑裂', definition: '系统中出现两个都认为可写的领导者；可能造成冲突写入和难以合并的数据分叉。' }], state: '客户端入口改为 master-b；旧主隔离风险仍需处理。' },
      ],
      stateTable: {
        columns: ['事件', 'S1', 'S2', 'S3', 'ODOWN 票数', '主节点', '下一步'],
        rows: [
          ['正常监控', 'UP', 'UP', 'UP', '0', 'master-a', '继续探测'],
          ['S1 探测失败', 'SDOWN', 'UP', 'UP', '1', 'master-a', '查询其他意见'],
          ['收到 S2 的 SDOWN 报告', 'SDOWN', 'SDOWN', 'UP', '2', 'master-a 为 ODOWN', '进入选举'],
          ['第一轮投票', '投 S1', '投 S2', '投 S3', '2', 'ODOWN', '无人多数则下一轮'],
          ['第二轮 S1、S3 改投 S2', '投 S2', '投 S2', '投 S2', '2', 'ODOWN', 'S2 以 3 票成为 leader'],
          ['提升 replica-a', '观察', '执行', '观察', '2', 'master-b=replica-a', 'replica-b 改跟随'],
          ['客户端查询并处理旧主分区', '返回新主', '返回新主', '返回新主', '不适用', 'master-b', '刷新入口并隔离旧主'],
        ],
      },
      summary: 'Sentinel 用 SDOWN 收集独立意见，用 quorum 形成 ODOWN，再用多数选举授权唯一领导者；自动转移降低恢复时间，但分区与误判仍需额外防护。',
    },
    costs: [
      { choice: '部署多个 Sentinel', cost: '能降低单监控进程误判风险并允许领导者选举，但增加机器、网络和配置维护成本。', misread: '“Sentinel 数量越多，故障转移就一定越快越安全。”' },
      { choice: '设置较低 quorum', cost: '可能更快达成客观下线，但少数观察者在网络异常时更容易误判并触发转移。', misread: '“quorum=1 就等于一个 Sentinel 可以直接提升副本。”' },
      { choice: '自动故障转移', cost: '缩短恢复时间，但异步复制可能丢最新写入，旧主恢复后还可能形成双写。', misread: '“Sentinel 切换完成，客户端就自动获得强一致数据。”' },
      { choice: '客户端自动发现', cost: '减少手工改入口，但客户端可能缓存旧主或连接失败，必须实现重连与重新查询。', misread: '“Sentinel 知道新主，所有现有客户端连接就会立刻自动迁移。”' },
    ],
    example: {
      title: '模拟三哨兵多数同意后提升副本',
      intent: '第一条脚本展示 SDOWN、quorum 与领导者选举，第二条脚本展示客户端发现新主及分区误判。',
      setup: '脚本只使用 Python 标准库和固定内存状态，不启动 Sentinel 或 Redis，也不发送网络请求。',
      terms: [
        { name: '投票轮次', definition: 'Sentinel 为完成选举顺序进行的投票阶段；每轮可能需要根据收到的票改投。' },
        { name: 'fencing', definition: '隔离旧领导者写入权限的机制，防止旧主恢复后与新主同时接受修改。' },
      ],
      diagram: {
        kind: 'flow',
        title: '从单点怀疑到受控提升',
        caption: 'SDOWN 是意见，quorum 形成 ODOWN，多数票授权一个 Sentinel 执行转移。',
        items: [
          { title: '① 收集证据', detail: 'S1、S2 报告 SDOWN，达到 quorum=2。', tag: 'ODOWN', tone: 'orange' },
          { title: '② 多数选举', detail: 'S2 得到 2 票，成为故障转移领导者。', tag: 'leader', tone: 'blue' },
          { title: '③ 提升与发现', detail: 'replica-a 升为 master-b，客户端查询后切换入口。', tag: '新主', tone: 'green' },
        ],
        footnote: '网络分区恢复后需隔离旧主，避免两个可写节点造成脑裂。',
      },
      commands: [
        {
          title: '模拟三 Sentinel 的 quorum 与多数选举',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
quorum = 2
sentinels = ['S1', 'S2', 'S3']
reports = {'S1': 'SDOWN', 'S2': 'UP', 'S3': 'UP'}
print('ROUND=1 S1=SDOWN S2=UP S3=UP')
print('SDOWN_COUNT=1 ODOWN=False')
reports['S2'] = 'SDOWN'
votes = sum(state == 'SDOWN' for state in reports.values())
print('ROUND=2 S1=SDOWN S2=SDOWN S3=UP')
print(f'SDOWN_COUNT={votes} ODOWN={votes >= quorum}')
ballots = {'S1': 'S1', 'S2': 'S2', 'S3': 'S3'}
print('VOTE_ROUND=1 ' + ' '.join(f'{voter}:{choice}' for voter, choice in ballots.items()))
ballots = {'S1': 'S2', 'S2': 'S2', 'S3': 'S2'}
leader_votes = sum(choice == 'S2' for choice in ballots.values())
print('VOTE_ROUND=2 ' + ' '.join(f'{voter}:{choice}' for voter, choice in ballots.items()))
majority = len(sentinels) // 2 + 1
print(f'LEADER=S2 VOTES={leader_votes} MAJORITY={majority}')
replicas = {'replica-a': 10, 'replica-b': 7}
promoted = max(replicas, key=replicas.get)
print(f'PROMOTE={promoted} offset={replicas[promoted]}')
print('CLIENT_MASTER=master-b')
PY`,
          output: 'ROUND=1 S1=SDOWN S2=UP S3=UP\nSDOWN_COUNT=1 ODOWN=False\nROUND=2 S1=SDOWN S2=SDOWN S3=UP\nSDOWN_COUNT=2 ODOWN=True\nVOTE_ROUND=1 S1:S1 S2:S2 S3:S3\nVOTE_ROUND=2 S1:S2 S2:S2 S3:S2\nLEADER=S2 VOTES=3 MAJORITY=2\nPROMOTE=replica-a offset=10\nCLIENT_MASTER=master-b\n',
          expect: '一个 SDOWN 不足以达到 quorum=2；两个同意后 ODOWN 成立，S2 以 3 票超过多数门槛 2，成为 leader 并提升 offset 更高的 replica-a。',
          note: '固定脚本演示投票结果，只操作内存字典，没有启动真实监控或访问网络。',
        },
        {
          title: '模拟客户端发现新主与网络分区双写风险',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
client_master = 'master-a'
sentinel_view = {'master-a': 'down', 'master-b': 'up'}
print(f'CLIENT cached={client_master} query=' + ','.join(f'{node}:{state}' for node, state in sentinel_view.items()))
client_master = 'master-b'
print(f'CLIENT reconnect={client_master} write=accepted')
partition_healed = False
old_master_believes_primary = True
print(f'PARTITION_HEALED={partition_healed}')
print(f'OLD_MASTER_WRITABLE={old_master_believes_primary}')
print('RISK=two_primaries_without_fencing')
old_master_believes_primary = False
print('FENCED old_master_write=rejected')
print(f'FINAL_MASTER={client_master}')
PY`,
          output: 'CLIENT cached=master-a query=master-a:down,master-b:up\nCLIENT reconnect=master-b write=accepted\nPARTITION_HEALED=False\nOLD_MASTER_WRITABLE=True\nRISK=two_primaries_without_fencing\nFENCED old_master_write=rejected\nFINAL_MASTER=master-b\n',
          expect: '客户端通过 Sentinel 查询并切换到 master-b；未分区恢复且未隔离时旧主仍可写，存在双主风险，fencing 后拒绝旧主写入。',
          note: '只用变量模拟客户端缓存与隔离结果，没有真实连接、网络分区或 Redis 写操作。',
        },
      ],
      checkpoints: ['能区分 SDOWN、ODOWN、quorum 与领导者选举', '知道三 Sentinel 的多数是 2 票', '能解释副本提升后客户端如何发现新主', '认识误判、网络分区与脑裂风险'],
      safety: '不要在共享集群中人为制造网络分区来测试 Sentinel；应在隔离环境验证 quorum、选举和旧主隔离，并提前准备回滚与客户端重连方案。',
    },
    boundaries: {
      blocks: ['自动发现主从节点故障', '用 quorum 聚合多个监控进程意见', '选举唯一领导者提升副本', '通过客户端查询发现新主地址'],
      notBlocks: ['提供强一致写入共识', '保证故障前所有异步写入不丢失', '彻底消除误判与网络分区', '自动让缓存旧地址的客户端零中断迁移'],
    },
  },
  {
    id: 'redis-cluster',
    track: 'redis',
    title: 'Cluster：16384 个哈希槽怎样分片',
    english: 'REDIS CLUSTER / CRC16 / HASH SLOT / MOVED / ASK',
    summary: 'Cluster 把键空间分成 16384 个哈希槽，再由槽路由到节点；MOVED 表示槽已迁移，ASK 只表示目标键正在迁移。',
    icon: 'network',
    group: '高可用与分片',
    dependencies: ['redis-replication'],
    dependents: [],
    philosophy: {
      problem: '单节点容量有限，复制只能扩展读和冗余，不能把写入分散到多台机器。Cluster 用统一哈希槽把不同键分布到多个主节点。',
      rejects: 'Cluster 不是按节点平均分配键数。它按 CRC16 哈希结果对 16384 取模，键的分布取决于哈希和槽所有权；多键命令还要求所有键位于同一槽。',
      counter: '把路由看成“键 → 槽 → 节点”两步映射。节点返回 MOVED 时更新槽归属，返回 ASK 时仅对当前请求临时转向目标节点。',
    },
    design: {
      abstractions: [
        { name: 'CRC16 与 16384 个哈希槽', role: '对键名计算 CRC16（循环冗余校验码）后对 16384 取模，得到 0—16383 的槽号；哈希槽是逻辑分片单位。' },
        { name: '槽到节点映射', role: '每个主节点负责若干槽；客户端根据槽表连接负责节点，而不是直接枚举所有键所在机器。' },
        { name: 'MOVED 重定向', role: '节点发现槽已不归自己管理时返回 MOVED、槽号和新地址，客户端应更新该槽的永久归属。' },
        { name: 'ASK 与跨槽限制', role: 'ASK 表示槽正在迁移，客户端先发送 ASKING 再访问目标；多键操作通常要求同槽，热点则需通过键设计和扩容缓解。' },
      ],
      principles: [
        '路由结果由键名决定：用 CRC16(key) % 16384 计算槽，再用当前槽表查节点；同一槽的键在同一节点处理。',
        '槽迁移有两种状态：槽已在目标节点时返回 MOVED，槽处于迁移中时返回 ASKING + ASK 流程，不能混用。',
        '多键同槽是可管理的前提：可用花括号标签让相关键参与哈希，但标签内容过宽又会制造热点。',
        '扩容不是自动均衡：新增节点后需要把部分槽从旧节点迁移到新节点，并处理重定向、客户端缓存与热点数据。',
        '重定向重试必须有界：客户端应更新路由并重试，同时设置重试上限，避免在槽表循环或节点不可达时无限跳转。',
      ],
      history: [
        { when: '2013—2014 年', what: 'Redis Cluster 逐步形成公开实现', why: '用多主分片突破单节点写入与容量限制。' },
        { when: '2015 年起', what: '集群路由、重定向和槽迁移机制进入 Redis 3.0', why: '让客户端按哈希槽定位节点，并支持在线迁移部分槽。' },
        { when: '2017 年起', what: 'Redis 5.0 加强多键命令与槽标签支持', why: '通过 hash tag 明确相关键同槽，但要求业务控制标签粒度。' },
      ],
    },
    capabilities: [
      { name: '计算键的槽', sentence: '用 CRC16 对键名哈希并模 16384，得到稳定的逻辑槽号。' },
      { name: '定位负责节点', sentence: '结合槽范围与槽表把键请求发送到对应主节点。' },
      { name: '处理 MOVED', sentence: '在槽迁移完成后根据永久重定向更新客户端路由并重试。' },
      { name: '处理 ASK', sentence: '在槽迁移期间临时发送 ASKING，再向目标节点执行当前键请求。' },
      { name: '规划分片与扩容', sentence: '用同槽多键约束和热点分析设计键，再把槽迁往新节点平衡容量。' },
    ],
    path: {
      intent: '计算 sku:198 的槽为 9，迁移后槽 9 归节点 2 管理，旧节点返回 MOVED，客户端重试到新节点。',
      environment: '使用两节点模型：node-1 初始负责槽 0—8191，node-2 初始负责 8192—16383；离线计算后把槽 9 迁到 node-2。',
      steps: [
        { title: '输入一个键名', description: '客户端要读取 sku:198。Cluster 不使用整个命令或值做路由，而是根据键名计算所属哈希槽。', terms: [{ name: '哈希槽', definition: 'Redis Cluster 的 16384 个逻辑分片之一；槽再映射到实际主节点。' }], state: 'key=sku:198，尚未确定节点。' },
        { title: '计算 CRC16 并取模', description: '标准 CRC16/XMODEM 对 sku:198 的字节计算结果模 16384 等于 9。槽号固定为 0—16383，与当前有几个节点无关。', terms: [{ name: 'CRC16', definition: '一种 16 位循环冗余校验算法；Redis Cluster 用其哈希键名，再模 16384 得到槽号。' }], state: 'slot=9。' },
        { title: '查槽表找到旧节点', description: '迁移前 node-1 负责 0—8191，因此槽 9 属于 node-1。客户端缓存这条映射并把 GET sku:198 发给 node-1。', terms: [{ name: '槽表', definition: '记录每个哈希槽由哪个节点负责的映射；客户端可缓存它以提高路由效率。' }], state: 'slot=9 → node-1。' },
        { title: '迁移槽中的现有键', description: '扩容或重均衡时，node-1 把槽 9 中已有键逐个迁到 node-2。迁移过程区分源节点仍有键与源节点已无键的状态。', terms: [{ name: '槽迁移', definition: '把某个槽的键和责任从源节点转移到目标节点的过程，可以在线逐步完成。' }], state: '槽 9 处于迁移中，源和目标共同参与。' },
        { title: '旧节点返回 MOVED', description: '槽 9 已全部归 node-2 后，node-1 再收到该槽请求会返回 MOVED 9 node-2:7002。MOVED 表示永久归属变化，不是临时借用目标节点。', terms: [{ name: 'MOVED', definition: 'Cluster 永久重定向，包含槽号和新负责节点地址，客户端应更新槽映射。' }], state: '客户端收到 MOVED 9，槽表更新为 node-2。' },
        { title: '重试到节点 2', description: '客户端连接 node-2:7002 重试 GET sku:198，请求落在正确节点。若键尚未迁移完，迁移期则可能走 ASKING + ASK，而不是永久 MOVED。', terms: [{ name: 'ASK', definition: '迁移期间的临时重定向；客户端先向目标发送 ASKING，再执行当前请求，但不永久改槽映射。' }], state: 'node-2 接受请求，客户端获得结果。' },
        { title: '检查多键与热点', description: '多键命令要求键在同一槽，可用 {sku} 标签让相关键一起哈希；若大量键集中一个标签，会形成热点。扩容时继续迁移其他槽，而不是移动 CRC16 结果。', terms: [{ name: 'hash tag', definition: '键名花括号内的标签；存在时只用标签内容计算哈希，使不同键落入同一槽。' }, { name: '热点', definition: '某些键或槽收到远超平均的请求，单槽仍由一个主节点处理，可能先遇到性能瓶颈。' }], state: '路由可解释，同槽约束与热点方案已确认。' },
      ],
      stateTable: {
        columns: ['阶段', '键', 'CRC16 % 16384', '槽 9 所属', '节点响应', '客户端动作'],
        rows: [
          ['输入键名并计算槽', 'sku:198', 'CRC16=9', '尚未确定', '尚未请求', '用槽号查映射'],
          ['初次请求', 'sku:198', '9', 'node-1', '接受 GET', '读取或写入'],
          ['迁移开始', 'sku:198', '9', '迁移中', '可能 ASK', 'ASKING 后临时访问 node-2'],
          ['迁移完成', 'sku:198', '9', 'node-2', 'node-1 返回 MOVED 9', '永久更新槽表'],
          ['按 MOVED 重试', 'sku:198', '9', 'node-2', '接受 GET', '获得结果'],
          ['设计同槽多键', 'cart:{sku}:1', '同标签同槽', '按该槽表', '接受或重定向', '确保键在同槽'],
          ['处理热点并扩容', 'sku:hot', '固定槽号', '单主节点', '负载集中', '改键设计并逐槽迁移'],
        ],
      },
      summary: 'Cluster 先以 CRC16 计算 0—16383 的槽，再按槽表路由到节点；槽迁移产生 MOVED 或 ASK，扩容必须处理路由变化与热点。',
    },
    costs: [
      { choice: '使用 Redis Cluster', cost: '能分散容量和写入，但客户端必须理解槽路由、重定向和同槽多键限制，运维复杂度高于单主从。', misread: '“Cluster 会自动把每个键平均发到每台机器。”' },
      { choice: '使用 hash tag', cost: '方便把相关键放进同一槽以支持多键操作，但标签太宽会把大量键集中成单点热点。', misread: '“所有键都加同一个标签，就能自动负载均衡。”' },
      { choice: '在线迁移槽', cost: '支持扩容和重均衡，但迁移期间出现 ASK/MOVED，客户端缓存错误会反复重定向并增加延迟。', misread: '“槽一迁移，所有客户端会同时知道永久新地址。”' },
      { choice: '增加主节点', cost: '扩大可分片容量，但需要迁移槽、维护更多副本和监控，且不会自动解决单个热键。', misread: '“加一台节点，原来最热的键就会被拆开。”' },
    ],
    example: {
      title: '模拟 sku:198 路由到槽 9、节点 2 与 MOVED',
      intent: '第一条脚本计算真实 CRC16 槽号并模拟永久重定向，第二条脚本对比 ASK 临时重定向与跨槽多键限制。',
      setup: '脚本只使用 Python 标准库 binascii 的内存计算，不安装 Redis、不连接节点、不启动子进程。',
      terms: [
        { name: 'binascii.crc_hqx', definition: 'Python 标准库提供的 CRC16/XMODEM 计算函数；这里以初值 0 计算，再对 16384 取模。' },
        { name: 'ASKING', definition: '客户端在 ASK 后发送的标记，允许目标节点在本次请求中接纳正在迁移的槽键。' },
      ],
      diagram: {
        kind: 'flow',
        title: '键到槽，槽到节点',
        caption: 'sku:198 的 CRC16 槽为 9；槽迁移到 node-2 后，旧节点用 MOVED 指引永久改道。',
        items: [
          { title: '① 计算槽', detail: 'CRC16(sku:198) % 16384 = 9。', tag: 'slot 9', tone: 'blue' },
          { title: '② 迁移槽', detail: 'node-1 把槽 9 的责任迁到 node-2。', tag: '在线迁移', tone: 'orange' },
          { title: '③ MOVED 重试', detail: 'node-1 返回 MOVED 9 node-2:7002，客户端更新路由。', tag: '永久重定向', tone: 'green' },
        ],
        footnote: '迁移尚未完成且键仍在源节点时使用 ASK；槽归属已经改变时使用 MOVED。',
      },
      commands: [
        {
          title: '模拟 CRC16 槽 9、节点 2 与 MOVED',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import binascii
import sys
sys.stdout.reconfigure(newline='\\n')
key = 'sku:198'
slot = binascii.crc_hqx(key.encode('utf-8'), 0) % 16384
print(f'KEY={key} SLOT={slot}')
old_slots = {'node-1': range(0, 8192), 'node-2': range(8192, 16384)}
owner = next(node for node, slots in old_slots.items() if slot in slots)
print(f'BEFORE_MIGRATION slot={slot} owner={owner}')
new_slots = {9: 'node-2'}
owner = new_slots.get(slot, owner)
print(f'AFTER_MIGRATION slot={slot} owner={owner}')
if owner != 'node-1':
    print(f'MOVED {slot} node-2:7002')
    print('CLIENT update_slot=9 retry_node=node-2')
print('RESULT node=node-2 key=sku:198 value=available')
PY`,
          output: 'KEY=sku:198 SLOT=9\nBEFORE_MIGRATION slot=9 owner=node-1\nAFTER_MIGRATION slot=9 owner=node-2\nMOVED 9 node-2:7002\nCLIENT update_slot=9 retry_node=node-2\nRESULT node=node-2 key=sku:198 value=available\n',
          expect: '标准库真实计算出槽 9；迁移后 node-2 负责该槽，客户端根据 MOVED 更新映射并向节点 2 重试。',
          note: '只计算 CRC16 并模拟槽表，没有真实 MOVED 报文、Redis 连接、网络访问或子进程。',
        },
        {
          title: '模拟 ASK 临时重定向与跨槽多键限制',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import binascii
import sys
sys.stdout.reconfigure(newline='\\n')

def slot(key):
    start = key.find('{')
    end = key.find('}', start + 1)
    hash_key = key[start + 1:end] if start >= 0 and end > start + 1 else key
    return binascii.crc_hqx(hash_key.encode('utf-8'), 0) % 16384

keys = ['cart:{sku}:1', 'item:{sku}:9']
slots = [slot(key) for key in keys]
print('KEY1=' + keys[0] + ' SLOT=' + str(slots[0]))
print('KEY2=' + keys[1] + ' SLOT=' + str(slots[1]))
print('SAME_SLOT=' + str(slots[0] == slots[1]))
print('MIGRATING_SLOT=' + str(slots[0]))
print('ASK ' + str(slots[0]) + ' node-2:7002')
print('CLIENT send=ASKING target=node-2 retry=MGET')
print('PERMANENT_ROUTE_CHANGED=False')
cross_keys = ['sku:198', 'sku:9']
cross_slots = [slot(key) for key in cross_keys]
print('CROSS_SLOTS=' + ','.join(str(value) for value in cross_slots))
print('MULTIKEY=' + ('OK' if len(set(cross_slots)) == 1 else 'CROSSSLOT'))
print('FIX=use_one_hash_tag_for_related_keys')
PY`,
          output: 'KEY1=cart:{sku}:1 SLOT=14522\nKEY2=item:{sku}:9 SLOT=14522\nSAME_SLOT=True\nMIGRATING_SLOT=14522\nASK 14522 node-2:7002\nCLIENT send=ASKING target=node-2 retry=MGET\nPERMANENT_ROUTE_CHANGED=False\nCROSS_SLOTS=9,2629\nMULTIKEY=CROSSSLOT\nFIX=use_one_hash_tag_for_related_keys\n',
          expect: '两个带相同 {sku} 标签的键同在槽 14522，可支持多键操作；ASK 只临时改道。sku:198 与 sku:9 分属槽 9 和 2629，直接多键会触发跨槽限制。',
          note: '只用 binascii 和列表计算，没有发送 ASKING、MGET 或连接任何集群节点。',
        },
      ],
      checkpoints: ['能解释 CRC16 后模 16384 的槽计算', '知道槽到节点是独立映射', '能区分 MOVED 永久重定向与 ASK 临时重定向', '理解跨槽多键限制、hash tag、热点与扩容关系'],
      safety: '生产迁移槽前应备份并确认客户端支持重定向；逐槽监控迁移状态，避免同时移动过多槽导致请求延迟和路由缓存抖动。',
    },
    boundaries: {
      blocks: ['把键空间分散到多个主节点', '用哈希槽定位键的负责节点', '通过 MOVED 与 ASK 处理槽迁移', '用 hash tag 支持同槽多键操作'],
      notBlocks: ['自动拆分单个热键', '保证多键事务跨槽执行', '消除客户端路由缓存造成的重试', '让新增节点无需迁移槽就自动均衡'],
    },
  },
]
