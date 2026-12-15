import { useEffect, useState } from 'react'
import { Icon } from './Icons'

type QueryNodeId = 'client' | 'parser' | 'optimizer' | 'storage' | 'logs'

type QueryStep = {
  id: string
  label: string
  title: string
  text: string
  node: QueryNodeId
  layer: string
  input: string
  output: string
  state: string
  evidence: string
}

type QueryScenario = {
  id: string
  label: string
  title: string
  sql: string
  goal: string
  outcome: string
  warning?: boolean
  steps: QueryStep[]
}

const nodes: { id: QueryNodeId; label: string; detail: string; icon: 'terminal' | 'layers' | 'workflow' | 'database' | 'shield' }[] = [
  { id: 'client', label: '应用客户端', detail: '发送 SQL 并接收结果', icon: 'terminal' },
  { id: 'parser', label: '解析与校验', detail: '理解语句和访问权限', icon: 'layers' },
  { id: 'optimizer', label: '优化器', detail: '比较可执行的访问路径', icon: 'workflow' },
  { id: 'storage', label: 'InnoDB 存储', detail: '按索引或表读取记录', icon: 'database' },
  { id: 'logs', label: '日志与提交', detail: '记录恢复和复制证据', icon: 'shield' },
]

const scenarios: QueryScenario[] = [
  {
    id: 'indexed',
    label: '索引命中查询',
    title: '一条 SELECT 怎样变成有限行结果',
    sql: "SELECT id, amount FROM orders WHERE user_id = 42 ORDER BY id LIMIT 20;",
    goal: '教学数据集中在索引页中，优化器选择 user_id 索引，避免扫描整张订单表。',
    outcome: '语句经过解析、权限检查和执行计划选择，只读取目标索引范围，最终返回最多 20 行。',
    steps: [
      { id: 'send', label: '发送语句', title: '客户端发送的是文本协议中的 SQL', text: '应用通过连接发送 SQL 文本和当前数据库名。服务器先要知道“查询哪张表、需要哪些列”，此时还没有决定怎样读取。', node: 'client', layer: 'MySQL 客户端协议', input: 'SQL 文本 + database=shop', output: 'COM_QUERY', state: '等待服务器处理', evidence: '连接中的查询文本、耗时和返回行数。' },
      { id: 'parse', label: '解析与授权', title: '先确认语句合法且账号有权读取', text: '服务器解析 SQL 结构，检查表、列和账号权限。语法正确不代表能执行；权限失败会在读取业务数据前被拒绝。', node: 'parser', layer: '解析器 / 权限检查', input: 'orders(user_id,id,amount)', output: '可执行语法树', state: 'SELECT 权限通过', evidence: '错误码、当前用户和授权范围。' },
      { id: 'plan', label: '选择执行计划', title: '优化器比较全表扫描与索引范围', text: '优化器估计行数、页读取成本和排序成本。这里 user_id 索引把候选缩小到少量记录，id 又提供稳定顺序，因此选择索引范围访问。', node: 'optimizer', layer: '查询优化器', input: 'user_id=42 + LIMIT 20', output: 'range scan', state: '预计行数 18', evidence: 'EXPLAIN 的 type、key、rows 和 Extra。' },
      { id: 'read', label: '读取索引与记录', title: '索引先定位主键，再取完整记录', text: '二级索引叶子保存 user_id 和主键 id。InnoDB 按主键回表取得 amount；若目标页已在缓冲池，就减少磁盘读取。', node: 'storage', layer: 'B+ 树 / 缓冲池', input: 'idx_user_id(42)', output: '18 条候选记录', state: '逻辑读 18 行', evidence: 'Handler_read_next、缓冲池命中与磁盘读取。' },
      { id: 'return', label: '返回结果集', title: '限制和排序在返回前完成', text: '执行器在需要时排序并应用 LIMIT，随后按结果集协议发送列定义和行。客户端收到 20 这个上限，不代表一定存在 20 行。', node: 'client', layer: '结果集协议', input: '18 行候选', output: '18 行结果', state: '查询完成', evidence: '返回行数、列类型和总耗时。' },
    ],
  },
  {
    id: 'transaction',
    label: '事务提交',
    title: '两次余额更新为什么必须一起成功',
    sql: 'BEGIN; UPDATE accounts SET balance=balance-100 WHERE id=1; UPDATE accounts SET balance=balance+100 WHERE id=2; COMMIT;',
    goal: '把账户 1 的 100 元转给账户 2；任意一步失败都回滚，提交后其他会话才看到完整变化。',
    outcome: 'undo 支持回滚，redo 支持崩溃恢复，binlog 支持归档与复制；三者职责不同，不能互相替代。',
    steps: [
      { id: 'begin', label: '开启事务', title: '先建立一致性视图和事务边界', text: 'BEGIN 不是立刻锁住所有表，而是开始一个事务上下文。后续语句产生的旧版本由 undo 保留，直到不再需要。', node: 'client', layer: '事务开始', input: 'BEGIN', output: '事务 9001', state: 'active', evidence: '事务标识、隔离级别和状态。' },
      { id: 'lock', label: '锁定记录', title: '写入需要先获得记录锁', text: '更新主键 1 和 2 时，InnoDB 对相关记录加锁。锁保护的是索引记录，不只是肉眼看到的整行文本。', node: 'storage', layer: '锁管理器', input: 'UPDATE accounts id=1,2', output: 'record locks', state: '两个账户被本事务锁定', evidence: '锁等待、持有者和事务 ID。' },
      { id: 'undo', label: '保存旧值', title: '修改前先保留可回滚版本', text: '账户 1 的旧余额和账户 2 的旧余额写入 undo。 rollback 或并发一致性读需要旧版本时，服务器可以重建变化前的数据。', node: 'logs', layer: 'undo log', input: '旧余额 1000 / 200', output: 'undo 版本链', state: '旧版本可回滚', evidence: '事务回滚结果和长事务持有的旧版本。' },
      { id: 'redo', label: '写入重做日志', title: '先把修改意图写成可恢复证据', text: '数据页不能每次随机写盘。InnoDB 先写 redo，记录“哪个页发生了什么修改”，从而支持崩溃后重新执行。', node: 'logs', layer: 'redo log', input: '页修改', output: 'redo 记录', state: '日志先于数据页落盘', evidence: 'LSN、日志写入位置和崩溃恢复过程。' },
      { id: 'binlog', label: '记录二进制日志', title: 'server 层同时记录语句级或行级变更', text: 'binlog 面向归档、时间点恢复和主从复制。它与 InnoDB 的 redo 位于不同层，记录格式和用途也不同。', node: 'logs', layer: 'binary log', input: '事务内变更', output: 'Rows 事件', state: '等待组提交', evidence: 'binlog 文件名、位置和 GTID。' },
      { id: 'commit', label: '提交并释放锁', title: '提交后，新读取才能看到完整变化', text: 'COMMIT 让 redo 达到持久化要求，事务进入已提交状态，随后释放记录锁。其他会话的新读取才能看到完整的新余额。', node: 'client', layer: '提交完成', input: '900 / 300', output: '事务成功', state: '两个账户同时变化', evidence: '新事务读到新值、旧快照仍可读旧值。' },
    ],
  },
  {
    id: 'fullscan',
    label: '慢查询诊断',
    title: '查询正确但扫描太多行时，证据指向哪里',
    sql: "SELECT id FROM orders WHERE status = 'PAID' ORDER BY created_at LIMIT 50;",
    goal: 'orders 有 100 万行，status 只有少量不同值，created_at 也没有合适索引。',
    outcome: '优化器可能选择全表扫描和额外排序；应先看执行计划与实际扫描行数，再决定索引，而不是盲目加索引。',
    warning: true,
    steps: [
      { id: 'request', label: '收到慢查询', title: '应用只看到“等了很久”', text: 'SQL 仍然返回正确结果，但扫描了大量无关记录。耗时是现象，必须继续取得执行计划和扫描量证据。', node: 'client', layer: '应用观察', input: '查询耗时 2.4s', output: '结果 50 行', state: '正确但缓慢', evidence: '慢查询日志、总耗时和返回行数。' },
      { id: 'explain', label: '查看执行计划', title: '先确认实际选了哪条访问路径', text: 'EXPLAIN 展示优化器估计的计划：访问类型、使用的索引、预计行数、是否排序和是否使用临时表。', node: 'optimizer', layer: 'EXPLAIN', input: 'status=PAID ORDER BY created_at', output: 'ALL + filesort', state: '预计扫描 1000000 行', evidence: 'type=ALL、key=NULL、rows≈1000000。' },
      { id: 'scan', label: '扫描聚簇索引', title: '主键顺序不自动等于业务排序顺序', text: 'InnoDB 按主键组织表数据，created_at 与主键顺序不一致，因此不能靠主键顺序直接满足 ORDER BY。', node: 'storage', layer: '聚簇索引', input: '100 万行记录', output: '全部候选', state: '大量逻辑读', evidence: 'Handler_read_rnd_next 与磁盘页读取。' },
      { id: 'sort', label: '排序并限制', title: 'LIMIT 不能消除前面的扫描成本', text: '数据库需要找到所有 PAID 记录并按 created_at 排序，最后才取 50 行。返回少不等于读取少。', node: 'storage', layer: '排序 / LIMIT', input: '全部 PAID 记录', output: '前 50 行', state: 'filesort', evidence: 'Created_tmp_tables、Sort_rows 和排序模式。' },
      { id: 'fix', label: '用证据决定索引', title: '索引要同时服务过滤与排序', text: '(status, created_at, id) 这类联合索引可能同时定位 PAID 范围并按时间读取。创建后仍需比较写入成本和真实执行计划。', node: 'optimizer', layer: '联合索引验证', input: 'status + created_at + id', output: 'range + 有序读取', state: '预计扫描降至 50', evidence: 'EXPLAIN ANALYZE 的实际行数、耗时和索引大小。' },
    ],
  },
]

/** MySQL 查询实验室：用确定性轨迹展示 SQL 解析、执行计划、事务日志和慢查询诊断。 */
export function MySQLQueryLab() {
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
    <div className="network-lab mysql-query-lab">
      <div className="network-lab-toolbar">
        <div><span className="eyebrow">教学模拟 · 确定性查询轨迹</span><strong>观察一条 SQL 从文本变成数据库内部状态</strong></div>
        <div className="network-scenario-tabs" role="tablist" aria-label="MySQL 示例场景">
          {scenarios.map((item) => <button key={item.id} role="tab" aria-selected={scenarioId === item.id} className={scenarioId === item.id ? 'is-active' : ''} onClick={() => { setScenarioId(item.id); setStep(0); setPlaying(false) }}>{item.label}</button>)}
        </div>
      </div>

      <div className="network-goal-card"><span><Icon name="database" size={18} /></span><div><small>本次语句</small><strong>{scenario.title}</strong><code>{scenario.sql}</code><p>{scenario.goal}</p></div></div>

      <div className="network-path" aria-label="MySQL 处理阶段">
        {nodes.map((node, index) => {
          const active = current.node === node.id
          const passed = scenario.steps.slice(0, step).some((item) => item.node === node.id)
          return <div className="network-path-segment" key={node.id}><div className={`network-path-node${active ? ' is-active' : ''}${passed ? ' is-past' : ''}`}><span><Icon name={node.icon} size={19} /></span><strong>{node.label}</strong><small>{node.detail}</small></div>{index < nodes.length - 1 && <i className={passed || active ? 'is-active' : ''}><Icon name="arrow" size={15} /></i>}</div>
        })}
      </div>

      <div className="network-stepper" aria-label="MySQL 处理步骤">
        {scenario.steps.map((item, index) => <button key={item.id} className={`${index === step ? 'is-active' : ''}${index < step ? ' is-past' : ''}`} onClick={() => { setStep(index); setPlaying(false) }} aria-current={index === step ? 'step' : undefined}><span>{String(index + 1).padStart(2, '0')}</span><strong>{item.label}</strong></button>)}
      </div>

      <div className="network-stage" key={`${scenarioId}-${current.id}`} aria-live="polite">
        <div className="network-stage-copy"><span className="eyebrow">第 {step + 1} 步 · {current.label}</span><h3>{current.title}</h3><p>{current.text}</p></div>
        <div className="network-packet-card">
          <div className="network-packet-head"><span><Icon name="layers" size={17} />当前处理阶段</span><code>{current.layer}</code></div>
          <div className="network-packet-facts"><div><span>输入</span><strong>{current.input}</strong></div><div><span>输出</span><strong>{current.output}</strong></div><div><span>当前状态</span><strong>{current.state}</strong></div><div><span>可观察证据</span><strong>{current.evidence}</strong></div></div>
        </div>
      </div>

      <div className={`network-outcome${scenario.warning ? ' is-warning' : ''}`}><Icon name={scenario.warning ? 'shield' : 'check'} size={19} /><div><strong>{scenario.warning ? '正确结果也可能隐藏性能问题' : '本条路径的最终状态'}</strong><p>{scenario.outcome}</p></div></div>

      <div className="network-lab-footer">
        <button className="network-play" onClick={() => { if (step === scenario.steps.length - 1) setStep(0); setPlaying((value) => !value) }}><Icon name={playing ? 'close' : 'play'} size={15} />{playing ? '暂停播放' : step === scenario.steps.length - 1 ? '重新播放' : '自动播放'}</button>
        <p><Icon name="spark" size={14} />模拟不连接数据库，也不执行真实 SQL；数据与耗时均为教学设定。</p>
        <div><button disabled={step === 0} onClick={() => { setStep((value) => value - 1); setPlaying(false) }}><Icon name="arrow" size={13} className="rotate-180" />上一步</button><button disabled={step === scenario.steps.length - 1} onClick={() => { setStep((value) => value + 1); setPlaying(false) }}>下一步<Icon name="arrow" size={13} /></button></div>
      </div>
    </div>
  )
}
