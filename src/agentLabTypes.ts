/**
 * 通用机制实验的数据契约。
 * 同一套外壳与渲染器服务 Agent 轨道中 13 个原本只有分步文字播放器的模块。
 */
import type { ModuleId } from './knowledgeTypes'

export type LabKind = 'flow' | 'state' | 'sequence'
export type LabTone = 'green' | 'orange' | 'blue' | 'red' | 'muted'
export type LabCheckStatus = 'pass' | 'fail' | 'pending' | 'skip'

export type LabActor = {
  id: string
  label: string
  sub?: string
}

export type LabCheck = {
  label: string
  status: LabCheckStatus
  detail?: string
}

export type LabBar = {
  label: string
  value: number
  max?: number
  display?: string
  tone?: LabTone
  active?: boolean
}

export type LabMessage = {
  from: string
  to?: string
  label: string
  tone?: LabTone
}

export type LabStep = {
  title: string
  state: string
  stateLabel: string
  description: string
  decision?: string
  evidence?: string
  /** flow / sequence 中高亮的参与者 id。 */
  actors?: string[]
  /** state 类型中高亮的状态节点索引。 */
  stateIndex?: number
  artifact?: { label: string; detail?: string; tone?: LabTone }
  checks?: LabCheck[]
  bars?: LabBar[]
  messages?: LabMessage[]
}

export type LabBranch = {
  id: string
  label: string
  scenario: string
  /** state 类型分支自己的状态路径；其他类型可省略。 */
  states?: string[]
  steps: LabStep[]
  conclusion?: string
}

export type AgentLabSpec = {
  id: string
  kind: LabKind
  eyebrow: string
  title: string
  description: string
  actors: LabActor[]
  branches: LabBranch[]
  note?: string
}

export type AgentLabSpecMap = Partial<Record<ModuleId, AgentLabSpec>>
