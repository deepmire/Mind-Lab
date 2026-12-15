// 生成与推理四模块：采样、KV 缓存、量化与服务。
import type { KnowledgeModule } from './knowledgeTypes'

export const llmInferenceModules: KnowledgeModule[] = [
  {
    id: 'llm-sampling',
    track: 'llm',
    title: '采样：从候选分数到下一个 Token',
    english: 'SAMPLING / SOFTMAX / NUCLEUS',
    summary: '采样（sampling）是模型为下一个 token（文本小单位）挑选候选的过程。模型先给出 logits（各候选的未归一化分数），softmax 把它们变成总和为 1 的概率，再由贪心、温度、top-k 或 top-p 决定怎样选。温度改变分布尖锐程度，却不判断候选是否正确；低温度让输出更稳定，也可能更稳定地重复错误。',
    icon: 'target',
    group: '生成与推理',
    dependencies: ['llm-alignment', 'llm-reasoning'],
    dependents: [],
    philosophy: {
      problem: '同一个上下文可能对应多个合理下一词。直接固定取最高分容易重复、呆板，完全随机又可能偏离任务，因此需要一个可解释、可复现的候选筛选过程。',
      rejects: '采样不是“让模型更有知识”，也不是质量评分。概率高只说明模型在当前训练与上下文下倾向这个 token，不说明它符合事实、指令或用户目标。',
      counter: '反直觉的是，把温度调低并不会修复错误 logits。若正确答案分数本来就很低，低温度只会把错误候选压得更接近 100%；确定性提高与正确性提高是两件事。',
    },
    design: {
      abstractions: [
        {
          name: 'Logits',
          role: '模型对词表中每个候选给出的实数分数；只有相对大小和差值参与 softmax，单个 logit 没有直接概率含义。',
        },
        {
          name: 'Softmax',
          role: '先减去最大 logit 防止指数溢出，再计算 exp(z) 并除以总和，把任意分数变成非负且和为 1 的概率。',
        },
        {
          name: 'Temperature',
          role: '温度 T 在 softmax 前把 logits 除以 T；T 越小分布越尖锐，T 越大越平坦，T=1 使用原始分布。',
        },
        {
          name: 'Top-k',
          role: '只保留概率最高的 k 个候选，再把剩余概率重新归一化；k 是固定数量，不随当前置信度变化。',
        },
        {
          name: 'Top-p / nucleus',
          role: '按概率从高到低累加，保留累计质量首次达到 p 的最小前缀集合；p 是概率质量阈值，不是候选个数。',
        },
        {
          name: 'Random seed',
          role: '伪随机数生成器的起始编号；相同代码、候选顺序和种子可复现同一均匀随机数，但不保证跨语言实现一致。',
        },
        {
          name: 'Greedy',
          role: '每步直接选择概率最高的候选，不进行随机抽样；它实现简单、结果稳定，但可能陷入重复或局部高分错误。',
        },
      ],
      principles: [
        '先温度、后截断、再归一化：常见流水线用 T 调整 logits，执行 top-k/top-p 筛选，最后对保留候选重新计算概率。',
        '截断会改变抽样目标：保留集合的概率总和通常小于 1，若仍在原分布上抽，会浪费随机数并降低选中概率；因此要重新归一化。',
        'top-p 是动态前缀：模型很确定时可能只留一个候选，不确定时可能留很多；top-k 的数量则始终固定。',
        '并列分数需要稳定规则：按原始索引或候选名打破平局，避免排序实现差异破坏可复现性。',
        '采样只负责选择：停止条件、最大长度、重复惩罚、安全过滤和事实核验是采样之外的独立机制。',
      ],
      history: [
        {
          when: '1950s',
          what: 'Softmax 与统计采样理论逐步成熟',
          why: '为离散候选分配概率并从中抽样提供了通用数学工具。',
        },
        {
          when: '2015 起',
          what: '神经序列生成广泛讨论温度、beam search 与贪心',
          why: '研究者需要比较搜索准确率、输出多样性与解码成本。',
        },
        {
          when: '2019',
          what: 'Top-p（nucleus sampling）被系统提出',
          why: '用动态概率质量替代固定 top-k，更好地适应不同步骤的置信度。',
        },
      ],
    },
    capabilities: [
      { name: '稳定复现', sentence: '固定 logits、候选顺序和随机种子，在相同实现中重复得到同一抽样轨迹。' },
      { name: '概率调节', sentence: '用 temperature 在集中与分散之间移动分布，而不改变候选的原始相对次序。' },
      { name: '候选截断', sentence: '用 top-k 或 top-p 排除低概率长尾，减少噪声并控制随机分支。' },
      { name: '质量对照', sentence: '把贪心、随机种子和概率质量放在同一固定 logits 下比较，而不是只凭感觉调参。' },
      { name: '错误诊断', sentence: '通过观察分布、熵和选中候选，区分模型分数问题与采样策略问题。' },
    ],
    path: {
      intent: '给定四个固定 logits [2, 1, 0, -1]，依次手算 softmax、降低温度、执行贪心、top-k、top-p 和带种子的随机抽样，并对照一个虚构的正确答案 C。',
      environment: '纯 Python 标准库教学脚本。logits 与正确答案 C 被硬编码，不加载模型、不联网；温度、截断阈值和随机种子都是显式参数。',
      steps: [
        {
          title: '固定候选与 logits',
          description: '候选顺序固定为 A、B、C、D，对应 logits 为 2、1、0、-1。先约定正确答案是 C，后续所有选择都与这个外部标签比较；模型本身并不知道正确答案。',
          terms: [
            { name: '候选词表', definition: '本轮允许选择的 token 集合；本例只有 A、B、C、D 四个教学候选。' },
            { name: '外部参考标签', definition: '由题目或评测者提供的正确性依据，不属于 logits，也不能从概率高低自动推出。' },
          ],
          state: '候选=ABCD；logits=[2,1,0,-1]；reference=C。',
        },
        {
          title: '用 T=1 计算 softmax',
          description: '减去最大值 2 后，指数为 exp(0)、exp(-1)、exp(-2)、exp(-3)，再除以总和。得到约 0.643914、0.236883、0.087144、0.032059，验证总和为 1。',
          terms: [
            { name: '归一化', definition: '把一组非负数除以总和，使它们成为可解释为概率的比例。' },
            { name: '数值稳定', definition: '先减最大值再 exp，避免大指数溢出；这不改变最终 softmax 结果。' },
          ],
          state: 'T=1；P=[0.643914,0.236883,0.087144,0.032059]；sum=1。',
        },
        {
          title: '降低温度并观察贪心',
          description: 'T=0.5 与 T=0.2 都会放大 logits 之间的差距。贪心始终选 A，但 A 的置信度从 0.643914 升到 0.993262；它仍不是参考答案 C。',
          terms: [
            { name: '贪心置信度', definition: '被选中最高候选的概率；它描述分布集中程度，不等于答案正确概率。' },
            { name: '低温退化', definition: '温度过低时分布接近 one-hot，输出稳定但失去探索与纠错机会。' },
          ],
          state: 'T=0.2；greedy=A；confidence=0.993262；correct=False。',
        },
        {
          title: '执行 top-k=2',
          description: '按概率排序保留 A、B，C、D 被截断。A、B 的原质量和为 0.880797，重新归一化后分别约为 0.731059 和 0.268941；候选个数固定为 2。',
          terms: [
            { name: '截断集合', definition: '筛选后仍可被抽中的候选集合；集合外候选本轮概率为 0。' },
            { name: '重新归一化', definition: '只对截断集合内的概率除以该集合总质量，使新概率重新和为 1。' },
          ],
          state: 'top-k=2；keep=AB；retained_mass=0.880797；C/D 被排除。',
        },
        {
          title: '执行 top-p=0.8',
          description: '从 A 开始累加，A 的 0.643914 不足 0.8，加入 B 后达到 0.880797，因此 nucleus 也是 A、B。若换一个更尖锐的分布，top-p 可能只保留 A。',
          terms: [
            { name: 'Nucleus', definition: '达到累计概率阈值所需的最小高概率前缀；中文常称核采样集合。' },
            { name: '概率质量', definition: '一个集合中所有候选概率之和，范围在 0 到 1 之间。' },
          ],
          state: 'top-p=0.8；prefix=AB；mass=0.880797；动态集合大小=2。',
        },
        {
          title: '用固定种子抽样',
          description: 'random.Random(7) 产生均匀数 0.323833。全集抽样映射到 A；top-k 与 top-p 都在 AB 上重新归一化，目标值变为 0.285231，仍映射到 A。',
          terms: [
            { name: '均匀随机数', definition: '在 [0,1) 内取值的数，用来按概率把区间切成不同长度的候选段。' },
            { name: '累计分布抽样', definition: '把随机数与累计概率比较，落入哪个候选区间就选择哪个候选。' },
          ],
          state: 'seed=7；u=0.323833；full=ABCD；filtered=AB；picked=A。',
        },
        {
          title: '比较策略而不是只看选中结果',
          description: '本例 greedy、带种子抽样、top-k 和 top-p 都选 A，但不能据此宣称它们等价。应比较候选集合、概率质量、随机轨迹和任务正确率；低温案例直接证明高置信也可能是错的。',
          terms: [
            { name: '任务正确率', definition: '在独立评测样本上，最终输出满足任务要求的比例；单次选中不能估计它。' },
            { name: '分布熵', definition: '衡量概率分散程度的指标；T=1 时本例约 0.947537，熵低不等于正确。' },
          ],
          state: '单例选中=A；reference=C；需要多样本评测才能比较真实质量。',
        },
      ],
      stateTable: {
        columns: ['步骤', '候选与参数', '计算动作', '候选集合', '概率质量', ' correctness / 观察'],
        rows: [
          ['1 固定输入', 'ABCD；logits=[2,1,0,-1]', '记录 reference=C', 'ABCD', '尚未归一化', '正确标签独立于模型'],
          ['2 Softmax', 'T=1', '减最大值、exp、除以总和', 'ABCD', '1.000000', 'A 概率最高但错误'],
          ['3 低温贪心', 'T=0.2', '放大差值并取最大', 'A', '0.993262', '高置信仍不等于正确'],
          ['4 Top-k', 'k=2', '取概率前二并重归一化', 'AB', '0.880797', '固定排除 C、D'],
          ['5 Top-p', 'p=0.8', '累加至越过阈值', 'AB', '0.880797', '本例与 top-k 相同'],
          ['6 种子抽样', 'seed=7', 'u 乘集合质量后累计比较', 'AB', '0.880797', '选中 A，可复现'],
          ['7 质量比较', '固定同一输入', '对照外部标签与分布统计', '因策略而异', '需逐策略计算', '单次结果不代表普遍质量'],
        ],
      },
      summary: '采样流水线是“logits → 温度缩放 → softmax → 候选截断 → 重归一化 → 确定性或随机选择”。它控制下一 token 怎么选，不保证为什么这个 token 正确。',
    },
    costs: [
      { choice: '贪心或低温', cost: '输出稳定、调试容易，但探索少，错误模式也可能被固定放大。', misread: '“温度越低，模型答案越正确。”' },
      { choice: '高温随机', cost: '增加多样性与探索，却更容易选到低概率候选，使回答发散。', misread: '“随机性越大，创造力一定越好。”' },
      { choice: 'Top-k', cost: '候选数量可控、实现简单，但固定 k 无法适应每一步不同的置信度。', misread: '“k 越大，保留的正确候选一定越多。”' },
      { choice: 'Top-p', cost: '按概率质量动态调整集合，但不同分布下候选数波动，延迟与内存预算更难预测。', misread: '“p=0.9 表示保留 90% 的候选。”' },
    ],
    example: {
      title: '固定 logits 下手算 softmax、温度和概率质量',
      intent: '第一条命令比较 T=1、0.5、0.2 下的 softmax 与贪心，直接观察低温度为何不能保证正确；第二条命令固定随机种子，比较全集、top-k 与 top-p 的抽样区间和保留质量。',
      setup: '运行环境只需 Python 3 标准库。输入固定为四个候选 A、B、C、D，logits=[2,1,0,-1]，虚构正确答案为 C。第一条输出各温度概率、贪心与熵；第二条输出 seed=7 的均匀数、候选集合、概率质量、目标值和选中结果。所有计算离线且确定，不调用任何模型。',
      terms: [
        { name: 'Logits', definition: '模型给候选的原始分数；本例直接给定 [2,1,0,-1]，不从真实模型获取。' },
        { name: 'Softmax', definition: '把 logits 转成总和为 1 的概率分布；温度会先改变进入 softmax 的分数。' },
        { name: 'Top-k / top-p', definition: 'top-k 固定候选数量；top-p 按累计概率质量保留最小前缀，二者之后都要重归一化。' },
        { name: 'Random seed', definition: '伪随机序列的起点；固定 seed=7 用于复现，而不是用于提高答案质量。' },
      ],
      diagram: {
        kind: 'flow',
        title: '从固定 logits 到候选选择',
        caption: '温度改变分布形状，top-k/top-p 缩小候选集合，随机数只决定在保留集合中选谁。',
        items: [
          { title: '固定 logits', detail: 'A=2、B=1、C=0、D=-1；正确答案 C 是外部评测标签。', tag: '输入', tone: 'blue' },
          { title: '温度 + Softmax', detail: 'T=1 得 A≈0.644；T=0.2 时 A≈0.993，但 A 仍是错误候选。', tag: '概率', tone: 'muted' },
          { title: '候选截断', detail: 'top-k=2 与 top-p=0.8 都保留 AB，原概率质量为 0.880797。', tag: '筛选', tone: 'orange' },
          { title: '贪心或种子抽样', detail: '贪心选 A；seed=7 在全集和 AB 上都选 A，但抽样区间不同。', tag: '选择', tone: 'green' },
        ],
        footnote: '三种策略在这一固定输入上碰巧选中同一候选；这不能证明它们在其他输入或任务上等价。',
      },
      commands: [
        {
          title: '比较温度、softmax、贪心与虚构正确答案',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import math
logits = [2.0, 1.0, 0.0, -1.0]
names = ['A', 'B', 'C', 'D']
correct = 'C'
def softmax(temp):
    scaled = [x / temp for x in logits]
    peak = max(scaled)
    exps = [math.exp(x - peak) for x in scaled]
    total = sum(exps)
    return [x / total for x in exps]
for temp in [1.0, 0.5, 0.2]:
    probs = softmax(temp)
    top = names[max(range(len(probs)), key=probs.__getitem__)]
    print(f'T={temp:.1f} probs=' + ','.join(f'{p:.6f}' for p in probs))
    print(f'  greedy={top} confidence={max(probs):.6f} correct={top == correct}')
print('reference=C; T=1.0 entropy=' + f'{-sum(p * math.log(p) for p in softmax(1.0)):.6f}')
PY`,
          output: `T=1.0 probs=0.643914,0.236883,0.087144,0.032059
  greedy=A confidence=0.643914 correct=False
T=0.5 probs=0.864955,0.117059,0.015842,0.002144
  greedy=A confidence=0.864955 correct=False
T=0.2 probs=0.993262,0.006693,0.000045,0.000000
  greedy=A confidence=0.993262 correct=False
reference=C; T=1.0 entropy=0.947537`,
          expect: '三个温度都贪心选择 A，且 correct=False；T=0.2 的置信度最高，这正说明低温不保证正确。',
          note: '熵只反映分布分散程度；这个单例不是模型质量基准，真实评测需要独立样本与任务指标。',
        },
        {
          title: '用固定种子比较全集、top-k 与 top-p 的概率质量',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import math, random
names = ['A', 'B', 'C', 'D']
logits = [2.0, 1.0, 0.0, -1.0]
exps = [math.exp(x - max(logits)) for x in logits]
probs = [x / sum(exps) for x in exps]
rng = random.Random(7)
u = rng.random()
def sample(candidates):
    mass = sum(probs[i] for i in candidates)
    target = u * mass
    cumulative = 0.0
    for i in candidates:
        cumulative += probs[i]
        if u * mass < cumulative:
            return names[i], mass, target, cumulative
    return names[candidates[-1]], mass, target, cumulative
full = sample(list(range(4)))
top2 = sample(sorted(range(4), key=lambda i: (-probs[i], names[i]))[:2])
nucleus = []
mass = 0.0
for i in sorted(range(4), key=lambda i: (-probs[i], names[i])):
    nucleus.append(i)
    mass += probs[i]
    if mass >= 0.8:
        break
nuc = sample(nucleus)
print(f'seed=7 uniform={u:.6f}')
print(f'full candidates=ABCD mass={full[1]:.6f} target={full[2]:.6f} picked={full[0]}')
print(f'top-k candidates=AB mass={top2[1]:.6f} target={top2[2]:.6f} picked={top2[0]}')
print(f'top-p candidates={"".join(names[i] for i in nucleus)} mass={nuc[1]:.6f} target={nuc[2]:.6f} picked={nuc[0]}')
print('top-p=0.8 keeps the smallest high-probability prefix whose mass reaches 0.8')
PY`,
          output: `seed=7 uniform=0.323833
full candidates=ABCD mass=1.000000 target=0.323833 picked=A
top-k candidates=AB mass=0.880797 target=0.285231 picked=A
top-p candidates=AB mass=0.880797 target=0.285231 picked=A
top-p=0.8 keeps the smallest high-probability prefix whose mass reaches 0.8`,
          expect: '全集质量为 1.000000；top-k 与 top-p 都保留 AB、质量为 0.880797，筛选后目标值缩小到 0.285231。',
          note: '脚本用 u×保留质量实现截断后的重新归一化；正式实现还应定义并列分数、过滤候选和停止规则。',
        },
      ],
      checkpoints: [
        '能手算四个 logits 的 softmax 并解释为何先减最大值。',
        '知道 temperature 改变尖锐程度但不改变正确性。',
        '能区分 top-k 的固定数量与 top-p 的动态概率质量。',
        '能解释截断后为何重新归一化，以及固定种子为何能复现。',
        '不会把高置信度、高概率或单次选中直接当作事实正确。',
      ],
      safety: '示例不访问模型服务或敏感数据。生产采样参数应与停止条件、最大输出长度、安全过滤和评测一起版本化，不能把低温当作安全或事实保证。',
    },
    boundaries: {
      blocks: [
        '从多个下一 token 候选中做稳定、可解释的选择',
        '调节输出确定性与多样性',
        '排除低概率候选以控制随机分支',
      ],
      notBlocks: [
        '模型缺乏事实、推理错误或训练数据偏见',
        '系统指令、权限与安全约束',
        '停止条件、最大长度与重复惩罚',
        '真实任务质量与安全性评测',
      ],
    },
  },
  {
    id: 'llm-kv-cache',
    track: 'llm',
    title: 'KV 缓存：只算新 Token 的注意力',
    english: 'CAUSAL ATTENTION / KV CACHE / MEMORY',
    summary: 'KV 缓存保存 Transformer 各层历史 token 的 Key 与 Value（键和值向量），让自回归生成不必每步重算整个前缀。因果注意力规定当前位置只能看见自己及过去，因此历史 K/V 可以复用；代价是缓存随序列、层数、批次和精度增长。缓存属于某条会话与模型位置上下文，不能跨会话乱用。',
    icon: 'database',
    group: '生成与推理',
    dependencies: ['llm-transformer', 'llm-sampling'],
    dependents: [],
    philosophy: {
      problem: '生成第 n 个 token 时，模型需要第 1 到第 n 个位置的表示。若每步都从头计算前缀，大量历史投影与注意力被重复执行，序列越长浪费越严重。',
      rejects: 'KV 缓存不是把答案或长期记忆存起来，也不是“模型训练完成后自动学会新知识”。它只是推理期间可复用的中间张量，生命周期通常跟随一次请求或显式前缀。',
      counter: '反直觉的是，缓存能减少重复计算，却会增加显存压力。注意力两两比较的工作量从近似平方增长降为逐步累加，但历史 K/V 必须一直可读；省时间不等于省内存。',
    },
    design: {
      abstractions: [
        {
          name: '因果注意力',
          role: '位置 i 的 Query 只能与位置 0 到 i 的 Key 做注意力，未来位置通过掩码排除。',
        },
        {
          name: 'Query / Key / Value',
          role: 'Query 是当前位置的查询向量，Key 是可被匹配的索引向量，Value 是匹配后汇总的信息向量；三者由输入表示线性投影得到。',
        },
        {
          name: 'Prefill',
          role: '一次并行处理整段输入提示，建立各层 K/V 缓存并得到下一 token 的 logits。',
        },
        {
          name: 'Decode',
          role: '每步只处理一个新 token，读取历史缓存、追加当前 K/V，并产生下一个候选分布。',
        },
        {
          name: 'KV cache',
          role: '按层、注意力头、序列位置保存 K 与 V 的推理缓存；常见布局还要保存位置、掩码与分页元数据。',
        },
        {
          name: 'Session / batch boundary',
          role: '每条序列独立拥有位置与可见范围；同批次并行不等于不同请求可以互相读取缓存。',
        },
        {
          name: 'Cache lifetime',
          role: '缓存从创建、追加、复用到释放的生命周期；取消、超时、会话结束和淘汰都应触发资源回收。',
        },
      ],
      principles: [
        '因果性保证历史可复用：新 Query 需要的历史 Key/Value 不依赖未来 token，因此旧结果无需随新位置改变。',
        '每层都要缓存：不仅输出层需要历史，Transformer 的每一层注意力都依赖本层过去的 K/V。',
        '位置随请求维护：常规因果位置从 0 开始递增；改变位置编码、RoPE 或截断策略时，必须同步维护位置信息。',
        '批次隔离优先于复用：不同样本可有不同长度，padding 必须配合掩码，且 cache slot 不能把 A 会话历史暴露给 B。',
        '缓存是容量资源：用 token 数、字节数、并发序列和最大上下文共同做准入与背压，而不只看计算速度。',
        '复用需要显式边界：只有同一模型、同一前缀、位置和会话授权都匹配时才可复用；文本相同本身不构成跨会话授权。',
      ],
      history: [
        {
          when: '2017',
          what: 'Transformer 提出自注意力与因果生成',
          why: '序列位置间可并行计算，但自回归部署仍需解决逐步生成的重复计算。',
        },
        {
          when: '2019—2022',
          what: 'KV cache 成为大模型推理部署的常见优化',
          why: '保存历史 K/V 能显著减少每步重复投影与注意力工作。',
        },
        {
          when: '2023 起',
          what: 'PagedAttention 等分页缓存管理受到关注',
          why: '长上下文与并发请求让缓存碎片、驻留时间和显存准入成为核心工程问题。',
        },
      ],
    },
    capabilities: [
      { name: '历史复用', sentence: 'Decode 只计算当前 token 的新 K/V，并读取已缓存的历史 K/V。' },
      { name: '因果隔离', sentence: '通过位置与掩码保证每个请求只能访问自身允许的历史。' },
      { name: '容量估算', sentence: '按层数、头数、头维度、精度、token 数和批次数估算缓存字节。' },
      { name: '时间对比', sentence: '对无缓存逐步重算与有缓存增量计算进行同一口径的注意力工作量对比。' },
      { name: '生命周期管理', sentence: '在会话结束、取消、超时和缓存淘汰时释放对应 KV 资源。' },
    ],
    path: {
      intent: '生成长度为 128 的教学序列，比较无缓存重算与 KV 缓存增量的因果注意力 QK 比较次数，再计算逐 token 显存，并检查两条会话在批次中的位置与可见范围。',
      environment: '固定层数 2、注意力头 4、每头维度 64、每个 K/V 值 FP16 2 字节；只计算注意力点积次数与 KV 字节，不模拟 GPU 内核、网络或真实模型。',
      steps: [
        {
          title: '建立因果可见范围',
          description: '把序列位置编号为 0 到 127。位置 i 的 Query 可以看见 0 到 i，未来位置被掩码遮住；因此历史 K/V 在后续生成中不会改变。',
          terms: [
            { name: 'Causal mask', definition: '把未来位置注意力设为不可见的矩阵或规则，防止生成时偷看答案。' },
            { name: 'Position id', definition: 'token 在单条序列中的位置编号，用于位置编码、掩码与缓存对齐。' },
          ],
          state: 'n=128；position=i 的可见历史长度为 i+1；未来不可见。',
        },
        {
          title: '计算无缓存的重复工作',
          description: '若第 t 步从头处理长度 t 的前缀，该步因果 QK 点积数为 t(t+1)/2。对 t=1 到 128 求和得到 357760 次；历史投影还会重复执行。',
          terms: [
            { name: 'QK pair', definition: '一个 Query 与一个 Key 的点积比较；本例用它表示注意力对计算工作量。' },
            { name: 'Prefix recomputation', definition: '每次生成都重新处理已有前缀，导致相同历史计算被反复执行。' },
          ],
          state: 'no_cache_pairs=357760；历史 token 被重复投影。',
        },
        {
          title: '建立缓存并增量 Decode',
          description: 'Prefill 建立初始 K/V；之后第 t 步只为新 Query 与 t 个可见 Key 做比较，并把当前 K/V 追加。总点积数为 1+2+...+128=8256。',
          terms: [
            { name: 'Incremental decode', definition: '每步只处理新 token 的增量推理，历史中间结果从缓存读取。' },
            { name: 'Cache append', definition: '在对应层、头和序列 slot 写入当前 token 的 K 与 V，供未来位置使用。' },
          ],
          state: 'kv_cache_pairs=8256；work_ratio=43.333；新增 K/V 各一份。',
        },
        {
          title: '把时间收益换成显存账单',
          description: '每个 token 每层每头保存 K、V 两个向量，因此字节数为 2×层数×头数×头维度×每值字节。本例为 2048 字节，即 2 KiB；128 token 为 256 KiB。',
          terms: [
            { name: 'KV bytes', definition: '缓存实际占用字节；K 与 V 都要保存，且要乘层数、头数与位置数。' },
            { name: 'KiB', definition: '二进制千字节，1 KiB=1024 字节；本例 128 token 为 262144 字节。' },
          ],
          state: 'KV/token=2048 bytes=2.0 KiB；KV/128=262144 bytes=256.0 KiB。',
        },
        {
          title: '把单条账单扩展到批次',
          description: '两条长度均为 128 的序列需要 524288 字节，即 512 KiB。若请求长度不同，批处理还可能 padding 到共同长度，必须按真实 slot 和掩码管理。',
          terms: [
            { name: 'Batch', definition: '并行处理的一组请求；每个请求仍需独立 cache slot 和注意力掩码。' },
            { name: 'Padding', definition: '为对齐张量形状填入的无效位置，不能参与注意力或 KV 统计。' },
          ],
          state: 'batch=2；KV=524288 bytes=512.0 KiB；不同请求不共享历史。',
        },
        {
          title: '检查位置与会话边界',
          description: 'S1 的两个位置是 0、1，S2 也从 0、1 开始。S2 位置 1 只能读 S2 的缓存槽 2、3，不能读 S1 的槽 0、1；即使文本相同也不能跨会话复用。',
          terms: [
            { name: 'Cache slot', definition: '缓存中属于某条请求的独立位置；复用前必须核对会话、前缀和模型身份。' },
            { name: 'Cross-session leakage', definition: '一条请求错误读取另一条请求历史造成的信息泄露，是缓存复用的严重边界。' },
          ],
          state: 'S1 visible=0,1；S2 visible=2,3；S2 不可读 S1。',
        },
        {
          title: '释放缓存并记录真实成本',
          description: '请求完成、取消或超时后释放 KV，并记录峰值 token、驻留时间和驱逐次数。注意力对数下降不代表真实延迟同比下降，还要考虑带宽、投影与内核开销。',
          terms: [
            { name: 'Cache eviction', definition: '为腾出容量而淘汰缓存；被淘汰前缀若仍需使用，可能必须重新 Prefill。' },
            { name: 'Tail latency', definition: '慢请求或高并发下的尾部延迟；缓存容量不足会让部分请求排队甚至失败。' },
          ],
          state: '缓存生命周期结束；保留峰值字节与驱逐记录供容量分析。',
        },
      ],
      stateTable: {
        columns: ['步骤', '位置 / 数量', '是否缓存', '主要动作', 'QK 比较或字节', '边界与观察'],
        rows: [
          ['1 因果掩码', '0 到 127', '准备建立', '禁止未来可见', '位置 i 可见 i+1', '因果性是可复用前提'],
          ['2 无缓存重算', 't=1 到 128', '无', '每步重算前缀', '357760 QK pairs', '历史投影重复'],
          ['3 增量 Decode', 't=1 到 128', '有', '追加新 K/V', '8256 QK pairs', '比值 43.333'],
          ['4 单条显存', '128 tokens', '2 层 4 头', '保存 K 与 V', '262144 bytes', '约 256 KiB'],
          ['5 批次显存', '2×128 tokens', '每请求独立 slot', '处理 padding 与掩码', '524288 bytes', '约 512 KiB'],
          ['6 会话隔离', 'S1/S2 各 0,1', '按 session 分槽', '只读本请求历史', 'S1:0,1；S2:2,3', '禁止跨会话读取'],
          ['7 生命周期', '完成/取消/超时', '释放或淘汰', '记录驻留与峰值', '视策略而定', '省计算不省缓存内存'],
        ],
      },
      summary: 'KV 缓存用“保存历史 K/V”换取增量 Decode 的计算收益；因果性、位置、批次掩码和会话边界决定它能否安全复用，字节预算决定它能否持续运行。',
    },
    costs: [
      { choice: '启用 KV cache', cost: '减少历史重复计算，却占用随长度与并发增长的显存，并增加缓存管理复杂度。', misread: '“缓存让推理既更快又更省内存。”' },
      { choice: '扩大缓存容量', cost: '能容纳更长序列与更多并发，但挤占权重、激活和其他请求的空间。', misread: '“显存越大，系统就一定能服务更多请求。”' },
      { choice: '复用前缀缓存', cost: '相同系统提示可减少 Prefill，但必须验证模型、位置、会话授权和缓存版本。', misread: '“两条请求文本相同，就可以直接共享全部缓存。”' },
      { choice: '缓存淘汰', cost: '缓解容量压力，却可能让被淘汰请求重新 Prefill，推高 TTFT 与尾延迟。', misread: '“缓存被淘汰只是少了一次优化，不影响用户。”' },
    ],
    example: {
      title: '手算 KV 显存、注意力工作量与会话隔离',
      intent: '第一条命令比较 128 token 无缓存重算与 KV 缓存增量的 QK 对数，并计算单条和双条批次字节；第二条命令列出 S1、S2 各位置可见的 cache slot，检查跨会话边界。',
      setup: '输入为教学超参数：2 层、4 个注意力头、每头 64 维、FP16 每值 2 字节、序列长度 128、批次 2。第一条输出注意力对数和 KiB；第二条用四个显式 slot 模拟两条会话。脚本不创建张量、不使用 GPU，也不访问真实用户缓存。',
      terms: [
        { name: 'QK pair', definition: '一个 Query 与一个 Key 的注意力点积；只用于比较计算次数，不是完整模型 FLOPs。' },
        { name: 'KV bytes', definition: '2×层×头×头维度×每值字节×token 数；K 与 V 各一份。' },
        { name: 'Cache slot', definition: '一条请求在缓存中的独立区域；slot 号与会话、位置和模型身份绑定。' },
        { name: 'Causal visibility', definition: '当前 Query 能看到的过去位置集合；本例还叠加 session 与 batch 隔离。' },
      ],
      diagram: {
        kind: 'layers',
        title: '每层保存历史，Decode 读取后追加',
        caption: '上方是注意力读取历史，下方是写入当前 K/V；不同会话使用不同槽位。',
        items: [
          { title: '历史 K/V', detail: '每层、每头、每位置保存 Key 与 Value；Prefill 建立，后续只追加。', tag: '只读复用', tone: 'blue' },
          { title: '当前 Query', detail: '只与本请求可见的当前及历史 Key 比较，未来位置被因果掩码排除。', tag: 'Decode', tone: 'green' },
          { title: '当前 K/V 追加', detail: '计算新 token 的 K、V 并写入对应 session slot，成为下一步历史。', tag: '写入', tone: 'orange' },
          { title: '容量与释放', detail: '按字节管理并发，完成或取消时释放；不能跨会话借用槽位。', tag: '边界', tone: 'muted' },
        ],
        footnote: '减少 QK 对数不意味着端到端延迟同比下降；真实系统还受显存带宽、投影、内核与排队影响。',
      },
      commands: [
        {
          title: '比较 128 Token 的注意力工作量与 KV 显存',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
n = 128
no_cache = sum(t * (t + 1) // 2 for t in range(1, n + 1))
with_cache = sum(t for t in range(1, n + 1))
layers, heads, head_dim, bytes_per_value = 2, 4, 64, 2
per_token = 2 * layers * heads * head_dim * bytes_per_value
print(f'tokens={n}')
print(f'causal_QK_pairs no_cache={no_cache} kv_cache={with_cache} ratio={no_cache / with_cache:.3f}')
print(f'KV_per_token={per_token} bytes ({per_token / 1024:.1f} KiB)')
print(f'KV_sequence={per_token * n} bytes ({per_token * n / 1024:.1f} KiB)')
print(f'KV_batch2={per_token * n * 2} bytes ({per_token * n * 2 / 1024:.1f} KiB)')
print('work counts attention pairs only; real latency also includes projection, memory and kernel overhead')
PY`,
          output: `tokens=128
causal_QK_pairs no_cache=357760 kv_cache=8256 ratio=43.333
KV_per_token=2048 bytes (2.0 KiB)
KV_sequence=262144 bytes (256.0 KiB)
KV_batch2=524288 bytes (512.0 KiB)
work counts attention pairs only; real latency also includes projection, memory and kernel overhead`,
          expect: '缓存把本例 QK 对数从 357760 降到 8256；同时每 token 需要 2048 字节，两条序列共 512.0 KiB。',
          note: '43.333 是教学工作量比，不是速度提升承诺；显存还要加上权重、激活、缓存元数据与对齐开销。',
        },
        {
          title: '检查因果位置、批次边界与跨会话隔离',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
slots = [
    {'slot': 0, 'session': 'S1', 'batch': 0, 'position': 0},
    {'slot': 1, 'session': 'S1', 'batch': 0, 'position': 1},
    {'slot': 2, 'session': 'S2', 'batch': 1, 'position': 0},
    {'slot': 3, 'session': 'S2', 'batch': 1, 'position': 1},
]
for current in slots:
    visible = [s['slot'] for s in slots[:current['slot'] + 1]
               if s['session'] == current['session'] and s['batch'] == current['batch']
               and s['position'] <= current['position']]
    print(f"slot={current['slot']} session={current['session']} batch={current['batch']} position={current['position']} visible={','.join(map(str, visible)) or '-'}")
print('query=S2 at position=1 must not read S1 cached K/V')
print('same text in another session does not authorize cache reuse')
PY`,
          output: `slot=0 session=S1 batch=0 position=0 visible=0
slot=1 session=S1 batch=0 position=1 visible=0,1
slot=2 session=S2 batch=1 position=0 visible=2
slot=3 session=S2 batch=1 position=1 visible=2,3
query=S2 at position=1 must not read S1 cached K/V
same text in another session does not authorize cache reuse`,
          expect: 'S1 只可见 slot 0、1，S2 只可见 slot 2、3；位置从每条会话自己的 0 开始。',
          note: '真实系统还应把缓存键绑定到模型版本、位置编码、tokenizer、会话授权和租户边界。',
        },
      ],
      checkpoints: [
        '能解释因果注意力为何允许历史 K/V 复用。',
        '能写出 KV 每 token 字节公式并说明 K、V 各一份。',
        '知道减少重复计算会增加缓存显存成本。',
        '能区分批处理并行与请求间缓存隔离。',
        '知道位置、会话、模型版本和生命周期都是缓存边界。',
      ],
      safety: '示例只操作虚构 slot。生产缓存必须按会话和租户隔离，避免把 KV、提示正文或隐藏状态写入无关日志，并在取消、超时和会话结束后可靠释放。',
    },
    boundaries: {
      blocks: [
        '自回归生成中重复计算历史前缀',
        '相同前缀的重复 Prefill',
        '需要逐 token 增量处理的长序列',
      ],
      notBlocks: [
        '模型权重过大或单层激活无法放入显存',
        '跨会话信息隔离与权限管理',
        '错误 tokenizer、位置编码或缓存版本',
        '无限上下文与无限并发',
      ],
    },
  },
  {
    id: 'llm-quantization',
    track: 'llm',
    title: '量化：用更少比特表示权重',
    english: 'QUANTIZATION / SCALE / ZERO-POINT',
    summary: '量化（quantization）把较高精度浮点数映射到有限整数格点，以更少比特存储和传输。Scale（缩放系数）决定一格代表多大，zero-point（零点）表示整数 0 对应的真实值。INT8 通常压缩到约 8 位，INT4 约 4 位；内存可能显著下降，但误差、反量化开销和内核支持决定它是否真的划算。',
    icon: 'chart',
    group: '生成与推理',
    dependencies: ['llm-kv-cache'],
    dependents: [],
    philosophy: {
      problem: '大模型权重占用大量内存，单卡或边缘设备可能无法完整加载 FP16 模型。推理又经常受内存带宽限制，因此希望用更低位宽减少权重读取。',
      rejects: '量化不是把模型“训练得更聪明”，也不是无损压缩。它通过允许近似误差换容量；某些硬件还可能缺少高效 INT4 内核，导致理论节省无法兑现。',
      counter: '反直觉的是，位宽越低不一定越快。INT4 权重更小，却需要解包、缩放和可能的重排；如果这些额外操作超过带宽收益，端到端速度可能不如 INT8。',
    },
    design: {
      abstractions: [
        {
          name: 'Floating-point baseline',
          role: '量化前的高精度参考值，本例用 FP16 权重作为存储与误差比较基线。',
        },
        {
          name: 'Quantization scale',
          role: '每个整数步长对应的真实数值；scale 越小通常精度越高，但可表示的动态范围越小。',
        },
        {
          name: 'Zero-point',
          role: '真实值 0 映射到的整数；非对称量化常用它让区间更贴合数据分布。',
        },
        {
          name: 'Symmetric quantization',
          role: '真实 0 映射到整数 0，通常围绕 0 取对称范围；实现简单，但一侧范围可能浪费。',
        },
        {
          name: 'Asymmetric quantization',
          role: '用独立下界、上界和 zero-point 贴合非对称数据；更灵活，但参数与计算更复杂。',
        },
        {
          name: 'Per-group quantization',
          role: '每 N 个权重共享 scale 等参数，用小元数据换取更高局部精度；组越小通常元数据越多。',
        },
        {
          name: 'Dequantization',
          role: '用 (q-zero_point)×scale 近似恢复原值；这是整数参与运算前常见的一步。',
        },
      ],
      principles: [
        '先确定范围再映射：对称范围由最大绝对值决定；非对称范围由实际最小值和最大值决定。',
        '整数映射要 clip：round(x/scale)+zero_point 后必须限制在目标整数范围内，防止回绕或越界。',
        '反量化误差要测量：至少报告 MAE、MSE 或任务指标；仅看权重误差不能代表最终生成质量。',
        '激活与权重分开考虑：仅量化权重称为 weight-only；同时量化激活需要处理不同批次与层的动态范围。',
        '元数据计入容量：per-group scale、zero-point 和打包字节都要纳入总内存，不能只算权重主体。',
        '先测内核再谈加速：理论带宽下降需与解包、反量化、矩阵乘支持和 CPU/GPU 调度共同评估。',
      ],
      history: [
        {
          when: '2010s',
          what: 'INT8 量化用于推理加速与移动部署',
          why: '许多硬件提供整数矩阵乘指令，可用低位宽降低存储与计算成本。',
        },
        {
          when: '2022—2023',
          what: '大模型 weight-only INT4/INT8 方法普及',
          why: '模型超过单卡容量后，4 位权重成为降低加载内存的重要路径。',
        },
        {
          when: '2023 起',
          what: 'group-wise 量化与细粒度 scale 受到重视',
          why: '不同权重范围差异很大，较小分组能以少量元数据改善局部误差。',
        },
      ],
    },
    capabilities: [
      { name: '显式映射', sentence: '用 scale、zero-point、取整和截断把浮点值映射到整数格点。' },
      { name: '对称与非对称', sentence: '比较两种范围选择如何改变 INT8 可表示区间和反量化误差。' },
      { name: '低位打包', sentence: '按 4 位或 8 位存储整数，并单独保存分组参数。' },
      { name: '误差量化', sentence: '通过 MAE 与 MSE 观察权重近似误差，而不是假设低位宽必然无损。' },
      { name: '收益核算', sentence: '同时比较内存、反量化开销、内核支持和任务质量。' },
    ],
    path: {
      intent: '对五个显式浮点权重做 INT8 对称与非对称量化，再对另一组值做 INT4 per-group 示例，最后比较 FP16、INT8、INT4 的内存和教学速度模型。',
      environment: '所有范围、scale、zero-point 均由脚本根据输入显式计算。第一条使用 [-1,-0.2,0,0.4,1.5]；第二条使用 [-1,-0.5,0,0.5,1] 和 1,048,576 个权重。不加载模型、不使用 GPU。',
      steps: [
        {
          title: '读取浮点范围',
          description: '第一条数据最小值 -1.0、最大值 1.5，范围跨度 2.5。范围决定可表示的上下界；如果只看绝对值，会得到另一种对称尺度。',
          terms: [
            { name: 'Dynamic range', definition: '一组数的最大值与最小值之差，决定非对称量化需要覆盖多宽。' },
            { name: 'Clipping', definition: '超出目标范围的映射值被截到边界；它控制范围，但也会引入误差。' },
          ],
          state: 'values=[-1,-0.2,0,0.4,1.5]；min=-1；max=1.5；range=2.5。',
        },
        {
          title: '计算对称 INT8',
          description: 'INT8 有符号范围 [-128,127]。用最大绝对值 1.5 得到 scale=1.5/127，zero-point=0；每个值 round(x/scale) 后 clip 到 [-128,127]。',
          terms: [
            { name: 'Symmetric scale', definition: '本例 scale=max(|x|)/127，使正侧最大绝对值精确落在 127。' },
            { name: 'Signed INT8', definition: '用 8 位表示 -128 到 127 的整数，共 256 个格点。' },
          ],
          state: 'scale=0.011811024；zero_point=0；q=[-85,-17,0,34,127]。',
        },
        {
          title: '计算非对称 INT8',
          description: '用 scale=(max-min)/255=2.5/255，再令 zero-point=round(-128-min/scale)=-26。映射为 round(x/scale)+zero_point，最后 clip；0 映射到 q=-26。',
          terms: [
            { name: 'Asymmetric zero-point', definition: '把真实 0 对齐到整数 q0，使量化格点从 q0×scale 开始。' },
            { name: 'Mapping formula', definition: 'q=clip(round(x/scale)+zero_point)；不同框架可能用取整或饱和规则，需要固定实现。' },
          ],
          state: 'scale=0.009803922；zero_point=-26；q=[-128,-46,-26,15,127]。',
        },
        {
          title: '反量化并测量误差',
          description: '用 (q-zero_point)×scale 还原。对称 INT8 的 MAE 约 0.001260、MSE 约 0.000003720；非对称约 0.001176、0.000003845，不能只看某一种指标。',
          terms: [
            { name: 'MAE', definition: '平均绝对误差，对所有 |还原值-原值| 取平均，直观但可能掩盖少量大误差。' },
            { name: 'MSE', definition: '均方误差，对误差平方取平均，对少量大误差更敏感。' },
          ],
          state: 'symmetric MAE=0.001260；asymmetric MAE=0.001176；均存在非零误差。',
        },
        {
          title: '降到 INT4 并保留参数',
          description: 'INT4 有符号范围 [-8,7]，格点更少。对称例 scale=1/7、zero-point=0；非对称例 scale=2/15、zero-point=0。MAE 上升到约 0.028571 与 0.040000。',
          terms: [
            { name: 'INT4 packing', definition: '把多个 4 位整数打包进字节以节省空间，读取时需要解包。' },
            { name: 'Per-group scale', definition: '一组权重共享一个 scale；组越细，局部映射通常越准，但元数据更多。' },
          ],
          state: 'INT4 symmetric q=[-7,-4,0,4,7]；asymmetric q=[-8,-4,0,4,7]。',
        },
        {
          title: '计算包含元数据的内存',
          description: '1,048,576 个权重在 FP16 下为 2,097,152 字节。每 64 个一组、每组 2 字节 scale 时，INT8 为 1,081,344 字节，INT4 为 557,056 字节。',
          terms: [
            { name: 'Weight-only memory', definition: '只统计权重主体与量化元数据，不包括激活、KV cache、运行时和权重副本。' },
            { name: 'Group metadata', definition: '每组保存的 scale、zero-point 等参数；组数越多，额外字节越多。' },
          ],
          state: 'FP16=2097152；INT8=1081344；INT4=557056 bytes。',
        },
        {
          title: '比较教学速度模型',
          description: '假设 FP16 10 ms、INT8 3+2 ms、INT4 2+4 ms，则 INT8 为 5 ms，INT4 为 6 ms。原因是 INT4 的解包与反量化额外花 4 ms，吞掉部分带宽收益。',
          terms: [
            { name: 'Dequantization overhead', definition: '把整数恢复成计算所需数值的时间；低比特格式不一定有低成本内核。' },
            { name: 'End-to-end speed', definition: '包含加载、解包、反量化、矩阵乘和输出在内的总耗时，而不是只看权重字节。' },
          ],
          state: 'toy_ms：FP16=10.0；INT8=5.0；INT4=6.0；速度非单调。',
        },
      ],
      stateTable: {
        columns: ['步骤', '输入 / 范围', 'scale', 'zero-point', '整数结果', '误差或成本观察'],
        rows: [
          ['1 读取范围', 'min=-1；max=1.5', '尚未选择', '尚未选择', '原浮点值', '跨度决定映射'],
          ['2 对称 INT8', '[-128,127]', '1.5/127', '0', '[-85,-17,0,34,127]', 'MAE=0.001260'],
          ['3 非对称 INT8', '[-128,127]', '2.5/255', '-26', '[-128,-46,-26,15,127]', 'MAE=0.001176'],
          ['4 反量化', 'q 还原', '沿用各自 scale', '沿用各自 zp', '浮点近似值', 'MSE 均非零'],
          ['5 INT4', '[-8,7]', '对称 1/7；非对称 2/15', '均为 0', '[-7,-4,0,4,7] / [-8,-4,0,4,7]', 'MAE 约 0.0286 / 0.04'],
          ['6 内存', '1048576 权重', '每组 2 字节', '本例未额外计 zp', 'INT8/INT4 打包', '557056 字节仍含元数据'],
          ['7 速度模型', '教学假设', '反量化成本显式', '不适用', '10/5/6 ms', 'INT4 不一定最快'],
        ],
      },
      summary: '量化用 scale 与 zero-point 建立浮点到整数的映射，再以反量化误差和运行开销支付容量收益；INT8/INT4 是否值得，必须同时验证质量、内存、速度和硬件支持。',
    },
    costs: [
      { choice: 'FP16 基线', cost: '表示范围与精度较高，但权重内存和带宽压力最大。', misread: '“精度越高，端到端一定越快。”' },
      { choice: 'INT8 weight-only', cost: '通常易部署且误差可控，但仍有反量化开销，收益依赖内核与激活精度。', misread: '“整数权重就一定是全整数推理。”' },
      { choice: 'INT4 per-group', cost: '权重主体显著缩小，却增加 scale 元数据、解包和误差，可能不适合所有算子。', misread: '“4 位只有 8 位一半成本，所以一定快一倍。”' },
      { choice: '非对称映射', cost: '更贴合非零中心数据，却需要 zero-point 和更复杂的边界处理。', misread: '“非对称一定比对称误差小。”' },
    ],
    example: {
      title: '手算 INT8/INT4 的 scale、zero-point 与误差',
      intent: '第一条命令用同一组五个权重比较对称与非对称 INT8，打印整数、反量化值和 MAE/MSE；第二条命令比较 INT4 误差、包含分组元数据的内存和显式教学速度模型。',
      setup: '输入与公式全部内置。INT8 第一条范围为 [-1,1.5]；INT4 第二条范围为 [-1,1]。速度模型的 10/3/2/2/4 ms 是人为假设，用来说明反量化开销，不是任何硬件实测。脚本只使用 Python 标准库。',
      terms: [
        { name: 'Scale', definition: '一个整数格点代表的真实步长；由目标整数范围和浮点范围共同决定。' },
        { name: 'Zero-point', definition: '真实值 0 对应的整数，使非对称量化区间可以偏移。' },
        { name: 'Dequantization', definition: '(q-zero_point)×scale，把整数近似还原为参与计算的浮点值。' },
        { name: 'MAE / MSE', definition: '平均绝对误差与均方误差；用于观察权重近似，不替代任务质量评测。' },
      ],
      diagram: {
        kind: 'compare',
        title: '用误差和开销交换容量',
        caption: '左侧是浮点到整数的显式映射，右侧是位宽下降后的质量、内存与速度再核算。',
        items: [
          { title: 'FP16', detail: '连续浮点表示，无量化格点误差；权重主体每值 2 字节。', tag: '基线', tone: 'blue' },
          { title: 'INT8', detail: 'scale 与 zero-point 显式保存；误差较小，通常较易获得整数内核。', tag: '8 bit', tone: 'green' },
          { title: 'INT4', detail: '每字节容纳更多整数，但格点更少，解包和分组参数不可忽略。', tag: '4 bit', tone: 'orange' },
          { title: '端到端核算', detail: '内存下降不代表质量无损；教学模型中 INT4 反而比 INT8 慢。', tag: '权衡', tone: 'muted' },
        ],
        footnote: '本例只量化少量权重或按公式计算静态内存；生产还需逐层校准、算子覆盖和真实任务评测。',
      },
      commands: [
        {
          title: '用同一组权重比较对称与非对称 INT8',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
values = [-1.0, -0.2, 0.0, 0.4, 1.5]
def report(mode, scale, zero_point):
    q = [max(-128, min(127, round(x / scale) + zero_point)) for x in values]
    restored = [(v - zero_point) * scale for v in q]
    errors = [r - x for x, r in zip(values, restored)]
    print(f'{mode}: scale={scale:.9f} zero_point={zero_point}')
    print('  q=' + ','.join(map(str, q)))
    print('  restored=' + ','.join(f'{x:.6f}' for x in restored))
    print('  errors=' + ','.join(f'{x:+.6f}' for x in errors))
    print(f'  MAE={sum(map(abs, errors)) / len(errors):.6f} MSE={sum(e * e for e in errors) / len(errors):.9f}')
report('symmetric_INT8', 1.5 / 127, 0)
scale = (1.5 - (-1.0)) / 255
zero_point = max(-128, min(127, round(-128 - (-1.0 / scale))))
report('asymmetric_INT8', scale, zero_point)
print(f'asymmetric zero_point=round(-128 - (-1.0/{scale:.9f}))={zero_point}')
PY`,
          output: `symmetric_INT8: scale=0.011811024 zero_point=0
  q=-85,-17,0,34,127
  restored=-1.003937,-0.200787,0.000000,0.401575,1.500000
  errors=-0.003937,-0.000787,+0.000000,+0.001575,+0.000000
  MAE=0.001260 MSE=0.000003720
asymmetric_INT8: scale=0.009803922 zero_point=-26
  q=-128,-46,-26,15,127
  restored=-1.000000,-0.196078,0.000000,0.401961,1.500000
  errors=+0.000000,+0.003922,+0.000000,+0.001961,+0.000000
  MAE=0.001176 MSE=0.000003845
asymmetric zero_point=round(-128 - (-1.0/0.009803922))=-26`,
          expect: '对称 zero-point=0，非对称 zero-point=-26；两者都有非零误差，且 MAE 与 MSE 的优劣不完全一致。',
          note: '本例非对称 MAE 略低、MSE 略高；真实选择必须结合逐层分布、算子敏感度和任务指标。',
        },
        {
          title: '比较 INT4 误差、分组元数据与教学速度成本',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
values = [-1.0, -0.5, 0.0, 0.5, 1.0]
def quantize(mode, lo, hi):
    if mode == 'symmetric_INT4':
        scale, zp = max(abs(lo), abs(hi)) / 7, 0
    else:
        scale = (hi - lo) / 15
        zp = max(-8, min(7, round(-8 - lo / scale)))
    q = [max(-8, min(7, round(x / scale) + zp)) for x in values]
    restored = [(v - zp) * scale for v in q]
    return scale, zp, q, restored
for mode, lo, hi in [('symmetric_INT4', -1.0, 1.0), ('asymmetric_INT4', -1.0, 1.0)]:
    scale, zp, q, restored = quantize(mode, lo, hi)
    mae = sum(abs(a - b) for a, b in zip(values, restored)) / len(values)
    print(f'{mode}: scale={scale:.9f} zero_point={zp} q={q} restored={[round(x, 6) for x in restored]} MAE={mae:.6f}')
weights, group = 1048576, 64
groups = weights // group
fp16_bytes = weights * 2
int8_bytes = weights + groups * 2
int4_bytes = weights // 2 + groups * 2
print(f'weights={weights} group={group} FP16={fp16_bytes} INT8={int8_bytes} INT4={int4_bytes} bytes')
print('toy_ms FP16=10.0 INT8=3.0+2.0=5.0 INT4=2.0+4.0=6.0')
print('lower bits reduce bandwidth, but unpacking and dequantization can erase the speed gain')
PY`,
          output: `symmetric_INT4: scale=0.142857143 zero_point=0 q=[-7, -4, 0, 4, 7] restored=[-1.0, -0.571429, 0.0, 0.571429, 1.0] MAE=0.028571
asymmetric_INT4: scale=0.133333333 zero_point=0 q=[-8, -4, 0, 4, 7] restored=[-1.066667, -0.533333, 0.0, 0.533333, 0.933333] MAE=0.040000
weights=1048576 group=64 FP16=2097152 INT8=1081344 INT4=557056 bytes
toy_ms FP16=10.0 INT8=3.0+2.0=5.0 INT4=2.0+4.0=6.0
lower bits reduce bandwidth, but unpacking and dequantization can erase the speed gain`,
          expect: 'INT4 两种映射都有明显误差；INT4 权重主体加元数据为 557056 字节，但教学速度 6.0 ms 慢于 INT8 的 5.0 ms。',
          note: '真实推理应分别测量 prefill、decode、CPU 反量化、GPU 内核和峰值内存，不能复用这个人为速度模型。',
        },
      ],
      checkpoints: [
        '能写出对称与非对称量化的 scale、zero-point 公式。',
        '知道映射后需要 clip，反量化后才能计算误差。',
        '能区分权重误差指标与最终任务质量。',
        '会把分组 scale 等元数据计入内存。',
        '知道 INT4 可能比 INT8 慢，必须测端到端。',
      ],
      safety: '示例不修改真实模型。生产量化前后应保留原权重、记录校准集与配置，并验证越界、异常值、敏感层和安全行为，避免为了省内存静默改变关键输出。',
    },
    boundaries: {
      blocks: [
        '权重内存超过设备容量',
        '推理受权重读取带宽限制',
        '需要降低模型存储与传输成本',
      ],
      notBlocks: [
        '激活或 KV cache 占用过大',
        '所有算子都有低位宽内核',
        '量化后任务质量与安全性自动保持',
        '无限降低位宽而仍保持精度',
      ],
    },
  },
  {
    id: 'llm-serving',
    track: 'llm',
    title: '服务：把 Token 生成变成可运营系统',
    english: 'PREFILL / DECODE / CONTINUOUS BATCHING',
    summary: '模型服务把请求接收、排队、Prefill、Decode 和返回连接成系统。Prefill 并行处理整段提示，Decode 逐步产生 token；TTFT 衡量首 token 等待，TPOT 衡量后续 token 间隔。Continuous batching（连续批处理）在请求完成时立即补入新请求，提高设备利用率；代价是调度、KV 容量、队列与背压必须共同设计。',
    icon: 'workflow',
    group: '生成与推理',
    dependencies: ['llm-sampling', 'llm-kv-cache', 'llm-quantization'],
    dependents: [],
    philosophy: {
      problem: '真实请求长度、输出长度和到达时间都不同。静态批次必须等待慢请求，GPU 可能空转；无限接收又会撑爆 KV 显存并拉长排队时间。',
      rejects: '服务优化不是只把 batch size 调大，也不是只看每秒 token 数。高吞吐可能伴随少数请求极慢，平均延迟也可能掩盖排队尾部。',
      counter: '反直觉的是，continuous batching 不保证每个请求都更快。它通过及时填空槽提升整体利用率，但新请求仍可能因显存准入、排队和 Prefill 竞争而等待。',
    },
    design: {
      abstractions: [
        { name: 'Request / queue', role: '请求包含到达时间、提示长度、输出上限和租户信息；队列保存尚未获得执行槽位的请求。' },
        { name: 'Prefill', role: '并行处理提示 token、建立 KV cache，并产生第一个输出 token 的阶段。' },
        { name: 'Decode iteration', role: '对当前活跃请求各生成一个 token 的迭代；不同请求可在不同迭代开始或结束。' },
        { name: 'TTFT', role: 'Time To First Token，从请求到达到首 token 返回的时间，包含排队、Prefill 和调度。' },
        { name: 'TPOT', role: 'Time Per Output Token，首 token 之后平均每个输出 token 的间隔，反映生成流畅度。' },
        { name: 'Continuous batching', role: '每次迭代动态维护活跃集合，完成的请求离开、排队请求补入，而不是固定等待整批结束。' },
        { name: 'Backpressure', role: '队列或准入达到上限时拒绝、限流或降级新请求，以保护已有请求和系统容量。' },
        { name: 'Tail latency', role: '延迟分布尾部的慢请求指标，例如 P95/P99 或本例最大 TTFT；比平均值更敏感于排队。' },
      ],
      principles: [
        '把排队计入 TTFT：只测 Prefill 会漏掉用户真正等待的入口队列与调度延迟。',
        '区分 Prefill 与 Decode：前者通常计算密集且可并行，后者每步新增一个 token 且受 KV 带宽影响。',
        '连续批处理按迭代调度：请求长度不同，完成时间不同，空出的槽位可以立即补入，而不是等静态批次对齐。',
        '准入要看 KV 容量：token 预算、最大上下文、活跃请求和待处理请求共同决定何时背压。',
        '同时报告吞吐与尾延迟：只优化总 token/s 可能把成本转嫁给少数请求，应记录 TTFT、TPOT 与拒绝率。',
        '事件顺序要确定：同一时刻先完成释放、再准入补入，还是相反，会改变教学模拟结果。',
      ],
      history: [
        {
          when: '2010s',
          what: '批处理与请求队列用于提升推理硬件利用率',
          why: '单请求往往无法充分利用并行计算与内存带宽。',
        },
        {
          when: '2022 起',
          what: 'Orca 等工作推动 iteration-level scheduling',
          why: '按迭代动态调度可减少长输出请求对短请求的阻塞。',
        },
        {
          when: '2023 起',
          what: 'PagedAttention、continuous batching 与容量准入组合落地',
          why: '长上下文服务需要在吞吐、TTFT、KV 碎片与尾延迟之间精细权衡。',
        },
      ],
    },
    capabilities: [
      { name: '阶段拆分', sentence: '把提示处理与逐 token 生成分开观察，定位首 token 和后续延迟。' },
      { name: '延迟度量', sentence: '用 TTFT、TPOT 与完成时间描述排队、首 token 和流式体验。' },
      { name: '动态批处理', sentence: '在每次 Decode 迭代补入新请求，减少静态批次的空转。' },
      { name: '容量准入', sentence: '按活跃槽位、KV 预算和队列上限决定接收、等待或拒绝。' },
      { name: '吞吐权衡', sentence: '用同一离散事件模型比较静态批次、连续批处理和背压策略。' },
    ],
    path: {
      intent: '用三个到达时间和长度各异的请求，先计算静态批次，再用 max_active=2 的连续批处理模拟 Prefill/Decode；最后把队列上限设为 0、2、6，观察背压如何改变拒绝与排队尾部。',
      environment: '教学离散事件模型，时间单位 ms。Prefill 每提示 token 1 ms，Decode 每 10 ms 一轮；同一事件时刻先完成并释放槽位，再准入等待请求。模型不运行真实神经网络。',
      steps: [
        {
          title: '接收请求并记录到达',
          description: 'R1 在 0 ms 到达，提示 8、输出 6；R2、R3 都在 1 ms 到达，分别提示 4/6、输出 1/2。到达时间进入 TTFT，而不是从 Prefill 才开始计时。',
          terms: [
            { name: 'Arrival time', definition: '请求进入服务系统的时间；TTFT 从此刻开始计算。' },
            { name: 'Prompt / output length', definition: '输入提示与计划输出 token 数，决定 Prefill 和 Decode 工作量。' },
          ],
          state: 'R1=(arrival=0,prompt=8,output=6)；R2=(1,4,1)；R3=(1,6,2)。',
        },
        {
          title: '计算静态批次的 Prefill',
          description: '静态批次等待所有请求到齐，在 1 ms 开始，以最长提示 8 ms 完成 Prefill。三个请求一起进入 Decode，短请求 R2 也只能等到批次首轮。',
          terms: [
            { name: 'Static batching', definition: '固定一组请求共同开始和结束的批处理，短请求可能被长请求阻塞。' },
            { name: 'Batch padding', definition: '为对齐不同长度产生的无效位置；真实系统还需按 mask 和 KV 单独处理。' },
          ],
          state: 'static start=1；prefill_done=9；first_decode_tick=19。',
        },
        {
          title: '计算静态批次指标',
          description: 'R1、R2、R3 首 token 分别在 19、19、19 ms，完成于 69、19、29 ms。TTFT 为 19、18、18，平均 18.333 ms；TPOT 为 10 ms。',
          terms: [
            { name: 'TTFT', definition: 'first_token_time-arrival_time；本例包含等待静态批次的时间。' },
            { name: 'TPOT', definition: '(done-first)/(output-1)，仅对多于一个输出 token 的请求定义。' },
          ],
          state: 'static TTFT=[19,18,18]；avg=18.333；TPOT=10.000；makespan=69。',
        },
        {
          title: '启动连续批处理',
          description: 'R1 在 0 ms 占一个槽，R2 在 1 ms 占第二个槽，R3 排队。10 ms 第一轮 Decode 后 R2 完成并释放槽位，R3 随即 Prefill，不必等 R1 完成。',
          terms: [
            { name: 'Active set', definition: '当前占用执行槽位的请求集合；连续批处理每轮动态更新。' },
            { name: 'Slot refill', definition: '请求完成后立即用等待请求补上空槽，减少设备空转。' },
          ],
          state: 'max_active=2；10 ms R2 完成；R3 在 10 ms 获准 Prefill。',
        },
        {
          title: '计算连续批处理指标',
          description: 'R1、R2、R3 首 token 在 10、10、20 ms，完成于 60、10、30 ms。TTFT=[10,9,19]，平均 12.667 ms；TPOT=10 ms，makespan=60。总输出 9 token，吞吐由 9/69 升到 9/60。',
          terms: [
            { name: 'Makespan', definition: '最后一个请求完成的时间；本例同时作为固定批次的吞吐计算窗口。' },
            { name: 'Throughput', definition: '完成输出 token 数除以时间；本例静态约 0.1304 token/ms，连续为 0.1500。' },
          ],
          state: 'continuous TTFT=[10,9,19]；avg=12.667；TPOT=10.000；makespan=60。',
        },
        {
          title: '加入队列上限与背压',
          description: '另一组六个请求串行服务。max_queue=0 只接收 A，立即拒绝其余；max_queue=2 接收 A/B/C、拒绝 D/E/F；max_queue=6 接收全部，但最大排队等待从 0 增到 132 ms。',
          terms: [
            { name: 'Queue wait', definition: '请求到达后等待执行槽位的时间，不计自身 Prefill 与 Decode 服务时间。' },
            { name: 'Backpressure', definition: '达到容量上限时拒绝或限流，防止排队无限增长拖垮所有请求。' },
          ],
          state: 'queue=0/2/6 时 accepted=1/3/6；tail_queue_wait=0/81/132 ms。',
        },
        {
          title: '选择服务目标并持续观测',
          description: '若优先交互体验，应限制排队并监控 TTFT/TPOT；若优先离线吞吐，可扩大队列但需 SLA 限制尾延迟。真实系统还要考虑 Prefill/Decode 干扰、KV 分页、租户公平和取消。',
          terms: [
            { name: 'SLA', definition: '服务等级协议，例如 TTFT 上限、TPOT 上限和可用性目标。' },
            { name: 'P95 / P99', definition: '95% 或 99% 请求不超过的延迟值，用于观察平均延迟掩盖的慢请求。' },
          ],
          state: '依据吞吐、尾延迟、拒绝率与资源峰值共同选择准入策略。',
        },
      ],
      stateTable: {
        columns: ['步骤', '到达 / 时间', '阶段', '调度动作', '指标变化', '权衡与边界'],
        rows: [
          ['1 请求到达', '0 / 1 ms', '入队', '记录 prompt/output', '启动 TTFT 计时', '到达波动影响排队'],
          ['2 静态 Prefill', '1 到 9 ms', 'Prefill', '等待整批并取最长提示', '首轮 Decode 在 19 ms', '短请求被长请求阻塞'],
          ['3 静态 Decode', '19 / 29 / 69 ms', 'Decode', '三请求共同迭代', 'TTFT avg=18.333', 'makespan=69'],
          ['4 连续调度', '10 ms', '完成→准入', 'R2 释放，R3 补入', '避免静态等待', '需维护动态活跃集'],
          ['5 连续指标', '10 / 20 / 30 / 60 ms', 'Decode', '按各自输出长度结束', 'TTFT avg=12.667', '吞吐 0.1500 token/ms'],
          ['6 背压', '六请求场景', '队列准入', 'queue 上限 0/2/6', '接收 1/3/6', '尾等待 0/81/132 ms'],
          ['7 运营选择', '持续观测', '调度与限流', '按 SLA 选择策略', '看吞吐与 P95/P99', '平均快不代表尾部可接受'],
        ],
      },
      summary: '推理服务用离散事件调度把 Prefill、Decode、KV 容量和队列连接起来；连续批处理提升利用率，但吞吐、TTFT、TPOT 与尾延迟必须一起度量，背压则给容量设置明确边界。',
    },
    costs: [
      { choice: '静态大批次', cost: '某些负载下内核效率高，但短请求等待长请求，尾部延迟和资源空转可能增加。', misread: '“Batch 越大，所有请求都越快。”' },
      { choice: 'Continuous batching', cost: '及时补入请求提高利用率，却增加每轮调度、KV 管理和长短请求干扰。', misread: '“连续批处理保证每个请求 TTFT 都下降。”' },
      { choice: '扩大输入队列', cost: '减少拒绝、提高利用率，却线性推高排队等待并占用更多请求元数据。', misread: '“队列无限大就不会丢请求，所以没有代价。”' },
      { choice: '严格背压', cost: '保护已有请求和显存，但会增加拒绝率，需要重试、限流和用户提示。', misread: '“拒绝请求只影响客户端，不影响服务指标。”' },
    ],
    example: {
      title: '用离散事件比较批处理、TTFT 与背压',
      intent: '第一条命令对同一组三请求计算静态批次和连续批处理，打印首 token、完成时间、TTFT、TPOT 与 makespan；第二条命令改变队列上限，观察接收数、拒绝数和最大排队等待。',
      setup: '时间单位为 ms，Prefill=1 ms/token，Decode=10 ms/轮。静态批次等待到齐，以最长提示 Prefill；连续批次最多 2 个活跃请求，并在同一时刻先完成释放、再补入。第二条为单服务槽、六请求模型，队列上限分别为 0、2、6。所有事件固定，不使用 GPU、网络或模型。',
      terms: [
        { name: 'Prefill / Decode', definition: 'Prefill 并行处理提示并建立缓存；Decode 每轮为活跃请求生成一个 token。' },
        { name: 'TTFT / TPOT', definition: 'TTFT 是请求到首 token 的时间；TPOT 是首 token 后平均每个输出 token 的间隔。' },
        { name: 'Continuous batching', definition: '每轮动态补入请求的批处理；请求不必等整批一起结束。' },
        { name: 'Backpressure', definition: '队列达到上限后拒绝或限流，以限制内存和排队尾延迟。' },
      ],
      diagram: {
        kind: 'flow',
        title: '请求到达、执行、完成与补位',
        caption: '实线是事件顺序，虚线是队列准入；容量上限决定系统何时拒绝而不是无限等待。',
        items: [
          { title: '到达与排队', detail: '记录到达时间、提示和输出长度；无执行槽时进入有界队列。', tag: '入口', tone: 'blue' },
          { title: 'Prefill', detail: '处理提示、建立 KV；TTFT 从到达起算，包含之前的排队。', tag: '首 token 前', tone: 'orange' },
          { title: 'Decode 迭代', detail: '活跃请求每轮各生成一个 token，记录 TPOT 与当前 KV 占用。', tag: '流式输出', tone: 'green' },
          { title: '完成与补位', detail: '先释放完成请求的槽位，再准入等待请求；这就是连续批处理。', tag: '动态调度', tone: 'blue' },
          { title: '背压', detail: '队列或 KV 达上限时拒绝、限流或降级，避免尾延迟失控。', tag: '容量边界', tone: 'orange' },
        ],
        footnote: '本例用固定时间表展示因果事件顺序；真实调度还需处理 Prefill/Decode 干扰、抢占、取消和租户公平。',
      },
      commands: [
        {
          title: '比较静态批次与连续批处理的延迟和完成时间',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
requests = [('R1', 0, 8, 6), ('R2', 1, 4, 1), ('R3', 1, 6, 2)]
def metrics(records):
    ttfts = [r['first'] - r['arrival'] for r in records]
    tpots = [(r['done'] - r['first']) / (r['output'] - 1) for r in records if r['output'] > 1]
    return ttfts, sum(tpots) / len(tpots), max(r['done'] for r in records)
start = max(r[1] for r in requests)
prefill_done = start + max(r[2] for r in requests)
static = [dict(name=name, arrival=arrival, output=output,
               first=prefill_done + 10,
               done=prefill_done + 10 + (output - 1) * 10)
          for name, arrival, prompt, output in requests]
print('static records=' + repr([(r['name'], r['first'], r['done']) for r in static]))
print(f'static TTFT={metrics(static)[0]} avg={sum(metrics(static)[0])/3:.3f} TPOT={metrics(static)[1]:.3f} makespan={metrics(static)[2]}')
waiting, active, finished = list(requests), [], []
for t in range(0, 200):
    if t > 0 and t % 10 == 0:
        for item in list(active):
            req = item['req']
            if item['ready'] <= t:
                item['tokens'] += 1
                if item['tokens'] == 1:
                    item['first'] = t
                if item['tokens'] == req[3]:
                    finished.append(dict(name=req[0], arrival=req[1], output=req[3], first=item['first'], done=t))
                    active.remove(item)
    for req in list(waiting):
        if req[1] <= t and len(active) < 2:
            active.append({'req': req, 'ready': t + req[2], 'tokens': 0, 'first': None})
            waiting.remove(req)
    if len(finished) == len(requests):
        break
ordered = sorted(finished, key=lambda r: r['name'])
print('continuous records=' + repr([(r['name'], r['first'], r['done']) for r in ordered]))
print(f'continuous TTFT={metrics(ordered)[0]} avg={sum(metrics(ordered)[0])/3:.3f} TPOT={metrics(ordered)[1]:.3f} makespan={metrics(ordered)[2]}')
print('continuous fills the freed slot after R2 finishes instead of waiting for the static batch')
PY`,
          output: `static records=[('R1', 19, 69), ('R2', 19, 19), ('R3', 19, 29)]
static TTFT=[19, 18, 18] avg=18.333 TPOT=10.000 makespan=69
continuous records=[('R1', 10, 60), ('R2', 10, 10), ('R3', 20, 30)]
continuous TTFT=[10, 9, 19] avg=12.667 TPOT=10.000 makespan=60
continuous fills the freed slot after R2 finishes instead of waiting for the static batch`,
          expect: '连续批处理把平均 TTFT 从 18.333 降到 12.667 ms，makespan 从 69 降到 60；本例 TPOT 不变。',
          note: 'R3 在 R2 于 10 ms 完成后补入，20 ms 首 token、30 ms 完成；这个模型没有模拟真实 GPU 的 Prefill/Decode 干扰。',
        },
        {
          title: '改变队列上限，观察背压、拒绝与尾等待',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
arrivals = [('A', 0, 8, 6), ('B', 0, 4, 1), ('C', 1, 6, 2),
            ('D', 2, 3, 1), ('E', 3, 5, 1), ('F', 4, 2, 2)]
def simulate(max_queue):
    active_end, queue, records = None, [], []
    for name, arrival, prompt, output in arrivals:
        if active_end is None or active_end <= arrival:
            start = arrival
        elif len(queue) < max_queue:
            start = None
            queue.append((name, arrival, prompt, output))
        else:
            records.append((name, 'rejected', 0, 0))
            continue
        if start is not None:
            service = prompt + output * 10
            active_end = start + service
            records.append((name, 'accepted', start, active_end))
        while active_end is not None and active_end <= arrival and queue:
            queued = queue.pop(0)
            service = queued[2] + queued[3] * 10
            start = active_end
            active_end = start + service
            records.append((queued[0], 'accepted', start, active_end))
    while queue:
        queued = queue.pop(0)
        service = queued[2] + queued[3] * 10
        start = active_end
        active_end = start + service
        records.append((queued[0], 'accepted', start, active_end))
    accepted = [r for r in records if r[1] == 'accepted']
    waits = [r[2] - next(a[1] for a in arrivals if a[0] == r[0]) for r in accepted]
    return records, max(waits, default=0), active_end
for cap in [0, 2, 6]:
    records, tail_wait, makespan = simulate(cap)
    admitted = [r[0] for r in records if r[1] == 'accepted']
    rejected = [r[0] for r in records if r[1] == 'rejected']
    print(f'max_queue={cap} admitted={admitted} rejected={rejected} tail_queue_wait={tail_wait} makespan={makespan}')
print('backpressure trades rejection for bounded memory and lower queueing delay')
PY`,
          output: `max_queue=0 admitted=['A'] rejected=['B', 'C', 'D', 'E', 'F'] tail_queue_wait=0 makespan=68
max_queue=2 admitted=['A', 'B', 'C'] rejected=['D', 'E', 'F'] tail_queue_wait=81 makespan=108
max_queue=6 admitted=['A', 'B', 'C', 'D', 'E', 'F'] rejected=[] tail_queue_wait=132 makespan=158
backpressure trades rejection for bounded memory and lower queueing delay`,
          expect: '队列上限越大，接收越多，但最大排队等待从 0 增到 81、132 ms；拒绝与尾延迟之间存在直接权衡。',
          note: '真实服务还受 KV 显存、最大上下文和租户配额约束；本例 tail_queue_wait 只计算排队，不包含服务时间。',
        },
      ],
      checkpoints: [
        '能区分 Prefill、Decode、TTFT 与 TPOT。',
        '能解释连续批处理为何在请求完成时补入新请求。',
        '知道吞吐提高不保证每个请求延迟下降。',
        '能把队列和 KV 容量纳入准入与背压。',
        '会同时观察平均指标、P95/P99 和拒绝率。',
      ],
      safety: '示例不接收真实请求。生产服务应设置最大上下文、输出上限、租户配额、超时与取消，并避免在日志中记录完整提示、KV 或敏感输出。',
    },
    boundaries: {
      blocks: [
        '把单次模型调用变成可排队、可观测的推理服务',
        '长短请求混合时提高设备利用率',
        '用 TTFT、TPOT、吞吐和尾延迟做容量决策',
      ],
      notBlocks: [
        '单次 Prefill 或 Decode 本身的模型质量',
        '无限 KV 显存与无限队列',
        '所有租户的公平性自动保证',
        '只优化吞吐而不约束尾延迟',
      ],
    },
  },
]
