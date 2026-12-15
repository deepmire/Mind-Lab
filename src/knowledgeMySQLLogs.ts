/**
 * MySQL 日志与恢复课程：从 undo、redo 与内部 XA，到 binlog 和可演练的时间点恢复。
 * 每个模块严格遵循“哲学—设计—能力—机制—成本—示例—边界”七章契约。
 */
import type { KnowledgeModule } from './knowledgeTypes'

/**
 * 导出日志与恢复模块；dependents 统一留空，由全站聚合器依据 dependencies 重算。
 * 所有 Python 示例只使用标准库处理固定书店数据，不连接 MySQL、不联网、不启动子进程。
 */
export const mysqlLogsModules: KnowledgeModule[] = [
  {
    id: 'mysql-redo-undo',
    track: 'mysql',
    title: 'redo、undo 与两阶段提交',
    english: 'REDO / UNDO / INTERNAL XA',
    summary: 'undo 保存修改前的旧版本以支持回滚，redo 记录页面修改以支持崩溃重放，LSN 串起写入顺序；内部两阶段提交协调 InnoDB 与 binlog 的持久化。',
    icon: 'reset',
    group: '日志与恢复',
    dependencies: ['mysql-innodb-storage', 'mysql-transactions'],
    dependents: [],
    philosophy: {
      problem: '事务可能执行到一半被取消，数据库也可能在数据页尚未刷盘时崩溃。系统既要撤销未提交的修改，又要保留已经提交的修改，不能只依靠当前内存或最后一次全量备份。',
      rejects: 'undo 不是“删除日志”，redo 也不是“重新执行 SQL”。两者记录的是不同层次的变化；把 redo 刷盘等同于业务一定不丢，或把 binlog 等同于 InnoDB 崩溃恢复日志，都会误判事故。',
      counter: '用“旧版本”和“页面重做”分开理解：undo 回答如何回到事务前，redo 回答如何追上已记录的新状态，LSN 给出先后坐标，两阶段提交则约束提交记录与相关日志的持久化顺序。',
    },
    design: {
      abstractions: [
        { name: 'undo（回滚日志）', role: '记录数据修改前的镜像，供事务 ROLLBACK 恢复原值；同一套旧版本机制也帮助一致性读看到历史版本。' },
        { name: 'redo（重做日志）', role: '记录 InnoDB 数据页发生了哪些物理修改，崩溃后可从检查点重放，避免依赖每个数据页在提交前刷盘。' },
        { name: 'LSN（日志序列号）', role: '表示日志写入顺序的递增坐标；检查点、页版本和提交位置都可用它比较先后，但不同日志体系的 LSN 不能直接混用。' },
        { name: '内部 XA 两阶段提交', role: 'MySQL 让 InnoDB 与 binlog 像一个分布式事务般协调：先准备并持久化 redo，再持久化 binlog，最后完成 redo 提交。' },
      ],
      principles: [
        '先写日志再改页：修改数据页前生成 redo，保证崩溃恢复知道页面应有的新状态；页可以稍后异步刷盘。',
        '旧值与新值用途不同：undo 面向回滚和版本可见性，redo 面向恢复已提交页面；一个事务通常同时产生两类记录。',
        '以检查点和 LSN 建立恢复起点：重放检查点之后仍需重做的日志，页上已有较新 LSN 时可跳过，避免重复覆盖。',
        '提交持久化有顺序：内部 XA 先准备 InnoDB，再让 binlog 持久化，最后完成 InnoDB 提交；任意一步崩溃都要能识别并收尾。',
        '强刷盘降低丢失窗口但增加延迟：innodb_flush_log_at_trx_commit 等策略在每次提交确认与批量吞吐之间取舍，不能只看磁盘缓存灯亮。',
      ],
      history: [
        { when: '1990 年代', what: 'InnoDB 形成 undo、redo 与检查点相配合的恢复体系', why: '用日志顺序写替代频繁同步随机数据页，兼顾崩溃安全与写入吞吐。' },
        { when: '2000 年代', what: 'MySQL 将 InnoDB 与复制日志纳入同一提交协调范围', why: '主库提交状态和备库可取得的 binlog 必须保持一致，避免主备结论分裂。' },
        { when: 'MySQL 5.1 起', what: '内部 XA 两阶段提交逐步完善，后续版本成为 InnoDB 默认引擎的重要基础', why: '把存储引擎提交与 server 层 binlog 放在可恢复的统一协议中。' },
      ],
    },
    capabilities: [
      { name: '回滚未提交事务', sentence: '根据 undo 中的旧值恢复库存和订单，让失败或主动取消的事务不留下半成品。' },
      { name: '重放页面修改', sentence: '从检查点之后按 LSN 重放 redo，使已经提交但尚未刷盘的数据页追上正确状态。' },
      { name: '识别恢复边界', sentence: '比较检查点 LSN、页 LSN 和提交 LSN，判断哪些记录需要重放、哪些已完成。' },
      { name: '选择刷盘策略', sentence: '围绕 innodb_flush_log_at_trx_commit 与 sync_binlog 理解延迟、吞吐和崩溃丢失窗口。' },
      { name: '解释内部 XA', sentence: '按 prepare、binlog 持久化、commit 三阶段说明 InnoDB 与 binlog 为何不会轻易各说各话。' },
    ],
    path: {
      intent: '在固定书店中提交售书事务，先观察未提交事务如何回滚，再模拟提交后崩溃并从检查点重放 redo。',
      environment: '书店初始库存为 book-001=8、book-002=5，已有 order-1001 与 order-1002；实验只操作内存，不安装或连接 MySQL。',
      steps: [
        { title: '事务先取得旧版本', description: 'order-1004 要卖出 1 本 book-001。InnoDB 在写入新库存前，把旧值 8 记入 undo，并记录本事务的 undo LSN；失败时可沿日志找回旧值。', terms: [{ name: '旧版本（before-image）', definition: '修改前那一行或页中原值组成的镜像，是回滚时恢复数据的依据。' }], state: '内存库存暂为 7，undo 保存 book-001 的旧值 8。' },
        { title: '取消事务并执行 undo', description: '事务尚未提交就执行 ROLLBACK。恢复过程应用 undo 的旧版本，删除本事务新建的 order-1004，使库存回到 8；其他会话的修改不能被一并撤销。', terms: [{ name: '回滚', definition: '放弃本事务的全部修改，用 undo 恢复到事务开始前的相关状态。' }], state: '库存恢复 8，订单表仍只有 order-1001 与 order-1002。' },
        { title: '新事务记录 redo', description: 'order-1003 卖出 2 本 book-001。库存页和订单页产生新值，相应修改写成 redo；此时数据页可以留在缓冲区，LSN 标记日志的先后位置。', terms: [{ name: '页（page）', definition: 'InnoDB 读写数据的基本固定大小单元；redo 描述的是页如何变化，而不是用户输入的 SQL 文本。' }], state: '库存新值为 6，undo 保存 8，redo 等待持久化。' },
        { title: '内部 XA 进入 prepare', description: 'InnoDB 先持久化包含事务修改和 prepare 状态的 redo，确认恢复系统能继续处理该事务；这一步还不等于客户端已经收到提交成功。', terms: [{ name: 'prepare（准备）', definition: '两阶段提交的第一阶段：参与方保存完成事务所必需的信息，但暂不正式完成提交。' }], state: 'prepared=yes，相关 redo 已可靠写入。' },
        { title: 'binlog 持久化后完成 commit', description: 'server 层把事务变更写入 binlog 并按要求持久化，随后 InnoDB 持久化 commit 标记。客户端看到提交成功后，恢复系统可据此认定库存 6 和 order-1003 都应保留。', terms: [{ name: 'commit（提交）', definition: '正式完成事务；在内部 XA 中，它发生在准备和 binlog 持久化之后。' }], state: 'commit LSN 已持久化，事务结果可对客户端确认。' },
        { title: '崩溃后从检查点重放', description: '假设崩溃时库存页仍是旧值 8，检查点 LSN 为 90。恢复从 90 之后重放库存、订单与提交记录；页 LSN 已较新则跳过，未提交事务则用 undo 收尾。', terms: [{ name: '检查点（checkpoint）', definition: '恢复时记录已考虑进度和页面刷新情况的位置，用来缩小需要扫描的 redo 范围。' }], state: '库存恢复为 6，订单包含 order-1003，已提交修改不丢失。' },
      ],
      stateTable: {
        columns: ['步骤', '库存', '订单变化', 'undo 状态', 'redo 状态', 'XA/恢复状态'],
        rows: [
          ['取得旧版本', '8 → 7（暂存）', '创建 order-1004', '保存旧值 8', '本事务尚未提交', 'active'],
          ['执行回滚', '7 → 8', '删除 order-1004', '已应用并收尾', '不保留为提交结果', 'rollback 完成'],
          ['记录售书修改', '8 → 6（脏页）', '创建 order-1003', '保存旧值 8', '记录库存页与订单页', 'active'],
          ['prepare', '6（脏页）', 'order-1003 待提交', '可供回滚', 'prepare 已持久化', 'prepared'],
          ['最终提交', '6', 'order-1003 成立', '转为历史版本管理', 'commit 已持久化', 'committed'],
          ['崩溃重放', '旧页 8 → 6', '补回 order-1003', '未提交项需撤销', '从 LSN 90 后重放', '恢复完成'],
        ],
      },
      summary: 'undo 让未提交修改回到旧版本，redo 让已提交页面追上日志记录的新状态；LSN 与检查点定义恢复边界，内部 XA 保证提交与两种日志协调。',
    },
    costs: [
      { choice: '每次提交强制刷 redo', cost: '通常缩小已提交事务的丢失窗口，但每次提交等待持久化会增加延迟；仍需确保存储设备真正兑现写缓存。', misread: '“只要返回提交成功，任何断电都绝不会丢数据。”' },
      { choice: '批量刷盘提高吞吐', cost: '合并多次写入能提升吞吐，但崩溃时可能丢失更大一段已向客户端确认的日志，必须与业务 RPO 对齐。', misread: '“刷盘越少，恢复能力越强，因为日志更多。”' },
      { choice: '保留 undo 与历史版本', cost: '支持回滚和一致性读，但长事务会阻止清理旧版本，造成 undo 表空间与历史版本持续增长。', misread: '“undo 只是几 KB 临时文件，事务运行多久都无所谓。”' },
    ],
    example: {
      title: '模拟 undo 回滚与提交后崩溃的 redo 重放',
      intent: '用两个离线脚本分别观察“未提交回到旧值”和“已提交跨崩溃保留”，所有库存、订单和日志都在内存中。',
      setup: '两条命令均可在 Git Bash 中直接运行，只调用 Python 标准库；不需要 MySQL、网络或任何第三方包。',
      terms: [
        { name: 'LSN', definition: '日志序列号，本实验用整数表示日志先后；真实 InnoDB 的 LSN 是内部递增坐标。' },
        { name: '脏页（dirty page）', definition: '内存中的页已经修改、但尚未把同样内容写入磁盘数据文件的状态。' },
        { name: '内部 XA', definition: 'MySQL 内部协调 InnoDB 与 binlog 的两阶段提交协议；这里的实验不建立外部 XA 连接。' },
      ],
      diagram: {
        kind: 'flow',
        title: '旧版本回滚与新状态重放',
        caption: 'undo 保存 8，redo 保存 6；回滚使用旧值，崩溃恢复沿检查点重做新值。',
        items: [
          { title: '① undo 分支', detail: 'order-1004 未提交：库存 8 → 7，回滚时借旧值 8 恢复并删除新订单。', tag: '回到从前', tone: 'orange' },
          { title: '② redo 分支', detail: 'order-1003 已提交：记录库存页 6 和订单页新行，数据页可稍后刷盘。', tag: '保存变化', tone: 'blue' },
          { title: '③ XA 与恢复', detail: 'prepare → binlog 持久化 → commit；崩溃后从检查点重放已提交修改。', tag: '协调提交', tone: 'green' },
        ],
        footnote: '本实验把持久化简化为布尔状态，真实恢复还涉及页 LSN、校验和、未提交事务与崩溃后的清理。',
      },
      commands: [
        {
          title: '用 Python 模拟未提交售书事务的 undo 回滚',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
stock = {'book-001': 8, 'book-002': 5}
orders = {'order-1001': 2, 'order-1002': 1}
before_stock = stock.copy()
before_orders = orders.copy()
print('BEGIN order-1004 book-001 qty=1 stock=8->7')
stock['book-001'] = 7
orders['order-1004'] = 1
undo = {'book-001': before_stock['book-001'], 'new_order': 'order-1004'}
print(f"UNDO before-image book-001={undo['book-001']} remove={undo['new_order']}")
stock.clear()
stock.update(before_stock)
orders.clear()
orders.update(before_orders)
print('ROLLBACK order-1004 stock=7->8')
print('book-001=8 book-002=5')
print('orders=order-1001,order-1002')
print('rule=undo-restores-old-versions')
PY`,
          output: 'BEGIN order-1004 book-001 qty=1 stock=8->7\nUNDO before-image book-001=8 remove=order-1004\nROLLBACK order-1004 stock=7->8\nbook-001=8 book-002=5\norders=order-1001,order-1002\nrule=undo-restores-old-versions\n',
          expect: '回滚后库存回到 8，order-1004 消失，原有订单保持不变。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；只修改内存字典，没有连接数据库。',
        },
        {
          title: '用 Python 模拟内部 XA 提交后崩溃并重放 redo',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
stock = {'book-001': 8, 'book-002': 5}
orders = {'order-1001': 2, 'order-1002': 1}
disk_stock = {'book-001': 8, 'book-002': 5}
redo = []
undo = {'order-1003': {'book-001': 8}}
stock['book-001'] = 6
orders['order-1003'] = 2
redo.append((100, 'inventory', 'book-001', 8, 6))
print('WRITE order-1003 book-001 qty=2 stock=8->6 undo_lsn=95 redo_lsn=100')
redo.append((110, 'orders', 'order-1003', 'none', 'order-1003'))
print('WRITE order-1003 redo_lsn=110')
redo_prepared = True
binlog_durable = True
print(f'XA PREPARE redo_flushed_to=110 undo_saved={bool(undo)}')
print(f'BINLOG COMMIT durable={binlog_durable}')
redo.append((120, 'commit', 'order-1003', 'prepared', 'committed'))
print('XA COMMIT txn=order-1003 commit_lsn=120')
checkpoint_lsn = 90
print(f'CRASH checkpoint={checkpoint_lsn} data_stock={disk_stock["book-001"]}')
for lsn, page, key, before, after in redo:
    if lsn <= checkpoint_lsn:
        continue
    print(f'REPLAY lsn={lsn} page={page} before={before} after={after}')
    if page == 'inventory':
        disk_stock[key] = after
    elif page == 'orders':
        orders[key] = after
stock = disk_stock
print('RECOVERED book-001=6 book-002=5')
print('RECOVERED orders=order-1001,order-1002,order-1003')
print('result=committed-change-survives')
PY`,
          output: 'WRITE order-1003 book-001 qty=2 stock=8->6 undo_lsn=95 redo_lsn=100\nWRITE order-1003 redo_lsn=110\nXA PREPARE redo_flushed_to=110 undo_saved=True\nBINLOG COMMIT durable=True\nXA COMMIT txn=order-1003 commit_lsn=120\nCRASH checkpoint=90 data_stock=8\nREPLAY lsn=100 page=inventory before=8 after=6\nREPLAY lsn=110 page=orders before=none after=order-1003\nREPLAY lsn=120 page=commit before=prepared after=committed\nRECOVERED book-001=6 book-002=5\nRECOVERED orders=order-1001,order-1002,order-1003\nresult=committed-change-survives\n',
          expect: '虽然崩溃时磁盘页仍是 8，重放 LSN 100、110、120 后库存为 6，并保留 order-1003。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；没有启动 MySQL，也没有使用网络或子进程。',
        },
      ],
      checkpoints: ['能说明 undo 旧值用于回滚', '能说明 redo 新值用于页面恢复', '知道 LSN 与检查点如何界定重放范围', '能按 prepare、binlog 持久化、commit 解释内部 XA'],
      safety: '不要在真实数据库上用 RESET、强制杀进程或删除日志验证理论；先用只读状态、备份与隔离实例演练，并确认存储设备和文件系统支持可靠持久化。',
    },
    boundaries: {
      blocks: ['撤销未提交事务的库存与订单修改', '重放已提交但未刷盘的数据页变化', '用检查点和 LSN 缩小恢复扫描范围', '协调 InnoDB 与 binlog 的提交持久化'],
      notBlocks: ['找回从未写入日志的修改', '替代备份以恢复整表误删或逻辑损坏', '防止存储设备谎报写成功', '自动清理所有长事务造成的历史版本'],
    },
  },
  {
    id: 'mysql-binlog',
    track: 'mysql',
    title: 'binlog：归档与复制的变更事件',
    english: 'BINARY LOG / ROW / GTID / GROUP COMMIT',
    summary: 'binlog 是 server 层的二进制变更日志，保存可用于归档和复制的事件；文件位置定位事件，GTID 标识已执行事务，组提交把多次提交合并为一次持久化。',
    icon: 'link',
    group: '日志与恢复',
    dependencies: ['mysql-redo-undo'],
    dependents: [],
    philosophy: {
      problem: '主库要把变化传给备库，也要在误操作后配合备份找回历史状态。存储引擎内部日志只描述自己的页，无法独立承担跨实例归档、审计和复制的数据交换。',
      rejects: 'binlog 不是 redo 的副本，也不是天然完整的操作审计。STATEMENT 记录 SQL，ROW 记录行变化，MIXED 由服务器选择；不同格式的可读性、数据量和副作用处理不同。',
      counter: '把 binlog 看成按顺序编号的外部事件流：BEGIN 与 XID 划分事务边界，文件加位置定位恢复终点，GTID 标识事务来源与执行进度，组提交决定何时共同落盘。',
    },
    design: {
      abstractions: [
        { name: 'server 层 binlog', role: '位于存储引擎之上的二进制事件日志，记录提交相关变更，供复制、时间点恢复与归档使用。' },
        { name: 'ROW / STATEMENT / MIXED', role: '行事件记录新旧行，语句事件记录 SQL，混合模式由服务器按安全性等规则选择；三者表达同一变更的粒度不同。' },
        { name: '文件与位置（file/position）', role: '用日志文件名和字节偏移精确指向事件边界， mysqlbinlog 或复制工具可从指定坐标继续读取。' },
        { name: 'GTID 与组提交', role: 'GTID 用源服务器 UUID 和事务编号标识已执行事务；组提交让多个事务共享一次日志持久化以摊薄成本。' },
      ],
      principles: [
        '事务边界必须完整：恢复或复制不能停在 BEGIN 与 XID 之间；按位置截取日志时，要选择已提交事务的结束坐标。',
        '格式决定信息量：ROW 通常更适合可靠复制和行级审计，STATEMENT 更紧凑但可能依赖上下文，MIXED 需要同时理解两类事件。',
        '坐标与 GTID 互补：file/position 是具体事件流中的物理坐标，GTID 是逻辑事务身份；切换复制源时应同时确认两者及过滤规则。',
        '组提交共享落盘但不共享业务结果：多个事务可以一次 fsync，但每个事务仍有自己的事件、提交状态和 XID，不能把一次刷盘当成一个事务。',
        'redo 与 binlog 分层：redo 服务 InnoDB 页恢复，binlog 服务归档和复制；内部 XA 协调二者，但不能相互替代。',
      ],
      history: [
        { when: 'MySQL 早期', what: '二进制日志用于基于语句的主从复制', why: '把主库执行的 SQL 传给备库，避免逐行比较整库数据。' },
        { when: 'MySQL 5.1 时期', what: 'ROW 格式逐步引入并扩展', why: '直接传行变化，降低语句上下文、不确定函数和触发器等造成的复制差异。' },
        { when: 'MySQL 5.6 起', what: 'GTID 与更成熟的组提交机制推动复制演进', why: '用事务身份简化故障切换和缺口定位，并用批量持久化提高提交吞吐。' },
      ],
    },
    capabilities: [
      { name: '区分日志职责', sentence: '说明 binlog 面向归档复制、redo 面向 InnoDB 页恢复，避免选错恢复工具。' },
      { name: '选择事件格式', sentence: '在 ROW、STATEMENT 与 MIXED 间比较数据量、可读性、上下文依赖和复制风险。' },
      { name: '定位事件边界', sentence: '用文件名、字节位置以及 BEGIN/XID 找到安全的重放起点和终点。' },
      { name: '跟踪 GTID 进度', sentence: '用源 UUID 与事务编号识别已执行集合，判断复制是否遗漏或重复。' },
      { name: '理解组提交', sentence: '解释多个事务如何共享一次持久化，同时保持各自独立的事务边界。' },
    ],
    path: {
      intent: '把书店的一次售书事务写入 binlog，先重放到行事件位置，再重放到 XID，并在独立备库检查事务边界。',
      environment: '主库初始库存为 book-001=8、book-002=5，已有 order-1001 与 order-1002；实验使用 mysql-bin.000003 和固定事件位置。',
      steps: [
        { title: '区分 redo 与 binlog', description: 'InnoDB 的 redo 记录库存页和订单页怎样变化；server 层 binlog 还要表达可复制的事件。一次售书同时写两类日志，但服务对象不同。', terms: [{ name: 'server 层', definition: 'MySQL 位于具体存储引擎之上的通用功能层，binlog 就属于这一层。' }], state: 'redo 描述页，binlog 描述可传输的变更事件。' },
        { title: '选择 binlog 格式', description: 'ROW 直接记录 book-001 从 8 变 6 以及订单新增；STATEMENT 记录 UPDATE 和 INSERT 语句；MIXED 由服务器判断哪种格式更安全。', terms: [{ name: 'ROW 格式', definition: '二进制日志格式之一，记录行在修改前后的值，而不是原始 SQL 文本。' }, { name: 'STATEMENT 格式', definition: '记录被执行的 SQL 语句，备库需要相同上下文才能得到一致结果。' }], state: '实验选择 ROW，事件内容与主库行变化对应。' },
        { title: '按文件位置写入事件', description: '事件依次写入 mysql-bin.000003：位置 100 BEGIN、140 库存行变化、160 新增订单、180 XID。字节位置把读取器精确定位到事件边界。', terms: [{ name: 'XID', definition: 'binlog 中标记事务结束的事件；它与 BEGIN 配对，不能忽略。' }], state: '完整事务覆盖位置 100—180。' },
        { title: '重放到行事件位置', description: '把位置上限设为 140，只应用 BEGIN 和库存行事件。位置 160、180 被跳过，订单仍未提交，这个中间状态不能直接作为一致性恢复终点。', terms: [{ name: '事件边界', definition: '一个完整事件的结束位置；从字节中间开始读取会破坏解析，也可能把未提交变化当成已完成。' }], state: '备库库存为 6，order-1003 尚未出现，事务仍 open。' },
        { title: '重放到 XID 并记录 GTID', description: '把上限推进到 180，订单事件随后被应用，XID 关闭事务。实验用 UUID:1 表示已执行事务集合，真实 GTID 还包含源服务器标识。', terms: [{ name: 'GTID', definition: '全局事务标识符，由源服务器 UUID 和该源上的事务区间组成，用于追踪事务是否已执行。' }], state: '备库库存为 6，三个订单齐全，事务 closed。' },
        { title: '轮转、归档与组提交', description: '写满或主动轮转会创建新文件；归档必须覆盖恢复窗口和所有消费者。多个事务可共享一次组提交落盘，但 PURGE 旧文件前要确认备库与恢复链已消费。', terms: [{ name: '组提交（group commit）', definition: '多个并发事务的日志一起持久化，以减少等待磁盘的次数；并不合并它们的事务语义。' }], state: '事件归档可追溯，消费者进度先于旧日志清除。' },
      ],
      stateTable: {
        columns: ['步骤', '目标位置', '已应用事件', '库存', '订单状态', '边界判断'],
        rows: [
          ['区分日志', '未开始', '无', '8', '仅 1001、1002', 'redo 与 binlog 不互换'],
          ['选择 ROW', '未开始', '格式已确定', '8', '仅 1001、1002', '行事件可独立解释'],
          ['写入完整事务', '100—180', 'BEGIN、ROW、XID', '主库为 6', '主库有 1003', '180 是事务结束'],
          ['重放到 140', '140', 'BEGIN、库存 ROW', '6', '无 1003，open', '不可作为提交终点'],
          ['重放到 180', '180', 'BEGIN、ROW、ROW、XID', '6', '1001、1002、1003', '事务 closed'],
          ['轮转与归档', '后续位置', '完整文件序列', '随事件推进', '消费者需追上', '先消费后 PURGE'],
        ],
      },
      summary: 'binlog 用事务事件表达 server 层变更；file/position 控制读取边界，GTID 跟踪执行身份，组提交优化落盘，归档则必须覆盖复制和恢复窗口。',
    },
    costs: [
      { choice: 'ROW 格式', cost: '行变化自包含、适合可靠复制，但大事务可能产生大量事件，更新主键或宽行时日志体积尤其明显。', misread: '“ROW 只记录修改后的值，所以无法帮助定位误操作前状态。”' },
      { choice: 'STATEMENT 格式', cost: '通常更紧凑且接近原始 SQL，但备库要面对时间函数、自增、触发器和存储过程等上下文差异。', misread: '“把 SQL 发到备库执行，结果必然与主库完全相同。”' },
      { choice: '长期保留 binlog', cost: '扩大时间点恢复和延迟备库的追赶能力，但持续占用磁盘并增加敏感数据暴露面，需要容量与清理策略。', misread: '“binlog 越早删越安全，备库晚一点也能凭 redo 补齐。”' },
      { choice: '组提交', cost: '减少 fsync 次数并提高吞吐，但提交确认会等待同组较慢的日志写入，延迟需结合同步级别和存储性能评估。', misread: '“一次组提交里的所有业务只算一个事务。”' },
    ],
    example: {
      title: '模拟 ROW 事件边界、GTID 进度与组提交归档',
      intent: '用两个离线脚本观察位置 140 与 180 的差异，以及组提交后 redo/binlog 的职责和日志轮转。',
      setup: '两条命令都只使用 Python 标准库和内存列表；不解析真实 binlog，不连接 MySQL，不联网，也不启动子进程。',
      terms: [
        { name: 'file/position', definition: '日志文件名加字节偏移，用来指定从哪里开始或到哪里停止读取 binlog。' },
        { name: 'XID', definition: '事务结束事件；只有读到与 BEGIN 配对的 XID，复制或恢复才得到完整事务。' },
        { name: 'PURGE', definition: '清理不再需要的旧 binlog 文件；执行前必须确认恢复窗口和所有复制消费者。' },
      ],
      diagram: {
        kind: 'flow',
        title: '事件流中的事务边界',
        caption: '位置 140 只有行变化，位置 180 才遇到 XID；GTID 在事务完成后记录执行进度。',
        items: [
          { title: '① BEGIN 与 ROW', detail: '100 开始事务，140 修改库存，160 新增 order-1003。', tag: '事务进行中', tone: 'blue' },
          { title: '② XID 关闭', detail: '180 标记事务提交完成，备库才得到一致的订单与库存。', tag: '安全边界', tone: 'green' },
          { title: '③ 归档与轮转', detail: '文件按顺序保留，消费者追上后才可清理旧文件。', tag: '恢复窗口', tone: 'orange' },
        ],
        footnote: '实际工具还应处理校验和、增量解析、GTID 过滤和事务大小限制，不能把本实验当作生产 binlog 解析器。',
      },
      commands: [
        {
          title: '用 Python 模拟按 binlog 位置复制并观察 XID 边界',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
gtid = '24bc7850-2c9a-11ed-861d-0242ac120002:1'
events = [
    (100, 'BEGIN', 'txn-1'),
    (140, 'ROW', 'inventory book-001 8->6'),
    (160, 'ROW', 'insert order-1003'),
    (180, 'XID', 'txn-1'),
]
stock = {'book-001': 8, 'book-002': 5}
orders = {'order-1001': 2, 'order-1002': 1}
def replay(target):
    active = False
    print(f'TARGET position={target}')
    for pos, kind, payload in events:
        if pos > target:
            print(f'EVENT pos={pos} SKIP after-target')
            continue
        print(f'EVENT pos={pos} {kind} {payload}')
        if kind == 'BEGIN':
            active = True
        elif kind == 'ROW' and payload.startswith('inventory'):
            stock['book-001'] = 6
        elif kind == 'ROW':
            orders['order-1003'] = 2
        elif kind == 'XID':
            active = False
    print('REPLICA stock=6 orders=' + ','.join(sorted(orders)))
    print('REPLICA committed=' + ('open' if active else 'closed'))
print('SOURCE format=ROW file=mysql-bin.000003 gtid=' + gtid)
replay(140)
print('RESET replica')
stock = {'book-001': 8, 'book-002': 5}
orders = {'order-1001': 2, 'order-1002': 1}
replay(180)
print('GTID executed=' + gtid)
print('boundary=XID-completes-transaction')
PY`,
          output: 'SOURCE format=ROW file=mysql-bin.000003 gtid=24bc7850-2c9a-11ed-861d-0242ac120002:1\nTARGET position=140\nEVENT pos=100 BEGIN txn-1\nEVENT pos=140 ROW inventory book-001 8->6\nEVENT pos=160 SKIP after-target\nEVENT pos=180 SKIP after-target\nREPLICA stock=6 orders=order-1001,order-1002\nREPLICA committed=open\nRESET replica\nTARGET position=180\nEVENT pos=100 BEGIN txn-1\nEVENT pos=140 ROW inventory book-001 8->6\nEVENT pos=160 ROW insert order-1003\nEVENT pos=180 XID txn-1\nREPLICA stock=6 orders=order-1001,order-1002,order-1003\nREPLICA committed=closed\nGTID executed=24bc7850-2c9a-11ed-861d-0242ac120002:1\nboundary=XID-completes-transaction\n',
          expect: '位置 140 时库存已变但事务 open；位置 180 包含 XID，order-1003 才作为完整事务结果出现。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；只遍历固定事件列表，没有读取真实 binlog。',
        },
        {
          title: '用 Python 模拟组提交、日志职责与轮转归档',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
transactions = [
    ('tx-1003', 'inventory:6', 'book-001:8->6'),
    ('tx-1004', 'orders:1004', 'insert:order-1004'),
    ('tx-1005', 'inventory:7', 'book-001:6->7'),
]
redo_pages = []
binlog_rows = []
for txn, page, row in transactions:
    redo_pages.append(page)
    binlog_rows.append(row)
    print(f'TX {txn} redo_page={page} binlog_row={row}')
print('GROUP_COMMIT durable_lsn=250 members=3')
print('REDO purpose=crash-replay pages=' + ','.join(redo_pages))
print('BINLOG purpose=archive-replication rows=' + ','.join(binlog_rows))
print('ROTATE current=mysql-bin.000004')
print('PURGE removed=mysql-bin.000001,000002 kept=000003,000004')
print('rule=retain-binlog-until-consumers-caught-up')
PY`,
          output: 'TX tx-1003 redo_page=inventory:6 binlog_row=book-001:8->6\nTX tx-1004 redo_page=orders:1004 binlog_row=insert:order-1004\nTX tx-1005 redo_page=inventory:7 binlog_row=book-001:6->7\nGROUP_COMMIT durable_lsn=250 members=3\nREDO purpose=crash-replay pages=inventory:6,orders:1004,inventory:7\nBINLOG purpose=archive-replication rows=book-001:8->6,insert:order-1004,book-001:6->7\nROTATE current=mysql-bin.000004\nPURGE removed=mysql-bin.000001,000002 kept=000003,000004\nrule=retain-binlog-until-consumers-caught-up\n',
          expect: '三个事务共享 LSN 250 的组提交，但 redo 保留页变化、binlog 保留行事件；轮转后仍保留消费者所需文件。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；没有执行 MySQL、PURGE、网络或子进程操作。',
        },
      ],
      checkpoints: ['能区分 ROW、STATEMENT 与 MIXED', '知道 BEGIN/XID 是事务边界', '能解释 file/position 与 GTID 的不同用途', '知道组提交共享持久化但不合并业务事务'],
      safety: '真实分析前先确认 binlog_format、binlog_row_image、log_bin、server_id、GTID 模式及保留周期；读取日志也要脱敏，因为 ROW 事件可能包含用户数据。',
    },
    boundaries: {
      blocks: ['向备库传输已提交的变更事件', '按文件位置配合备份做时间点恢复', '用 GTID 跟踪事务执行集合', '通过组提交降低多次持久化开销'],
      notBlocks: ['替代 InnoDB redo 的页恢复职责', '自动保证 STATEMENT 在主备产生相同结果', '在日志被提前清除后凭空补回事件', '把未读到 XID 的中间状态当作一致性恢复点'],
    },
  },
  {
    id: 'mysql-backup-recovery',
    track: 'mysql',
    title: '备份、时间点恢复与恢复演练',
    english: 'BACKUP / PITR / RPO / RTO',
    summary: '物理备份保存数据文件，逻辑备份保存可重建的数据；全量建立基线，增量缩短备份窗口，一致性快照固定坐标，binlog 把数据库推进到指定时间点。',
    icon: 'shield',
    group: '日志与恢复',
    dependencies: ['mysql-binlog', 'mysql-redo-undo'],
    dependents: [],
    philosophy: {
      problem: '磁盘坏掉、误删订单、错误更新和勒索软件需要的恢复方式并不完全相同。备份文件存在只说明拷到了数据，不说明它与日志连续、能恢复，也不说明业务能在目标时间内重新服务。',
      rejects: '“每天有备份”不等于可恢复到任意时刻。物理与逻辑备份适用场景不同，全量与增量描述备份范围，一致性快照必须对应明确日志坐标，恢复目标还需用演练证明。',
      counter: '把恢复建成一条可验证链：选定全量或逻辑基线，叠加增量，记录精确快照坐标，按 binlog 推进到误操作前，在隔离环境校验后再切换流量。',
    },
    design: {
      abstractions: [
        { name: '物理备份与逻辑备份', role: '物理备份复制数据文件、日志等底层材料；逻辑备份导出表结构和数据，二者在速度、跨版本与选择性恢复上不同。' },
        { name: '全量与增量', role: '全量是可独立恢复的基线，增量记录或保存自上次基线后的变化，用较少空间和窗口构建恢复链。' },
        { name: '一致性快照与坐标', role: '在同一个可恢复时刻取得互相匹配的数据，并记录 binlog 文件位置、GTID 或时间戳，作为后续日志重放起点。' },
        { name: '时间点恢复与恢复演练', role: '全量加连续 binlog 可恢复到指定坐标；演练在隔离环境实际走完恢复、校验和切换步骤，用 RPO/RTO 检验能力。' },
      ],
      principles: [
        '备份必须可恢复而非仅可复制：校验文件完整性与版本兼容性，保留日志链和恢复说明，避免“文件在但无法导入”。',
        '一致性快照先于数据导出：跨表、跨文件或跨实例拷贝要对应同一逻辑时刻，否则库存和订单会来自不同时间。',
        '恢复终点落在完整事务边界：用 binlog 文件位置、GTID 或精确时间定位，停止在误操作前且已提交的事件。',
        '先隔离恢复再切流：恢复到新实例，检查库存、订单、引用关系和业务读写，确认不会把事故数据重新同步回源。',
        '用演练测 RPO 与 RTO：RPO 衡量最多可丢多少时间的数据，RTO 衡量恢复服务所需时间；两者由真实演练而非备份任务成功计数证明。',
      ],
      history: [
        { when: 'MySQL 早期', what: 'mysqldump 等逻辑导出工具成为常用备份方式', why: '以可读 SQL 导出表结构和数据，便于小库、选择性恢复与跨环境迁移。' },
        { when: '2000 年代后期', what: 'InnoDB 在线备份与物理复制方案逐步成熟', why: '大库逐行导出耗时过长，需要直接复制数据文件并配合崩溃恢复。' },
        { when: 'MySQL 5.6—5.7 时期', what: 'GTID、时间点恢复与复制工具链推动系统化恢复', why: '把备份坐标、日志连续性和复制进度连接起来，降低复杂恢复中的手工错误。' },
      ],
    },
    capabilities: [
      { name: '选择备份类型', sentence: '按数据规模、恢复粒度和跨版本需求选择物理或逻辑备份。' },
      { name: '组织全量增量链', sentence: '用全量基线和连续增量降低日常备份成本，同时保证每一步可验证。' },
      { name: '记录一致性坐标', sentence: '把库存与订单的同一时刻快照与 binlog 位置或 GTID 对应，避免恢复链断裂。' },
      { name: '执行时间点恢复', sentence: '从全量恢复后按 binlog 推进到误操作前的指定位置，阻止后续错误事件继续生效。' },
      { name: '验证 RPO/RTO', sentence: '通过隔离恢复演练测量可接受的数据丢失窗口和业务恢复时长，并保留可复核证据。' },
    ],
    path: {
      intent: '固定书店在位置 180 误删 order-1002，从位置 120 的全量备份恢复，并用连续 binlog 回到误操作前的位置 160。',
      environment: '初始库存 book-001=8、book-002=5，订单为 order-1001、order-1002；所有备份与日志均为内存模型，不操作真实数据库。',
      steps: [
        { title: '确认基线与日志连续', description: '位置 120 的全量备份包含库存 8/5 和两个订单，位置 140 之后的 binlog 连续可用。任何备份只有在日志链不断裂时才能支持后续时间点恢复。', terms: [{ name: '恢复链', definition: '全量或逻辑基线、必要增量以及从基线坐标开始的连续 binlog 组成的可重放材料。' }], state: '基线坐标 120，后续事件从 140 连续开始。' },
        { title: '选择并校验备份类型', description: '物理备份复制 InnoDB 数据文件等底层材料，适合大库整体恢复；逻辑备份导出 CREATE TABLE 与数据，适合选择性导出或跨环境迁移。先校验再使用。', terms: [{ name: '物理备份', definition: '保存数据库底层文件而非 SQL 的备份，通常还要配套日志与一致停止状态。' }, { name: '逻辑备份', definition: '把表结构和数据导出为可重建格式，例如 SQL 或分隔文本。' }], state: '本实验采用位置 120 的一致性全量基线。' },
        { title: '在隔离实例恢复全量', description: '把备份恢复到新实例，不能直接覆盖正在服务的事故源。恢复后库存为 8/5，订单只有 order-1001 与 order-1002，后面再从坐标 120 读取日志。', terms: [{ name: '隔离实例', definition: '与生产流量、复制拓扑和写入客户端分离的恢复环境，用来避免二次破坏。' }], state: '隔离实例回到位置 120 的一致状态。' },
        { title: '重放到误操作前', description: '位置 140 把库存改为 6，位置 160 新增 order-1003。目标是 160，因此在这里停止；位置 180 的 DELETE order-1002 和位置 200 的后续库存修改都不应用。', terms: [{ name: '时间点恢复（PITR）', definition: '以备份为基线，重放连续 binlog 到指定文件位置、GTID 或时间点来重建历史状态。' }], state: '库存 6/5，order-1002 与 order-1003 都存在。' },
        { title: '校验业务与引用关系', description: '核对备份校验值、行数、库存和订单主键，再在隔离实例执行应用查询。发现不一致就继续检查日志缺口、格式或过滤规则，而不是直接切流。', terms: [{ name: '校验', definition: '用校验和、行数、主键与业务查询等证据确认恢复结果符合目标，而不只确认命令退出码为 0。' }], state: '误删订单已找回，后续错误变更未应用。' },
        { title: '演练切换并测量指标', description: '记录可恢复到的位置和总耗时：RPO 是事故时间与可恢复点的差距，RTO 是从开始恢复到业务重新可用的时间。演练要包含校验、切换和回滚，不只测导入速度。', terms: [{ name: 'RPO', definition: '恢复点目标，表示最多能接受丢失多长时间的数据。' }, { name: 'RTO', definition: '恢复时间目标，表示事故后允许多久恢复业务服务。' }], state: '恢复证据齐全，达到约定 RPO/RTO 后才具备切换条件。' },
      ],
      stateTable: {
        columns: ['步骤', '恢复坐标', 'book-001', '订单集合', '日志动作', '通过条件'],
        rows: [
          ['检查恢复链', '120', '8', '1001、1002', '140 起连续', '材料完整可校验'],
          ['选择备份类型', '120', '8', '1001、1002', '尚未重放', '类型与场景匹配'],
          ['隔离恢复全量', '120', '8', '1001、1002', '起点已建立', '基线一致'],
          ['推进到 160', '160', '6', '1001、1002、1003', '跳过 180、200', '停在误操作前'],
          ['校验业务', '160', '6', '1001、1002、1003', '不再前进', '查询与引用正确'],
          ['演练切换', '按目标', '6', '目标时点集合', '记录缺口与耗时', 'RPO/RTO 达标'],
        ],
      },
      summary: '备份提供基线，一致性坐标连接日志，PITR 控制恢复终点，隔离校验和演练证明业务可用；RPO 与 RTO 必须由可重复的恢复证据支撑。',
    },
    costs: [
      { choice: '物理全量备份', cost: '大库整体恢复通常较快，但占用接近数据量的空间，且文件与版本、页面格式和存储栈紧密相关。', misread: '“直接复制 ibd 文件就等于可靠物理备份。”' },
      { choice: '逻辑备份', cost: '便于选择表、审阅内容和跨环境迁移，但大库导出导入慢，触发器、事件和权限等对象需要单独核对。', misread: '“mysqldump 出来的 SQL 自动包含数据库的每一个对象。”' },
      { choice: '增量与长期日志链', cost: '减少每日全量开销并扩大恢复窗口，但链越长，任何一环损坏或坐标缺失的影响越大，校验与演练成本也越高。', misread: '“增量越多，恢复一定越快，不需要检查中间环节。”' },
      { choice: '严格小 RPO', cost: '更频繁的备份或日志归档可缩小丢失窗口，但增加 I/O、存储、网络和运维复杂度，仍需实际演练验证。', misread: '“备份任务显示成功，就已证明满足 RPO。”' },
    ],
    example: {
      title: '模拟误删订单后的全量加日志恢复与演练',
      intent: '第一条脚本恢复到位置 160 找回误删订单；第二条脚本叠加增量并记录 RPO/RTO，全部离线完成。',
      setup: '两条命令仅调用 Python 标准库，固定书店库存与订单；不连接 MySQL、不联网、不启动子进程、不写生产数据。',
      terms: [
        { name: '全量备份', definition: '包含恢复所需完整基线数据的备份，本实验把位置 120 的库存与订单保存为内存快照。' },
        { name: '增量备份', definition: '保存自上一次基线以来的变化，实验用位置 160 的一致性快照代表一份增量材料。' },
        { name: 'RPO/RTO', definition: 'RPO 是允许丢失的数据时间窗口，RTO 是恢复服务允许花费的时间；演练需同时测量并验证。' },
      ],
      diagram: {
        kind: 'flow',
        title: '从全量基线到误删前的时间点',
        caption: '位置 120 全量 → 140 库存变化 → 160 新订单；在 180 的误删之前停止。',
        items: [
          { title: '① 全量基线', detail: '库存 8/5，订单 1001、1002；坐标与后续 binlog 首事件衔接。', tag: 'position 120', tone: 'blue' },
          { title: '② 重放有效变更', detail: '140 库存改为 6，160 新增 order-1003，两者都是已提交变更。', tag: 'position 160', tone: 'green' },
          { title: '③ 隔离校验', detail: '跳过 180 的误删，确认订单找回且后续修改未应用，再演练切换。', tag: 'PITR + drill', tone: 'orange' },
        ],
        footnote: '真实恢复还需考虑备份加密、版本兼容、binlog 过滤、事务原子性与业务重新接入。',
      },
      commands: [
        {
          title: '用 Python 从全量备份和 binlog 恢复到误删前',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
from copy import deepcopy
full_backup = {
    'position': 120,
    'stock': {'book-001': 8, 'book-002': 5},
    'orders': {'order-1001': 2, 'order-1002': 1},
}
binlog = [
    (140, 'UPDATE inventory book-001 8->6'),
    (160, 'INSERT order-1003 book-001 qty=2'),
    (180, 'DELETE order-1002'),
    (200, 'UPDATE inventory book-001 6->5'),
]
accident = deepcopy(full_backup)
accident['position'] = 180
accident['stock']['book-001'] = 6
accident['orders']['order-1003'] = 2
del accident['orders']['order-1002']
print('ACCIDENT pos=180 DELETE order-1002 book-001=6')
recovered = deepcopy(full_backup)
print('BACKUP full position=120 book-001=8 book-002=5')
target = 160
for pos, event in binlog:
    if pos > target:
        print(f'SKIP pos={pos} after-target')
        continue
    print(f'REPLAY pos={pos} {event}')
    if pos == 140:
        recovered['stock']['book-001'] = 6
    elif pos == 160:
        recovered['orders']['order-1003'] = 2
recovered['position'] = target
print('PITR target=160 book-001=6 book-002=5')
print('PITR orders=' + ','.join(sorted(recovered['orders'])))
print('RECOVERY deleted_order_restored=' + str('order-1002' in recovered['orders']))
print('RECOVERY later_actions_not_applied=' + str(recovered['stock']['book-001'] == 6 and 'order-1002' in recovered['orders']))
PY`,
          output: 'ACCIDENT pos=180 DELETE order-1002 book-001=6\nBACKUP full position=120 book-001=8 book-002=5\nREPLAY pos=140 UPDATE inventory book-001 8->6\nREPLAY pos=160 INSERT order-1003 book-001 qty=2\nSKIP pos=180 after-target\nSKIP pos=200 after-target\nPITR target=160 book-001=6 book-002=5\nPITR orders=order-1001,order-1002,order-1003\nRECOVERY deleted_order_restored=True\nRECOVERY later_actions_not_applied=True\n',
          expect: '恢复后的库存为 6/5，order-1002 被找回；位置 180 的删除和位置 200 的库存修改都没有生效。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；只复制内存字典，没有连接或修改 MySQL。',
        },
        {
          title: '用 Python 模拟增量恢复链、RPO/RTO 与隔离演练',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(newline='\\n')
from copy import deepcopy
full = {
    'position': 120,
    'stock': {'book-001': 8, 'book-002': 5},
    'orders': {'order-1001': 2, 'order-1002': 1},
}
incremental = {
    'position': 160,
    'stock': {'book-001': 6, 'book-002': 5},
    'orders': {'order-1001': 2, 'order-1002': 1, 'order-1003': 2},
}
print('CHAIN full:120 incremental:160 binlog-through:200')
restored = deepcopy(incremental)
print('RESTORE source=incremental:160 book-001=6 orders=order-1001,order-1002,order-1003')
print('REPLAY pos=180 DELETE order-1002')
del restored['orders']['order-1002']
print('REPLAY pos=200 inventory book-001=6->5')
restored['stock']['book-001'] = 5
print('DRILL target=200 book-001=5 book-002=5')
print('DRILL orders=' + ','.join(sorted(restored['orders'])))
expected_stock = {'book-001': 5, 'book-002': 5}
expected_orders = {'order-1001': 2, 'order-1003': 2}
checksum_ok = restored['stock'] == expected_stock
references_ok = restored['orders'] == expected_orders
print(f'VERIFY checksum={checksum_ok} references={references_ok} write-test=isolated')
loss_seconds = 10 * 3600 + 3 * 60 + 20
recoverable_seconds = 10 * 3600 + 3 * 60
rpo_seconds = loss_seconds - recoverable_seconds
rto_minutes = 18
print('LOSS_TIME=10:03:20 RECOVERABLE_TIME=10:03:00')
print(f'RPO_SECONDS={rpo_seconds} RTO_MINUTES={rto_minutes}')
passed = checksum_ok and references_ok and rpo_seconds <= 60 and rto_minutes <= 30
print('DRILL passed=' + str(passed) + ' production_write=False')
PY`,
          output: 'CHAIN full:120 incremental:160 binlog-through:200\nRESTORE source=incremental:160 book-001=6 orders=order-1001,order-1002,order-1003\nREPLAY pos=180 DELETE order-1002\nREPLAY pos=200 inventory book-001=6->5\nDRILL target=200 book-001=5 book-002=5\nDRILL orders=order-1001,order-1003\nVERIFY checksum=True references=True write-test=isolated\nLOSS_TIME=10:03:20 RECOVERABLE_TIME=10:03:00\nRPO_SECONDS=20 RTO_MINUTES=18\nDRILL passed=True production_write=False\n',
          expect: '增量基线加后续日志恢复到 200；校验通过，模拟丢失窗口为 20 秒、恢复耗时 18 分钟，且未写生产。',
          note: '已在 Git Bash 中用 Python 标准库实际执行；没有启动 MySQL、网络请求、子进程或真实写操作。',
        },
      ],
      checkpoints: ['能比较物理备份与逻辑备份', '知道全量、增量和一致性坐标如何连接', '能把 PITR 停在误删前的完整事务边界', '理解 RPO/RTO 并由隔离演练验证'],
      safety: '恢复演练必须使用隔离实例和权限最小化的测试账号；切换生产前再次核对目标坐标、复制方向和回滚方案，避免把旧数据或错误日志重新应用。',
    },
    boundaries: {
      blocks: ['磁盘损坏后的整体或选择性重建', '误删订单后在日志连续范围内回到误操作前', '用一致性快照连接备份与 binlog', '用隔离演练测量数据丢失与服务恢复能力'],
      notBlocks: ['在备份或 binlog 已缺失时恢复从未保存的数据', '自动识别所有业务层面的逻辑错误', '保证跨任意 MySQL 版本直接恢复物理文件', '仅凭备份成功提示证明满足 RPO/RTO'],
    },
  },
]
