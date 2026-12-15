/**
 * Agent 学习闭环的辅助展示组件：
 * 证据等级徽标、沙盘→真实对照卡、跨轨道深潜桥、最小知识补丁卡，以及 Agent 掌握进度面板。
 */
import type { DeepDiveBridge, EvidenceKind, PatchCard, RealityGap } from './masteryTypes'
import type { ModuleId } from './knowledgeTypes'
import { agentMasteryBanks } from './knowledgeAgentMastery'
import { moduleMap, moduleTrack, topicMap } from './knowledge'
import { getMasteryStatus, useMasteryStore } from './progressStore'
import { Icon } from './Icons'

const evidenceCopy: Record<EvidenceKind, { label: string; hint: string }> = {
  sandbox: { label: '教学沙盘 · 确定性', hint: '预置输入与内存工具，可重复核对，但不是真实模型/服务' },
  script: { label: '可复现脚本', hint: '本机离线脚本，有预期输出，可按验收点核对' },
  'real-lab': { label: '可选真实实验', hint: '学习者在本机真实环境执行；网站不运行、不收集、不计入自动通过' },
  'self-review': { label: '自评 · 非自动判定', hint: '量规自评用于反思，不计入掌握检查的通过状态' },
  'check-passed': { label: '检查通过', hint: '当前版本客观题与回炉规则满足；不代表全部掌握或生产熟练' },
}

export function EvidenceBadge({ kind }: { kind: EvidenceKind }) {
  const copy = evidenceCopy[kind]
  return <span className={`evidence-tag kind-${kind}`} title={copy.hint}>{copy.label}</span>
}

export function RealityGapCard({ gap }: { gap: RealityGap }) {
  return (
    <div className="reality-gap-card">
      <div className="reality-gap-head">
        <div>
          <span className="eyebrow">沙盘 → 真实</span>
          <h3>这个示例刻意简化了什么，真实世界又多了什么</h3>
        </div>
        <EvidenceBadge kind="sandbox" />
      </div>
      <div className="reality-gap-grid">
        <div className="reality-gap-col is-simplified">
          <span><Icon name="box" size={14} />沙盘里刻意简化</span>
          <ul>{gap.simplified.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
        <div className="reality-gap-col is-real">
          <span><Icon name="network" size={14} />真实系统多出了</span>
          <ul>{gap.realWorld.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
        <div className="reality-gap-col is-evidence">
          <span><Icon name="target" size={14} />实操时核对这些证据</span>
          <ul>{gap.evidence.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      </div>
      {gap.bridgeLab && (
        <div className="bridge-lab-card">
          <div className="bridge-lab-title"><EvidenceBadge kind="real-lab" /><strong>{gap.bridgeLab.title}</strong></div>
          <p>{gap.bridgeLab.detail}</p>
          {gap.bridgeLab.safety && <p className="bridge-lab-safety"><Icon name="shield" size={13} />{gap.bridgeLab.safety}</p>}
        </div>
      )}
    </div>
  )
}

export function DeepDiveBridges({ bridges, onOpenModule }: { bridges: DeepDiveBridge[]; onOpenModule: (id: ModuleId) => void }) {
  return (
    <aside className="deep-dive-bridges" aria-label="跨轨道深潜桥">
      <div className="deep-dive-head">
        <span className="eyebrow">想再深入这一步？· 可选深潜</span>
        <p>Agent 轨道只保留 Agent 机制主干；下面这些内容属于相关领域的专深部分，不学也不影响本模块主线。</p>
      </div>
      <div className="deep-dive-grid">
        {bridges.map((bridge) => {
          const target = moduleMap[bridge.target]
          if (!target) return null
          const track = moduleTrack(bridge.target)
          return (
            <button key={bridge.target} type="button" className="deep-dive-card" onClick={() => onOpenModule(bridge.target)}>
              <span className="deep-dive-track">{topicMap[track].title}</span>
              <strong>{bridge.label}</strong>
              <small>{bridge.why}</small>
              <span className="deep-dive-action">进入模块 <Icon name="arrow" size={13} /></span>
            </button>
          )
        })}
      </div>
    </aside>
  )
}

export function AgentPatches({ patches }: { patches: PatchCard[] }) {
  return (
    <div className="agent-patches">
      {patches.map((patch) => (
        <details key={patch.id} className="patch-card">
          <summary>
            <span><Icon name="spark" size={15} /><strong>{patch.title}</strong></span>
            <Icon name="chevron" size={14} />
          </summary>
          <div className="patch-body">
            <p className="patch-why">{patch.why}</p>
            <ul>{patch.points.map((point) => <li key={point}>{point}</li>)}</ul>
            {patch.example && <pre>{patch.example}</pre>}
          </div>
        </details>
      ))}
    </div>
  )
}

/** Agent 总览页的掌握进度面板：显示通过/待回炉统计，并给出下一步入口。 */
export function AgentMasteryProgress({ onOpenModule }: { onOpenModule: (id: ModuleId) => void }) {
  const store = useMasteryStore()
  const rows = agentMasteryBanks.map((bank) => ({ bank, status: getMasteryStatus(bank, store) }))
  const passedCount = rows.filter((row) => row.status.passed).length
  const pendingQuestions = rows.reduce((sum, row) => sum + row.status.pendingRecheck.length, 0)
  const staleCount = rows.filter((row) => row.status.state === 'stale').length
  const next = rows.find((row) => !row.status.passed) ?? rows[0]
  const percent = Math.round((passedCount / rows.length) * 100)
  const nextModule = moduleMap[next.bank.moduleId]

  return (
    <div className="agent-progress-panel">
      <div className="agent-progress-copy">
        <span className="eyebrow">学习闭环 · 掌握进度</span>
        <h3>{passedCount === rows.length ? '16 / 16 模块已通过掌握检查' : `已通过 ${passedCount} / ${rows.length} 个模块的掌握检查`}</h3>
        <p>进度只保存在这台设备的浏览器里。通过检查说明当前版本的客观题已通过；开放自评与实际排障能力仍要靠真实实操检验。</p>
        <div className="agent-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={passedCount} aria-label="Agent 掌握检查通过进度"><i style={{ width: `${percent}%` }} /></div>
        <div className="agent-progress-stats">
          <span><strong>{passedCount}</strong> 已通过</span>
          <span><strong>{pendingQuestions}</strong> 道错题待回炉</span>
          <span><strong>{staleCount}</strong> 个模块待复核</span>
        </div>
      </div>
      <div className="agent-progress-action">
        <span>{passedCount === rows.length ? '下一步：进入真实实操' : passedCount === 0 ? '建议从这里开始' : '继续下一个模块'}</span>
        <strong>{nextModule?.title}</strong>
        <button type="button" className="mastery-primary" onClick={() => onOpenModule(next.bank.moduleId)}>
          <Icon name="arrow" size={15} />{passedCount === rows.length ? '复习第一个模块' : passedCount === 0 ? '打开第一站' : '继续学习并检查'}
        </button>
      </div>
    </div>
  )
}
