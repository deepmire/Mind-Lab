/**
 * 全主题学习路径与依赖图自检脚本。
 * 校验九条技术轨道：学习路径完整覆盖模块且不重复，依赖属于同一轨道并位于路径更早位置，
 * dependents 与 dependencies 对称，避免「最佳学习路径」与模块页「建议先了解」再次互相矛盾。
 */
import { build } from 'esbuild'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = await mkdtemp(join(tmpdir(), 'mindlab-learning-graph-'))
const bundlePath = join(tempDir, 'knowledge.mjs')

const tracks = ['docker', 'agent', 'kubernetes', 'rag', 'linux', 'network', 'mysql', 'redis', 'llm']
const errors = []
const assert = (condition, message) => {
  if (!condition) errors.push(message)
}

try {
  await build({
    entryPoints: [resolve(root, 'src/knowledge.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: bundlePath,
    logLevel: 'silent',
  })

  const knowledge = await import(pathToFileURL(bundlePath).href)
  const trackPaths = {
    docker: knowledge.learningPath,
    agent: knowledge.agentLearningPath,
    kubernetes: knowledge.kubernetesLearningPath,
    rag: knowledge.ragLearningPath,
    linux: knowledge.linuxLearningPath,
    network: knowledge.networkLearningPath,
    mysql: knowledge.mysqlLearningPath,
    redis: knowledge.redisLearningPath,
    llm: knowledge.llmLearningPath,
  }

  let edgeCount = 0
  for (const track of tracks) {
    const path = trackPaths[track]
    const trackModules = knowledge.modulesByTrack[track]
    const expectedIds = new Set(trackModules.map((module) => module.id))
    const seen = new Set()

    for (const id of path) {
      assert(!seen.has(id), `${track}: 学习路径重复包含 ${id}`)
      seen.add(id)
      assert(expectedIds.has(id), `${track}: 学习路径包含不属于该轨道的模块 ${id}`)
    }
    for (const id of expectedIds) {
      assert(seen.has(id), `${track}: 学习路径遗漏模块 ${id}`)
    }

    for (const id of path) {
      const module = knowledge.moduleMap[id]
      if (!module) continue
      const position = path.indexOf(id)
      assert(new Set(module.dependencies).size === module.dependencies.length, `${id}: dependencies 存在重复项`)

      for (const dependencyId of module.dependencies) {
        const dependency = knowledge.moduleMap[dependencyId]
        if (!dependency) {
          errors.push(`${id}: 依赖不存在的模块 ${dependencyId}`)
          continue
        }
        edgeCount += 1
        assert(dependency.track === track, `${id}: 依赖跨轨道模块 ${dependencyId} (${dependency.track})`)
        const dependencyPosition = path.indexOf(dependencyId)
        assert(dependencyPosition !== -1, `${id}: 依赖模块 ${dependencyId} 不在本轨道学习路径中`)
        assert(
          dependencyPosition === -1 || dependencyPosition < position,
          `${id} (#${position + 1}) 依赖了路径更靠后的模块 ${dependencyId} (#${dependencyPosition + 1})`,
        )
      }

      const expectedDependents = new Set(
        trackModules
          .filter((candidate) => candidate.dependencies.includes(id))
          .map((candidate) => candidate.id),
      )
      const actualDependents = new Set(module.dependents)
      assert(
        actualDependents.size === expectedDependents.size
          && [...expectedDependents].every((dependentId) => actualDependents.has(dependentId)),
        `${id}: dependents 与反向 dependencies 不一致`,
      )
    }
  }

  if (errors.length) {
    console.error(`学习路径与依赖图自检失败（${errors.length} 项）：`)
    for (const error of errors) console.error(' - ' + error)
    process.exit(1)
  }

  console.log(`学习路径与依赖图自检通过：${tracks.length} 条主题轨道 / ${knowledge.modules.length} 个模块 / ${edgeCount} 条前置依赖，所有依赖均指向路径更早的模块。`)
} finally {
  await rm(tempDir, { recursive: true, force: true })
}
