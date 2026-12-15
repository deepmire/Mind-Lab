import { useState } from 'react'
import { Icon, type IconName } from './Icons'
import { KnowledgeMap } from './KnowledgeMap'
import { LearningPath } from './LearningPath'
import { LLMGenerationLab } from './LLMGenerationLab'
import { llmModules } from './knowledge'
import type { ModuleId } from './knowledgeTypes'
import { MechanismDiagram } from './MechanismDiagram'
import { SectionHeading } from './SectionHeading'
import { LlmPrimer } from './TopicPrimer'

const capabilities: { name: string; sentence: string; icon: IconName; module: ModuleId }[] = [
  { name: '文本与 Token', sentence: '理解文字怎样切成词元、变成编号，并进入有限长度的上下文。', icon: 'code', module: 'llm-tokenization' },
  { name: 'Transformer', sentence: '拆开向量、注意力与前馈网络，观察位置信息怎样参与计算。', icon: 'network', module: 'llm-transformer' },
  { name: '预训练', sentence: '从海量文本的下一词预测理解参数怎样获得语言模式。', icon: 'brain', module: 'llm-pretraining' },
  { name: '微调与对齐', sentence: '分清任务格式、人类偏好与安全规则分别改变什么行为。', icon: 'target', module: 'llm-alignment' },
  { name: '采样与推理', sentence: '跟踪候选分数、温度、KV 缓存与逐 Token 生成的计算过程。', icon: 'workflow', module: 'llm-sampling' },
  { name: '上下文与多模态', sentence: '管理有限输入预算，并理解图像、声音如何编码后参与计算。', icon: 'layers', module: 'llm-context-memory' },
  { name: '工具与落地', sentence: '把模型提议与程序执行分开，用权限、参数校验和结果核对建立边界。', icon: 'terminal', module: 'llm-tool-grounding' },
  { name: '评估与生产', sentence: '用测试集、安全防线、追踪和成本指标判断系统是否真的可靠。', icon: 'chart', module: 'llm-evaluation' },
]

const focusCopy = {
  training: { label: '训练', title: '训练改变参数，不是每次聊天都在学习', text: '预训练用下一词预测学习语言模式，微调用针对性示例调整任务行为，对齐再引入人的意图与规则。它们的目标、数据和评估方式不同，不能用一个“训练”概括。' },
  inference: { label: '推理', title: '一次回答是很多次有依据的概率选择', text: '输入先变成 Token 和向量，经过多层计算得到下一词候选分数，再由采样选择一个 Token 追加到上下文。KV 缓存复用历史计算，但缓存不会让概率判断变成事实保证。' },
  capability: { label: '能力', title: '会生成文字，不等于已经连接真实世界', text: '上下文决定模型这次能看到什么，多模态把其他输入编码成表示，工具把提议变成受控行动。知识、事实和权限仍需要外部系统提供，模型输出必须经过核对。' },
}

type Focus = keyof typeof focusCopy

function LlmArchitecture({ focus, onFocus }: { focus: Focus; onFocus: (value: Focus) => void }) {
  return (
    <div className="architecture-panel llm-architecture">
      <div className="focus-tabs" role="tablist" aria-label="大模型设计观察层">{(Object.keys(focusCopy) as Focus[]).map((key) => <button key={key} role="tab" aria-selected={focus === key} className={focus === key ? 'is-active' : ''} onClick={() => onFocus(key)}>{focusCopy[key].label}</button>)}</div>
      <div className={`llm-architecture-canvas focus-${focus}`}>
        <div className="llm-arch-layer input"><span>输入</span><div><Icon name="terminal" size={18} /><strong>文字 · 图像 · 历史 · 工具结果</strong></div><small>按 Token 与有限上下文组织，来源与权限需要保留</small></div>
        <div className="llm-arch-layer model"><span>模型计算</span><div><Icon name="brain" size={18} /><strong>表示 · 注意力 · 多层网络 · 参数</strong></div><small>把输入转换成下一词候选分数，不直接查询真实数据库</small></div>
        <div className="llm-arch-layer generation"><span>生成与控制</span><div><Icon name="workflow" size={18} /><strong>采样 · 停止 · 校验 · 工具提议</strong></div><small>选择 Token、检查格式与边界，必要时请求外部系统</small></div>
        <div className="llm-arch-layer evidence"><span>外部证据</span><div><Icon name="shield" size={18} /><strong>资料 · 工具 · 权限 · 评估 · 追踪</strong></div><small>为事实、行动和结果提供模型之外的验证依据</small></div>
      </div>
      <div className="focus-explanation" key={focus}><span className="eyebrow">观察重点 · {focusCopy[focus].label}</span><h3>{focusCopy[focus].title}</h3><p>{focusCopy[focus].text}</p></div>
    </div>
  )
}

/** 大模型七章节总览；从文字变成 Token 开始，串起训练、生成、上下文与生产证据。 */
export function LLMOverview({ onOpenModule }: { onOpenModule: (id: ModuleId) => void }) {
  const [focus, setFocus] = useState<Focus>('inference')
  return (
    <>
      <section className="hero agent-hero llm-hero" aria-labelledby="llm-hero-title">
        <div className="hero-kicker"><span>ROUND 09</span><i />机制优先学习法</div>
        <h1 id="llm-hero-title">大模型：不是记住提示词技巧，<br /><em>而是看懂文字怎样变成概率、概率怎样变成回答。</em></h1>
        <p className="hero-lead">从 Token、向量和注意力出发，逐步拆开预训练、微调、对齐、采样与 KV 缓存。再追问上下文、工具、评估和成本，目标是在回答失真、延迟升高或工具越权时，知道该检查哪一层，而不是把流畅输出当成事实。</p>
        <div className="hero-meta"><span><Icon name="play" size={14} />可切换生成轨迹</span><span><Icon name="brain" size={14} />训练与推理机制</span><span><Icon name="terminal" size={14} />离线确定性实验</span><span><Icon name="layers" size={14} />{llmModules.length} 个深潜模块</span></div>
        <div className="hero-actions"><button className="hero-cta" onClick={() => document.getElementById('philosophy')?.scrollIntoView({ behavior: 'smooth' })}>从理念开始 <Icon name="arrow" size={17} /></button><button className="hero-path-cta" onClick={() => document.getElementById('llm-learning-path')?.scrollIntoView({ behavior: 'smooth' })}>查看最佳学习路径 <Icon name="brain" size={16} /></button></div>
        <div className="hero-aside" aria-label="阅读顺序"><span className="aside-label">READING ORDER</span>{[['01', '表示', '文字怎样变成数字'], ['02', '生成', '分数怎样变成 Token'], ['03', '证据', '怎样核对事实与行动']].map(([number, title, text]) => <div key={number}><span>{number}</span><p><strong>{title}</strong><small>{text}</small></p></div>)}</div>
        <div className="hero-watermark agent-watermark" aria-hidden="true"><Icon name="brain" size={230} /></div>
      </section>

      <div className="overview-primer"><LlmPrimer /></div>

      <section id="philosophy" data-section="1" className="learning-section">
        <SectionHeading number={1} title="理念" lead="先理解为什么需要从大量数据中学习语言模式，再讨论 Transformer、训练或提示词。" />
        <div className="thesis-card"><span className="thesis-mark">“</span><p>大语言模型用<strong>参数化的模式预测</strong>把文字转换为可计算的概率，再通过训练、对齐与外部工具，把这种能力组织成有用的回答。</p></div>
        <div className="two-column philosophy-grid">
          <article className="idea-card positive"><span className="card-label"><Icon name="check" size={16} />它要解决</span><h3>让程序不必为每一种表达写死规则，也能完成摘要、分类、改写和问答。</h3><p>人类语言充满同义表达、上下文和省略。模型从大量示例中学习可复用的模式，使同一套系统能处理许多任务；应用只需描述目标并提供必要上下文。</p><div className="idea-result"><span>输入</span><strong>文字与任务目标</strong><Icon name="arrow" size={15} /><span>产出</span><strong>候选文本与行动提议</strong></div></article>
          <article className="idea-card negative"><span className="card-label"><Icon name="close" size={16} />它拒绝</span><h3>不承诺“表达流畅，所以事实正确；附上理由，所以推理可靠”。</h3><p>模型优化的是训练目标，不是天然追求每个事实都为真。上下文可能缺失，资料可能有冲突，工具可能返回错误，采样也可能选中合理但错误的 Token。</p><div className="idea-result muted"><span>不是</span><strong>无所不知的数据库</strong><span>不是</span><strong>自动获得权限的代理</strong></div></article>
        </div>
        <div className="counterintuitive"><div className="counter-icon"><Icon name="spark" size={21} /></div><div><strong>先记住一个反直觉事实</strong><p>模型生成的是下一个 Token 的概率，不是直接翻开一本事实之书；“思考很久”只说明生成了更多内容，不说明结论已经被验证。</p></div><button onClick={() => document.getElementById('path')?.scrollIntoView({ behavior: 'smooth' })}>第 4 节看完整路径 <Icon name="arrow" size={15} /></button></div>
      </section>

      <section id="design" data-section="2" className="learning-section">
        <SectionHeading number={2} title="设计" lead="先建立表示、模型、生成和证据的分工，再把训练与推理放回同一张图。" />
        <div className="abstraction-grid agent-abstraction-grid">
          <article><span className="abstraction-number">A</span><Icon name="code" size={23} /><h3>Token 与表示</h3><p>文字先被切成词元并映射为向量，位置信息告诉模型顺序。</p><small>回答“模型读到的是什么”</small></article>
          <article><span className="abstraction-number">B</span><Icon name="brain" size={23} /><h3>参数与注意力</h3><p>多层网络根据上下文计算候选分数，参数保存训练学到的模式。</p><small>回答“分数从哪里来”</small></article>
          <article><span className="abstraction-number">C</span><Icon name="workflow" size={23} /><h3>训练与生成</h3><p>训练调整参数，推理用固定参数逐词生成，两者不能混为一个阶段。</p><small>回答“能力怎样获得并使用”</small></article>
          <article><span className="abstraction-number">D</span><Icon name="shield" size={23} /><h3>上下文与证据</h3><p>上下文提供本次输入，工具与评估提供模型之外的核对依据。</p><small>回答“怎样知道结果可信”</small></article>
        </div>
        <div className="subsection-heading"><span>核心设计图</span><small>点击标签观察训练、推理和能力三条机制线</small></div>
        <LlmArchitecture focus={focus} onFocus={setFocus} />
        <div className="subsection-heading knowledge-map-heading"><span>按需要选择要深入的知识</span><small>从 Token 与注意力一直深入到评估、安全与生产成本</small></div>
        <KnowledgeMap track="llm" onOpenModule={onOpenModule} />
        <LearningPath track="llm" onOpenModule={onOpenModule} />
        <div className="invariant-panel"><div className="invariant-title"><Icon name="shield" size={20} /><strong>不变量</strong><span>理解大模型时不能丢掉的约束</span></div><ol><li><span>01</span><p><strong>训练与推理分开。</strong>聊天通常只使用已有参数，不会自动把对话永久写进模型。</p></li><li><span>02</span><p><strong>概率与事实分开。</strong>高概率 Token 可能组成错误回答，正确事实也可能不是当前概率最高的候选。</p></li><li><span>03</span><p><strong>提议与行动分开。</strong>模型可以建议调用工具，但执行、权限、幂等和结果核对由外部程序负责。</p></li></ol></div>
      </section>

      <section id="capabilities" data-section="3" className="learning-section">
        <SectionHeading number={3} title="能力地图" lead="先知道大模型系统由哪些能力组成，每项都可进入对应深潜模块。" />
        <div className="capability-grid">{capabilities.map((capability) => <button key={capability.name} className="capability-card is-on-path" onClick={() => onOpenModule(capability.module)}><div className="capability-top"><span className="capability-icon"><Icon name={capability.icon} size={20} /></span><span className="capability-state path">可深潜</span></div><h3>{capability.name}</h3><p>{capability.sentence}</p><span className="capability-action">进入这一节<Icon name="arrow" size={14} /></span></button>)}</div>
        <p className="map-note"><Icon name="brain" size={14} />模型能力、输入质量、工具权限和评估体系共同决定最终结果；只换提示词不能替代缺失的数据与验证。</p>
      </section>

      <section id="path" data-section="4" className="learning-section path-section">
        <SectionHeading number={4} title="一条代表路径" />
        <div className="path-intent"><span>意图</span><p>让模型根据固定商品表回答“P100 机械键盘多少钱”，再切换采样与工具场景，观察上下文、候选分数、截断和权限怎样改变最终结果。</p></div>
        <p className="environment-note">以下为教学模拟的确定性轨迹，不连接真实模型，也不调用外部服务；每一步展示的是机制，不是某个商业模型的实际内部状态。</p>
        <LLMGenerationLab />
        <div className="path-summary"><Icon name="arrow" size={17} /><p><strong>一句话机制：</strong>文字变成 Token 和向量，模型计算下一词分数，采样选择 Token 并循环生成；上下文限制可见信息，工具与评估提供外部证据，生产系统还要同时控制延迟、成本与权限。</p></div>
      </section>

      <section id="cost" data-section="5" className="learning-section">
        <SectionHeading number={5} title="代价" lead="参数化生成带来通用能力，也把概率误差、算力成本、上下文限制和安全责任留给系统设计者。" />
        <div className="cost-grid">
          <article><span className="cost-index">01</span><h3>更大的模型不等于更好的系统</h3><p className="cost-because">换来更广的模式覆盖与任务适配空间。</p><p>参数、显存、训练数据和推理计算都会增加成本。资料缺失、权限错误或评估不充分，不会因为换更大的模型自动消失。</p></article>
          <article><span className="cost-index">02</span><h3>更长的上下文要付出计算与注意力代价</h3><p className="cost-because">换来一次能看到更多历史和资料的能力。</p><p>输入变长会提高预填充时间、显存占用和费用；关键信息也可能被淹没。上下文容量不是无限，也不是放进去就一定被使用。</p></article>
          <article><span className="cost-index">03</span><h3>更自由的生成会放大错误与攻击面</h3><p className="cost-because">换来多样表达与处理未知输入的能力。</p><p>自然语言接口难以像函数签名那样限定边界。不可信资料可能诱导模型，工具提议一旦被直接执行，就会把文本错误变成真实副作用。</p></article>
          <article><span className="cost-index">04</span><h3>更低的延迟和成本需要服务层取舍</h3><p className="cost-because">换来可接受的响应速度与单位请求预算。</p><p>量化会引入误差，批处理会等待排队，重试会增加负载。只看单次请求价格，忽略失败、峰值和尾延迟，会低估生产总成本。</p></article>
        </div>
        <div className="misread-panel"><div className="misread-heading"><Icon name="spark" size={20} /><strong>常见看错</strong><span>容易混为一谈的概念，在这里分清</span></div><div className="misread-list"><div><span>参数知识</span><Icon name="chevron" size={14} /><span>上下文资料</span><p>参数在训练时形成，上下文只在本次输入中提供；把最新事实放进上下文，不会自动永久改变参数。</p></div><div><span>模型提议</span><Icon name="chevron" size={14} /><span>工具执行</span><p>生成“调用删除接口”的文字不等于已经调用。执行前必须校验参数、身份、权限与业务条件。</p></div><div><span>流畅回答</span><Icon name="chevron" size={14} /><span>经过验证的回答</span><p>语言流畅只说明输出符合模式；事实、引用、计算和行动结果仍需要独立核对。</p></div></div></div>
      </section>

      <section id="example" data-section="6" className="learning-section">
        <SectionHeading number={6} title="示例" lead="拆开一次带证据的回答：模型负责生成，资料与工具负责提供事实，程序负责守住执行边界。" />
        <MechanismDiagram diagram={{ kind: 'flow', title: '一次有依据的商品问答', caption: '模型提出下一步，外部资料提供事实，程序验证后才执行；任何一层失败都不能被流畅文字掩盖。', items: [
          { title: '组织上下文', detail: '放入任务要求、固定商品记录和用户问题；记录来源，并确保总长度不超预算。', tag: 'context', tone: 'blue' },
          { title: '生成候选答案', detail: '模型根据输入计算 Token 分数，逐步生成回答；价格不是从数据库实时读取的魔法。', tag: 'model', tone: 'orange' },
          { title: '核对关键字段', detail: '程序把答案中的商品编号、价格与商品记录逐项比较，而不是只检查语气是否肯定。', tag: 'verify', tone: 'green' },
          { title: '决定是否行动', detail: '若需要下单，再校验用户身份、库存和权限；生成文字本身不构成执行授权。', tag: 'tool', tone: 'muted' },
        ], footnote: '本总览使用教学常量；真实系统还需处理资料冲突、模型版本变化、超时、重试和审计。' }} />
        <div className="example-panel agent-trace-example"><div className="agent-trace-plain"><div className="agent-trace-plain-head"><span><Icon name="target" size={17} /></span><div><strong>先看结论：有资料不等于已经核对</strong><small>以下为教学模拟状态，不对应真实模型</small></div></div><div className="agent-trace-facts"><div><span>问题</span><strong>P100 价格</strong><small>固定商品记录</small></div><div><span>资料</span><strong>299 元</strong><small>来源可追溯</small></div><div><span>模型</span><strong>299 元</strong><small>字段与资料一致</small></div><div><span>行动</span><strong>未执行</strong><small>查询不产生写入</small></div></div></div><div className="packet-trace"><div className="trace-head"><span>可观察证据</span><small>教学模拟状态</small></div>{[['01', 'context.assemble', 'ready', '问题、商品记录与来源进入上下文'], ['02', 'model.generate', 'complete', '生成候选回答，仍不是事实结论'], ['03', 'answer.verify', 'matched', '商品编号与价格和固定资料一致'], ['04', 'tool.execute', 'skipped', '只读问答无需调用写入工具']].map(([number, title, code, text], index) => <div className="trace-step" key={number}><span className="trace-number">{number}</span><div><strong>{title}</strong><p>{text}</p></div><code>{code}</code>{index < 3 && <i className="trace-connector" />}</div>)}</div></div>
        <div className="example-note"><Icon name="shield" size={18} /><p><strong>先确定问题层，再选择工具。</strong>事实错查资料和上下文；格式错查指令、采样与校验；延迟高查 Token 数、缓存、排队与网络；工具错查参数、权限和执行结果，不要只改提示词。</p></div>
      </section>

      <section id="boundary" data-section="7" className="learning-section">
        <SectionHeading number={7} title="边界" lead="知道模型机制解决了什么，才知道哪些问题仍需要资料、程序、评估和人工流程。" />
        <div className="boundary-grid"><article className="boundary-yes"><span className="card-label"><Icon name="check" size={16} />这条设计挡住了</span><ul><li>为每一种自然语言表达编写固定规则</li><li>逐任务从零训练所有语言能力</li><li>摘要、改写和分类无法共享模式</li><li>每次输入都必须穷举所有上下文组合</li><li>模型无法给出可继续处理的候选行动</li></ul></article><article className="boundary-no"><span className="card-label"><Icon name="close" size={16} />这条设计没挡住</span><ul><li>模型把不存在的资料或引用说得像真的</li><li>错误事实进入训练数据并反复强化</li><li>不可信上下文诱导越权工具调用</li><li>只看演示而忽视评估集和失败样本</li><li>重试、排队和长上下文推高成本与延迟</li></ul></article></div>
        <div className="stop-card"><div className="stop-top"><span><Icon name="check" size={17} />大模型全景已展开</span><small>{llmModules.length} 个依赖模块 · 完整状态与示例</small></div><h3>不止记住“提示词、向量、RAG”，而是看懂 Token 怎样进入计算、参数怎样训练、回答怎样生成，以及出错后该找哪层证据。</h3><p>每个模块都包含理念、设计、诞生动机、核心抽象、完整执行状态、可复现示例、代价与边界。</p><div className="stop-footer"><span>大模型依赖图</span><strong>{llmModules.length} / {llmModules.length} 模块可用</strong><span>九条技术轨道均可独立深潜</span></div></div>
      </section>
      <footer className="page-footer"><div><Icon name="brain" size={22} /><span>心智实验室</span></div><p>不是迷信流畅输出，而是看清每一次生成背后的表示、概率、边界与证据。</p><span>ROUND 09 / LLM</span></footer>
    </>
  )
}
