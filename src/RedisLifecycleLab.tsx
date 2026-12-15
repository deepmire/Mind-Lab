import { useEffect, useState } from 'react'
import { Icon } from './Icons'

type RedisNodeId = 'app' | 'command' | 'memory' | 'persistence'

type RedisStep = {
  id: string
  label: string
  title: string
  text: string
  node: RedisNodeId
  layer: string
  input: string
  output: string
  state: string
  evidence: string
}

type RedisScenario = {
  id: string
  label: string
  title: string
  command: string
  goal: string
  outcome: string
  warning?: boolean
  steps: RedisStep[]
}

const nodes: { id: RedisNodeId; label: string; detail: string; icon: 'terminal' | 'workflow' | 'database' | 'shield' }[] = [
  { id: 'app', label: '应用', detail: '决定何时读缓存', icon: 'terminal' },
  { id: 'command', label: '命令执行', detail: '解析并执行单个命令', icon: 'workflow' },
  { id: 'memory', label: '内存对象', detail: '保存键、值与过期信息', icon: 'database' },
  { id: 'persistence', label: '持久化边界', detail: '按配置生成 RDB 或 AOF', icon: 'shield' },
]

const scenarios: RedisScenario[] = [
  {
    id: 'hit',
    label: '缓存命中',
    title: '一个 GET 为什么通常很快',
    command: 'GET product:42',
    goal: '应用读取商品 42 的缓存；键存在且未过期，直接返回内存中的字符串值。',
    outcome: '命中不访问源数据库，也不要求同步写盘；低延迟来自内存访问和简单键查找，而不是“Redis 保证永不丢失”。',
    steps: [
      { id: 'request', label: '应用请求缓存', title: '先查缓存，不直接查数据库', text: '应用围绕键 product:42 构造 GET 命令。缓存键是应用自己设计的命名约定，Redis 只把它当作字节字符串。', node: 'app', layer: '应用读取路径', input: 'product:42', output: 'GET product:42', state: 'cache lookup', evidence: '应用命中率、调用耗时和键名规范。' },
      { id: 'lookup', label: '查找键空间', title: 'Redis 在字典中定位键', text: '服务器解析命令并查找键。这里的“字典”是保存键到值对象映射的数据结构，不是关系数据库中的表。', node: 'command', layer: '命令执行器', input: 'GET product:42', output: 'value object', state: 'key exists', evidence: 'keyspace_hits 与命令统计。' },
      { id: 'expiry', label: '检查过期信息', title: '存在不等于可用，还要看是否过期', text: '值对象关联过期时间。若已过期，读取会按删除或过期处理逻辑返回未命中，并把旧值从逻辑键空间移除。', node: 'memory', layer: '过期检查', input: 'value + expire_at', output: 'still valid', state: 'TTL 剩余 1800s', evidence: 'TTL、expired_keys 和 lazy expiration。' },
      { id: 'return', label: '返回内存值', title: '响应不等待数据库或磁盘', text: 'Redis 从内存对象读取字节并返回给客户端。只有配置的持久化策略可能异步记录变更，GET 本身不会触发一次磁盘写。', node: 'app', layer: '响应', input: 'wire-format value', output: '"Mouse"', state: 'hit', evidence: 'GET 响应、延迟和源数据库查询次数下降。' },
    ],
  },
  {
    id: 'miss',
    label: '缓存未命中回填',
    title: '缓存没有数据时，怎样避免每次请求都重复查库',
    command: 'GET product:42 → SELECT → SETEX product:42 1800 "Mouse"',
    goal: 'product:42 不存在，应用查询源数据库得到 Mouse，再以 1800 秒过期时间写回缓存。',
    outcome: 'Cache Aside 把数据库作为事实来源、缓存作为可重建副本；回填失败、并发回填和过期时间需要单独处理。',
    steps: [
      { id: 'miss', label: '发现未命中', title: 'GET 返回 nil，不代表数据不存在', text: 'nil 只说明缓存里没有可用值，可能是从未写入、已过期或被淘汰。源数据库才保存需要长期保留的业务数据。', node: 'command', layer: 'GET', input: 'product:42', output: 'nil', state: 'cache miss', evidence: 'keyspace_misses 与 nil 响应。' },
      { id: 'database', label: '查询源数据库', title: '由数据库回答权威业务状态', text: '应用执行 SELECT，从 MySQL 等源存储取得商品名。若数据库也没有记录，应缓存空值或采用其他防穿透策略，且 TTL 要短。', node: 'app', layer: 'Cache Aside', input: 'SELECT name FROM products WHERE id=42', output: 'Mouse', state: 'source read', evidence: '数据库查询耗时、行数和缓存未命中原因。' },
      { id: 'write', label: '带过期时间回填', title: 'SETEX 同时写值和 TTL', text: '应用用 SETEX 写入 Mouse 和 1800 秒过期时间。过期时间是元数据，不改变值本身的字节内容。', node: 'memory', layer: 'SETEX', input: 'product:42 = Mouse, ttl=1800', output: 'OK', state: 'value + expire_at', evidence: 'SETEX 响应、TTL 和值类型。' },
      { id: 'serve', label: '返回并等待后续命中', title: '本次仍需承担数据库延迟', text: '本次请求等数据库返回后才完成；回填让后续请求有机会命中。高并发同时回填会产生重复数据库查询，需要互斥或逻辑过期。', node: 'app', layer: '本次响应', input: 'Mouse', output: 'HTTP result', state: 'served via origin', evidence: '本次延迟、数据库 QPS 和后续命中率。' },
    ],
  },
  {
    id: 'expiry',
    label: '过期与内存淘汰',
    title: 'TTL 到期和内存不足是两种不同删除原因',
    command: 'SET session:7 "A" EX 5; SET hot:1 "B"; 到达 TTL 或触发 maxmemory 策略',
    goal: '对比 session:7 因 5 秒 TTL 到期被移除，以及 hot:1 在内存达到上限时可能被淘汰。',
    outcome: '过期删除回答“这个键还有效吗”，内存淘汰回答“内存不够时牺牲哪些键”；二者都与持久化和备份策略不同。',
    warning: true,
    steps: [
      { id: 'set', label: '写入过期键', title: 'TTL 是键的失效约定', text: 'SET session:7 A EX 5 写入值和绝对过期时间。Redis 不会为每个键启动独立定时器，而是在访问和后台周期检查时处理过期。', node: 'memory', layer: 'SET EX', input: 'A + 5s', output: 'OK', state: 'session:7 valid', evidence: 'TTL 从 5 开始递减。' },
      { id: 'access', label: '访问触发检查', title: '惰性过期在键被访问时生效', text: '在过期后访问 session:7，Redis 发现过期时间已到，逻辑上删除该键并返回 nil。未访问的过期键可能暂时仍占内存。', node: 'command', layer: 'lazy expiration', input: 'GET session:7', output: 'nil', state: 'expired → removed', evidence: 'expired_keys 增加、GET 返回 nil。' },
      { id: 'pressure', label: '内存达到上限', title: '没有 TTL 的热键也可能被淘汰', text: '当 used_memory 超过 maxmemory，服务器按配置策略选择键。allkeys-lru 会在全部键中按最近最少使用线索淘汰，volatile-lru 只从带过期时间的键中选择。', node: 'memory', layer: 'maxmemory policy', input: 'used_memory = maxmemory', output: 'eviction candidate', state: 'eviction required', evidence: 'evicted_keys、used_memory 和策略配置。' },
      { id: 'evict', label: '删除候选键', title: '淘汰是服务器主动删除，不是客户端 DEL', text: '被淘汰键从键空间移除，客户端之后访问会得到 nil。应用必须能容忍缓存丢失并从源存储重建。', node: 'memory', layer: 'eviction', input: 'hot:1', output: 'key removed', state: 'hot:1 missing', evidence: 'evicted_keys 增加、键数量下降。' },
      { id: 'persist', label: '持久化边界仍存在', title: '内存删除不等于所有副本同时删除', text: '淘汰是否写 AOF、何时同步到副本，取决于版本和配置。不能把“主节点删除了缓存键”误解为备份中一定没有旧记录。', node: 'persistence', layer: 'AOF / replication', input: '删除事件', output: '按策略传播或记录', state: 'durability depends on config', evidence: 'AOF 重写结果、复制偏移和恢复演练。' },
    ],
  },
]

/** Redis 生命周期实验室：固定轨迹展示命中、回填、过期和内存淘汰，不连接真实 Redis。 */
export function RedisLifecycleLab() {
  const [scenarioId, setScenarioId] = useState(scenarios[0].id)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const scenario = scenarios.find((item) => item.id === scenarioId) ?? scenarios[0]
  const current = scenario.steps[step]

  useEffect(() => {
    setStep(0)
    setPlaying(false)
  }, [scenarioId])

  useEffect(() => {
    if (!playing) return
    if (step >= scenario.steps.length - 1) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setStep((value) => value + 1), 1900)
    return () => window.clearTimeout(timer)
  }, [playing, scenario.steps.length, step])

  return (
    <div className="network-lab redis-lifecycle-lab">
      <div className="network-lab-toolbar">
        <div><span className="eyebrow">教学模拟 · 确定性键值轨迹</span><strong>观察一个 Redis 键怎样被读取、回填、过期或淘汰</strong></div>
        <div className="network-scenario-tabs" role="tablist" aria-label="Redis 示例场景">
          {scenarios.map((item) => <button key={item.id} role="tab" aria-selected={scenarioId === item.id} className={scenarioId === item.id ? 'is-active' : ''} onClick={() => { setScenarioId(item.id); setStep(0); setPlaying(false) }}>{item.label}</button>)}
        </div>
      </div>

      <div className="network-goal-card"><span><Icon name="database" size={18} /></span><div><small>本次命令</small><strong>{scenario.title}</strong><code>{scenario.command}</code><p>{scenario.goal}</p></div></div>

      <div className="network-path" aria-label="Redis 处理阶段">
        {nodes.map((node, index) => {
          const active = current.node === node.id
          const passed = scenario.steps.slice(0, step).some((item) => item.node === node.id)
          return <div className="network-path-segment" key={node.id}><div className={`network-path-node${active ? ' is-active' : ''}${passed ? ' is-past' : ''}`}><span><Icon name={node.icon} size={19} /></span><strong>{node.label}</strong><small>{node.detail}</small></div>{index < nodes.length - 1 && <i className={passed || active ? 'is-active' : ''}><Icon name="arrow" size={15} /></i>}</div>
        })}
      </div>

      <div className="network-stepper" aria-label="Redis 处理步骤">
        {scenario.steps.map((item, index) => <button key={item.id} className={`${index === step ? 'is-active' : ''}${index < step ? ' is-past' : ''}`} onClick={() => { setStep(index); setPlaying(false) }} aria-current={index === step ? 'step' : undefined}><span>{String(index + 1).padStart(2, '0')}</span><strong>{item.label}</strong></button>)}
      </div>

      <div className="network-stage" key={`${scenarioId}-${current.id}`} aria-live="polite">
        <div className="network-stage-copy"><span className="eyebrow">第 {step + 1} 步 · {current.label}</span><h3>{current.title}</h3><p>{current.text}</p></div>
        <div className="network-packet-card">
          <div className="network-packet-head"><span><Icon name="workflow" size={17} />当前处理阶段</span><code>{current.layer}</code></div>
          <div className="network-packet-facts"><div><span>输入</span><strong>{current.input}</strong></div><div><span>输出</span><strong>{current.output}</strong></div><div><span>当前状态</span><strong>{current.state}</strong></div><div><span>可观察证据</span><strong>{current.evidence}</strong></div></div>
        </div>
      </div>

      <div className={`network-outcome${scenario.warning ? ' is-warning' : ''}`}><Icon name={scenario.warning ? 'shield' : 'check'} size={19} /><div><strong>{scenario.warning ? '缓存丢失是必须设计的正常分支' : '本条路径的最终状态'}</strong><p>{scenario.outcome}</p></div></div>

      <div className="network-lab-footer">
        <button className="network-play" onClick={() => { if (step === scenario.steps.length - 1) setStep(0); setPlaying((value) => !value) }}><Icon name={playing ? 'close' : 'play'} size={15} />{playing ? '暂停播放' : step === scenario.steps.length - 1 ? '重新播放' : '自动播放'}</button>
        <p><Icon name="spark" size={14} />模拟不连接 Redis，也不修改本机缓存；命令、TTL 与内存值均为教学设定。</p>
        <div><button disabled={step === 0} onClick={() => { setStep((value) => value - 1); setPlaying(false) }}><Icon name="arrow" size={13} className="rotate-180" />上一步</button><button disabled={step === scenario.steps.length - 1} onClick={() => { setStep((value) => value + 1); setPlaying(false) }}>下一步<Icon name="arrow" size={13} /></button></div>
      </div>
    </div>
  )
}
