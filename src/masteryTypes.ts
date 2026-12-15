/**
 * Agent 掌握检查、真实对照与跨轨道深潜的数据契约。
 * 这些结构独立于 KnowledgeModule 的七节正文，由独立注册表挂载，避免改动 142 个内容对象。
 */
import type { ModuleId } from './knowledgeTypes'

export type MasteryDimension = 'design' | 'state' | 'evidence'

export type MasterySection = 'philosophy' | 'design' | 'capabilities' | 'path' | 'costs' | 'example' | 'boundaries'

/** 单道客观题：answer 长度为 1 表示单选，大于 1 表示多选。 */
export type MasteryQuestion = {
  id: string
  dimension: MasteryDimension
  prompt: string
  context?: string
  choices: { id: string; text: string }[]
  answer: string[]
  explanation: string
  evidence: {
    section: MasterySection
    step?: number
    label: string
  }
}

export type MasteryOpenTask = {
  prompt: string
  rubric: string[]
  reference: string
}

export type PracticeTask = {
  task: string
  evidence: string[]
  safety?: string
}

export type MasteryBank = {
  moduleId: ModuleId
  version: number
  minutes: number
  questions: MasteryQuestion[]
  openTask: MasteryOpenTask
  practice: PracticeTask[]
}

export type EvidenceKind = 'sandbox' | 'script' | 'real-lab' | 'self-review' | 'check-passed'

export type RealityGap = {
  moduleId: ModuleId
  simplified: string[]
  realWorld: string[]
  evidence: string[]
  bridgeLab?: {
    title: string
    detail: string
    safety?: string
  }
}

export type DeepDiveBridge = {
  label: string
  target: ModuleId
  why: string
}

export type PatchCard = {
  id: string
  title: string
  why: string
  points: string[]
  example?: string
}
