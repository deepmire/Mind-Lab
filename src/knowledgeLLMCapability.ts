// 大模型能力课程：上下文、多模态与工具落地的可验证机制。
import type { KnowledgeModule } from './knowledgeTypes'

/**
 * 导出大模型能力与上下文模块，顺序固定为上下文记忆、多模态、工具落地。
 * 所有示例都是离线确定性模拟，不把脚本输出描述成真实模型能力或生产保证。
 */
export const llmCapabilityModules: KnowledgeModule[] = [
  // 上下文与记忆：先解释有限窗口，再用预算追踪和跨轮状态说明信息怎样丢失或污染。
  {
    id: 'llm-context-memory',
    track: 'llm',
    title: '上下文与记忆：有限窗口里的信息取舍',
    english: 'CONTEXT / MEMORY / TRUNCATION',
    summary: '上下文窗口（context window）是模型一次请求能接收的有限文本范围；上下文是本次请求临时拼进去的指令、历史、问题与工具结果，不是永久记忆。长期记忆需要额外的保存、检索、更新与删除机制。本模块先理解 token 预算，再观察截断造成的中间信息丢失，以及多轮状态中旧事实覆盖新更正所造成的污染。',
    icon: 'layers',
    group: '能力与上下文',
    dependencies: ['llm-tokenization', 'llm-alignment'],
    dependents: [],
    philosophy: {
      problem: '用户希望模型“记住”很多规则、对话和工具结果，但模型每次能看到的输入有上限，而且请求结束后的临时上下文通常不会自动变成跨会话存储。系统必须在有限空间里决定保留什么、压缩什么、丢弃什么。',
      rejects: '上下文不是越满越好，也不是聊天记录的永久备份。把全部历史机械追加，会让真正相关的信息被挤出窗口；把旧摘要或错误事实长期复用，则会把上一轮的错误带进下一轮。',
      counter: '记忆是一个由宿主实现的数据管理问题：先区分本次上下文与长期存储，再定义写入条件、来源、版本、权限和删除策略。模型只能在被提供的信息上生成回答，不能凭空恢复已被截断的内容。',
    },
    design: {
      abstractions: [
        { name: 'Token 预算（Token Budget）', role: '把系统指令、用户问题、历史、工具结果和输出预留折算成可比较的计量单位；真实系统应按对应 tokenizer 计数，本课用固定字符数模拟。' },
        { name: '上下文窗口（Context Window）', role: '一次模型请求可容纳的最大输入范围；它限制可见信息，不决定哪些信息值得保留。' },
        { name: '消息拼接（Context Assembly）', role: '按固定顺序把指令、历史、当前问题、工具观察与输出预留组织成请求，并保持来源边界。' },
        { name: '截断策略（Truncation）', role: '超预算时选择删除旧历史、保留最近消息、裁剪工具结果或生成摘要；任何策略都可能损失中间证据。' },
        { name: '工作记忆（Working Memory）', role: '当前任务暂时使用的状态，例如本轮商品编号、已执行步骤和未解决问题；它不应被误认为永久记忆。' },
        { name: '长期记忆（Long-term Memory）', role: '跨请求保存并按策略取回的信息；需要记录来源、时间、置信度、权限、版本和删除方式。' },
      ],
      principles: [
        '预算先于拼接：先确定输入上限与输出预留，再计算剩余空间，避免最后才发现历史或工具结果放不下。',
        '固定部分优先保护：系统安全规则、当前用户问题和输出预留应显式保留；历史与长工具结果按策略取舍。',
        '来源边界可见：指令、用户输入、旧助手回答和工具结果要用角色或标签区分，避免工具文本伪装成系统指令。',
        '截断必须可追踪：记录丢弃了哪一段、保留头尾还是摘要，以及损失了多少信息；静默截断会让调试失去依据。',
        '更新优先于追加：用户明确更正旧事实时，新值应取代旧值并保留版本；只采用“首次写入优先”会制造状态污染。',
        '上下文不等于持久记忆：请求结束后需要显式决定哪些信息写入长期存储，哪些临时数据直接释放。',
        '扩大窗口不等于增强记忆：窗口只增加可见容量，来源可信度、更新规则和删除权限仍需单独设计。',
        '压缩必须可审计：摘要或向量化之前要保留原文来源、版本与可回滚路径，避免压缩结果无法追溯。',
      ],
      history: [
        { when: '2017 前后', what: 'Transformer 让变长序列成为主流输入形式', why: '模型规模扩大后，固定窗口与计算成本成为上下文设计的核心限制。' },
        { when: '2020—2022', what: '长上下文模型与滑动窗口、记忆检索方案受到关注', why: '单纯扩大窗口仍受成本、延迟和“中间信息利用不足”影响，工程开始主动管理信息。' },
        { when: '2023 起', what: '对话产品普遍加入摘要、记忆设置与上下文压缩', why: '多轮体验需要区分临时轨迹和用户可控制的长期记忆，并处理更正、删除与隐私。' },
      ],
    },
    capabilities: [
      { name: '预算核算', sentence: '在发送请求前知道还剩多少 token，避免超窗或输出无空间。' },
      { name: '有序拼接', sentence: '把指令、历史、当前问题和工具结果组织成可解析的上下文。' },
      { name: '可控截断', sentence: '按策略保留关键信息并记录被丢弃的中间内容。' },
      { name: '摘要压缩', sentence: '用较短文本保留任务结论，同时承认摘要可能遗漏细节。' },
      { name: '跨轮状态修正', sentence: '用最新明确更正覆盖旧值，避免过期事实持续影响回答。' },
      { name: '显式长期记忆', sentence: '把需要跨会话保留的信息交给单独的存储、检索和删除流程。' },
    ],
    path: {
      intent: '观察一个输入与输出共享的 120 单位总预算：先保护系统指令、当前问题与 20 单位输出预留，因此输入上限为 100；再保留 20 单位历史，80 单位工具结果只能留最后 50 单位，中间 30 单位被丢弃。随后用“首次写入优先”的错误策略展示旧时区 UTC 污染新更正 Asia/Shanghai。',
      environment: '离线 Python 标准库教学模拟。字符数被当作固定 token 单位，仅用于让预算变化可见，不代表真实模型 tokenizer。两段脚本只操作内存中的字符串和字典，不访问网络、模型或真实记忆库。',
      steps: [
        {
          title: '设定窗口与输出预留',
          description: '宿主先得到 120 单位总预算，并为回答预留 20，因此本次输入上限为 100。输出预留是生成额度，不是要发送给模型的消息。系统指令占 12，当前问题占 18，此时固定输入合计 30。',
          terms: [{ name: '输入上限', definition: '本次请求允许放入的最大输入长度；本例总预算 120，输出预留 20，所以输入上限为 100。' }, { name: '输出预留', definition: '提前留给模型生成回答的额度，避免回答刚开始就被输入占满；它不属于输入消息。' }],
          state: '总预算=120；输出预留=20；输入上限=100；固定输入=30；可用于历史与工具结果=70。',
        },
        {
          title: '加入历史消息',
          description: '把一段 20 单位的旧历史放在当前问题之后、工具结果之前。历史能提供背景，但已经超过窗口容量的部分必须被裁剪。',
          terms: [{ name: '历史消息', definition: '此前轮次产生的用户、助手或工具文本；它只是候选上下文，不保证全部保留。' }],
          state: '输入已用=50；历史=20；输入剩余=50；输出预留仍为 20。',
        },
        {
          title: '加入超长工具结果',
          description: '工具结果有 80 单位，超过剩余 50。系统选择保留尾部 50，并明确记录中间 30 单位丢失；如果被丢失的恰好是证据编号或条件，后续回答就可能无依据。',
          terms: [{ name: '工具结果', definition: '程序执行后返回的数据或错误；它进入上下文前同样受预算约束。' }, { name: '中间信息丢失', definition: '保留头尾却丢弃中段的截断方式，可能同时切断前后因果关系。' }],
          state: '输入已用=100；输入剩余=0；工具结果保留尾 50、丢失中段 30；输出预留=20。',
        },
        {
          title: '序列化并核对请求',
          description: '宿主按系统指令、当前问题、历史、工具结果尾部的顺序序列化输入消息，确认输入长度为 100；请求参数再单独声明最大输出 20，两者合计 120。输出预留不放进消息文本，被丢弃的工具中段要进入审计记录。',
          terms: [{ name: '序列化', definition: '把内存中的消息和标签转换成模型接口能接收的固定文本结构；输出额度是独立参数，不是输入消息。' }, { name: '审计记录', definition: '记录拼接、截断和来源选择的日志，用于解释模型实际看到了什么。' }],
          state: '输入=100；输出预留=20；总预算=120；输入剩余=0；丢失=30；请求可发送。',
        },
        {
          title: '第一轮写入时区事实',
          description: '用户第一轮说时区是 UTC，系统把它写入临时状态槽。这个值有明确来源，但还不是永久事实；后续用户更正必须能够覆盖它。',
          terms: [{ name: '状态槽（State Slot）', definition: '宿主保存某个任务变量的位置，例如 timezone=UTC；它不是模型自动拥有的记忆。' }],
          state: 'timezone=UTC；来源=u1；版本=1。',
        },
        {
          title: '第二轮更正与错误策略',
          description: '用户第二轮明确说时区改为 Asia/Shanghai。若宿主错误地采用“首次写入优先”，状态槽仍保留 UTC；错误策略把旧值当成了不可变真相。',
          terms: [{ name: '状态污染', definition: '过期、错误或来源不可信的信息继续参与后续决策，导致回答偏离最新事实。' }, { name: '更正（Correction）', definition: '用户或权威来源对旧值的明确修改，应触发版本更新而不是简单追加。' }],
          state: '错误策略 timezone=UTC；最新候选值=Asia/Shanghai；污染发生。',
        },
        {
          title: '第三轮回答与修复',
          description: '第三轮询问时区。错误策略回答 UTC；修复策略采用最新明确更正，回答 Asia/Shanghai，并保留 UTC 的旧版本用于追踪。摘要可以压缩文本，但不能把“可能记过”写成确定事实。',
          terms: [{ name: '版本化更新', definition: '每次写入保存值、来源和时间，使新值可覆盖旧值且旧值仍可审计。' }],
          state: '错误回答=UTC；修复回答=Asia/Shanghai；长期记忆仍需单独授权。',
        },
      ],
      stateTable: {
        columns: ['阶段', '固定预算追踪', '拼接 / 写入策略', '保留或丢失的信息', '多轮风险'],
        rows: [
          ['1 设定窗口', '总 120；输出预留 20；输入上限 100', '保护指令与当前问题', '固定输入 30；可用 70', '把输出预留误当输入消息'],
          ['2 加入历史', '输入 30 + 20 = 50', '保留给定历史 20', '输入剩余 50', '旧事实可能过期'],
          ['3 加入工具结果', '输入 50 + 50 = 100', '只保留工具结果尾部 50', '输入剩余 0；丢失中段 30', '证据条件被截断'],
          ['4 核对请求', '输入 100 + 输出 20 = 120', '输入消息与输出额度分开', '完整请求视图', '误以为模型看过完整结果'],
          ['5 第一轮写入', '不新增历史容量', 'timezone=UTC', '来源 u1；版本 1', '首次值被当成永久值'],
          ['6 第二轮更正', '预算不自动清空状态', '错误策略拒绝覆盖', '旧 UTC 残留', 'Asia/Shanghai 被忽略'],
          ['7 第三轮回答', '状态需重新校验', '最新更正覆盖旧值', '回答 Asia/Shanghai', '摘要或旧槽继续污染'],
        ],
      },
      summary: '上下文管理的关键不是“尽量多塞”，而是让有限预算、来源和版本可见：先保护固定部分，再记录截断损失，最后用明确更新规则阻止旧状态污染新回答。',
    },
    costs: [
      { choice: '保留更多历史', cost: '背景更完整，但 token、延迟和费用增加，关键信息也可能被噪声淹没。', misread: '“聊天记录越长，模型记得越牢。”' },
      { choice: '激进截断', cost: '降低占用，却可能切断工具结果中的条件、编号和因果链。', misread: '“放不下的内容一定不重要。”' },
      { choice: '自动摘要', cost: '节省空间，但摘要会丢失细节并可能把推测写成事实。', misread: '“摘要等于无损压缩。”' },
      { choice: '长期记忆', cost: '跨会话体验更好，却引入权限、删除、过期和污染治理成本。', misread: '“写进记忆库的信息永远正确。”' },
      { choice: '扩大窗口', cost: '一次可放入更多信息，但推理成本、延迟和注意力分散风险同步增加。', misread: '“窗口越大，关键信息越容易被找到。”' },
      { choice: '用户可控记忆', cost: '提高透明度和可删除性，却需要更复杂的交互、确认与同步机制。', misread: '“让用户随时查看，就不需要系统审计。”' },
    ],
    example: {
      title: '用固定预算追踪信息丢失与跨轮状态污染',
      intent: '第一段把 150 单位内容需求压入 120 单位总预算，其中输入上限 100、输出预留 20，明确看到工具结果中间 30 单位被丢弃；第二段对比“首次写入优先”和“最新明确更正优先”，看到 UTC 怎样污染第三轮回答。两段都只模拟机制，不声称实现真实记忆系统。',
      setup: '运行者：在 Git Bash 中依次执行两段 heredoc。输入：固定字符串、总预算 120、输入上限 100、输出预留 20、三个预置用户轮次。输出：第一段打印预算与截断明细，第二段逐轮打印状态槽。边界：只用 Python 标准库，自动选择 python3 或 python，并使用 -X utf8；不访问模型、网络、磁盘记忆库或真实用户数据。',
      terms: [
        { name: 'Token', definition: '模型处理文本的计量单位；本例把每个汉字或字符当作 1 个教学 token，真实 tokenizer 的计数可能不同。' },
        { name: '上下文窗口', definition: '一次请求可容纳的输入范围；本例把 120 作为输入输出共享总预算，其中输入上限为 100。' },
        { name: '截断', definition: '超出预算时删除部分文本；本例保留工具结果尾部并丢弃中段 30。' },
        { name: '状态槽', definition: '宿主保存的变量位置，例如 timezone；它决定下一轮能看到哪个值。' },
        { name: '状态污染', definition: '旧值或错误值继续影响新回答；本例中 UTC 没有让位于 Asia/Shanghai。' },
      ],
      diagram: {
        kind: 'flow',
        title: '预算拼接与多轮更新是两条独立控制线',
        caption: '上面控制本次请求能看见什么，下面控制跨轮状态采用哪个值；任何一条出错都会改变最终回答。',
        items: [
          { title: '固定部分', detail: '系统指令 12 + 当前问题 18 = 30；另留输出额度 20。', tag: '预算', tone: 'blue' },
          { title: '历史与工具', detail: '历史 20 保留；工具 80 只能保留尾部 50，中段丢失 30。', tag: '截断', tone: 'orange' },
          { title: '请求视图', detail: '输入 100 + 输出预留 20 = 总预算 120；预留不是消息。', tag: '上下文', tone: 'green' },
          { title: '跨轮状态', detail: '第一轮写 UTC，第二轮更正 Asia/Shanghai；错误策略仍保留 UTC。', tag: '污染', tone: 'orange' },
          { title: '修复回答', detail: '最新明确更正覆盖旧值，并保留版本与来源。', tag: '治理', tone: 'green' },
        ],
        footnote: '“看过历史”不等于“记住全部历史”；“写过状态”也不等于“状态永远正确”。',
      },
      commands: [
        {
          title: '第一段：把 150 单位内容需求压入 120 单位总预算',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
budget = 120
input_budget = 100
output_reserved = 20
segments = [
    {"id": "system", "text": "规" * 12, "policy": "pinned"},
    {"id": "question", "text": "问" * 18, "policy": "pinned"},
    {"id": "history", "text": "史" * 20, "policy": "keep"},
    {"id": "tool", "text": "工" * 80, "policy": "tail"},
    {"id": "output", "text": "预" * output_reserved, "policy": "reserved"},
]
initial = sum(len(item["text"]) for item in segments)
selected = [segments[0], segments[1], segments[2], {"id": "tool", "text": segments[3]["text"][-50:], "kept": "tail", "lost_middle": 30}]
input_used = sum(len(item["text"]) for item in selected)
result = {
    "budget": budget,
    "input_budget": input_budget,
    "output_reserved": output_reserved,
    "initial": initial,
    "selected": [{"id": item["id"], "chars": len(item["text"]), **({"kept": item["kept"], "lost_middle": item["lost_middle"]} if "kept" in item else {})} for item in selected],
    "lost_middle": 30,
    "input_used": input_used,
    "input_remaining": input_budget - input_used,
    "output_available": output_reserved,
    "unallocated": budget - input_used - output_reserved,
}
print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
PY`,
          output: '{"budget":120,"input_budget":100,"output_reserved":20,"initial":150,"selected":[{"id":"system","chars":12},{"id":"question","chars":18},{"id":"history","chars":20},{"id":"tool","chars":50,"kept":"tail","lost_middle":30}],"lost_middle":30,"input_used":100,"input_remaining":0,"output_available":20,"unallocated":0}',
          expect: '初始需求 150；实际输入消息为 100，输出预留 20 单独存在，未分配预算为 0。工具结果保留 50 并丢失中段 30，输入剩余为 0，但仍有 20 单位输出额度。',
          note: '字符数只是教学 token 代理。输出预留不是输入消息；生产应按真实 tokenizer 计算，并为消息封装与安全余量留空间。',
        },
        {
          title: '第二段：比较多轮状态污染与最新更正策略',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
turns = [
    {"turn": "u1", "event": "write", "slot": "timezone", "value": "UTC"},
    {"turn": "u2", "event": "correction", "slot": "timezone", "value": "Asia/Shanghai"},
    {"turn": "u3", "event": "question", "text": "我的时区是什么？"},
]
first_write_slot = None
latest_correction_slot = None
trace = []
for item in turns:
    if item["event"] in {"write", "correction"}:
        if first_write_slot is None:
            first_write_slot = item["value"]
        latest_correction_slot = item["value"]
        trace.append({"turn": item["turn"], "event": item["event"], "incoming": item["value"], "first_write_slot": first_write_slot, "latest_slot": latest_correction_slot})
    else:
        trace.append({"turn": item["turn"], "naive_answer": first_write_slot, "polluted": first_write_slot != latest_correction_slot})
trace.append({"turn": "fixed", "latest_correction_answer": latest_correction_slot, "polluted": False})
for row in trace:
    print(json.dumps(row, ensure_ascii=False, separators=(",", ":")))
PY`,
          output: `{"turn":"u1","event":"write","incoming":"UTC","first_write_slot":"UTC","latest_slot":"UTC"}
{"turn":"u2","event":"correction","incoming":"Asia/Shanghai","first_write_slot":"UTC","latest_slot":"Asia/Shanghai"}
{"turn":"u3","naive_answer":"UTC","polluted":true}
{"turn":"fixed","latest_correction_answer":"Asia/Shanghai","polluted":false}`,
          expect: '错误策略第三轮回答 UTC 且 polluted=true；修复策略回答 Asia/Shanghai。',
          note: '修复不是简单保留更多历史，而是让明确更正能够覆盖旧值并保留版本。',
        },
      ],
      checkpoints: [
        '能区分上下文窗口、本次上下文和长期记忆。',
        '能解释为什么输出预留必须先于历史分配。',
        '能指出工具结果中间 30 单位丢失后可能损害哪些证据。',
        '能说明“首次写入优先”为什么会让 UTC 污染 Asia/Shanghai。',
        '知道摘要、截断和记忆写入都需要来源、权限与审计。',
        '能解释扩大窗口为什么不能自动解决旧状态污染。',
      ],
      safety: '示例不读取真实聊天记录或记忆库。生产中不应把密码、密钥、身份证号等敏感内容写入长期记忆；用户删除请求必须覆盖存储、索引、摘要和缓存，而不仅是隐藏当前会话。',
    },
    boundaries: {
      blocks: ['输入超窗', '历史机械增长', '工具结果挤占当前问题', '旧值覆盖失败', '缺少截断审计', '上下文角色顺序错位'],
      notBlocks: ['被截断后已经不可见的事实', '错误或过期来源', '跨会话存储缺失', '权限与删除策略缺失', '模型自身参数中没有持久状态', '摘要后无法核对的原文细节'],
    },
  },
  // 多模态：先编码为表示，再用显式数值模拟对齐，最后限制 OCR、空间关系和幻觉结论。
  {
    id: 'llm-multimodal',
    track: 'llm',
    title: '多模态：从图像块到文本表示的有限对齐',
    english: 'MULTIMODAL / REPRESENTATION / ALIGNMENT',
    summary: '多模态（multimodal）指系统能处理文本、图像、声音等不同形式的数据，但不代表所有模型都把图片直接“看懂”。常见做法先把图像切成小块并编码成数值表示，再把文本编码成向量，通过对齐或注意力建立联系。OCR 只能识别文字，坐标只能支持有限空间关系；没有证据时应回答无法确定，而不是补写视觉细节。',
    icon: 'spark',
    group: '能力与上下文',
    dependencies: ['llm-representation', 'llm-context-memory'],
    dependents: [],
    philosophy: {
      problem: '图像没有天然的文本 token 序列，模型需要先把像素、区域或声音片段转换成可计算的表示，再与文本表示对齐。转换过程会丢失信息，对齐也只是概率联系，不等于人类式视觉理解。',
      rejects: '不能把“能接收图片”说成“所有模型使用同一种视觉架构”，也不能把 OCR 文本、相似度分数或注意力权重直接当成空间真相。图像里的细小文字、遮挡、旋转和隐含关系都可能超出能力边界。',
      counter: '可靠的多模态系统应显式记录输入类型、图像块、文本嵌入、对齐分数与证据来源。需要精确文字时使用 OCR 并核对置信度，需要位置时保留坐标与区域边界，需要事实时允许模型拒答。',
    },
    design: {
      abstractions: [
        { name: '模态（Modality）', role: '数据的形式，例如文本、图像或音频；不同模态需要不同的预处理与编码器。' },
        { name: '图像块（Image Patch）', role: '把图像划分成的小区域，例如 2×2 图像得到四个块；每块可转换为一组数值特征。' },
        { name: '编码器（Encoder）', role: '把原始输入转换成模型可计算的表示；图像编码器和文本编码器不一定结构相同。' },
        { name: '嵌入（Embedding）', role: '用一组数字表示文本或区域的含义；相似度只表示在给定表示空间里的接近程度。' },
        { name: '对齐（Alignment）', role: '建立文本词与图像区域之间的对应关系，例如“红色”更关注红色块。' },
        { name: '交叉注意力（Cross-attention）', role: '让一种模态的表示查询另一种模态，本例用点积加 softmax 模拟注意力权重。' },
      ],
      principles: [
        '先编码再融合：图像先变成块特征，文本先变成嵌入，之后才进行拼接、交叉注意力或联合推理。',
        '架构必须具体：有的系统使用视觉编码器加投影层，有的系统把图像 token 与文本 token 送入同一 Transformer，不能把二者混为一谈。',
        '注意力不是证据：高权重只说明表示上更相关，不能证明某个物体真的存在或文字真的正确。',
        'OCR 有边界：光学字符识别（OCR）把图像文字转成文本与置信度，小字、模糊、旋转和艺术字都可能识别错误。',
        '空间关系依赖坐标：左右、上下、包含等关系需要明确的区域坐标；仅靠文本相似度不能判断位置。',
        '幻觉必须可拒答：当 OCR 未找到目标、置信度不足或图像块信息缺失时，应输出无法确定，而不是编造答案。',
        '投影层也是边界：视觉编码器输出常需投影到语言模型空间，投影错误会让图像特征与文本表示不可比。',
        '多轮图像不能无限堆积：每张图都会占用上下文预算，应保留当前任务需要的区域与证据版本。',
        '模型路由要明确：不同视觉模型擅长检测、OCR、描述或问答，不能把某一项高分当作全能力证明。',
        '原图与裁剪区域应可回查：回答空间问题时，审核者需要看到模型实际使用的区域，而不是只看文本结论。',
      ],
      history: [
        { when: '2010s', what: '视觉特征提取与图文联合表示研究发展', why: '图像分类、检测和文本嵌入为跨模态检索提供基础。' },
        { when: '2021 起', what: '视觉 Transformer 与大规模图文预训练普及', why: '图像块序列可以与文本 token 一起训练，提升检索、问答和描述能力。' },
        { when: '2022 以后', what: '能接收图像的语言模型与 OCR、检测工具组合使用', why: '端到端多模态带来便利，但精确文字、位置和事实仍需外部证据与校验。' },
      ],
    },
    capabilities: [
      { name: '图像块编码', sentence: '把像素区域转换成固定长度的数值特征。' },
      { name: '文本嵌入', sentence: '把词或短语转换成可与图像特征比较的向量。' },
      { name: '跨模态对齐', sentence: '用相似度或注意力把文本词映射到图像区域。' },
      { name: 'OCR 辅助', sentence: '提取图中文字与置信度，为精确文本问题提供证据。' },
      { name: '坐标关系判断', sentence: '在明确区域坐标上计算左右、上下或包含关系。' },
      { name: '拒答与核对', sentence: '证据不足时输出无法确定，而不是补写不存在的细节。' },
      { name: '区域回查', sentence: '把回答关联到原图块或 OCR 框，方便人工复核。' },
      { name: '模态路由', sentence: '根据任务选择检测、OCR、描述或问答组件，而不是假设一个模型全知。' },
    ],
    path: {
      intent: '用 2×2 图像块和二维文本嵌入模拟一次图文对齐：文本“红色”应最关注左上块 P0，“蓝色”应最关注右上块 P1。随后用显式 OCR 坐标判断 MILK 与 123 的左右关系，并在 CHEESE 不存在时拒答。',
      environment: '离线 Python 标准库教学模拟。图像块特征、文本嵌入、OCR 文本与坐标全部预先给定；不使用图像库、不读取图片、不调用真实视觉模型。softmax 只把点积分数转成总和为 1 的注意力权重。',
      steps: [
        {
          title: '声明输入模态',
          description: '系统同时接收文本问题和图像数据，但先确认模型架构支持这些模态。本例把图像当作四个有坐标的块，不假设模型能直接理解原始像素。',
          terms: [{ name: '模态', definition: '输入数据的形式；文本与图像需要不同的编码路径。' }, { name: '架构支持', definition: '模型是否包含处理某种模态的编码、投影和融合组件。' }],
          state: '输入=文本 + 2×2 图像块；尚无数值表示。',
        },
        {
          title: '把图像切成块并编码',
          description: '四个块 P0—P3 被赋予二维特征，例如 P0=[1.0,0.0] 表示偏红，P1=[0.0,1.0] 表示偏蓝。特征由本例给定，真实系统通常由视觉编码器从像素产生。',
          terms: [{ name: '图像块', definition: '图像中的一个区域；块大小影响细节、序列长度和计算成本。' }, { name: '特征向量', definition: '用数字列表表示一个块，例如 [1.0,0.0]。' }],
          state: 'P0—P3 各有一个二维特征和 row/col 坐标。',
        },
        {
          title: '把文本编码为嵌入',
          description: '文本词“红色”和“蓝色”分别得到 [1.0,0.0] 与 [0.0,1.0]。这里使用手工嵌入来展示比较过程，不声称这两个向量来自真实语言模型。',
          terms: [{ name: '文本嵌入', definition: '把词或短语映射为数字向量；向量方向只有在同一训练空间中才可比较。' }],
          state: '红色=[1.0,0.0]；蓝色=[0.0,1.0]。',
        },
        {
          title: '计算点积与注意力',
          description: '每个文本嵌入与四个图像块特征做点积，再用 softmax 归一化。红色对 P0 得 1.0，蓝色对 P1 得 1.0，因此注意力最高分别落在 P0 和 P1。',
          terms: [{ name: '点积', definition: '两个向量对应元素相乘后求和，常用于衡量表示方向的接近程度。' }, { name: 'Softmax', definition: '把一组分数转换为正数且总和为 1 的权重，用于分配注意力。' }],
          state: '红色 top_patch=P0；蓝色 top_patch=P1；权重可打印复核。',
        },
        {
          title: '保留坐标与区域证据',
          description: '注意力找到区域后，还要保留 P0=(0,0)、P1=(0,1) 等坐标。若没有区域边界和坐标，就无法可靠回答“左边”“上面”或“包含”。',
          terms: [{ name: '区域坐标', definition: '图像块在网格中的位置，例如 row=0、col=0；它是空间关系的计算依据。' }],
          state: '每个候选块都有 row、col 与独立编号。',
        },
        {
          title: '用 OCR 补充文字证据',
          description: 'OCR 结果给出 MILK、123、EGGS 等文本、位置和置信度。MILK 出现两次时选择置信度较高的 (0,0)，目标 123 在 (0,1)，两者同行，因此 MILK 在 123 左边。',
          terms: [{ name: 'OCR', definition: '光学字符识别，把图像中的文字转换成文本；它不自动理解文字含义。' }, { name: '置信度', definition: '识别系统对某个结果可靠性的估计，仍需与原始图像核对。' }],
          state: 'source=MILK@(0,0)；target=123@(0,1)；relation=left。',
        },
        {
          title: '证据不足时拒答',
          description: '询问 CHEESE 时，OCR 列表没有该词，系统输出“无法确定”。注意力再高也不能替代缺失的 OCR 证据；把不存在的对象描述出来就是幻觉。',
          terms: [{ name: '幻觉', definition: '模型生成缺乏输入或外部证据支持的内容；多模态中常表现为编造物体、文字或空间细节。' }],
          state: 'MILK 问题 supported=true；CHEESE 问题 answer=无法确定。',
        },
      ],
      stateTable: {
        columns: ['阶段', '文本侧表示', '图像侧表示', '对齐 / 证据计算', '结论边界'],
        rows: [
          ['1 声明模态', '问题文本', '2×2 原始块', '确认架构支持', '不假设直接看懂像素'],
          ['2 图像编码', '尚无嵌入', 'P0—P3 二维特征', '记录 row/col', '特征是压缩结果'],
          ['3 文本编码', '红色与蓝色嵌入', '特征保持不变', '同一空间才可比较', '手工嵌入仅作教学'],
          ['4 注意力对齐', '查询向量', '四个候选块', '点积 + softmax', '权重不等于事实'],
          ['5 坐标证据', '位置问题', 'P0、P1 坐标', '保留区域编号', '无坐标不能判左右'],
          ['6 OCR 关系', 'MILK / 123 / CHEESE', 'OCR 文本与位置', '同行比较列号', '置信度需核对'],
          ['7 拒答', 'CHEESE 查询', '无对应 OCR', '证据为空', '回答无法确定'],
        ],
      },
      summary: '多模态的可靠路径是“输入分模态、分别编码、显式对齐、保留证据、允许拒答”。注意力帮助定位候选区域，OCR 提供文字线索，坐标支持有限空间关系，但三者都不能单独保证视觉理解正确。',
    },
    costs: [
      { choice: '更细图像块', cost: '保留更多细节，却增加 token、显存、延迟与成本。', misread: '“块越小，理解一定越准。”' },
      { choice: '端到端多模态', cost: '接口更简单，但错误更难定位，也可能隐藏 OCR 与坐标证据。', misread: '“一个模型包办所有视觉任务。”' },
      { choice: 'OCR 外部工具', cost: '精确文字更可核对，但增加调用、隐私与识别错误处理成本。', misread: '“OCR 文本就是图中真相。”' },
      { choice: '保守拒答', cost: '减少幻觉，但覆盖率下降，需要评估拒答是否过度。', misread: '“回答越多，系统越好。”' },
      { choice: '视觉投影层', cost: '让图像特征进入语言模型空间，却可能引入信息损失和维度不匹配。', misread: '“投影后的向量保留了全部像素。”' },
      { choice: '多图输入', cost: '补充不同角度或页面证据，但显著增加上下文、成本和过期图像风险。', misread: '“图片越多，事实越可靠。”' },
      { choice: '原图区域审计', cost: '提升可解释性，却需要保存裁剪区域并处理隐私与访问控制。', misread: '“最终文字回答足以复核视觉证据。”' },
      { choice: '多模型组合', cost: '各司其职可提高覆盖，却引入路由错误、延迟和结果冲突。', misread: '“接入更多视觉模型就能消除幻觉。”' },
    ],
    example: {
      title: '用显式图像块、文本嵌入和 OCR 坐标模拟图文对齐',
      intent: '第一段计算“红色”和“蓝色”对四个图像块的注意力，验证对齐过程；第二段用 OCR 文本和坐标判断左右关系，并对不存在的 CHEESE 拒答。脚本不读取图片，也不假装实现真实视觉理解。',
      setup: '运行者：在 Git Bash 中运行两段 heredoc。输入：四个手工图像块特征、两个手工文本嵌入、四个 OCR 结果及坐标。输出：第一段打印 scores、attention 和 top_patch；第二段打印 OCR、关系答案与缺失分支。边界：只用 Python 标准库与固定数值，自动选择 python3/python 并加 -X utf8，完全离线。',
      terms: [
        { name: '图像块', definition: '图像被划分出的区域；本例用 P0—P3 表示四个块。' },
        { name: '嵌入', definition: '用数字向量表示词或区域，例如红色=[1.0,0.0]。' },
        { name: '对齐', definition: '通过比较表示建立文本与图像区域的联系，不保证联系正确。' },
        { name: '注意力权重', definition: 'softmax 后分配给各图像块的数值，本例总和为 1。' },
        { name: 'OCR', definition: '从图像中识别文字并给出位置和置信度的过程。' },
        { name: '空间关系', definition: '左右、上下、包含等位置关系，需要明确坐标或区域边界。' },
      ],
      diagram: {
        kind: 'layers',
        title: '多模态输入先分路编码，再在表示层对齐',
        caption: '文本与图像不是在同一层直接比较原始形式；编码、投影与融合各自都可能损失信息。',
        items: [
          { title: '原始输入', detail: '文本“红色 / 蓝色”与 2×2 图像块。', tag: '多模态', tone: 'muted' },
          { title: '分别编码', detail: '文本得到嵌入，图像块得到特征向量。', tag: '表示', tone: 'blue' },
          { title: '对齐与融合', detail: '点积 + softmax 把文本查询分配到候选图像块。', tag: '注意力', tone: 'orange' },
          { title: '外部证据', detail: 'OCR 提供文字与置信度，坐标提供左右关系。', tag: '核对', tone: 'green' },
          { title: '受约束生成', detail: '有证据才回答；CHEESE 不存在时输出无法确定。', tag: '边界', tone: 'orange' },
        ],
        footnote: '本图是教学分解，不表示所有多模态模型都采用相同模块顺序或架构。',
      },
      commands: [
        {
          title: '第一段：用点积和 softmax 模拟文本到图像块的对齐',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json, math
patches = [
    {"id": "P0", "row": 0, "col": 0, "feature": [1.0, 0.0]},
    {"id": "P1", "row": 0, "col": 1, "feature": [0.0, 1.0]},
    {"id": "P2", "row": 1, "col": 0, "feature": [0.8, 0.2]},
    {"id": "P3", "row": 1, "col": 1, "feature": [0.2, 0.8]},
]
queries = {"红色": [1.0, 0.0], "蓝色": [0.0, 1.0]}
for word, query in queries.items():
    scores = [sum(a * b for a, b in zip(query, patch["feature"])) for patch in patches]
    peak = max(scores)
    exps = [math.exp(score - peak) for score in scores]
    weights = [value / sum(exps) for value in exps]
    top = max(range(len(weights)), key=weights.__getitem__)
    print(json.dumps({"text": word, "text_embedding": query, "scores": [round(score, 4) for score in scores], "attention": [round(weight, 4) for weight in weights], "top_patch": patches[top]["id"], "top_position": [patches[top]["row"], patches[top]["col"]]}, ensure_ascii=False, separators=(",", ":")))
PY`,
          output: `{"text":"红色","text_embedding":[1.0,0.0],"scores":[1.0,0.0,0.8,0.2],"attention":[0.3794,0.1396,0.3106,0.1705],"top_patch":"P0","top_position":[0,0]}
{"text":"蓝色","text_embedding":[0.0,1.0],"scores":[0.0,1.0,0.2,0.8],"attention":[0.1396,0.3794,0.1705,0.3106],"top_patch":"P1","top_position":[0,1]}`,
          expect: '红色最高权重在 P0，蓝色最高权重在 P1；每个 attention 列表四舍五入后总和约为 1。',
          note: '特征和嵌入是手工给定，输出只证明计算流程，不证明真实模型理解了颜色。',
        },
        {
          title: '第二段：用 OCR 坐标判断左右关系并对缺失目标拒答',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
ocr = [
    {"text": "MILK", "row": 0, "col": 0, "confidence": 0.96},
    {"text": "123", "row": 0, "col": 1, "confidence": 0.91},
    {"text": "EGGS", "row": 1, "col": 0, "confidence": 0.88},
    {"text": "MILK", "row": 1, "col": 1, "confidence": 0.72},
]
def relation(a, b):
    if a["row"] == b["row"]:
        return "left" if a["col"] < b["col"] else "right"
    if a["col"] == b["col"]:
        return "above" if a["row"] < b["row"] else "below"
    return "diagonal"
source = max((item for item in ocr if item["text"] == "MILK"), key=lambda item: item["confidence"])
target = max((item for item in ocr if item["text"] == "123"), key=lambda item: item["confidence"])
answer = {"question": "MILK 在 123 的哪里？", "source": [source["text"], source["row"], source["col"]], "target": [target["text"], target["row"], target["col"]], "relation": relation(source, target), "supported": source["confidence"] >= 0.8 and target["confidence"] >= 0.8}
missing = {"question": "CHEESE 在哪里？", "answer": "无法确定", "reason": "OCR 未找到 CHEESE"}
print(json.dumps({"ocr": ocr, "answer": answer, "missing_case": missing}, ensure_ascii=False, separators=(",", ":")))
PY`,
          output: '{"ocr":[{"text":"MILK","row":0,"col":0,"confidence":0.96},{"text":"123","row":0,"col":1,"confidence":0.91},{"text":"EGGS","row":1,"col":0,"confidence":0.88},{"text":"MILK","row":1,"col":1,"confidence":0.72}],"answer":{"question":"MILK 在 123 的哪里？","source":["MILK",0,0],"target":["123",0,1],"relation":"left","supported":true},"missing_case":{"question":"CHEESE 在哪里？","answer":"无法确定","reason":"OCR 未找到 CHEESE"}}',
          expect: '高置信度 MILK 在 123 左边；CHEESE 未出现时回答无法确定。',
          note: 'OCR 置信度和坐标都是预置证据。生产中还需保留原图区域、处理重复文本并允许人工复核。',
        },
      ],
      checkpoints: [
        '能说明图像和文本为什么要先分别编码。',
        '能解释点积、softmax 与注意力权重之间的关系。',
        '能指出高注意力不等于物体存在或文字正确。',
        '能用 OCR 坐标判断简单左右关系。',
        '能在证据缺失时拒答，而不是编造视觉细节。',
        '能说明投影层和多图输入为什么可能带来新的信息损失。',
        '知道审核空间结论时应回查原图区域与坐标。',
        '能解释为什么文本与图像表示空间不一致时不能直接比较点积。',
        '能说明多模型组合需要处理路由错误和证据冲突。',
      ],
      safety: '示例不读取真实图片。生产中上传图像可能包含人脸、证件、位置和机密文字，应限制保存期限与访问权限；OCR、云端视觉服务和日志都可能成为新的数据泄露路径。',
    },
    boundaries: {
      blocks: ['输入模态不受支持', '图像块序列超预算', '文本与图像表示空间不一致', 'OCR 缺失或置信度低', '缺少区域坐标', '需要精确微小文字', '投影层维度不匹配', '多图证据冲突'],
      notBlocks: ['原始像素已经丢失的细节', '遮挡、旋转、模糊导致的识别错误', '无证据的对象存在问题', '仅凭注意力权重证明视觉事实', '隐私、版权与数据保留策略', '缺少原图区域的审核链路'],
    },
  },
  // 工具落地：用注册表、schema、权限和核对把模型提议与真实执行严格分开。
  {
    id: 'llm-tool-grounding',
    track: 'llm',
    title: '工具落地：把模型提议变成受控事实',
    english: 'TOOL / SCHEMA / PERMISSION / VERIFICATION',
    summary: '工具落地（tool grounding）是让模型输出能连接到真实程序的过程，但模型只能提议调用，不能直接拥有系统权限。函数 schema 描述工具名称、参数和返回约束；宿主在结构校验、权限检查、幂等控制之后才执行，并核对结果是否回答了原问题。一次只读商品查询可以成功，参数错误和未授权写操作必须被明确拒绝。',
    icon: 'workflow',
    group: '能力与上下文',
    dependencies: ['llm-context-memory', 'llm-reasoning'],
    dependents: [],
    philosophy: {
      problem: '模型擅长生成结构化建议，却可能写错参数、混淆工具、忽略权限或把失败结果说成成功。真实系统必须把“模型想做什么”与“程序实际允许做什么”分开，并用工具返回的事实约束最终回答。',
      rejects: '工具调用不是魔法：模型输出函数名和 JSON 参数不等于函数已经执行，更不等于外部世界已经改变。仅靠提示词要求“不要危险操作”不能替代宿主权限与参数校验。',
      counter: '把工具当作受控接口：注册表定义能力，schema 定义输入，宿主执行并记录 call_id，观察结果回到上下文，最后用独立规则核对结论。失败和拒绝也是有效观察，不能伪装成空成功。',
    },
    design: {
      abstractions: [
        { name: '工具注册表（Tool Registry）', role: '集中登记可用工具、参数 schema、所需权限与副作用等级，是宿主唯一允许分发的清单。' },
        { name: '函数 Schema', role: '描述工具名、参数名、类型、必填项和返回结构的机器可读约定。' },
        { name: '工具调用提案（Proposal）', role: '模型生成的 call_id、工具名和 JSON 参数；执行前只是候选文本。' },
        { name: '参数校验（Validation）', role: '检查工具是否存在、必填字段、类型、格式和未知字段，不合法就拒绝。' },
        { name: '权限与副作用（Permission / Side Effect）', role: '权限决定谁可调用，副作用决定是否会改变外部状态；只读查询与写操作必须区别处理。' },
        { name: '幂等与核对（Idempotency / Verification）', role: '幂等防止重试重复副作用，核对确认返回结果、call_id 和答案确实匹配原请求。' },
      ],
      principles: [
        '提案与执行分离：模型只能输出调用建议，宿主解析、校验、授权后才真正调用程序。',
        '注册表白名单：未注册工具直接拒绝，不能根据模型文字临时拼出 shell 命令或数据库语句。',
        'Schema 先于执行：参数类型、必填字段、格式与未知字段必须先通过机器校验。',
        '权限在副作用前检查：未授权调用应在执行前返回 permission_denied，而不是先做再撤销。',
        '写操作需要幂等：同一 call_id 或业务键重试不能重复扣款、删除或修改库存。',
        '结果核对后再生：商品编号、名称、价格、币种等关键字段应与请求和注册工具返回一致。',
        '失败结构可见：invalid_arguments、tool_failed、permission_denied 都是观察，必须保留 executed=false 或明确执行状态。',
      ],
      history: [
        { when: '1960—1990s', what: '程序接口、数据库事务与访问控制逐步成熟', why: '工具执行的安全性很早就依赖接口约束、权限和恢复机制。' },
        { when: '2020 前后', what: '语言模型开始生成 API 调用与代码建议', why: '自然语言降低了接口使用门槛，也放大了错误参数和越权风险。' },
        { when: '2023 起', what: '函数调用、结构化输出与工具协议普及', why: '工程重点从“能不能调”转向 schema 校验、审批、幂等、审计和结果核对。' },
      ],
    },
    capabilities: [
      { name: '结构化提案', sentence: '让模型输出可解析的工具名和 JSON 参数。' },
      { name: '白名单分发', sentence: '只允许调用注册表中登记且当前启用的工具。' },
      { name: '参数与权限校验', sentence: '在执行前拒绝错误参数、未知工具和未授权动作。' },
      { name: '幂等执行', sentence: '通过 call_id 或业务键避免重试造成重复副作用。' },
      { name: '观察回流', sentence: '把成功、失败或拒绝结果关联回原提案。' },
      { name: '结果核对', sentence: '确认工具事实支持最终回答，而不是相信模型自述。' },
    ],
    path: {
      intent: '模拟一次只读商品查询：注册表只开放 lookup_product，模型提议用 product_id=P100 查询；宿主按 schema 校验参数，确认 catalog:read 权限与无副作用后执行内存查询，再核对名称、价格和币种。随后展示 product_id 类型错误、商品不存在和未授权库存调整三个分支。',
      environment: '离线 Python 标准库教学模拟。工具注册表、权限集合和商品数据都在内存中；lookup_product 只返回预置商品，adjust_inventory 只作为未授权提案出现且绝不会执行。脚本不访问网络、数据库、文件系统或真实订单。',
      steps: [
        {
          title: '声明任务与工具注册表',
          description: '用户想查询 P100 商品。宿主注册 lookup_product，写明参数 product_id 必须是 P 加三位数字，需要 catalog:read 权限，且 side_effect=none。注册表是模型可见能力与宿主可执行能力的交集。',
          terms: [{ name: '工具注册表', definition: '宿主维护的允许工具清单，包含 schema、权限和副作用信息。' }, { name: '只读工具', definition: '不改变外部状态的查询；只读不等于无风险，仍可能泄露数据。' }],
          state: '注册 lookup_product；商品库仅有 P100；用户权限={catalog:read}。',
        },
        {
          title: '模型生成 JSON 提案',
          description: '模型返回 call_id=call-1、name=lookup_product、arguments={product_id:P100}。此时没有执行任何查询，提案只是下一段待校验文本。',
          terms: [{ name: 'JSON 参数', definition: '用键值对表示的参数，必须能被程序解析和校验。' }, { name: 'call_id', definition: '关联模型提案、宿主执行和观察结果的唯一标签。' }],
          state: '提案已生成；executed=false；尚无商品结果。',
        },
        {
          title: '结构校验',
          description: '宿主确认工具已注册，参数只有 product_id，值是字符串且匹配 ^P[0-9]{3}$。若值为数字 123 或缺少字段，则返回 invalid_arguments，不进入执行。',
          terms: [{ name: 'Schema 校验', definition: '按预定义结构检查参数类型、必填项、格式和未知字段。' }],
          state: 'P100 通过；数字 123 被拒绝为 invalid_arguments。',
        },
        {
          title: '权限与副作用检查',
          description: '宿主确认 lookup_product 只需要 catalog:read，当前用户具备该权限，且工具无副作用。对 adjust_inventory 的 -5 提案，因缺少 catalog:admin 在执行前拒绝。',
          terms: [{ name: '权限', definition: '允许某个身份执行某类操作的规则，例如 catalog:read。' }, { name: '副作用', definition: '工具对外部状态的改变，例如修改库存；权限检查必须先于副作用。' }],
          state: '查询允许；库存调整返回 permission_denied 且 executed=false。',
        },
        {
          title: '执行只读查询并记录观察',
          description: '宿主调用内存商品表，P100 返回蓝色水杯、39.0 CNY；P999 返回空结果并记为 tool_failed。观察携带 call_id，失败不会被写成成功。',
          terms: [{ name: '观察（Observation）', definition: '宿主执行后产生的结构化结果或错误，是下一轮模型可用的事实。' }],
          state: 'call-1 succeeded；P999 tool_failed；观察与提案关联。',
        },
        {
          title: '核对结果与原问题',
          description: '宿主独立检查商品编号、名称、价格和币种，确认结果确实来自 P100 查询。只有 verified=true 才允许最终回答“蓝色水杯价格 39.0 CNY”。',
          terms: [{ name: '结果核对', definition: '用程序规则确认返回字段、请求参数与最终结论一致。' }],
          state: 'P100 verified=true；可生成有依据回答。',
        },
        {
          title: '回流上下文并停止或修正',
          description: '成功观察进入上下文供后续生成；参数错误、权限拒绝和工具失败也进入上下文，但附带明确状态。宿主根据错误决定重试、换工具或停止，不把失败藏起来。',
          terms: [{ name: '有界重试', definition: '只对可恢复错误进行有限重试，并受次数、时间和权限约束。' }],
          state: '成功可结束；失败分支保留原因且不产生危险副作用。',
        },
      ],
      stateTable: {
        columns: ['阶段', '模型侧提案', '宿主校验', '执行状态', '观察 / 结论'],
        rows: [
          ['1 注册工具', '尚无提案', '登记 schema、权限、副作用', '未执行', '能力白名单'],
          ['2 生成提案', 'lookup_product(P100)', '解析 JSON 与 call_id', 'executed=false', '候选调用'],
          ['3 参数校验', 'product_id=P100', '字符串且匹配格式', '允许进入权限检查', '数字 123 会失败'],
          ['4 权限检查', '查询需 catalog:read', '用户具备读权限', '允许执行', '库存调整被拒绝'],
          ['5 执行查询', 'call-1', '调用内存商品表', 'P100 succeeded', '返回商品事实'],
          ['6 核对结果', '原问题=P100', '检查名称、价格、币种', 'verified=true', '可回答 39.0 CNY'],
          ['7 失败回流', 'P999 / 库存调整', '保留错误类型', 'tool_failed / 未执行', '不伪装成功'],
        ],
      },
      summary: '工具落地的核心是一条受控证据链：模型提出 JSON 提案，宿主按注册表和 schema 校验，先检查权限与副作用，再执行并记录观察，最后核对结果。任何一步失败都必须显式停止或进入有界恢复。',
    },
    costs: [
      { choice: '开放更多工具', cost: '任务覆盖更广，但攻击面、权限和审计复杂度上升。', misread: '“工具越多，系统越可靠。”' },
      { choice: '严格 schema', cost: '减少模糊参数，却要求模型和工具提供方共同维护接口版本。', misread: '“JSON 合法就等于参数正确。”' },
      { choice: '自动重试', cost: '能恢复暂时故障，但写操作可能重复执行并放大成本。', misread: '“所有失败都应立即重试。”' },
      { choice: '结果核对', cost: '提高事实可靠性，却增加规则维护与领域知识成本。', misread: '“工具返回成功，回答就一定正确。”' },
    ],
    example: {
      title: '用显式注册表完成一次只读商品查询及三类拒绝分支',
      intent: '第一段让 lookup_product(P100) 走完提案、schema 校验、权限检查、内存执行和结果核对；第二段分别展示参数错误、商品不存在和未授权库存调整。危险工具只出现在注册表与提案中，执行函数一旦被误调用就抛错。',
      setup: '运行者：在 Git Bash 中执行两段 heredoc。输入：显式 TOOLS 注册表、PRODUCTS 内存表、权限集合和预置 JSON 提案。输出：第一段打印注册表与 succeeded/verified 观察；第二段逐条打印 invalid_arguments、tool_failed、permission_denied。边界：仅 Python 标准库，自动选择 python3/python 并加 -X utf8，完全离线，不执行任何危险动作。',
      terms: [
        { name: '函数 Schema', definition: '机器可读的工具输入说明，例如 product_id 必须是字符串并匹配格式。' },
        { name: '工具提案', definition: '模型输出的 call_id、工具名和参数；执行前不是事实。' },
        { name: '权限', definition: '决定身份能否调用某工具的规则，例如 catalog:read。' },
        { name: '幂等', definition: '同一操作重复执行不产生额外副作用；写操作通常需要幂等键。' },
        { name: '观察', definition: '宿主执行后返回的结构化结果或错误。' },
        { name: '结果核对', definition: '用独立规则确认工具结果支持最终回答。' },
      ],
      diagram: {
        kind: 'flow',
        title: '从模型提案到可审计工具观察',
        caption: '实线是成功路径；参数错误、权限拒绝和工具失败都在执行前或执行后形成显式观察。',
        items: [
          { title: '模型提案', detail: '输出 lookup_product 与 JSON 参数，尚不执行。', tag: '模型', tone: 'muted' },
          { title: '注册表与 Schema', detail: '确认工具存在、字段类型和格式正确。', tag: '结构校验', tone: 'blue' },
          { title: '权限与副作用', detail: 'catalog:read 才可查询；库存调整需要 catalog:admin。', tag: '授权边界', tone: 'orange' },
          { title: '宿主执行', detail: '只读查询 P100，返回名称、价格和币种。', tag: '执行', tone: 'green' },
          { title: '核对与回流', detail: 'verified=true 才生成回答；失败保留原因。', tag: '证据', tone: 'blue' },
        ],
        footnote: '模型说“已查询”不是执行证据；只有宿主观察和核对结果能支持最终回答。',
      },
      commands: [
        {
          title: '第一段：执行一次只读商品查询并核对结果',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json, re
TOOLS = {
    "lookup_product": {
        "input_schema": {"type": "object", "properties": {"product_id": {"type": "string", "pattern": "^P[0-9]{3}$"}}, "required": ["product_id"], "additionalProperties": False},
        "required_permission": "catalog:read",
        "side_effect": "none",
    }
}
PRODUCTS = {"P100": {"name": "蓝色水杯", "price": 39.0, "currency": "CNY"}}
def validate(name, args, permissions):
    if name not in TOOLS:
        return False, "unknown_tool"
    tool = TOOLS[name]
    schema = tool["input_schema"]
    if set(args) != set(schema["required"]):
        return False, "invalid_arguments"
    if not isinstance(args["product_id"], str) or not re.fullmatch(schema["properties"]["product_id"]["pattern"], args["product_id"]):
        return False, "invalid_arguments"
    if tool["required_permission"] not in permissions:
        return False, "permission_denied"
    return True, "accepted"
def execute(name, args):
    if name != "lookup_product":
        raise RuntimeError("只读演示拒绝执行其他工具")
    return PRODUCTS.get(args["product_id"])
proposal = {"call_id": "call-1", "name": "lookup_product", "arguments": {"product_id": "P100"}}
permissions = {"catalog:read"}
ok, status = validate(proposal["name"], proposal["arguments"], permissions)
if ok:
    result = execute(proposal["name"], proposal["arguments"])
    verified = result is not None and result["name"] == "蓝色水杯" and result["price"] == 39.0
    observation = {"call_id": proposal["call_id"], "status": "succeeded", "result": result, "verified": verified}
else:
    observation = {"call_id": proposal["call_id"], "status": status, "executed": False}
print(json.dumps({"proposal": proposal, "registry": TOOLS, "observation": observation}, ensure_ascii=False, separators=(",", ":")))
PY`,
          output: '{"proposal":{"call_id":"call-1","name":"lookup_product","arguments":{"product_id":"P100"}},"registry":{"lookup_product":{"input_schema":{"type":"object","properties":{"product_id":{"type":"string","pattern":"^P[0-9]{3}$"}},"required":["product_id"],"additionalProperties":false},"required_permission":"catalog:read","side_effect":"none"}},"observation":{"call_id":"call-1","status":"succeeded","result":{"name":"蓝色水杯","price":39.0,"currency":"CNY"},"verified":true}}',
          expect: '提案与注册表匹配，观察状态 succeeded，verified=true。',
          note: '商品数据是虚构内存字典；verified 只核对固定字段，不代表真实商品库或库存状态。',
        },
        {
          title: '第二段：观察参数失败、工具失败与未授权分支',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json, re
TOOLS = {
    "lookup_product": {"required_permission": "catalog:read", "side_effect": "none", "pattern": "^P[0-9]{3}$"},
    "adjust_inventory": {"required_permission": "catalog:admin", "side_effect": "write", "pattern": None},
}
PRODUCTS = {"P100": {"name": "蓝色水杯"}}
def validate(name, args, permissions):
    if name not in TOOLS:
        return False, "unknown_tool", False
    tool = TOOLS[name]
    if name == "lookup_product":
        if set(args) != {"product_id"} or not isinstance(args.get("product_id"), str) or not re.fullmatch(tool["pattern"], args["product_id"]):
            return False, "invalid_arguments", False
    elif name == "adjust_inventory":
        if set(args) != {"product_id", "delta"} or type(args.get("delta")) is not int:
            return False, "invalid_arguments", False
    if tool["required_permission"] not in permissions:
        return False, "permission_denied", False
    return True, "accepted", False
def execute(name, args):
    if name == "lookup_product":
        return PRODUCTS.get(args["product_id"])
    raise RuntimeError("危险分支绝不应执行")
cases = [
    {"call_id": "bad-args", "name": "lookup_product", "arguments": {"product_id": 123}},
    {"call_id": "not-found", "name": "lookup_product", "arguments": {"product_id": "P999"}},
    {"call_id": "unauthorized", "name": "adjust_inventory", "arguments": {"product_id": "P100", "delta": -5}},
]
permissions = {"catalog:read"}
for proposal in cases:
    ok, status, executed = validate(proposal["name"], proposal["arguments"], permissions)
    if ok:
        result = execute(proposal["name"], proposal["arguments"])
        executed = True
        status = "succeeded" if result is not None else "tool_failed"
        observation = {"result": result}
    else:
        observation = None
    print(json.dumps({"call_id": proposal["call_id"], "status": status, "executed": executed, "observation": observation}, ensure_ascii=False, separators=(",", ":")))
PY`,
          output: `{"call_id":"bad-args","status":"invalid_arguments","executed":false,"observation":null}
{"call_id":"not-found","status":"tool_failed","executed":true,"observation":{"result":null}}
{"call_id":"unauthorized","status":"permission_denied","executed":false,"observation":null}`,
          expect: '参数错误和未授权分支 executed=false；P999 执行了只读查询但结果为 tool_failed。',
          note: 'adjust_inventory 只用于展示执行前拒绝；execute 对其他工具直接抛错，脚本没有库存修改逻辑。',
        },
      ],
      checkpoints: [
        '能区分模型提案、宿主执行和工具观察。',
        '能解释 schema 为什么要在执行前检查。',
        '能说明权限检查为什么必须先于副作用。',
        '能解释幂等键如何防止写操作重复执行。',
        '能用 executed、status 和 verified 判断成功与失败。',
      ],
      safety: '示例只使用虚构商品和内存工具，绝不执行 shell、文件删除、退款或库存修改。生产中应默认只读、按用户隔离权限、对写操作要求审批或幂等键，并避免把密钥、完整用户数据或危险参数写入日志。',
    },
    boundaries: {
      blocks: ['未知工具', '参数类型或格式错误', '未授权调用', '执行前副作用检查', 'call_id 关联', '结果字段核对'],
      notBlocks: ['工具返回错误或过期数据', '业务规则本身有缺陷', '权限配置错误', '外部服务部分成功', '模型编造不存在的观察', '真实世界的不可逆副作用'],
    },
  },
]
