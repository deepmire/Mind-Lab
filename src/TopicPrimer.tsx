/** 零基础导读的一项内容：先给中文直白含义，再说明它为什么会影响后面的判断。 */
export type PrimerItem = {
  term: string
  english?: string
  meaning: string
  why: string
}

/** 新主题共用的零基础导读；默认展开，读者也可折叠，避免术语表抢占模块正文。 */
export function TopicPrimer({ title, intro, items }: { title: string; intro: string; items: PrimerItem[] }) {
  return (
    <details className="topic-primer" open>
      <summary>
        <span className="topic-primer-mark">∑</span>
        <span><strong>{title}</strong><small>{intro}</small></span>
        <span className="topic-primer-hint">零基础先读 · 可折叠</span>
      </summary>
      <div className="topic-primer-grid">
        {items.map((item, index) => (
          <article key={item.term}>
            <span className="topic-primer-index">{String(index + 1).padStart(2, '0')}</span>
            <h4>{item.term}{item.english && <small>{item.english}</small>}</h4>
            <p>{item.meaning}</p>
            <div><strong>为什么重要</strong><span>{item.why}</span></div>
          </article>
        ))}
      </div>
    </details>
  )
}

/** Docker 主题的共享前置概念；先分清引擎套件、客户端、API、守护进程与运行时，再进入各模块。 */
export function DockerPrimer() {
  return (
    <TopicPrimer
      title="Docker 零基础导读"
      intro="先把镜像、容器、CLI、API、dockerd、containerd 与 runc 分清，再看一次 docker run 怎样把它们串起来。"
      items={[
        { term: '镜像', english: 'Image', meaning: '由只读文件层与启动元数据组成的模板，保存在本地或镜像仓库中；它本身不会运行。', why: '容器从镜像获得起始文件系统与默认启动方式；一个镜像可以启动多个互不影响的容器。' },
        { term: '容器', english: 'Container', meaning: '镜像的一次运行实例，拥有自己的 ID、状态和可写层。', why: '容器的状态如 created、running、exited 描述的是这次实例；删除容器不会删除镜像。' },
        { term: 'Docker Engine', english: 'Engine', meaning: '整套引擎套件：Docker CLI、REST API、守护进程 dockerd 以及 containerd/runc 等运行时集成。', why: '它是一个系统而不是一个单独进程；排障时要分清问题出在 CLI、API、dockerd 还是运行时。' },
        { term: 'Docker CLI', english: 'CLI', meaning: '你输入的 docker 命令程序：解析参数、必要时拉取镜像、向 API 发 HTTP 请求并显示结果。', why: 'CLI 自己不创建容器进程；换用 SDK 或 curl 调用同一 API，也能操作容器。' },
        { term: 'Docker API', english: 'Engine API', meaning: 'dockerd 在 Unix socket（默认 /var/run/docker.sock）上暴露的 HTTP/JSON 接口，例如 POST /containers/create 与 POST /containers/{id}/start。', why: '它是 CLI、SDK、curl 与控制面之间的契约；请求只表达意图，由 dockerd 校验后改变对象状态。' },
        { term: 'dockerd / daemon', english: 'Docker Daemon', meaning: '常驻后台的守护进程，也是 API 服务端：监听 socket、维护镜像/容器/网络/卷对象，并把执行工作交给 containerd。', why: '真正接收请求并改变宿主机状态的是它；dockerd 与 Docker socket 通常是高权限入口。' },
        { term: 'containerd 与 runc', english: 'Runtime', meaning: 'containerd 是生命周期与快照管理器，负责 rootfs 快照、task 和 shim；runc 是 OCI 运行时，调用内核 namespace、cgroup 与 mount 等机制创建真正进程。', why: 'dockerd 负责协调而不是直接调用所有内核细节；create 与 start 由运行时分成两步完成。' },
        { term: '对象与状态', english: 'Object / State', meaning: 'Docker 把容器、镜像、网络、卷都保存为带 ID 的对象；容器常见状态有 created、running、exited、dead。', why: '命令只是触发状态迁移的入口；exited 后对象仍然存在，直到执行 docker rm 才被删除并释放可写层。' },
      ]}
    />
  )
}

/** RAG 主题的共享前置概念；不要求读者先学 Agent，模型与资料库都从本页重新解释。 */
export function RagPrimer() {
  return (
    <TopicPrimer
      title="RAG 零基础导读"
      intro="先分清“模型本来会什么”和“这次临时查到了什么”，后面的检索、排序与引用才连得起来。"
      items={[
        { term: '模型', english: 'Model', meaning: '一个根据输入文字预测下一段文字的程序。它从训练资料中学到的知识叫参数知识，不一定最新，也不保证准确。', why: 'RAG 不是把模型变聪明，而是在模型回答前把可靠资料放进它的可见上下文。' },
        { term: '资料库', english: 'Corpus', meaning: '准备让系统查询的一组文档，例如产品手册、内部制度或帮助中心文章。', why: '答案质量首先取决于资料是否完整、正确、有权限且保持更新。' },
        { term: '检索', english: 'Retrieval', meaning: '根据用户问题，从资料库里找出少量最相关的内容。', why: '检索决定模型能看到什么；漏掉关键资料，再好的生成步骤也补不回来。' },
        { term: '片段', english: 'Chunk', meaning: '把长文档切成适合单独检索的小段，例如一个标题下的几段文字。', why: '切得太大噪声多，切得太小会丢失上下文，影响答案完整性。' },
        { term: '向量', english: 'Embedding', meaning: '把文字语义变成一串数字，让意思相近的内容在数字空间中更接近。', why: '它帮助系统找到“措辞不同但意思相近”的资料，但数字接近不等于事实正确。' },
        { term: '候选', english: 'Candidates', meaning: '初步检索出来、还没有最后排序的一组资料片段。', why: '候选数量决定召回范围；最终只把少量高相关内容交给模型，控制噪声和成本。' },
        { term: '重排', english: 'Reranking', meaning: '对候选内容再次精细比较，把真正最能回答问题的片段排到前面。', why: '初检追求找得全，重排追求排得准；两者解决的问题不同。' },
        { term: '上下文', english: 'Context', meaning: '模型这一次实际看到的全部文字，包括规则、问题、资料和对话历史。', why: '没有放进上下文的资料，对模型等于不存在；窗口大小也限制能放入多少内容。' },
        { term: '依据', english: 'Grounding', meaning: '让答案中的关键结论能对应到检索到的具体资料，而不是只靠模型记忆。', why: '有依据才能核对、追责和发现资料本身的问题。' },
        { term: '评估', english: 'Evaluation', meaning: '用固定问题、标准答案和检查指标，判断系统是否真的变好。', why: '“看起来回答得更顺”不是证据；检索、回答、权限和延迟要分别测量。' },
      ]}
    />
  )
}

/** Linux 主题的共享前置概念；从“操作系统负责什么”开始，不假设读者用过终端。 */
export function LinuxPrimer() {
  return (
    <TopicPrimer
      title="Linux 零基础导读"
      intro="先把操作系统、内核、终端和程序分开，再观察它们怎样共同完成一次命令。"
      items={[
        { term: '操作系统', english: 'Operating System', meaning: '管理电脑硬件并为程序提供统一能力的软件，例如同时运行多个程序、保存文件和连接网络。', why: '应用程序通常不直接操作硬件，而是请求操作系统代为完成。' },
        { term: '内核', english: 'Kernel', meaning: '操作系统最核心的部分，直接管理处理器时间、内存、文件、设备和安全边界。', why: '很多看似神奇的 Linux 机制，最终都是内核规则与系统调用共同作用的结果。' },
        { term: '发行版', english: 'Distribution', meaning: '把 Linux 内核、系统工具、软件包和默认配置组合成可安装系统的一套成品，例如 Ubuntu 或 Debian。', why: '命令和路径可能因发行版不同而变化，但内核与进程模型基本一致。' },
        { term: '终端', english: 'Terminal', meaning: '输入命令、查看文字输出的窗口。它本身通常不执行命令，而是把输入交给命令解释器。', why: '分清终端与 Shell，才能理解提示符、退出码和后台任务从哪里来。' },
        { term: '命令解释器', english: 'Shell', meaning: '读取你输入的命令，展开路径和变量，启动程序，并连接输入输出的程序，常见的是 Bash。', why: '管道、重定向和通配符往往由 Shell 处理，不是每个命令自己实现。' },
        { term: '进程', english: 'Process', meaning: '一个正在运行的程序实例，拥有编号、内存空间、打开的文件和当前状态。', why: '服务卡住、端口占用和权限问题，最终都要落到具体进程上排查。' },
        { term: '文件路径', english: 'Path', meaning: '用文字说明文件或目录在哪里。以 / 开头的是绝对路径，否则通常相对当前目录。', why: '路径解析、权限检查和挂载点共同决定一次文件访问能否成功。' },
        { term: '权限', english: 'Permissions', meaning: '系统根据用户、用户组和文件规则，决定谁能读、写或执行某个对象。', why: '“文件存在”不代表当前用户能读；“命令找不到”也不一定是程序没安装。' },
        { term: '服务', english: 'Service', meaning: '由系统在后台持续管理、通常开机自动启动的程序，例如 Web 服务或日志服务。', why: '服务状态、启动失败原因和日志位置，是 Linux 运维最常检查的证据。' },
        { term: '日志', english: 'Log', meaning: '程序或系统按时间记录的事件文字，用来回答“发生了什么、何时发生、影响了谁”。', why: '日志是状态证据，但必须结合退出码、进程状态和配置一起判断。' },
      ]}
    />
  )
}

/** 计算机网络主题的共享前置概念；从“数据怎样到另一台机器”开始，不假设读者懂代码或网络。 */
export function NetworkPrimer() {
  return (
    <TopicPrimer
      title="计算机网络零基础导读"
      intro="先把主机、数据包、地址和协议分开，再看一次网页访问怎样经过每一层。"
      items={[
        { term: '网络', english: 'Network', meaning: '多台设备通过链路和共同规则交换数据的系统。小到两台电脑，大到连接全球服务器的互联网。', why: '网络不是一根虚拟网线，而是许多设备、链路和规则协作的结果。' },
        { term: '主机', english: 'Host', meaning: '网络中发送或接收数据的设备，例如电脑、手机、打印机和服务器。', why: '主机、交换机和路由器职责不同，排障时必须知道数据当前在哪类设备上。' },
        { term: '数据包', english: 'Packet', meaning: '数据在网络上传输时被切成的一段带有控制信息的内容，就像贴有地址和编号的信封。', why: '大数据会被拆成多个包，它们可能走不同路径、乱序到达或丢失。' },
        { term: '协议', english: 'Protocol', meaning: '通信双方共同遵守的规则，规定怎样描述数据、何时发送、出错怎么办。', why: '设备能连接不代表能通信；双方还必须使用相容的协议。' },
        { term: '地址', english: 'Address', meaning: '用来标识设备或程序的一组数字与规则，例如 MAC 地址、IP 地址和端口。', why: '不同地址在不同层工作，把“找到网卡”“找到主机”和“找到程序”混为一谈会误判故障。' },
        { term: '端口', english: 'Port', meaning: '主机内部用于区分不同网络服务的编号，例如 80 常用于 HTTP、443 常用于 HTTPS。', why: 'IP 地址找到机器，端口帮助机器把数据交给正确的程序。' },
        { term: '路由', english: 'Routing', meaning: '根据目的地址选择下一跳设备的过程，逐跳把数据包送向目标网络。', why: '上网不是两台电脑直连，而是每个路由器只决定下一步。' },
        { term: 'DNS', english: 'Domain Name System', meaning: '把人类容易记住的名称转换成 IP 地址的分布式系统。', why: '名称解析失败时，后续连接根本不会开始，但它与网络不通是不同故障。' },
        { term: 'TCP 与 UDP', english: 'Transport Protocols', meaning: '两种常见传输协议。TCP 提供有序、可靠的字节流，UDP 发送独立数据报但不保证到达和顺序。', why: '网页文件通常重视可靠，实时音视频往往更重视及时；选择取决于应用愿意承担什么。' },
        { term: '抓包', english: 'Packet Capture', meaning: '在特定位置记录网络数据包的工具或行为，用来观察协议实际交换了什么。', why: '抓包把“我猜网络有问题”变成可核对的证据，但只能看到捕获点当时经过的数据。' },
      ]}
    />
  )
}

/** MySQL 主题的共享前置概念；从“长期保存结构化数据”开始，不假设读者写过 SQL。 */
export function MysqlPrimer() {
  return (
    <TopicPrimer
      title="MySQL 零基础导读"
      intro="先分清数据库、表、行、索引和事务，再观察一条 SQL 怎样变成结果。"
      items={[
        { term: '数据库', english: 'Database', meaning: '长期保存数据并支持查询、更新、约束和恢复的软件系统。MySQL 是其中一种关系数据库。', why: '它不是普通文件：多个用户同时读写、机器突然断电时，仍需要保持数据可理解、可恢复。' },
        { term: '表与行', english: 'Table / Row', meaning: '表按固定结构保存一类对象，例如商品；行是表中的一个具体对象，例如商品 42。', why: '查询、索引和事务都围绕表与行展开；先知道数据边界，才能判断约束是否足够。' },
        { term: 'SQL', english: 'Structured Query Language', meaning: '用来描述要对数据库做什么的语言，例如查询商品、插入订单或修改余额。', why: '应用说的是目标，数据库仍要自己选择怎样读取和执行；SQL 正确不代表性能正确。' },
        { term: '主键', english: 'Primary Key', meaning: '唯一标识一行数据的字段或字段组合，例如商品编号。它不能为空，也不能重复。', why: 'InnoDB 用主键组织数据，更新主键和设计索引时都会影响存储位置。' },
        { term: '索引', english: 'Index', meaning: '为快速查找某些字段而额外维护的数据结构，类似书前面的目录。', why: '索引减少扫描范围，但会增加写入成本和存储占用；不是越多越好。' },
        { term: '事务', english: 'Transaction', meaning: '把一组数据库操作当成一个工作单元：全部成功提交，或失败后全部回滚。', why: '转账同时扣款和入账，不能只完成一半；并发时还需要定义能看到哪些中间状态。' },
        { term: '提交与回滚', english: 'Commit / Rollback', meaning: '提交让事务变化正式生效，回滚撤销尚未提交的变化，使数据回到事务前的逻辑状态。', why: '客户端收到成功、日志是否持久化、副本是否应用是不同事实，需要分别验证。' },
        { term: '存储引擎', english: 'Storage Engine', meaning: '数据库内部负责实际存储、索引、锁和恢复的组件。MySQL 默认常用 InnoDB。', why: '表的行为很大程度由引擎决定，不能把 MySQL 所有表都当成同一种实现。' },
        { term: '日志', english: 'Log', meaning: '数据库按顺序记录的事件文件，用于恢复、归档或复制。不同日志解决不同问题。', why: 'redo、undo 和 binlog 名字相近但职责不同，混在一起会误解崩溃恢复和主从复制。' },
        { term: '副本', english: 'Replica', meaning: '从主节点接收并应用数据变更的另一台服务器，用于读取扩展和故障切换。', why: '复制需要时间，副本可能落后；有副本不等于所有请求立即看到相同数据。' },
      ]}
    />
  )
}

/** 大模型主题的共享前置概念；从文本预测重新开始，不假设读者学过 Agent 或 RAG。 */
export function LlmPrimer() {
  return (
    <TopicPrimer
      title="大模型零基础导读"
      intro="先分清模型、参数、Token 和生成，再看一次回答怎样从数字计算中产生。"
      items={[
        { term: '模型', english: 'Model', meaning: '一个把输入转换成输出的计算系统。大语言模型接收文字片段，为下一个 Token 给出分数；这里的“大”主要指参数数量和训练规模。', why: '模型不是人在里面查资料，输出是计算结果；流畅也不自动代表真实。' },
        { term: '参数', english: 'Parameter', meaning: '训练过程中不断调整的大量数字，类似许多可调旋钮。它们共同决定输入的文字会得到怎样的输出分数。', why: '参数不是逐条保存的问答记录，改变一个旋钮可能同时影响很多种表达。' },
        { term: 'Token', english: 'Token', meaning: '模型处理文字的小单位，可能是一个字、词的一部分、标点或空格组合。每个 Token 在模型中对应一个编号。', why: '计费、上下文长度和生成速度都按 Token 计算，不能把 Token 直接等同于一个汉字或一个单词。' },
        { term: '上下文', english: 'Context', meaning: '模型这一次生成时能看到的输入，包括系统要求、历史对话、用户问题和你提供的资料。', why: '上下文有容量上限；没放进去的内容不会自动被模型看见，放进去也不保证被正确使用。' },
        { term: '训练', english: 'Training', meaning: '用大量示例反复调整参数，让模型输出更接近训练目标。预测下一个 Token 是语言模型最常见的训练任务之一。', why: '训练改变模型参数，不是每次聊天都在学习；聊天记录不会自动永久改变模型。' },
        { term: '微调', english: 'Fine-tuning', meaning: '在已有模型上，用一组针对性示例继续调整参数，让输出更符合某类任务或格式。', why: '微调适合稳定行为与风格，不适合代替频繁更新的事实资料。' },
        { term: '对齐', english: 'Alignment', meaning: '让模型行为更符合人的意图、规则与安全约束的过程，常见方法包括人类反馈训练和规则奖励。', why: '会预测下一词不代表会可靠地遵循要求；对齐提高符合度，但不能消除全部风险。' },
        { term: '推理', english: 'Inference', meaning: '使用已经训练好的模型处理新输入并生成输出的过程。日常聊天中的一次回答就是推理。', why: '训练与推理是两个阶段；推理需要计算资源，并产生延迟、内存和费用。' },
        { term: '幻觉', english: 'Hallucination', meaning: '模型生成了看起来合理、实际上缺乏依据或错误的内容。它不是程序报错，输出仍可能非常通顺。', why: '流畅度不是正确性证据；重要事实需要外部资料、工具结果和独立核对。' },
        { term: '温度', english: 'Temperature', meaning: '生成时调整候选 Token 概率分布陡峭程度的参数。温度低通常更集中，温度高通常更多样。', why: '低温不保证答案正确，高温也不等于更有创造力，它只改变选择方式。' },
        { term: '评估', english: 'Evaluation', meaning: '用事先定义的任务、样本和标准检查模型输出，而不是只看一次演示是否令人满意。', why: '没有测试集和基线，就无法判断改动究竟提升了质量，还是只换了一种说法。' },
      ]}
    />
  )
}
export function RedisPrimer() {
  return (
    <TopicPrimer
      title="Redis 零基础导读"
      intro="先分清键、值、缓存、过期和持久化，再观察一个键怎样在内存里变化。"
      items={[
        { term: '键与值', english: 'Key / Value', meaning: '键是用来查找数据的名字，值是键对应的数据。Redis 的键是不区分类型的字节字符串。', why: '应用必须先设计好键的命名和生命周期，否则无法判断 TTL、淘汰和排查对象归属。' },
        { term: '缓存', english: 'Cache', meaning: '把经常访问的数据临时放在更快的位置，供后续请求直接使用；Redis 常被用作缓存。', why: '缓存是副本而不是事实来源，丢失后应能从数据库或其他源重新构建。' },
        { term: '数据结构', english: 'Data Structure', meaning: '数据在内存中的组织方式，例如字符串、哈希、列表、集合和有序集合。', why: '不同结构对应不同操作和复杂度；选错结构会让简单需求变成多次扫描。' },
        { term: '命令', english: 'Command', meaning: '客户端请求 Redis 执行的操作，例如 GET 读取、SET 写入、EXPIRE 设置失效时间。', why: '命令是否原子、是否阻塞、返回值含义决定业务状态是否可靠。' },
        { term: '内存对象', english: 'Redis Object', meaning: 'Redis 为每个值维护的包装信息，包含类型、编码、引用计数等，而不只是裸数据。', why: '相同逻辑值可能因编码不同占用不同内存，容量规划不能只数键。' },
        { term: 'TTL', english: 'Time To Live', meaning: '键还能存活的时间，单位为秒。到期后键在逻辑上不再可用。', why: 'TTL 到期与内存不足淘汰是不同原因；两者都会导致 GET 返回 nil。' },
        { term: '持久化', english: 'Persistence', meaning: '把内存状态写成可恢复文件的过程。Redis 常用 RDB 快照和 AOF 写日志。', why: '重启恢复不是自动无损；快照间隔、日志刷新策略决定可能丢失多少最近写入。' },
        { term: '主从复制', english: 'Replication', meaning: '主节点把写入传播给一个或多个副本，副本再应用这些变化。', why: '复制提供数据副本和读扩展，但异步传播会带来延迟，甚至故障时丢数据。' },
        { term: '分片', english: 'Sharding', meaning: '把不同键分布到多个节点，让总容量和吞吐不再受单台机器限制。', why: '分片不等于自动均匀；热点键仍可能集中压垮某个节点。' },
        { term: '原子操作', english: 'Atomic Operation', meaning: '一个操作在执行时不会被其他客户端的命令插入，要么完整完成，要么没有生效。', why: '单条命令原子不代表“检查、计算、写入”整个业务流程原子，复杂业务仍需锁、Lua 或数据库约束。' },
      ]}
    />
  )
}
