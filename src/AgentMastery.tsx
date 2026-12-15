/**
 * Agent 掌握检查 UI：模块页的状态入口与完整检查面板。
 * 独立于七节正文；客观题自动判分并记录本地进度，开放题仅作量规自评，不计入通过状态。
 */
import { useMemo, useState } from 'react'
import type { MasteryBank, MasteryDimension, MasteryQuestion, MasterySection } from './masteryTypes'
import { getMasteryStatus, masteryStatusLabel, recordMasteryRun, useMasteryStore, type MasteryRunResult } from './progressStore'
import { Icon } from './Icons'

const dimensionLabels: Record<MasteryDimension, string> = {
  design: '解释设计',
  state: '看懂状态',
  evidence: '预判证据',
}

const dimensionDetails: Record<MasteryDimension, string> = {
  design: '它为什么这样设计，边界在哪里',
  state: '给定状态与观察，下一步会发生什么',
  evidence: '看到 trace / 日志 / 输出，能判断证据说明什么',
}

const sectionDomId: Record<MasterySection, string> = {
  philosophy: 'philosophy',
  design: 'design',
  capabilities: 'capabilities',
  path: 'path',
  costs: 'cost',
  example: 'example',
  boundaries: 'boundary',
}

function scrollToEvidence(moduleId: string, section: MasterySection) {
  document.getElementById(`module-${moduleId}-${sectionDomId[section]}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function sameSet(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false
  const set = new Set(right)
  return left.every((item) => set.has(item))
}

/** 模块页顶部的掌握状态入口，点击滚动到该模块的掌握检查区。 */
export function AgentMasteryChip({ bank }: { bank: MasteryBank }) {
  const store = useMasteryStore()
  const status = getMasteryStatus(bank, store)
  return (
    <button
      type="button"
      className={`mastery-chip state-${status.state} ${status.passed && status.pendingRecheck.length === 0 ? 'is-consolidated' : ''}`}
      onClick={() => document.getElementById(`module-${bank.moduleId}-mastery`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
    >
      <span className="mastery-chip-icon"><Icon name={status.passed ? 'check' : 'target'} size={15} /></span>
      <span>
        <strong>掌握检查</strong>
        <small>{status.state === 'not_started' ? `尚未检查 · 约 ${bank.minutes} 分钟` : masteryStatusLabel(status)}</small>
      </span>
      <Icon name="arrow" size={14} />
    </button>
  )
}

type Mode = 'idle' | 'initial' | 'recheck' | 'summary'

/**
 * 模块页末尾的掌握检查区。
 * 初始检查覆盖全部客观题；回炉模式只重测待回炉错题；两种模式都要求答对当前题才能进入下一题。
 */
export function AgentMasterySection({ bank }: { bank: MasteryBank }) {
  const store = useMasteryStore()
  const status = getMasteryStatus(bank, store)
  const [mode, setMode] = useState<Mode>('idle')
  const [sessionQuestions, setSessionQuestions] = useState<MasteryQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [feedback, setFeedback] = useState<{ correct: boolean } | null>(null)
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({})
  const [openRubricChecked, setOpenRubricChecked] = useState<Record<number, boolean>>({})
  const [lastRunMode, setLastRunMode] = useState<'initial' | 'recheck'>('initial')

  const counts = useMemo(() => {
    const result: Record<MasteryDimension, number> = { design: 0, state: 0, evidence: 0 }
    for (const question of bank.questions) result[question.dimension] += 1
    return result
  }, [bank.questions])

  const progress = status.progress
  const pendingCount = status.pendingRecheck.length
  const showExtras = mode === 'summary' || (mode === 'idle' && status.passed)
  const totalQuestions = sessionQuestions.length
  const question = sessionQuestions[index]
  const isLastQuestion = index >= totalQuestions - 1
  const isMulti = Boolean(question && question.answer.length > 1)

  const startInitial = () => {
    setLastRunMode('initial')
    setSessionQuestions(bank.questions)
    setIndex(0)
    setSelected([])
    setFeedback(null)
    setFirstTry({})
    setMode('initial')
  }

  const startRecheck = () => {
    if (!status.pendingRecheck.length) return
    setLastRunMode('recheck')
    setSessionQuestions(status.pendingRecheck)
    setIndex(0)
    setSelected([])
    setFeedback(null)
    setFirstTry({})
    setMode('recheck')
  }

  const toggleChoice = (choiceId: string) => {
    if (feedback) return
    if (isMulti) {
      setSelected((current) => current.includes(choiceId) ? current.filter((item) => item !== choiceId) : [...current, choiceId])
    } else {
      setSelected([choiceId])
    }
  }

  const submitAnswer = () => {
    if (!question || feedback || selected.length === 0) return
    const correct = sameSet(selected, question.answer)
    setFirstTry((current) => (question.id in current ? current : { ...current, [question.id]: correct }))
    setFeedback({ correct })
  }

  const retryQuestion = () => {
    setSelected([])
    setFeedback(null)
  }

  const finishRun = () => {
    const results: MasteryRunResult[] = sessionQuestions.map((item) => ({
      id: item.id,
      firstTryCorrect: firstTry[item.id] ?? true,
    }))
    recordMasteryRun(bank, results, lastRunMode)
    setMode('summary')
  }

  const goNext = () => {
    if (isLastQuestion) {
      finishRun()
      return
    }
    setIndex((value) => value + 1)
    setSelected([])
    setFeedback(null)
  }

  return (
    <div className="agent-mastery">
      <div className="agent-mastery-head">
        <div>
          <span className="eyebrow">学习闭环 · 掌握检查</span>
          <h2>用 {bank.minutes} 分钟验证：你是真看懂，还是只是读顺了？</h2>
          <p>检查独立于七节正文：先合上页面用自己的话判断，再看解析与出处。通过只代表当前版本的客观题已作答正确，不等于“全部掌握”，也不替代真实实操。</p>
        </div>
        <div className={`mastery-status-card state-${status.state}`}>
          <span>当前状态</span>
          <strong>{status.state === 'not_started' ? '尚未检查' : masteryStatusLabel(status)}</strong>
          {status.state === 'stale' && <small>题目或内容已更新，旧结果需要重新检查</small>}
          {status.state === 'needs_recheck' && <small>{pendingCount} 道首答错题已进入回炉队列</small>}
          {status.state === 'passed' && <small>{status.hadWrong ? '错题已完成重测' : '客观题全部首答/重答正确'}</small>}
        </div>
      </div>

      {mode === 'idle' && (
        <div className="mastery-idle">
          <div className="mastery-dimension-grid">
            {(Object.keys(dimensionLabels) as MasteryDimension[]).map((dimension) => (
              <div key={dimension} className="mastery-dimension">
                <span>{dimensionLabels[dimension]}</span>
                <strong>{counts[dimension]} 题</strong>
                <small>{dimensionDetails[dimension]}</small>
              </div>
            ))}
            <div className="mastery-dimension is-open">
              <span>迁移自评</span>
              <strong>1 题</strong>
              <small>开放场景 + 量规对照，仅作自评，不计入通过状态</small>
            </div>
          </div>
          <div className="mastery-idle-actions">
            {status.passed && pendingCount > 0 && (
              <button type="button" className="mastery-primary" onClick={startRecheck}><Icon name="reset" size={15} />回炉重测错题（{pendingCount}）</button>
            )}
            <button type="button" className={status.passed && pendingCount > 0 ? 'mastery-secondary' : 'mastery-primary'} onClick={startInitial}>
              <Icon name="play" size={15} />{status.passed ? '重新做完整检查' : '开始掌握检查'}
            </button>
            <span className="mastery-idle-hint">
              {status.state === 'stale'
                ? '内容或题目已更新：重新检查后才会更新状态。'
                : status.passed && pendingCount > 0
                  ? '回炉只重测曾经首答错误的题；首答正确才算解决。'
                  : `约 ${bank.minutes} 分钟 · ${bank.questions.length} 道客观题 + 1 道自评开放题`}
            </span>
          </div>
        </div>
      )}

      {(mode === 'initial' || mode === 'recheck') && question && (
        <div className="mastery-quiz" aria-live="polite">
          <div className="mastery-quiz-head">
            <div className="mastery-quiz-progress">
              <span>{mode === 'recheck' ? '回炉重测' : '掌握检查'}</span>
              <strong>第 {index + 1} / {totalQuestions} 题</strong>
            </div>
            <div className="mastery-quiz-dots" aria-hidden="true">
              {sessionQuestions.map((item, itemIndex) => (
                <i key={item.id} className={itemIndex === index ? 'is-current' : itemIndex < index ? 'is-past' : ''} />
              ))}
            </div>
            <button type="button" className="mastery-quit" onClick={() => { setMode('idle'); setSessionQuestions([]); setFeedback(null) }}>退出本次检查</button>
          </div>
          <div className="mastery-question">
            <div className="mastery-question-meta">
              <span className={`mastery-dim-tag dim-${question.dimension}`}>{dimensionLabels[question.dimension]}</span>
              {isMulti && <span className="mastery-multi-tag">多选题</span>}
              <span className="mastery-question-id">{question.id}</span>
            </div>
            <h3>{question.prompt}</h3>
            {question.context && <pre className="mastery-context">{question.context}</pre>}
            <div className={`mastery-choices ${isMulti ? 'is-multi' : ''}`}>
              {question.choices.map((choice) => {
                const isSelected = selected.includes(choice.id)
                const isCorrectChoice = feedback && question.answer.includes(choice.id)
                const isWrongSelected = feedback && isSelected && !isCorrectChoice
                const choiceClass = [
                  'mastery-choice',
                  isSelected ? 'is-selected' : '',
                  isCorrectChoice ? 'is-correct' : '',
                  isWrongSelected ? 'is-wrong' : '',
                ].filter(Boolean).join(' ')
                return (
                  <button
                    key={choice.id}
                    type="button"
                    className={choiceClass}
                    onClick={() => toggleChoice(choice.id)}
                    disabled={Boolean(feedback)}
                    aria-pressed={isSelected}
                  >
                    <span className="mastery-choice-mark">{isSelected ? <Icon name="check" size={12} /> : choice.id.toUpperCase()}</span>
                    <span>{choice.text}</span>
                  </button>
                )
              })}
            </div>
            {!feedback && (
              <div className="mastery-quiz-actions">
                <button type="button" className="mastery-primary" onClick={submitAnswer} disabled={selected.length === 0}>
                  <Icon name="check" size={15} />提交答案
                </button>
                <span>{isMulti ? '选出所有正确项后提交' : '先自己判断，再看解析；首答会决定是否进入回炉队列'}</span>
              </div>
            )}
            {feedback && (
              <div className={`mastery-feedback ${feedback.correct ? 'is-correct' : 'is-wrong'}`}>
                <div className="mastery-feedback-title">
                  <Icon name={feedback.correct ? 'check' : 'close'} size={17} />
                  <strong>{feedback.correct ? (firstTry[question.id] === false ? (mode === 'recheck' ? '这次答对了，但回炉首答仍错误，已重新排队' : '这次答对了，但首答错误已记入回炉队列') : '答对了') : '这次没有答对'}</strong>
                </div>
                <p>{question.explanation}</p>
                <div className="mastery-feedback-actions">
                  <button type="button" className="mastery-evidence-link" onClick={() => scrollToEvidence(bank.moduleId, question.evidence.section)}>
                    <Icon name="arrow" size={13} />回看出处：{question.evidence.label}
                  </button>
                  {feedback.correct ? (
                    <button type="button" className="mastery-primary" onClick={goNext}>
                      {isLastQuestion ? '查看检查结果' : '下一题'}<Icon name="arrow" size={14} />
                    </button>
                  ) : (
                    <button type="button" className="mastery-primary" onClick={retryQuestion}>
                      <Icon name="reset" size={14} />回看解析后再答一次
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'summary' && (
        <div className={`mastery-summary ${status.passed && pendingCount === 0 ? 'is-passed' : 'is-pending'}`}>
          <div className="mastery-summary-icon"><Icon name={status.passed ? 'check' : 'target'} size={26} /></div>
          <div>
            <span className="eyebrow">{lastRunMode === 'recheck' ? '回炉重测完成' : '本次检查完成'}</span>
            <h3>
              {status.passed
                ? pendingCount > 0
                  ? `已通过本次检查，还有 ${pendingCount} 道错题待回炉`
                  : status.hadWrong
                    ? '已巩固：错题已通过回炉验证'
                    : '已通过掌握检查'
                : '检查结果已保存，请继续回炉'}
            </h3>
            <p>
              {lastRunMode === 'recheck'
                ? pendingCount > 0
                  ? `回炉中首答仍错误的题已重新排队；当前还有 ${pendingCount} 道待回炉。`
                  : '所有回炉题都已首答正确，状态更新为已巩固；这不等于生产熟练，下一步仍是真实实操。'
                : `首次作答正确 ${progress?.lastFirstTryCorrect ?? '—'} / ${progress?.lastTotal ?? totalQuestions} 题。${pendingCount > 0 ? '首答错误的题已进入 24 小时后优先重测的回炉队列，可随时提前回炉。' : '所有客观题首答正确。'}`}
            </p>
            <div className="mastery-summary-actions">
              {pendingCount > 0 && <button type="button" className="mastery-primary" onClick={startRecheck}><Icon name="reset" size={15} />回炉重测错题（{pendingCount}）</button>}
              <button type="button" className="mastery-secondary" onClick={startInitial}><Icon name="reset" size={15} />重新做完整检查</button>
              <button type="button" className="mastery-secondary" onClick={() => setMode('idle')}>返回检查说明</button>
            </div>
          </div>
        </div>
      )}

      {showExtras && (
        <div className="mastery-extras">
          <div className="mastery-open-task">
            <div className="mastery-extra-head">
              <div>
                <span className="eyebrow">开放题 · 自评</span>
                <h3>把理解讲出来：迁移自评不计入通过状态</h3>
              </div>
              <span className="evidence-tag kind-self-review">自评 · 非自动判定</span>
            </div>
            <p>{bank.openTask.prompt}</p>
            <details className="mastery-reference">
              <summary><Icon name="spark" size={14} />对照参考思路与自评量规 <small>先自己回答，再展开</small></summary>
              <div className="mastery-reference-body">
                <ul className="mastery-rubric">
                  {bank.openTask.rubric.map((item, rubricIndex) => (
                    <li key={item}>
                      <label>
                        <input type="checkbox" checked={Boolean(openRubricChecked[rubricIndex])} onChange={(event) => setOpenRubricChecked((current) => ({ ...current, [rubricIndex]: event.target.checked }))} />
                        <span>{item}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="mastery-reference-text"><strong>参考思路（不是唯一答案）</strong><p>{bank.openTask.reference}</p></div>
              </div>
            </details>
          </div>
          <div className="mastery-practice">
            <div className="mastery-extra-head">
              <div>
                <span className="eyebrow">下一步 · 进入实操</span>
                <h3>带着证据去真实环境做一次，而不是停留在页面上</h3>
              </div>
              <span className="evidence-tag kind-real-lab">实操任务 · 不计入自动通过</span>
            </div>
            {bank.practice.map((practice) => (
              <div key={practice.task} className="mastery-practice-item">
                <p><strong>任务</strong>{practice.task}</p>
                <div className="mastery-practice-evidence">
                  <span>要核对的证据</span>
                  <ul>{practice.evidence.map((item) => <li key={item}>{item}</li>)}</ul>
                </div>
                {practice.safety && <p className="mastery-practice-safety"><Icon name="shield" size={13} />{practice.safety}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
