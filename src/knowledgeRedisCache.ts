/**
 * Redis 缓存与并发课程：把读写模式、缓存故障、锁、事务和管道组织成可验证的状态模型。
 * 每个模块严格遵循“哲学—设计—能力—机制—成本—示例—边界”七章契约。
 */
import type { KnowledgeModule } from './knowledgeTypes'

/**
 * 导出缓存与并发模块，顺序固定为读写模式、缓存故障、锁、事务与 Lua、管道。
 * dependents 统一留空，由全站聚合器依据 dependencies 重算。
 * 不变量：10 条 Python 命令仅使用标准库和内存状态，不连接 Redis、数据库或网络。
 */
export const redisCacheModules: KnowledgeModule[] = [
  {
    id: 'redis-cache-patterns',
    track: 'redis',
    title: '缓存读写模式：谁是事实来源',
    english: 'CACHE ASIDE / READ THROUGH / WRITE THROUGH / WRITE BEHIND',
    summary: '缓存把常用数据放在靠近应用的内存里以降低延迟；数据库仍是商品与库存的事实来源。不同读写模式决定谁负责查源、更新和等待。',
    icon: 'database',
    group: '缓存与并发',
    dependencies: ['redis-data-types', 'redis-expiration-eviction'],
    dependents: [],
    philosophy: {
      problem: 'Redis 是一种以键保存数据、主要在内存中读写的存储服务。应用每次查询商品都访问数据库，会增加数据库压力并放大读取等待；把商品橱窗放进缓存能更快，但缓存副本可能与数据库里的最新数据不同。',
      rejects: '“缓存命中过，数据就一定是真的”不成立。缓存会过期，数据库也可能被其他应用更新；更新数据库和删除缓存也不是同一瞬间完成。四种模式不是性能排名，而是在一致性、延迟和复杂度之间取舍。',
      counter: '先确定事实来源，再规定读写责任：商品和秒杀库存以数据库为准，缓存是可重建的副本。Cache Aside 由应用负责查源和回填，Read Through 把查源藏在缓存服务后，Write Through 同步写两边，Write Behind 先接受写入再异步落库。',
    },
    design: {
      abstractions: [
        { name: '事实来源与缓存', role: '事实来源是发生争议时以哪份数据为准，本课程固定为数据库；缓存保存可快速读取、允许过期的副本。' },
        { name: 'Cache Aside（旁路缓存）', role: '应用先读缓存，未命中再查数据库并用 SETEX 写回；更新时先改数据库，再删除缓存，由应用编排两侧。' },
        { name: 'Read Through 与 Write Through（透传）', role: '应用只面对缓存接口：Read Through 在未命中时自动查源，Write Through 在返回成功前同步把写入送到事实来源。' },
        { name: 'Write Behind 与回填 TTL', role: 'Write Behind 先写缓存并排队异步落库；TTL 是存活时间，回填 TTL 限制旧副本存活多久，但不是数据库一致性的保证。' },
      ],
      principles: [
        '先区分读责任：Cache Aside 的查源和 SETEX 由应用完成；Read Through 由缓存组件完成，应用不直接处理未命中。',
        '再区分写责任：Write Through 必须等两侧写入成功；Write Behind 很快接受请求，但数据库更新被推迟，故障时可能丢改动。',
        '回填必须带期限：从数据库查到商品后设置 TTL，避免缓存无限期保留旧橱窗；TTL 越长，读取越快但陈旧风险越高。',
        '删除缓存不等于修好数据：更新数据库后删除缓存能让后续请求重新查源，但删除失败会留下旧值，需要重试和监控。',
        '一致性有明确代价：同步双写增加等待和故障点，异步写提高吞吐却扩大不一致窗口，不能同时宣称零延迟与强一致。',
      ],
      history: [
        { when: '1990 年代', what: '应用开始广泛使用数据库前置缓存降低热点读取成本', why: '关系数据库承载增长后，重复查询成为延迟和吞吐瓶颈。' },
        { when: '2009 年', what: 'Redis 首次发布，提供内存键值与过期命令', why: '让应用可用统一服务保存可过期的商品副本，而不必只做进程内缓存。' },
        { when: '2010 年代起', what: 'Cache Aside、Read/Write Through、Write Behind 被作为可组合模式讨论', why: '团队需要按一致性窗口、故障恢复与运维复杂度选择，而不是默认一种写法。' },
      ],
    },
    capabilities: [
      { name: '实现旁路读取', sentence: '缓存未命中时查商品数据库，用带 TTL 的 SETEX 回填，第二次请求直接命中。' },
      { name: '选择透传层', sentence: '用 Read Through 对应用隐藏查源过程，用 Write Through 在响应前同步更新源数据。' },
      { name: '接受异步写入', sentence: '用 Write Behind 先更新缓存，再由后台队列写入数据库，换取更低写入延迟。' },
      { name: '控制副本寿命', sentence: '为商品橱窗设置回填 TTL，并处理删除失败、陈旧值和重新加载。' },
      { name: '说明一致性代价', sentence: '比较同步双写与异步落库的等待时间、数据丢失风险和恢复成本。' },
    ],
    path: {
      intent: '用固定商品 sku:42 的两次读取，观察缓存未命中、数据库查源、SETEX 回填与第二次命中的完整变化。',
      environment: '纯 Python 内存模拟：source 字典代表商品数据库，cache 字典代表 Redis，TTL 以秒计；不建立任何网络或数据库连接。',
      steps: [
        { title: '确定事实来源', description: '把商品名称和价格写入 source，cache 初始为空。以后判断数据是否最新，要以 source 为准；缓存只是加速副本。', terms: [{ name: '事实来源', definition: '当多个副本不一致时，被规定为最终可信的那份数据。' }], state: 'source 有 sku:42，cache 为空。' },
        { title: '应用先查询缓存', description: '应用读取 product:sku:42。Cache Aside 要求应用先看 cache，而不是绕过缓存直接查数据库。', terms: [{ name: '缓存未命中', definition: '请求的键不在缓存中；它与“键存在但值为空”不同。' }], state: '未命中，尚未访问 source。' },
        { title: '未命中后查询数据库', description: '应用到 source 查商品，得到名称“无线耳机”和价格 199。此次读取计入 source_reads，用来证明回填确实付出一次查源成本。', terms: [{ name: '回源', definition: '缓存没有可用值时，向事实来源读取最新数据的过程。' }], state: 'source_reads=1，商品数据已取得。' },
        { title: '写入缓存并设置 TTL', description: '应用把商品写入 cache，并设置 60 秒存活时间。SETEX 是“存在时设置值并同时指定过期时间”的 Redis 命令；本示例用 expires_at 模拟。', terms: [{ name: 'TTL', definition: 'Time To Live，数据还能存活的时间；到期后缓存不再把它视为有效。' }, { name: 'SETEX', definition: 'Redis 中设置键值并附带过期秒数的命令，可避免忘记设置过期时间。' }], state: 'cache 有商品，expires_at=60，source_reads=1。' },
        { title: '第二次请求命中', description: '应用再次读取同一键。因为缓存未过期，直接返回副本，不再查询 source。', terms: [{ name: '缓存命中', definition: '请求的键在缓存中且仍有效，可直接使用缓存值。' }], state: '命中，source_reads 仍为 1。' },
        { title: '按更新策略处理陈旧副本', description: '商品价格变化时，Cache Aside 通常先更新数据库再删除缓存；Write Through 同步写两侧；Write Behind 先返回并异步落库。三者产生的不一致窗口不同。', terms: [{ name: '不一致窗口', definition: '事实来源已改变、某个副本尚未同步的时间段。' }], state: '模式已选定；旧副本按策略删除、同步替换或等待落库。' },
      ],
      stateTable: {
        columns: ['阶段', 'cache 状态', '是否查源', '写缓存动作', 'TTL', '下一次读取'],
        rows: [
          ['初始', '无 product:sku:42', '尚未', '无', '无', '未命中'],
          ['第一次查询', '未命中', '是', '等待查源结果', '尚未设置', '回源'],
          ['取得商品', '仍为空', '正在进行', '准备 SETEX', '尚未设置', '继续回填'],
          ['回填完成', '有商品副本', '已结束', 'SETEX 60', '60 秒', '命中'],
          ['第二次查询', '命中', '否', '无', '剩余 60 秒', '直接返回'],
          ['商品更新后', '可能为旧副本', '取决于策略', '删除或双写或异步写', '重新计算或删除', '由模式决定'],
        ],
      },
      summary: 'Cache Aside 把查源和回填交给应用；Read/Write Through 把职责包装进缓存层；Write Behind 用异步落库换速度。无论哪种模式，数据库都是事实来源。',
    },
    costs: [
      { choice: 'Cache Aside', cost: '结构简单、缓存故障时仍可查数据库，但应用要处理回填、删除和并发更新。', misread: '“先更新数据库再删除缓存，就绝不可能读到旧值。”' },
      { choice: 'Read/Write Through', cost: '应用接口统一，但缓存层必须实现查源、超时、重试与故障恢复，组件责任更重。', misread: '“用了缓存层，数据库一致性就自动解决。”' },
      { choice: 'Write Behind', cost: '写入响应快，却允许异步窗口存在，宕机或队列积压时可能丢失或长期延迟更新。', misread: '“返回成功就代表数据库已经保存成功。”' },
    ],
    example: {
      title: '模拟 Cache Aside 的未命中回填与第二次命中',
      intent: '用内存字典表示商品数据库和 Redis 缓存，验证第一次未命中查源后 SETEX，第二次命中且不再查源。',
      setup: '在 Git Bash 中直接运行；只使用 Python 标准库，只操作内存字典，不连接 Redis、MySQL 或其他服务。',
      terms: [
        { name: '内存字典', definition: 'Python 中用键查找值的数据结构，本示例用它模拟数据库表和 Redis 键空间。' },
        { name: '过期时间', definition: '数据允许存在的截止时间；当前时间到达或超过它时，数据应被视为失效。' },
        { name: '源库读取计数', definition: '记录向事实来源读取次数的变量，可用来区分缓存命中与回源。' },
      ],
      diagram: {
        kind: 'flow',
        title: '一次回填与一次命中',
        caption: '第一次读取经历未命中、查源和 SETEX；第二次读取直接使用未过期副本。',
        items: [
          { title: '1. 查询缓存', detail: 'product:sku:42 不存在，应用进入数据库查源分支。', tag: 'MISS', tone: 'orange' },
          { title: '2. 回填缓存', detail: '取得固定商品“无线耳机”，设置价格 199 与 60 秒 TTL。', tag: 'SETEX', tone: 'blue' },
          { title: '3. 再次读取', detail: '副本仍在有效期内，直接命中，源库读取次数保持 1。', tag: 'HIT', tone: 'green' },
        ],
        footnote: 'TTL 限制副本寿命，但不能代替更新数据库和删除缓存的一致性策略。',
      },
      commands: [
        {
          title: '用 Python 模拟商品缓存未命中、SETEX 回填与第二次命中',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
source = {'product:sku:42': {'name': '无线耳机', 'price': 199}}
cache = {}
now = 0
source_reads = 0

def read_product(key):
    global source_reads
    item = cache.get(key)
    if item is not None and item['expires_at'] > now:
        print('second_read=HIT value=' + item['value']['name'])
        return item['value']
    source_reads += 1
    value = source[key]
    cache[key] = {'value': value, 'expires_at': now + 60}
    print('first_read=MISS action=SETEX ttl=60 value=' + value['name'])
    return value

read_product('product:sku:42')
read_product('product:sku:42')
print('source_reads=' + str(source_reads))
print('seckill_stock=3 unchanged')
assert source_reads == 1
assert cache['product:sku:42']['value']['price'] == 199
PY`,
          output: 'first_read=MISS action=SETEX ttl=60 value=无线耳机\nsecond_read=HIT value=无线耳机\nsource_reads=1\nseckill_stock=3 unchanged\n',
          expect: '第一次未命中并 SETEX 回填，第二次命中；源库只读一次，秒杀库存不被示例修改。',
          note: '已用 Python 标准库离线执行；商品与库存都是固定内存数据。',
        },
        {
          title: '用 Python 比较同步双写与异步落库的一致性窗口',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
source = {'product:sku:42': 199}
cache = {'product:sku:42': 199}
pending = []
steps = 0

def tick():
    global steps
    steps += 1

source['product:sku:42'] = 209
cache['product:sku:42'] = 209
tick()
print('write_through source=' + str(source['product:sku:42']) + ' cache=' + str(cache['product:sku:42']) + ' steps=' + str(steps))

source = {'product:sku:42': 199}
cache = {'product:sku:42': 199}
steps = 0
cache['product:sku:42'] = 209
pending.append(('product:sku:42', 209))
tick()
print('write_behind_before_flush source=' + str(source['product:sku:42']) + ' cache=' + str(cache['product:sku:42']) + ' pending=1')
key, value = pending.pop(0)
source[key] = value
tick()
print('write_behind_after_flush source=' + str(source[key]) + ' cache=' + str(cache[key]) + ' steps=' + str(steps))
print('tradeoff=synchronous_consistency_vs_async_latency')
PY`,
          output: 'write_through source=209 cache=209 steps=1\nwrite_behind_before_flush source=199 cache=209 pending=1\nwrite_behind_after_flush source=209 cache=209 steps=2\ntradeoff=synchronous_consistency_vs_async_latency\n',
          expect: '同步双写在同一模拟步骤完成两侧更新；异步写在刷新队列前存在 source=199、cache=209 的不一致窗口。',
          note: '已用 Python 标准库离线执行；pending 只是内存列表，不代表真实消息队列。',
        },
      ],
      checkpoints: ['能说出数据库是事实来源', '能区分 Cache Aside 与透传模式的职责', '理解 Write Behind 的一致性窗口', '知道回填 TTL 限制副本寿命但不保证一致'],
      safety: '不要在真实秒杀链路上随意关闭 TTL 或改成无限缓存；商品更新必须先保证事实来源可靠，再处理副本失效和补偿。',
    },
    boundaries: {
      blocks: ['缓存未命中时的数据库回源', '用 TTL 限制商品副本寿命', '按一致性需求选择同步或异步写入', '用源库读取计数验证是否命中'],
      notBlocks: ['让缓存自动成为库存事实来源', '保证删除缓存永不失败', '用 Write Behind 获得零数据丢失', '消除数据库与缓存之间的全部不一致窗口'],
    },
  },
  {
    id: 'redis-cache-failures',
    track: 'redis',
    title: '穿透、击穿与雪崩：三种不同故障',
    english: 'CACHE PENETRATION / HOTKEY BREAKDOWN / AVALANCHE',
    summary: '穿透是反复查询不存在的数据，击穿是热点键失效后集中回源，雪崩是大量键同时失效。三种故障的触发条件和防线不同。',
    icon: 'shield',
    group: '缓存与并发',
    dependencies: ['redis-cache-patterns'],
    dependents: [],
    philosophy: {
      problem: '缓存把数据库挡在前面，但挡不住所有异常流量。请求不存在的商品会让每次读取都落空；一个热键过期会吸引大量回源；成批键同时到期则会把流量放大成数据库洪峰。',
      rejects: '“给缓存加 TTL”不能防穿透，“多开几个线程”不能根治击穿，“把 TTL 统一改长”也不能真正防雪崩。三种故障不能用一个“缓存过期”解释。',
      counter: '按触发条件分别建模：不存在的键用空值缓存减少重复查源；热键用互斥回填让一个请求查源、其他请求等待或重试；大量到期用随机 TTL 打散失效时间，并限制回源速率。',
    },
    design: {
      abstractions: [
        { name: '缓存穿透', role: '请求的数据在缓存和数据库中都不存在，例如不存在的 sku:404；每次都查库使缓存失去保护作用。' },
        { name: '热键击穿', role: '某个访问量极高的键刚过期，大量请求同时未命中并涌向数据库，形成单点压力。' },
        { name: '缓存雪崩', role: '大量不同键在同一时刻失效，或缓存服务整体不可用，使回源流量集中冲击下游。' },
        { name: '三道防线', role: '空值缓存记住“查过且不存在”；互斥回填限制同一键只有一个加载者；随机 TTL 把统一到期时间分散到一段时间内。' },
      ],
      principles: [
        '穿透看键是否存在：对确定不存在的商品缓存短期空标记，并校验商品编号格式；空标记仍要过期，避免永久隐藏后来上架的商品。',
        '击穿看单键并发：在回填前取得互斥锁，只允许一个请求查数据库；失败者短暂等待、重试或返回可接受的降级结果。',
        '雪崩看时间分布：在基础 TTL 上增加随机抖动，让 100 个热键不要同时失效，并为数据库设置并发上限。',
        '防线必须能恢复：互斥锁要有租约，加载者崩溃后锁会过期；空值会被后续删除；随机 TTL 不能替代缓存高可用。',
        '区分保护与正确性：限流和降级可保护数据库，但可能延迟或拒绝请求，不能把它们描述成数据一致性机制。',
      ],
      history: [
        { when: '2000 年代后期', what: 'Memcached 等缓存的过期与回源行为成为高并发应用关注点', why: '热点集中时，单键或批量失效会直接放大数据库压力。' },
        { when: '2009 年起', what: 'Redis 的 TTL、NX 锁和脚本能力为故障防线提供基础组件', why: '让空值期限、单键互斥和原子更新可在同一缓存服务中实现。' },
        { when: '2010 年代', what: '穿透、击穿、雪崩逐渐形成三种独立故障模型与对应治理方案', why: '帮助团队按证据选择空值、互斥、打散到期或限流，而不是盲目加机器。' },
      ],
    },
    capabilities: [
      { name: '识别穿透', sentence: '通过数据库也无结果的重复键与高回源计数，判断不存在商品造成的穿透。' },
      { name: '限制热键回源', sentence: '用互斥回填保证同一热键只有一个加载者，避免过期瞬间重复查库。' },
      { name: '打散批量到期', sentence: '在基础 TTL 上增加随机抖动，降低大量商品键同时失效的概率。' },
      { name: '缓存空结果', sentence: '为不存在的 sku:404 保存短期空标记，让后续请求不再立即查源。' },
      { name: '验证防线效果', sentence: '用回源计数、过期键数量和命中结果证明防护生效，而不是只看缓存是否忙碌。' },
    ],
    path: {
      intent: '先制造 100 个热键同时过期，再让 100 次请求集中访问 hot:0，验证互斥回填只查源一次；最后模拟不存在商品的空值缓存。',
      environment: '内存 cache、expires_at 与 source_loads 模拟 Redis、过期时间和数据库计数；互斥锁用 threading.Lock 表示，不启动真实线程。',
      steps: [
        { title: '建立热键集合', description: '创建 hot:0 到 hot:99，全部放入缓存并把过期时间设为 100。固定秒杀库存 seckill:sku:42=3 不参与本次压力模拟。', terms: [{ name: '热键', definition: '在短时间内被极频繁访问的键，过期时容易吸引集中回源。' }], state: '100 个热键有效，expires_at=100。' },
        { title: '让批量键同时到期', description: '当前时间推进到 100。读取函数把 expires_at 小于等于当前时间的键视为不存在，100 个键同时失去缓存保护。', terms: [{ name: '缓存雪崩', definition: '大量键同时失效，导致短时间回源流量急剧上升的现象。' }], state: 'expired=100，全部热键需要重新加载。' },
        { title: '请求集中打到 hot:0', description: '模拟 100 个请求依次到达同一个未命中键。若没有互斥，每个请求都可能查源；这里用锁把加载过程保护起来。', terms: [{ name: '热键击穿', definition: '单个高访问键失效后，大量并发请求同时回源的现象。' }], state: 'hot:0 未命中，100 个请求等待加载结果。' },
        { title: '只允许一个加载者', description: '第一个请求取得互斥锁，检查缓存仍不存在后查源一次并回填；后续请求进入同一临界区时看到已有值，不再查源。', terms: [{ name: '互斥', definition: '同一时刻只允许一个执行者进入关键代码区域，从而避免重复工作。' }, { name: '临界区', definition: '必须互斥执行、否则可能破坏共享状态的一段代码。' }], state: 'hot:0 已回填，source_loads=1。' },
        { title: '给新 TTL 增加随机抖动', description: '回填时把 300 秒基础 TTL 加上 10 到 19 秒的随机值。这样即使一起回填，到期时间也不会完全相同。', terms: [{ name: '随机抖动', definition: '在固定值附近加入少量随机变化，用来打散集中事件；它不是随机决定业务数据。' }], state: '新键使用 310 到 319 秒之间的期限。' },
        { title: '用空值标记挡住穿透', description: '查询不存在的 product:sku:404，数据库也没有结果，于是写入短期空标记。第二次请求识别该标记并直接返回 MISS，不再查源。', terms: [{ name: '缓存穿透', definition: '缓存和事实来源都不存在某数据，但请求仍反复到达并触发查源。' }, { name: '空标记', definition: '用特殊值表示“已经查过且没有数据”，必须设置较短 TTL。' }], state: '空标记有效，不存在商品的源库读取仍为 1。' },
      ],
      stateTable: {
        columns: ['阶段', '热键状态', '请求行为', '互斥结果', '回源次数', '防护效果'],
        rows: [
          ['初始化', '100 个有效', '尚无请求', '未获取', '0', '正常命中'],
          ['同时到期', '100 个失效', '等待读取', '未获取', '0', '雪崩风险形成'],
          ['首请求到达', 'hot:0 未命中', '准备查源', '获取成功', '0→1', '成为唯一加载者'],
          ['后续请求到达', 'hot:0 已回填', '读取缓存', '看到已有值', '仍为 1', '避免击穿放大'],
          ['空标记回填', '不存在键有标记', '第二次直接 MISS', '不适用', '仍为 1', '避免穿透重复查源'],
          ['随机 TTL 生效', '新副本期限分散', '未来到期分开', '按需重建', '逐键发生', '降低再次雪崩概率'],
        ],
      },
      summary: '穿透针对“不存在的数据”，击穿针对“单个热点同时回源”，雪崩针对“大量键同时失效”；空值、互斥和随机 TTL 分别处理不同触发条件。',
    },
    costs: [
      { choice: '空值缓存', cost: '能挡住不存在商品的重复查源，但会暂时隐藏后来上架的数据，需要短 TTL 和主动失效。', misread: '“缓存空值后，这个商品就永远不会出现。”' },
      { choice: '互斥回填', cost: '把单键回源降为一次，但其他请求需要等待，加载者宕机后还要等锁租约到期。', misread: '“所有请求都必须同步等热键加载完成，不能超时。”' },
      { choice: '随机 TTL', cost: '降低同时失效概率，却不能防止缓存服务整体宕机，也无法消除真实热点压力。', misread: '“加了随机数，就再也不会发生雪崩。”' },
    ],
    example: {
      title: '模拟百热键同时到期、单键互斥回源与空值缓存',
      intent: '让 100 个热键同到期，再验证 hot:0 的 100 次请求只回源一次，并观察不存在商品的短期空标记。',
      setup: '在 Git Bash 中直接运行；只使用 Python 标准库。串行调用模拟请求按顺序进入 Redis 原子临界区，不访问网络。',
      terms: [
        { name: '请求序列', definition: '请求到达或执行的顺序；原子操作会形成可依次分析的串行顺序。' },
        { name: '随机数种子', definition: '固定随机数生成器的初始状态，使教学输出每次相同且可复核。' },
        { name: '空值', definition: '表示“没有商品”的特殊标记，不是字符串“无”或价格 0。' },
      ],
      diagram: {
        kind: 'compare',
        title: '三种故障与三种防线',
        caption: '不存在键、单键过期和批量过期是不同触发条件，不能用同一种 TTL 调整代替全部防护。',
        items: [
          { title: '穿透：不存在的商品', detail: '数据库也无结果，使用短期空标记阻止每次查源。', tag: '空值缓存', tone: 'blue' },
          { title: '击穿：一个热键失效', detail: '100 次请求集中到达，但互斥使 hot:0 只回源一次。', tag: '互斥回填', tone: 'orange' },
          { title: '雪崩：100 键同时失效', detail: '回填 TTL 加随机抖动，让未来到期时间分散。', tag: '随机 TTL', tone: 'green' },
        ],
        footnote: '空标记和互斥锁都必须可过期，否则会把暂时故障变成长期不可恢复。',
      },
      commands: [
        {
          title: '用 Python 验证百热键同时到期且单键只回源一次',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import random
import sys
import threading
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
cache = {'hot:' + str(i): 'cached' for i in range(100)}
expires_at = {key: 100 for key in cache}
source_loads = 0
mutex = threading.Lock()
now = 100

def load_hot(key):
    global source_loads
    with mutex:
        if key in cache and expires_at[key] > now:
            return
        source_loads += 1
        cache[key] = 'fresh'
        expires_at[key] = now + 300 + random.Random(42).randint(10, 19)

expired = sum(1 for key in cache if expires_at[key] <= now)
for _ in range(100):
    load_hot('hot:0')
print('expired_hot_keys=' + str(expired))
print('hot0_requests=100 source_loads=' + str(source_loads))
print('single_key_refill_once=' + str(int(source_loads == 1)))
assert expired == 100
assert source_loads == 1
PY`,
          output: 'expired_hot_keys=100\nhot0_requests=100 source_loads=1\nsingle_key_refill_once=1\n',
          expect: '100 个热键原定同一时间到期；hot:0 收到 100 次请求，但互斥回填使源库只加载一次。',
          note: '已用 Python 标准库离线执行；互斥锁只保护内存加载过程，没有创建线程或连接 Redis。',
        },
        {
          title: '用 Python 模拟不存在商品的空值缓存与随机 TTL',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import random
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
source = {'seckill:sku:42': 3}
cache = {}
expires_at = {}
now = 0
source_loads = 0

def read_missing(key):
    global source_loads
    if key in cache and expires_at[key] > now:
        value = cache[key]
        print('read=' + key + ' result=HIT value=' + value)
        return value
    source_loads += 1
    value = source.get(key, '__EMPTY__')
    cache[key] = value
    expires_at[key] = now + 30
    print('read=' + key + ' result=MISS cached=' + value)
    return value

read_missing('product:sku:404')
read_missing('product:sku:404')
rng = random.Random(42)
samples = [300 + rng.randint(10, 19) for _ in range(3)]
print('missing_source_loads=' + str(source_loads))
print('ttl_base=300 jitter_range=10..19 samples=' + ','.join(map(str, samples)))
print('seckill_stock=' + str(source['seckill:sku:42']))
assert source_loads == 1
assert cache['product:sku:404'] == '__EMPTY__'
PY`,
          output: 'read=product:sku:404 result=MISS cached=__EMPTY__\nread=product:sku:404 result=HIT value=__EMPTY__\nmissing_source_loads=1\nttl_base=300 jitter_range=10..19 samples=311,310,314\nseckill_stock=3\n',
          expect: '第一次查询不存在商品后缓存空标记；第二次命中空标记且不再查源，随机 TTL 样本也不再完全相同。',
          note: '已用 Python 标准库离线执行；只处理固定 sku:404 和 seckill:sku:42，没有访问数据库。',
        },
      ],
      checkpoints: ['能按存在性、热点和到期规模区分三种故障', '知道空标记必须有短 TTL', '理解互斥回填只限制同键加载', '知道随机 TTL 只打散时间，不替代高可用'],
      safety: '真实故障演练要先限制回源速率和影响范围；不要在生产秒杀库存上批量制造同时过期，也不要用超长空标记掩盖商品上架。',
    },
    boundaries: {
      blocks: ['不存在商品反复触发数据库查询', '单个热键过期造成集中回源', '大量键同时到期放大流量', '把不同缓存故障混为一种原因'],
      notBlocks: ['用短空标记永久拒绝商品上架', '让互斥锁在加载者崩溃后永不释放', '保证随机 TTL 消除全部热点', '替代缓存服务高可用和数据库限流'],
    },
  },
  {
    id: 'redis-locks',
    track: 'redis',
    title: '限时锁、唯一令牌与旧持有者',
    english: 'LEASE / UNIQUE TOKEN / FENCING TOKEN / OWNERSHIP',
    summary: '分布式锁用带期限的租约限制同一时刻的执行者；唯一令牌证明锁属于谁。即使旧持有者暂停后恢复，也不能删除新持有者的锁。',
    icon: 'lock',
    group: '缓存与并发',
    dependencies: ['redis-expiration-eviction', 'redis-command-execution'],
    dependents: [],
    philosophy: {
      problem: '多个应用实例可能同时处理同一件秒杀商品。普通布尔“已加锁”不能判断究竟谁持有锁；执行时间超过期限后，旧实例仍可能继续运行，形成重叠的持有者。',
      rejects: '“SET NX 成功就永远安全”不成立，因为锁会过期；“暂停后继续执行”也不等于时间倒流。直接 DEL 锁尤其危险：旧持有者可能删除已经属于 B 的新锁。',
      counter: '把锁看成有租约、有所有者和有编号的状态。SET NX PX 只在键不存在时创建限时锁；每个持有者保存唯一令牌；续期和删除都先比较令牌；下游写入再用单调递增的围栏令牌拒绝旧编号。',
    },
    design: {
      abstractions: [
        { name: 'SET NX PX 与租约', role: 'SET 是写入键值，NX 表示键不存在才成功，PX 指定毫秒租约；租约到期后锁自动释放，避免崩溃后永久占用。' },
        { name: '唯一令牌与所有权', role: '每次成功加锁生成不同 token，保存 token 的实例才是当前所有者；其他实例即使同名也不能操作这把锁。' },
        { name: '续期与比较后删除', role: '续期先确认 token 未变且租约未到期，再延长 PX；删除必须在原子脚本中比较 token 相等后才 DEL，避免误删新锁。' },
        { name: '围栏令牌与客户端暂停', role: '围栏令牌是每次成功加锁递增的编号，下游只接受更大编号；客户端暂停会让进程跨过租约边界，恢复后必须重新检查权限。' },
      ],
      principles: [
        '创建锁必须同时设置期限：NX 只解决竞争，PX 解决持锁者崩溃后的恢复，两者缺一不可。',
        '令牌必须随机且唯一：不能用固定客户端名代替所有权，否则 A 与 B 会拥有相同标识，比较删除失去意义。',
        '续期不是重新争锁：只有当前 token 匹配才能延长；若已过期且 B 获得新 token，A 的续期必须失败。',
        '比较与删除必须一次完成：先 GET 再 DEL 之间可能插入 B 的新锁，应使用 Lua 脚本把比较和删除包成原子操作。',
        '锁不能冻结旧代码：客户端暂停或网络延迟可能让 A 在过期后继续写库存，围栏令牌让数据库端拒绝比最新编号更旧的写入。',
      ],
      history: [
        { when: 'Redis 早期版本', what: 'SETNX 与 DEL 被用于实现简单互斥', why: '提供“不存在才创建”的竞争原语，但缺少内置租约和所有者校验。' },
        { when: '2013 年起', what: 'SET 的 NX、PX 等选项逐步成熟', why: '把条件创建与毫秒过期合并为一条命令，减少锁创建与过期设置的竞态。' },
        { when: '2014—2016 年', what: 'Redlock 讨论与围栏令牌概念推动分布式锁边界研究', why: '说明仅靠应用锁无法完全阻止暂停后的旧客户端写入，下游也需要检查递增编号。' },
      ],
    },
    capabilities: [
      { name: '创建限时锁', sentence: '用 SET NX PX 竞争锁，并为成功者保存唯一 token 和租约截止时间。' },
      { name: '安全续期', sentence: '仅当 token 仍匹配且租约未过期时延长锁，拒绝旧持有者恢复后的续期。' },
      { name: '按所有权释放', sentence: '用比较 token 后删除的原子脚本，避免 A 删除 B 已经获得的锁。' },
      { name: '拒绝旧写入', sentence: '为锁分配递增围栏编号，让库存存储拒绝暂停客户端的过期写入。' },
      { name: '解释锁的边界', sentence: '区分租约、所有权和下游授权，知道应用锁不能单独保证无限期安全。' },
    ],
    path: {
      intent: '模拟 A 先取得秒杀锁，续期后仍超时；B 在租约到期后取得新锁，A 恢复时不能续期、删除或提交旧库存写入。',
      environment: '内存 locks 字典保存 token、到期时间和围栏编号；inventory 保存最新已接受编号。所有时间均为教学用相对秒。',
      steps: [
        { title: 'A 竞争限时锁', description: 'A 对 lock:seckill:sku:42 执行等价于 SET NX PX 5000 的创建。键不存在所以成功，A 保存 token=A-1，租约 5 秒。', terms: [{ name: '分布式锁', definition: '多个独立应用实例共同遵守的互斥标记，本课程用 Redis 保存它。' }, { name: '租约', definition: '锁被允许持有的时间段，到期后其他实例可以重新取得。' }], state: '锁属于 A-1，lease_until=5，fence=1。' },
        { title: 'A 在到期前续期', description: '第 3 秒时 A 用 token=A-1 请求续期。当前 token 匹配且 3 小于 5，所以截止时间延长到 8 秒。', terms: [{ name: '续期', definition: '在租约到期前延长持有期限，而不是获取一把新锁。' }], state: 'A-1 持有，lease_until=8。' },
        { title: 'A 暂停并跨过租约', description: '第 9 秒时 A 仍未恢复，租约已经失效。时钟不会因进程暂停而停止，锁现在可被其他实例取得。', terms: [{ name: '客户端暂停', definition: '进程因垃圾回收、系统调度或网络问题停止推进，恢复后仍保留旧内存状态。' }], state: 'A-1 过期，锁键可创建。' },
        { title: 'B 获得新锁', description: 'B 用 SET NX PX 成功取得同一键，生成新 token=B-2 和更大的围栏编号 2，租约到第 14 秒。', terms: [{ name: '唯一令牌', definition: '每次成功加锁都不同的所有权标识，用于区分先后持有者。' }, { name: '围栏令牌', definition: '随成功加锁递增的编号，供下游拒绝旧持有者的迟到写入。' }], state: '锁属于 B-2，lease_until=14，fence=2。' },
        { title: 'A 恢复并尝试操作', description: 'A 仍保存 token=A-1。续期比较发现当前是 B-2，必须失败；比较后删除脚本也返回 0，绝不能删除 B 的锁。', terms: [{ name: '原子脚本', definition: 'Redis 中一次执行、执行期间不会被其他命令插入的一组逻辑。' }], state: 'A 续期失败、删除被拒，B-2 仍持有锁。' },
        { title: '用围栏编号保护库存', description: '库存侧最后接受编号是 2。A 提交 fence=1 被拒绝，B 提交 fence=2 才允许更新秒杀库存。即使 A 的代码继续运行，也不会覆盖新状态。', terms: [{ name: '下游授权', definition: '真正保存库存的系统在写入前检查围栏编号，而不是只信任应用已经拿过锁。' }], state: 'A 写入被拒，B 写入被接受。' },
      ],
      stateTable: {
        columns: ['时间', '当前 token', '租约截止', '围栏编号', 'A 的操作', '结果'],
        rows: [
          ['0 秒', 'A-1', '5', '1', 'A 创建锁', '成功'],
          ['3 秒', 'A-1', '8', '1', 'A 续期', '成功'],
          ['9 秒', '无', '已过期', '1', 'A 暂停中', '旧租约失效'],
          ['9 秒', 'B-2', '14', '2', 'B 创建锁', '成功'],
          ['10 秒', 'B-2', '14', '2', 'A 续期和删除', '比较失败，均拒绝'],
          ['10 秒', 'B-2', '14', '2', 'A、B 提交库存写入', 'A 被围栏拒绝，B 被接受'],
        ],
      },
      summary: 'NX 与 PX 负责竞争和期限，唯一令牌负责所有权，比较后删除负责安全释放；围栏令牌负责阻止已经过期的旧客户端继续写入。',
    },
    costs: [
      { choice: '短租约', cost: '崩溃后恢复快，但执行稍慢就可能过期，需要可靠续期并处理锁丢失后的停止写入。', misread: '“锁期越短越安全，不需要考虑业务执行时间。”' },
      { choice: '唯一令牌与 Lua 比较删除', cost: '避免误删新锁，但客户端要保存和传递 token，释放脚本也必须正确实现。', misread: '“先 GET 再 DEL 也能保证安全，中间不会有其他命令。”' },
      { choice: '围栏令牌', cost: '能拒绝暂停客户端的旧写入，但库存存储必须实现编号检查并持久化最新编号。', misread: '“拿到过 Redis 锁，旧进程就永远不会再写数据库。”' },
    ],
    example: {
      title: '模拟 A 超时、B 获锁与 A 的安全失败',
      intent: '用唯一令牌验证 A 不能删除 B 的锁，再用围栏编号拒绝 A 的迟到库存写入。',
      setup: '在 Git Bash 中直接运行；只使用 Python 标准库和内存状态，不连接 Redis、MySQL 或网络。',
      terms: [
        { name: 'token', definition: '所有权的唯一字符串标识，本示例用 A-1、B-2 区分两次成功加锁。' },
        { name: '比较后删除', definition: '只有当前锁值与自己的 token 相同时才删除，并把比较和删除作为不可分割步骤。' },
        { name: '迟到写入', definition: '持有者租约已失效后才到达下游的写入，必须被围栏编号拒绝。' },
      ],
      diagram: {
        kind: 'flow',
        title: '旧持有者恢复后的三条检查',
        caption: 'A 的 token 已过期；续期、删除和库存写入分别检查当前所有权与围栏编号。',
        items: [
          { title: '1. 租约边界', detail: 'A 在第 3 秒续期到第 8 秒，第 9 秒暂停中仍会过期。', tag: '租约', tone: 'orange' },
          { title: '2. 所有权边界', detail: 'B 取得 B-2；A-1 的续期和比较删除都必须失败。', tag: 'token', tone: 'blue' },
          { title: '3. 写入边界', detail: '库存接受 fence=2，拒绝 A 迟到的 fence=1。', tag: '围栏', tone: 'green' },
        ],
        footnote: '锁过期释放资源，围栏编号拒绝旧写入，两者解决不同问题。',
      },
      commands: [
        {
          title: '用 Python 模拟 A 超时后 B 获锁且 A 不能删除',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
locks = {}
now = 0
next_fence = 0

def acquire(key, owner, lease_seconds):
    global now, next_fence
    old = locks.get(key)
    if old is not None and old['expires_at'] > now:
        return None
    next_fence += 1
    token = owner + '-' + str(next_fence)
    locks[key] = {'token': token, 'expires_at': now + lease_seconds, 'fence': next_fence}
    return token

def renew(key, token):
    lock = locks.get(key)
    if lock is None or lock['expires_at'] <= now or lock['token'] != token:
        return False
    lock['expires_at'] = now + 5
    return True

def compare_delete(key, token):
    lock = locks.get(key)
    if lock is None or lock['token'] != token:
        return False
    del locks[key]
    return True

a = acquire('lock:seckill:sku:42', 'A', 5)
print('t=0 A_acquire token=' + a + ' lease_until=5')
now = 3
print('t=3 A_renew=' + str(renew('lock:seckill:sku:42', a)) + ' lease_until=8')
now = 9
b = acquire('lock:seckill:sku:42', 'B', 5)
print('t=9 A_expired=1 B_acquire token=' + b + ' lease_until=14')
now = 10
print('t=10 A_renew=' + str(renew('lock:seckill:sku:42', a)))
print('t=10 A_delete=' + str(compare_delete('lock:seckill:sku:42', a)))
print('current_owner=' + locks['lock:seckill:sku:42']['token'])
assert a != b
assert locks['lock:seckill:sku:42']['token'] == b
PY`,
          output: 't=0 A_acquire token=A-1 lease_until=5\nt=3 A_renew=True lease_until=8\nt=9 A_expired=1 B_acquire token=B-2 lease_until=14\nt=10 A_renew=False\nt=10 A_delete=False\ncurrent_owner=B-2\n',
          expect: 'A 续期后仍在第 9 秒过期；B 获得 B-2；A 恢复后续期和删除均失败，B 的锁保持不变。',
          note: '已用 Python 标准库离线执行；renew 与 compare_delete 模拟 Redis 中比较 token 的原子逻辑。',
        },
        {
          title: '用 Python 模拟围栏令牌拒绝旧库存写入',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
inventory = {'seckill:sku:42': 3, 'accepted_fence': 0}

def write_stock(owner, fence, delta):
    if fence <= inventory['accepted_fence']:
        print('owner=' + owner + ' fence=' + str(fence) + ' result=REJECTED stale_write')
        return False
    new_stock = inventory['seckill:sku:42'] + delta
    if new_stock < 0:
        print('owner=' + owner + ' fence=' + str(fence) + ' result=REJECTED insufficient_stock')
        return False
    inventory['seckill:sku:42'] = new_stock
    inventory['accepted_fence'] = fence
    print('owner=' + owner + ' fence=' + str(fence) + ' result=ACCEPTED stock=' + str(new_stock))
    return True

write_stock('A', 1, -1)
write_stock('B', 2, -1)
write_stock('A', 1, -1)
print('final_stock=' + str(inventory['seckill:sku:42']))
print('accepted_fence=' + str(inventory['accepted_fence']))
assert inventory['seckill:sku:42'] == 1
assert inventory['accepted_fence'] == 2
PY`,
          output: 'owner=A fence=1 result=ACCEPTED stock=2\nowner=B fence=2 result=ACCEPTED stock=1\nowner=A fence=1 result=REJECTED stale_write\nfinal_stock=1\naccepted_fence=2\n',
          expect: '编号 1 和 2 按顺序各扣一次；A 再次提交旧编号 1 被拒绝，固定库存最终为 1。',
          note: '已用 Python 标准库离线执行；只修改内存库存，用递增编号模拟下游围栏检查。',
        },
      ],
      checkpoints: ['能解释 NX 与 PX 分别解决什么', '知道释放锁必须比较唯一 token', '理解客户端暂停会跨过租约边界', '知道围栏令牌用于拒绝旧写入'],
      safety: '不要把固定客户端编号当唯一令牌，也不要在未确认所有权时直接 DEL；真实库存写入应在数据库侧检查围栏编号。',
    },
    boundaries: {
      blocks: ['多个实例同时修改同一秒杀库存', '锁持有者崩溃后的永久占用', '旧持有者误删新锁', '暂停客户端继续提交旧编号写入'],
      notBlocks: ['让锁自动延长到业务一定完成', '保证客户端暂停后旧代码立即停止', '在没有围栏检查时阻止旧写入', '用一次加锁保证数据库永不超卖'],
    },
  },
  {
    id: 'redis-transactions-lua',
    track: 'redis',
    title: '事务与 Lua：哪些操作真正原子',
    english: 'MULTI / EXEC / WATCH / LUA ATOMIC EXECUTION',
    summary: 'MULTI/EXEC 把命令成批执行，WATCH 检查键是否被改动；运行时错误不会撤销已执行命令。Lua 脚本把条件判断与修改作为一个原子步骤。',
    icon: 'code',
    group: '缓存与并发',
    dependencies: ['redis-command-execution', 'redis-locks'],
    dependents: [],
    philosophy: {
      problem: '秒杀扣库存需要先判断剩余数量再减少，两个并发请求可能同时看到 1。若把 GET、判断和 DECR 分开发送，其他请求可插入中间，造成两次成功。',
      rejects: '“放在 MULTI 里就不会失败”不成立；EXEC 会依次执行命令，某条命令的运行时类型错误不会回滚前面成功的命令。“有 WATCH 就永远不用重试”也不成立。',
      counter: '把原子性理解成观察边界：MULTI/EXEC 保证执行期间不插入其他客户端命令，但不提供关系数据库那样的回滚；WATCH 在被监视键变化后让 EXEC 放弃；Lua 把库存判断与扣减包成一个执行步骤。',
    },
    design: {
      abstractions: [
        { name: 'MULTI/EXEC 与执行队列', role: 'MULTI 后命令先进入队列，EXEC 按顺序执行；队列中的命令不会在入队时逐条完成业务修改。' },
        { name: 'WATCH 与乐观冲突', role: 'WATCH 监视库存键，从监视到 EXEC 前若值被其他客户端修改，EXEC 返回空结果，应用需要重新读取并重试。' },
        { name: '运行时错误与回滚', role: '入队阶段可发现部分语法错误；执行阶段才暴露的类型等错误不会撤销同一事务中已经成功的命令。' },
        { name: 'Lua 原子脚本与阻塞', role: 'Redis 一次完整执行一个脚本，其他命令不能插入；脚本应短小，因为长循环或大量数据操作会阻塞整个 Redis 实例。' },
      ],
      principles: [
        '先区分入队错误与运行时错误：命令写错可能在 EXEC 前被拒绝，执行时才发现错误则前面的成功命令不会自动回滚。',
        'WATCH 不是锁：它标记一个观察版本，冲突时放弃整次 EXEC；应用必须处理空结果并按业务限制重试次数。',
        '原子不等于可靠：脚本执行时不会被插入，但脚本崩溃、超时或主从切换仍需结合持久化与恢复策略判断。',
        '条件判断与写入要同处一个原子步骤：库存大于等于购买数量才扣减，并记录订单结果，避免读到 1 后发生并发修改。',
        '脚本必须控制工作量：避免在 Lua 中循环海量键或无界等待，否则单次原子执行会变成全实例阻塞。',
      ],
      history: [
        { when: 'Redis 早期版本', what: 'MULTI 与 EXEC 提供命令队列和连续执行能力', why: '减少往返并形成不插入其他命令的执行区间，但没有自动回滚。' },
        { when: '2010 年起', what: 'WATCH 被用于乐观锁式冲突检测', why: '让应用在读取库存后、提交前确认数据没有被其他客户端改动。' },
        { when: '2012 年起', what: 'Redis 引入服务端 Lua 脚本执行', why: '把复杂条件与修改一次发送并在服务端原子执行，降低客户端竞态。' },
      ],
    },
    capabilities: [
      { name: '批量执行事务', sentence: '用 MULTI 暂存命令，再由 EXEC 按入队顺序连续执行，减少逐条往返。' },
      { name: '检测更新冲突', sentence: '用 WATCH 监视秒杀库存，在 EXEC 前发生变化时放弃本次操作并重试。' },
      { name: '处理运行错误', sentence: '逐条检查 EXEC 返回的错误，知道已成功命令不会因后续错误自动撤销。' },
      { name: '原子扣减库存', sentence: '用 Lua 在同一个脚本中判断库存是否足够、扣减并生成订单结果。' },
      { name: '控制脚本阻塞', sentence: '限制脚本输入规模、循环次数和执行时间，避免原子性变成长时间全局阻塞。' },
    ],
    path: {
      intent: '把固定秒杀库存设为 1，两个请求 A、B 竞争购买；Lua 脚本按到达顺序串行执行，只有第一个请求成功。',
      environment: '内存 stock 字典保存 seckill:sku:42，orders 列表保存成功订单；deduct_lua 函数模拟 Redis 脚本内部不可插入的执行过程。',
      steps: [
        { title: '初始化单件库存', description: '把 seckill:sku:42 设为 1，订单列表为空。这是固定教学库存，不连接真实 MySQL 或 Redis。', terms: [{ name: '秒杀库存', definition: '在极短时间窗口内被大量争夺的有限商品数量，本示例固定为 1。' }], state: 'stock=1，orders=0。' },
        { title: '准备购买脚本', description: '脚本接收商品键和购买数量，先读取当前库存。GET 与后续修改都在同一个 Lua 执行上下文中完成，其他命令不能插入。', terms: [{ name: 'Lua 脚本', definition: '由 Redis 服务端解释执行的一小段程序，本示例用 Python 函数模拟其逻辑。' }], state: '脚本已定义，尚未修改 stock。' },
        { title: 'A 的脚本开始执行', description: 'A 读取库存 1，条件“库存大于等于 1”成立。此时脚本拥有不被打断的执行区间。', terms: [{ name: '原子执行', definition: '一组操作从开始到结束不会被其他客户端命令插入，像一个不可分割的步骤。' }], state: 'A 条件通过，准备扣减。' },
        { title: 'A 扣减并记录订单', description: '库存从 1 变为 0，订单 A-1 写入列表，脚本返回 OK。只有到脚本结束，B 才能开始执行。', terms: [{ name: '订单结果', definition: '业务层对本次购买是否成功的记录，本示例用 OK 与 SOLD_OUT 表示。' }], state: 'stock=0，orders=1。' },
        { title: 'B 在同一原子步骤中失败', description: 'B 读取库存 0，条件不成立，脚本直接返回 SOLD_OUT，不执行扣减。不会出现两个请求都读到 1 的中间窗口。', terms: [{ name: '条件扣减', definition: '先验证库存足够，再在同一个原子步骤中完成扣减，防止超卖。' }], state: 'stock=0，orders 仍为 1。' },
        { title: '区分批量与回滚语义', description: '若改用 MULTI/EXEC，命令仍连续执行但无自动回滚；若先 WATCH 再 EXEC，库存被改时本次事务应放弃并重试。长 Lua 循环则可能阻塞其他命令。', terms: [{ name: '回滚', definition: '撤销本次事务已经做出的修改；Redis 的 MULTI/EXEC 不因运行时错误自动提供这种能力。' }], state: '购买结果确定；事务错误或冲突需由应用显式处理。' },
      ],
      stateTable: {
        columns: ['执行阶段', '执行者', '读取库存', '条件结果', '写入动作', '脚本返回'],
        rows: [
          ['初始化', '无', '1', '未判断', '无', '未执行'],
          ['准备脚本', '无', '未读取', '未判断', '无', '等待请求'],
          ['A 执行中', 'A', '1', '足够', '准备扣减', '未返回'],
          ['A 完成', 'A', '1', '通过', 'stock=0，写入 A-1', 'OK'],
          ['B 执行', 'B', '0', '不足', '不扣减、不写订单', 'SOLD_OUT'],
          ['批量替代方案', '应用', '取决于策略', '需 WATCH 或脚本', '运行时错误不回滚', '由应用处理'],
        ],
      },
      summary: 'MULTI/EXEC 提供连续执行，WATCH 提供冲突检测，二者都不等于自动回滚；Lua 把库存判断和扣减合成真正不可插入的原子步骤。',
    },
    costs: [
      { choice: 'MULTI/EXEC', cost: '减少往返并连续执行命令，但每条运行错误需分别处理，已成功修改不会自动撤销。', misread: '“EXEC 中有一条失败，整个事务会像数据库一样回滚。”' },
      { choice: 'WATCH 乐观重试', cost: '无需提前持锁，但高冲突时可能反复重试，需要退避、次数上限和冲突监控。', misread: '“WATCH 过库存键，后续 EXEC 就一定成功。”' },
      { choice: '服务端 Lua', cost: '条件与修改真正原子，但脚本错误和长执行会影响可用性，发布前必须限制工作量。', misread: '“脚本越强大越好，可以在里面处理无限循环或海量键。”' },
    ],
    example: {
      title: '模拟扣库存 Lua 条件判断且并发仅一次成功',
      intent: '把库存设为 1，依次模拟 Redis 对 A、B 两个并发请求的原子脚本执行，核对只有一个订单成功。',
      setup: '在 Git Bash 中直接运行；只使用 Python 标准库和内存字典、列表，不连接 Redis、MySQL 或网络。',
      terms: [
        { name: '串行化顺序', definition: '多个并发操作实际被逐个执行的顺序；Redis 脚本不会相互插入。' },
        { name: '成功计数', definition: '对返回 OK 的购买请求计数，用来验证没有发生重复扣减。' },
        { name: '阻塞', definition: '一个脚本占用 Redis 执行线程，使其他命令必须等待它完成。' },
      ],
      diagram: {
        kind: 'flow',
        title: '库存 1 的两个原子请求',
        caption: 'A 完整执行后库存变 0；B 在下一执行步骤读到 0，条件失败。',
        items: [
          { title: '1. A 读取 1', detail: '库存条件成立，脚本扣到 0 并记录 A-1。', tag: 'OK', tone: 'green' },
          { title: '2. A 返回', detail: '脚本结束并释放 Redis 执行权，其他命令才能进入。', tag: '原子边界', tone: 'blue' },
          { title: '3. B 读取 0', detail: '条件不成立，不扣库存、不写订单，返回 SOLD_OUT。', tag: 'SOLD_OUT', tone: 'orange' },
        ],
        footnote: '原子性防止命令插入；持久化和高可用仍需另行设计。',
      },
      commands: [
        {
          title: '用 Python 模拟并发扣库存的 Lua 条件脚本',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
stock = {'seckill:sku:42': 1}
orders = []

def deduct_lua(buyer, quantity):
    current = stock['seckill:sku:42']
    if current < quantity:
        return 'SOLD_OUT'
    stock['seckill:sku:42'] = current - quantity
    order_id = buyer + '-' + str(len(orders) + 1)
    orders.append(order_id)
    return 'OK'

results = []
for buyer in ('A', 'B'):
    result = deduct_lua(buyer, 1)
    results.append(result)
    print('buyer=' + buyer + ' result=' + result + ' stock=' + str(stock['seckill:sku:42']))
success_count = results.count('OK')
print('orders=' + str(len(orders)))
print('success_count=' + str(success_count))
print('final_stock=' + str(stock['seckill:sku:42']))
assert results == ['OK', 'SOLD_OUT']
assert success_count == 1
assert orders == ['A-1']
PY`,
          output: 'buyer=A result=OK stock=0\nbuyer=B result=SOLD_OUT stock=0\norders=1\nsuccess_count=1\nfinal_stock=0\n',
          expect: 'A 成功后库存为 0；B 的条件失败；订单数与成功计数都为 1，没有超卖。',
          note: '已用 Python 标准库离线执行；两个请求按 Lua 不可插入的执行顺序串行模拟。',
        },
        {
          title: '用 Python 模拟 MULTI 运行时错误不回滚与 WATCH 冲突',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
showcase = {'product:sku:42': '无线耳机'}
watched = {'seckill:sku:42': 1}
replies = [('SET', 'product:sku:42', '无线耳机Pro'), ('ERROR', 'wrong-type', '')]
applied = []
for kind, key, value in replies:
    if kind == 'ERROR':
        print('command=2 result=ERROR previous_command=still_applied')
    else:
        showcase[key] = value
        applied.append(kind)
        print('command=1 result=OK previous_commands=0')
print('rollback=no current_product=' + showcase['product:sku:42'])

watched_version = 1
watched['seckill:sku:42'] = 0
current_version = 2
exec_aborted = watched_version != current_version
print('watch_version=' + str(watched_version) + ' exec_version=' + str(current_version))
print('exec_aborted=' + str(exec_aborted) + ' action=retry')
assert showcase['product:sku:42'] == '无线耳机Pro'
assert exec_aborted
PY`,
          output: 'command=1 result=OK previous_commands=0\ncommand=2 result=ERROR previous_command=still_applied\nrollback=no current_product=无线耳机Pro\nwatch_version=1 exec_version=2\nexec_aborted=True action=retry\n',
          expect: '第二条命令运行出错后，第一条成功修改仍保留；WATCH 版本从 1 变 2，EXEC 被放弃并要求应用重试。',
          note: '已用 Python 标准库离线执行；用固定回复列表和版本号模拟 Redis 语义，没有执行真实事务。',
        },
      ],
      checkpoints: ['能区分 MULTI 入队与 EXEC 执行', '知道运行时错误不会自动回滚', '理解 WATCH 冲突后需要重试', '知道 Lua 原子执行也应限制阻塞时间'],
      safety: '不要把长循环、海量键扫描或外部等待写进 Redis Lua；真实扣库存还需持久化、幂等订单和故障恢复设计。',
    },
    boundaries: {
      blocks: ['两个请求同时读到同一份库存', '条件判断与扣减之间插入其他命令', '把 MULTI 误认为自动回滚', '忽略 WATCH 冲突后的重试'],
      notBlocks: ['用批量执行替代业务幂等', '让运行时错误自动撤销成功命令', '允许脚本无限期阻塞 Redis', '单独保证数据库持久化与高可用'],
    },
  },
  {
    id: 'redis-pipeline',
    track: 'redis',
    title: '管道：减少往返不等于事务原子',
    english: 'PIPELINE / ROUND TRIP / ORDERED REPLIES / BATCHING',
    summary: '管道把多条命令一次批量发送、再按发送顺序读取回复，减少网络往返；它不自动包成 MULTI/EXEC，也不提供运行时错误回滚。',
    icon: 'workflow',
    group: '缓存与并发',
    dependencies: ['redis-command-execution'],
    dependents: [],
    philosophy: {
      problem: '应用刷新 100 个商品橱窗时，如果每发送一条 SET 就等待一次回复，即使 Redis 很快，100 次网络往返也会累积明显延迟。局域网或跨地域链路中，等待占比尤其大。',
      rejects: '“用了 pipeline 就不会插入其他客户端命令”不成立；普通管道只优化命令传输，Redis 仍会依次执行各命令，其他连接可能穿插。pipeline 也不等于 transaction。',
      counter: '把传输效率和执行语义分开：pipeline 通过批量发送与读取降低往返次数；transaction 通过 MULTI/EXEC 形成连续执行区间；二者可以组合，但必须分别说明是否原子、是否回滚、是否可能穿插。',
    },
    design: {
      abstractions: [
        { name: '网络往返', role: '客户端发送命令并等待对应响应的一个来回；100 次逐条请求至少有 100 次往返等待。' },
        { name: '批量发送与读取', role: 'pipeline 先连续写出多条命令，再按原顺序读取回复，把 100 次逐条往返压缩为一次批量往返。' },
        { name: '有序回复', role: '普通 pipeline 的回复按命令发送顺序返回，客户端可用相同下标把命令与结果对应起来。' },
        { name: 'pipeline 与 transaction 区别', role: 'pipeline 是传输优化，可包含普通命令；transaction 是 MULTI/EXEC 执行队列，提供连续执行但没有运行时回滚。' },
      ],
      principles: [
        '先数往返再谈吞吐：逐条请求的主要成本可能是等待；一次发送 100 条能减少往返，但不减少 Redis 的实际命令数。',
        '按顺序消费回复：即使服务端处理有调度，普通 pipeline 的回复数组仍对应发送顺序，不能随意重排。',
        '不要把管道当锁：普通 pipeline 允许其他客户端命令穿插；需要连续执行时显式使用 MULTI/EXEC 或 Lua。',
        '控制批量大小：批次过小收益有限，批次过大会增加客户端命令缓冲、响应缓冲和网络突发，应分块并限速。',
        '失败按条检查：普通 pipeline 可能部分成功，调用方必须逐项处理错误、重试与幂等，不能把整批视为自动回滚。',
      ],
      history: [
        { when: 'Redis 早期版本', what: '客户端可通过连续发送命令减少请求响应等待', why: '在保持命令协议简单的同时，为批量写入提供基础吞吐优化。' },
        { when: '2010 年起', what: 'RESP2 与多命令回复机制支持成熟的 pipeline 客户端', why: '让客户端一次发送多个请求，并按协议顺序解析数组中的多个响应。' },
        { when: '2010 年代起', what: 'pipeline 与 transaction 的组合在客户端库中普及', why: '既降低批量延迟，又允许显式选择 MULTI/EXEC 的连续执行语义。' },
      ],
    },
    capabilities: [
      { name: '减少网络往返', sentence: '把 100 条商品写入命令一次批量发送，将模拟往返从 100 降到 1。' },
      { name: '按序读取结果', sentence: '按命令发送顺序消费 100 条回复，并把第 i 条回复对应到第 i 条命令。' },
      { name: '区分事务语义', sentence: '说明普通 pipeline 不阻止其他客户端穿插，也不提供自动回滚。' },
      { name: '控制批量成本', sentence: '按命令数量和响应大小分块，避免大批量缓冲与网络突发占用过多内存。' },
      { name: '处理部分失败', sentence: '逐条检查命令结果，对失败项实施幂等重试，而不是丢弃或重放整批。' },
    ],
    path: {
      intent: '向固定商品橱窗批量写入 100 个 sku，比较逐条与 pipeline 的往返次数，并验证两种方式的回复内容和顺序一致。',
      environment: '内存 showcase 字典保存 product:sku:0 到 product:sku:99；seckill:sku:42 固定为 3 且不修改。round_trips 计数模拟客户端等待。',
      steps: [
        { title: '准备 100 条命令', description: '生成 100 条 SET product:sku:N 无线耳机，编号从 0 到 99。固定秒杀库存不参与批量写入。', terms: [{ name: '命令批次', definition: '准备一次发送的一组命令，本示例固定包含 100 条 SET。' }], state: 'commands=100，showcase 为空。' },
        { title: '逐条发送并等待', description: '第一种方式每执行一条 SET 就增加一次往返等待。100 条命令产生 100 次模拟往返。', terms: [{ name: '网络往返', definition: '从客户端发出请求到收到对应响应所经历的一次通信来回。' }], state: '逐条完成，round_trips=100。' },
        { title: '收集逐条回复', description: '把每次 SET 的 OK 按执行顺序加入 replies。此时已有 100 个商品，回复数与命令数相同。', terms: [{ name: '回复队列', definition: '保存各命令返回值的序列，顺序用于和原命令一一对应。' }], state: 'showcase=100，replies=100。' },
        { title: '改用一次批量发送', description: '清空另一个 showcase，把同 100 条命令作为一个批次交给 pipeline。客户端连续写出命令，不逐条等待。', terms: [{ name: '管道', definition: '先连续发送多条命令、再统一读取回复的客户端通信方式。' }], state: '一个批次待执行，批量往返计数为 1。' },
        { title: '按序执行并读取回复', description: '模拟 Redis 逐条执行 SET 并按发送顺序生成回复数组。批量发送只减少等待，不减少 100 次实际写入。', terms: [{ name: '有序回复', definition: '回复列表第 i 项对应发送列表第 i 条命令的返回值。' }], state: 'showcase=100，replies 与逐条结果完全相同。' },
        { title: '分开传输与原子语义', description: '普通 pipeline 中其他客户端命令可能穿插，某条错误也不会撤销已成功命令；若要连续执行，应显式使用 MULTI/EXEC，并另外控制批量内存。', terms: [{ name: '事务', definition: '由 MULTI/EXEC 定义的命令队列与连续执行区间，和 pipeline 的传输优化不是同一概念。' }], state: 'pipeline_round_trips=1，ordered_replies=True；未声明事务原子性。' },
      ],
      stateTable: {
        columns: ['阶段', '命令数', '已写入商品', '回复数', '往返次数', '语义说明'],
        rows: [
          ['准备', '100', '0', '0', '0', '仅生成命令'],
          ['逐条发送', '100', '从 0 增至 100', '与已执行数相同', '从 1 增至 100', '每次等待'],
          ['逐条完成', '100', '100', '100', '100', '按序保存结果'],
          ['批量发送', '100', '0', '0', '1', '连续写出，不逐条等待'],
          ['批量执行', '100', '100', '100', '1', '命令数不减少'],
          ['核对结果', '100', '100', '100', '1', '顺序一致，但无事务保证'],
        ],
      },
      summary: 'pipeline 用一次批量往返替代 100 次逐条往返，并保持回复顺序；它优化通信，不自动提供事务原子性、回滚或部分失败隔离。',
    },
    costs: [
      { choice: '逐条请求等待', cost: '逻辑简单、结果即时可见，但每条命令都承担一次往返等待，批量场景延迟高。', misread: '“Redis 单次执行很快，100 次请求总耗时就一定可忽略。”' },
      { choice: '大批量 pipeline', cost: '显著减少往返，但命令与响应会占用客户端和服务端缓冲，过大批次还可能造成网络突发。', misread: '“一次发一百万条一定比发一百条更快，不需要分块。”' },
      { choice: 'transaction 式 pipeline', cost: '可同时获得批量传输和连续执行，但所有命令排队后一起执行，错误处理和部分失败仍需应用负责。', misread: '“pipeline 加上 MULTI 就会在运行时错误后自动回滚。”' },
    ],
    example: {
      title: '模拟 100 条命令的往返从 100 降到 1 且结果有序',
      intent: '用逐条和批量两种执行器写入同一组商品，核对回复完全一致，并保持固定秒杀库存不变。',
      setup: '在 Git Bash 中直接运行；只使用 Python 标准库和内存列表、字典，不连接 Redis、MySQL 或网络。',
      terms: [
        { name: '执行器', definition: '接收命令并返回回复的函数，本示例用两个函数模拟逐条与批量发送。' },
        { name: '下标', definition: '列表中从 0 开始的位置编号，用于把回复和命令按顺序配对。' },
        { name: '缓冲占用', definition: '等待发送或读取的命令和响应所占内存，批量越大通常占用越多。' },
      ],
      diagram: {
        kind: 'compare',
        title: '相同命令，不同往返次数',
        caption: '两种方式都执行 100 条 SET；批量发送把等待次数从 100 降到 1，回复顺序保持不变。',
        items: [
          { title: '逐条：100 次等待', detail: '发送一条 SET，等待 OK，再发送下一条。', tag: '100 round trips', tone: 'orange' },
          { title: '批量：1 次等待', detail: '连续发送 100 条命令，再一次读取 100 个回复。', tag: '1 batch', tone: 'green' },
          { title: '语义：不等于事务', detail: '普通 pipeline 可被穿插，无自动回滚；连续执行需 MULTI/EXEC。', tag: '传输优化', tone: 'blue' },
        ],
        footnote: '批次大小要同时考虑命令数、键值大小、响应大小和客户端内存。',
      },
      commands: [
        {
          title: '用 Python 比较 100 条命令逐条执行与一次 pipeline',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
commands = [('SET', 'product:sku:' + str(i), '无线耳机') for i in range(100)]

def execute_round_trip(store, command):
    action, key, value = command
    if action == 'SET':
        store[key] = value
        return 'OK'
    raise ValueError('unsupported')

def sequential():
    store = {}
    replies = [execute_round_trip(store, command) for command in commands]
    return store, replies, len(commands)

def pipeline():
    store = {}
    sent = list(commands)
    replies = [execute_round_trip(store, command) for command in sent]
    return store, replies, 1

seq_store, seq_replies, seq_round_trips = sequential()
pipe_store, pipe_replies, pipe_round_trips = pipeline()
print('sequential_round_trips=' + str(seq_round_trips))
print('pipeline_round_trips=' + str(pipe_round_trips))
print('commands=' + str(len(commands)))
print('replies_in_order=' + str(pipe_replies == seq_replies and len(pipe_replies) == 100))
print('first_reply=' + pipe_replies[0] + ' last_reply=' + pipe_replies[-1])
print('showcase_count=' + str(len(pipe_store)))
print('seckill_stock=3 unchanged')
assert seq_round_trips == 100
assert pipe_round_trips == 1
assert seq_store == pipe_store
assert pipe_replies == seq_replies
PY`,
          output: 'sequential_round_trips=100\npipeline_round_trips=1\ncommands=100\nreplies_in_order=True\nfirst_reply=OK last_reply=OK\nshowcase_count=100\nseckill_stock=3 unchanged\n',
          expect: '100 条命令的逐条模拟往返为 100，一次批量往返为 1；两种方式写入结果相同，100 个回复保持顺序。',
          note: '已用 Python 标准库离线执行；没有真实套接字，往返次数由执行器明确计数。',
        },
        {
          title: '用 Python 模拟 pipeline 穿插与部分失败、按条重试',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" - <<'PY'
import sys
sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
showcase = {}
other_client_write = False
replies = []

for index in range(3):
    if index == 1:
        replies.append('ERROR')
        print('command=' + str(index + 1) + ' result=ERROR')
        continue
    key = 'product:sku:' + str(index)
    showcase[key] = '无线耳机'
    replies.append('OK')
    if index == 0:
        other_client_write = True
        showcase['product:sku:external'] = '其他客户端'
        print('interleaving=other_client_command_between_pipeline_commands')
print('successful_commands=' + str(replies.count('OK')))
print('failed_commands=' + str(replies.count('ERROR')))
print('external_key_present=' + str('product:sku:external' in showcase))
print('auto_rollback=no')
print('retry_policy=retry_failed_items_only')
assert other_client_write
assert replies == ['OK', 'ERROR', 'OK']
PY`,
          output: 'interleaving=other_client_command_between_pipeline_commands\ncommand=2 result=ERROR\nsuccessful_commands=2\nfailed_commands=1\nexternal_key_present=True\nauto_rollback=no\nretry_policy=retry_failed_items_only\n',
          expect: '其他客户端命令可插入普通 pipeline；一条失败后成功项仍保留，没有自动回滚，应只对失败项做幂等重试。',
          note: '已用 Python 标准库离线执行；用固定分支展示穿插和部分失败，没有操作真实库存。',
        },
      ],
      checkpoints: ['能解释 pipeline 为什么减少往返', '能按发送顺序对应命令与回复', '知道普通 pipeline 不阻止其他客户端穿插', '知道部分失败不会自动回滚且大批量占用内存'],
      safety: '生产环境应按批次大小和键值尺寸限流；写入失败重试必须幂等，避免重复扣减秒杀库存或重复创建订单。',
    },
    boundaries: {
      blocks: ['逐条等待造成的批量往返开销', '把命令与回复顺序对应错位', '把 pipeline 误认为事务原子', '大批量命令与响应无限堆积'],
      notBlocks: ['自动阻止其他客户端命令穿插', '在普通 pipeline 中提供运行时回滚', '减少 Redis 实际执行的命令数量', '替代幂等、限流与失败重试设计'],
    },
  },
]
