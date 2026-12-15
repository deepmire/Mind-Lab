import { categoryByTopic, groupsByTrack, modules, modulesByTrack } from './knowledge'
import type { ModuleId, TrackId } from './knowledgeTypes'
import { Icon, type IconName } from './Icons'
import { MechanismDiagram } from './MechanismDiagram'
import { SectionHeading } from './SectionHeading'

/** 六个独立主题共用同一组入口元数据，数量直接从知识内容聚合结果读取。 */
const trackCards: { id: TrackId; title: string; english: string; summary: string; icon: IconName; firstModule: ModuleId }[] = [
  { id: 'docker', title: 'Docker', english: '单机容器运行时', summary: '从镜像与进程出发，拆开 namespace、cgroup、文件系统和网络，理解容器为什么不是轻量虚拟机。', icon: 'box', firstModule: 'docker-engine' },
  { id: 'kubernetes', title: 'Kubernetes', english: '声明式集群控制面', summary: '从期望状态与控制循环出发，理解 Pod 调度、服务发现、滚动发布、存储和集群运维如何协作。', icon: 'network', firstModule: 'kubernetes-architecture' },
  { id: 'agent', title: 'Agent', english: '受约束的行动循环', summary: '先认识会生成文字的模型，再看它怎样查资料、调用工具，并在其他程序的监督下完成任务；同时学会判断它是否可靠。', icon: 'workflow', firstModule: 'agent-loop' },
  { id: 'rag', title: 'RAG', english: '检索增强生成', summary: '从资料准备、语义检索到证据生成，理解系统怎样找到正确内容、带上引用，并在资料不足时拒绝猜测。', icon: 'database', firstModule: 'rag-intent' },
  { id: 'linux', title: 'Linux', english: '操作系统与内核机制', summary: '从内核、进程、文件和权限开始，逐步理解命令行、服务、网络、启动链，以及故障该从哪一层取证。', icon: 'terminal', firstModule: 'linux-mental-model' },
  { id: 'network', title: '计算机网络', english: '网络协议与数据通信', summary: '从数据包、分层与地址出发，逐步理解路由、TCP/UDP、DNS、HTTP、TLS，并用抓包和性能证据排障。', icon: 'network', firstModule: 'network-mental-model' },
]

export function SiteOverview({ onOpenTrack, onOpenModule }: { onOpenTrack: (track: TrackId) => void; onOpenModule: (id: ModuleId) => void }) {
  return (
    <div className="site-home">
      <section className="hero site-hero site-hero--refresh" aria-labelledby="site-hero-title">
        <div className="site-hero-topline">
          <span><i className="site-live-dot" /> MIND LAB <b>/</b> INTERACTIVE KNOWLEDGE SYSTEM</span>
          <span className="site-hero-edition">MECHANISM FIRST · EDITION 01</span>
        </div>

        <div className="site-hero-inner">
          <div className="site-hero-copy">
            <div className="site-hero-kicker"><span>从理解开始</span><i /> 面向复杂技术的交互式学习空间</div>
            <h1 id="site-hero-title">把复杂系统，<br /><em>变成看得见的机制。</em></h1>
            <p className="site-hero-lead">不止解释一个概念，而是把它放回真实运行过程：看见组件如何协作、状态如何变化、证据如何产生，以及设计为什么做出这样的取舍。</p>
            <div className="site-hero-actions">
              <button className="site-primary-action" onClick={() => document.getElementById('site-intent')?.scrollIntoView({ behavior: 'smooth' })}>探索六大技术主题 <Icon name="arrow" size={17} /></button>
              <button className="site-secondary-action" onClick={() => document.getElementById('site-philosophy')?.scrollIntoView({ behavior: 'smooth' })}>了解学习方法 <Icon name="play" size={14} /></button>
            </div>
            <div className="site-hero-note"><Icon name="spark" size={15} /><span>从零基础概念出发，最终回到可验证的真实系统。</span></div>
          </div>

          <div className="site-hero-visual" aria-hidden="true">
            <div className="site-orbit-stage">
              <div className="site-orbit-grid site-orbit-grid-a" />
              <div className="site-orbit-grid site-orbit-grid-b" />
              <div className="site-orbit-axis site-orbit-axis-a" />
              <div className="site-orbit-axis site-orbit-axis-b" />
              <div className="site-orbit-core">
                <span className="site-core-overline">MIND / LAB</span>
                <strong>理解</strong>
                <span className="site-core-rule" />
                <small>OBSERVE · TRACE · VERIFY</small>
              </div>
              <div className="site-orbit-node site-node-intent"><span>01</span><strong>意图</strong><small>WHY</small></div>
              <div className="site-orbit-node site-node-mechanism"><span>02</span><strong>机制</strong><small>HOW</small></div>
              <div className="site-orbit-node site-node-evidence"><span>03</span><strong>证据</strong><small>PROOF</small></div>
              <div className="site-orbit-satellite site-satellite-a" />
              <div className="site-orbit-satellite site-satellite-b" />
              <div className="site-orbit-caption"><span /> LIVE KNOWLEDGE MODEL <b>01—03</b></div>
            </div>
          </div>
        </div>

        <div className="site-hero-bottom">
          <span>LEARN THE SYSTEM, NOT JUST THE SYNTAX</span>
          <span>SCROLL TO EXPLORE <i>↓</i></span>
        </div>
      </section>

      <div className="site-home-metrics" aria-label="学习内容概览">
        <div><strong>06</strong><span>独立技术主题</span><small>从容器到网络协议</small></div>
        <div><strong>{String(modules.length).padStart(2, '0')}</strong><span>深潜学习模块</span><small>每个模块完整展开核心机制</small></div>
        <div><strong>07</strong><span>统一学习章节</span><small>从理念、状态到设计边界</small></div>
      </div>

      <section id="site-philosophy" data-section="1" className="learning-section site-section site-philosophy-section">
        <SectionHeading number={1} title="为什么这样学习" lead="知识不是被记住的名词，而是能够解释、推演和验证的系统模型。" />
        <div className="site-principle-layout">
          <div className="site-principle-intro">
            <span className="site-section-eyebrow">THE LEARNING PRINCIPLE</span>
            <h3>从“知道是什么”，<br /><em>走到“知道为什么”。</em></h3>
            <p>心智实验室把 Docker、Kubernetes、Agent、RAG、Linux 与计算机网络拆成可观察的机制、完整的状态变化和可复现的证据。目标不是让你记住更多，而是让你能够独立判断系统正在发生什么。</p>
            <div className="site-principle-flow"><span>概念</span><i /><span>机制</span><i /><span>证据</span><i /><strong>理解</strong></div>
          </div>
          <div className="site-principle-cards">
            <article className="site-principle-card">
              <span className="site-card-symbol"><Icon name="check" size={17} /></span>
              <div><small>WE BUILD</small><h4>把复杂机制拆到可以推演</h4><p>沿着真实执行路径，观察组件边界、状态变化、命令输出与验证证据。每一步都能回答“为什么”。</p></div>
            </article>
            <article className="site-principle-card">
              <span className="site-card-symbol site-card-symbol-muted"><Icon name="close" size={17} /></span>
              <div><small>WE AVOID</small><h4>不制造“听过就算懂了”的错觉</h4><p>术语堆砌、命令清单和单一成功案例不能替代机制。课程会明确失败分支、代价和设计边界。</p></div>
            </article>
          </div>
        </div>
      </section>

      <section id="site-design" data-section="2" className="learning-section site-section site-design-section">
        <SectionHeading number={2} title="一套统一的理解框架" lead="不同技术有不同的核心抽象，但理解它们都需要沿着同一条证据链往下走。" />
        <MechanismDiagram diagram={{ kind: 'flow', title: '从问题到独立实操的五段闭环', caption: '每一段都必须有可观察的产物，避免学习停在“听起来懂了”。', items: [
          { title: '意图', detail: '先说明这项技术要解决什么、明确拒绝什么，建立学习理由。', tag: 'WHY', tone: 'blue' },
          { title: '机制', detail: '拆开核心抽象、职责边界、历史动机与设计不变量。', tag: 'HOW', tone: 'orange' },
          { title: '状态', detail: '沿一条代表路径播放内部变化，并用状态表对照每个分支。', tag: 'STATE', tone: 'muted' },
          { title: '证据', detail: '把命令、预期输出、机制图和验收点放在一起，训练独立验证。', tag: 'PROOF', tone: 'green' },
          { title: '权衡', detail: '讲清代价、常见看错和设计边界，知道什么时候该换另一层方案。', tag: 'TRADE-OFF', tone: 'blue' },
        ], footnote: '依赖不是术语表：需要单独理解的知识会成为模块，并通过目录与知识地图继续深入。' }} />
        <div className="site-chapter-heading"><div><span className="site-section-eyebrow">A CONSISTENT STRUCTURE</span><h3>每个主题，都沿着七个章节展开。</h3></div><p>形成稳定的阅读预期，把注意力留给真正不同的技术机制。</p></div>
        <div className="site-section-grid site-section-grid--refresh">{[
          ['01', '理念', '问题与拒绝'], ['02', '设计', '抽象与不变量'], ['03', '能力地图', '系统能做什么'], ['04', '代表路径', '状态怎样变化'], ['05', '代价', '为什么这样取舍'], ['06', '示例', '如何复现与验收'], ['07', '边界', '设计挡住了什么'],
        ].map(([number, title, detail]) => <article key={number}><span>{number}</span><strong>{title}</strong><small>{detail}</small></article>)}</div>
      </section>

      <section id="site-intent" data-section="3" className="learning-section site-section site-intent-section">
        <div className="site-topic-heading">
          <SectionHeading number={3} title="选择你想理解的系统" lead="六个独立主题，没有固定先后顺序。带着一个真实问题开始，就能找到对应的学习入口。" />
          <span className="site-topic-count">06 <small>LEARNING TRACKS</small></span>
        </div>
        <div className="site-track-grid site-track-grid--refresh">
          {trackCards.map((track, index) => (
            <article className="site-track-card site-track-card--refresh" key={track.id}>
              <div className="site-track-top"><span className="capability-icon"><Icon name={track.icon} size={21} /></span><span className="site-track-index">0{index + 1} / TRACK</span></div>
              <h3>{track.title}</h3>
              <span className="site-track-english">{track.english}</span>
              <p>{track.summary}</p>
              <div className="site-track-meta"><span>{modulesByTrack[track.id].length} 个深潜模块</span><span>{groupsByTrack[track.id].length} 个知识组</span></div>
              <div className="site-track-actions"><button onClick={() => onOpenTrack(track.id)}>进入主题 <Icon name="arrow" size={14} /></button><button onClick={() => onOpenModule(track.firstModule)}>从第一站开始 <Icon name="play" size={12} /></button></div>
            </article>
          ))}
        </div>
        <div className="site-route-note"><Icon name="target" size={17} /><p><strong>按问题选择，而不是按固定顺序：</strong>想理解容器运行时，从 Docker 开始；想理解声明、调度与持续纠偏，从 Kubernetes 开始；想理解模型如何调用工具并完成任务，从 Agent 开始；想理解资料怎样变成有依据的答案，从 RAG 开始；想理解操作系统怎样运行程序和管理资源，从 Linux 开始；想理解数据怎样跨网络寻址、传输和到达应用，从计算机网络开始。</p></div>
      </section>

      <footer className="page-footer site-home-footer"><div><Icon name="layers" size={21} /><span>心智实验室</span></div><p>理解机制，才能真正掌控系统。</p><span>MIND LAB / MECHANISM ATLAS</span></footer>
    </div>
  )
}
