import { useState } from 'react'
import { KnowledgeMap } from './KnowledgeMap'
import { LearningPath } from './LearningPath'
import { mysqlModules } from './knowledge'
import type { ModuleId } from './knowledgeTypes'
import { Icon, type IconName } from './Icons'
import { MechanismDiagram } from './MechanismDiagram'
import { MySQLQueryLab } from './MySQLQueryLab'
import { SectionHeading } from './SectionHeading'
import { MysqlPrimer } from './TopicPrimer'

const capabilities: { name: string; sentence: string; icon: IconName; module: ModuleId }[] = [
  { name: '连接与语句', sentence: '看懂客户端怎样认证、发送 SQL，并接收列定义与结果行。', icon: 'terminal', module: 'mysql-client-protocol' },
  { name: '表与类型', sentence: '理解表、行、列、主键和数据类型怎样约束可保存的数据。', icon: 'layers', module: 'mysql-schema-types' },
  { name: '存储与索引', sentence: '跟踪 InnoDB 怎样用页、聚簇索引和 B+ 树定位记录。', icon: 'database', module: 'mysql-innodb-storage' },
  { name: '事务与并发', sentence: '用提交、回滚、版本链和锁解释并发读写的一致性。', icon: 'workflow', module: 'mysql-transactions' },
  { name: '日志与恢复', sentence: '分清 redo、undo 与 binlog，并用它们解释崩溃恢复和复制。', icon: 'shield', module: 'mysql-redo-undo' },
  { name: '查询优化', sentence: '从执行计划和实际扫描行数判断查询为什么慢。', icon: 'chart', module: 'mysql-query-optimizer' },
  { name: '备份与复制', sentence: '理解备份、时间点恢复、主从复制和数据延迟的边界。', icon: 'network', module: 'mysql-replication' },
  { name: '安全与容量', sentence: '用最小权限、连接管理和性能证据保护数据库。', icon: 'target', module: 'mysql-security' },
]

const focusCopy = {
  query: { label: '查询', title: '先理解语句，再判断服务器会选择哪条路径', text: '同一条 SQL 可以有全表扫描、索引范围或联合索引等多种执行方式。优化器比较成本，EXPLAIN 与真实扫描量帮助我们验证，而不是凭感觉猜。' },
  storage: { label: '存储', title: '表不是一行行文本，索引也不是额外名单', text: 'InnoDB 以页和 B+ 树组织数据，主键决定记录的物理组织方式。二级索引先找到主键，再回到聚簇索引取得完整行，这个过程叫回表。' },
  transaction: { label: '事务', title: '正确结果、并发一致性和崩溃恢复是三件事', text: '事务用原子性保证一组操作一起成功或失败；隔离级别决定并发时能看到什么；redo 与 undo 分别支持恢复和回滚，binlog 服务归档与复制。' },
}

type Focus = keyof typeof focusCopy

function MysqlArchitecture({ focus, onFocus }: { focus: Focus; onFocus: (value: Focus) => void }) {
  return (
    <div className="architecture-panel mysql-architecture">
      <div className="focus-tabs" role="tablist" aria-label="MySQL 设计观察层">{(Object.keys(focusCopy) as Focus[]).map((key) => <button key={key} role="tab" aria-selected={focus === key} className={focus === key ? 'is-active' : ''} onClick={() => onFocus(key)}>{focusCopy[key].label}</button>)}</div>
      <div className={`mysql-architecture-canvas focus-${focus}`}>
        <div className="mysql-arch-layer sql"><span>应用与 SQL</span><div><Icon name="terminal" size={18} /><strong>连接 · 解析 · 权限 · 结果集</strong></div><small>客户端发送语句，服务器返回列定义与行</small></div>
        <div className="mysql-arch-layer execution"><span>执行层</span><div><Icon name="workflow" size={18} /><strong>优化器 · 执行器 · 锁</strong></div><small>选择访问路径，维护事务和并发状态</small></div>
        <div className="mysql-arch-layer storage"><span>存储引擎层</span><div><Icon name="database" size={18} /><strong>InnoDB · 页 · B+ 树 · 缓冲池</strong></div><small>按主键和索引读取、修改与缓存数据页</small></div>
        <div className="mysql-arch-layer logs"><span>日志与文件</span><div><Icon name="shield" size={18} /><strong>redo · undo · binlog · 数据文件</strong></div><small>支持回滚、崩溃恢复、归档和复制</small></div>
      </div>
      <div className="focus-explanation" key={focus}><span className="eyebrow">观察重点 · {focusCopy[focus].label}</span><h3>{focusCopy[focus].title}</h3><p>{focusCopy[focus].text}</p></div>
    </div>
  )
}

/** MySQL 七章节总览；从一条 SQL 的旅程解释关系数据库、存储引擎、事务与恢复。 */
export function MySQLOverview({ onOpenModule }: { onOpenModule: (id: ModuleId) => void }) {
  const [focus, setFocus] = useState<Focus>('query')
  return (
    <>
      <section className="hero agent-hero mysql-hero" aria-labelledby="mysql-hero-title">
        <div className="hero-kicker"><span>ROUND 07</span><i />机制优先学习法</div>
        <h1 id="mysql-hero-title">MySQL：不是记住 SQL 语法，<br /><em>而是看懂一条语句怎样被解析、执行、提交并恢复。</em></h1>
        <p className="hero-lead">从一次商品查询出发，逐步拆开连接认证、SQL 解析、执行计划、InnoDB 索引、事务版本和日志。目标不是背命令，而是查询变慢、并发出错或服务重启时，知道该取哪一层证据。</p>
        <div className="hero-meta"><span><Icon name="play" size={14} />可切换查询轨迹</span><span><Icon name="database" size={14} />存储与索引实验</span><span><Icon name="terminal" size={14} />命令与执行证据</span><span><Icon name="layers" size={14} />{mysqlModules.length} 个深潜模块</span></div>
        <div className="hero-actions"><button className="hero-cta" onClick={() => document.getElementById('philosophy')?.scrollIntoView({ behavior: 'smooth' })}>从理念开始 <Icon name="arrow" size={17} /></button><button className="hero-path-cta" onClick={() => document.getElementById('mysql-learning-path')?.scrollIntoView({ behavior: 'smooth' })}>查看最佳学习路径 <Icon name="database" size={16} /></button></div>
        <div className="hero-aside" aria-label="阅读顺序"><span className="aside-label">READING ORDER</span>{[['01', '语句', '数据库要做什么'], ['02', '机制', '怎样读、写与保持一致'], ['03', '证据', '怎样验证与排障']].map(([number, title, text]) => <div key={number}><span>{number}</span><p><strong>{title}</strong><small>{text}</small></p></div>)}</div>
        <div className="hero-watermark agent-watermark" aria-hidden="true"><Icon name="database" size={230} /></div>
      </section>

      <div className="overview-primer"><MysqlPrimer /></div>

      <section id="philosophy" data-section="1" className="learning-section">
        <SectionHeading number={1} title="理念" lead="先理解为什么需要长期保存结构化数据，再学习表、SQL、索引或事务。" />
        <div className="thesis-card"><span className="thesis-mark">“</span><p>MySQL 把<strong>业务规则、并发访问和故障恢复</strong>放在同一套关系数据库机制中，让应用不必自己管理每一行数据怎样落盘。</p></div>
        <div className="two-column philosophy-grid">
          <article className="idea-card positive"><span className="card-label"><Icon name="check" size={16} />它要解决</span><h3>在多用户、多请求和机器故障下，仍然保存可查询、可关联的数据。</h3><p>订单、账户和库存必须长期存在，并能按条件查询。数据库通过表结构、约束、事务和日志，把“数据正确”从应用记忆变成可验证的系统状态。</p><div className="idea-result"><span>输入</span><strong>SQL 与业务数据</strong><Icon name="arrow" size={15} /><span>产出</span><strong>一致且可恢复的数据</strong></div></article>
          <article className="idea-card negative"><span className="card-label"><Icon name="close" size={16} />它拒绝</span><h3>不承诺“SQL 写得对，数据库就一定快、一定不会丢数据”。</h3><p>索引可能选错，长事务可能拖住版本清理，备份可能从未恢复验证，主从复制也可能延迟。正确性、性能和可用性分别需要配置、证据与演练。</p><div className="idea-result muted"><span>不是</span><strong>一张在线 Excel 表</strong><span>不是</span><strong>永远不会出错的文件</strong></div></article>
        </div>
        <div className="counterintuitive"><div className="counter-icon"><Icon name="spark" size={21} /></div><div><strong>先记住一个反直觉事实</strong><p>SELECT 返回 50 行，不代表只读了 50 行；事务提交成功，也不代表所有副本和备份已经拥有同样的数据。</p></div><button onClick={() => document.getElementById('path')?.scrollIntoView({ behavior: 'smooth' })}>第 4 节看完整路径 <Icon name="arrow" size={15} /></button></div>
      </section>

      <section id="design" data-section="2" className="learning-section">
        <SectionHeading number={2} title="设计" lead="先建立 SQL、执行层、存储引擎和日志的分工，再把查询、事务与恢复放回同一张图。" />
        <div className="abstraction-grid agent-abstraction-grid">
          <article><span className="abstraction-number">A</span><Icon name="terminal" size={23} /><h3>连接与 SQL</h3><p>客户端在连接中发送语句，服务器解析、鉴权并返回结果集。</p><small>回答“谁要求什么数据”</small></article>
          <article><span className="abstraction-number">B</span><Icon name="workflow" size={23} /><h3>执行计划</h3><p>优化器比较扫描、索引、连接和排序成本，选择执行路径。</p><small>回答“怎样取得数据”</small></article>
          <article><span className="abstraction-number">C</span><Icon name="database" size={23} /><h3>存储引擎</h3><p>InnoDB 用页、索引、缓冲池和锁管理记录的读写。</p><small>回答“数据怎样组织”</small></article>
          <article><span className="abstraction-number">D</span><Icon name="shield" size={23} /><h3>事务与日志</h3><p>提交、回滚、版本和重做日志共同维护一致性与可恢复性。</p><small>回答“出错后怎样回到已知状态”</small></article>
        </div>
        <div className="subsection-heading"><span>核心设计图</span><small>点击标签观察查询、存储和事务三条机制线</small></div>
        <MysqlArchitecture focus={focus} onFocus={setFocus} />
        <div className="subsection-heading knowledge-map-heading"><span>按需要选择要深入的知识</span><small>从客户端与 SQL 一直深入到索引、日志、复制与生产边界</small></div>
        <KnowledgeMap track="mysql" onOpenModule={onOpenModule} />
        <LearningPath track="mysql" onOpenModule={onOpenModule} />
        <div className="invariant-panel"><div className="invariant-title"><Icon name="shield" size={20} /><strong>不变量</strong><span>理解 MySQL 时不能丢掉的约束</span></div><ol><li><span>01</span><p><strong>数据文件、redo 与 binlog 各司其职。</strong>数据页保存当前记录，redo 支持崩溃恢复，binlog 支持归档与复制。</p></li><li><span>02</span><p><strong>结果正确不等于执行高效。</strong>返回行数、扫描行数和读取页数是不同指标。</p></li><li><span>03</span><p><strong>并发可见性由事务状态决定。</strong>提交、回滚、隔离级别和一致性快照不能混成一个“有没有锁”。</p></li></ol></div>
      </section>

      <section id="capabilities" data-section="3" className="learning-section">
        <SectionHeading number={3} title="能力地图" lead="先知道 MySQL 由哪些相互配合的能力组成，每项都可进入对应深潜模块。" />
        <div className="capability-grid">{capabilities.map((capability) => <button key={capability.name} className="capability-card is-on-path" onClick={() => onOpenModule(capability.module)}><div className="capability-top"><span className="capability-icon"><Icon name={capability.icon} size={20} /></span><span className="capability-state path">可深潜</span></div><h3>{capability.name}</h3><p>{capability.sentence}</p><span className="capability-action">进入这一节<Icon name="arrow" size={14} /></span></button>)}</div>
        <p className="map-note"><Icon name="database" size={14} />MySQL 的能力不是孤立配置项；SQL、索引、事务、日志和复制共同决定一次读写能否正确完成。</p>
      </section>

      <section id="path" data-section="4" className="learning-section path-section">
        <SectionHeading number={4} title="一条代表路径" />
        <div className="path-intent"><span>意图</span><p>从应用发送 SELECT 开始，观察服务器怎样解析、选择索引、读取记录并返回结果；再切换事务提交与慢查询，比较状态在哪里分叉。</p></div>
        <p className="environment-note">以下为教学模拟的确定性轨迹，不连接真实数据库，也不执行真实 SQL；可执行命令会在各模块的“示例”章节给出。</p>
        <MySQLQueryLab />
        <div className="path-summary"><Icon name="arrow" size={17} /><p><strong>一句话机制：</strong>SQL 经过解析和优化进入存储引擎，索引减少读取范围，事务与日志保证并发一致和故障恢复；排障就是确认问题位于语句、计划、数据页还是日志链路。</p></div>
      </section>

      <section id="cost" data-section="5" className="learning-section">
        <SectionHeading number={5} title="代价" lead="MySQL 用结构化约束、事务和日志换来可靠数据，也把索引、锁、复制与运维成本留给使用者。" />
        <div className="cost-grid">
          <article><span className="cost-index">01</span><h3>索引加快读取，也增加写入成本</h3><p className="cost-because">换来更小的扫描范围和更稳定的查询延迟。</p><p>每个索引都要随插入、更新和删除维护，并占用内存与磁盘。过多索引会放大写入、复制和恢复成本。</p></article>
          <article><span className="cost-index">02</span><h3>强一致需要锁与版本</h3><p className="cost-because">换来并发时的原子性和可预测可见性。</p><p>锁等待会降低吞吐，旧版本会占用 undo 空间。隔离级别越高，往往需要承担更多并发限制或版本维护成本。</p></article>
          <article><span className="cost-index">03</span><h3>日志可靠但刷新不是免费</h3><p className="cost-because">换来崩溃恢复、归档与复制能力。</p><p>更频繁的日志落盘提高持久性保证，也可能增加提交延迟。配置必须结合业务能接受的数据损失窗口。</p></article>
          <article><span className="cost-index">04</span><h3>高可用不等于零延迟</h3><p className="cost-because">换来节点故障时的服务连续性。</p><p>异步复制可能丢数据，半同步也可能在等待超时后降级；主从延迟还会让读请求看到旧状态。</p></article>
        </div>
        <div className="misread-panel"><div className="misread-heading"><Icon name="spark" size={20} /><strong>常见看错</strong><span>容易混为一谈的概念，在这里分清</span></div><div className="misread-list"><div><span>返回 50 行</span><Icon name="chevron" size={14} /><span>只读 50 行</span><p>LIMIT 限制最终结果，不代表优化器不会先扫描大量候选或执行排序。</p></div><div><span>redo</span><Icon name="chevron" size={14} /><span>binlog</span><p>redo 属于 InnoDB 的崩溃恢复机制，binlog 属于 server 层的归档与复制日志，两者不能替代。</p></div><div><span>主从一致</span><Icon name="chevron" size={14} /><span>所有请求立即一致</span><p>复制是异步传播状态的过程；是否等待副本、如何路由读请求决定业务看到的延迟。</p></div></div></div>
      </section>

      <section id="example" data-section="6" className="learning-section">
        <SectionHeading number={6} title="示例" lead="只拆一次事务提交中最关键的证据：旧版本、重做日志和复制日志为什么缺一不可。" />
        <MechanismDiagram diagram={{ kind: 'flow', title: '一次事务提交的三类日志', caption: 'undo 让事务可以回滚，redo 让 InnoDB 可以恢复页修改，binlog 让状态可以归档并传到副本。', items: [
          { title: 'undo 保存旧版本', detail: '更新前保留旧值，支持 rollback 和一致性读；长事务会延长旧版本保留时间。', tag: 'undo', tone: 'blue' },
          { title: 'redo 记录页修改', detail: '先持久化“页发生了什么”，崩溃后重新执行，避免每次修改都立刻随机写数据页。', tag: 'redo', tone: 'orange' },
          { title: 'binlog 记录逻辑变更', detail: 'server 层记录行事件或语句事件，用于归档、时间点恢复和主从复制。', tag: 'binlog', tone: 'green' },
          { title: '提交形成边界', detail: '事务状态、日志持久化要求和锁释放共同决定其他会话何时看到新值。', tag: 'commit', tone: 'muted' },
        ], footnote: '三条日志位于不同层、解决不同问题；配置和复制方式决定它们之间如何协调。' }} />
        <div className="example-panel agent-trace-example"><div className="agent-trace-plain"><div className="agent-trace-plain-head"><span><Icon name="target" size={17} /></span><div><strong>先看结论：提交成功，但备份与副本仍需独立验证</strong><small>以下为教学模拟状态，不对应真实数据库</small></div></div><div className="agent-trace-facts"><div><span>事务</span><strong>committed</strong><small>两个账户同时变化</small></div><div><span>redo</span><strong>persisted</strong><small>支持本机崩溃恢复</small></div><div><span>副本</span><strong>lagging</strong><small>可能仍是旧余额</small></div><div><span>备份</span><strong>schedule only</strong><small>尚未证明可恢复</small></div></div></div><div className="packet-trace"><div className="trace-head"><span>可观察证据</span><small>教学模拟状态</small></div>{[['01', 'transaction.commit', 'success', '本地事务已提交并释放记录锁'], ['02', 'innodb.redo', 'persisted', '日志位置推进，崩溃恢复有依据'], ['03', 'replica.applied', 'behind', '复制线程尚未应用该事务'], ['04', 'backup.restore', 'untested', '备份存在不等于恢复成功']].map(([number, title, code, text], index) => <div className="trace-step" key={number}><span className="trace-number">{number}</span><div><strong>{title}</strong><p>{text}</p></div><code>{code}</code>{index < 3 && <i className="trace-connector" />}</div>)}</div></div>
        <div className="example-note"><Icon name="shield" size={18} /><p><strong>先确定问题层，再选择工具。</strong>查询慢看执行计划和扫描量；并发异常看事务、锁与版本；重启异常看 redo 和恢复日志；副本异常看复制状态、延迟与 binlog 位置。</p></div>
      </section>

      <section id="boundary" data-section="7" className="learning-section">
        <SectionHeading number={7} title="边界" lead="知道数据库机制解决了什么，才知道哪些问题仍需要应用设计、监控体系或人工流程。" />
        <div className="boundary-grid"><article className="boundary-yes"><span className="card-label"><Icon name="check" size={16} />这条设计挡住了</span><ul><li>多用户同时写入导致数据互相覆盖</li><li>进程崩溃后数据页处于半写状态</li><li>应用必须自己维护复杂索引与日志格式</li><li>缺少统一约束导致大量非法数据</li><li>无法查询历史状态和恢复已知时间点</li></ul></article><article className="boundary-no"><span className="card-label"><Icon name="close" size={16} />这条设计没挡住</span><ul><li>应用把错误业务规则写进数据库</li><li>错误 SQL 造成锁等待或资源耗尽</li><li>备份从未恢复验证</li><li>弱密码、过宽权限或公网暴露</li><li>容量增长超过磁盘、连接和复制上限</li></ul></article></div>
        <div className="stop-card"><div className="stop-top"><span><Icon name="check" size={17} />MySQL 全景已展开</span><small>{mysqlModules.length} 个依赖模块 · 完整状态与示例</small></div><h3>不止记住“表、索引、事务”，而是看懂一条 SQL 怎样变成结果、并发状态怎样保持一致、日志怎样支持恢复，以及出错后该找哪层证据。</h3><p>每个模块都包含理念、设计、诞生动机、核心抽象、完整执行状态、可复现示例、代价与边界。</p><div className="stop-footer"><span>MySQL 依赖图</span><strong>{mysqlModules.length} / {mysqlModules.length} 模块可用</strong><span>九条技术轨道均可独立深潜</span></div></div>
      </section>
      <footer className="page-footer"><div><Icon name="database" size={22} /><span>心智实验室</span></div><p>不是记住更多 SQL，而是看清每一次读写背后的计划、状态、日志与证据。</p><span>ROUND 07 / MYSQL</span></footer>
    </>
  )
}
