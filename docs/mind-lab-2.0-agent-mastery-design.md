# Mind-Lab 2.0｜Agent 掌握闭环与机制可视化升级设计方案

> 适用项目：`projects/container-mind-lab`（本地九主题 / 142 模块工作区，Agent 轨道 16 模块）
> 设计原则：保留「意图 → 机制 → 权衡」与七节正文结构；坚持纯前端、静态部署、离线可用；把“声称学会”改为“用证据验证学会”。
>
> **当前实施状态（Agent 试点）**：已落地 16 个模块掌握检查包（80 道客观题 + 16 道自评开放题 + 实操任务）、本地进度与错题回炉、16 张沙盘→真实对照卡与桥接实验建议、9 个模块的跨轨道深潜桥与 5 张最小知识补丁卡、13 个通用机制实验（Agent 16/16 均有交互实验）、口径校准与 `npm run check:agent` 自检脚本。尚未实施：阶段挑战与结业挑战、可执行的本机桥接实验脚本、`ModulePlayer` 预测-揭示模式、进度导出/导入、向其他八条轨道推广。

---

## 一、现状与五个问题

Mind-Lab 已经解决了“把机制讲清楚”的大部分问题：统一七节、代表路径、状态表、离线 Python 示例、显式边界。本方案不再重写课程，而是在现有内容之上补一层**学习闭环**和一套**可复用的机制交互引擎**。

| # | 上次指出的问题 | 本方案对策 | 关键产物 |
|---|---|---|---|
| 1 | 没有检验“掌握”的闭环，学完标准只是展示 | 增加独立于七节正文的「掌握检查」：客观题 + 开放自评 + 错题回炉 + 阶段挑战 + 本地学习档案 | `MasteryBank`、`MasteryCheck`、`ProgressStore` |
| 2 | 示例是确定性教学模拟，不是真实系统 | 保留沙盘并明确标注；新增「沙盘 → 真实」对照卡、受控故障注入、可选本机桥接实验 | `RealityGap`、`BridgeLab`、`EvidenceBadge` |
| 3 | 深度是 Agent 主干，不是相关领域全集 | 明确轨道范围；用跨轨道「深潜桥」把 LLM / RAG 专深内容接进来；补最小必要知识卡 | `DeepDiveBridge`、`PatchCard` |
| 4 | 交互实验室集中在总览和 3 个模块，其余偏文本分步 | 建立通用 `MechanismLab` 引擎与 5 类渲染模板；升级 `ModulePlayer` 为「看变化 + 可选先预测再揭示」 | `MechanismLab`、`ModulePlayer v2` |
| 5 | “只剩亲手实操 / 独立排障”等表述偏满 | 统一口径与证据等级；示例字段口径统一；自动化禁用/审校未证实承诺 | 文案替换表、`check:claims` |

**本方案不做什么**：不引入后端账号系统，不把前端站点变成需要服务器和付费模型的在线判题平台，不把站点交互实验做成电影级 3D（电影级 3D 留给 Deep Dive 视频样片；站点与视频只共享视觉语义）。

---

## 二、总体设计：在七节之外加三层

```text
┌─────────────────────────────────────────────────────────────┐
│ 内容层（不动七节契约）                                      │
│ 理念 → 设计 → 能力地图 → 代表路径 → 代价 → 示例 → 边界        │
└─────────────────────────────────────────────────────────────┘
              ↓ 挂载                        ↓ 挂载
┌──────────────────────────┐   ┌──────────────────────────────┐
│ 验证层（新增）            │   │ 机制层（增强）                │
│ 掌握检查 / 错题回炉       │   │ MechanismLab 通用引擎         │
│ 阶段挑战 / 实操任务       │   │ 预测-揭示 / 分支与故障注入    │
└──────────────────────────┘   └──────────────────────────────┘
              ↓ 写入                        ↓ 关联
┌─────────────────────────────────────────────────────────────┐
│ 证据层（新增）：本地学习档案、内容版本失效、导出/导入            │
│ 证据标签：教学沙盘｜可复现脚本｜可选真实实验｜自评｜检查通过      │
└─────────────────────────────────────────────────────────────┘
```

学习者的新路径：

> 读七节 → 动手玩机制（可先预测再看）→ 跑沙盘 → 做 3 分钟掌握检查 → 错题回看对应章节 → 延迟回炉 → 通过检查 → 拿到「下一步实操任务」→ 可选记录真实实验证据 → 阶段综合挑战。

---

## 三、分项设计

### 2.1 掌握检查：从「学完标准」到「有证据的通过」

**定位**
- 不插入七节编号，避免破坏“七节统一结构”；作为模块末尾的独立卡片 + 模块顶部“学完标准”的可点击状态 + 右侧抽屉。
- 模块顶部现有四项改为：`01 解释设计`、`02 看懂状态`、`03 预判证据`、`04 进入实操`。前三项由检查验证；第四项不再声称“只剩实操”，而是通过后解锁“下一步实操任务”。

**每个模块的掌握包（5–8 道客观题 + 1 道自评开放题）**

| 维度 | 题型 | 示例（`agent-loop`） |
|---|---|---|
| 解释设计 | 单选 / 多选 / 判断 | 模型返回 `read_file` 的 `tool_call` 后、宿主尚未执行时，以下哪些事实已经发生？（提案已记录；文件尚未读取；无副作用） |
| 看懂状态 | 状态推演 / 非法迁移 / 排序 | `max_steps=2`，第 2 次模型请求返回的仍是工具提案，宿主下一步应进入什么状态？（`budget_exhausted`，不再执行；不是“成功”） |
| 预判证据 | 看 trace / 日志 / 状态表选结论 | trace 中 `executed: false` 与 `side_effects: 0` 同时出现，最能说明什么？ |
| 迁移（开放自评） | 场景设计 + 评分量规 | 给一个业务场景，指出哪一步必须审批、为什么改提示词不够；对照量规自评，不计入自动通过 |

**通过规则**
- 客观题全部答对（允许当场看解析后重答）；答错的题进入「回炉队列」，在下一个学习日再次打开模块时先重测，答对后状态转为「已巩固」。
- 开放题只做量规自评，显示“自评”徽标，不参与通过判定。
- 文案统一使用「已通过掌握检查」，不使用「已全部掌握」。

**进度状态机**

```text
未开始 → 阅读中 → 已读完（自报） → 检查中 → 已通过（可能带“待回炉”错题） → 已巩固
```

- `已通过` = 当前 `contentVersion` 下所有客观题答对过至少一次。
- `已巩固` = 历史错题完成延迟重测。
- 内容或题目版本变化时，旧结果标记为「已过期，建议复核」，避免“旧答案永久有效”。

**阶段挑战**
- Agent 轨道 5 个阶段各增加 1 个综合挑战（6–10 道跨模块情境题），例如阶段 2 的「一段 MCP/工具调用 trace 审计」：给出 trace 与策略，判断提案、校验、执行、观察各发生了什么。
- Agent 全轨增加 1 个结业挑战：「Run 证据审计」：给出一份带 `call_id` 错配、未校验先执行、超时后误重试等问题的完整记录，定位问题并选择下一步。

**示例题交互**
- 选择后立即反馈；错误时显示「回看：代表路径第 3 步 / 不变量 04」并附原文摘录，点击可滚动到对应章节。
- 每道题必须有 `explanation` 与 `evidenceRef`，禁止“只给答案不给出处”。

**验收**
- Agent 16/16 模块均有掌握包、每题有出处、每题有解析。
- 关闭再打开、刷新、导出再导入后进度正确；旧版本内容自动提示过期。
- 客观题判分与通过规则有自动化测试；开放题永不计入自动通过。

---

### 2.2 两层示例：确定性沙盘 + 真实桥接实验

**原则**：不贬低沙盘。沙盘的价值是可重复、可核对；缺的是从沙盘跨到真实系统的桥。

**第一层：保留并明确标注「教学沙盘」**
- 现有 Python 脚本、预期输出、状态表全部保留；在示例标题与机制图旁加统一徽标 `教学沙盘 · 确定性`。
- 每个模块的示例新增一张「沙盘 → 真实」对照卡（`RealityGap`）：

| 字段 | 含义 | `tool-calling` 示例 |
|---|---|---|
| `simplified` | 沙盘刻意简化了什么 | 模型意图由脚本预置；工具是内存函数；没有真实网络、tokenizer 与厂商协议差异 |
| `realWorld` | 真实系统多了什么 | 模型输出可能不稳定；工具可能超时或“已执行但响应丢失”；鉴权、配额、日志、幂等键都不可省略 |
| `evidence` | 真实实操时要看哪些证据 | usage、tool span、`call_id` 对应关系、状态码、幂等键、实际副作用记录 |
| `bridge` | 可选的真实实验入口 | 本地 mock 服务注入超时/重复投递；用自有 API 跑一次真实 tool_call |

**第二层：受控不确定 + 可选真实实验**
- **浏览器内受控故障**：在通用机制实验里增加“故障注入”开关（种子随机）：超时、响应丢失、迟到事件、重复投递、工具返回错误、模型返回非法 JSON。仍然离线，但不再完全确定性，用来练“看证据下判断”。
- **本机可选桥接实验**：只在页面上提供说明与可复制的本机脚本；网站本身不执行命令、不收集密钥、不依赖外部服务。脚本默认使用临时目录、mock 服务和显式清理；涉及真实 API 时只从环境变量读取密钥，并标记“可选，不计入掌握检查”。

**Agent 首批可选真实实验（按性价比排序）**

| 模块 | 真实实验 | 学习者要核对的差异证据 |
|---|---|---|
| `llm-inference` | 用真实 tokenizer 对同一句中文计数；对比教学估算；可选观察 `temperature=0` 与 `>0` 的多次输出 | 真实 token 数、`usage`、采样差异 |
| `tool-calling` | 本机 mock 服务 + 真实模型（或本地模型）跑一次 `read_doc`；注入超时与重试 | `call_id`、错误观察、幂等键、是否重复副作用 |
| `mcp-protocol` | 用官方 SDK 在本机跑一个 stdio MCP server 与 client | `initialize`、`tools/list`、`tools/call` 的真实消息外形、错误与权限拒绝 |
| `reliability-recovery` | 本地 HTTP mock 服务注入“已执行但响应丢失”、重复投递、预算耗尽 | 重试前后副作用次数、恢复点、补偿结果 |
| `evaluation-observability` | 导入一份 JSONL trace/指标，运行固定门禁规则 | 真实指标与教学玩具指标的差距、失败样本定位 |

**验收**
- Agent 16/16 模块有 `RealityGap`；至少 3 个本机桥接实验可复制运行，且在干净环境验证通过；站点核心功能在无网络下可用。

---

### 2.3 深度分层：Agent 主干 + 跨轨道深潜桥 + 最小知识补丁

**范围口径**
- 在 Agent 总览与 README 明确：Agent 轨道覆盖“Agent 所需的机制主干”；LLM、RAG 等专深内容不重复堆进 Agent 轨道，而是通过「深潜桥」指向对应轨道。
- 轨道独立性不变：不把其他轨道设为 Agent 的硬前置；桥接只是“想更深时的下一站”。

**跨轨道深潜桥（`DeepDiveBridge`）**

| Agent 模块 | 可选深潜目标（本地已有轨道） |
|---|---|
| `context-window` | 大模型 › `llm-context-memory`、`llm-kv-cache` |
| `llm-inference` | 大模型 › `llm-tokenization`、`llm-sampling`、`llm-kv-cache`、`llm-serving` |
| `retrieval-rag` | RAG › `rag-embeddings`、`rag-vector-index`、`rag-hybrid-retrieval`、`rag-reranking`、`rag-context-assembly`、`rag-grounded-generation` |
| `mcp-protocol` | 大模型 › `llm-tool-grounding`；另加一页可选「工程附录」：stdio / Streamable HTTP、会话、版本协商与鉴权 |
| `evaluation-observability` | 大模型 › `llm-evaluation`、`llm-observability-cost`；RAG › `rag-evaluation` |
| `production-ops` | 大模型 › `llm-serving`、`llm-quantization`、`llm-observability-cost`、`llm-safety`；RAG › `rag-operations` |

- 展示位置：相关章节末尾一行“想再深入这一步？→ 大模型 › Token 与分词（可选）”，不中断主阅读。

**最小知识补丁卡（`PatchCard`）**
- 2–3 分钟可折叠小卡，只解释“不补就会卡住”的内容，含数字例子：
  - `llm-inference`：softmax / temperature / top-p 的数值例子；
  - `retrieval-rag`：embedding 与余弦相似度的几何直觉；
  - `mcp-protocol`：JSON-RPC 请求/响应与 `id` 的作用；
  - `evaluation-observability`：成功率、p95、回归门禁怎么读；
  - `reliability-recovery`：幂等键、至少一次投递、恰好一次效果的区别。
- 除补丁卡外，把“开始前 30 秒”卡放在模块顶部：列出本模块默认已经会解释的 2–3 个词（指向本页术语卡或桥接模块），不再笼统写“无需任何前置”。

**验收**
- Agent 16 模块中压缩讲解处（LLM/RAG/MCP/评估/可靠性）均有对应桥或补丁卡；不新增 Agent 硬依赖。

---

### 2.4 机制可视化 2.0：通用 `MechanismLab` + 分步播放器升级

**目标**：Agent 16/16 模块至少有一个可交互机制实验；不让每个模块各写一套一次性组件。

**通用实验外壳（复用 `AgentLoopLab` 的交互语言）**
- 统一外壳：标题与状态条、步骤控制（上一步/播放/下一步/重置）、分支/故障开关、主舞台、证据日志、状态表高亮。
- 引擎提供 5 类渲染模板，作者用数据描述：

| 模板 | 用途 | 覆盖的 Agent 模块（建议） |
|---|---|---|
| `GateFlow` 校验门/分发 | 展示提案 → 校验 → 放行/拒绝 → 执行 | `tool-calling`、`prompt-contract`、`security-permissions` |
| `Sequence` 角色时序 | Host/Client/Server、Supervisor/Worker 的消息往返 | `mcp-protocol`、`multi-agent`、`retrieval-rag` |
| `StateMachine` 状态机 | 状态迁移、非法跳转、暂停/恢复 | `planning`、`workflow-state`、`human-control`、`reliability-recovery` |
| `Counterfactual` 分支对照 | 只读 vs 写入、批准 vs 拒绝、重试 vs 不幂等 | `agent-loop`（升级现有）、`human-control`、`reliability-recovery`、`production-ops` |
| `ParamLedger` 参数/指标实验 | token 预算、采样参数、成本/延迟/门禁 | `llm-inference`、`context-window`（现有）、`context-memory`（现有）、`evaluation-observability`、`production-ops` |

**首批优先做的 5 个（视觉收益最高）**
1. `tool-calling`：三关校验门 + 只读执行；可切换“非法 JSON / 越权工具 / 超时 / 重复调用”，观察提案与副作用分开记录。
2. `human-control`：审批状态机；修改参数使旧批准失效、拒绝、超时、暂停接管、重新审批。
3. `mcp-protocol`：Host → Client → Server 时序；可切换 Host 先拒绝（请求不发出）与 Server 再拒绝；资源中的提示注入保持为数据。
4. `reliability-recovery`：故障注入 + 幂等账本；对比“已扣款但响应丢失”后重试是否重复副作用。
5. `workflow-state`：checkpoint、崩溃恢复、重复事件、事件时间与水位线。

**升级 `ModulePlayer`（全站 142 模块受益）**
- 保持默认手动步进；把现有“自动播放”改为可选按钮并可调速度，自动播放时显示当前步进度，不自动滚动页面。
- 每一步显示“本步改变了哪些字段”：从状态表前后两行做差异高亮，而不是只看文字说明。
- 可选「先预测，再揭示」挑战模式：下一步揭示前先问一句 2–3 选一的小预测，选完再播放并展示证据；零基础默认可直接下一步。

**视觉与实现约束**
- 使用 React + SVG/HTML/CSS，不引入 WebGL/3D 引擎；统一语义色与 Deep Dive 视频提示词一致：琥珀 = 模型提案/待校验，青绿 = 宿主校验通过/执行成功，电光蓝 = 上下文/观察回流，红 = 拒绝/错误。
- 键盘可操作、`prefers-reduced-motion` 降级、移动端单列；不自动滚动抢占阅读位置。

**验收**
- Agent 16/16 模块有至少一个交互实验；每个实验至少有一个分支或故障开关；页面静态构建、无新增后端依赖。

---

### 2.5 口径校准与证据等级

**原则**：每一句能力承诺，都要能被页面上某种证据类型支撑。

**核心文案替换**

| 位置 | 现文案 | 建议文案 |
|---|---|---|
| `SiteOverview.tsx` 首屏 | 默认你不懂任何前置知识，目标是学完一个模块后，只剩亲手实操。 | 面向零基础：先给最小必要术语，再用可交互机制与可复现示例理解系统；通过掌握检查后，带着假设进入真实实操。 |
| `README.md` 学习目标 | 读完一个模块后，你能解释它为什么存在……如何验证与排障，只剩亲手实操。 | 读完一个模块并通过掌握检查后，你能解释它为什么存在、内部如何变化、预判输出与证据，并知道下一步该用哪些真实实验去验证。 |
| `ModuleView.tsx` 学完标准 | 04 只剩实操（自己验证与排障） | 04 进入实操（用真实环境验证）；前三项标注“由掌握检查验证” |
| `AgentOverview.tsx` | 未说明 Agent 轨道的深度边界 | 补一句：Agent 轨道聚焦 Agent 机制主干；LLM、RAG 等专深内容通过深潜桥进入对应轨道。 |
| 全站 | 独立排障 | 为独立排障建立证据框架 / 根据状态与证据定位问题 |

**证据等级徽标**（模块示例、机制图、挑战旁统一出现）

| 徽标 | 含义 | 是否自动判定 |
|---|---|---|
| `教学沙盘` | 预置/确定性模拟，用来理解机制 | 否（可复现核对） |
| `可复现脚本` | 本机离线脚本，有预期输出 | 否（按输出核对） |
| `可选真实实验` | 学习者在本机真实环境执行，站点不运行、不收集 | 否（自述记录） |
| `自评` | 开放题/量规自评 | 否 |
| `检查通过` | 当前版本客观题与回炉规则满足 | 是 |

**示例协议口径统一**
- Agent 轨道的工具调用示例统一为同一套教学协议字段（如 `tool` / `arguments` / `call_id`），并在首次出现处注明“这是教学协议外形，不是某厂商 API 标准；真实接口字段名以所用 SDK 为准”，避免 `name` / `tool` 混用造成误解。

**自动化检查**
- 新增 `npm run check:content`：校验每个 Agent 模块的掌握包存在、题目 id 唯一、正确答案有效、`evidenceRef` 能定位到章节/步骤、示例都有证据徽标。
- 新增 `npm run check:claims`：扫描“只剩亲手实操 / 独立排障 / 全部掌握 / 保证学会”等禁用或需人工复核的表述，输出位置清单。

**验收**
- 生产构建中无未经解释的绝对化承诺；所有示例/挑战带证据徽标；`check:content`、`check:claims` 在 CI 中运行。

---

## 四、数据契约与代码落点

保持 `KnowledgeModule` 七节契约不变，新数据用独立注册表挂载，避免修改 142 个内容对象。

```ts
// src/masteryTypes.ts（示意）
export type MasteryQuestion = {
  id: string
  dimension: 'design' | 'state' | 'evidence'
  prompt: string
  context?: string                 // trace / 状态表 / JSON 片段
  choices: { id: string; text: string }[]
  correct: string[]                // 单选用长度 1
  explanation: string
  evidenceRef: { section: 'philosophy' | 'design' | 'capabilities' | 'path' | 'costs' | 'example' | 'boundaries'; step?: number; label: string }
}

export type MasteryBank = {
  version: number
  minutes: number
  questions: MasteryQuestion[]     // 5–8 道
  openTask?: { prompt: string; rubric: string[]; reference: string }
  practice: { task: string; evidence: string[]; safety?: string }[] // 通过后的实操任务
}

export type RealityGap = {
  simplified: string[]
  realWorld: string[]
  evidence: string[]
  bridgeLabs?: string[]
}

export type DeepDiveBridge = {
  label: string
  target: { track: TrackId; moduleId: ModuleId }
  why: string
  placement: 'design' | 'path' | 'example'
}

export type EvidenceKind = 'sandbox' | 'script' | 'real-lab' | 'self-review' | 'check-passed'
```

建议文件布局（均为新增，不动已有内容文件结构）：

```text
src/
  masteryTypes.ts
  mastery.ts                    # masteryBanks、challenges、realityGaps 聚合
  knowledgeAgentMastery.ts      # Agent 16 模块掌握包（试点）
  lib/progressStore.ts          # localStorage、版本失效、导出/导入
  components/MasteryCheck.tsx
  components/MasterySummary.tsx
  components/ProgressDrawer.tsx
  components/EvidenceBadge.tsx
  components/RealityGapCard.tsx
  components/DeepDiveBridge.tsx
  components/PatchCard.tsx
  labs/MechanismLab.tsx         # 统一外壳
  labs/renderers/               # GateFlow / Sequence / StateMachine / Counterfactual / ParamLedger
  labs/specs/agent*.ts          # 各模块实验数据
scripts/
  check-content.ts
  check-claims.ts
docs/
  bridge-labs/                  # 可选本机实验说明与脚本
```

存储键与版本：

```ts
// localStorage key: mindlab.learner.v1
type LearnerStore = {
  schemaVersion: 1
  modules: Record<string, {
    contentVersion: string        // 例如 "9tracks@<git-sha>:<bank.version>"
    passedAt?: string
    consolidatedAt?: string
    wrongQueue: Record<string, { wrongCount: number; lastWrongAt: string; recheckDueAt: string; resolved: boolean }>
    practiceRecord?: { taskId: string; note: string; at: string }[]
  }>
}
```

- 构建时注入 git SHA / 版本号；`contentVersion` 变化时旧结果标为“待复核”，不直接抹掉历史。
- 只存本机，不上传；提供导出/导入 JSON，清空需二次确认。

---

## 五、分期落地

### Phase 0｜先冻结现有 9 主题扩展（必须最先做）
- 当前本地相对 `origin/main` 有 9 主题 / 142 模块的未提交扩展，且 `.github/workflows/deploy.yml`、`.gitignore` 混入纯换行符差异。先单独审视并提交这批基线（清理换行噪音，跑 `npm run build`，对 MySQL / Redis / 大模型做冒烟测试，推送触发 Pages），再开新分支做 2.0。
- 避免把“掌握闭环”设计与 50 个新模块的未提交改动混在同一次提交里。

### Phase 1｜Agent 试点 MVP（约 1–2 周）
- 新增 `masteryTypes.ts`、`progressStore`、`MasteryCheck`、`EvidenceBadge`、`RealityGapCard`、`DeepDiveBridge`、`PatchCard`。
- Agent 先做 3 个样板：`agent-loop`、`tool-calling`、`human-control`（掌握包 + 对照卡 + 2 个新实验）。
- 首屏/README/学完标准口径校准；`check:content`、`check:claims` 雏形；`ModulePlayer` 手动默认 + 差异高亮。
- 找 3–5 名零基础学习者试读，验证题目是否歧义、实验是否看得懂。

### Phase 2｜Agent 16 模块完整闭环（约 2–3 周）
- 16/16 掌握包 + 5 个阶段挑战 + 1 个结业挑战；16/16 模块的 `RealityGap`；首批 3 个本机桥接实验。
- 13 个无实验模块接入 `MechanismLab`（先做 5 个优先项，其余用模板补齐）；错题回炉与导出导入完整可用。
- 全站文案与示例协议口径统一；两套检查脚本接入构建流程。

### Phase 3｜推广到全站九轨 142 模块（约 4–6 周，可迭代）
- 把掌握包与实验模板推广到 Docker、Kubernetes、RAG、Linux、网络、MySQL、Redis、大模型；优先补“只有分步播放器、没有交互实验”的模块。
- 扩展跨轨道桥接；用试点数据校准题目难度与回炉间隔。

---

## 六、验收指标

**内容与产品**
- Agent 16/16 模块：5–8 道客观题 + 1 道自评开放题 + 实操任务；每题有出处与解析。
- Agent 16/16 模块：至少 1 个交互实验；每个实验至少 1 个分支/故障开关。
- Agent 16/16 模块：有「沙盘 → 真实」对照卡；至少 3 个可选本机桥接实验可复现。
- 站点关键文案中不再出现未经证据支撑的“只剩亲手实操 / 独立排障 / 全部掌握”。

**工程**
- `npm run build`、`npm run check:content`、`npm run check:claims` 全部通过；无新增后端或运行时外部 API；核心页面在离线环境可用。
- 进度存储、版本失效、导出导入、判分逻辑有自动化测试；实验支持键盘与减少动态效果。

**学习效果验证（小样本试点，不下保证）**
- 招募 8–12 名目标学习者：前测 → 使用 Agent 试点 → 后测 → 2 周延迟测。
- 观察指标：机制题后测正确率、延迟保持率、迁移题得分、每个实验的完成率与卡点；目标建议为后测正确率 ≥ 85%、延迟保持率 ≥ 75%，并根据结果修订题目与实验。
- 把“掌握”从页面文案变成可测量的学习结果，而不是承诺。

---

## 七、风险与取舍

1. **内容工作量**：142 模块全量写题成本高 → 只在 Agent 试点验证数据契约与题型模板，再规模化；禁止用未审校的自动生成题直接上线。
2. **自评主观性**：开放题无法自动判分 → 明确标为自评，不参与“检查通过”状态；通过状态只反映可自动验证的客观证据。
3. **真实实验的环境差异**：操作系统、版本、API 差异大 → 只做“可选本机实验”，提供 mock/临时目录默认路径，CI 不依赖外部网络；不收集密钥。
4. **交互过多导致阅读变重**：保持七节正文干净，实验与检查都在可折叠区域/抽屉中；不强制闯关，不阻断阅读。
5. **本地存储丢失**：提供导出/导入与版本迁移；不承诺跨设备同步（纯前端边界）。
6. **口号变弱**：口径校准会让文案没那么“燃”，但更符合 Mind-Lab 以证据为核心的理念；可在视觉与结论句保留力量感，但不做无证据承诺。

---

## 八、一句话总结

**保留 Mind-Lab 已经做对的机制叙事，在它外面加三层：可验证的掌握检查、可操作的机制实验、可选择的真实桥接；再把“只剩实操”改成“带着证据去实操”。**

这样，Agent 轨道就不只是“把机制讲清楚”，而是形成一个可练习、可验证、可回炉、可迁移的学习闭环。
