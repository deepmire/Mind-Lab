import type { KnowledgeModule } from './knowledgeTypes'

/**
 * MySQL 存储与事务课程：从页与索引进入事务和并发控制。
 * 八条 Python 示例只使用标准库和内存中的书店数据，不连接 MySQL，也不联网或启动子进程。
 */
export const mysqlStorageModules: KnowledgeModule[] = [
  {
    id: 'mysql-innodb-storage',
    track: 'mysql',
    title: 'InnoDB：页、缓冲池与数据文件',
    english: 'INNODB / PAGES / BUFFER POOL / DATA FILES',
    summary: 'MySQL 是管理数据的关系型数据库；SQL（结构化查询语言）是客户端用来查询和修改数据的语言；InnoDB 是 MySQL 默认的存储引擎，负责把表和索引实际存放在磁盘上。它通常按 16KB 大小的页读写数据，先进入内存中的缓冲池；被修改过但尚未写回数据文件的页叫脏页，checkpoint（检查点，记录可安全推进的刷盘进度）会安排脏页落盘。',
    icon: 'database',
    group: '存储与索引',
    dependencies: ['mysql-schema-types'],
    dependents: [],
    philosophy: {
      problem: '磁盘一次读写一小段数据的成本，通常远高于读取内存。如果每查一行书都直接访问数据文件，书店订单稍多就会频繁等待磁盘。可如果把整个数据库都放进内存，又会遇到容量有限和进程退出后数据消失的问题。',
      rejects: 'InnoDB 不是“内存中存一份完整数据库、需要时再整体导出”。它也不会每次修改都立即覆盖数据文件；缓冲池命中、脏页延迟写回和按页刷盘，是为了在延迟、吞吐与持久性之间取得平衡。',
      counter: '把 InnoDB 想成书店仓库与工作台的配合：数据文件是仓库，16KB 页是固定大小的货箱，缓冲池是工作台。查询尽量从工作台取货箱，修改先标记货箱为脏，checkpoint 再分批把货箱送回仓库，避免所有工作堆到一次停顿中。',
    },
    design: {
      abstractions: [
        { name: 'InnoDB 存储引擎', role: 'MySQL 中负责事务、索引组织、缓存与磁盘存取的组件；表使用哪个引擎，决定了这些内部机制由谁实现。' },
        { name: '聚簇索引（clustered index）', role: '按表的主键排列并直接保存完整行的索引；主键像书架编号，行数据按编号组织，而不是另开一堆无序货架。' },
        { name: '页（page）', role: 'InnoDB 常见的磁盘与缓冲池读写单位，默认通常为 16KB；页里可装多行、索引项和页内管理信息。' },
        { name: '缓冲池（buffer pool）', role: 'InnoDB 管理的一片内存，用来缓存从数据文件读入的页，减少重复磁盘读取。' },
        { name: '脏页（dirty page）', role: '缓冲池中内容已被修改、但还没有写回对应数据文件的页；“脏”表示内存与磁盘版本暂时不同。' },
        { name: 'checkpoint 与数据文件', role: 'checkpoint 是推进刷盘进度的机制，数据文件是持久保存表与索引页的文件；前者安排写入，后者保存结果。' },
      ],
      principles: [
        '以页为单位交换：数据文件、缓冲池和刷盘主要围绕页进行，随机读写成本不能简单按“一行一次磁盘访问”计算。',
        '主键决定行的物理组织：聚簇索引的叶子页保存完整行，因此主键设计和插入顺序会影响页分裂与局部性。',
        '缓存优先于直读磁盘：已进入缓冲池的热页可重复使用，但缓存不是容量无限的，旧页也会被淘汰。',
        '脏页延迟但有调度：修改先作用于内存，后台按规则写回；COMMIT（提交，确认本组修改生效）并不等于所有脏页已经刷盘。',
        'checkpoint 控制推进节奏：分批刷盘可限制待恢复工作量，也能避免redo（重做日志，记录修改以便恢复）无节制增长。',
      ],
      history: [
        { when: '1995 年', what: 'InnoDB 引擎发布并在随后进入 MySQL 生态', why: '为 MySQL 提供具备事务能力与较高并发处理能力的存储方案。' },
        { when: '2000 年代', what: '缓冲池、脏页刷盘和检查点机制逐步成熟', why: '用内存缓存吸收随机读，并把随机写转换为有序、可调度的页写回。' },
        { when: '2010 年起', what: 'InnoDB 成为 MySQL 默认存储引擎并持续优化', why: '页结构、崩溃恢复和多版本读取成为默认关系型工作负载的重要基础。' },
      ],
    },
    capabilities: [
      { name: '按主键组织行', sentence: '用聚簇索引保存完整行，使按主键定位时能够沿树找到行所在叶子页。' },
      { name: '缓存数据页', sentence: '用缓冲池保留常用页，减少对数据文件的重复读取。' },
      { name: '延迟并调度脏页', sentence: '先修改内存页，再由后台或检查点分批刷盘，而不是每行都同步写文件。' },
      { name: '推进检查点', sentence: '记录刷盘进度并控制待恢复页，帮助崩溃恢复和日志空间管理。' },
      { name: '持久保存到数据文件', sentence: '把表与索引页写回数据文件，使数据在正常重启后仍可读取。' },
    ],
    path: {
      intent: '书店售出两本《MySQL 实战》，观察主键为 1 的行所在页如何从干净变为脏，再通过 checkpoint 写回数据文件；随后修改另一本书，确认未刷盘页仍保留在缓冲池。',
      environment: '纯内存 Python 模拟：固定三本图书，每页容量标记为 16KB；buffer 与 disk 是两个普通字典，不访问任何真实文件或数据库。',
      steps: [
        { title: '准备数据文件与主键', description: '书店已有主键 1、2、3 的三行图书。聚簇索引按主键排列，模拟把三行装入页 7 与页 8；数据文件中的 disk 是尚未修改的持久版本。', terms: [{ name: '主键（primary key）', definition: '表中用来唯一标识一行的字段；InnoDB 聚簇索引通常按它组织行。' }, { name: '聚簇索引', definition: '叶子节点直接保存完整表行的索引，行与主键索引不分离。' }], state: 'disk：页7含图书1、2，页8含图书3；buffer 尚未装页。' },
        { title: '把页读入缓冲池', description: '按主键 1 查找时，先把页 7 从 disk 复制到 buffer。页大小为 16KB，复制以整页为单位；此时页内容与 disk 相同，是干净页。', terms: [{ name: '页（page）', definition: 'InnoDB 常见的固定大小读写单位，默认通常为 16KB，可包含多行。' }, { name: '缓冲池', definition: '缓存数据页和索引页的内存区域，用来减少磁盘读取。' }], state: '页7进入 buffer；dirty=False；buffer 与 disk 的图书1库存均为12。' },
        { title: '修改缓冲池中的行', description: '售出两本书，主键 1 的库存从 12 改为 10。只修改 buffer 中的页 7 并把 dirty 标为 True；disk 仍是 12，说明修改尚未写回数据文件。', terms: [{ name: '脏页（dirty page）', definition: '内存中已修改但磁盘版本尚未同步的页。' }, { name: '库存', definition: '某本书当前可售数量；本例用图书行中的 stock 字段表示。' }], state: 'buffer 页7库存=10、dirty=True；disk 页7库存=12；脏页数=1。' },
        { title: '用 checkpoint 刷脏页', description: 'checkpoint 选择已经修改的页，把 buffer 内容复制回 disk，再把 dirty 清零。刷盘顺序可以分批进行；这个教学模型一次刷完，真实引擎会交错进行更多工作。', terms: [{ name: 'checkpoint（检查点）', definition: '记录并推进页刷盘进度的机制，用于控制恢复工作量与日志增长。' }, { name: '刷盘', definition: '把缓冲池中的页内容写回数据文件，使磁盘版本向前推进。' }], state: 'disk 页7库存=10；buffer 页7库存=10、dirty=False；脏页数=0。' },
        { title: '再次修改另一页', description: '主键 3 的库存从 5 改为 4，页 8 被读入缓冲池并变脏。checkpoint 只处理脏页，因此不需要因为一次销售重写所有干净页。', terms: [{ name: '数据文件（data file）', definition: '实际保存 InnoDB 表空间页的磁盘文件；这里只模拟其持久内容。' }, { name: '页命中', definition: '需要的页已经在缓冲池中，可以直接使用而不必再次从数据文件读取。' }], state: 'buffer 页8库存=4、dirty=True；disk 页8库存=5；脏页数=1。' },
        { title: '区分内存状态与磁盘状态', description: '此刻查询可从缓冲池看到库存 4，但数据文件仍是旧值 5。下一轮 checkpoint 才会让 disk 同步；这说明 COMMIT、缓存可见与脏页落盘是不同阶段。', terms: [{ name: 'COMMIT（提交）', definition: '确认一个事务中的修改生效；它不承诺所有相关脏页立即写回数据文件。' }, { name: '崩溃恢复', definition: '数据库重启后根据日志等机制恢复一致状态的过程。' }], state: '可查询库存=4；disk 库存=5；等待下一次 checkpoint。' },
      ],
      stateTable: {
        columns: ['阶段', '涉及页', 'buffer 内容', 'dirty', 'disk 内容', '结果'],
        rows: [
          ['初始持久数据', '7、8', '尚未载入', '无', '页7图书1=12、2=8；页8图书3=5', '数据文件保存三本书'],
          ['读入页7', '7', '图书1=12、2=8', 'False', '与 buffer 相同', '干净页进入缓冲池'],
          ['图书1售出2本', '7', '图书1=10、2=8', 'True', '图书1仍为12', '只修改内存，脏页数=1'],
          ['checkpoint 刷盘', '7', '图书1=10、2=8', 'False', '图书1同步为10', '脏页数=0'],
          ['图书3售出1本', '8', '图书3=4', 'True', '图书3仍为5', '另一页变脏，干净页不重写'],
          ['提交后观察', '7、8', '图书1=10、3=4', '页8=True', '图书1=10、3=5', '查询可见新值，磁盘尚未全部同步'],
        ],
      },
      summary: 'InnoDB 用聚簇索引按主键保存行，以页为读写单位，通过缓冲池减少磁盘访问；修改产生脏页，checkpoint 分批将其写回数据文件。缓冲池可见、事务提交和脏页刷盘不是同一件事。',
    },
    costs: [
      { choice: '较大缓冲池', cost: '可缓存更多页并提高命中率，但占用更多内存，挤压系统与其他组件；命中率也不等于查询一定快。', misread: '缓冲池越大，所有 SQL 都会自动变快。' },
      { choice: '延迟刷脏页', cost: '降低写入延迟并允许合并写入，但崩溃恢复需要更多日志工作，检查点滞后也可能带来停顿。', misread: '脏页没刷盘就表示事务一定没有提交。' },
      { choice: '按主键聚簇存储', cost: '主键查找直接且叶子保存整行，但过长主键、随机插入或频繁页分裂会放大二级索引与写入成本。', misread: '主键只是逻辑编号，与行在磁盘上的组织无关。' },
      { choice: '默认 16KB 页', cost: '页大小适配许多行与索引组合，但超短行可能浪费空间，超大行还可能使用页外存储；修改页大小也不是普通调优捷径。', misread: '每个 16KB 页只能放一行，或一行永远不超过 16KB。' },
    ],
    example: {
      title: '在内存中观察书店库存页变脏与 checkpoint 刷盘',
      intent: '两条命令用同一组固定图书模拟 InnoDB 的核心搬运过程：第一条跟踪单页修改，第二条同时处理多个脏页。',
      setup: '只需 Python 3 标准库；command 会优先选择 python3，不存在时选择 python。脚本仅操作内存字典，不连接 MySQL、不联网、不启动子进程、不写业务文件。',
      terms: [
        { name: 'buffer / disk', definition: '脚本里分别代表缓冲池和数据文件的字典；修改 buffer 不会自动改变 disk。' },
        { name: 'dirty', definition: '页的布尔状态标记，True 表示缓冲池版本比数据文件版本新。' },
      ],
      diagram: {
        kind: 'flow',
        title: '一页图书数据从读取到刷盘',
        caption: '主键找到页，页进入缓冲池；修改产生脏页，checkpoint 再把新值送回数据文件。',
        items: [
          { title: '① 整页读取', detail: '按主键1定位页7，把16KB页从数据文件复制到缓冲池。', tag: '页', tone: 'blue' },
          { title: '② 内存修改', detail: '库存12改为10，页7标脏；同一时刻磁盘仍保存12。', tag: '脏页', tone: 'orange' },
          { title: '③ 检查点写回', detail: 'checkpoint把页7复制到disk并清除dirty，磁盘库存推进到10。', tag: '刷盘', tone: 'green' },
        ],
        footnote: '脚本把一页简化为两行字典；真实页还包含记录头、目录、空闲空间和事务信息。',
      },
      commands: [
        {
          title: '模拟主键定位、脏页产生和一次 checkpoint',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

BOOKS = {1: ("MySQL实战", 12), 2: ("Python入门", 8), 3: ("算法笔记", 5)}
ORDERS = [("O1001", 1, 2)]
PAGE_SIZE = 16 * 1024
disk = {7: {1: list(BOOKS[1]), 2: list(BOOKS[2])}, 8: {3: list(BOOKS[3])}}
buffer = {}
dirty = {}

def load_page(page_id):
    if page_id not in buffer:
        buffer[page_id] = {key: value.copy() for key, value in disk[page_id].items()}
        dirty[page_id] = False
        print(f"读页 页号={page_id} 大小={PAGE_SIZE}B 来源=datafile")

def locate(book_id):
    for page_id, rows in buffer.items():
        if book_id in rows:
            return page_id
    for page_id, rows in disk.items():
        if book_id in rows:
            load_page(page_id)
            return page_id
    raise KeyError(book_id)

print(f"固定图书={BOOKS} 既有订单={ORDERS}")
page_id = locate(1)
print(f"主键定位 主键=1 页号={page_id} 库存={buffer[page_id][1][1]} 脏页={dirty[page_id]}")
buffer[page_id][1][1] -= 2
dirty[page_id] = True
print(f"售出2本 缓冲池库存={buffer[page_id][1][1]} 数据文件库存={disk[page_id][1][1]} 脏页数={sum(dirty.values())}")
for dirty_id in [pid for pid, flag in dirty.items() if flag]:
    disk[dirty_id] = {key: value.copy() for key, value in buffer[dirty_id].items()}
    dirty[dirty_id] = False
    print(f"checkpoint 刷盘页={dirty_id} 数据文件库存={disk[dirty_id][1][1]}")
print(f"最终状态=页{page_id}库存{buffer[page_id][1][1]} 磁盘库存{disk[page_id][1][1]} 脏页数{sum(dirty.values())} 订单{ORDERS}")
PY`,
          output: `固定图书={1: ('MySQL实战', 12), 2: ('Python入门', 8), 3: ('算法笔记', 5)} 既有订单=[('O1001', 1, 2)]
读页 页号=7 大小=16384B 来源=datafile
主键定位 主键=1 页号=7 库存=12 脏页=False
售出2本 缓冲池库存=10 数据文件库存=12 脏页数=1
checkpoint 刷盘页=7 数据文件库存=10
最终状态=页7库存10 磁盘库存10 脏页数0 订单[('O1001', 1, 2)]
`,
          expect: '库存先在缓冲池变为10而磁盘仍为12，checkpoint 后磁盘才变为10，最终脏页数为0。',
          note: '已用 Python 标准库离线执行；PAGE_SIZE 只表示概念，脚本不创建真实16KB页。',
        },
        {
          title: '模拟两本书变脏后只刷脏页',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

BOOKS = {1: ("MySQL实战", 12), 2: ("Python入门", 8), 3: ("算法笔记", 5)}
ORDERS = [("O1001", 1, 2)]
disk = {7: {1: list(BOOKS[1]), 2: list(BOOKS[2])}, 8: {3: list(BOOKS[3])}}
buffer = {7: {1: list(BOOKS[1]), 2: list(BOOKS[2])}, 8: {3: list(BOOKS[3])}}
dirty = {7: False, 8: False}
print(f"初始状态 缓冲池页={sorted(buffer)} 脏页={[p for p in sorted(dirty) if dirty[p]]} 订单={ORDERS}")
buffer[7][1][1] -= 2
buffer[8][3][1] -= 1
dirty[7] = dirty[8] = True
print(f"两笔销售后 图书1库存={buffer[7][1][1]} 图书3库存={buffer[8][3][1]} 脏页={[p for p in sorted(dirty) if dirty[p]]}")
print(f"刷盘前磁盘 图书1={disk[7][1][1]} 图书3={disk[8][3][1]}")
for page_id in [7, 8]:
    disk[page_id] = {key: value.copy() for key, value in buffer[page_id].items()}
    dirty[page_id] = False
    print(f"checkpoint 页={page_id} 已写回 剩余脏页={[p for p in sorted(dirty) if dirty[p]]}")
print(f"最终状态=图书1库存{disk[7][1][1]} 图书2库存{disk[7][2][1]} 图书3库存{disk[8][3][1]} 脏页数{sum(dirty.values())} 订单{ORDERS}")
PY`,
          output: `初始状态 缓冲池页=[7, 8] 脏页=[] 订单=[('O1001', 1, 2)]
两笔销售后 图书1库存=10 图书3库存=4 脏页=[7, 8]
刷盘前磁盘 图书1=12 图书3=5
checkpoint 页=7 已写回 剩余脏页=[8]
checkpoint 页=8 已写回 剩余脏页=[]
最终状态=图书1库存10 图书2库存8 图书3库存4 脏页数0 订单[('O1001', 1, 2)]
`,
          expect: '页7、页8都变脏；刷盘前磁盘仍是旧库存，逐页写回后两页都变干净，干净图书2保持库存8。',
          note: '已用 Python 标准库离线执行；真实 checkpoint 会考虑日志序号、最久未刷盘页和写入压力，这里只演示核心状态变化。',
        },
      ],
      checkpoints: [
        '能说明 InnoDB 通常以16KB页为读写单位，而一行不等于一个页',
        '能区分聚簇索引、完整行、缓冲池和数据文件的职责',
        '看到库存新值与磁盘旧值并存时，能判断该页处于脏状态',
        '能解释 checkpoint 刷盘与事务提交不是同一个时间点',
      ],
      safety: '教学脚本没有真实数据库权限，也不会写磁盘。生产环境不要手动修改 InnoDB 数据文件；调整缓冲池或刷盘参数前，应结合内存、延迟和恢复目标评估。',
    },
    boundaries: {
      blocks: ['用内存缓存减少重复读页', '按主键组织并定位完整行', '把分散的脏页修改分批写回数据文件', '用检查点推进恢复进度并约束日志增长'],
      notBlocks: ['保证所有查询只读内存', '让 COMMIT 立即刷完所有脏页', '自动选择最优主键或索引', '替代备份、日志恢复和容量规划'],
    },
  },
  {
    id: 'mysql-index-btree',
    track: 'mysql',
    title: '索引与 B+ 树：怎样少读页',
    english: 'INDEXES / B+ TREES / FEWER PAGE READS',
    summary: '索引是帮助数据库按某些值快速定位的辅助结构；InnoDB 常用 B+ 树保存索引。B+ 树是一种所有叶子处于同一层、叶子按键有序排列的多层查找树，根节点负责入口，内部节点指路，叶子节点保存索引项。它用很少的页读取定位键或范围，配合聚簇索引、二级索引与覆盖索引减少回表。',
    icon: 'layers',
    group: '存储与索引',
    dependencies: ['mysql-innodb-storage'],
    dependents: [],
    philosophy: {
      problem: '书店有一万条库存记录时，逐行翻找就像从第一本书开始挨个检查。数据库真正昂贵的往往是读取磁盘页，而不是比较几个整数；好的索引要让一次查找经过少量页，并让范围查询连续扫描。',
      rejects: '索引不是“给每个字段都建一个，查询就会更快”。二级索引只保存索引列与主键，找到主键后可能还要回聚簇索引取整行；写入时也要维护索引，索引过多会增加空间和更新时间。',
      counter: '把 B+ 树想成多层目录：根是总入口，内部节点像章节索引，叶子像连续的书目页。每次比较都能排除一大段范围，三层树即可在一万键中找到目标；但目录只列书名时，若还需要价格和库存，仍要按主键回到书架取完整行。',
    },
    design: {
      abstractions: [
        { name: 'B+ 树（B+ tree）', role: '一种平衡的多层有序查找树，内部节点保存分隔键和子页指针，所有实际索引项都在同一层叶子页。' },
        { name: '根、内部与叶子节点', role: '根是查找入口，内部节点帮助选择下一层，叶子保存键与指向行或下一叶子的信息；三层高度可覆盖大量键。' },
        { name: '有序范围扫描', role: '先定位范围起点，再沿叶子页顺序读取，适合 BETWEEN、大于、小于和 ORDER BY 等需求。' },
        { name: '聚簇索引与二级索引', role: '聚簇索引叶子保存完整行；二级索引叶子通常保存索引列和主键，二者职责不同。' },
        { name: '回表（bookmark lookup）', role: '通过二级索引取得主键后，再访问聚簇索引获取未包含在二级索引中的列。' },
        { name: '覆盖索引与最左前缀', role: '覆盖索引让查询所需列都在索引中，可避免回表；联合索引按列顺序组成有序键，通常从最左列开始才能有效缩小范围。' },
      ],
      principles: [
        '树高而不是键数量决定单点查找成本：增加十倍键通常只增加少量层数，每层仍只读取少量页。',
        '叶子有序支持范围读取：找到起点后可沿叶子链前进，不必为每个范围键重新从根查找。',
        '二级索引不是完整行副本：需要其他列时通常要用主键回聚簇索引，随机主键可能带来额外页读取。',
        '覆盖索引用空间换回表：把常用查询列放进索引，可减少访问，但索引体积与维护成本随之增加。',
        '联合索引遵守最左前缀：索引(a,b)可按a或(a,b)定位，却通常不能只靠b跳过a；是否真正命中还要看查询条件与执行计划。',
        '写入与读取需要平衡：插入、更新和删除可能维护多棵树，索引越多不代表系统越快。',
      ],
      history: [
        { when: '1970 年', what: 'B 树由 Rudolf Bayer 与 Edward McCreight 提出', why: '为磁盘等慢速存储设计平衡树，用较少层数组织大量有序键。' },
        { when: '1970 年代至 1980 年代', what: 'B+ 树将记录集中到叶子并支持顺序链接', why: '提高范围扫描和分页效率，同时让内部节点容纳更多分隔键。' },
        { when: '1990 年代起', what: '数据库索引广泛采用 B+ 树及聚簇、二级索引组合', why: '把点查找、范围扫描与按主键取行组织成可预测的页访问模型。' },
      ],
    },
    capabilities: [
      { name: '快速定位单个键', sentence: '从根到内部节点再到叶子逐层缩小范围，用少量页读取找到目标。' },
      { name: '扫描有序范围', sentence: '定位范围起点后顺序访问叶子，减少全表逐页过滤。' },
      { name: '取得二级索引主键', sentence: '先查索引列，再拿到主键，为回表或覆盖查询提供入口。' },
      { name: '避免回表', sentence: '当查询所需字段都在索引中时直接得到结果，不再访问聚簇索引。' },
      { name: '利用最左前缀', sentence: '按联合索引从左侧开始的列组织条件，使有序结构真正缩小查找范围。' },
    ],
    path: {
      intent: '在一万条按主键排列的库存记录中查找主键 9876，统计根、内部和叶子页读取；再模拟按书名查库存，比较二级索引回表、覆盖索引和最左前缀。',
      environment: '纯内存 Python 模型：10,000 个键来自固定书店库存清单，每个叶子最多128键，内部节点最多128个子页；页读取数按模型计算，不代表特定服务器的实测值。',
      steps: [
        { title: '把库存建成有序叶子页', description: '主键1至10000对应固定书店的库存记录，每128个键放入一个叶子页。叶子按键升序保存，页内可使用二分查找，避免逐个比较全部键。', terms: [{ name: '键（key）', definition: '索引用于排序和定位的值，例如图书主键。' }, { name: '叶子页', definition: 'B+ 树最底层、保存实际索引项的页。' }], state: '79个叶子页；每页最多128键；总键数10000。' },
        { title: '增加内部节点和根', description: '79个叶子用1个内部页管理；根再指向这个内部页。分隔键是每棵子树的最小键，查找9876时先选择包含它的子树，再选择叶子。', terms: [{ name: '根节点', definition: '每次从树顶进入的节点，是查找的固定入口。' }, { name: '内部节点', definition: '不保存最终索引项、只保存分隔键和子页指针的中间层。' }], state: '高度=3层；根1页、内部1页、叶子79页；总页数81。' },
        { title: '查找9876并统计页数', description: '从根读取1页，再从内部页读取1页，最后读取对应叶子1页。二分查找排除同页大多数键，三次页读取即可定位主键9876。', terms: [{ name: '二分查找', definition: '在有序序列中每次比较中间位置，从而把候选范围约减一半。' }, { name: '树高', definition: '从根到叶子的层数；InnoDB 查询通常按经过的页数估算成本。' }], state: '查找9876：根、内部、叶子各1页；共3页；命中库存记录。' },
        { title: '从起点扫描连续范围', description: '查询主键9800到9850时，先按9800定位一次，再在叶子里顺序读取51个键。这个范围落在同一叶子页，因此仍只读3页，而不是51次从根查找。', terms: [{ name: '范围扫描', definition: '从有序起点开始连续读取一段键，适合连续区间。' }, { name: '叶子链表', definition: '把相邻叶子页按顺序连接的逻辑链，使范围查询可自然前进。' }], state: '范围9800—9850返回51键；读取3页；未越页。' },
        { title: '比较全表扫描', description: '如果不用索引而要访问全部聚簇页，需要读取81页。这个模型按每个索引页一页计数，真实 InnoDB 还有页结构、缓存命中和优化器选择。', terms: [{ name: '全表扫描', definition: '按聚簇索引的叶子页顺序读取整张表，不利用目标键缩小入口。' }, { name: '优化器', definition: '数据库根据统计信息、索引与代价估算选择执行方式的组件。' }], state: '单点索引=3页；全表=81页；页读取比=27.0。' },
        { title: '处理二级索引与回表', description: '按书名查询时，二级索引先得到主键。若还需库存，就要回聚簇索引取行；把书名和库存都放进覆盖索引后，可以直接从索引返回。', terms: [{ name: '二级索引', definition: '独立于聚簇索引的索引，叶子通常包含索引列和对应主键。' }, { name: '回表', definition: '用二级索引得到主键后，再到聚簇索引读取完整行。' }], state: '普通书名索引：索引页+聚簇页；覆盖索引：只读索引页。' },
        { title: '检查联合索引最左前缀', description: '联合索引(书名,主键)可以先按书名缩小范围，再用主键定位；若只给主键而跳过书名，前面的书名取值不确定，通常无法利用整个有序结构高效定位。', terms: [{ name: '联合索引', definition: '由多个列按固定顺序共同组成的索引。' }, { name: '最左前缀', definition: '联合索引从左侧第一列开始、连续使用若干列的前缀规则。' }], state: '按书名可用；按书名+主键可用；只给主键通常需扫描该索引。' },
      ],
      stateTable: {
        columns: ['阶段', '查询目标', '树层或索引', '读取页数', '可见结果', '关键判断'],
        rows: [
          ['构建叶子', '主键1—10000', '79个叶子页', '尚未查询', '每页最多128键', '键在叶内有序'],
          ['建立上层', '任意键', '根+内部+叶子', '尚未查询', '三层树', '内部页只负责指路'],
          ['单点查找', '主键9876', '根、内部、叶子', '3', '库存记录命中', '每层一次页读取'],
          ['范围扫描', '9800—9850', '同一叶子范围', '3', '51个连续键', '定位一次后顺序扫描'],
          ['全表对照', '全部10000键', '全部索引页', '81', '完整遍历', '单点索引少读78页'],
          ['二级索引', '书名=MySQL实战，需库存', '书名索引+聚簇索引', '2（教学模型）', '先主键再整行', '需要回表'],
          ['最左前缀', '只给主键9876', '(书名,主键)索引', '需扫描索引页', '书名不固定', '跳过左列不能高效定位'],
        ],
      },
      summary: 'B+ 树用少量层页完成定位，用有序叶子完成范围扫描；二级索引提供主键入口，覆盖索引避免回表，联合索引通常需要遵守最左前缀。索引减少读取，也增加空间和写入维护成本。',
    },
    costs: [
      { choice: '增加索引', cost: '可显著减少定位与排序读取，但占用磁盘和缓冲池，并让插入、更新、删除维护更多页。', misread: '索引越多，所有查询和写入都会更快。' },
      { choice: '覆盖索引', cost: '避免回表并提升稳定性，但索引列变长、体积变大，写入放大也更明显。', misread: '覆盖索引是一份可以随意扩张的完整表副本。' },
      { choice: '低树高与范围扫描', cost: 'B+ 树以较少页覆盖大量键，但热点页竞争、页分裂和随机回表仍可能造成延迟。', misread: '树只有三层，所以任何索引查询都固定只需三次磁盘读取。' },
      { choice: '联合索引', cost: '一次维护可服务多种前缀查询，但列顺序决定适用场景，错序会让索引难以发挥作用。', misread: '联合索引中的每一列都能独立高效查找。' },
    ],
    example: {
      title: '万键 B+ 树查找、范围扫描与索引策略对照',
      intent: '第一条命令构造真实有序的三层树并统计页数；第二条用固定书店数据对比回表、覆盖索引和最左前缀。',
      setup: '只需 Python 3 标准库；command 使用 python3 优先、python 兜底的 Bash 检测。两条脚本均离线，库存和订单固定，不访问真实 MySQL。',
      terms: [
        { name: 'fanout=128', definition: '教学模型中每个内部节点最多指向128个子页，每个叶子最多保存128个键。' },
        { name: '页读取数', definition: '脚本按访问的节点页计数；缓冲池可能消除部分真实磁盘读取，本模型忽略缓存命中差异。' },
      ],
      diagram: {
        kind: 'layers',
        title: '三层树覆盖一万个主键',
        caption: '根选择内部页，内部页选择叶子页，叶子保存实际键；范围查询从起点顺着叶子前进。',
        items: [
          { title: '根节点｜1页', detail: '固定查找入口，本模型只指向一个内部页。', tag: '第1层', tone: 'blue' },
          { title: '内部节点｜1页', detail: '用每棵子树的最小键作分隔，选择79个叶子之一。', tag: '第2层', tone: 'blue' },
          { title: '叶子节点｜79页', detail: '每页最多128键，共保存10000个主键；9876落在其中一页。', tag: '第3层', tone: 'green' },
        ],
        footnote: '总81页，单点查找读取3页；这里只表达 B+ 树结构，不模拟 InnoDB 的页内槽目录。',
      },
      commands: [
        {
          title: '万键有序树定位9876并比较全表页数',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import bisect
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

BOOK_NAMES = ("MySQL实战", "Python入门", "算法笔记")
FANOUT = 128
keys = list(range(1, 10001))
leaves = [keys[i:i + FANOUT] for i in range(0, len(keys), FANOUT)]
separators = [page[0] for page in leaves]
root = [0]
internal = [separators]
row_by_key = {key: (BOOK_NAMES[(key - 1) % 3], 12 - ((key - 1) // 3) % 9) for key in keys}
orders = [("O1001", 1, 2)]
reads = []

def lookup(target):
    reads.clear()
    reads.append("root")
    child = bisect.bisect_right(separators, target) - 1
    reads.append("internal")
    leaf = leaves[child]
    pos = bisect.bisect_left(leaf, target)
    reads.append(f"leaf{child}")
    return pos < len(leaf) and leaf[pos] == target

print(f"库存键数={len(keys)} 每叶容量={FANOUT} 叶子页={len(leaves)} 内部页={len(internal)} 根页={len(root)}")
found = lookup(9876)
name, stock = row_by_key[9876]
print(f"单点查找 主键=9876 命中={found} 图书={name} 库存={stock} 读取路径={'->'.join(reads)}")
print(f"单点读取页数={len(reads)}")
lookup(9800)
start_page = bisect.bisect_right(separators, 9800) - 1
leaf = leaves[start_page]
lo = bisect.bisect_left(leaf, 9800)
hi = bisect.bisect_right(leaf, 9850)
result = leaf[lo:hi]
print(f"范围扫描 9800-9850 返回键数={len(result)} 首键={result[0]} 末键={result[-1]} 读取页数={len(reads)}")
total_pages = len(root) + len(internal) + len(leaves)
print(f"全表扫描 库存键数={len(keys)} 读取页数={total_pages} 既有订单={orders}")
print(f"最终状态=主键9876定位成功 单点3页 范围51键 全表{total_pages}页 节省{total_pages - 3}页 库存{stock} 订单{orders}")
PY`,
          output: `库存键数=10000 每叶容量=128 叶子页=79 内部页=1 根页=1
单点查找 主键=9876 命中=True 图书=算法笔记 库存=6 读取路径=root->internal->leaf77
单点读取页数=3
范围扫描 9800-9850 返回键数=51 首键=9800 末键=9850 读取页数=3
全表扫描 库存键数=10000 读取页数=81 既有订单=[('O1001', 1, 2)]
最终状态=主键9876定位成功 单点3页 范围51键 全表81页 节省78页 库存6 订单[('O1001', 1, 2)]
`,
          expect: '树有79个叶子、1个内部页和1个根页；9876命中且单点读取3页，9800—9850返回51键，全表扫描81页。',
          note: '已用 Python 标准库离线执行；库存记录由固定三本书循环生成，因此9876对应《算法笔记》、库存6。',
        },
        {
          title: '对比二级索引回表、覆盖索引和最左前缀',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

BOOKS = {1: ("MySQL实战", 59, 12), 2: ("Python入门", 45, 8), 3: ("算法笔记", 52, 5)}
ORDERS = [("O1001", 1, 2)]
name_index = sorted((name, book_id) for book_id, (name, price, stock) in BOOKS.items())
cover_index = sorted((name, book_id, stock) for book_id, (name, price, stock) in BOOKS.items())
target_name = "MySQL实战"
ids = [book_id for name, book_id in name_index if name == target_name]
cover_hits = [(book_id, stock) for name, book_id, stock in cover_index if name == target_name]
missing_title_hits = [entry for entry in name_index if entry[1] == 2]
print(f"固定库存={BOOKS} 订单={ORDERS}")
print(f"二级索引 条件=书名:{target_name} 需库存 索引命中主键={ids} 索引页=1 聚簇页={len(ids)} 回表=True 总页数={1 + len(ids)}")
print(f"覆盖索引 条件=书名:{target_name} 需库存 索引结果={cover_hits} 索引页=1 聚簇页=0 回表=False 总页数=1")
print(f"最左前缀 联合索引=(书名,主键) 条件=书名:{target_name} 可用=True 命中={ids}")
print(f"最左前缀 联合索引=(书名,主键) 条件=仅主键:2 书名未定 需扫描索引 命中={missing_title_hits}")
print(f"最终状态=书名{target_name}库存{BOOKS[1][2]} 回表2页 覆盖1页 跳过最左列需扫描 订单{ORDERS}")
PY`,
          output: `固定库存={1: ('MySQL实战', 59, 12), 2: ('Python入门', 45, 8), 3: ('算法笔记', 52, 5)} 订单=[('O1001', 1, 2)]
二级索引 条件=书名:MySQL实战 需库存 索引命中主键=[1] 索引页=1 聚簇页=1 回表=True 总页数=2
覆盖索引 条件=书名:MySQL实战 需库存 索引结果=[(1, 12)] 索引页=1 聚簇页=0 回表=False 总页数=1
最左前缀 联合索引=(书名,主键) 条件=书名:MySQL实战 可用=True 命中=[1]
最左前缀 联合索引=(书名,主键) 条件=仅主键:2 书名未定 需扫描索引 命中=[('Python入门', 2)]
最终状态=书名MySQL实战库存12 回表2页 覆盖1页 跳过最左列需扫描 订单[('O1001', 1, 2)]
`,
          expect: '普通书名索引得到主键1后还需1个聚簇页；覆盖索引直接返回库存12；只给联合索引右列主键2时，无法跳过书名定位。',
          note: '已用 Python 标准库离线执行；三条记录假设同页，页数是教学对照，不是真实执行计划承诺。',
        },
      ],
      checkpoints: [
        '能指出根、内部节点、叶子节点在查找中的不同作用',
        '能解释为什么有序叶子可连续扫描范围，而不必对每个键重新从根查找',
        '能区分二级索引、聚簇索引、回表与覆盖索引',
        '能说明联合索引最左前缀，并知道实际效果应结合执行计划验证',
      ],
      safety: '教学脚本没有真实索引。生产环境添加索引前应检查查询、写入频率、数据分布和空间；先用 EXPLAIN 等只读方式观察计划，不要盲目复制示例索引。',
    },
    boundaries: {
      blocks: ['按主键或索引列快速定位', '支持有序范围扫描与排序', '通过覆盖索引减少回表', '利用联合索引前缀服务多类查询'],
      notBlocks: ['保证每个查询都选择索引', '消除所有慢查询或锁竞争', '让索引维护不占空间和写入成本', '仅凭一条示例就证明某索引在真实数据中最优'],
    },
  },
  {
    id: 'mysql-transactions',
    track: 'mysql',
    title: '事务与 ACID：一组操作怎样一起成功',
    english: 'TRANSACTIONS / ACID / ATOMICITY',
    summary: '事务是一组必须作为整体处理的数据库操作，例如“扣库存并插订单”。ACID 是原子性、一致性、隔离性和持久性四个保证的简称：要么整组成功，要么整组撤销；约束保持成立；并发事务按隔离规则互相影响；已提交结果在正常恢复后仍存在。任一步失败都应 ROLLBACK（回滚，撤销本组修改），而不是只修失败的那一行。',
    icon: 'workflow',
    group: '存储与索引',
    dependencies: ['mysql-sql-result-set', 'mysql-innodb-storage'],
    dependents: [],
    philosophy: {
      problem: '书店销售至少包含两步：减少图书库存，再创建订单。如果库存扣了但订单没插入，账面会少一本书；如果订单插入但库存没扣，就可能超卖。网络中断、约束冲突和进程异常都可能出现在两步之间。',
      rejects: '事务不是把两条 SQL 发得快一点，也不是出现错误后自动重试。BEGIN 只开始一组操作，COMMIT 才确认生效；ROLLBACK 会撤销这组修改。约束冲突不是事务帮你猜出正确业务值，而是让这组操作失败。',
      counter: '把事务想成一张销售草稿：先在工作副本上扣库存、填订单，任何一项不合法就整张作废；全部合法才签字生效。草稿期间的修改对其他事务是否可见，由隔离性规则决定；签字后的恢复保证由持久性机制提供。',
    },
    design: {
      abstractions: [
        { name: '事务（transaction）', role: '由 BEGIN 开始、COMMIT 或 ROLLBACK 结束的一组数据库操作，是业务正确性的处理边界。' },
        { name: 'BEGIN / COMMIT / ROLLBACK', role: '分别表示开始工作、确认整组修改生效、撤销整组尚未提交的修改。' },
        { name: '原子性（atomicity）', role: '事务内全部操作成功才整体生效；任一步失败时，已做的修改也随回滚撤销。' },
        { name: '一致性（consistency）', role: '事务前后都满足声明的约束与业务不变量，例如库存非负、订单引用存在的图书。' },
        { name: '隔离性（isolation）', role: '多个并发事务彼此能看到什么、何时看到，由隔离级别与锁等机制控制。' },
        { name: '持久性（durability）', role: '事务成功提交后，其结果应能跨进程退出和正常崩溃恢复保留。' },
      ],
      principles: [
        '先定义业务整体：库存扣减与订单插入属于同一事务边界，不能把两条 SQL 的暂时成功误认为业务成功。',
        '失败就整组回滚：已经修改的行也必须恢复，不能只撤销最后失败的那条语句。',
        '约束是一致性守门员：主键、外键、非空、库存非负等规则失败时，应让事务失败而不是悄悄写入半成品。',
        '隔离不等于互不影响：并发事务可能看到不同版本或等待锁，具体可见性取决于隔离级别与语句类型。',
        '提交是持久性承诺点：COMMIT 成功后依赖日志等恢复机制保留结果，不表示所有数据页已同步刷盘。',
      ],
      history: [
        { when: '1970 年代', what: '事务与恢复理论逐步形成系统化方法', why: '多步更新面对故障时，需要明确原子提交与恢复规则。' },
        { when: '1983 年', what: 'Theo Härder 与 Andreas Reuter 提出 ACID 术语', why: '用四个字母概括可靠事务处理的核心保证。' },
        { when: '1990 年代起', what: 'MySQL 等数据库引入并完善事务存储引擎', why: '让关系型应用在并发和故障场景下声明业务操作的原子边界。' },
      ],
    },
    capabilities: [
      { name: '整体提交或撤销', sentence: '把扣库存与插订单绑定为一个原子单元，失败时撤销全部修改。' },
      { name: '维护约束一致', sentence: '在提交前检查库存非负、订单编号唯一和图书必须存在等条件。' },
      { name: '控制并发可见性', sentence: '通过隔离级别让事务在并发写入时按明确规则读取或等待。' },
      { name: '提供提交恢复点', sentence: '成功提交后保留一组可恢复的变更，避免正常故障让已确认结果消失。' },
      { name: '隔离失败与重试', sentence: '把业务失败与成功状态分开，让应用决定是否修正输入或重试整个事务。' },
    ],
    path: {
      intent: '执行“主键1库存减2、插入O1002订单”；先观察成功提交，再让订单引用不存在的图书，验证库存修改也随事务回滚。',
      environment: '纯内存 Python 模型：固定三本图书与O1001既有订单，books 是持久状态，tx_books 与 tx_orders 是事务工作副本。',
      steps: [
        { title: '明确销售不变量与约束', description: '业务要求图书必须存在、购买数量大于0、库存足够、订单号唯一。约束是数据库或应用需要维护的规则；任何一条失败，整笔销售都不能算完成。', terms: [{ name: '不变量', definition: '一组操作前后都必须成立的事实，例如库存不能为负。' }, { name: '约束（constraint）', definition: '数据库或业务对数据施加的合法性规则，例如主键不能重复。' }], state: '图书1库存12、2库存8、3库存5；既有订单O1001；没有活动事务。' },
        { title: 'BEGIN 创建工作副本', description: '输入BEGIN后开始事务，并复制books和orders作为工作副本。此后脚本只改副本，持久状态尚未改变。', terms: [{ name: 'BEGIN', definition: '开始一个事务，后续修改先属于该事务工作范围。' }, { name: '工作副本', definition: '教学模型中用于承载未提交修改的临时数据结构。' }], state: '事务=ACTIVE；tx_books与持久books相同；tx_orders=[O1001]。' },
        { title: '扣减库存', description: '检查图书1存在且库存12不小于购买数量2，然后把工作副本库存改为10。扣减在事务内可见，但持久books仍是12。', terms: [{ name: '扣库存', definition: '把某本图书的可售数量减去本次购买数量。' }, { name: '未提交修改', definition: '已作用于当前事务、但还没有通过COMMIT对持久状态生效的修改。' }], state: 'tx_books[1]=10；books[1]=12；订单尚未插入。' },
        { title: '插入订单并提交', description: '成功分支插入O1002，引用图书1、数量2，再检查全部约束。通过后COMMIT把工作副本整体替换持久状态，实现原子性。', terms: [{ name: 'COMMIT（提交）', definition: '确认整个事务的修改生效；本脚本以替换持久状态模拟。' }, { name: '原子性', definition: '一组操作要么全部生效，要么全部不生效，不能只出现一半。' }], state: 'books[1]=10；orders=[O1001,O1002]；事务=COMMITTED。' },
        { title: '重新开始并遇到约束冲突', description: '第二笔销售先把图书3库存从5减为3，再插入引用图书99的O1003。图书99不存在，相当于外键约束失败，脚本抛出异常。', terms: [{ name: '外键约束', definition: '要求子表引用的父表记录存在，例如订单必须指向真实图书。' }, { name: '约束冲突', definition: '待写入数据违反合法性规则，数据库必须拒绝该操作。' }], state: '失败分支：tx_books[3]=3；O1003引用图书99；持久books[3]仍为5。' },
        { title: 'ROLLBACK 撤销整组修改', description: '捕获异常后丢弃工作副本，保留原books和原orders。前面已扣的库存也恢复为5，O1003从未持久存在；应用随后可报告整笔销售失败。', terms: [{ name: 'ROLLBACK（回滚）', definition: '结束事务并撤销其全部未提交修改。' }, { name: '异常（exception）', definition: '程序或规则检测到不能继续正常处理的事件，需要进入失败处理。' }], state: 'books[3]=5；orders仍=[O1001]；事务=ROLLED_BACK；无部分提交。' },
        { title: '核对 ACID 的四条边界', description: '整组成功或撤销体现原子性；约束和不变量体现一致性；本脚本不模拟并发可见性，隔离性由下一模块展开；COMMIT后的持久状态体现持久性的简化模型。', terms: [{ name: 'ACID', definition: '原子性、一致性、隔离性、持久性四个事务保证的合称。' }, { name: '持久性', definition: '成功提交的事务结果在故障恢复后仍应保留。' }], state: '成功销售与失败销售分开记录；失败后库存和订单都保持原样。' },
      ],
      stateTable: {
        columns: ['阶段', '事务状态', '工作副本库存', '工作副本订单', '持久状态', '结果'],
        rows: [
          ['检查规则', '未开始', '无', '无', '图书1=12、3=5；订单O1001', '明确库存、引用、唯一约束'],
          ['BEGIN', 'ACTIVE', '复制books', '复制orders', '尚未改变', '建立事务边界'],
          ['扣图书1库存', 'ACTIVE', '图书1=10', '仍为O1001', '图书1仍为12', '只有一半操作完成'],
          ['COMMIT', 'COMMITTED', '图书1=10', 'O1001、O1002', '整体替换为工作副本', '成功分支整组生效'],
          ['失败销售开始', 'ACTIVE', '图书3先为5', 'O1001', '图书3=5；订单O1001', '新事务重新复制'],
          ['扣库存后插非法订单', 'ACTIVE→FAILED', '图书3=3', '尝试O1003引用99', '持久状态仍未改变', '外键检查失败并抛异常'],
          ['ROLLBACK', 'ROLLED_BACK', '丢弃副本', '丢弃非法订单', '图书3恢复5；仍只有O1001', '已扣库存也撤销'],
        ],
      },
      summary: '事务用 BEGIN、COMMIT 和 ROLLBACK 把多步业务作为整体处理；约束失败时整组撤销。原子性防止半笔销售，一致性守住规则，隔离性管理并发，持久性保护已提交结果。',
    },
    costs: [
      { choice: '扩大事务边界', cost: '可以把更多业务放进一个原子单元，但持锁时间、版本保留和回滚代价可能增加。', misread: '事务越长，越能保证所有并发业务都正确且快速。' },
      { choice: '严格约束与回滚', cost: '阻止不合法状态，但失败事务会消耗连接、日志和计算，并需要应用设计错误提示或重试。', misread: '事务失败只是最后一条SQL没执行，前面修改会保留。' },
      { choice: '持久性提交', cost: '提交需要日志与恢复保证，增加写入开销，但正常故障后不应丢失已确认变更。', misread: 'COMMIT 返回成功就表示所有数据文件页已经同步。' },
      { choice: '应用层重试', cost: '可处理部分暂时失败，但重复执行非幂等销售可能生成多笔订单，必须配合幂等设计和有界重试。', misread: '只要数据库支持回滚，应用就可以无脑重复执行同一事务。' },
    ],
    example: {
      title: '书店购书成功提交与约束失败全部回滚',
      intent: '第一条命令展示正常销售的完整提交；第二条在扣库存后制造订单外键冲突，验证回滚撤销前面的库存修改。',
      setup: '只需 Python 3 标准库；command 使用 python3 优先、python 兜底的 Bash 检测。固定图书与既有订单写在脚本中，不连接数据库、不联网、不启动子进程。',
      terms: [
        { name: 'tx_books / tx_orders', definition: '事务工作副本；只有 COMMIT 成功后脚本才让它们替换持久状态。' },
        { name: 'O1001、O1002、O1003', definition: '固定订单编号，用来观察已存在订单、新订单与被拒绝订单。' },
      ],
      diagram: {
        kind: 'flow',
        title: '购书事务的成功与失败分支',
        caption: '两条 SQL 先改工作副本；全部约束通过才提交，任一步失败都丢弃整个副本。',
        items: [
          { title: '① BEGIN 与扣库存', detail: '复制持久状态，把图书库存减2；此时持久 books 不变。', tag: '草稿', tone: 'blue' },
          { title: '② 插入订单', detail: '订单号、数量与图书引用都必须合法，不能引用不存在的书。', tag: '约束', tone: 'orange' },
          { title: '③ 提交或回滚', detail: '合法则整体COMMIT；引用图书99时抛异常并ROLLBACK库存。', tag: '原子性', tone: 'green' },
        ],
        footnote: '脚本用异常模拟约束冲突；真实数据库还可能因锁等待、连接中断或死锁回滚。',
      },
      commands: [
        {
          title: '购书扣库存并插订单，全部成功后 COMMIT',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

books = {1: {"title": "MySQL实战", "price": 59, "stock": 12}, 2: {"title": "Python入门", "price": 45, "stock": 8}, 3: {"title": "算法笔记", "price": 52, "stock": 5}}
orders = [{"id": "O1001", "book_id": 1, "qty": 2}]
tx_books = {book_id: row.copy() for book_id, row in books.items()}
tx_orders = [order.copy() for order in orders]
stocks_before = {book_id: row["stock"] for book_id, row in tx_books.items()}
orders_before = [order["id"] for order in tx_orders]
print(f"BEGIN 库存={stocks_before} 订单={orders_before}")
book_id, qty = 1, 2
assert book_id in tx_books and qty > 0 and tx_books[book_id]["stock"] >= qty
tx_books[book_id]["stock"] -= qty
print(f"扣库存 图书={book_id} 数量={qty} 工作副本库存={tx_books[book_id]['stock']} 持久库存={books[book_id]['stock']}")
new_order = {"id": "O1002", "book_id": book_id, "qty": qty}
assert new_order["id"] not in {order["id"] for order in tx_orders}
assert new_order["book_id"] in tx_books and new_order["qty"] > 0
tx_orders.append(new_order)
print(f"插订单 订单号={new_order['id']} 引用图书={book_id} 约束检查=通过")
books, orders = tx_books, tx_orders
stocks_after = {book_id: row["stock"] for book_id, row in books.items()}
orders_after = [order["id"] for order in orders]
print(f"COMMIT 库存={stocks_after} 订单={orders_after}")
print(f"最终状态=图书1库存{stocks_after[1]} 图书2库存{stocks_after[2]} 图书3库存{stocks_after[3]} 订单{orders_after} 事务=COMMITTED")
PY`,
          output: `BEGIN 库存={1: 12, 2: 8, 3: 5} 订单=['O1001']
扣库存 图书=1 数量=2 工作副本库存=10 持久库存=12
插订单 订单号=O1002 引用图书=1 约束检查=通过
COMMIT 库存={1: 10, 2: 8, 3: 5} 订单=['O1001', 'O1002']
最终状态=图书1库存10 图书2库存8 图书3库存5 订单['O1001', 'O1002'] 事务=COMMITTED
`,
          expect: 'COMMIT前工作副本库存10而持久库存12；提交后库存10与O1002订单一起生效。',
          note: '已用 Python 标准库离线执行；COMMIT用字典替换模拟，不写真实日志。',
        },
        {
          title: '扣库存后订单引用冲突，ROLLBACK 撤销全部',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

class ConstraintError(Exception):
    pass

books = {1: {"title": "MySQL实战", "price": 59, "stock": 12}, 2: {"title": "Python入门", "price": 45, "stock": 8}, 3: {"title": "算法笔记", "price": 52, "stock": 5}}
orders = [{"id": "O1001", "book_id": 1, "qty": 2}]
tx_books = {book_id: row.copy() for book_id, row in books.items()}
tx_orders = [order.copy() for order in orders]
print(f"BEGIN 图书3库存={tx_books[3]['stock']} 持久库存={books[3]['stock']} 订单={[o['id'] for o in tx_orders]}")
tx_books[3]["stock"] -= 2
print(f"扣库存 图书3工作副本库存={tx_books[3]['stock']} 持久库存={books[3]['stock']}")
try:
    bad_order = {"id": "O1003", "book_id": 99, "qty": 2}
    if bad_order["book_id"] not in tx_books:
        raise ConstraintError("订单引用不存在的图书99")
    tx_orders.append(bad_order)
    books, orders = tx_books, tx_orders
except ConstraintError as error:
    tx_books, tx_orders = None, None
    print(f"约束冲突 原因={error} 已执行操作=扣库存+插订单")
    print(f"ROLLBACK 丢弃工作副本 持久图书3库存={books[3]['stock']} 持久订单={[o['id'] for o in orders]}")
print(f"最终状态=图书1库存{books[1]['stock']} 图书2库存{books[2]['stock']} 图书3库存{books[3]['stock']} 订单{[o['id'] for o in orders]} 事务=ROLLED_BACK")
PY`,
          output: `BEGIN 图书3库存=5 持久库存=5 订单=['O1001']
扣库存 图书3工作副本库存=3 持久库存=5
约束冲突 原因=订单引用不存在的图书99 已执行操作=扣库存+插订单
ROLLBACK 丢弃工作副本 持久图书3库存=5 持久订单=['O1001']
最终状态=图书1库存12 图书2库存8 图书3库存5 订单['O1001'] 事务=ROLLED_BACK
`,
          expect: '工作副本库存曾降为3，但约束冲突后持久库存恢复并保持5，订单仍只有O1001，没有O1003。',
          note: '已用 Python 标准库离线执行；丢弃工作副本演示原子回滚，不模拟真实 undo 日志。',
        },
      ],
      checkpoints: [
        '能按 BEGIN、扣库存、插订单、COMMIT 的顺序解释一笔完整销售',
        '能说明订单引用不存在时为什么必须撤销已经完成的库存扣减',
        '能分别解释原子性、一致性、隔离性与持久性',
        '知道约束失败应报告整笔业务失败，而不是把部分修改当成成功',
      ],
      safety: '教学脚本只操作内存。真实购书要使用短事务、参数化查询和幂等订单号；不要在网络请求中长时间持锁，也不要对非幂等写入无界自动重试。',
    },
    boundaries: {
      blocks: ['把多步库存与订单修改绑成原子单元', '在约束冲突时撤销整组修改', '明确提交与失败的应用状态', '为并发可见性和崩溃恢复提供事务边界'],
      notBlocks: ['自动修复错误业务输入', '保证长事务在高并发下仍很快', '让应用重试天然幂等', '替代锁设计、隔离级别选择和恢复测试'],
    },
  },
  {
    id: 'mysql-mvcc-locks',
    track: 'mysql',
    title: 'MVCC、隔离级别与锁',
    english: 'MVCC / ISOLATION LEVELS / LOCKS',
    summary: 'MVCC 是多版本并发控制，数据库保存行的多个历史版本，让不同事务按自己的 Read View（读视图，即可见版本边界）读取不同快照，而不必全部停止写入。READ COMMITTED 与 REPEATABLE READ 是两种隔离级别；共享锁允许多个读者，排他锁只允许一个写者。范围查询还可能使用间隙锁，多个事务反向加锁会形成死锁，由检测机制撤销其中一个事务。',
    icon: 'lock',
    group: '存储与索引',
    dependencies: ['mysql-transactions', 'mysql-index-btree'],
    dependents: [],
    philosophy: {
      problem: '书店后台正在查询库存，同时销售正在扣减库存。如果查询完全禁止写入，系统会很慢；如果查询总是读到最新值，同一事务内两次查看又可能前后矛盾。读写需要同时进行，但每个人必须遵守明确的可见性与互斥规则。',
      rejects: 'MVCC 不是“每个读者复制整张表”，也不是快照意味着所有查询永远看到旧值。普通快照读与当前读规则不同；锁也不是只有“能读”和“能写”两种粗糙状态，范围与冲突方向都会影响等待。',
      counter: '把行版本想成一本可回看的账本：每次提交增加一页新版本，旧页暂不删除。事务拿着自己的读视图，只翻到允许看到的最后一页；需要修改时再通过锁协调写者。锁规则决定谁等谁，死锁检测发现循环等待后选一个事务回滚。',
    },
    design: {
      abstractions: [
        { name: 'MVCC（多版本并发控制）', role: '通过保存同一行的多个版本，让快照读与写入并发进行；读取时选择符合事务可见性规则的版本。' },
        { name: 'Read View（读视图）', role: '事务读取时使用的一致性边界，包含哪些版本可见、哪些提交不可见等信息。' },
        { name: 'undo 版本链', role: '保存行历史版本的链式结构；快照读沿链找到当前事务可见的旧版本，清理需要等到不再需要它时。' },
        { name: 'READ COMMITTED / REPEATABLE READ', role: '前者通常每条语句获取新读视图，后者通常整个事务复用同一读视图，因此面对其他事务提交时可见性不同。' },
        { name: '共享锁与排他锁', role: '共享锁S允许多个兼容读者，排他锁X用于写入且与其他读写锁冲突；二者按资源协调访问。' },
        { name: '间隙锁与死锁检测', role: '间隙锁锁住索引键之间的范围以限制插入；死锁检测识别循环等待并撤销牺牲事务，让其他事务继续。' },
      ],
      principles: [
        '快照按版本读取：读视图决定事务能看到哪个已提交版本，未提交修改不会冒充可见结果。',
        '隔离级别改变视图生命周期：READ COMMITTED 通常每语句刷新视图，REPEATABLE READ 通常固定首次一致性读的视图。',
        '快照读与当前读分开：普通SELECT通常按MVCC读取；当前读会读取最新已提交版本并通常涉及锁，例如FOR UPDATE。',
        '锁按冲突组合协调：S与S兼容，X与S、X与X不兼容；申请顺序不一致会形成循环等待。',
        '范围保护针对索引间隙：间隙锁用于特定索引范围与隔离条件，不能简单理解为锁住整张表。',
        '死锁可检测但需处理：数据库通常撤销代价较小的事务之一，应用必须捕获错误并重试完整事务。',
      ],
      history: [
        { when: '1978 年起', what: '数据库研究提出快照隔离与多版本读取思想', why: '让长时间读事务不必阻塞写入，同时保留一致性视图。' },
        { when: '1981 年', what: 'Jim Gray 系统论述事务处理中的并发与恢复问题', why: '为锁、死锁和多版本机制建立统一的事务理论基础。' },
        { when: '1990 年代至 2000 年代', what: 'InnoDB 等引擎实现 MVCC、undo 与间隙锁', why: '在 MySQL 中支持快照读、可重复读和范围更新，同时维持并发写能力。' },
      ],
    },
    capabilities: [
      { name: '读取历史快照', sentence: '根据Read View与undo版本链读取当前事务可见的已提交版本。' },
      { name: '比较两种隔离级别', sentence: '解释READ COMMITTED语句级视图与REPEATABLE READ事务级视图的差异。' },
      { name: '协调共享与排他锁', sentence: '判断S/S兼容以及涉及X的冲突，说明事务为何等待。' },
      { name: '保护索引间隙', sentence: '在适用的范围锁定中锁住键之间空隙，防止并发插入破坏范围条件。' },
      { name: '检测并解除死锁', sentence: '发现循环等待后回滚牺牲事务，避免两个事务永久互相等待。' },
    ],
    path: {
      intent: '先让事务A在库存12时建立快照，另一事务提交库存10，比较两种隔离级别；再让A、B反向申请图书1和图书2的锁，观察循环等待与B回滚。',
      environment: '纯内存 Python 模型：固定三本图书与O1001订单；版本链只保存已提交版本，锁集合与等待图也只是普通列表和字典。',
      steps: [
        { title: '建立行版本与读视图', description: '图书1先提交库存12，版本号1；A建立读视图，最高可见版本为1。undo版本链保留历史，Read View告诉读取器哪些版本符合可见规则。', terms: [{ name: '版本号', definition: '标识一行某次已提交状态的递增编号，本模型数值越大越新。' }, { name: '读视图（Read View）', definition: '记录事务可见版本边界的一致性快照。' }], state: '图书1版本链=[(1,12)]；A的REPEATABLE READ视图最高版本=1。' },
        { title: '另一事务提交新版本', description: '写事务把库存改为10并提交，版本链新增(2,10)。版本2已经提交，但A的旧读视图仍不能看到它。', terms: [{ name: 'undo 版本链', definition: '连接同一行历史版本的结构，供MVCC回找旧值。' }, { name: '已提交版本', definition: '已经完成COMMIT、可供符合可见性规则的事务读取的行状态。' }], state: '版本链=[(1,12),(2,10)]；最新已提交库存=10。' },
        { title: 'REPEATABLE READ 复用视图', description: 'A在REPEATABLE READ下复用首次一致性读的视图，因此再次查询仍看到版本1的库存12。这个“可重复”指同一事务一致性读结果稳定。', terms: [{ name: 'REPEATABLE READ（可重复读）', definition: '隔离级别之一，通常让同一事务的多次一致性读复用同一读视图。' }, { name: '一致性读', definition: '按MVCC可见版本读取行的普通快照读取方式。' }], state: 'A快照库存=12；视图最高版本=1；未变为2。' },
        { title: 'READ COMMITTED 刷新视图', description: '如果A处于READ COMMITTED，每条新语句获取新读视图，此时版本2可见，库存读为10。两种结果来自视图生命周期不同，不是缓存故障。', terms: [{ name: 'READ COMMITTED（读已提交）', definition: '隔离级别之一，通常每条语句读取当时最新的已提交版本。' }, { name: '语句级视图', definition: '只对当前一条读取语句有效的可见性边界。' }], state: 'READ COMMITTED库存=10；REPEATABLE READ库存=12；最新库存=10。' },
        { title: '反向申请排他锁', description: 'A先对图书1加X锁，B先对图书2加S锁；随后A想把图书2升级为X，因B的S锁而等待；B又想给图书1加X，因A的X锁而等待。', terms: [{ name: '共享锁（S锁）', definition: '允许其他共享锁存在的读锁，但会阻止排他锁。' }, { name: '排他锁（X锁）', definition: '独占资源的写锁，与其他共享锁和排他锁都冲突。' }], state: 'A持有X(图书1)并等待2；B持有S(图书2)并等待1；形成等待环。' },
        { title: '检测死锁并回滚B', description: '等待图出现A→B→A循环，死锁检测选择B作为牺牲事务。回滚释放B对图书2的S锁和等待，A便可继续获得X锁并提交。', terms: [{ name: '等待图', definition: '用“事务→持有其所需资源的事务”边表示等待关系的图。' }, { name: '死锁（deadlock）', definition: '两个或多个事务循环等待对方持有的资源，若无人回滚就永远无法继续。' }], state: '检测到循环A→B→A；B=ROLLED_BACK；释放S(图书2)；A获得X(图书2)。' },
        { title: '保留间隙锁的正确边界', description: '真实InnoDB在适用的隔离级别下对索引范围加锁时可能使用间隙锁。本脚本不模拟范围插入，只提醒它保护键之间空隙，并不锁住全表。', terms: [{ name: '间隙锁', definition: '在索引键范围的空隙上加锁，用于限制符合范围条件的并发插入。' }, { name: '牺牲事务', definition: '死锁检测选中并回滚的事务，用它的退出打破等待环。' }], state: '版本可见性已核对；A提交、B回滚；持久库存保持12、8、5；间隙锁仅作概念说明。' },
      ],
      stateTable: {
        columns: ['阶段', '图书1版本', 'A可见或持有', 'B可见或持有', '等待关系', '结果'],
        rows: [
          ['建立视图', '[(1,12)]', '视图最高版本=1', '无', '无', 'A看到库存12'],
          ['并发提交', '[(1,12),(2,10)]', '旧视图不看版本2', '写事务已提交', '无', '最新库存10'],
          ['可重复读', '两个版本', '仍看版本1库存12', '无', '无', '复用事务级视图'],
          ['读已提交', '两个版本', '新语句看版本2库存10', '无', '无', '刷新语句级视图'],
          ['反向持锁', '持久库存12', '持有X(图书1)', '持有S(图书2)', '尚未成环', '双方各持一把锁'],
          ['互相等待', '持久库存12', '申请X(图书2)', '申请X(图书1)', 'A→B→A', '死锁检测触发'],
          ['回滚与提交', '持久库存12', '获得X(图书2)并提交', 'B回滚并释放锁', '环已断开', '库存12、8、5不变'],
        ],
      },
      summary: 'MVCC用Read View与undo版本链提供快照读；READ COMMITTED通常刷新语句视图，REPEATABLE READ通常复用事务视图。锁按共享与排他冲突协调写入，间隙锁保护索引范围，死锁检测通过回滚牺牲事务打破循环。',
    },
    costs: [
      { choice: 'REPEATABLE READ', cost: '同一事务快照稳定，但旧版本保留时间可能更长，并可能改变范围锁行为。', misread: '可重复读意味着任何时刻都看不到别人已经提交的数据。' },
      { choice: 'READ COMMITTED', cost: '每条语句看到较新结果，减少部分视图长期不变的影响，但同一事务多次查询可能不一致。', misread: '读已提交会把其他事务未提交的修改也显示出来。' },
      { choice: 'MVCC历史版本', cost: '读写可更好并发，但undo链需要存储与清理，长事务会拖慢旧版本回收。', misread: 'MVCC没有成本，历史版本可以无限保留。' },
      { choice: '锁与死锁检测', cost: '保护一致性与范围条件，但等待、上下文切换和回滚会消耗资源；应用仍需设计重试。', misread: '数据库检测到死锁后会自动重试并保证业务只执行一次。' },
    ],
    example: {
      title: '快照可见性对照与反向加锁死锁',
      intent: '第一条命令用固定库存版本比较两种隔离级别；第二条让两事务反向加锁，检测循环并回滚B。',
      setup: '只需 Python 3 标准库；command 使用 python3 优先、python 兜底的 Bash 检测。脚本不连接 MySQL、不联网、不启动子进程，所有版本与锁都在内存中。',
      terms: [
        { name: 'history', definition: '按提交版本递增保存的库存历史列表；visible取不高于视图边界的最后一个版本。' },
        { name: 'waits', definition: '等待边列表，(申请者,持有者)表示前者正在等待后者释放资源。' },
      ],
      diagram: {
        kind: 'flow',
        title: '快照读取与死锁处理',
        caption: '左边比较视图何时刷新，右边展示两把锁如何形成循环等待。',
        items: [
          { title: '① 版本链与视图', detail: '库存从12提交为10；旧视图看12，新视图看10。', tag: 'MVCC', tone: 'blue' },
          { title: '② 两种隔离级别', detail: 'RR复用事务视图，RC通常为每条语句生成新视图。', tag: '可见性', tone: 'green' },
          { title: '③ 反向等待环', detail: 'A持1等2，B持2等1；检测A→B→A后回滚B。', tag: '死锁', tone: 'orange' },
        ],
        footnote: '普通快照读与FOR UPDATE等当前读规则不同；示例不把MVCC描述成无锁写入。',
      },
      commands: [
        {
          title: '模拟 Read View、undo 版本链与两种隔离级别',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

BOOKS = {1: ("MySQL实战", 12), 2: ("Python入门", 8), 3: ("算法笔记", 5)}
ORDERS = [("O1001", 1, 2)]
history = {1: [(1, 12)], 2: [(1, 8)], 3: [(1, 5)]}

def visible(book_id, view_version):
    candidates = [(version, stock) for version, stock in history[book_id] if version <= view_version]
    return candidates[-1][1]

rr_view = 1
print(f"初始提交 图书1版本链={history[1]} A的RR视图最高版本={rr_view} 订单={ORDERS}")
print(f"A首次快照读取 可见库存={visible(1, rr_view)} 视图最高版本={rr_view}")
history[1].append((2, 10))
print(f"另一事务COMMIT 最新库存=10 版本链={history[1]}")
rr_again = visible(1, rr_view)
print(f"A再次读取(RR) 可见库存={rr_again} 视图最高版本={rr_view} 是否复用=True")
rc_view = max(version for version, stock in history[1])
rc_stock = visible(1, rc_view)
print(f"A新语句读取(RC) 可见库存={rc_stock} 新视图最高版本={rc_view} 是否刷新=True")
print(f"最终状态=图书1库存{BOOKS[1][1]} 图书2库存{BOOKS[2][1]} 图书3库存{BOOKS[3][1]} RR可见{rr_again} RC可见{rc_stock} 最新已提交{history[1][-1][1]} 订单{ORDERS}")
PY`,
          output: `初始提交 图书1版本链=[(1, 12)] A的RR视图最高版本=1 订单=[('O1001', 1, 2)]
A首次快照读取 可见库存=12 视图最高版本=1
另一事务COMMIT 最新库存=10 版本链=[(1, 12), (2, 10)]
A再次读取(RR) 可见库存=12 视图最高版本=1 是否复用=True
A新语句读取(RC) 可见库存=10 新视图最高版本=2 是否刷新=True
最终状态=图书1库存12 图书2库存8 图书3库存5 RR可见12 RC可见10 最新已提交10 订单[('O1001', 1, 2)]
`,
          expect: '版本链出现(1,12)和(2,10)后，RR复用版本1看到12，RC刷新视图看到10，最新已提交库存为10。',
          note: '已用 Python 标准库离线执行；visible只选择不高于视图版本的最后一项，演示Read View的核心可见性。',
        },
        {
          title: '模拟共享/排他锁冲突与反向加锁死锁回滚',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import sys
sys.stdout.reconfigure(encoding="utf-8", newline="\\n")

BOOKS = {1: ("MySQL实战", 12), 2: ("Python入门", 8), 3: ("算法笔记", 5)}
ORDERS = [("O1001", 1, 2)]
stock = {book_id: row[1] for book_id, row in BOOKS.items()}
locks = {}
waits = []

def acquire(tx, book_id, mode):
    holder = locks.get(book_id)
    if holder is None:
        locks[book_id] = (tx, mode)
        print(f"加锁成功 事务={tx} 图书={book_id} 锁={mode} 持有者={tx}")
        return True
    owner, held_mode = holder
    if owner == tx or (held_mode == "S" and mode == "S"):
        locks[book_id] = (tx, mode)
        print(f"加锁兼容 事务={tx} 图书={book_id} 锁={mode} 持有者={tx}")
        return True
    waits.append((tx, owner))
    print(f"加锁等待 事务={tx} 图书={book_id} 申请={mode} 冲突={owner}的{held_mode}锁 等待边={tx}->{owner}")
    return False

def find_cycle():
    graph = {}
    for applicant, owner in waits:
        graph.setdefault(applicant, []).append(owner)
    def walk(node, path):
        if node in path:
            return path[path.index(node):] + [node]
        for nxt in graph.get(node, []):
            found = walk(nxt, path + [node])
            if found:
                return found
        return None
    return walk("A", [])

print(f"初始库存={stock} 订单={ORDERS} 锁表={locks}")
acquire("A", 1, "X")
acquire("B", 2, "S")
acquire("A", 2, "X")
acquire("B", 1, "X")
cycle = find_cycle()
print(f"死锁检测 循环={'->'.join(cycle)} 牺牲事务=B 动作=ROLLBACK")
locks = {key: value for key, value in locks.items() if value[0] != "B"}
waits = [edge for edge in waits if "B" not in edge]
print(f"B回滚 释放图书2的S锁 剩余锁={locks} 剩余等待={waits}")
acquire("A", 2, "X")
for book_id in sorted(locks):
    holder = locks[book_id][0]
    if holder == "A":
        del locks[book_id]
print(f"A提交 释放全部锁 库存={stock} B已回滚 锁表={locks}")
print(f"最终状态=图书1库存{stock[1]} 图书2库存{stock[2]} 图书3库存{stock[3]} 订单{ORDERS} 死锁回滚=B A=COMMITTED")
PY`,
          output: `初始库存={1: 12, 2: 8, 3: 5} 订单=[('O1001', 1, 2)] 锁表={}
加锁成功 事务=A 图书=1 锁=X 持有者=A
加锁成功 事务=B 图书=2 锁=S 持有者=B
加锁等待 事务=A 图书=2 申请=X 冲突=B的S锁 等待边=A->B
加锁等待 事务=B 图书=1 申请=X 冲突=A的X锁 等待边=B->A
死锁检测 循环=A->B->A 牺牲事务=B 动作=ROLLBACK
B回滚 释放图书2的S锁 剩余锁={1: ('A', 'X')} 剩余等待=[]
加锁成功 事务=A 图书=2 锁=X 持有者=A
A提交 释放全部锁 库存={1: 12, 2: 8, 3: 5} B已回滚 锁表={}
最终状态=图书1库存12 图书2库存8 图书3库存5 订单[('O1001', 1, 2)] 死锁回滚=B A=COMMITTED
`,
          expect: 'A的X锁与B的S锁互相阻塞，形成A→B→A；B回滚释放图书2锁后A获得X锁并提交，库存不变。',
          note: '已用 Python 标准库离线执行；S/S兼容、涉及X的冲突用锁表模拟，未模拟间隙锁或自动重试。',
        },
      ],
      checkpoints: [
        '能用Read View和版本链解释同一行在不同事务中看到不同库存',
        '能比较READ COMMITTED与REPEATABLE READ获取读视图的时机',
        '能判断S/S兼容、X与S或X冲突',
        '能画出A→B→A等待环，并说明为什么回滚B可以解除死锁',
        '知道间隙锁针对索引范围，死锁回滚后应用仍需处理重试',
      ],
      safety: '教学脚本没有真实连接或锁。生产环境尽量按固定主键顺序加锁、缩短事务并设置合理超时；发生死锁应重试完整事务，同时用订单号等机制防止重复业务。',
    },
    boundaries: {
      blocks: ['让快照读与写入并发进行', '按隔离级别控制一致性读可见性', '用共享/排他锁协调资源冲突', '用间隙锁保护适用的索引范围', '检测循环等待并回滚牺牲事务'],
      notBlocks: ['让所有读操作永远使用同一旧快照', '消除所有锁等待与写入冲突', '保证旧版本永久保留', '自动保证应用重试幂等', '把普通SELECT与FOR UPDATE等当前读视为完全相同'],
    },
  },
]
