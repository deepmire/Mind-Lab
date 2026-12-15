/**
 * Agent 轨道的“沙盘 → 真实”对照、跨轨道深潜桥与最小知识补丁卡。
 * 沙盘示例全部保留；这里补充它们刻意简化了什么、真实系统多了什么，以及想深入时该去哪里。
 */
import type { ModuleId } from './knowledgeTypes'
import type { DeepDiveBridge, PatchCard, RealityGap } from './masteryTypes'

export const agentRealityGaps: Partial<Record<ModuleId, RealityGap>> = {
  'agent-loop': {
    moduleId: 'agent-loop',
    simplified: [
      '两次模型输出由脚本预置，不测试真实模型的随机性',
      'read_file / count_lines 只在内存字典中执行，没有真实磁盘、网络或并发',
      '费用使用教学计数单位，不等于供应商账单',
    ],
    realWorld: [
      '真实模型可能重复提案、格式损坏或给出无关步骤，需要更严格的校验与重试上限',
      '真实工具会超时、部分成功、限流，且可能产生不可逆副作用',
      '费用、延迟与 token 用量由真实接口计量，长轨迹会明显推高成本',
    ],
    evidence: ['每次模型请求的 usage 与费用', 'tool span、call_id 与对应观察', '终态与停止原因', '重试次数与副作用记录'],
    bridgeLab: {
      title: '真实 API 两工具循环（可选）',
      detail: '用你自己的真实模型接口（或本地模型服务）跑一次两工具循环，记录每次请求的 usage、实际步数与最终终态，重点验证 max_steps 是否在第三次请求前真正拦住循环。',
      safety: 'API Key 只从本机环境变量读取，不写进代码或截图；先用只读工具试跑。',
    },
  },
  'llm-inference': {
    moduleId: 'llm-inference',
    simplified: [
      '只有四个候选与手写 logits，词表与转移概率都是教学常量',
      '不加载真实权重，也不展示真实注意力或隐藏状态',
    ],
    realWorld: [
      '真实 tokenizer 与权重产生高维分布，同一句话在不同模型上的 token 数不同',
      'temperature、top-p 与随机种子受具体服务端实现影响，流式输出还有首 token 延迟',
      'KV cache 的大小、复用与淘汰受显存、批处理和服务端策略约束',
    ],
    evidence: ['真实 tokenizer 的 token 数', '接口返回的 usage', '相同输入在不同采样参数下的多次输出', '首 token 延迟与总延迟'],
    bridgeLab: {
      title: '真实 tokenizer 与采样对照（可选）',
      detail: '用目标模型的 tokenizer 对一段中文计数，对比字符数估算；再将 temperature 设为 0 与较高值，各请求相同输入数次，记录输出差异。',
      safety: '只使用本地脚本或你自己的 API 凭据；不要提交真实隐私文本。',
    },
  },
  'context-window': {
    moduleId: 'context-window',
    simplified: [
      '用 Unicode 字符数 + 固定封装开销近似 token，窗口缩小到 96',
      '不调用真实 tokenizer，也不依赖特定模型接口',
    ],
    realWorld: [
      '不同模型使用不同分词器，消息封装、工具 schema、图片等多模态输入都计入开销',
      '服务端可能自行截断、压缩或改变缓存命中，真实账单以 usage 为准',
    ],
    evidence: ['目标模型 tokenizer 的计数', 'usage 中的输入、输出与缓存 token', '是否发生截断', '输出预留是否足够'],
    bridgeLab: {
      title: '字符估算 vs 真实 usage（可选）',
      detail: '拿一段真实提示词，分别计算字符数和目标模型 tokenizer 计数；发起一次真实请求后对照 usage，记录差值。',
    },
  },
  'prompt-contract': {
    moduleId: 'prompt-contract',
    simplified: [
      '候选 JSON 与重试结果预置，文件系统与工具都是内存中的教学替身',
      '没有真实模型的遵从率、拒绝行为或长尾格式错误',
    ],
    realWorld: [
      '真实模型可能输出非法 JSON、字段缺失或提出越界参数，重试多次仍可能失败',
      '不同接口对 system/developer 等角色的支持与优先级不同，安全必须由宿主独立执行',
    ],
    evidence: ['原始模型输出与解析日志', 'schema / 业务策略拒绝原因', '重试次数与上限', '宿主执行记录与 tool 观察'],
    bridgeLab: {
      title: '真实模型结构化输出抽样（可选）',
      detail: '用同一 schema 向真实模型请求多次工具调用 JSON，统计格式失败率；再把一个越界路径作为业务约束测试，确认宿主策略仍然拒绝。',
      safety: '不要向真实文件系统暴露可写工具；只记录结构校验结果。',
    },
  },
  'context-memory': {
    moduleId: 'context-memory',
    simplified: [
      '把字符数当 token 的保守代理，并只记录保留天数字段，不模拟时钟推进',
      '不调用真实模型，摘要与记忆都用脚本规则模拟',
    ],
    realWorld: [
      '真实摘要由模型生成，可能加入原文没有的内容或漏掉否定词',
      '长期记忆需要存储层、权限控制、加密、TTL 到期清理与审计，跨用户隔离不能只靠提示词',
    ],
    evidence: ['摘要前后的原文指针与事实清单', '记忆作用域与删除记录', '真实摘要的遗漏/篡改样本', '实际 usage 与成本'],
    bridgeLab: {
      title: '两轮真实对话的摘要核对（可选）',
      detail: '在多轮对话后让系统压缩历史，逐条核对最初的目标、数字与禁止项是否仍保留；记录哪些信息只能靠回查原文恢复。',
    },
  },
  'retrieval-rag': {
    moduleId: 'retrieval-rag',
    simplified: [
      '只有 6 个 chunk 与四维关键词计数向量，不是语义 embedding 模型',
      '权限、版本、rerank 与覆盖检查的阈值均为教学预设',
    ],
    realWorld: [
      '真实 embedding、切分策略、索引更新与 rerank 模型都会带来误差与成本',
      '企业语料存在并发更新、旧版本引用、细粒度权限与多租户隔离',
    ],
    evidence: ['各阶段候选、过滤原因与 rerank 分数', 'chunk 引用与语料版本', '无答案与缺失条件记录', '更新后的重放对比'],
    bridgeLab: {
      title: '真实语料小实验（可选）',
      detail: '选一份自己的公开文档，用真实 embedding/向量库跑同一问题，对照关键词与向量召回，并验证一次“证据不足”时的拒答。',
      safety: '不要上传内部或含个人信息的文档到外部服务。',
    },
  },
  'tool-calling': {
    moduleId: 'tool-calling',
    simplified: [
      '假模型只返回预置 JSON，工具都是内存函数',
      '超时、错误、并行与幂等由脚本直接注入',
    ],
    realWorld: [
      '真实模型输出不稳定，接口协议字段因厂商而异（例如 name 与 tool）',
      '真实工具可能限流、超时、部分成功或“已执行但响应丢失”',
      '幂等记录需要持久存储，权限与审批要落到真实系统边界',
    ],
    evidence: ['解析/schema/策略/审批日志', 'call_id 与 tool_call_id 对应', '超时与重试次数', '幂等键与实际副作用记录'],
    bridgeLab: {
      title: '本地 HTTP mock + 真实模型（可选）',
      detail: '用本地 mock 服务模拟超时与响应丢失，让真实模型或本地模型提出只读调用，按宿主流程校验、重试并以同一幂等键重放，观察副作用次数。',
      safety: '先用只读工具和本地 mock；写操作只在隔离环境测试。',
    },
  },
  'mcp-protocol': {
    moduleId: 'mcp-protocol',
    simplified: [
      '在内存中模拟 JSON-RPC 2.0 外形与少量方法',
      '不模拟真实传输、会话恢复、认证或网络时序',
    ],
    realWorld: [
      '真实 MCP 使用 stdio、Streamable HTTP 等传输，涉及会话、版本协商、鉴权与服务器生命周期',
      '外部服务器可能超时、返回恶意内容或声明超出实际能力的工具',
    ],
    evidence: ['initialize 协商出的版本与能力', 'tools/list 与 tools/call 的 id 配对', 'Host 拒绝与请求是否发出', '资源/工具结果的隔离与审计'],
    bridgeLab: {
      title: 'stdio MCP server / client（可选）',
      detail: '在本机用官方 SDK 启动一个 stdio MCP server 与 client，对比站点模拟观察真实握手、能力发现、只读调用与拒绝记录。',
      safety: '这是本机可选实验，网站不会执行；不要使用真实生产凭据，结束后关闭进程并清理临时目录。',
    },
  },
  planning: {
    moduleId: 'planning',
    simplified: [
      '工具观察由脚本预置，计划与回溯由确定性代码生成',
      '状态只保存在循环变量里，没有真实持久化与并发',
    ],
    realWorld: [
      '真实模型生成的计划可能建立在错误假设上，工具失败方式也更不可预测',
      '跨小时任务需要持久化检查点、预算、超时与人工接管',
    ],
    evidence: ['目标与完成条件', 'TODO 依赖与状态变化', '失败观察与重规划范围', 'visited、预算消耗与阻塞证据'],
    bridgeLab: {
      title: '给真实任务加一次失败注入（可选）',
      detail: '把一个小型多步任务写成带依赖的 TODO，在执行中故意让第二步失败，记录你重做了哪些步骤、保留了哪些已完成结果与副作用。',
    },
  },
  'workflow-state': {
    moduleId: 'workflow-state',
    simplified: [
      '用临时目录 JSON 文件模拟检查点，库存与通知是内存假效果',
      '事件按预写顺序回放，没有真实消息队列或跨进程竞争',
    ],
    realWorld: [
      '外部系统未必支持原子提交，需要用 outbox、幂等键、对账或补偿补足',
      '真实事件会重复、乱序、迟到，流程定义还会跨版本演进',
    ],
    evidence: ['cursor 与 checkpoint 提交点', '效果账本与幂等键', 'event_time / processing_time 与 watermark', '对账或补偿记录'],
    bridgeLab: {
      title: '本地文件检查点 + 重复投递（可选）',
      detail: '用本地 HTTP mock 服务接受“发送通知”，在调用后模拟进程退出；从 JSON 检查点恢复并重复投递同一事件，核对通知效果条数。',
      safety: '只操作临时目录与本地 mock 服务。',
    },
  },
  'human-control': {
    moduleId: 'human-control',
    simplified: [
      '审批状态机与 write_config 都在内存中运行',
      '审批记录只保存在本次进程，没有真实身份与签名',
    ],
    realWorld: [
      '真实审批需要身份认证、角色权限、签名令牌、防篡改持久化审计与期限管理',
      '审批人可能被诱导、疲劳误判，并发提案与接管需要清晰责任边界',
    ],
    evidence: ['提案版本与参数摘要', '审批人、作用域、期限与令牌绑定项', '执行前二次校验日志', '各终态是否产生写效果'],
    bridgeLab: {
      title: '带参数摘要的本地审批（可选）',
      detail: '在本机小服务中生成绑定工具、参数摘要与有效期的审批令牌；修改参数后重放执行请求，确认因摘要不匹配被拒绝；过期令牌也应被拒绝。',
    },
  },
  'security-permissions': {
    moduleId: 'security-permissions',
    simplified: [
      '把模型提案写成预设对象，把恶意材料写成普通字符串',
      '虚拟文件系统与内存策略只是教学用最小示例，不是生产安全产品',
    ],
    realWorld: [
      '提示注入手法不断变化，合法权限也可能被恶意使用',
      '沙箱逃逸、依赖漏洞、策略配置错误与输出泄露都需要独立防护和演练',
    ],
    evidence: ['能力令牌与作用域', '路径规范化与沙箱拒绝原因', '输出脱敏与污点标记', '审计中的动作摘要（不含秘密原文）'],
    bridgeLab: {
      title: '本地路径与输出过滤测试（可选）',
      detail: '在本机临时目录里用离线脚本验证路径规范化与输出脱敏规则，记录被拒绝的路径和脱敏前后字段。',
      safety: '不要对真实系统或他人账户做越权、注入或泄露测试。',
    },
  },
  'multi-agent': {
    moduleId: 'multi-agent',
    simplified: [
      '单进程顺序回放两个 Worker 的事件，并不是真并行',
      'Worker 回执与版本号都是脚本预置，成本为教学计数',
    ],
    realWorld: [
      '真实并发会出现同时写入、消息乱序/重复、跨进程超时与局部失败',
      '角色越多，token 成本、协调开销与失败传播越大',
    ],
    evidence: ['message_id / task_id / schema 版本', '回执结构与证据覆盖校验', '版本冲突与仲裁记录', '按角色 token、工具调用次数与总成本'],
    bridgeLab: {
      title: '本地并发版本冲突（可选）',
      detail: '用两个线程或进程同时基于同一版本号提交写入，再以乐观锁重新提交并合并；对比顺序回放的局限。',
    },
  },
  'evaluation-observability': {
    moduleId: 'evaluation-observability',
    simplified: [
      '直接给六条既有的 expected/actual/tools/latency/human 记录评分，不重新运行 Agent',
      '模型评审偏差用确定性规则模拟，没有真实 LLM judge',
    ],
    realWorld: [
      '真实评估要冻结输入、工具环境、随机性与版本，样本规模与线上分布都会影响结论',
      'LLM judge 存在位置、长度与风格偏见，在线反馈有选择偏差',
    ],
    evidence: ['trace 关联 ID 与 span', '逐样本得分与分子/分母', 'p95 与平均延迟', '人工抽检与模型评审分歧', '回归门禁决策记录'],
    bridgeLab: {
      title: '真实日志的指标复核（可选）',
      detail: '导入一份脱敏的 JSONL 调用记录，用脚本统计成功率、p95 与错误分布，并随机抽 5 条人工核对，与自动评分对照。',
      safety: '日志先脱敏；不要上传含个人信息的原始对话。',
    },
  },
  'reliability-recovery': {
    moduleId: 'reliability-recovery',
    simplified: [
      '工具、故障注入、幂等记录与检查点都在内存脚本中模拟',
      '没有真实支付、库存、邮件或数据库系统',
    ],
    realWorld: [
      '服务端未必实现幂等键，网络分区与并发重复请求更难处理',
      '补偿动作本身也可能失败，不可逆操作需要人工对账',
    ],
    evidence: ['错误分类与 deadline', '幂等键请求记录与回执', '实际副作用账本条数', 'checkpoint、补偿与对账状态'],
    bridgeLab: {
      title: '本地 HTTP mock 响应丢失（可选）',
      detail: '让本地 mock 服务在“已扣款”后丢弃响应，再以同一幂等键重放并查询状态，验证两次请求只产生一条副作用。',
      safety: '只使用本地 mock 服务与虚构数据。',
    },
  },
  'production-ops': {
    moduleId: 'production-ops',
    simplified: [
      '使用虚构 usage 记录与预写指标，不发送请求、不路由真实流量、不启动真实并发',
      '网关、灰度、缓存与隐私检查只用局部数值或顺序逻辑模拟',
    ],
    realWorld: [
      '真实流量有长尾分布与突发，供应商限流、模型漂移与依赖故障都会影响 SLO',
      '合规、删除权、缓存一致性、值班响应与回滚演练都需要组织流程支撑',
    ],
    evidence: ['完整发布清单与版本哈希', '离线门禁与灰度 SLO 指标', 'cost per success、p95 与错误预算', '缓存隔离审计与回滚决策记录'],
    bridgeLab: {
      title: '用真实账单算 cost per success（可选）',
      detail: '导出一段脱敏的调用账单与成功任务数，计算 v1/v2 的 cost per success 与 p95，再写出对应的暂停放量与回滚条件。',
      safety: '账单与日志先脱敏；不要在页面或脚本中硬编码密钥。',
    },
  },
}

/** 跨轨道深潜桥：只指向本地已有的 LLM / RAG 模块，不改变 Agent 轨道的独立性。 */
export const agentBridges: Partial<Record<ModuleId, DeepDiveBridge[]>> = {
  'llm-inference': [
    { label: 'Token 与分词', target: 'llm-tokenization', why: '想看清文本如何被切成 token、词表与 token ID 如何工作' },
    { label: '采样策略', target: 'llm-sampling', why: '想系统比较 greedy、temperature、top-p 与随机种子' },
    { label: 'KV 缓存', target: 'llm-kv-cache', why: '想深入 prefill/decode 的计算与显存取舍' },
    { label: '模型服务', target: 'llm-serving', why: '想理解批处理、吞吐、首 token 延迟与服务化' },
  ],
  'context-window': [
    { label: '上下文与记忆', target: 'llm-context-memory', why: '想进一步看上下文窗口、长上下文与记忆管理的取舍' },
    { label: 'KV 缓存', target: 'llm-kv-cache', why: '想区分服务端 KV 缓存与 Prompt Cache 的实现边界' },
  ],
  'context-memory': [
    { label: '上下文与记忆', target: 'llm-context-memory', why: '想更深入长上下文、压缩与记忆策略' },
  ],
  'prompt-contract': [
    { label: '大模型安全', target: 'llm-safety', why: '想系统看数据与指令边界、对齐与安全限制' },
  ],
  'retrieval-rag': [
    { label: 'Embedding 与向量表示', target: 'rag-embeddings', why: '想理解文本如何变成向量、相似度为何有局限' },
    { label: '向量索引', target: 'rag-vector-index', why: '想深入 ANN 索引、过滤与召回取舍' },
    { label: '重排（Rerank）', target: 'rag-reranking', why: '想比较召回与重排的职责和误差' },
    { label: '有依据生成', target: 'rag-grounded-generation', why: '想深入引用、拒答与证据约束生成' },
  ],
  'tool-calling': [
    { label: '工具落地', target: 'llm-tool-grounding', why: '想从模型侧理解工具调用如何从文本提议变成受控事实' },
  ],
  'mcp-protocol': [
    { label: '工具落地', target: 'llm-tool-grounding', why: '想对照模型工具调用与外部能力协议的边界' },
  ],
  'evaluation-observability': [
    { label: '大模型评估', target: 'llm-evaluation', why: '想系统看评估集、评分器与模型评审校准' },
    { label: '可观测与成本', target: 'llm-observability-cost', why: '想深入 trace、token 账单与成本归因' },
    { label: 'RAG 评估', target: 'rag-evaluation', why: '想专门评估检索、引用与证据覆盖质量' },
  ],
  'production-ops': [
    { label: '大模型服务', target: 'llm-serving', why: '想深入推理服务的吞吐、限流与容量规划' },
    { label: '量化', target: 'llm-quantization', why: '想理解更便宜模型背后的精度与成本取舍' },
    { label: '可观测与成本', target: 'llm-observability-cost', why: '想深入 usage、缓存计价与成本门禁' },
  ],
}

/** 最小知识补丁：只补“不补就会卡住”的数学或工程直觉，不替代完整轨道。 */
export const agentPatches: Partial<Record<ModuleId, PatchCard[]>> = {
  'llm-inference': [
    {
      id: 'patch-softmax',
      title: '2 分钟补丁：softmax、temperature 与 top-p',
      why: '看懂候选分数怎样变成概率分布，以及采样参数到底改变了什么。',
      points: [
        'logits 是任意实分数，softmax 把它们变成和为 1 的概率：分数越高概率越大，但输出仍只是模型对下一 token 的分配，不是事实置信度。',
        'temperature 在 softmax 前缩放 logits：小于 1 让分布更尖（更偏向高分候选），大于 1 让分布更平；它不修改权重，也不提升事实性。',
        'top-p 先按概率从高到低排序，再逐个加入候选，直到累计概率首次达到阈值 p；例如 p=0.8 时保留“晴、雨”，其余被截断。',
      ],
      example: 'logits [2, 1, 0, −1] → softmax ≈ [0.644, 0.237, 0.087, 0.032]；累计 0.644 + 0.237 = 0.881 ≥ 0.8，因此 top-p=0.8 保留前两个候选。',
    },
  ],
  'retrieval-rag': [
    {
      id: 'patch-embedding',
      title: '2 分钟补丁：Embedding 与余弦相似度',
      why: '不补这个直觉，就很难理解“向量检索为什么只是排序信号”。',
      points: [
        'Embedding 是把文本映射成一组数字（向量）；语义相近的文本在向量空间中方向更接近。',
        '余弦相似度比较两个向量的夹角：方向越一致分数越高；它不读取事实，也不理解权限或版本。',
        '教学里的四维关键词计数向量只是可复现替代品，不能代表真实 embedding 的语义能力。',
      ],
    },
  ],
  'mcp-protocol': [
    {
      id: 'patch-jsonrpc',
      title: '2 分钟补丁：JSON-RPC 2.0 的消息形状',
      why: '分清请求、响应与通知，才看得懂 MCP 的 id 关联与能力发现。',
      points: [
        '请求包含 jsonrpc:"2.0"、id、method 与可选 params；响应带回同一个 id 和 result 或 error。',
        '通知（notification）没有 id，也不等待响应，例如 initialized 通知。',
        '错误使用稳定的 code 与 message；MCP 只定义消息与能力边界，不负责模型推理或替宿主授权。',
      ],
      example: '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}',
    },
  ],
  'evaluation-observability': [
    {
      id: 'patch-metrics',
      title: '2 分钟补丁：成功率、p95 与回归门禁',
      why: '看懂聚合数字背后的样本与尾延迟，避免被一个总分误导。',
      points: [
        '成功率 = 成功样本数 ÷ 有效样本总数；只看百分比不看分子/分母，容易被小样本骗到。',
        'p95 是把延迟从小到大排序后，95% 请求不超过的耗时；它描述尾部体验，平均值正常不代表 p95 合格。',
        '回归门禁比较新旧版本时，要固定输入、环境、评分器与版本清单；失败样本比单个总分更有定位价值。',
      ],
    },
  ],
  'reliability-recovery': [
    {
      id: 'patch-idempotency',
      title: '2 分钟补丁：至少一次投递、恰好一次效果与幂等键',
      why: '不区分“请求到了几次”和“效果发生几次”，就无法正确设计重试。',
      points: [
        '至少一次投递：允许重复发送，但保证至少送达一次；所以接收方可能看到重复请求。',
        '恰好一次效果：同一业务操作只生效一次；分布式系统不能只靠网络承诺，要靠幂等键、去重存储、事务或对账。',
        '幂等键由业务身份与动作组成并持久保存；超时后先查状态或用同一幂等键重放，不能换新键再执行。',
      ],
    },
  ],
}
