/**
 * Agent 2.0 内容自检脚本（纯 Node，无额外依赖）。
 * 校验掌握包、沙盘→真实对照、深潜桥、13 个通用实验以及关键口径；在 CI 与本地构建前运行。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

const { agentMasteryBanks } = await import('../src/knowledgeAgentMastery.ts')
const { agentRealityGaps, agentBridges, agentPatches } = await import('../src/knowledgeAgentEnhancements.ts')
const { agentLabSpecs } = await import('../src/agentLabSpecs.ts')

const errors = []
const assert = (condition, message) => {
  if (!condition) errors.push(message)
}

const agentIds = [
  'agent-loop', 'llm-inference', 'context-window', 'prompt-contract',
  'context-memory', 'retrieval-rag', 'tool-calling', 'mcp-protocol',
  'planning', 'workflow-state', 'human-control', 'security-permissions',
  'multi-agent', 'evaluation-observability', 'reliability-recovery', 'production-ops',
]
const existingLabIds = new Set(['agent-loop', 'context-window', 'context-memory'])
const moduleIds = new Set([...read('src/knowledgeTypes.ts').matchAll(/\| '([a-z0-9-]+)'/g)].map((match) => match[1]))

// 1. 掌握包
const bankIds = new Set()
const questionIds = new Set()
for (const bank of agentMasteryBanks) {
  assert(agentIds.includes(bank.moduleId), `掌握包 moduleId 不在 Agent 列表：${bank.moduleId}`)
  assert(!bankIds.has(bank.moduleId), `掌握包重复：${bank.moduleId}`)
  bankIds.add(bank.moduleId)
  assert(bank.version >= 1, `${bank.moduleId} 缺少 version`)
  assert(bank.minutes >= 1 && bank.minutes <= 10, `${bank.moduleId} minutes 异常`)
  assert(bank.questions.length >= 5 && bank.questions.length <= 8, `${bank.moduleId} 客观题数量应为 5–8，实际 ${bank.questions.length}`)
  for (const dimension of ['design', 'state', 'evidence']) {
    assert(bank.questions.some((question) => question.dimension === dimension), `${bank.moduleId} 缺少 ${dimension} 维度题目`)
  }
  for (const question of bank.questions) {
    assert(!questionIds.has(question.id), `题目 id 重复：${question.id}`)
    questionIds.add(question.id)
    const choiceIds = new Set(question.choices.map((choice) => choice.id))
    assert(question.choices.length >= 2, `${question.id} 选项过少`)
    assert(question.answer.length >= 1, `${question.id} 缺少正确答案`)
    for (const answer of question.answer) assert(choiceIds.has(answer), `${question.id} 正确答案 ${answer} 不在选项中`)
    assert(question.answer.length === 1 || question.choices.length > question.answer.length, `${question.id} 多选题没有干扰项`)
    assert(question.explanation.length >= 8, `${question.id} 缺少解析`)
    assert(question.evidence?.label && question.evidence?.section, `${question.id} 缺少出处`)
    assert(['philosophy', 'design', 'capabilities', 'path', 'costs', 'example', 'boundaries'].includes(question.evidence.section), `${question.id} 出处 section 非法`)
  }
  assert(bank.openTask?.prompt && bank.openTask.rubric.length >= 2 && bank.openTask.reference, `${bank.moduleId} 开放自评题不完整`)
  assert(bank.practice?.length >= 1, `${bank.moduleId} 缺少实操任务`)
  for (const practice of bank.practice) {
    assert(practice.task && practice.evidence.length >= 1, `${bank.moduleId} 实操任务缺少证据项`)
  }
}
for (const id of agentIds) assert(bankIds.has(id), `Agent 模块缺少掌握包：${id}`)

// 2. 沙盘→真实对照、深潜桥、补丁卡
for (const id of agentIds) {
  const gap = agentRealityGaps[id]
  assert(Boolean(gap), `缺少沙盘→真实对照：${id}`)
  if (gap) {
    assert(gap.simplified.length >= 2 && gap.realWorld.length >= 2 && gap.evidence.length >= 2, `${id} 对照卡内容不足`)
    assert(gap.moduleId === id, `${id} 对照卡 moduleId 不一致`)
  }
}
for (const [id, bridges] of Object.entries(agentBridges)) {
  assert(agentIds.includes(id), `深潜桥来源不是 Agent 模块：${id}`)
  for (const bridge of bridges) {
    assert(moduleIds.has(bridge.target), `深潜桥目标不存在：${bridge.target}`)
    assert(bridge.label && bridge.why, `${id} 深潜桥说明不完整`)
  }
}
for (const [id, patches] of Object.entries(agentPatches)) {
  assert(agentIds.includes(id), `补丁卡来源不是 Agent 模块：${id}`)
  for (const patch of patches) assert(patch.title && patch.points.length >= 2, `${id} 补丁卡不完整`)
}

// 3. 通用机制实验：13 个模块，每个至少 2 个场景、3 步
const missingLabs = agentIds.filter((id) => !existingLabIds.has(id) && !agentLabSpecs[id])
assert(missingLabs.length === 0, `缺少机制实验的 Agent 模块：${missingLabs.join(', ')}`)
for (const [id, spec] of Object.entries(agentLabSpecs)) {
  assert(agentIds.includes(id), `实验来源不是 Agent 模块：${id}`)
  assert(spec.branches.length >= 2, `${id} 实验场景少于 2 个`)
  const actorIds = new Set(spec.actors.map((actor) => actor.id))
  for (const branch of spec.branches) {
    assert(branch.steps.length >= 3, `${id}/${branch.id} 步骤少于 3 个`)
    assert(branch.conclusion, `${id}/${branch.id} 缺少结论`)
    if (spec.kind === 'state') {
      assert(Array.isArray(branch.states) && branch.states.length >= 3, `${id}/${branch.id} 状态实验缺少 states`)
    }
    branch.steps.forEach((step, stepIndex) => {
      assert(step.title && step.description && step.state && step.stateLabel, `${id}/${branch.id} 第 ${stepIndex + 1} 步字段不完整`)
      for (const actorId of step.actors ?? []) assert(actorIds.has(actorId), `${id}/${branch.id} 第 ${stepIndex + 1} 步引用了未知参与者 ${actorId}`)
      if (spec.kind === 'state') {
        assert(Number.isInteger(step.stateIndex) && step.stateIndex >= 0 && step.stateIndex < (branch.states?.length ?? 0), `${id}/${branch.id} 第 ${stepIndex + 1} 步 stateIndex 越界`)
      }
    })
  }
}

// 4. 关键口径：Agent 2.0 不再使用无限定承诺
const claimFiles = ['src/SiteOverview.tsx', 'src/AgentOverview.tsx', 'src/ModuleView.tsx', 'README.md']
for (const file of claimFiles) {
  const text = read(file)
  assert(!text.includes('只剩亲手实操'), `${file} 仍包含绝对化表述「只剩亲手实操」`)
  assert(!text.includes('只剩实操'), `${file} 仍包含绝对化表述「只剩实操」`)
  assert(!text.includes('保证学会'), `${file} 仍包含「保证学会」`)
}

if (errors.length) {
  console.error(`Agent 2.0 内容自检失败（${errors.length} 项）：`)
  for (const error of errors) console.error(' - ' + error)
  process.exit(1)
}
console.log(`Agent 2.0 内容自检通过：${agentMasteryBanks.length} 个掌握包 / ${questionIds.size} 道客观题，${Object.keys(agentRealityGaps).length} 张真实对照卡，${Object.keys(agentLabSpecs).length} 个通用机制实验。`)
