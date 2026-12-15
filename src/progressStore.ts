/**
 * Agent 掌握检查的本地进度存储。
 * 纯前端 localStorage，不上传、不需要账号；内容或题目版本变化时旧结果自动失效并要求复核。
 */
import { useEffect, useState } from 'react'
import type { MasteryBank, MasteryQuestion } from './masteryTypes'

const STORAGE_KEY = 'mindlab.learner.v1'
const CHANGE_EVENT = 'mindlab-progress-change'
export const AGENT_MASTERY_CONTENT_VERSION = 'agent-2.0.1'
const RECHECK_DELAY_MS = 24 * 60 * 60 * 1000

export type WrongRecord = {
  wrongCount: number
  resolved: boolean
  lastWrongAt: number
  recheckDueAt: number
}

export type ModuleProgress = {
  versionKey?: string
  firstAttemptAt?: number
  lastAttemptAt?: number
  passedAt?: number
  consolidatedAt?: number
  lastFirstTryCorrect?: number
  lastTotal?: number
  wrongQueue: Record<string, WrongRecord>
}

export type LearnerStore = {
  schemaVersion: 1
  modules: Record<string, ModuleProgress>
}

export type MasteryRunResult = {
  id: string
  firstTryCorrect: boolean
}

export type MasteryStatus = {
  state: 'not_started' | 'stale' | 'passed' | 'needs_recheck'
  passed: boolean
  consolidated: boolean
  hadWrong: boolean
  pendingRecheck: MasteryQuestion[]
  progress?: ModuleProgress
}

const emptyStore = (): LearnerStore => ({ schemaVersion: 1, modules: {} })

/** 内容版本 + 题目包版本共同构成失效键；任一变化都需要重新检查。 */
export function versionKeyFor(bank: MasteryBank): string {
  return `${AGENT_MASTERY_CONTENT_VERSION}:${bank.moduleId}:v${bank.version}`
}

function sanitizeStore(raw: unknown): LearnerStore {
  if (!raw || typeof raw !== 'object') return emptyStore()
  const candidate = raw as Partial<LearnerStore>
  if (candidate.schemaVersion !== 1 || !candidate.modules || typeof candidate.modules !== 'object') return emptyStore()
  const modules: Record<string, ModuleProgress> = {}
  for (const [moduleId, value] of Object.entries(candidate.modules)) {
    if (!value || typeof value !== 'object') continue
    const item = value as Partial<ModuleProgress>
    const wrongQueue: Record<string, WrongRecord> = {}
    if (item.wrongQueue && typeof item.wrongQueue === 'object') {
      for (const [questionId, record] of Object.entries(item.wrongQueue)) {
        if (!record || typeof record !== 'object') continue
        const r = record as Partial<WrongRecord>
        wrongQueue[questionId] = {
          wrongCount: typeof r.wrongCount === 'number' ? r.wrongCount : 1,
          resolved: Boolean(r.resolved),
          lastWrongAt: typeof r.lastWrongAt === 'number' ? r.lastWrongAt : 0,
          recheckDueAt: typeof r.recheckDueAt === 'number' ? r.recheckDueAt : 0,
        }
      }
    }
    modules[moduleId] = {
      versionKey: typeof item.versionKey === 'string' ? item.versionKey : undefined,
      firstAttemptAt: typeof item.firstAttemptAt === 'number' ? item.firstAttemptAt : undefined,
      lastAttemptAt: typeof item.lastAttemptAt === 'number' ? item.lastAttemptAt : undefined,
      passedAt: typeof item.passedAt === 'number' ? item.passedAt : undefined,
      consolidatedAt: typeof item.consolidatedAt === 'number' ? item.consolidatedAt : undefined,
      lastFirstTryCorrect: typeof item.lastFirstTryCorrect === 'number' ? item.lastFirstTryCorrect : undefined,
      lastTotal: typeof item.lastTotal === 'number' ? item.lastTotal : undefined,
      wrongQueue,
    }
  }
  return { schemaVersion: 1, modules }
}

export function loadStore(): LearnerStore {
  if (typeof window === 'undefined') return emptyStore()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? sanitizeStore(JSON.parse(raw)) : emptyStore()
  } catch {
    return emptyStore()
  }
}

export function saveStore(store: LearnerStore): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    // 隐私模式或存储已满时只保留本次会话状态，不阻塞学习。
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
}

/**
 * 记录一次掌握检查或回炉重测。
 * 初次检查：所有题目都会计入；首答错误的题进入待回炉队列。
 * 回炉重测：只重测待回炉题；只有首答正确的题才标记为已解决，首答错误则重新排队。
 */
export function recordMasteryRun(
  bank: MasteryBank,
  results: MasteryRunResult[],
  mode: 'initial' | 'recheck' = 'initial',
): LearnerStore {
  const now = Date.now()
  const store = loadStore()
  const versionKey = versionKeyFor(bank)
  const previous = store.modules[bank.moduleId]
  const sameVersion = previous?.versionKey === versionKey
  const base: ModuleProgress = sameVersion && previous
    ? { ...previous, wrongQueue: { ...previous.wrongQueue } }
    : { versionKey, wrongQueue: {} }

  if (mode === 'initial') {
    const validIds = new Set(bank.questions.map((question) => question.id))
    // 新版本或新一次完整检查：清理已经不存在的题目记录，保留同版本历史错题。
    for (const questionId of Object.keys(base.wrongQueue)) {
      if (!validIds.has(questionId)) delete base.wrongQueue[questionId]
    }
    for (const result of results) {
      if (!validIds.has(result.id)) continue
      const existing = base.wrongQueue[result.id]
      if (!result.firstTryCorrect) {
        base.wrongQueue[result.id] = {
          wrongCount: (existing?.wrongCount ?? 0) + 1,
          resolved: false,
          lastWrongAt: now,
          recheckDueAt: now + RECHECK_DELAY_MS,
        }
      } else if (existing && !existing.resolved) {
        base.wrongQueue[result.id] = { ...existing, resolved: true }
      }
    }
    base.firstAttemptAt = base.firstAttemptAt ?? now
    base.lastAttemptAt = now
    base.passedAt = now
    base.lastFirstTryCorrect = results.filter((result) => result.firstTryCorrect).length
    base.lastTotal = bank.questions.length
  } else {
    for (const result of results) {
      const existing = base.wrongQueue[result.id]
      if (!existing) continue
      if (result.firstTryCorrect) {
        base.wrongQueue[result.id] = { ...existing, resolved: true }
      } else {
        base.wrongQueue[result.id] = {
          ...existing,
          wrongCount: existing.wrongCount + 1,
          resolved: false,
          lastWrongAt: now,
          recheckDueAt: now + RECHECK_DELAY_MS,
        }
      }
    }
    base.lastAttemptAt = now
  }

  const hasUnresolved = Object.entries(base.wrongQueue).some(([questionId, record]) => !record.resolved && bank.questions.some((question) => question.id === questionId))
  base.consolidatedAt = hasUnresolved ? undefined : now
  base.versionKey = versionKey
  store.modules[bank.moduleId] = base
  saveStore(store)
  return store
}

export function getMasteryStatus(bank: MasteryBank, store: LearnerStore): MasteryStatus {
  const progress = store.modules[bank.moduleId]
  if (!progress || !progress.passedAt) {
    return { state: 'not_started', passed: false, consolidated: false, hadWrong: false, pendingRecheck: [] }
  }
  if (progress.versionKey !== versionKeyFor(bank)) {
    return { state: 'stale', passed: false, consolidated: false, hadWrong: false, pendingRecheck: [], progress }
  }
  const pendingIds = new Set(
    Object.entries(progress.wrongQueue)
      .filter(([questionId, record]) => !record.resolved && bank.questions.some((question) => question.id === questionId))
      .map(([questionId]) => questionId),
  )
  const pendingRecheck = bank.questions.filter((question) => pendingIds.has(question.id))
  const hadWrong = Object.keys(progress.wrongQueue).length > 0
  return {
    state: pendingRecheck.length ? 'needs_recheck' : 'passed',
    passed: true,
    consolidated: pendingRecheck.length === 0,
    hadWrong,
    pendingRecheck,
    progress,
  }
}

export function masteryStatusLabel(status: MasteryStatus): string {
  if (status.state === 'stale') return '题目已更新 · 需复核'
  if (status.state === 'not_started') return '尚未检查'
  if (status.state === 'needs_recheck') return `已通过 · 待回炉 ${status.pendingRecheck.length} 题`
  return status.hadWrong ? '已巩固' : '已通过'
}

/** 订阅本地进度变化，供模块页与 Agent 总览共享同一份状态。 */
export function useMasteryStore(): LearnerStore {
  const [store, setStore] = useState<LearnerStore>(() => loadStore())
  useEffect(() => {
    const refresh = () => setStore(loadStore())
    window.addEventListener(CHANGE_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])
  return store
}
