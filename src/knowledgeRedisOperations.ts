/**
 * Redis 观测与容量课程：先用证据解释现状，再评估安全边界、增长与故障余量。
 * 每个模块严格遵循“哲学—设计—能力—机制—成本—示例—边界”七章契约。
 */
import type { KnowledgeModule } from './knowledgeTypes'

/**
 * 导出 Redis 运维模块，顺序固定为观测与安全、容量与性能。
 * dependents 统一留空，由全站聚合器依据 dependencies 重算。
 * 不变量：示例只处理固定商品 SKU（商品库存单位）数据，不连接 Redis、不联网、不启动子进程、不引入第三方库。
 */
export const redisOperationsModules: KnowledgeModule[] = [
  {
    id: 'redis-observability-security',
    track: 'redis',
    title: 'Redis 观测与安全：先取得证据再改配置',
    english: 'REDIS OBSERVABILITY / SECURITY / EVIDENCE FIRST',
    summary: '观测先回答“发生了什么”，安全先回答“谁被允许做什么”。INFO、慢查询日志和延迟记录提供证据；认证、访问控制与加密传输限制访问。命中率是命中查询占全部查询的比例，低命中率应先查数据与过期策略，而不是立即改缓存。',
    icon: 'shield',
    group: '观测与容量',
    dependencies: ['redis-memory-objects', 'redis-expiration-eviction', 'redis-replication', 'redis-cluster', 'redis-locks'],
    dependents: [],
    philosophy: {
      problem: '缓存变慢、内存上涨、副本延迟或越权命令失败，表面症状相似，但原因可能完全不同。没有证据就重启、清键或改配置，既可能丢掉线索，也可能扩大故障。',
      rejects: 'CPU 高不代表一定是慢脚本；命中率高也不代表所有业务都正常；设置了密码不等于已完成授权；绑定本机地址也不等于传输过程天然加密。',
      counter: '把运维动作串成证据链：先记录时间与影响范围，再读取 INFO（Redis 提供运行时状态与计数器的信息命令），对照 SLOWLOG（超过执行时间阈值的命令记录）、LATENCY（延迟采样）与 ACL（访问控制列表，规定用户能执行哪些命令），最后做一个可回滚的小变更。',
    },
    design: {
      abstractions: [
        { name: 'INFO 分区', role: '读取 Redis 运行时信息的命令；stats 看命令与命中计数，memory 看内存，replication 看主从连接和复制偏移。' },
        { name: '命中率', role: 'keyspace_hits 除以 keyspace_hits 加 keyspace_misses；只统计键查找，不能用总命令数作分母。' },
        { name: '慢查询日志', role: '记录执行时间超过配置阈值的命令，包含耗时和客户端；用于定位慢命令，但阈值以下的慢请求不会出现。' },
        { name: '延迟样本', role: '按事件类型保存最近若干次延迟；与慢日志联合可区分单次长脚本和持续排队。' },
        { name: '复制延迟', role: '副本落后主节点的程度，可看链路状态、复制偏移差或近似时间差；它影响读到旧数据的风险。' },
        { name: 'ACL 用户与规则', role: '把身份认证与命令授权分开：用户先证明身份，再按允许或禁止的键模式、命令类别和通道执行操作。' },
        { name: '传输安全边界', role: 'TLS（传输层安全协议）保护客户端到 Redis 的网络连接；绑定地址限制监听范围，二者都不能替代用户授权。' },
      ],
      principles: [
        '先保留现场：记录实例角色、版本、时间、错误原文、INFO 分区和配置快照，再决定是否重启或变更。',
        '计数必须带口径：命中率只用键命中与未命中计数，复制偏移与延迟要说明采集方向和时间窗口。',
        '慢日志与延迟互相印证：长脚本可能阻塞主线程并抬高其他命令延迟，但延迟尖峰也可能来自系统或网络。',
        '认证、授权与加密分层：认证确认“你是谁”，ACL 决定“你能做什么”，TLS 保护“路上是否被窃听或篡改”。',
        '默认缩小暴露面：只绑定必要地址、关闭受保护模式外的匿名入口，并按最小权限禁用 FLUSHALL、CONFIG、SHUTDOWN 等危险管理命令。',
        '每次只改一项：保留原值、预期指标、回滚条件和验证方法，避免同时改超时、淘汰策略与 ACL 后无法归因。',
      ],
      history: [
        { when: '2009 年', what: 'Redis 早期版本提供基础运行时信息查询', why: '让开发者观察连接、命令和键空间状态，为容量与排障提供数据。' },
        { when: '2010 年代', what: 'INFO 分区、慢查询日志与延迟监控逐步完善', why: '把单次故障排查转为可持续采集的计数器、事件和时间序列。' },
        { when: '2016 年起', what: 'Redis 6 引入 ACL 用户体系', why: '用命名用户、细粒度命令权限和访问通道替代仅依赖单一密码的粗粒度保护。' },
      ],
    },
    capabilities: [
      { name: '读取状态证据', sentence: '按 stats、memory 与 replication 分区采集 INFO，明确每个指标的定义与采集时间。' },
      { name: '计算缓存命中率', sentence: '用 keyspace_hits 与 keyspace_misses 计算比例，并结合商品键的访问和过期情况解释变化。' },
      { name: '关联慢日志与延迟', sentence: '把慢脚本的命令、耗时和延迟尖峰放进同一时间线，避免仅凭 CPU 猜测。' },
      { name: '检查复制健康', sentence: '观察主从链路、状态与偏移差，识别副本断连或落后导致的读一致性问题。' },
      { name: '收紧访问边界', sentence: '组合认证、ACL、TLS 与绑定地址，限制身份、命令和网络入口。' },
      { name: '拒绝危险命令', sentence: '对普通业务用户禁用清库、改配置、调试和关机命令，并保留拒绝原因作为证据。' },
    ],
    path: {
      intent: '固定商品橱窗出现“命中率下降、部分请求变慢、越权命令被拒”三类现象；先分别取得证据，再决定是否需要改变配置。',
      environment: '仅使用 Python 标准库处理内存中的固定 SKU 数据。INFO、SLOWLOG、LATENCY 和 ACL 都是教学模型，不建立网络连接，也不执行真实 Redis 管理命令。',
      steps: [
        { title: '记录现象与采集窗口', description: '先写明实例角色、受影响商品、请求时间、错误原文和正常基线。一次采集只覆盖明确窗口，避免把重启前后的计数器混在一起。', terms: [{ name: '证据链', definition: '按时间或因果关系串联的多条证据，每条都能支持或推翻一个具体判断。' }], state: 'S0 现象已记录，采集窗口已确定。' },
        { title: '读取 stats 并计算命中率', description: 'INFO stats 提供键查找命中数 keyspace_hits 和未命中数 keyspace_misses。命中率等于命中数除以两者之和；总命令数还包含 SET、PING 等非查找命令，不能当分母。', terms: [{ name: '键查找', definition: '按商品键读取数据的操作；命中表示找到，未命中表示没有可返回值。' }], state: 'S1 得到 hits、misses 与命中率；低于阈值形成假设。' },
        { title: '读取 memory 与 replication', description: 'INFO memory 给出 Redis 使用的内存和操作系统驻留内存；INFO replication 给出副本连接、复制偏移与链路状态。二者帮助排除内存压力和副本落后，但不能单独证明命中率为何下降。', terms: [{ name: '驻留内存（RSS）', definition: '进程当前占用物理内存的字节数，包含分配器开销，不等于 Redis 自己记录的数据内存。' }], state: 'S2 内存与复制证据已编号，等待与业务证据关联。' },
        { title: '对齐慢日志与延迟', description: 'SLOWLOG 列出超过执行时间阈值的命令；LATENCY 保存某类事件的最近耗时。如果长 EVAL（在 Redis 内执行 Lua 脚本的命令）与延迟尖峰同时间出现，应优先检查脚本是否遍历或阻塞过多数据。', terms: [{ name: 'Lua', definition: 'Redis 内嵌的脚本语言；脚本在服务端执行，过重时会阻塞其他命令。' }], state: 'S3 慢日志与延迟样本相互印证；无对应关系则继续检查系统。' },
        { title: '核对身份、ACL 与网络边界', description: '先确认客户端是否通过认证，再检查 ACL 是否允许目标命令和键；随后检查 TLS 是否启用、绑定地址是否只覆盖必要接口。任何一层失败都应保留具体拒绝原因。', terms: [{ name: '最小权限', definition: '只授予完成工作所必需的键、命令与连接权限，不用管理员权限运行普通业务。' }], state: 'S4 合法请求继续；匿名或越权请求被拒绝并记录原因。' },
        { title: '先验证拒绝是否符合策略', description: '普通商品读取用户尝试 CONFIG、FLUSHALL 或 SHUTDOWN 时，ACL 应拒绝。拒绝是安全策略生效的证据，不应通过临时提权来“修好”它；先确认调用方是否真的需要该能力。', terms: [{ name: '危险命令', definition: '能清空数据、改变服务行为、暴露调试能力或关闭实例的高影响管理命令。' }], state: 'S5 危险命令保持拒绝，证据包含用户、命令和 ACL 原因。' },
        { title: '做最小变更并回归', description: '若证据指向过期时间或脚本问题，只修改其中一项并记录原值。用相同商品与相同采集方法复测命中率、延迟、复制延迟和 ACL 结果；未改善则回滚。', terms: [{ name: '回归验证', definition: '用原始复现步骤重新测试，确认变更解决问题且没有破坏其他指标。' }], state: 'S6 变更前后证据成对保存；成功或回滚均有结论。' },
      ],
      stateTable: {
        columns: ['状态', '输入证据', '判断规则', '安全动作', '输出证据', '失败分支'],
        rows: [
          ['S0 记录', '时间、商品、错误原文', '窗口与角色明确', '只读采集', '现场记录', '信息不足则补充采集'],
          ['S1 命中', 'hits 与 misses', 'hits/(hits+misses)', '不改配置', '命中率与阈值', '分母为零则不计算'],
          ['S2 资源', 'memory、replication', '内存或链路异常', '记录偏移与状态', '资源证据编号', '副本断连则先查链路'],
          ['S3 慢请求', 'SLOWLOG、LATENCY', '阈值与时间相关', '分析脚本', '耗时与尖峰', '无关联则查系统和网络'],
          ['S4 身份', '认证、ACL、TLS、绑定', '逐层检查', '默认拒绝', '拒绝原因', '合法用户则继续'],
          ['S5 危险命令', '用户与目标命令', '不在允许集合', '拒绝并记录', 'ACL 拒绝证据', '误拒则复核规则'],
          ['S6 回归', '变更前后同口径数据', '指标改善且无新故障', '保留或回滚', '最终证据链', '恶化则立即回滚'],
        ],
      },
      summary: '先取得带时间、口径和编号的证据，再解释命中率、慢请求、复制延迟与拒绝事件；任何配置变更都要有单一假设和回滚条件。',
    },
    costs: [
      { choice: '采集完整 INFO', cost: '覆盖状态更全面，但频繁采集与长期存储会增加运维负担，敏感字段也需要限制访问。', misread: '“INFO 看得越多越好，不需要限制频率和分享范围。”' },
      { choice: '降低慢日志阈值', cost: '能捕获更多慢命令，但阈值过低会被大量普通请求淹没，也会增加记录开销。', misread: '“阈值设得越低，就越能找到根因。”' },
      { choice: '启用 TLS', cost: '保护传输内容并验证服务端身份，但增加握手开销、证书续期和客户端配置复杂度。', misread: '“开启 TLS 后，ACL 和强密码就不需要了。”' },
      { choice: '最小权限 ACL', cost: '显著缩小越权影响，但权限规则需要随业务维护，过细规则也可能造成合法调用失败。', misread: '“拒绝越多越安全，不需要验证正常业务权限。”' },
    ],
    example: {
      title: '固定商品橱窗的三段离线证据链',
      intent: '依次模拟低命中率、慢脚本与越权命令拒绝，展示如何从观察走到有证据的判断。',
      setup: '每条命令只调用本机 Python 标准库，处理固定字典和列表；不导入 Redis 客户端，不访问网络，不启动子进程，不修改任何配置。输出末尾均保留换行。',
      terms: [
        { name: 'SKU', definition: '商品库存单位，本课用固定商品编号代表橱窗中的商品，例如 SKU-001。' },
        { name: 'NOPERM', definition: 'ACL 拒绝命令时常见的原因，表示当前用户没有执行该操作的权限。' },
        { name: 'LATENCY', definition: 'Redis 延迟监测命令，可查看按事件分类的最近延迟样本；本示例只模拟固定样本。' },
      ],
      diagram: {
        kind: 'flow',
        title: '现象、证据、判断、动作',
        caption: '先采集，再关联，最后验证；越权请求的拒绝本身就是有效安全证据。',
        items: [
          { title: '① 采集', detail: '读取固定 stats、memory、replication、SLOWLOG、LATENCY 与 ACL 状态。', tag: '事实', tone: 'blue' },
          { title: '② 关联', detail: '命中率、慢脚本时间和命令拒绝原因分别形成可复核证据链。', tag: '判断', tone: 'orange' },
          { title: '③ 验证', detail: '保持危险命令拒绝，只针对有证据的问题做单项变更并复测。', tag: '动作', tone: 'green' },
        ],
        footnote: '固定模拟值用于教学，不构成生产阈值；真实阈值应结合业务目标与压测确定。',
      },
      commands: [
        {
          title: '模拟低命中率并关联 INFO stats、memory、replication',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
stats = {'keyspace_hits': 8, 'keyspace_misses': 2}
memory = {'used_memory': '64.00M', 'used_memory_rss': '83.20M'}
replication = {'connected_slaves': 1, 'link': 'up', 'lag_ms': 0}
requests = stats['keyspace_hits'] + stats['keyspace_misses']
ratio = stats['keyspace_hits'] * 100 / requests if requests else 0
print(f"INFO stats keyspace_hits={stats['keyspace_hits']} keyspace_misses={stats['keyspace_misses']}")
print(f'INFO stats hit_ratio={ratio:.1f}% threshold=95.0%')
print(f"INFO memory used_memory={memory['used_memory']} used_memory_rss={memory['used_memory_rss']}")
print(f"INFO replication slaves={replication['connected_slaves']} link={replication['link']} lag_ms={replication['lag_ms']}")
print('evidence=stats-001->memory-002->replication-003')
print('action=inspect cache keys and expiry before config change')
PY`,
          output: 'INFO stats keyspace_hits=8 keyspace_misses=2\nINFO stats hit_ratio=80.0% threshold=95.0%\nINFO memory used_memory=64.00M used_memory_rss=83.20M\nINFO replication slaves=1 link=up lag_ms=0\nevidence=stats-001->memory-002->replication-003\naction=inspect cache keys and expiry before config change\n',
          expect: '命中率为 80.0%，低于示例阈值 95.0%；复制链路正常，因此先检查商品键与过期策略，不把低命中率归因于副本故障。',
          note: '只遍历固定内存字典；INFO 输出为教学示意，没有连接 Redis。',
        },
        {
          title: '模拟慢脚本、延迟尖峰与证据关联',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
slowlog = [
    {'id': 1, 'duration_us': 180000, 'command': 'EVAL', 'script': 'scan-all-products'},
    {'id': 2, 'duration_us': 42000, 'command': 'GET', 'script': 'none'},
]
latency_ms = [2, 4, 18, 260, 5]
slow_threshold_us = 100000
latency_threshold_ms = 100
entry = next(item for item in slowlog if item['duration_us'] >= slow_threshold_us)
spike = max(latency_ms)
print(f"INFO slowlog id={entry['id']} duration_us={entry['duration_us']} command={entry['command']}")
print(f'INFO latency latest={latency_ms[-1]} max_ms={spike}')
print(f'thresholds slowlog_us={slow_threshold_us} latency_ms={latency_threshold_ms}')
print('evidence=slowlog-004->latency-005')
print('decision=profile Lua before config change')
PY`,
          output: 'INFO slowlog id=1 duration_us=180000 command=EVAL\nINFO latency latest=5 max_ms=260\nthresholds slowlog_us=100000 latency_ms=100\nevidence=slowlog-004->latency-005\ndecision=profile Lua before config change\n',
          expect: '180000 微秒的 EVAL 超过 100000 微秒阈值，同时延迟样本出现 260 毫秒尖峰；先分析脚本扫描范围，不直接重启实例。',
          note: '只处理固定列表；没有执行 Lua、没有启动计时器，也没有连接 Redis。',
        },
        {
          title: '模拟认证、ACL、TLS、绑定地址与危险命令拒绝',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
users = {
    'app': {'authenticated': True, 'allowed': {'GET', 'SET'}},
    'reader': {'authenticated': True, 'allowed': {'GET'}},
    'anonymous': {'authenticated': False, 'allowed': set()},
}
dangerous = {'FLUSHALL', 'CONFIG', 'SHUTDOWN', 'DEBUG'}
security = {'bind': '127.0.0.1', 'auth': 'required', 'tls': 'required'}
attempts = [('app', 'GET'), ('reader', 'SET'), ('anonymous', 'GET'), ('app', 'CONFIG')]
print(f"ACL bind={security['bind']} auth={security['auth']} tls={security['tls']}")
for index, (name, command) in enumerate(attempts, 6):
    user = users[name]
    if not user['authenticated']:
        result, reason = 'DENY', 'unauthenticated'
    elif command in dangerous:
        result, reason = 'DENY', 'dangerous-command'
    elif command not in user['allowed']:
        result, reason = 'DENY', 'NOPERM'
    else:
        result, reason = 'ALLOW', 'matched'
    print(f'ACL user={name} command={command} result={result} reason={reason}')
    print(f'evidence=acl-{index:03d}', end='\\n' if index == 9 else '->')
print('action=keep deny and verify before changes')
PY`,
          output: 'ACL bind=127.0.0.1 auth=required tls=required\nACL user=app command=GET result=ALLOW reason=matched\nevidence=acl-006->ACL user=reader command=SET result=DENY reason=NOPERM\nevidence=acl-007->ACL user=anonymous command=GET result=DENY reason=unauthenticated\nevidence=acl-008->ACL user=app command=CONFIG result=DENY reason=dangerous-command\nevidence=acl-009\naction=keep deny and verify before changes\n',
          expect: '合法 GET 被允许；匿名访问、reader 的 SET 和 app 的 CONFIG 被拒绝，并分别留下身份、权限与危险命令证据。',
          note: '只模拟固定用户与命令；没有建立 TLS 连接，也没有读取或改写真实 ACL。',
        },
      ],
      checkpoints: ['能用 hits 和 misses 正确计算命中率', '知道 INFO memory 与 replication 提供不同证据', '能把慢日志与延迟尖峰按时间关联', '理解认证、ACL、TLS 与绑定地址各自解决不同问题', '知道危险命令被拒绝不应靠临时提权绕过'],
      safety: '不要为排障关闭认证、放开绑定地址或给业务账号管理员权限；分享 INFO、慢日志和 ACL 输出前，应隐藏地址、用户名和其他敏感信息。',
    },
    boundaries: {
      blocks: ['缺少证据就重启、清键或改配置', '把命中率下降简单归因于内存不足', '忽略慢脚本对其他命令的阻塞', '用单一密码替代认证、授权与传输安全'],
      notBlocks: ['保证缓存中每个商品都存在', '自动定位所有延迟来源', '让 TLS 自动修复错误 ACL', '防止所有拒绝服务攻击或数据泄漏'],
    },
  },
  {
    id: 'redis-capacity',
    track: 'redis',
    title: '容量与性能：为增长和故障预留余量',
    english: 'REDIS CAPACITY / PERFORMANCE / HEADROOM',
    summary: '容量规划要同时看数据内存、操作系统驻留内存、副本放大、持久化期间写时复制和网络带宽。maxmemory 是 Redis 数据内存的配置上限，达到上限会触发淘汰或拒绝写入；真正的主机余量还要覆盖系统开销与故障场景。',
    icon: 'chart',
    group: '观测与容量',
    dependencies: ['redis-memory-objects', 'redis-observability-security'],
    dependents: [],
    philosophy: {
      problem: '商品数据增长、热点集中、副本同步和持久化分叉可能同时发生。只看“现在还有多少内存”会漏掉写时复制峰值、故障切换后的负载集中和带宽上限，使一次普通增长变成全站故障。',
      rejects: 'used_memory 低不等于 RSS 低；maxmemory 没满不代表主机安全；多加副本也不一定提高读性能，反而会放大内存、网络与故障域成本。',
      counter: '把容量看成多份预算：先计算单节点数据与进程开销，再叠加副本、持久化峰值、增长量和安全余量；最后用受控压测验证 CPU、内存、延迟与带宽是否共同达标。',
    },
    design: {
      abstractions: [
        { name: 'used_memory 与 RSS', role: 'used_memory 是 Redis 记录的数据相关内存，RSS 是进程占用的物理内存；比较二者可观察分配器与碎片影响。' },
        { name: '内存碎片率', role: 'RSS 除以 used_memory 的比值；升高可能提示碎片或额外分配，但不同版本与分配器下要结合趋势判断。' },
        { name: 'maxmemory', role: 'Redis 数据内存上限；达到上限后按淘汰策略删除键，或在无法淘汰时拒绝需要增加内存的写入。' },
        { name: '副本放大', role: '一份主节点数据还需要保存在每个副本中，集群总工作集随副本数增加，但单节点容量不会因此变大。' },
        { name: '写时复制峰值', role: '持久化分叉创建子进程时，父子共享内存页；任一进程写入共享页会先复制，形成额外峰值。' },
        { name: '热点键与大键', role: '热点键承受过高请求份额，大键占用过多内存且删除、过期和迁移更慢；二者会共同放大延迟。' },
        { name: '带宽与分片', role: '带宽限制复制与客户端流量；分片把不同商品键分布到多个节点，用规模换容量与吞吐，也增加运维复杂度。' },
      ],
      principles: [
        '同时看逻辑与物理内存：maxmemory 约束 Redis 数据内存，主机容量还要容纳 RSS、写时复制、系统进程与余量。',
        '按副本数计算总工作集：一个主节点加一个副本至少保存两份商品数据，不能把单节点内存误当集群总需求。',
        '为持久化和故障留峰：压测写入期间观察 RSS，模拟副本切换或节点失效后的流量集中，不只用空闲状态判断余量。',
        '先拆热点再扩容：单个大键或热点商品仍集中在一个分片，增加普通节点不会自动消除这个瓶颈。',
        '带宽与延迟一起验收：吞吐达到目标但 P95 延迟或错误率超标，就不能算压测通过。',
        '扩容必须可回退：先压测、再制定迁移与回滚方案，不在没有副本健康和恢复验证时直接变更分片。',
      ],
      history: [
        { when: '2009—2012 年', what: '早期 Redis 形成内存键值模型与 maxmemory 配置', why: '用可控内存上限支持缓存服务，避免无限制增长占满主机。' },
        { when: '2013—2015 年', what: 'Redis Cluster 与持久化运维逐步普及', why: '用分片扩展容量，同时暴露副本放大、迁移和分叉峰值等新问题。' },
        { when: '2010 年代后期起', what: '内存碎片率、复制积压与延迟监测成为容量分析常用证据', why: '把“内存百分比”扩展为进程开销、网络、尾延迟与故障余量的综合评估。' },
      ],
    },
    capabilities: [
      { name: '计算内存占用', sentence: '结合 used_memory、RSS、碎片率和 maxmemory 判断逻辑与物理内存余量。' },
      { name: '核算副本成本', sentence: '按主节点与副本数量计算总工作集，避免只按一份数据采购容量。' },
      { name: '预留持久化峰值', sentence: '在写时复制场景中预留额外内存，并通过写入压测观察真实 RSS。' },
      { name: '治理键分布', sentence: '识别大键与热点 SKU，用拆分、缓存或分片避免单键瓶颈。' },
      { name: '检查网络预算', sentence: '把客户端流量和复制流量纳入带宽，验证复制积压不会持续增长。' },
      { name: '压测与扩容决策', sentence: '用固定负载模型估算资源，按 CPU、内存、延迟和错误率决定扩容或暂缓。' },
    ],
    path: {
      intent: '商品橱窗计划增加一倍流量并新增一个副本；从 90% 内存现状出发，计算写时复制峰值，识别热点与大键，再决定是否通过压测和扩容。',
      environment: '所有容量数字都是固定教学样本，Python 只做整数与浮点运算。压力测试是“用受控负载测量系统上限”的方法，本课在内存模型中模拟，不向 Redis 发送请求。',
      steps: [
        { title: '建立业务与资源基线', description: '固定商品数量、平均键大小、读写比例、目标每秒查询数和 P95 延迟目标；同时记录单节点 CPU、used_memory、RSS 与当前副本数。', terms: [{ name: '每秒查询数（QPS）', definition: '每秒处理的请求数量，是吞吐指标；比较时必须说明读写比例与数据分布。' }], state: 'S0 基线与目标明确。' },
        { title: '计算逻辑与物理内存', description: 'used_memory 除以 maxmemory 得到数据内存使用率；RSS 减去 used_memory 可提示额外占用，RSS 除以 used_memory 是碎片率。使用率 90% 已进入告警区，但还要看增长速率。', terms: [{ name: '安全余量', definition: '为增长、峰值和故障预留的资源差额，不应全部用于日常稳定负载。' }], state: 'S1 数据内存告警，继续计算机械余量。' },
        { title: '叠加副本与写时复制', description: '一个主节点和一个副本需要两份工作集。持久化分叉期间，共享页被修改会产生写时复制；本例按当前内存的 25% 预留峰值，再预留系统和故障余量。', terms: [{ name: '写时复制（COW）', definition: '内存页最初共享，写入时先复制再修改；父子进程并发写入会增加物理内存。' }], state: 'S2 主机峰值超过预算，禁止继续超限写入。' },
        { title: '识别大键与热点 SKU', description: '大键按字节大小判断，热点按请求份额判断。某个商品键同时很大又很热时，优先拆分字段或分散访问，不能指望普通扩容自动解决。', terms: [{ name: '大键', definition: '占用内存显著高于普通水平的键；删除、过期和迁移时可能造成长延迟。' }], state: 'S3 输出键级告警与治理建议。' },
        { title: '检查带宽与复制成本', description: '客户端读写与主从复制共享网络预算。若带宽接近上限，副本可能积压；此时增加副本会进一步占用带宽，需要先核实链路和写入速率。', terms: [{ name: '复制积压', definition: '副本尚未应用的主节点数据，持续增长说明复制速度落后于写入速度。' }], state: 'S4 带宽仍有余量或形成新的瓶颈假设。' },
        { title: '执行受控压测并验收', description: '在隔离环境逐步增加固定商品分布的负载，记录 QPS、P95、CPU、RSS 与错误率。任何一项超过目标或出现持续错误，都不能判为通过。', terms: [{ name: 'P95 延迟', definition: '95% 请求不超过的响应时间，用于观察较慢请求，不只依赖平均值。' }], state: 'S5 压测通过才进入扩容方案。' },
        { title: '扩容、迁移与回归', description: '按压测结果增加分片或副本，明确商品键迁移顺序、临时双写或读回退方案。变更后重复相同负载，并验证故障切换时余量仍足够。', terms: [{ name: '故障域', definition: '一次故障可能影响的资源范围，例如一个节点、一台主机或一个可用区。' }], state: 'S6 容量达标且可回退，记录最终证据。' },
      ],
      stateTable: {
        columns: ['状态', '主要输入', '计算方法', '告警条件', '允许动作', '不通过分支'],
        rows: [
          ['S0 基线', '商品、QPS、CPU、内存', '固定窗口采样', '缺少目标', '记录基线', '补充业务目标'],
          ['S1 内存', 'used_memory、RSS', '使用率、碎片率', '达到 85%', '继续算峰值', '先查增长与大键'],
          ['S2 峰值', '副本、COW、余量', '主副本工作集与峰值', '超过主机预算', '预留或减载', '拒绝超限写入'],
          ['S3 键分布', '键大小、请求份额', '大小与热点阈值', '大键或热点超阈值', '拆分或分片', '暂缓扩容'],
          ['S4 带宽', '客户端与复制速率', '总量对比上限', '接近带宽上限', '优化流量', '升级链路或降负载'],
          ['S5 压测', 'QPS、P95、CPU、错误', '逐项对比目标', '任一关键项失败', '通过则设计扩容', '修复后重测'],
          ['S6 回归', '迁移后相同负载', '对比变更前后', '无故障且有余量', '保留方案', '按预案回退'],
        ],
      },
      summary: '容量不是单个内存百分比，而是数据、副本、持久化峰值、带宽、键分布与故障余量的共同预算；扩容前必须用可比较的压测验收。',
    },
    costs: [
      { choice: '提高 maxmemory', cost: '能容纳更多数据，但会压缩主机和持久化余量，接近上限时写入延迟与淘汰风险上升。', misread: '“把 maxmemory 调大就解决了所有容量问题。”' },
      { choice: '增加副本', cost: '提高读取冗余与故障恢复能力，但增加内存、带宽和写时复制压力，不增加单分片数据容量。', misread: '“副本越多，集群能存的数据就越多。”' },
      { choice: '增加分片', cost: '分散容量、热点与吞吐，但引入路由、迁移、跨键操作和更多故障点。', misread: '“加节点后，单个大键会自动变小。”' },
      { choice: '充分压测', cost: '能提前暴露峰值和瓶颈，但需要隔离环境、真实数据分布与回滚预案，也会消耗计算资源。', misread: '“空闲时 CPU 很低，就不用压测。”' },
    ],
    example: {
      title: '90% 内存、副本放大与写时复制峰值',
      intent: '用固定商品容量模型触发告警并拒绝超限写入，再检查热点、大键、带宽和受控扩容的压测结果。',
      setup: '三段命令均只使用 Python 标准库和固定 SKU 样本；没有 Redis 客户端、网络请求、子进程或第三方依赖，也没有执行真实压测和扩容。',
      terms: [
        { name: 'MiB', definition: '兆字节容量单位，1 MiB 等于 1048576 字节；示例统一使用 MiB 避免单位混淆。' },
        { name: '准入控制', definition: '在写入前根据剩余容量决定接受或拒绝请求的机制；本课只做离线模型判断。' },
        { name: '分片', definition: '把不同商品键分散到多个 Redis 节点，每个节点只负责部分键，用于扩展容量和吞吐。' },
      ],
      diagram: {
        kind: 'compare',
        title: '日常使用率之外还要看峰值预算',
        caption: '数据内存、副本、写时复制和系统余量叠加后，才决定是否允许继续增长。',
        items: [
          { title: '① 日常', detail: 'used_memory 为 9216 MiB，占 maxmemory 的 90%，先触发内存告警。', tag: '逻辑内存', tone: 'blue' },
          { title: '② 放大', detail: '一个副本使总工作集变为 18432 MiB；持久化峰值还需预留 2304 MiB。', tag: '物理预算', tone: 'orange' },
          { title: '③ 准入', detail: '峰值加余量后没有空间，拒绝 512 MiB 新写入，直到扩容或减载。', tag: '保护', tone: 'green' },
        ],
        footnote: '25% 写时复制是固定教学预留比例，实际峰值应通过同版本、同负载的写入压测测量。',
      },
      commands: [
        {
          title: '模拟 90% 内存、副本放大、写时复制与拒超限',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
used_mib = 9216
maxmemory_mib = 10240
replicas = 1
cow_fraction = 0.25
host_mib = 12288
reserve_mib = 1536
requested_write_mib = 512
usage_pct = used_mib * 100 / maxmemory_mib
footprint_mib = used_mib * (replicas + 1)
cow_mib = int(used_mib * cow_fraction)
peak_mib = used_mib + cow_mib
headroom_mib = host_mib - peak_mib - reserve_mib
projected_mib = peak_mib + requested_write_mib + reserve_mib
decision = 'REJECT' if projected_mib > host_mib or usage_pct >= 90 else 'ACCEPT'
print(f'INFO memory used_memory_mib={used_mib} maxmemory_mib={maxmemory_mib} usage_pct={usage_pct:.1f}')
print(f'INFO replication replicas={replicas} footprint_mib={footprint_mib}')
print(f'INFO persistence fork_copy_mib={cow_mib} peak_mib={peak_mib}')
print(f'capacity host_mib={host_mib} reserve_mib={reserve_mib} headroom_mib={headroom_mib}')
print(f'ALERT reason=fork-peak-and-replica-growth projected_mib={projected_mib}')
print(f'ADMISSION write_mib={requested_write_mib} decision={decision}')
print('evidence=memory-101->replication-102->persistence-103->capacity-104')
print('next=reduce payload scale out or raise limits after testing')
PY`,
          output: 'INFO memory used_memory_mib=9216 maxmemory_mib=10240 usage_pct=90.0\nINFO replication replicas=1 footprint_mib=18432\nINFO persistence fork_copy_mib=2304 peak_mib=11520\ncapacity host_mib=12288 reserve_mib=1536 headroom_mib=-768\nALERT reason=fork-peak-and-replica-growth projected_mib=13568\nADMISSION write_mib=512 decision=REJECT\nevidence=memory-101->replication-102->persistence-103->capacity-104\nnext=reduce payload scale out or raise limits after testing\n',
          expect: '数据内存使用率为 90.0%；副本工作集为 18432 MiB，写时复制峰值为 11520 MiB。加余量后余量是 -768 MiB，512 MiB 新写入被拒绝。',
          note: '只进行固定容量运算；没有启动持久化、创建副本或发送写入。',
        },
        {
          title: '模拟固定商品橱窗的大键、热点与带宽检查',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
products = [
    ('product:SKU-001', 4.0, 8200),
    ('product:SKU-002', 0.25, 1800),
    ('product:SKU-003', 0.0625, 100),
]
total_ops = sum(item[2] for item in products)
large_key_mib = 1.0
hot_share_pct = 60.0
bandwidth_limit_mbps = 1000
bandwidth_used_mbps = 720
for name, size_mib, _ in products:
    decision = 'SPLIT' if size_mib >= large_key_mib else 'OK'
    print(f'KEY name={name} size_mib={size_mib:.2f} decision={decision}')
hot_name, _, hot_ops = max(products, key=lambda item: item[2])
share_pct = hot_ops * 100 / total_ops
print(f'HOTSPOT key={hot_name} share_pct={share_pct:.1f} threshold_pct={hot_share_pct:.1f} decision=SHARD-OR-CACHE')
bandwidth_pct = bandwidth_used_mbps * 100 / bandwidth_limit_mbps
print(f'BANDWIDTH used_mbps={bandwidth_used_mbps} limit_mbps={bandwidth_limit_mbps} usage_pct={bandwidth_pct:.1f} decision=HEADROOM')
print('LOADTEST qps=10000 latency_p99_ms=18 errors=0')
print('evidence=key-201->hotkey-202->bandwidth-203')
print('action=split or shard then repeat fixed workload')
PY`,
          output: 'KEY name=product:SKU-001 size_mib=4.00 decision=SPLIT\nKEY name=product:SKU-002 size_mib=0.25 decision=OK\nKEY name=product:SKU-003 size_mib=0.06 decision=OK\nHOTSPOT key=product:SKU-001 share_pct=81.2 threshold_pct=60.0 decision=SHARD-OR-CACHE\nBANDWIDTH used_mbps=720 limit_mbps=1000 usage_pct=72.0 decision=HEADROOM\nLOADTEST qps=10000 latency_p99_ms=18 errors=0\nevidence=key-201->hotkey-202->bandwidth-203\naction=split or shard then repeat fixed workload\n',
          expect: 'SKU-001 同时超过大键与热点阈值，需要拆分或分散访问；带宽使用率为 72.0%，仍有余量，但不能抵消单键瓶颈。',
          note: '只遍历固定商品元组；没有发送请求，也没有执行真实带宽或延迟测试。',
        },
        {
          title: '模拟容量压测、扩容估算与失败暂缓',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
baseline_qps = 6000
target_qps = 12000
baseline_cpu_pct = 72.0
baseline_memory_pct = 72.0
cpu_limit_pct = 80.0
memory_alert_pct = 85.0
shards = 2
load_passes = 3
load_failures = 1
factor = target_qps / baseline_qps
projected_cpu = baseline_cpu_pct * factor
projected_memory = baseline_memory_pct * factor
scaled_cpu = projected_cpu / shards
scaled_memory = projected_memory / shards
capacity_ok = scaled_cpu <= cpu_limit_pct and scaled_memory < memory_alert_pct
load_ok = load_failures == 0
decision = 'SCALE' if capacity_ok and load_ok else 'HOLD'
print(f'BASELINE qps={baseline_qps} p95_ms=35 cpu_pct={baseline_cpu_pct:.1f} memory_pct={baseline_memory_pct:.1f}')
print(f'TARGET qps={target_qps} projected_cpu_pct={projected_cpu:.1f} projected_memory_pct={projected_memory:.1f}')
print(f'LIMIT cpu_pct={cpu_limit_pct:.1f} memory_alert_pct={memory_alert_pct:.1f}')
print(f'SCALE shards={shards} projected_cpu_pct={scaled_cpu:.1f} projected_memory_pct={scaled_memory:.1f}')
print(f'LOADTEST passes={load_passes} failures={load_failures} decision={decision}')
print('next=fix failure then rerun before scaling')
PY`,
          output: 'BASELINE qps=6000 p95_ms=35 cpu_pct=72.0 memory_pct=72.0\nTARGET qps=12000 projected_cpu_pct=144.0 projected_memory_pct=144.0\nLIMIT cpu_pct=80.0 memory_alert_pct=85.0\nSCALE shards=2 projected_cpu_pct=72.0 projected_memory_pct=72.0\nLOADTEST passes=3 failures=1 decision=HOLD\nnext=fix failure then rerun before scaling\n',
          expect: '两个分片能把简单估算的 CPU 和内存降到阈值内，但压测仍有 1 次失败，因此决策是 HOLD，而不是直接扩容。',
          note: '只用线性模型模拟估算；真实扩容必须使用代表性商品分布和包含持久化的压测结果。',
        },
      ],
      checkpoints: ['能区分 used_memory、RSS 与 maxmemory', '会计算主副本总工作集和写时复制峰值', '知道热点与大键不会因普通扩容自动消失', '能把客户端流量与复制流量纳入带宽预算', '理解压测失败时暂缓扩容'],
      safety: '真实压测会消耗 CPU、内存和带宽，应在隔离环境逐步加压并设置停止条件；扩容前验证备份、副本健康、迁移方案和回滚步骤。',
    },
    boundaries: {
      blocks: ['只看当前内存百分比做容量决策', '忽略副本放大与持久化峰值', '把单键热点当成节点数量问题', '在压测失败或缺少回滚方案时继续扩容'],
      notBlocks: ['保证预测与真实负载完全一致', '让普通分片自动拆分单个大键', '消除所有网络或磁盘瓶颈', '替代业务数据治理与故障演练'],
    },
  },
]
