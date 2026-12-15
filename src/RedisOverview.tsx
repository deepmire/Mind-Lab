import { useState } from 'react'
import { KnowledgeMap } from './KnowledgeMap'
import { LearningPath } from './LearningPath'
import { redisModules } from './knowledge'
import type { ModuleId } from './knowledgeTypes'
import { Icon, type IconName } from './Icons'
import { MechanismDiagram } from './MechanismDiagram'
import { RedisLifecycleLab } from './RedisLifecycleLab'
import { SectionHeading } from './SectionHeading'
import { RedisPrimer } from './TopicPrimer'

const capabilities: { name: string; sentence: string; icon: IconName; module: ModuleId }[] = [
  { name: '键与数据结构', sentence: '看懂字符串、哈希、列表、集合和有序集合分别适合保存什么。', icon: 'database', module: 'redis-data-types' },
  { name: '命令执行', sentence: '理解命令怎样被解析并依次执行，为什么单个命令不会被其他命令插入。', icon: 'workflow', module: 'redis-command-execution' },
  { name: '内存与编码', sentence: '认识 Redis 对象、共享内存和紧凑编码怎样影响实际占用。', icon: 'layers', module: 'redis-memory-objects' },
  { name: '过期与淘汰', sentence: '分清 TTL 到期、惰性删除和内存不足时的主动淘汰。', icon: 'reset', module: 'redis-expiration-eviction' },
  { name: '持久化', sentence: '比较 RDB 快照与 AOF 日志的恢复粒度、开销和风险。', icon: 'shield', module: 'redis-rdb-aof' },
  { name: '高可用与分片', sentence: '跟随主从复制、Sentinel 故障转移和 Cluster 哈希槽重定向。', icon: 'network', module: 'redis-cluster' },
  { name: '缓存与并发', sentence: '用回填、防穿透、互斥锁和 Lua 处理缓存竞争。', icon: 'target', module: 'redis-cache-patterns' },
  { name: '观测与容量', sentence: '从命中率、内存、延迟和复制延迟取得运维证据。', icon: 'chart', module: 'redis-observability-security' },
]

const focusCopy = {
  memory: { label: '内存', title: 'Redis 先把键值放进内存，再决定怎样编码和持久化', text: '键是字节字符串，值是带有类型和编码信息的对象。compact encoding（紧凑编码）能在小对象时省空间，但类型语义仍由命令保证。' },
  lifecycle: { label: '生命周期', title: '写入、读取、过期和淘汰是四个不同事件', text: 'SET 创建键，GET 读取值，TTL 标记失效时间，maxmemory policy（内存上限策略）在容量不足时选择牺牲对象。缓存丢失必须可恢复。' },
  availability: { label: '可用性', title: '副本、故障转移和分片分别解决不同问题', text: '主从复制提供数据副本，Sentinel 负责发现故障并提升副本，Cluster 用哈希槽把键分布到多个主节点。它们都不等于强一致数据库。' },
}

type Focus = keyof typeof focusCopy

function RedisArchitecture({ focus, onFocus }: { focus: Focus; onFocus: (value: Focus) => void }) {
  return (
    <div className="architecture-panel redis-architecture">
      <div className="focus-tabs" role="tablist" aria-label="Redis 设计观察层">{(Object.keys(focusCopy) as Focus[]).map((key) => <button key={key} role="tab" aria-selected={focus === key} className={focus === key ? 'is-active' : ''} onClick={() => onFocus(key)}>{focusCopy[key].label}</button>)}</div>
      <div className={`redis-architecture-canvas focus-${focus}`}>
        <div className="redis-arch-layer client"><span>客户端</span><div><Icon name="terminal" size={18} /><strong>连接 · RESP 协议 · 命令</strong></div><small>发送命令并读取简单字符串、整数或批量数据</small></div>
        <div className="redis-arch-layer execution"><span>命令执行</span><div><Icon name="workflow" size={18} /><strong>解析 · 类型检查 · 依次执行</strong></div><small>单线程主循环避免命令执行被其他客户端插入</small></div>
        <div className="redis-arch-layer memory"><span>内存数据</span><div><Icon name="database" size={18} /><strong>键空间 · 过期字典 · 对象编码</strong></div><small>保存值、类型、编码、引用计数和 TTL</small></div>
        <div className="redis-arch-layer durability"><span>复制与持久化</span><div><Icon name="shield" size={18} /><strong>RDB · AOF · 主从 · Sentinel · Cluster</strong></div><small>支持恢复、副本、故障转移和容量扩展</small></div>
      </div>
      <div className="focus-explanation" key={focus}><span className="eyebrow">观察重点 · {focusCopy[focus].label}</span><h3>{focusCopy[focus].title}</h3><p>{focusCopy[focus].text}</p></div>
    </div>
  )
}

/** Redis 七章节总览；从一个键的读写解释内存模型、过期、持久化、复制与缓存边界。 */
export function RedisOverview({ onOpenModule }: { onOpenModule: (id: ModuleId) => void }) {
  const [focus, setFocus] = useState<Focus>('memory')
  return (
    <>
      <section className="hero agent-hero redis-hero" aria-labelledby="redis-hero-title">
        <div className="hero-kicker"><span>ROUND 08</span><i />机制优先学习法</div>
        <h1 id="redis-hero-title">Redis：不是记住 SET 和 GET，<br /><em>而是看懂一个键怎样在内存里诞生、过期、复制或被淘汰。</em></h1>
        <p className="hero-lead">从一次商品缓存读取出发，逐步拆开命令执行、内存对象、过期时间、RDB/AOF、主从复制与 Cluster。目标不是背数据结构的用法，而是缓存失效、延迟升高或节点故障时，知道状态在哪里变化。</p>
        <div className="hero-meta"><span><Icon name="play" size={14} />可切换键值轨迹</span><span><Icon name="database" size={14} />内存与过期实验</span><span><Icon name="terminal" size={14} />命令与观测证据</span><span><Icon name="layers" size={14} />{redisModules.length} 个深潜模块</span></div>
        <div className="hero-actions"><button className="hero-cta" onClick={() => document.getElementById('philosophy')?.scrollIntoView({ behavior: 'smooth' })}>从理念开始 <Icon name="arrow" size={17} /></button><button className="hero-path-cta" onClick={() => document.getElementById('redis-learning-path')?.scrollIntoView({ behavior: 'smooth' })}>查看最佳学习路径 <Icon name="database" size={16} /></button></div>
        <div className="hero-aside" aria-label="阅读顺序"><span className="aside-label">READING ORDER</span>{[['01', '键值', '数据怎样放进内存'], ['02', '机制', '怎样过期、恢复与复制'], ['03', '证据', '怎样验证与排障']].map(([number, title, text]) => <div key={number}><span>{number}</span><p><strong>{title}</strong><small>{text}</small></p></div>)}</div>
        <div className="hero-watermark agent-watermark" aria-hidden="true"><Icon name="database" size={230} /></div>
      </section>

      <div className="overview-primer"><RedisPrimer /></div>

      <section id="philosophy" data-section="1" className="learning-section">
        <SectionHeading number={1} title="理念" lead="先理解为什么需要快速访问可重建的数据，再学习键、值、命令或持久化。" />
        <div className="thesis-card"><span className="thesis-mark">“</span><p>Redis 把<strong>频繁使用的数据</strong>放进可快速访问的内存结构，让应用用少量简单操作完成缓存、计数、队列和协调。</p></div>
        <div className="two-column philosophy-grid">
          <article className="idea-card positive"><span className="card-label"><Icon name="check" size={16} />它要解决</span><h3>让高频、小型、可重建的数据避免每次访问都走慢速路径。</h3><p>数据库查询、远程 API 和复杂计算可能很慢。Redis 用内存键值、原子命令和可选过期时间，让应用先尝试快速路径，并在需要时回源重建。</p><div className="idea-result"><span>输入</span><strong>键与命令</strong><Icon name="arrow" size={15} /><span>产出</span><strong>低延迟内存状态</strong></div></article>
          <article className="idea-card negative"><span className="card-label"><Icon name="close" size={16} />它拒绝</span><h3>不承诺“内存快，所以所有业务都该放进 Redis”。</h3><p>内存容量有限，缓存会丢失，复制可能延迟，持久化也有窗口。把 Redis 当唯一事实来源时，必须重新设计一致性、备份和恢复。</p><div className="idea-result muted"><span>不是</span><strong>无限容量的内存硬盘</strong><span>不是</span><strong>自动保证强一致的数据库</strong></div></article>
        </div>
        <div className="counterintuitive"><div className="counter-icon"><Icon name="spark" size={21} /></div><div><strong>先记住一个反直觉事实</strong><p>GET 返回 nil 只说明缓存没有这个值，不说明数据库里也没有；TTL 到期和内存淘汰也都属于正常设计分支。</p></div><button onClick={() => document.getElementById('path')?.scrollIntoView({ behavior: 'smooth' })}>第 4 节看完整路径 <Icon name="arrow" size={15} /></button></div>
      </section>

      <section id="design" data-section="2" className="learning-section">
        <SectionHeading number={2} title="设计" lead="先建立客户端、命令执行、内存对象和持久化的分工，再把过期、复制与缓存放回同一张图。" />
        <div className="abstraction-grid agent-abstraction-grid">
          <article><span className="abstraction-number">A</span><Icon name="terminal" size={23} /><h3>键与命令</h3><p>客户端用协议发送命令，服务器按类型规则操作指定键。</p><small>回答“应用要求什么操作”</small></article>
          <article><span className="abstraction-number">B</span><Icon name="workflow" size={23} /><h3>命令执行</h3><p>主循环依次执行命令，单条命令不会被其他客户端插入。</p><small>回答“并发操作怎样保持原子边界”</small></article>
          <article><span className="abstraction-number">C</span><Icon name="database" size={23} /><h3>内存对象</h3><p>值携带类型、编码、引用计数和过期时间，实际占用由编码决定。</p><small>回答“数据怎样装进内存”</small></article>
          <article><span className="abstraction-number">D</span><Icon name="shield" size={23} /><h3>持久化与复制</h3><p>RDB、AOF 和主从传播分别提供快照、日志与数据副本。</p><small>回答“节点故障后怎样恢复”</small></article>
        </div>
        <div className="subsection-heading"><span>核心设计图</span><small>点击标签观察内存、生命周期和可用性三条机制线</small></div>
        <RedisArchitecture focus={focus} onFocus={setFocus} />
        <div className="subsection-heading knowledge-map-heading"><span>按需要选择要深入的知识</span><small>从键与命令一直深入到过期、复制、Cluster 与生产边界</small></div>
        <KnowledgeMap track="redis" onOpenModule={onOpenModule} />
        <LearningPath track="redis" onOpenModule={onOpenModule} />
        <div className="invariant-panel"><div className="invariant-title"><Icon name="shield" size={20} /><strong>不变量</strong><span>理解 Redis 时不能丢掉的约束</span></div><ol><li><span>01</span><p><strong>缓存值必须允许丢失或可从源重建。</strong>持久化和复制降低风险，但不改变业务对缓存的定位。</p></li><li><span>02</span><p><strong>单命令原子不等于多步业务原子。</strong>检查后写入、回源再回填仍需 Lua、锁或唯一约束协作。</p></li><li><span>03</span><p><strong>副本、持久化和分片解决不同问题。</strong>更多副本不自动增加总容量，分片也不自动解决热点键。</p></li></ol></div>
      </section>

      <section id="capabilities" data-section="3" className="learning-section">
        <SectionHeading number={3} title="能力地图" lead="先知道 Redis 由哪些相互配合的能力组成，每项都可进入对应深潜模块。" />
        <div className="capability-grid">{capabilities.map((capability) => <button key={capability.name} className="capability-card is-on-path" onClick={() => onOpenModule(capability.module)}><div className="capability-top"><span className="capability-icon"><Icon name={capability.icon} size={20} /></span><span className="capability-state path">可深潜</span></div><h3>{capability.name}</h3><p>{capability.sentence}</p><span className="capability-action">进入这一节<Icon name="arrow" size={14} /></span></button>)}</div>
        <p className="map-note"><Icon name="database" size={14} />Redis 的能力不是孤立命令；数据类型、过期、内存上限、持久化和复制共同决定一个键能否安全使用。</p>
      </section>

      <section id="path" data-section="4" className="learning-section path-section">
        <SectionHeading number={4} title="一条代表路径" />
        <div className="path-intent"><span>意图</span><p>从应用读取商品缓存开始，观察命中怎样直接返回；再切换未命中回填和 TTL/内存淘汰，比较缓存状态在哪里分叉。</p></div>
        <p className="environment-note">以下为教学模拟的确定性轨迹，不连接真实 Redis，也不执行真实命令；可执行命令会在各模块的“示例”章节给出。</p>
        <RedisLifecycleLab />
        <div className="path-summary"><Icon name="arrow" size={17} /><p><strong>一句话机制：</strong>应用围绕键发送命令，Redis 在内存对象中执行并返回结果；过期和淘汰决定键何时消失，持久化与复制决定节点故障后能恢复多少状态。</p></div>
      </section>

      <section id="cost" data-section="5" className="learning-section">
        <SectionHeading number={5} title="代价" lead="Redis 用内存和简单命令换来低延迟，也把容量、丢失窗口、热点和恢复成本留给使用者。" />
        <div className="cost-grid">
          <article><span className="cost-index">01</span><h3>内存快，但容量昂贵且有限</h3><p className="cost-because">换来远低于磁盘的访问延迟。</p><p>对象开销、碎片和副本都会放大内存需求。接近 maxmemory 时，写入可能触发淘汰，业务必须能承受缓存丢失。</p></article>
          <article><span className="cost-index">02</span><h3>单线程简单，但慢命令会阻塞</h3><p className="cost-because">换来单命令执行的原子性和可预测性。</p><p>大 key、复杂 Lua、长时间排序可能占用事件循环。异步删除和分片能缓解部分问题，却不能替代命令设计。</p></article>
          <article><span className="cost-index">03</span><h3>持久化可靠，但存在丢失窗口</h3><p className="cost-because">换来重启后的数据恢复能力。</p><p>RDB 可能丢失上次快照后的写入，AOF 的 everysec 策略也可能丢失约一秒；fork 和刷盘还会带来延迟与内存压力。</p></article>
          <article><span className="cost-index">04</span><h3>复制与分片增加系统复杂度</h3><p className="cost-because">换来故障转移和容量扩展。</p><p>异步复制可能读到旧值，Sentinel 可能误判，Cluster 的重定向和跨槽操作会改变客户端行为，热点键仍可能压垮单个节点。</p></article>
        </div>
        <div className="misread-panel"><div className="misread-heading"><Icon name="spark" size={20} /><strong>常见看错</strong><span>容易混为一谈的概念，在这里分清</span></div><div className="misread-list"><div><span>TTL 到期</span><Icon name="chevron" size={14} /><span>内存淘汰</span><p>前者是键达到失效时间，后者是内存达到上限后按策略牺牲对象；触发原因和证据不同。</p></div><div><span>RDB</span><Icon name="chevron" size={14} /><span>AOF</span><p>RDB 是时间点快照，AOF 是写命令日志；恢复粒度、文件体积和故障窗口不同。</p></div><div><span>Sentinel</span><Icon name="chevron" size={14} /><span>Cluster</span><p>Sentinel 管理一组主从的故障转移，Cluster 用哈希槽分片；两者可以配合，但不是同一层。</p></div></div></div>
      </section>

      <section id="example" data-section="6" className="learning-section">
        <SectionHeading number={6} title="示例" lead="只拆一次缓存回填中最关键的竞争：两个请求同时未命中时，谁该查数据库、谁该等待。" />
        <MechanismDiagram diagram={{ kind: 'flow', title: '缓存未命中的并发竞争', caption: 'GET nil 只证明当前没有值；若多个请求同时回源，数据库会承受重复查询，还可能用不同结果覆盖缓存。', items: [
          { title: '请求 A 未命中', detail: 'A 查询源数据库并准备回填；此时 B 也可能看到 nil。', tag: 'cache miss', tone: 'blue' },
          { title: '请求 B 同时回源', detail: '没有互斥时，两个请求重复访问数据库，放大瞬时压力。', tag: 'race', tone: 'orange' },
          { title: '互斥键限制回填', detail: '一个请求用 SET NX 取得短期互斥键，其他请求等待或稍后重试。', tag: 'lock', tone: 'green' },
          { title: '写回并释放', detail: '回填成功后删除互斥键；锁必须有过期时间，避免持有者崩溃造成永久阻塞。', tag: 'refill', tone: 'muted' },
        ], footnote: '互斥键只能保护回填竞争，不能替代数据库唯一约束，也不能证明缓存值永远不会过期。' }} />
        <div className="example-panel agent-trace-example"><div className="agent-trace-plain"><div className="agent-trace-plain-head"><span><Icon name="target" size={17} /></span><div><strong>先看结论：两个请求都看到 nil，不代表它们都应该查数据库</strong><small>以下为教学模拟状态，不对应真实 Redis</small></div></div><div className="agent-trace-facts"><div><span>请求 A</span><strong>lock owner</strong><small>负责回源</small></div><div><span>请求 B</span><strong>waiting</strong><small>短暂等待后重试</small></div><div><span>数据库</span><strong>1 query</strong><small>避免重复回填</small></div><div><span>互斥键</span><strong>TTL 3s</strong><small>崩溃也能自动释放</small></div></div></div><div className="packet-trace"><div className="trace-head"><span>可观察证据</span><small>教学模拟状态</small></div>{[['01', 'cache.get', 'nil', '两个请求都发现未命中'], ['02', 'lock.set_nx', 'A=OK', 'A 取得短期互斥键'], ['03', 'origin.query', 'one', '只有 A 查询源数据库'], ['04', 'cache.setex', 'OK', 'A 回填后删除互斥键']].map(([number, title, code, text], index) => <div className="trace-step" key={number}><span className="trace-number">{number}</span><div><strong>{title}</strong><p>{text}</p></div><code>{code}</code>{index < 3 && <i className="trace-connector" />}</div>)}</div></div>
        <div className="example-note"><Icon name="shield" size={18} /><p><strong>先确定缓存语义，再选择工具。</strong>可重建缓存优先处理穿透和回填竞争；唯一扣减等业务状态仍需要数据库事务或可验证的原子方案，不能只靠一个缓存锁。</p></div>
      </section>

      <section id="boundary" data-section="7" className="learning-section">
        <SectionHeading number={7} title="边界" lead="知道 Redis 机制解决了什么，才知道哪些问题仍需要应用设计、监控体系或人工流程。" />
        <div className="boundary-grid"><article className="boundary-yes"><span className="card-label"><Icon name="check" size={16} />这条设计挡住了</span><ul><li>高频数据每次都要走慢速存储</li><li>简单计数和去重需要应用自行加锁</li><li>单条命令执行被其他客户端插入</li><li>节点故障后完全没有数据副本</li><li>单主节点容量无法继续扩展</li></ul></article><article className="boundary-no"><span className="card-label"><Icon name="close" size={16} />这条设计没挡住</span><ul><li>缓存与源数据库长期不一致</li><li>大 key 或慢命令阻塞整个实例</li><li>错误锁策略导致业务重复执行</li><li>密码泄露、命令暴露和公网访问</li><li>热点键、内存碎片和容量失控</li></ul></article></div>
        <div className="stop-card"><div className="stop-top"><span><Icon name="check" size={17} />Redis 全景已展开</span><small>{redisModules.length} 个依赖模块 · 完整状态与示例</small></div><h3>不止记住“五种数据类型”，而是看懂键值怎样进入内存、怎样过期和淘汰、怎样持久化与复制，以及缓存失效时该找哪层证据。</h3><p>每个模块都包含理念、设计、诞生动机、核心抽象、完整执行状态、可复现示例、代价与边界。</p><div className="stop-footer"><span>Redis 依赖图</span><strong>{redisModules.length} / {redisModules.length} 模块可用</strong><span>九条技术轨道均可独立深潜</span></div></div>
      </section>
      <footer className="page-footer"><div><Icon name="database" size={22} /><span>心智实验室</span></div><p>不是记住更多命令，而是看清每一个键背后的内存状态、生命周期与证据。</p><span>ROUND 08 / REDIS</span></footer>
    </>
  )
}
