/**
 * 通用 Agent 机制实验渲染器。
 * flow 展示参与者与校验/指标，state 展示状态迁移，sequence 展示多角色消息时序。
 * 所有内容来自 agentLabSpecs 的预置教学数据，不执行真实工具或网络请求。
 */
import { useEffect, useState } from 'react'
import type { AgentLabSpec, LabBar, LabBranch, LabCheck, LabKind, LabStep } from './agentLabTypes'
import { Icon } from './Icons'

const kindLabel: Record<LabKind, string> = {
  flow: '校验与分发',
  state: '状态迁移',
  sequence: '消息时序',
}

function CheckList({ checks }: { checks: LabCheck[] }) {
  return (
    <ul className="mlab-checks">
      {checks.map((check) => (
        <li key={check.label} className={`mlab-check is-${check.status}`}>
          <span className="mlab-check-icon" aria-hidden="true">
            {check.status === 'pass' ? <Icon name="check" size={12} /> : check.status === 'fail' ? <Icon name="close" size={12} /> : check.status === 'skip' ? <Icon name="skip" size={12} /> : <i />}
          </span>
          <span><strong>{check.label}</strong>{check.detail && <small>{check.detail}</small>}</span>
        </li>
      ))}
    </ul>
  )
}

function BarList({ bars }: { bars: LabBar[] }) {
  return (
    <div className="mlab-bars">
      {bars.map((bar) => {
        const max = bar.max ?? 1
        const width = Math.max(0, Math.min(100, (bar.value / max) * 100))
        return (
          <div key={bar.label} className={`mlab-bar tone-${bar.tone ?? 'blue'} ${bar.active ? 'is-active' : ''}`}>
            <div><span>{bar.label}</span><code>{bar.display ?? bar.value}</code></div>
            <div className="mlab-bar-track"><i style={{ width: `${width}%` }} /></div>
          </div>
        )
      })}
    </div>
  )
}

function Artifact({ artifact }: { artifact: LabStep['artifact'] }) {
  if (!artifact) return null
  return (
    <div className={`mlab-artifact tone-${artifact.tone ?? 'blue'}`}>
      <span className="mlab-artifact-label">{artifact.label}</span>
      {artifact.detail && <code>{artifact.detail}</code>}
    </div>
  )
}

function StepInspection({ step }: { step: LabStep }) {
  if (!step.artifact && !step.checks?.length && !step.bars?.length) return null
  return (
    <div className="mlab-inspection">
      <Artifact artifact={step.artifact} />
      <div className={`mlab-inspect-grid ${step.checks?.length && step.bars?.length ? 'has-both' : ''}`}>
        {step.checks?.length ? <CheckList checks={step.checks} /> : null}
        {step.bars?.length ? <BarList bars={step.bars} /> : null}
      </div>
    </div>
  )
}

function FlowStage({ spec, step }: { spec: AgentLabSpec; step: LabStep }) {
  return (
    <div className="mlab-flow">
      <div className="mlab-actors">
        {spec.actors.map((actor, index) => (
          <FragmentActor key={actor.id} actor={actor} active={Boolean(step.actors?.includes(actor.id))} showArrow={index > 0} />
        ))}
      </div>
      <StepInspection step={step} />
    </div>
  )
}

function FragmentActor({ actor, active, showArrow }: { actor: AgentLabSpec['actors'][number]; active: boolean; showArrow: boolean }) {
  return (
    <>
      {showArrow && <span className="mlab-actor-link" aria-hidden="true"><Icon name="arrow" size={15} /></span>}
      <div className={`mlab-actor ${active ? 'is-active' : ''}`}>
        <strong>{actor.label}</strong>
        {actor.sub && <small>{actor.sub}</small>}
      </div>
    </>
  )
}

function StateStage({ branch, step }: { branch: LabBranch; step: LabStep }) {
  const states = branch.states ?? []
  const currentIndex = step.stateIndex ?? 0
  return (
    <div className="mlab-state">
      <div className="mlab-state-path" aria-label="状态路径">
        {states.map((state, index) => (
          <div className="mlab-state-item" key={state}>
            {index > 0 && <span className={`mlab-state-link ${index <= currentIndex ? 'is-past' : ''}`} aria-hidden="true" />}
            <div className={`mlab-state-node ${index === currentIndex ? 'is-current' : index < currentIndex ? 'is-past' : ''}`}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <strong>{state}</strong>
            </div>
          </div>
        ))}
      </div>
      <StepInspection step={step} />
    </div>
  )
}

function SequenceStage({ spec, branch, stepIndex, step }: { spec: AgentLabSpec; branch: LabBranch; stepIndex: number; step: LabStep }) {
  const events = branch.steps.slice(0, stepIndex + 1).flatMap((item, currentStepIndex) =>
    (item.messages ?? []).map((message, messageIndex) => ({
      ...message,
      key: `${currentStepIndex}-${messageIndex}-${message.from}-${message.to ?? 'self'}`,
      isCurrent: currentStepIndex === stepIndex,
    })),
  )
  return (
    <div className="mlab-sequence">
      <div className="mlab-lanes">
        {spec.actors.map((actor) => (
          <div key={actor.id} className={`mlab-lane ${step.actors?.includes(actor.id) ? 'is-active' : ''}`}>
            <strong>{actor.label}</strong>
            {actor.sub && <small>{actor.sub}</small>}
          </div>
        ))}
      </div>
      <div className="mlab-message-log" aria-live="polite">
        {events.length === 0 ? <p className="mlab-empty">当前步骤没有新的消息。</p> : events.map((event) => (
          <div key={event.key} className={`mlab-message-row tone-${event.tone ?? 'blue'} ${event.isCurrent ? 'is-current' : ''}`}>
            <span className="mlab-msg-from">{event.from}</span>
            {event.to && event.to !== event.from && <><Icon name="arrow" size={12} /><span className="mlab-msg-to">{event.to}</span></>}
            <p>{event.label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * 播放一份 AgentLabSpec 的交互实验。
 * 切换分支回到首步并停播；自动播放只在用户点击后启用，不自动滚动页面。
 */
export function AgentMechanismLab({ spec }: { spec: AgentLabSpec }) {
  const [branchId, setBranchId] = useState(spec.branches[0].id)
  const [stepIndex, setStepIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const branch = spec.branches.find((item) => item.id === branchId) ?? spec.branches[0]
  const step = branch.steps[Math.min(stepIndex, branch.steps.length - 1)]
  const isLast = stepIndex >= branch.steps.length - 1

  useEffect(() => {
    setBranchId(spec.branches[0].id)
    setStepIndex(0)
    setPlaying(false)
  }, [spec.id, spec.branches])

  useEffect(() => {
    setStepIndex(0)
    setPlaying(false)
  }, [branchId])

  useEffect(() => {
    if (!playing) return
    if (stepIndex >= branch.steps.length - 1) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setStepIndex((value) => value + 1), 4200)
    return () => window.clearTimeout(timer)
  }, [playing, stepIndex, branch.steps.length])

  const jump = (next: number) => {
    setPlaying(false)
    setStepIndex(Math.max(0, Math.min(branch.steps.length - 1, next)))
  }

  return (
    <div className="mechanism-lab">
      <div className="agent-lab-head">
        <div><span className="eyebrow">{spec.eyebrow}</span><h3>{spec.title}</h3><p>{spec.description}</p></div>
        {spec.branches.length > 1 && (
          <div className="scenario-switch" role="tablist" aria-label="实验场景">
            {spec.branches.map((item) => (
              <button key={item.id} role="tab" aria-selected={branch.id === item.id} className={branch.id === item.id ? 'is-active' : ''} onClick={() => setBranchId(item.id)}>{item.label}</button>
            ))}
          </div>
        )}
      </div>
      <div className="mlab-scenario"><span><Icon name="target" size={16} /></span><p><strong>场景</strong>{branch.scenario}</p></div>
      <div className="agent-transport">
        <button className="icon-button" onClick={() => jump(0)} aria-label="重置机制实验"><Icon name="reset" size={16} /></button>
        <button className="icon-button" onClick={() => jump(stepIndex - 1)} disabled={stepIndex === 0} aria-label="上一步"><Icon name="arrow" size={16} className="rotate-180" /></button>
        <button className="play-button" onClick={() => { if (!playing && isLast) setStepIndex(0); setPlaying((value) => !value) }}><Icon name={playing ? 'pause' : 'play'} size={15} />{playing ? '暂停' : isLast ? '重新播放' : '自动播放'}</button>
        <button className="icon-button" onClick={() => jump(stepIndex + 1)} disabled={isLast} aria-label="下一步"><Icon name="arrow" size={16} /></button>
        <span>STEP {String(stepIndex + 1).padStart(2, '0')} / {String(branch.steps.length).padStart(2, '0')} · {kindLabel[spec.kind]}</span>
      </div>
      <div className="agent-step-tabs">{branch.steps.map((item, index) => <button key={item.title} className={index === stepIndex ? 'is-current' : index < stepIndex ? 'is-past' : ''} onClick={() => jump(index)}><span>{String(index + 1).padStart(2, '0')}</span><strong>{item.title}</strong></button>)}</div>
      <div className="mlab-stage-grid" key={`${branch.id}-${stepIndex}`}>
        <div className="mlab-stage">
          <div className="mlab-stage-head"><span>机制舞台</span><small>{kindLabel[spec.kind]} · 本步状态</small></div>
          {spec.kind === 'flow' && <FlowStage spec={spec} step={step} />}
          {spec.kind === 'state' && <StateStage branch={branch} step={step} />}
          {spec.kind === 'sequence' && <SequenceStage spec={spec} branch={branch} stepIndex={stepIndex} step={step} />}
        </div>
        <div className="mlab-copy">
          <span className="agent-state-pill"><strong>{step.stateLabel}</strong><small>{step.state}</small></span>
          <h4>{step.title}</h4>
          <p>{step.description}</p>
          {step.decision && <div className="agent-decision"><Icon name="target" size={16} /><span><strong>本轮决策</strong>{step.decision}</span></div>}
          {step.evidence && <details className="agent-evidence"><summary>查看系统记录 <small>字段名了解即可，先看中文发生了什么</small></summary><code>{step.evidence}</code></details>}
        </div>
      </div>
      {isLast && branch.conclusion && <div className="mlab-conclusion"><Icon name="check" size={17} /><p><strong>本场景结论</strong>{branch.conclusion}</p></div>}
      {spec.note && <div className="mlab-note"><Icon name="shield" size={14} /><span>{spec.note}</span></div>}
    </div>
  )
}
