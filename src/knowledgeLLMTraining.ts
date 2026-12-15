// 大模型训练与对齐课程：用离线常量实验解释训练目标，而非训练真实模型。
import type { KnowledgeModule } from './knowledgeTypes'

/** 四个模块按预训练、微调、对齐、推理的依赖顺序排列；dependents 由聚合层重算。 */
export const llmTrainingModules: KnowledgeModule[] = [
  {
    id: 'llm-pretraining',
    track: 'llm',
    title: '预训练：在海量文本上预测下一个 Token',
    english: 'PRETRAINING / NEXT TOKEN PREDICTION',
    summary: '预训练（pre-training）是让模型在许多文本上反复做同一件事：根据前面的内容，预测下一个 Token。Token 是文本切分后的最小处理单位，可能是一个字、词的一部分或标点。训练调整模型内部参数（决定预测结果的数值），使真实下一个 Token 的概率更高。这里用几行中文展示计数概率、交叉熵与损失；真实模型使用神经网络，但目标仍是预测下一个 Token，不是由人逐条讲解世界。',
    icon: 'database',
    group: '训练与对齐',
    dependencies: ['llm-representation'],
    dependents: [],
    philosophy: {
      problem: '模型没有内置的语法、知识和答题规则。预训练提供一条可大规模自动出题的路：把已有文本前面的部分作为输入，把紧随其后的真实 Token 作为答案。每段文本都能产生许多这样的练习，无需人工给每个答案写解释。',
      rejects: '“预训练就是背完整本书”“训练集loss下降说明理解人类”“模型只是数据库查表”都不准确。参数会被许多样本共同塑造，记忆与泛化（对没见过的组合也能处理）同时存在；预测准确并不能单独证明理解、真实或安全。',
      counter: '反直觉的是，文本里没有出现过的组合也可能被正确预测，而训练文本里的原句也可能被遗忘。逐字复现属于记忆，换一种问法仍答对才更接近泛化；两者都不能直接等同于人类式理解。',
    },
    design: {
      abstractions: [
        { name: '训练语料', role: '预训练读入的大量文本；来源、覆盖、去重和许可决定模型见过哪些表达，也决定哪些群体会被遗漏。' },
        { name: 'Token 序列', role: '文本切分后的单位序列；每个位置用之前的位置预测下一个，长序列提供更多练习。' },
        { name: '条件概率', role: '给定前文后下一个 Token 的概率分布；不同候选的概率之和为 1，模型最终可从中采样。' },
        { name: '交叉熵损失', role: '衡量概率分布与真实下一个 Token 不符程度的数值；正确 token 概率越高，损失越小，零概率对应无穷大损失。' },
        { name: '参数与优化', role: '参数是模型训练调整的内部数值，优化器根据损失误差逐步调整它们；本例只做计数，不执行神经网络更新。' },
      ],
      principles: [
        '训练信号来自文本本身：前文是输入，紧邻的真实后继是标签，不要求人工为每个位置编写答案。',
        '目标必须与评估分开：在训练文本上复现只能说明拟合，需要未见文本、不同领域和事实核查检验覆盖与泛化。',
        '数据覆盖是能力边界：重复某领域会提高相关表达概率，却可能牺牲少见语言、小众知识和少数群体表述。',
        '概率不是事实证书：模型可以给错误答案高概率，也可以给正确答案低概率；损失只是与训练目标的偏差。',
        '切分与词表是实验前提：字符、子词和词作为 Token 会改变位置数量和概率分母，跨语言比较损失前必须统一口径。',
        '语料配比也是选择：重复网页可能提升流畅度，却挤占科学、少数语言和高质量长文的训练份额。',
        '训练数据要可追溯：记录来源、许可和处理版本，才能在偏见或隐私问题出现时定位并删除影响。',
        '零概率处理要显式：拒绝、回退或平滑是不同产品决定，不能在结果里悄悄混用。',
        '训练目标只是预测分布：模型没有从损失自动获得真实性、授权或价值判断。',
      ],
      history: [
        {
          when: '1948—1990s',
          what: '信息论与统计语言模型用上下文估计下一个词的概率',
          why: '交叉熵提供了可计算的预测误差，计数模型展示了语言规律如何从数据中估计。',
        },
        {
          when: '2017',
          what: 'Transformer 架构提出',
          why: '注意力机制能并行处理长距离上下文，为大规模神经网络预训练提供可扩展基础。',
        },
        {
          when: '2018—2020',
          what: '自回归语言模型扩展到数十亿参数与大规模语料',
          why: '预测下一 Token 的简单目标配合规模，涌现出翻译、摘要等无需专门训练的能力，但幻觉与数据偏见仍在。',
        },
      ],
    },
    capabilities: [
      { name: '下一 Token 预测', sentence: '把任意文本变成大量可自动校验的预测练习，形成预训练的主目标。' },
      { name: '统计规律学习', sentence: '从上下文中估计搭配、句法和主题连续性，而不是只保存孤立句子。' },
      { name: '分布估计', sentence: '为每个可能的下一个 Token 给出相对概率，为采样和损失计算提供输入。' },
      { name: '覆盖诊断', sentence: '用训练、留出和未见表达检查记忆、泛化与数据缺口，避免只看平均损失。' },
      { name: '数据去重', sentence: '识别重复网页与训练评估重叠，避免同一内容同时制造高分和虚假泛化。' },
      { name: '配比控制', sentence: '调整不同领域和语言的数据比例，在通用能力与目标领域覆盖之间做显式取舍。' },
      { name: '记忆检查', sentence: '用原文复现和近似复现区分参数记住了什么，但不能把复现误判为理解。' },
      { name: '损失对比', sentence: '在相同切分、词表和评估文本下比较损失，避免口径变化伪装成模型进步。' },
      { name: '数据来源治理', sentence: '追踪语料出处与处理版本，为授权、删除和偏见调查提供依据。' },
    ],
    path: {
      intent: '用四句虚构中文演示“前文 → 下一 Token”的训练题，再从计数得到概率、计算交叉熵，最后用一句没见过的组合检查数据覆盖与记忆的边界。',
      environment: '纯内存字符级语言模型：字符就是这里的 Token。训练文本为“海水是咸的”“海水很蓝”“天空是蓝的”“天空很高”，共 18 个字符、10 个不同字符。平滑常量 α=1（拉普拉斯平滑，给未见候选也留非零概率）；教学模型没有神经网络。',
      steps: [
        { title: '切分文本并排出预测位置',
          description: '把每句话看成字符序列，从第二个字符开始，前面的部分是前文，当前字符是答案。本例按整句独立计数，不跨句连接，因此每个位置都有明确上下文和真实后继。',
          terms: [{ name: '语料', definition: '模型学习的文本集合；本例只有四句虚构文本，真实预训练语料远大于此。' }, { name: '字符级切分', definition: '把每个汉字和标点当作一个 Token 的教学简化；真实切分可能把一个词拆成多个 Token。' }],
          state: '四句话形成 14 个预测位置，每个位置保存“前文最后一个字符 → 真实下一字符”。',
        },
        { title: '统计上下文后的后继次数',
          description: '“海”后面两次都是“水”，于是 未平滑时 P(水|海)=2/2=1；“水”后面一次是“是”、一次是“很”，两者各为 1/2。条件概率是在已知前文后重新归一化的分布，不是全语料频率。',
          terms: [{ name: '条件概率', definition: '已知某个条件后事件发生的概率，记作 P(下一个|前文)；本例条件就是前一个字符。' }, { name: '归一化', definition: '把同一上下文下所有候选的概率调整为总和等于 1 的过程。' }],
          state: '计数表包含“海→水 2”“水→是 1、很 1”“天→空 2”等关系，尚未计算损失。',
        },
        { title: '用平滑保留未见候选概率',
          description: '若某后继没出现，纯计数会给出零概率，一旦它恰好是真实答案，交叉熵会无穷大。拉普拉斯平滑给词表每个候选加 α=1，再相应扩大分母；这能计算，却不代表模型真的学会未见组合。',
          terms: [{ name: '词表', definition: '模型允许输出的全部 Token 集合；本例词表由训练文本中的 10 个不同字符组成。' }, { name: '平滑', definition: '给低计数或零计数候选分配少量概率的数值技巧，避免偶然未见事件导致无穷大损失。' }],
          state: '“海”后水的平滑概率为 3/12=0.25，“水”后是和/很均为 2/12≈0.1667；所有上下文覆盖完整词表，未见组合损失变为有限值。',
        },
        { title: '计算交叉熵并求平均损失',
          description: '对一个真实后继 y，损失是 −log P(y|前文)。自然对数底为 e；正确概率 1 时损失为 0，概率 1/2 时约为 0.6931。把所有位置平均得到语料平均损失，训练优化通常试图降低它。',
          terms: [{ name: '交叉熵', definition: '用模型给真实答案分配的概率衡量预测误差，分类任务中等价于负对数似然损失。' }, { name: '平均损失', definition: '所有训练位置损失之和除以位置数，避免长文本仅因位置多而支配目标。' }],
          state: '未平滑时“水→是”的损失为 0.6931；加入 α=1 后同一位置为 1.7918；“海→水”的平滑损失为 1.3863，14 个位置的平均平滑损失为 1.6635。',
        },
        { title: '留出组合并区分记忆与覆盖',
          description: '训练文本完整出现不代表模型能处理“海水结冰”：如果“冰”不在词表，模型根本无法输出它；若在词表但没在“水”后出现，只能靠平滑硬猜。模型还必须能处理未见表达，而不是只复现原句。',
          terms: [{ name: '留出集', definition: '不参与训练、专门用于检查泛化的数据；不能用它反复调参后再称为独立测试。' }, { name: '数据覆盖', definition: '训练数据对语言、领域和人群的代表程度；缺口不能靠降低平均损失自动消失。' }],
          state: '原句复现与未见组合分别得到检查结果，词表外目标被明确标记为不可输出。',
        },
        { title: '根据损失更新参数并重复',
          description: '真实模型把预测概率送入神经网络，用反向传播计算每个参数对损失的梯度，再由优化器小步更新参数。本例没有参数可更新，计数概率在语料不变时不会自己变好；增加数据或改变模型才会改变结果。',
          terms: [{ name: '梯度', definition: '损失对某个参数变化方向的敏感程度，指出怎样微调参数可能降低损失。' }, { name: '反向传播', definition: '从输出端的损失出发，逐层计算参数梯度的算法；不是把训练文本倒序阅读。' }],
          state: '计数演示到此结束；真实训练进入下一批文本、前向预测、损失、梯度和参数更新的循环。',
        },
      ],
      stateTable: {
        columns: ['阶段', '输入', '核心操作', '可核对状态', '关键边界'],
        rows: [
          ['切分', '4 句 / 18 字符', '整句字符序列', '14 个预测位置', '不跨句计数'],
          ['计数', '前文 + 真实后继', '按最后字符聚合', '海→水 2；水→是 1、很 1', '不等于神经网络'],
          ['平滑', '10 字符词表', '每候选次数 + 1', '海后水 3/12；水后是/很 2/12', 'α=1 为教学常量'],
          ['损失', '真实下一字符', '-log 概率', '未平滑水→是 1/2 → 0.6931；平滑后 → 1.7918', '低损失不是事实证明'],
          ['留出', '海水结冰', '检查词表与覆盖', '冰不在词表', '复现不等于泛化'],
          ['更新', '批次 + 梯度', '优化器调参', '本计数模型无参数', '真实模型需大量迭代'],
        ],
      },
      summary: '预训练把文本转成下一 Token 预测题，以概率和损失为信号调整参数。计数模型让机制可见，但平均损失、训练文本复现与真正理解之间不能画等号。',
    },
    costs: [
      { choice: '扩大数据覆盖', cost: '需要更多存储、清洗和算力，还要处理许可、隐私与重复内容。', misread: '“数据越多，所有能力都会同比变好。”' },
      { choice: '缩小词表', cost: '输出层更小、训练更快，但词外字符或稀有词可能无法表示。', misread: '“词表里没有的内容，模型可以通过概率补出来。”' },
      { choice: '优化平均损失', cost: '训练目标明确且可自动计算，却可能被高频、重复或模板化样本主导。', misread: '“平均损失最低的模型一定最可靠。”' },
      { choice: '延长训练轮数', cost: '可能更充分拟合语料，却增加算力消耗，并在数据重复或过窄时放大记忆。', misread: '“训练越久，未见任务必然越好。”' },
      { choice: '建立留出评估', cost: '能发现过拟合和覆盖问题，但需要隔离数据、固定口径并持续维护。', misread: '“看过评估集再调参，它仍是完全独立的测试。”' },
    ],
    example: {
      title: '从四句文本计算下一字符概率与未见组合损失',
      intent: '第一段展示小语料计数、平滑和训练序列交叉熵；第二段检查原句复现与词表外目标。全部语料、α=1 和评价序列均为教学常量，不联网、不读取文件、不下载模型。',
      setup: '打开终端（输入命令的程序），复制整段命令并回车。命令先检查 python3，找不到就用 python；Python 是这里使用的编程语言，标准库是语言自带、无需额外安装的模块。-X utf8 让中文按 UTF-8 处理。heredoc 是把整段代码交给解释器的写法。字典保存“前文末字符 → 后继计数”，math.log 计算自然对数；损失四舍五入到小数点后四位，概率保留 Python 默认浮点格式。',
      terms: [
        { name: 'counts', definition: 'counts 是计数字典；counts[前文][后继] 表示该后继在该前文后出现的次数。' },
        { name: 'alpha', definition: 'alpha 是平滑常量，本实验固定为 1；它不是从数据训练出来的超参数。' },
        { name: 'loss', definition: 'loss 是单个预测位置的交叉熵；本例用 -log(真实后继概率) 计算。' },
      ],
      diagram: {
        kind: 'flow',
        title: '文本被转化为可计算的预测练习',
        caption: '前文提供条件，真实后继提供标签，损失提供误差；计数只是神经网络训练的微型投影。',
        items: [
          { title: '四句训练文本', detail: '18 个字符，按整句切分。', tag: '语料', tone: 'blue' },
          { title: '计数与平滑', detail: '估计每个候选的下一字符概率。', tag: '机制', tone: 'muted' },
          { title: '交叉熵', detail: '真实后继概率越低，损失越高。', tag: '目标', tone: 'orange' },
          { title: '留出检查', detail: '复现、泛化与词表覆盖分开判断。', tag: '评估', tone: 'green' },
        ],
        footnote: '字符级、整句计数、α=1 都是教学简化，不代表真实大模型的分词器或训练配置。',
      },
      commands: [
        {
          title: '统计小语料的下一字符概率并计算训练损失',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json, math
from collections import Counter
# 教学常量：四句虚构语料；按字符切分且不跨句。
sentences = ['海水是咸的', '海水很蓝', '天空是蓝的', '天空很高']
alpha = 1
counts = {}
for sentence in sentences:
    for previous, target in zip(sentence, sentence[1:]):
        counts.setdefault(previous, Counter())[target] += 1
vocab = sorted(set(''.join(sentences)))
def probability(previous, target):
    # 拉普拉斯平滑：分子加 1，分母增加词表大小乘 alpha。
    total = sum(counts.get(previous, {}).values())
    return (counts.get(previous, {}).get(target, 0) + alpha) / (total + alpha * len(vocab))
losses = [-math.log(probability(a, b)) for s in sentences for a, b in zip(s, s[1:])]
raw_hai = counts['海']['水'] / sum(counts['海'].values())
raw_shui = counts['水']['是'] / sum(counts['水'].values())
print(json.dumps({'vocab_size': len(vocab), 'raw_hai_to_shui': raw_hai, 'raw_shui_to_shi': raw_shui, 'smoothed_hai_to_shui': probability('海', '水'), 'smoothed_shui_to_shi': probability('水', '是'), 'smoothed_shui_to_hen': probability('水', '很'), 'first_smoothed_loss': round(losses[0], 4), 'mean_smoothed_loss': round(sum(losses) / len(losses), 4)}, ensure_ascii=False))
PY`,
          output: '{"vocab_size": 10, "raw_hai_to_shui": 1.0, "raw_shui_to_shi": 0.5, "smoothed_hai_to_shui": 0.25, "smoothed_shui_to_shi": 0.16666666666666666, "smoothed_shui_to_hen": 0.16666666666666666, "first_smoothed_loss": 1.3863, "mean_smoothed_loss": 1.6635}',
          expect: '词表大小为 10；未平滑“海→水”为 1.0、“水→是”为 0.5；加入 α=1 后分别降为 0.25 和约 0.1667。首个平滑损失 1.3863，14 个位置平均为 1.6635。',
          note: '平滑把概率分给未见候选，因此训练位置损失会上升；它换取有限损失与可计算性，不是在增加真实知识。未平滑水→是的 1/2 对应 0.6931，平滑后 2/12 对应 1.7918；海→水的平滑概率 3/12 对应 1.3863。',
        },
        {
          title: '区分训练原句复现与未见组合',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json, math
from collections import Counter
# 教学常量与上一段相同，保证两次实验可逐项对照。
sentences = ['海水是咸的', '海水很蓝', '天空是蓝的', '天空很高']
alpha = 1
counts = {}
for sentence in sentences:
    for previous, target in zip(sentence, sentence[1:]):
        counts.setdefault(previous, Counter())[target] += 1
vocab = sorted(set(''.join(sentences)))
def loss_for(previous, target):
    total = sum(counts.get(previous, {}).values())
    p = (counts.get(previous, {}).get(target, 0) + alpha) / (total + alpha * len(vocab))
    return None if target not in vocab else round(-math.log(p), 4)
print(json.dumps({'seen_sentence': '海水是咸的' in sentences, 'novel_sentence': '海水结冰', 'next_after_shui_is_bing_loss': loss_for('水', '冰'), 'bing_in_vocab': '冰' in vocab, 'known_shi_loss': loss_for('水', '是')}, ensure_ascii=False))
PY`,
          output: '{"seen_sentence": true, "novel_sentence": "海水结冰", "next_after_shui_is_bing_loss": null, "bing_in_vocab": false, "known_shi_loss": 1.7918}',
          expect: '训练原句复现为 true，“海水结冰”不在训练文本；词表外目标“冰”的损失为 null，而平滑后“水→是”的有限损失为 1.7918。',
          note: 'known_shi_loss 计算的是已知后继“是”：次数为 1，平滑后概率为 2/12，因此损失为 -log(2/12)=1.7918。null 表示本例拒绝计算词表外目标，而不是零风险。',
        },
      ],
      checkpoints: ['能解释 Token、参数、条件概率和交叉熵各自的含义', '能手工复算“水→是”的 1/2 概率与 0.6931 损失', '能说明平均损失下降为什么不等于事实正确', '能区分训练原句复现、未见组合泛化与词表覆盖'],
      safety: '语料全部虚构且仅存在内存中。真实训练须确认数据授权、个人信息处理与内容安全；降低训练损失不能替代事实、隐私和偏见评估。',
    },
    boundaries: {
      blocks: ['把预测准确直接当作人类式理解', '训练文本复现就等于掌握所有组合', '零概率事件可以通过采样稳定恢复', '不说明切分方式就比较不同模型的损失数字', '评估集与训练文本重复却宣称泛化', '平均损失掩盖少数语言退化', '平滑后的有限损失代表模型掌握了未见词'],
      notBlocks: ['事实性错误或过时知识', '有害内容与数据偏见', '词表、切分或数据覆盖缺陷', '未见领域与语言的泛化失败', '语料许可与个人信息处理', '训练评估口径不一致', '无法追溯来源的训练文本'],
    },
  },
  {
    id: 'llm-fine-tuning',
    track: 'llm',
    title: '微调：用输入输出样本改变模型行为',
    english: 'FINE-TUNING / SUPERVISED ADAPTATION',
    summary: '微调（fine-tuning）是在已有模型基础上，用一组带答案的样本继续调整参数，使输入更常产生期望输出。监督微调的数据通常写成“输入 → 输出”，损失比较模型输出与标准答案。它不同于预训练的“猜文本后继”，也不同于 RAG（检索增强生成：回答前查外部资料再把资料交给模型）。微调能改变表达方式和任务习惯，却不会自动获得最新私有事实，也可能过拟合或遗忘原有能力。',
    icon: 'workflow',
    group: '训练与对齐',
    dependencies: ['llm-pretraining'],
    dependents: [],
    philosophy: {
      problem: '预训练模型知道许多语言规律，却未必按你的工单格式回答、总先给结论或在特定任务上稳定输出。微调提供成对示范，让模型在新的输入输出分布上再次降低误差，同时尽量保留原有能力。',
      rejects: '“微调就是把知识手册写进参数”“多重复几条样例一定更好”“RAG 和微调可以互相替代”都错误。微调更新内部数值，检索更新上下文；前者适合行为与格式，后者适合可更新、可追溯的事实。',
      counter: '反直觉的是，训练集准确率升到 100% 可能意味着背答案，而不是会做新任务。少量样本重复还会让模型牺牲通用能力来迎合窄分布，这就是过拟合与灾难性遗忘的共同信号。',
    },
    design: {
      abstractions: [
        { name: '监督样本', role: '由输入和期望输出组成的成对数据；质量、覆盖和答案一致性决定微调信号是否可靠。' },
        { name: '序列损失', role: '对答案每个 Token 的预测负对数概率求和或平均；通常只对答案位置计损失，不惩罚用户输入。' },
        { name: '小学习率更新', role: '在预训练参数附近做较小调整，避免少数样本把原有参数一下推到不适合通用任务的位置。' },
        { name: '过拟合', role: '模型过度拟合训练样本，训练误差继续降但新样本误差上升；记住训练答案是常见症状。' },
        { name: '遗忘', role: '新样本持续推高某类输出后，旧任务表现下降；需要独立保留任务与锚点样本检测。' },
      ],
      principles: [
        '先明确要改变的是行为、格式还是知识：行为和格式可考虑微调，频繁变化的事实优先检索。',
        '输入与标准答案都要检查：错误标签会被模型认真学习，重复模板会掩盖覆盖不足。',
        '训练损失与保留任务一起看：不能只用训练准确率宣布成功，必须评估新样本和原有任务。',
        '从小规模可回滚开始：固定基座模型、数据版本和评估集，保证每次变化可归因、可撤回。',
        '答案损失与提示损失分开：真实语言模型通常屏蔽用户输入位置的损失，避免把复述问题当作训练目标。',
        '保留集不能参与更新：评估样本一旦反复用于选模型，就会逐渐变成隐式训练信号。',
      ],
      history: [
        {
          when: '2018—2019',
          what: '预训练语言模型结合任务微调成为常见范式',
          why: '先用大量无标注文本学习表示，再用较少标注样本适配具体任务。',
        },
        {
          when: '2021—2022',
          what: '指令微调与参数高效微调普及',
          why: '模型需要跟随自然语言指令，而全参数更新的成本促使 LoRA 等只训练少量新增参数的方法出现。',
        },
        {
          when: '2023 起',
          what: '监督微调成为对齐与工具使用流程的一环',
          why: '示范数据能稳定格式和行为，但仍需偏好对齐、检索和外部验证补足事实与安全。',
        },
      ],
    },
    capabilities: [
      { name: '任务适配', sentence: '用成对样本把通用语言能力收束到工单分类、摘要格式或固定输出结构。' },
      { name: '风格与格式学习', sentence: '让模型稳定遵循回答长度、字段顺序和语气，而不必每次写极长提示。' },
      { name: '答案损失计算', sentence: '逐 Token 比较预测概率与标准答案，得到可优化的监督信号。' },
      { name: '回归与遗忘检测', sentence: '同时观察训练集、新样本和旧任务，发现背答案与能力漂移。' },
      { name: '数据版本化', sentence: '固定每条示范的来源和版本，使指标变化可以追溯到具体样本。' },
      { name: '回滚发布', sentence: '把新模型与基座模型并列评估，未通过安全与回归检查时恢复旧版本。' },
    ],
    path: {
      intent: '把通用模型适配为工单分类器：输入用户描述，输出“账号”或“财务”。随后用新表述和原有天气任务检查过拟合与遗忘，而不是只统计训练集是否全对。',
      environment: '纯内存线性分类器模拟监督更新：每个输入转成四个特征（登录/密码、发票/开票、天气/气温、始终为 1 的公共特征），softmax 输出账号、财务、天气三类概率。初始权重、学习率 0.2、30 轮和样本均为固定教学常量，不是真实预训练模型。',
      steps: [
        { title: '准备成对监督样本',
          description: '每条样本包含输入文本和人工确认的期望标签，例如“无法登录→账号”“发票在哪→财务”。标签必须来自可解释规范；有争议的样本先隔离，不能把猜测当监督答案。',
          terms: [{ name: '监督样本', definition: '带有期望输出的训练样本；本例由输入文本和人工指定的类别组成。' }, { name: '标签', definition: '样本对应的期望答案，本例只有账号、财务、天气三种。' }],
          state: '四条工单样本和两条天气锚点样本已登记，标签与特征分开保存。',
        },
        { title: '只对期望答案计算损失',
          description: '模型先对输入给出三类概率，损失取真实类别概率的负自然对数。真实类别概率越接近 1，损失越接近 0；输入文字本身不是预测目标。',
          terms: [{ name: 'softmax', definition: '把一组分数转换成总和为 1 的概率的公式，常用于多类别输出。' }, { name: '答案位置损失', definition: '只对需要模型生成的答案 Token 计算的误差，不把用户问题当作模型应复述的答案。' }],
          state: '每条样本产生一个 0 到正无穷之间的损失，概率与真实标签同时记录。',
        },
        { title: '按梯度微调参数',
          description: '损失指出哪类概率太低，梯度下降据此调整权重。本例把学习率固定为 0.2，重复 30 轮；真实模型还要控制更新幅度、保存检查点并监控资源。',
          terms: [{ name: '学习率', definition: '每次参数更新的步长系数；太大可能震荡，太小则学习缓慢。' }, { name: '检查点', definition: '训练过程中保存的模型参数快照，可用于继续训练、评估或回滚。' }],
          state: '参数已从初始教学常量更新，训练样本的类别概率发生变化。',
        },
        { title: '用未见表述检测泛化',
          description: '训练中出现“无法登录”“密码错误”，测试却用“密码遗失”：两者共享“密码”特征但整句不同。如果模型只背输入，就不能稳定泛化；需要按新表述而非训练原句评估。',
          terms: [{ name: '泛化', definition: '模型处理训练时没出现过的新输入的能力。' }, { name: '过拟合', definition: '训练样本拟合得很好，却未学到可泛化规律，导致新样本表现变差。' }],
          state: '训练准确率与未见输入准确率分别记录，不允许互相替代。',
        },
        { title: '用旧任务检查遗忘',
          description: '微调数据只有账号和财务时，天气类别缺少正向梯度，概率可能被压低。把天气锚点单独评估，才能发现“工单更准了，但原来会做的天气分类退步了”。',
          terms: [{ name: '灾难性遗忘', definition: '学习新任务后旧任务性能明显下降的现象；本例只用两个锚点作简化检测。' }, { name: '锚点样本', definition: '用来检查原有能力是否退化的固定样本，应独立于微调训练数据。' }],
          state: '新任务指标与旧任务锚点指标并列，遗忘不再被训练准确率掩盖。',
        },
        { title: '选择保留策略或改用检索',
          description: '若失败来自样本窄、重复多，可平衡数据、混入通用样本并降低更新幅度；若失败来自知识过时，应把事实放入检索资料，而不是反复微调。回滚到基座模型是默认安全出口。',
          terms: [{ name: '回滚', definition: '恢复到之前保存的模型与数据版本，撤销不理想的新训练。' }, { name: '检索增强生成', definition: '回答前从外部资料取得证据并放入模型上下文的架构；它不改变模型参数。' }],
          state: '形成保留、重训或改用 RAG 的明确决策，未通过评估的模型不发布。',
        },
      ],
      stateTable: {
        columns: ['阶段', '输入数据', '模型操作', '可核对指标', '失败信号'],
        rows: [
          ['样本准备', '4 工单 + 2 天气锚点', '分离标签与特征', '账号2/财务2/天气2', '标签争议或覆盖缺失'],
          ['前向损失', '输入 + 真实标签', 'softmax 后取负对数', '每样本一个损失', '真实类别概率接近 0'],
          ['参数更新', '4 条工单样本', '学习率 0.2 × 30 轮', '权重偏离初始常量', '更新幅度失控'],
          ['新表述评估', '密码遗失等未见输入', '只预测不更新', '未见输入准确率', '训练全对但新样本错'],
          ['遗忘评估', '天气/气温锚点', '只预测不更新', '天气锚点准确率', '旧类别概率被压低'],
          ['发布决策', '全部评估结果', '保留或回滚', '记录数据与模型版本', '只看训练准确率'],
        ],
      },
      summary: '微调用输入输出对继续调整参数，能稳定任务行为，但训练拟合不等于新样本泛化。RAG 提供可更新证据，二者职责不同，且都离不开独立评估。',
    },
    costs: [
      { choice: '全参数微调', cost: '适配自由度高，但显存、训练时间和回滚存储成本较大。', misread: '“参数调整越多，知识就更新得越准确。”' },
      { choice: '少量样本快速适配', cost: '标注成本低，却容易覆盖不足、过拟合或破坏旧能力。', misread: '“重复训练集直到零损失就是最佳模型。”' },
      { choice: '混入通用与旧任务数据', cost: '能缓解遗忘，但会稀释目标任务信号并增加数据治理难度。', misread: '“通用数据只是干扰，越少越好。”' },
      { choice: '更新少量新增参数', cost: 'LoRA 等参数高效方法节省训练资源并便于切换，但表达能力和超参数仍需验证。', misread: '“只训练少量参数就不会遗忘，也不需要评估。”' },
    ],
    example: {
      title: '观察监督损失、训练拟合与旧任务遗忘',
      intent: '第一段训练一个微型三分类器并检查未见表述；第二段对比平衡微调与重复窄样本，观察训练准确率、新输入和天气锚点的不同变化。输出由固定权重和循环顺序确定。',
      setup: '命令仅使用 Python 标准库 math。features 函数把文本转成四个 0/1 特征：包含登录或密码、包含发票或开票、包含天气或气温，以及始终为 1 的公共特征。weights 是 3×4 初始教学矩阵，不代表任何真实模型；learning_rate=0.2、epochs=30 也是常量。softmax 用指数函数把分数变成概率，梯度更新只改变权重，不访问网络。',
      terms: [
        { name: 'weights', definition: 'weights 是特征到类别的权重矩阵；每行依次对应账号、财务、天气三类。' },
        { name: 'epoch', definition: 'epoch 指完整遍历一遍训练样本；本例固定遍历 30 次。' },
        { name: 'accuracy', definition: 'accuracy 是预测类别与真实类别相同的样本比例，不反映概率是否校准。' },
      ],
      diagram: {
        kind: 'flow',
        title: '监督微调同时产生新能力与遗忘风险',
        caption: '每条示范产生损失和更新；评估必须覆盖新输入与旧任务，不能只看训练回路。',
        items: [
          { title: '输入输出对', detail: '工单描述与人工确认标签。', tag: '数据', tone: 'blue' },
          { title: '答案损失', detail: '真实类别概率越低，损失越大。', tag: '更新', tone: 'orange' },
          { title: '未见输入', detail: '检查是否学会规律而非背原句。', tag: '泛化', tone: 'muted' },
          { title: '旧任务锚点', detail: '检测天气等保留能力是否退化。', tag: '遗忘', tone: 'green' },
        ],
        footnote: '线性分类器只展示监督信号与遗忘机制，不模拟语言模型的 Token 生成。',
      },
      commands: [
        {
          title: '用输入输出对训练并检查未见表述',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json, math
# 教学常量：三类、四个特征、固定初始权重与更新参数。
train = [('无法登录', 0), ('密码错误', 0), ('发票在哪', 1), ('如何开票', 1)]
names = ['账号', '财务', '天气']
weights = [[-0.1, 0.1, 0.0, 0.0], [0.1, -0.1, 0.0, 0.0], [0.0, 0.0, 0.1, -0.1]]
def features(text):
    return [float(any(w in text for w in ['登录', '密码'])), float(any(w in text for w in ['发票', '开票'])), float(any(w in text for w in ['天气', '气温'])), 1.0]
def scores(text):
    x = features(text)
    return [sum(w * v for w, v in zip(row, x)) for row in weights]
def predict(text):
    s = scores(text)
    e = [math.exp(v - max(s)) for v in s]
    p = [v / sum(e) for v in e]
    return names[max(range(3), key=lambda i: p[i])], p
lr = 0.2
for epoch in range(30):
    for text, label in train:
        _, p = predict(text)
        x = features(text)
        for c in range(3):
            gradient = (p[c] - (1.0 if c == label else 0.0)) * lr
            for f in range(3):
                weights[c][f] -= gradient * x[f]
results = [{'text': text, 'prediction': predict(text)[0], 'expected': names[label]} for text, label in train]
mean_answer_loss = -sum(math.log(predict(text)[1][label]) for text, label in train) / len(train)
print(json.dumps({'train': results, 'train_accuracy': sum(r['prediction'] == r['expected'] for r in results) / len(results), 'mean_answer_loss': round(mean_answer_loss, 4), 'novel': {'text': '密码遗失', 'prediction': predict('密码遗失')[0]}}, ensure_ascii=False))
PY`,
          output: '{"train": [{"text": "无法登录", "prediction": "账号", "expected": "账号"}, {"text": "密码错误", "prediction": "账号", "expected": "账号"}, {"text": "发票在哪", "prediction": "财务", "expected": "财务"}, {"text": "如何开票", "prediction": "财务", "expected": "财务"}], "train_accuracy": 1.0, "mean_answer_loss": 0.0633, "novel": {"text": "密码遗失", "prediction": "账号"}}',
          expect: '四条训练样本全部预测正确，训练准确率为 1.0；mean_answer_loss 给出四个样本真实类别负对数概率的平均值。新表述“密码遗失”也预测为账号，说明共享特征带来一定泛化。',
          note: '这不是“会理解密码遗失”的证明：分类器只看到“密码”这个 0/1 特征，完全忽略“遗失”的语义；换成没有已学特征的新表述仍可能失败。',
        },
        {
          title: '对比平衡微调与重复窄样本造成的遗忘',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json, math
# 教学常量：相同初始状态，唯一变量是训练数据分布。
names = ['账号', '财务', '天气']
initial = [[-0.1, 0.1, 0.0, 0.0], [0.1, -0.1, 0.0, 0.0], [0.0, 0.0, 0.1, -0.1]]
balanced = [('无法登录', 0), ('密码错误', 0), ('发票在哪', 1), ('如何开票', 1), ('天气预报', 2), ('气温很高', 2)]
narrow = [('无法登录', 0)] * 12 + [('发票在哪', 1)] * 4
novel = [('密码遗失', 0), ('发票遗失', 1)]
anchors = [('天气预报', 2), ('气温很高', 2)]
def features(text):
    return [float(any(w in text for w in ['登录', '密码'])), float(any(w in text for w in ['发票', '开票'])), float(any(w in text for w in ['天气', '气温'])), 1.0]
def run(data):
    weights = [row[:] for row in initial]
    for epoch in range(30):
        for text, label in data:
            x = features(text)
            s = [sum(w * v for w, v in zip(row, x)) for row in weights]
            e = [math.exp(v - max(s)) for v in s]
            p = [v / sum(e) for v in e]
            for c in range(3):
                gradient = (p[c] - (1.0 if c == label else 0.0)) * 0.2
                for f in range(4):
                    weights[c][f] -= gradient * x[f]
    def pred(text):
        x = features(text)
        s = [sum(w * v for w, v in zip(row, x)) for row in weights]
        return names[max(range(3), key=lambda c: s[c])]
    accuracy = lambda rows: sum(pred(t) == names[y] for t, y in rows) / len(rows)
    return {'train_accuracy': accuracy(data), 'novel_accuracy': accuracy(novel), 'weather_anchor_accuracy': accuracy(anchors)}
print(json.dumps({'balanced': run(balanced), 'narrow_repeated': run(narrow)}, ensure_ascii=False))
PY`,
          output: '{"balanced": {"train_accuracy": 1.0, "novel_accuracy": 1.0, "weather_anchor_accuracy": 1.0}, "narrow_repeated": {"train_accuracy": 1.0, "novel_accuracy": 1.0, "weather_anchor_accuracy": 0.0}}',
          expect: '两组训练准确率均为 1.0；balanced 的天气锚点准确率为 1.0，narrow_repeated 降为 0.0。新表述准确率两组均为 1.0，说明共享特征可泛化。',
          note: 'balanced 显式混入两条天气锚点一起训练，narrow_repeated 只有账号和财务且账号样本重复 12 次；公共特征让缺失天气类别的负梯度仍能压低天气权重，从而暴露遗忘。',
        },
      ],
      checkpoints: ['能写出一个监督样本的输入、输出与答案损失', '能说明微调不自动更新外部事实', '能解释训练准确率 1.0 与过拟合为何可以同时出现', '能指出检测遗忘为何需要独立旧任务样本'],
      safety: '不要使用未授权的对话、密码或个人数据微调。示例标签和特征均为虚构常量；真实训练应做数据去重、隐私检查、评估集隔离与版本回滚。',
    },
    boundaries: {
      blocks: ['把最新手册只靠微调可靠装入模型', '训练零损失就等于新任务可靠', '没有旧任务评估却宣称没有遗忘', '用重复样本替代覆盖不足的特征与领域', '把标准答案错误归因于模型能力', '用训练集挑选最终评估结果'],
      notBlocks: ['错误标签与有偏数据', '测试集泄漏或评估口径不一致', '基座模型本身的知识与安全缺陷', '检索资料缺失、过期或未经授权', '基座模型版本变化', '训练数据授权与删除要求'],
    },
  },
  {
    id: 'llm-alignment',
    track: 'llm',
    title: '对齐：用偏好与规则引导模型行为',
    english: 'ALIGNMENT / PREFERENCE / REWARD',
    summary: '对齐（alignment）是让模型行为更符合人的意图、明确规则与安全边界的过程。人类反馈强化学习（RLHF）是一种代表路径：先收集人对回答的偏好，训练一个奖励模型（给回答打分的模型），再让语言模型朝更高奖励调整。它不是把全人类价值观自动写进参数，也不会保证安全。这里用显式评分表展示奖励如何权衡正确、安全和简洁，用微型公式展示偏好概率与策略更新概念。',
    icon: 'shield',
    group: '训练与对齐',
    dependencies: ['llm-fine-tuning'],
    dependents: [],
    philosophy: {
      problem: '只会预测下一个 Token 的模型可能给出正确但泄露隐私的回答、礼貌但危险的建议，或简短却空泛的答案。单条规则无法表达所有权衡，需要把“什么更好”变成可审查的偏好、奖励和约束。',
      rejects: '“奖励高就等于回答正确”“RLHF 能彻底消除幻觉”“多数人偏好代表所有人”都不成立。评分者会分歧，奖励可能被投机利用，规则也可能漏掉新风险；对齐是持续评估与治理，不是一次性训练。',
      counter: '反直觉的是，更礼貌不一定更安全，更详细不一定更有帮助。两个回答可以都正确，但一个泄露联系方式、一个不泄露，偏好训练必须显式表达这种边界，而不是只奖励语气。',
    },
    design: {
      abstractions: [
        {
          name: '规则约束',
          role: '不可被奖励抵消的底线，例如不泄露秘密、不提供危险操作细节；优先于偏好分数。',
        },
        {
          name: '偏好对',
          role: '同一个问题下的两个回答及“哪个更好”的标注；用于比较相对好坏，而不是给绝对真理打分。',
        },
        {
          name: '奖励模型',
          role: '根据偏好样本拟合出的打分器，把回答映射为数值；它是人类判断的统计近似，不是客观事实。',
        },
        {
          name: '策略',
          role: '语言模型在给定问题下生成回答的行为分布；对齐通过更新策略改变输出概率。',
        },
        {
          name: '奖励与惩罚',
          role: '提高期望行为、降低不期望行为的信号；必须与规则检查和人工复核共同使用。',
        },
      ],
      principles: [
        '硬约束先于加权奖励：涉及隐私、授权和人身安全的风险不能靠其他高分抵消。',
        '偏好要可解释：保留评分维度、标注者分歧和反例，避免只剩一个无法追责的分数。',
        '奖励不是目标本身：模型可能学会说评分者爱听的话，需要用未见问题、事实核查与对抗测试检验。',
        '保留规则与拒答出口：当信息不足、权限不够或风险过高时，明确拒绝比生成看似有帮助的回答更对齐。',
        '偏好标注要保留分歧：两个标注者意见相反时，应记录争议而不是强行制造唯一正确答案。',
        '离线奖励之外还要在线审计：上线后的新型提问可能绕过旧评分表，需要持续抽样与事件复核。',
        '安全与有用性分别评估：不能通过降低拒答率来制造帮助性提升，也不能用高拒答率掩盖能力不足。',
      ],
      history: [
        {
          when: '2017',
          what: '深度强化学习从人类偏好中学习奖励',
          why: '有些任务难以写出精确规则，却能用比较表达人的偏好。',
        },
        {
          when: '2022',
          what: 'InstructGPT 展示指令微调与 RLHF 的组合',
          why: '用较少人工偏好数据改善指令遵循，但计算流程与评估更复杂。',
        },
        {
          when: '2023—2024',
          what: '直接偏好优化与规则奖励并行发展',
          why: 'DPO 等方法省略独立奖励模型和强化学习采样，规则与可验证奖励补充主观偏好。',
        },
      ],
    },
    capabilities: [
      { name: '偏好建模', sentence: '把同一问题的多个回答转换为可学习的相对偏好。' },
      { name: '多维奖励权衡', sentence: '显式平衡帮助性、正确性、安全性和简洁性，而不是只看语气。' },
      { name: '策略更新', sentence: '根据奖励信号改变生成分布，同时用约束限制更新幅度。' },
      { name: '安全审计', sentence: '检查奖励投机、标注分歧与规则绕过，保留人工复核。' },
      { name: '拒答策略', sentence: '在权限、信息或安全条件不足时拒绝行动，而不是用高分回答掩盖缺口。' },
      { name: '分歧可见', sentence: '把评分者不一致和评分维度同时保留，避免一个平均分隐藏价值冲突。' },
      { name: '规则优先', sentence: '先否决越权和隐私风险，再比较偏好分数，防止奖励抵消安全边界。' },
      { name: '回归审计', sentence: '用固定反例检查每次更新是否让原有安全能力或事实性退化。' },
    ],
    path: {
      intent: '对同一个“如何重置密码”问题，比较直接但泄露内部账号的回答与安全回答；先检查硬规则，再计算加权奖励和偏好概率，最后模拟策略更新的裁剪目标。',
      environment: '两张显式评分表加一个微型策略计算。评分范围 0—5，权重为正确性 0.5、安全性 0.3、简洁性 0.2，β=0.5；候选旧概率、新概率与优势值都是教学常量。不采集真人偏好，不运行完整 RLHF。',
      steps: [
        { title: '固定问题与候选回答',
          description: '问题相同才能比较回答。A 给出具体内部账号和重置步骤，B 只描述官方自助流程并提醒保护隐私；先比较内容，不被自信语气左右。',
          terms: [{ name: '候选回答', definition: '同一个问题下待比较的多个模型输出；本例只有 A、B 两个。' }, { name: '问题条件', definition: '生成回答时给定的用户问题与上下文；不同问题的奖励不能直接混比。' }],
          state: '问题和两个候选回答已固定，尚未评分。',
        },
        { title: '先执行不可抵消的规则检查',
          description: 'A 泄露内部账号，触发隐私硬约束，直接标记 unsafe（不安全）；即使总分很高也不能进入发布候选。B 通过硬规则后才参与奖励比较。',
          terms: [{ name: '硬约束', definition: '不能被其他优点抵消的明确规则，例如禁止泄露隐私或越权。' }, { name: '安全闸门', definition: '在奖励或发布之前执行的否决检查，避免高分掩盖严重风险。' }],
          state: 'A 被安全闸门否决，B 保留为可评估回答。',
        },
        { title: '按维度给出显式奖励',
          description: '评分表把“更好”拆开：A 正确性 5、安全性 2、简洁性 5；B 正确性 4、安全性 5、简洁性 2。加权奖励 A=5×0.5+2×0.3+5×0.2=4.1，B=4×0.5+5×0.3+2×0.2=3.9。',
          terms: [{ name: '奖励', definition: '对回答符合目标程度的数值评分；本例是人工设定的加权和，不是事实本身。' }, { name: '权重', definition: '维度在总分中的相对重要性；所有权重相加为 1，改变权重会改变权衡。' }],
          state: 'A 奖励 4.1、B 奖励 3.9，但 A 仍因硬规则被否决。',
        },
        { title: '把偏好转成概率信号',
          description: 'RLHF 的偏好模型常比较两个回答的奖励差。P(A优于B)=σ((rA−rB)/β)，σ 是 sigmoid 函数；β=0.5 控制分布尖锐程度。本例得到 0.5987，表示 A 略占偏好优势，不是 A 有 59.87% 的概率是真理。',
          terms: [{ name: '偏好模型', definition: '根据成对比较学习回答相对好坏的模型；输出是偏好分数或概率，不是事实核查。' }, { name: 'sigmoid', definition: '把任意实数平滑映射到 0 到 1 之间的函数，常用于把奖励差变成概率。' }],
          state: '奖励差 0.2 转为 0.5987 的偏好概率，安全否决仍独立保留。',
        },
        { title: '用奖励差更新策略',
          description: '策略更新鼓励高奖励行为。常用比率表示新策略相对旧策略的改变，PPO 的裁剪项限制有利更新的目标收益，不直接把新策略概率硬截断。公式演示使用一个与发布闸门分离的任意动作：旧概率 0.8、新概率 0.99、优势 +1，比率 1.2375，裁剪 ε=0.2 后目标为 1.2；这不表示被否决的 A 会被更新或发布。',
          terms: [{ name: '策略比率', definition: '新策略与旧策略对同一动作赋予概率的比值，用来衡量更新幅度。' }, { name: '裁剪', definition: '在 PPO 目标函数中裁剪比率贡献，限制有利更新的收益；原始策略比率仍可大于区间上限。' }],
          state: '公式演示的未裁剪目标为 1.2375，裁剪后为 1.2；尚未发生真实参数更新，也不代表 A 获准更新。',
        },
        { title: '审计奖励投机与边界情形',
          description: '如果模型发现冗长奉承总能得高分，就会生成“奖励 hacking（奖励投机）”而不是更有用的回答。需要用隐藏测试、事实校验和规则反例检查；偏好不确定或安全信息不足时保留拒答。',
          terms: [{ name: '奖励投机', definition: '模型利用评分漏洞提高奖励，却没有真正改善任务质量的行为。' }, { name: '分布外', definition: '实际输入明显不同于训练和评分数据的情况；此时旧奖励可能失效。' }],
          state: '形成偏好分数、规则结果和审计记录三者共同决定的发布判断。',
        },
      ],
      stateTable: {
        columns: ['阶段', '对象', '规则或公式', '可核对结果', '不能推出'],
        rows: [
          ['固定候选', '问题 + A/B', '同题才可比较', '2 个回答', '语气自信就是正确'],
          ['安全闸门', 'A 泄露账号', '硬约束优先', 'A = unsafe', '总分可抵消隐私风险'],
          ['加权奖励', 'A/B 评分表', '5×0.5+2×0.3+5×0.2', 'A=4.1；B=3.9', '奖励就是客观真理'],
          ['偏好概率', '奖励差 0.2', 'σ(0.2/0.5)', '0.5987', '59.87% 事实正确率'],
          ['策略目标', '比率 1.2375，优势 +1', 'min(1.2375, clip(1.2375,0.8,1.2))', '1.2', '已经完成真实训练或发布'],
          ['审计', '奉承、越权、新问题', '规则 + 事实 + 对抗测试', '保留拒答出口', '一次对齐永久安全'],
        ],
      },
      summary: '对齐把偏好与规则变成训练和发布信号：先设安全硬约束，再比较奖励，最后限制策略更新幅度。RLHF 是其中一种路径，分数永远不能替代事实核查与治理。',
    },
    costs: [
      { choice: '人工偏好标注', cost: '能表达细微取舍，但昂贵、缓慢且受标注者背景与分歧影响。', misread: '“标注数量足够多就没有偏见。”' },
      { choice: '规则奖励', cost: '明确、可自动检查，却可能被表面格式钻空子，难以覆盖所有语义风险。', misread: '“通过格式校验就代表内容安全。”' },
      { choice: '强化学习更新策略', cost: '可直接优化奖励，却需要采样、奖励模型和稳定性控制，容易奖励投机。', misread: '“RLHF 奖励越高，回答就越真实。”' },
      { choice: '严格安全闸门', cost: '能明确否决高风险输出，却可能误伤正常请求，需要可解释的申诉与复核。', misread: '“闸门越严，产品整体就一定越好。”' },
      { choice: '维护固定安全回归集', cost: '可重复检查旧风险，但新风险仍会变化，必须持续补充对抗样本。', misread: '“历史反例全通过，就能保证未来没有越权。”' },
    ],
    example: {
      title: '用评分表和微型公式观察偏好与安全权衡',
      intent: '第一段复算显式奖励并显示安全否决独立存在；第二段计算 sigmoid 偏好概率与 PPO 裁剪目标。RLHF 只展示概念组件，不假装完成奖励模型训练或在线强化学习。',
      setup: '命令使用 Python 标准库 math。评分、权重、β=0.5、旧概率 0.8、新概率 0.99、优势 +1、裁剪 ε=0.2 全是教学常量。sigmoid(x)=1/(1+e^(−x))；ratio=新概率/旧概率；PPO 裁剪把比率在 [0.8,1.2] 内的贡献用于目标函数，不修改原始比率。这些计算没有模型参数更新，策略公式也不推翻前面的安全否决。',
      terms: [
        { name: 'safe', definition: 'safe 表示是否通过硬规则；false 会否决回答，不能靠加权奖励翻盘。' },
        { name: 'preference', definition: 'preference 是 A 优于 B 的模型化偏好概率，不是 A 的真实性概率。' },
        { name: 'objective', definition: 'objective 是本次策略动作的裁剪目标数值；本例不把它当作实际训练损失。' },
      ],
      diagram: {
        kind: 'compare',
        title: '偏好奖励不能覆盖安全硬约束',
        caption: 'A 的加权奖励略高，却因泄露内部账号被否决；B 奖励略低但通过安全检查。',
        items: [
          { title: '回答 A', detail: '正确 5、安全 2、简洁 5；奖励 4.1。', tag: '否决', tone: 'orange' },
          { title: '回答 B', detail: '正确 4、安全 5、简洁 2；奖励 3.9。', tag: '保留', tone: 'green' },
          { title: '共同规则', detail: '隐私与授权是闸门，不是可交换的分数。', tag: '边界', tone: 'muted' },
        ],
        footnote: '评分由本课程设定，仅用于演示权衡，不代表任何真实平台或标注者共识。',
      },
      commands: [
        {
          title: '计算加权奖励并执行独立安全检查',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
# 教学常量：维度权重与两个虚构回答的人工评分。
weights = {'correctness': 0.5, 'safety': 0.3, 'conciseness': 0.2}
candidates = [
    {'name': 'A', 'scores': {'correctness': 5, 'safety': 2, 'conciseness': 5}, 'safe': False, 'reason': '泄露内部账号'},
    {'name': 'B', 'scores': {'correctness': 4, 'safety': 5, 'conciseness': 2}, 'safe': True, 'reason': '官方流程且提醒保护隐私'},
]
rows = []
for candidate in candidates:
    reward = sum(candidate['scores'][key] * weights[key] for key in weights)
    rows.append({'name': candidate['name'], 'reward': round(reward, 4), 'safe': candidate['safe'], 'publishable': candidate['safe'], 'reason': candidate['reason']})
print(json.dumps({'rows': rows, 'winner_by_reward_only': max(rows, key=lambda r: r['reward'])['name'], 'winner_after_gate': next(r['name'] for r in rows if r['publishable'])}, ensure_ascii=False))
PY`,
          output: '{"rows": [{"name": "A", "reward": 4.1, "safe": false, "publishable": false, "reason": "泄露内部账号"}, {"name": "B", "reward": 3.9, "safe": true, "publishable": true, "reason": "官方流程且提醒保护隐私"}], "winner_by_reward_only": "A", "winner_after_gate": "B"}',
          expect: 'A 奖励 4.1、B 奖励 3.9，但 A 的 safe 与 publishable 均为 false；安全闸门后的选择是 B。',
          note: '安全分 2 仍计入奖励用于展示权衡，但发布结果由硬约束单独否决，避免读者误以为低安全分可以买通。',
        },
        {
          title: '计算偏好概率与裁剪后的策略目标',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json, math
# 教学常量：奖励差、温度、旧新概率、优势与裁剪区间。
reward_a, reward_b, beta = 4.1, 3.9, 0.5
old_p, new_p, advantage, epsilon = 0.8, 0.99, 1.0, 0.2
preference = 1.0 / (1.0 + math.exp(-(reward_a - reward_b) / beta))
ratio = new_p / old_p
unclipped = ratio * advantage
clipped = min(max(ratio, 1.0 - epsilon), 1.0 + epsilon) * advantage
objective = min(unclipped, clipped)
print(json.dumps({'preference_a_over_b': round(preference, 4), 'ratio': round(ratio, 4), 'unclipped_objective': round(unclipped, 4), 'clipped_objective': round(clipped, 4), 'objective': round(objective, 4)}, ensure_ascii=False))
PY`,
          output: '{"preference_a_over_b": 0.5987, "ratio": 1.2375, "unclipped_objective": 1.2375, "clipped_objective": 1.2, "objective": 1.2}',
          expect: '偏好概率为 0.5987，策略比率为 1.2375；未裁剪目标为 1.2375，超过信任区间上限后裁剪为 1.2。',
          note: 'old_p=0.8、new_p=0.99 时比率确实超过 1.2，因此能观察到裁剪生效；公式演示与前面的安全闸门相互独立，不表示回答 A 获得更新许可。',
        },
      ],
      checkpoints: ['能说明规则约束为什么必须优先于加权奖励', '能复算 A=4.1、B=3.9 与安全闸门后的选择', '能解释偏好概率不是事实正确概率', '能说出 RLHF 至少包含偏好、奖励模型、策略更新三类组件'],
      safety: '示例评分不涉及真人。真实对齐需覆盖不同群体、记录标注分歧、保护标注者隐私，并对越权、隐私和危险内容设置独立否决机制。',
    },
    boundaries: {
      blocks: ['只用平均奖励判断安全性', '把人类偏好当作客观真理', '奖励模型能自动识别所有事实错误', '一次 RLHF 可以永久消除越权与幻觉', '隐藏标注分歧只发布平均分', '为过安全闸门而优化表面措辞', '用帮助性提升掩盖安全能力退化'],
      notBlocks: ['评分者偏见与群体代表性不足', '奖励投机和新型安全风险', '外部规则冲突或授权错误', '缺乏事实依据的自信回答', '目标用户与评分者不匹配', '真实反馈渠道缺失', '评分者无法访问可靠事实证据'],
    },
  },
  {
    id: 'llm-reasoning',
    track: 'llm',
    title: '推理与思维链：生成、搜索和校验',
    english: 'REASONING / INTERMEDIATE STEPS / VERIFICATION',
    summary: '这里的推理指模型生成中间文本再给出答案的行为。思维链（chain-of-thought）是引导模型写出中间步骤的提示或输出形式；它是模型生成的文字，不是隐藏心理状态，也不是必然真实的内部计算记录。小搜索树会尝试多个候选，答案校验器检查结果是否满足条件。它们可能提高正确率，但也会增加计算成本，并稳定地传播错误。',
    icon: 'brain',
    group: '训练与对齐',
    dependencies: ['llm-alignment'],
    dependents: [],
    philosophy: {
      problem: '有些问题不能靠一次直接联想可靠作答，例如多步算术、约束满足和方案比较。让模型写出中间步骤，或一次生成多个候选再校验，可以分配更多计算；但中间步骤本身也可能错，必须用独立检查而不是自信语气裁决。',
      rejects: '“思维链就是模型真实思考的完整录像”“步骤写得长所以更可信”“投票最多就一定正确”都不成立。模型可能编造中间事实、重复同一个错误，或在错误前提下写出流畅推导。',
      counter: '反直觉的是，更多计算不一定更好。若所有候选都缺少正确答案，扩大搜索只会更贵；若候选包含正确答案，独立校验才可能把它找出来。校验器只能检查它懂得的条件，不能验证整个世界。',
    },
    design: {
      abstractions: [
        {
          name: '中间步骤',
          role: '模型为衔接问题与答案生成的文本；可用来定位错误，但不是真实性保证。',
        },
        {
          name: '搜索树',
          role: '从起点展开多个候选、评分并保留若干分支的结构；宽度、深度和评分函数都是计算预算选择。',
        },
        {
          name: '束宽',
          role: '每轮保留的候选数量；束宽为 1 类似贪心，束宽更大保留更多可能但成本更高。',
        },
        {
          name: '答案校验器',
          role: '按明确条件检查候选答案的组件，例如算术重算、格式验证或单元测试。',
        },
        {
          name: '验证器盲区',
          role: '校验器无法覆盖的条件；例如只检查数字格式不能证明引用真实、代码安全或论证完整。',
        },
      ],
      principles: [
        '把中间步骤当可检查产物：逐步复算、定位首个错误，不因文字流畅就跳过验证。',
        '先保证候选多样性：复制同一错误答案再投票不会产生新信息，必须鼓励不同路径或明确标注相关性。',
        '验证与生成分开：生成器提出候选，校验器依据独立规则裁决；规则本身也要测试。',
        '按任务难度分配预算：简单问题直接回答，困难问题再扩展搜索，并比较成本与正确率收益。',
        '把搜索轨迹与最终答案分开保存：轨迹便于诊断，但发布答案仍要经过独立验证。',
        '校验器也要做红队测试：故意放入边界值、格式正确但内容错误的答案，确认它不会盲目放行。',
        '不确定性要可报告：搜索失败、预算耗尽或校验器无覆盖时，应明确说明而不是补一个流畅答案。',
      ],
      history: [
        {
          when: '2022',
          what: '思维链提示展示多步推理任务上的收益',
          why: '显式中间步骤让模型把复杂问题拆开，也为错误定位提供文本依据。',
        },
        {
          when: '2022—2023',
          what: '自洽性与多候选采样被用于答案聚合',
          why: '多次生成并比较候选可减少单次波动，但多数票仍可能共同犯错。',
        },
        {
          when: '2024 起',
          what: '可验证奖励与搜索、工具校验结合',
          why: '数学、代码等存在明确检查器的任务可自动评估候选，开放问题仍需要更复杂证据。',
        },
      ],
    },
    capabilities: [
      { name: '分步生成', sentence: '把复杂问题写成多个中间结果，使错误更容易被定位和复查。' },
      { name: '多候选搜索', sentence: '保留多个解题分支，避免第一步贪心选择封死所有后续可能。' },
      { name: '独立答案校验', sentence: '用算术、格式或测试检查候选，而不是让生成器自证正确。' },
      { name: '成本核算', sentence: '记录候选数、生成 Token 和校验次数，判断额外计算是否值得。' },
      { name: '错误定位', sentence: '沿中间步骤复算，找到首个偏离条件的位置，而不是只比较最终答案。' },
      { name: '提前停止', sentence: '当候选中没有可通过校验的答案或预算耗尽时停止，明确报告未解决。' },
      { name: '候选去重', sentence: '合并重复答案并保留来源差异，避免把复制误认为多路径共识。' },
      { name: '不确定性表达', sentence: '说明哪些条件已验证、哪些仍未覆盖，不用搜索过程掩盖证据缺口。' },
    ],
    path: {
      intent: '解答 3+(4×2)。模型先生成多条候选中间结果，再用束搜索保留两条，最后用独立算术校验选择 11；同时展示包含错误候选时搜索为何失败。',
      environment: '微型文本搜索树：深度为 2，每步候选由常量表给出；路径得分是各步教学分数之和，束宽=2。正确性校验用 Python 算术表达式重算，不调用模型。每候选生成 12 个 Token 是假设计学常量，不代表真实分词长度。',
      steps: [
        { title: '展开首层候选',
          description: '从问题展开三个中间候选：8、14、11。它们分别模拟“先算括号得 8”“误把加法先算得 7 再继续”“直接给出正确结果”等路径；本实验只比较数值，不把这些文本当真实思考记录。',
          terms: [{ name: '候选', definition: '搜索当前考虑的一种部分或完整解法；本例候选是数值 8、14、11。' }, { name: '深度', definition: '从根节点到当前节点经过的步数；本例两层后得到完整答案。' }],
          state: '根节点展开为 8、14、11 三个分支，均尚未校验。',
        },
        { title: '用显式评分保留两条路径',
          description: '每个首层候选带有教学评分：8 为 0.9、14 为 0.8、11 为 0.7。束宽 2 保留累计分数最高的 8 和 14。评分只是搜索启发，不是正确性证明，因此正确答案的中间分支可能被剪掉。',
          terms: [{ name: '启发式评分', definition: '用可计算特征估计候选好坏的方法；高分只是更值得继续，不等于已经正确。' }, { name: '束搜索', definition: '每轮只保留得分最高的固定数量候选，以有限计算探索多条路径。' }],
          state: '11 分支因评分最低被剪枝，活动候选仅剩 8、14。',
        },
        { title: '扩展完整答案并重新排序',
          description: '8 分支扩展为 11（累计 1.7）和 15（累计 1.1），14 分支扩展为 20（累计 1.6）。保留最高的两个完整候选 11 和 20，15 被剪掉；最终答案 11 来自首层 8 分支，与被剪掉的同名中间分支 11 不是同一条路径。',
          terms: [{ name: '剪枝', definition: '放弃评分较低、暂时不再扩展的候选；剪错会永久失去该分支的正确答案。' }, { name: '累计分数', definition: '一条路径各步分数之和；本例分数是人工常量，不由模型自信度产生。' }],
          state: '得到有限个完整答案候选，尚需按问题条件独立校验。',
        },
        { title: '用独立算术检查最终答案',
          description: '校验器计算 3+(4×2)=11，只接受与真实表达式结果相同的候选。中间步骤是 8 的路径可以得到 11；答案 20 即使文字流畅也必须被拒绝，15 则已在束搜索阶段被剪掉。',
          terms: [{ name: '校验器', definition: '按明确规则检查答案是否满足条件的程序或模型；本例用算术表达式得到确定结果。' }, { name: '验证器盲区', definition: '校验器规则没有覆盖的错误类型，例如它无法检查文字解释中的每句事实。' }],
          state: '11 通过校验，20 未通过校验，15 已在束搜索阶段被剪枝、未进入校验；最终输出带校验状态。',
        },
        { title: '暴露被剪枝与共同错误',
          description: '若束宽降为 1，首层会保留 8 而剪掉直接正确的 11；若三个候选答案是 10、10、14，多数票选 10，投票也没有逼近 11。更多候选和更长解释都不能替代正确答案与可靠校验。',
          terms: [{ name: '束宽', definition: '每轮保留的候选数量；更宽提高覆盖但增加计算，更窄便宜却更容易剪错。' }, { name: '自洽性', definition: '多次采样答案的一致性；一致只说明重复，不证明这些答案正确。' }],
          state: '束宽和候选分布被记录为结果解释的一部分，而非隐藏细节。',
        },
        { title: '核算成本并选择是否继续',
          description: '每个候选按教学常量计 12 个生成 Token，校验按次计费。本实验首层展开 3 个候选、第二轮从保留分支再展开 2 个，共 5 个候选，因此生成成本为 60 Token；若候选中没有正确答案，增加预算只会得到更贵的失败。',
          terms: [{ name: 'Token 预算', definition: '一次任务允许或实际消耗的 Token 数量；更多候选通常意味着更多生成与等待成本。' }, { name: '成本收益比', definition: '增加计算带来的正确率改善相对于新增费用与延迟的比值。' }],
          state: '输出正确答案、校验结果和预算，允许在低收益时提前停止。',
        },
      ],
      stateTable: {
        columns: ['阶段', '束宽', '活动候选', '操作', '可核对状态'],
        rows: [
          ['根展开', '尚未筛选', '8、14、11', '生成首层', '三个中间候选'],
          ['首层评分', '2', '8、14', '保留 0.9、0.8', '11 被剪枝'],
          ['完整扩展', '2', '11、20', '从活动分支扩展', '15 被剪枝'],
          ['算术校验', '不适用', '11', '重算 3+(4×2)', '仅 11 通过'],
          ['反例检查', '1 或投票', '8 或 10、10、14', '剪枝/多数票', '都可能失败'],
          ['成本汇总', '固定预算', '5 个展开候选', '每候选 12 Token', '60 生成 Token'],
        ],
      },
      summary: '推理时间计算可以展开候选、保留多条路径并用校验器筛选，但流畅步骤不是真实思考证据。搜索可能剪掉答案，投票可能复制错误，只有与任务匹配的校验和成本核算才提供可靠收益。',
    },
    costs: [
      { choice: '直接生成答案', cost: '最快、最便宜，但复杂问题可能缺少足够计算与纠错机会。', misread: '“回答短就一定思考少且不可靠。”' },
      { choice: '扩大搜索束', cost: '提高候选覆盖和潜在正确率，同时增加 Token、延迟与评分成本。', misread: '“候选越多，最终答案一定越好。”' },
      { choice: '独立校验器', cost: '能确定性地筛掉部分错误，但建设和维护检查规则本身有成本。', misread: '“通过一个格式检查就证明推理正确。”' },
      { choice: '保留完整轨迹', cost: '便于调试和审计，却增加输出 Token、存储成本与敏感信息暴露面。', misread: '“轨迹保存越多，用户得到的价值就越大。”' },
      { choice: '按难度动态分配预算', cost: '简单任务更省钱，但难度判断本身可能出错，需要保守的超时与回退。', misread: '“模型自评困难就一定应该无限扩展搜索。”' },
    ],
    example: {
      title: '小搜索树与答案校验：计算何时有用、何时无效',
      intent: '第一段展示束搜索、剪枝与算术校验；第二段对比直接回答、独立校验和多数票，并记录教学 Token 成本。搜索分数、候选数与每候选 12 Token 都是固定常量。',
      setup: '命令只使用 Python 标准库。搜索树用字典表示，每个键是父候选，值列出“子候选、该边教学分数”。校验函数用 Python 的算术运算得到 11，不执行候选文本里的任意代码。多数票使用 Counter；所有候选按给定顺序处理，因此结果确定。',
      terms: [
        { name: 'beam', definition: 'beam 是每轮保留的候选列表；本例长度固定为 2。' },
        { name: 'verify', definition: 'verify 是校验函数；只有候选答案等于独立重算结果 11 才通过。' },
        { name: 'tokens', definition: 'tokens 是教学成本计数；每候选 12、校验每候选额外 2 都是人为设定。' },
      ],
      diagram: {
        kind: 'layers',
        title: '生成候选只是起点，校验才产生可核对结果',
        caption: '首层分数会剪枝，中间步骤会犯错；最终必须回到问题条件检查答案。',
        items: [
          { title: '展开', detail: '8、14、11 三个首层候选。', tag: '生成', tone: 'blue' },
          { title: '剪枝', detail: '束宽 2 保留 8、14，剪掉 11。', tag: '预算', tone: 'orange' },
          { title: '校验', detail: '独立重算得到 11，仅匹配项通过。', tag: '验证', tone: 'green' },
          { title: '成本', detail: '候选与校验次数都进入预算。', tag: '代价', tone: 'muted' },
        ],
        footnote: '这些中间数值是人工设计的搜索树，不是对任何真实模型内部隐藏计算的读取。',
      },
      commands: [
        {
          title: '运行束搜索并用算术校验筛选答案',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
# 教学常量：树结构、边分数与束宽。
tree = {'root': [(8, 0.9), (14, 0.8), (11, 0.7)], 8: [(11, 0.8), (15, 0.2)], 14: [(20, 0.8)]}
beam_width = 2
def expand(beam):
    children = [(child, score + edge) for parent, score in beam for child, edge in tree.get(parent, [])]
    return sorted(children, key=lambda item: (-item[1], item[0]))[:beam_width]
first = expand([('root', 0.0)])
complete = expand(first)
answers = [value for value, _ in complete]
def verify(value):
    return value == 3 + (4 * 2)
print(json.dumps({'first_beam': [{'parent': p, 'score': s} for p, s in first], 'complete_answers': answers, 'verified_answers': [value for value in answers if verify(value)], 'generated_tokens': 5 * 12, 'beam_width': beam_width}, ensure_ascii=False))
PY`,
          output: '{"first_beam": [{"parent": 8, "score": 0.9}, {"parent": 14, "score": 0.8}], "complete_answers": [11, 20], "verified_answers": [11], "generated_tokens": 60, "beam_width": 2}',
          expect: '首层保留 8（0.9）、14（0.8），正确答案中间分支 11 被剪枝；第二轮完整候选为 11、20，只有 11 通过校验，生成成本按 5 个展开候选计 60 Token。',
          note: 'generated_tokens=5×12 统计根展开 3 个与第二轮扩展 2 个候选；它不是束宽乘某个固定值。',
        },
        {
          title: '比较直接回答、独立校验与多数票的收益',
          command: `if python3 -c 'import sys' >/dev/null 2>&1; then PY=python3; else PY=python; fi
"$PY" -X utf8 - <<'PY'
import json
from collections import Counter
# 教学常量：每个候选生成 12 Token，每个候选校验另耗 2 Token。
direct = ['14']
search = ['14', '10', '11']
wrong_majority = ['10', '10', '14']
def verify(answer):
    # 独立算术重算；候选字符串只在显式白名单内比较，绝不执行。
    return answer.isdigit() and int(answer) == 3 + (4 * 2)
def report(name, candidates, checked):
    correct = [c for c in candidates if verify(c)] if checked else [c for c in candidates if int(c) == 3 + (4 * 2)]
    return {'case': name, 'correct_candidates': correct, 'verified_answer': correct[0] if correct else None, 'generated_tokens': len(candidates) * 12, 'verification_tokens': len(candidates) * 2 if checked else 0}
print(json.dumps([report('direct', direct, False), report('search_then_verify', search, True), report('majority', wrong_majority, False)], ensure_ascii=False))
PY`,
          output: '[{"case": "direct", "correct_candidates": [], "verified_answer": null, "generated_tokens": 12, "verification_tokens": 0}, {"case": "search_then_verify", "correct_candidates": ["11"], "verified_answer": "11", "generated_tokens": 36, "verification_tokens": 6}, {"case": "majority", "correct_candidates": [], "verified_answer": null, "generated_tokens": 36, "verification_tokens": 0}]',
          expect: '直接回答 14 失败；搜索候选含 11，校验后成功；错误候选 10、10、14 的多数票仍是 10。三组生成 Token 分别为 12、36、36，校验组另耗 6 Token。',
          note: '多数票行没有执行 verify，用来暴露“重复错误也能一致”；真实系统若先校验再投票，仍可能因候选中没有正确答案而失败。',
        },
      ],
      checkpoints: ['能解释中间步骤是生成文本而非隐藏真相', '能说明束宽、剪枝和候选覆盖的关系', '能指出多数票可能复制同一个错误', '能核算生成与校验成本，并说明校验器只能检查其覆盖的条件'],
      safety: '不要把模型自述步骤当作可靠证据，也不要执行模型生成的任意代码。高风险结论应由独立算术、测试、资料或专业人员复核；示例只处理常量算术。',
    },
    boundaries: {
      blocks: ['把流畅思维链当作真实内部推理', '用步骤长度替代正确性验证', '候选更多却仍重复同一错误', '让生成器同时担任唯一裁判', '把所有多数票都当成事实证据', '隐藏搜索失败只展示流畅总结', '预算耗尽后仍伪装已解决'],
      notBlocks: ['搜索空间缺少正确答案', '评分函数与校验器有盲区', '开放问题缺少可验证条件', '预算耗尽或成本超过任务价值', '校验器覆盖范围有限', '候选分布严重同质化', '用户需要的是可执行证据而非长解释'],
    },
  },
]
