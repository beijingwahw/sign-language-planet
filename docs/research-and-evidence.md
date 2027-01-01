# 研究依据与发布验收

本记录对应 2026-12 本地审查批次（基线 `436b383`，实现截至 `bccb5b7`）。它是设计依据与验收记录，不是学习效果、语言学准确性或无障碍合规认证。前沿不等于有效：优先采用可复现研究、可回滚实现和明确的证据边界。

## 研究如何影响设计

| 依据 | 观察与设计决策 | 证据边界 |
| --- | --- | --- |
| [Retrieval Practice in Stepwise Worked Examples Improves Learning, Learning and Instruction (2025), DOI: 10.1016/j.learninstruc.2025.102196](https://doi.org/10.1016/j.learninstruc.2025.102196) | 164 名成人的随机实验，分步回忆后看解答组一周后表现更好。课程添加可选“先回忆 → 揭示 → 自评”；不替代示范。 | 原研究是问题求解示例，且回忆组学习时间更长；不是手语实验，不证明本项目学习效果。 |
| [The role of variable retrieval in effective learning, PNAS (2024), DOI: 10.1073/pnas.2413511121](https://doi.org/10.1073/pnas.2413511121) | 词汇学习实验中，改变检索线索并搭配间隔检索有利于记忆；复习加入可切换情境，保留直接回忆。 | 文字词汇任务不等于手语产出。既有 1/3/7/14/30 天调度不变，不把轮换文案当作记忆测量。 |
| [Zou & Lin, A basic General Service List for Chinese Sign Language, JDSDE (2025), DOI: 10.1093/jdsade/enaf012](https://doi.org/10.1093/jdsade/enaf012) | 基于 103,061 个语料标记，提出含 902 种词项的中国手语基础词表。未来可据真实语料及社群需求讨论课程覆盖与顺序。 | 查阅出版机构摘要；未获得全文词表或逐项授权。频率不等于教学难度，更不证明任一示意图正确。本批次未导入手势。 |
| [Modelling the Distribution of Human Motion for Sign Language Assessment, ECCV Workshops 研究章节, DOI: 10.1007/978-3-031-92591-7_1](https://doi.org/10.1007/978-3-031-92591-7_1) | 研究以母语手语者运动分布为依据并与人工评分比较，提示反馈应容纳合理变化。 | 本项目仍是单手关键点和基础规则匹配，不实施论文模型、不能声称相同准确率或语言能力评定。 |
| [Zapata et al., Sign language teaching protocol with an interactive robotic arm and real-time vision feedback, PLOS One (2026), DOI: 10.1371/journal.pone.0345934](https://doi.org/10.1371/journal.pone.0345934) | 2026-10-28 的厄瓜多尔手语研究方案，拟由专家独立评价手形、掌向、位置、运动、非手部表达及协调。可借鉴未来人工验收维度。 | 这是研究方案，尚未报告实验结局；厄瓜多尔手语不是中国手语。不能据此宣称 AI 教学更有效。 |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/)、[Long Tasks API](https://www.w3.org/TR/longtasks/) | 用作键盘、焦点、回流、对比度、输入和主线程性能验收参考。 | 标准不是本应用通过的认证；必须观察实机与浏览器，缺失指标为无结论。 |

另发现 2026 年 [Negotiating standard Chinese sign language: Ideology, education, and metalinguistic awareness among deaf signers in contemporary China, Linguistics and Education](https://doi.org/10.1016/j.linged.2026.101582) 的出版机构摘要，讨论教育、社群和语言规范的关系。全文本次未能打开，因此这里只列为进一步核读候选。补充检索亦发现 2026 年 [Striking the Balance: How Variability Shapes Retrieval Practice and Worked Examples for Transfer Learning](https://doi.org/10.1007/s10648-026-10169-w)，出版机构全文未能打开，不据其推断本应用的迁移效果。

## 已实现及验收证据映射

| 本地提交 | 实现与风险控制 | 当前验证 |
| --- | --- | --- |
| `1cb89f2` | 统一 Pages base、模型、Wasm、示例和 SW scope；manifest 使用相对路径。 | 模拟根路径/项目子路径缓存、离线 shell 回退；生产资源静态检查。 |
| `209a7d9` | 可选分步回忆；无需相机，显示真实课程步骤，回忆自评不写进度分数。 | `stepRecall.test.ts` 检查先揭示后评分、一次评分一次推进、空步骤安全；键盘焦点仍需实测。 |
| `5cdd676` | 基于现有情境变化回忆提示，允许直接回忆；不修改复习日程或内容。 | `reviewCue.test.ts` 检查 9 课覆盖、确定性、原调度不变、异常降级；学习迁移未测。 |
| `1fea5f6` | 课程显式展示语言/地区、参考资料与审核缺失。ILY 的 ASL 来源可查，[Lifeprint](https://www.lifeprint.com/asl101/pages-signs/i/ily.htm) 不证明本课图解正确；谢谢的原有中国手语来源本次无法核实，其余未标明语言的内容不擅自归类。 | `lessonTrust.test.ts` 检查缺少来源时不冒充认证；母语手语者逐课审核尚未完成。 |
| `67bc2d4` | 照片解码错误释放加载状态，AI/相机失败路径提供非 AI 学习入口。示例不新增个人记录；静态照片不证明动态动作、摄像头匹配单独聚合。 | `practiceEvidence.test.ts` 检查来源、失败恢复、旧回调、样例不计个人分；实体和真实浏览器未测。 |
| `bccb5b7` | 生产构建直接生成全部 hashed assets（包括动态练习路由）清单，按 scope 和构建标识隔离缓存；状态判断避免将空缓存表示为就绪。 | SW 模拟、构建标识回归；核对真实 dist 三项 assets 都在 SW 清单；历史记录、日历、review 保留测试。 |

`npm run check` 在上述本地批次完成后 **54/54 测试通过**，包括静态项目检查、Lint、TypeScript 与 Vite 生产构建；`git diff --check` 通过。已核对产物中的示例 JPEG 与模型、Wasm 文件存在，尚未验证浏览器实际模型推理。旧记录按原来源保留；历史活动日期没有来源字段，不能可靠追溯哪些活动来自旧示例，不进行破坏性清理。

## 可复现发布验收矩阵

状态仅表示已观察的证据层级。每次发布应记录提交、部署 URL、浏览器/版本、系统/设备、视口、网络状态及每项结果（通过 / 失败 / 未验证）；失败附步骤和控制台错误。使用非个人测试图片；不保存摄像头影像或真实学习者个人信息。

| 门槛 | 操作及通过条件 | 历史本地批次状态（后续真实发布证据见下表） |
| --- | --- | --- |
| 构建与产物 | `npm ci && npm run check`；检查 `dist/sw.js` 的 `BUILD_ASSETS` 列表等于 `dist/assets/` 的实际文件，含 PracticePage 动态模块；`dist/index.html` 资源均使用项目 base，Pages workflow 复制为 `404.html`。 | 本地完整检查通过；产物核对通过。CI/部署须在统一推送后复核。 |
| Pages 路由 | 先确认 Pages Source=GitHub Actions、部署成功及真实 HTTPS URL。在浏览器从项目根依次导航至 `lessons`、`lesson/hello`、`practice?lesson=hello`、`progress`、`review`；每页直输 URL、刷新、返回/前进。深链可由 404 shell 加载，但必须挂载正确页面，不可跳回错误位置；未知路径回主页；JS/CSS 不得返回 HTML 或错 MIME。 | Pages 基线 CI #19 成功，历史部署 #1 因 Pages 未启用而失败。本地批次未部署，真实 URL 未验证。 |
| 样例 / 照片 / 模型 | 新会话不授予相机，运行示例，确认模型及实际所选 Wasm JS/二进制从项目 base 加载，无跨域错路径；示例重复分析不增加个人成绩。用测试 JPEG、损坏 JPEG、超过限制文件测试，失败后可重新选择，成功图像不验证运动。模拟模型资源不可用后确认非 AI 课程入口可用。 | URL、资产文件、纯状态测试通过；实际解码和模型推理未验证。 |
| SW scope / 离线 / 升级 | 新浏览器配置首次在线安装，不先打开练习页；观察 controller、scope 和完整预缓存，再切断网络，直访含 query 的练习页及其它深链。验证本机模型/样例加载、外域不拦截、未知路径回退；恢复网络升级至新构建并确认新旧缓存隔离、旧学习记录保留、无其它子项目缓存被删除。 | 根/子路径和 cache lifecycle 模拟、构建清单、历史数据测试通过；真实 CacheStorage、首次离线及升级实测未验证。 |
| 键盘与窄屏 | 在 320 CSS px、200% 缩放、减少动效及高对比度模式下，检查页面横向溢出、文字截断、触控目标、焦点可见与遮挡；只用 Tab/Shift+Tab/Enter/Space/Escape 完成导航、分步回忆、自评、提示切换、弹窗关闭及焦点返回。用可用屏幕阅读器确认状态通知和按钮名称。 | 代码审查与编译通过；未做真实视觉、键盘或辅助技术验收，不能宣称 WCAG 2.2 合规。 |
| 真摄像头 | 分别允许、拒绝、取消权限和无设备；观察正在请求、活动、失败及恢复；切换可见性、拔出设备、停止并重启、离开页面。确认 track 结束、旧帧不会产生分数、无残留媒体访问；模仿静态与动态目标，测试遮挡、低光、左/右手及不同视角。 | 生命周期及反馈纯逻辑测试通过；模拟权限和实体设备均未测。 |
| 语言与学习质量 | 请所选语言/地区的母语手语者（优先聋人社群参与）逐课审查手形、掌向、位置、运动、非手部表达、真实情境与变体，明确来源、审核人同意和版本。随后以自愿参与者对照试验检验 24h/7d 保持、未见情境迁移、错误反馈、主动退出率；区分自评和专家评价。 | 未开展人工语言审核或教学效果研究；不以模型分数声称掌握手语。 |
| 同设备 sync-vs-Worker | 当前仅有纯协议与性能模块，先完成 opt-in Worker 适配器（含同步 fallback）。同设备/浏览器、模型、分辨率、输入片段、测试时长及预热对齐，至少重复多轮、交替运行顺序；记录帧反馈年龄、推理时长、主线程 Long Tasks、回调/呈现间隔、掉帧/合并、内存、启动错误、旧结果及 ImageBitmap/track 释放。若 Long Tasks 不支持/采集失败，标为未验证而非零。只有主线程负担可重复下降且反馈及时性、结果一致性和资源清理不退步，才讨论默认启用。 | 纯 fake transport、generation/frameEpoch、性能摘要测试通过；实际 Worker 和对照测量不存在，不作性能提升声明。 |

目前本地真实浏览器受环境阻塞：Playwright headless shell 缺失，系统 Chromium wrapper 所需二进制缺失。完成 Pages 设置后先验收 HTTPS 路由与资源，再验收生命周期；实体摄像头应另行实测。所有项目保持本地影像隐私约束。

## 候选工作顺序

1. 完成上述真实浏览器/设备门槛，优先修复可复现的阻塞。
2. 与中国手语母语者及地区社群合作验证课程；以语料频率和教学需求共同确定扩课顺序。
3. 当人工评价有效且数据获得明确许可后，再考虑容纳不同合理动作的分布式评分方案；无证据时不添加新的评分维度或普适语言标签。
4. 保持同步路径为默认；完成 Worker 可重复证据与失败回退后再决定是否推广。真实学习成效需要独立研究，不由 CI、用户自评分数或帧速率代替。


## 2026-12-28 研究与可信反馈增补

- [Cai 等，CHI 2026，Toward Scalable ASL Education，DOI 10.1145/3772318.3790774](https://doi.org/10.1145/3772318.3790774)：第一视角双目系统、教师参与设计与 13 名 Deaf ASL 参与者的短期可行性评价，强调减少误纠正和按错误严重程度组织反馈。参见[作者所在机构论文全文](https://www.cse.psu.edu/~mkg31/papers/chi26_asl_learning.pdf)。其准确率、手语语言和传感条件不能转移到本项目。
- [Hassan 等，CHI 2026，ASL Educators’ Perspectives on AI，DOI 10.1145/3772318.3791928](https://doi.org/10.1145/3772318.3791928)：[作者机构开放版本](https://www.open-access.bcu.ac.uk/17020/)记录了 12 名 ASL 教师访谈及 6 名 Deaf 教育者的焦点小组。结构化自适应纠正和对话练习方向应由语言社群及教师共同设计。这不是中国手语课程验证、也不直接证明 AI 提高长期学习效果。

落实为本地三层约束：**观察条件**（是否存在完整、有限、符合画面范围的关键点）、**可提供的指导**（暂无法观察时仅提示调整画面，观察可用时提供基础手形/已有动作规则提示）、**记录资格**（成功、来源、当前课程与尝试、完整匹配条件独立通过）。距离过远、遮挡导致数据不完整、越界或无效点不产生分数或手指错误判断。目前只基于关键点完整性/已有画面阈值筛查，不是经标定的置信概率，不能保证发现全部遮挡。

该阶段另修复存储写失败时不误报笔记/恢复成功、历史路由切换的尝试归因，以及中断/重复画面不能组成连续保持。合成回归证明状态与记录门槛，实际摄像头误纠正率、不同设备帧间隔阈值、不同地区母语手语者评价和长期学习效果仍待独立实验；未上传影像、未引入云端模型或默认 Worker。

### 独立浏览器验收入口

执行 `npm run build` 后，可在已安装 Playwright 和对应 Chromium 的开发/测试环境运行 `npm run smoke:browser`。Playwright 是可选测试工具，不增加应用运行依赖；可在临时测试环境安装，浏览器未安装时命令以非零状态明确报告未验证。脚本仅在同一 runner 的 127.0.0.1 启动 Pages-like 生产产物 server，记录 SW 控制耗时、可观测响应字节与 AI 请求，在首次进入练习室前断网、运行实际示例并检查个人记录不变，最后检查 320 px 回忆流程焦点和横向溢出。响应体字节不是网络计费量，无法取得大小的请求单独计数；不等价于真实 Pages HTTPS、实体相机或辅助技术认证。本地环境缺少 Chromium 可执行文件；已有托管 Chrome 的历史实测见下。任何新的缓存策略或学习交互都需在对应新版本重复验证。

### 手动托管浏览器验证与历史结果

独立工作流 `.github/workflows/browser-smoke.yml` 仅响应手动 `workflow_dispatch`；在 GitHub 托管 `ubuntu-24.04` runner 上打印实际预装 Chrome 版本，临时安装固定版本 Playwright 1.62.1 作为驱动，使用其 Chrome channel。它无发布或 Pages 权限、不改常规 CI、不使用账户或学习者资料；仅在 runner 回环地址测试生产产物。Ubuntu 标签固定操作系统而非不可变浏览器版本；每次运行记录实际 Chrome 版本。参见[官方 runner 镜像软件清单](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md)及[Playwright 浏览器说明](https://playwright.dev/docs/browsers)。已发布版本的两次重要真实验收如下；当前本地候选尚未进行托管 Chrome 测试。

| 精确发布版本与运行 | 观察 | 局限 |
| --- | --- | --- |
| [`a91d8c8` · manual #2](https://github.com/beijingwahw/sign-language-planet/actions/runs/52501030441) | Chrome 158.0.8127.88；冷启动 1110 ms，响应体 49,675,915 字节；正常关闭首访引导，断网深链及真实官方示例 93 分、个人记录不变。窄屏 `getByRole('heading', { name: '试着想起这一步' }).waitFor()` 等待 30s 超时，定位到隐藏 h3，因此整体失败。 | 无法仅据此确定隐藏节点的 CSS 根因。 |
| [`349f9ca` · manual #3](https://github.com/beijingwahw/sign-language-planet/actions/runs/52726584314) | CSS 历史缺失恢复后，同一 smoke 全部通过，Chrome 158.0.8127.88；冷启动 2289 ms、响应体 49,778,941 字节；真实离线示例 93 分且个人记录不变；320 px 横向宽度及回忆 Enter/Tab 焦点通过，捕获 pageErrors=0。对应 [CI #27](https://github.com/beijingwahw/sign-language-planet/actions/runs/52726485686) 成功，[Pages #5](https://github.com/beijingwahw/sign-language-planet/actions/runs/52726485694) 构建成功、部署设置未启用导致 404。 | 回环地址与合成示例，不是 Pages HTTPS、关闭 drawer/resize 验收、屏幕阅读器、实体摄像头、CSL 语言审核或学习效果。 |
| [`2133c82` · manual #4](https://github.com/beijingwahw/sign-language-planet/actions/runs/52945028153) | Chrome 158.0.8127.88；课程冷安装响应体 1,309,592 字节，无 AI 请求；断网非 AI 课程入口、独立下载全包和实际离线样例评分 93/记录不变通过。失败位置为菜单 computed display 实际 `flex`、测试预期 `inline-flex`；其余几何值一致。 | 只纠正 flex item 的 computed display 测试限定，未改变应用；后续断言当次尚未执行。 |
| [`aea52957` · manual #5](https://github.com/beijingwahw/sign-language-planet/actions/runs/52945355013) | Chrome 158.0.8127.88，全部通过：冷 shell 761 ms、1,309,592 字节、未知大小 0、AI 请求 0；全部七项 AI 选择下载 48,488,701 字节；离线真实示例 93 且记录不变；320 CSS px drawer 焦点循环/Escape/跨959→961→320 px；回忆焦点和无溢出，pageErrors=0；双标签页合成外部记录不计入本组；来源标签与复习答案隐藏；目标恢复、日期保留。 [CI #29](https://github.com/beijingwahw/sign-language-planet/actions/runs/52945327381) 100/100；[Pages #7](https://github.com/beijingwahw/sign-language-planet/actions/runs/52945327626) 构建成功、部署 404。 | 这是该确切发布版本冷安装的证据。49,778,941→1,309,592 字节约减97.37%，不是磁盘/网络计费量或设备速度承诺；不是旧版缓存升级、真实多标签竞争、物理相机、屏幕阅读器、实际 Pages 或语言与教学验证。 |

### 中国自然手语与人本评价的研究补充

- [Liu 等，CHI 2026，Beyond Technical Metrics，DOI 10.1145/3772318.3791429](https://doi.org/10.1145/3772318.3791429)：[吉林大学研究团队介绍](https://ccst.jlu.edu.cn/info/1092/20848.htm)指出，场景感知 CNSL 生成原型即使技术指标良好，复杂空间表达的用户理解仍可能不足。此次只核对研究团队介绍及论文摘要，未取得完整论文。项目验收应独立观察母语手语者理解、认知负担及文化/区域适切性，不将模型匹配率、性能分数或软件 CI 当作有效沟通。
- [Tang & Piper，CHI 2026，Reimagining Sign Language Technologies，DOI 10.1145/3772318.3790624](https://doi.org/10.1145/3772318.3790624)：[作者全文](https://xinrutang.github.io/file/CHI26-Deaf/CHI26-Deaf.pdf)访谈 13 名中国聋人内容创作者，分析手语、文字、图像及文化语境共同参与意义建构的实践。这里的设计推论是保留多模态、明确语言变体并由聋人社群共同验证资料，而非虚构新手势或统一所有表达。访谈不是本项目课程效果的实验证据。

新的论文支持现有证据门槛：在得到真实用户理解和社群验证以前，不扩大连续手语翻译、语法纠正、自动等级或语言认证功能。

## 2026-12-30 离线资源的真实浏览器证据与后续候选

已发布的 CSS 历史缺失恢复版 `349f9ca` 在 [手动 Chrome smoke #3](https://github.com/beijingwahw/sign-language-planet/actions/runs/52726584314) 实际使用 Chrome 158.0.8127.88 并成功：首次访问 2289 ms 取得 SW 控制、可观测响应体 49,778,941 字节（未知大小请求 0），首次离线深链练习页正常挂载、官方示例的真实 MediaPipe 推理未改变个人记录，320 CSS px 回忆键盘流程通过。冷安装的七项模型/WASM 资源共 48,488,701 字节。响应体是浏览器报告的资源字节，不等于网络传输计费、磁盘占用或用户设备统计；该运行也不是实体摄像头、屏幕阅读器、真实 Pages 或学习效果验收。

据此，本地候选将自动课程缓存与可选 AI 资源包分离；首次课程安装不再要求完整 AI 包。联网 AI 仍按需读取并缓存，用户可以经离线学习界面主动下载完整包；保留标准、非 SIMD、模块 WASM 三种变体和模型，缓存内容版本独立于应用 shell，旧 v4 下载仅将字节哈希符合当前产物的资源迁入新缓存，若迁移失败保留旧缓存。下载失败、AI 尚未缓存或设备不支持时，非 AI 学习不应被阻塞；“资源已下载”不保证模型在设备上运行成功。没有删减资产或启用 Worker。

本地 SW 行为测试覆盖子路径、shell 无 AI 下载、AI 不可用/配额异常、完整包下载、缺项重试、并发合并、旧缓存内容验证、版本隔离；产物 7 个 AI 文件（48,488,701 字节）及 3 个 hashed app bundle 与生成清单逐项核对。下一次真实 Chrome 验收需验证新版首次冷安装无 AI 请求、首次离线练习可通过非 AI 课程入口恢复、主动完整下载后离线示例确实运行且不写入个人成绩，保留 320 px 键盘流程；旧版的测量不能代替新版结果。另需在真实浏览器执行旧 v4 → 新版迁移、缓存容量受限和多浏览器测试，确认未丢学习记录或旧下载；本地模拟不是该实测。

### 新一轮 CSL 具身学习与诊断研究

- [Zhao 等，CHI 2026 Interactive Demos，ArtfulSign（DOI 10.1145/3772363.3799131）](https://doi.org/10.1145/3772363.3799131)：[作者机构介绍](https://sec.buu.edu.cn/art/2026/2/20/art_12388_822830.html)了以语义讲解、轻量情境、本机识别和重复练习相结合的中文手语学习原型。本次未能直接打开 ACM 全文；它是 Interactive Demo，不是证明长期学习成效的受控实验。项目据此将**既有**课程的使用情境、提示和来源/审核状态带入独立 AI 练习入口及复习揭示后的对照阶段；回忆阶段不提前展示答案，原有自评/成绩/调度不变，不增加未经证实的手势。
- [NationalCSL-DP，Scientific Data (2025)，DOI 10.1038/s41597-025-04986-x](https://doi.org/10.1038/s41597-025-04986-x)：出版机构索引描述面向孤立词级识别的双视角语料，涵盖 6,707 词项。全篇页面本次受访问限制；数据规模与识别基准不证明地区变体、自然交流或教学正确性，不授权本项目导入媒体或形成评分规则。
- [Ye 等，WSLP 2026，DOI 10.18653/2026.wslp-1.24](https://aclanthology.org/2026.wslp-1.24/)：发布摘要的 150 个孤立词、四个视频多模态模型的遮挡对照显示手部局部细节对准确率的方向性影响，但预设对照的 95% 区间跨零且部分模型表现接近下限。它强调技术指标需要诊断控制条件，不支持把单手关键点或模型匹配度解释为语言理解或真实交流。项目继续保留已有观察条件、反馈与记录资格分离，不扩大自动语言评价。

### 实时反馈的非视觉通知边界

参考 [WCAG 2.2 4.1.3 Status Messages](https://www.w3.org/TR/WCAG22/#status-messages)，视觉反馈卡的连续帧分数、保持进度和各手指状态继续可读取，但不应构成每帧变化的整块 live region。当前候选独立提供语义状态通知：保持/调整省略连续变化的数字；短暂画面波动须稳定 450 ms 才更新通知；相机操作状态、一次性照片/示例结果、匹配完成及保存回执即时更新。纯测试验证文字分类与数字变化不引发不同消息，实际浏览器 DOM 和屏幕阅读器表现仍需独立验收；不宣称已实现适合所有视觉能力学习者的手语教学。


### 2026-12-30：区分语义线索辅助、自评和独立交流

- [Cárdenas 等，Technology and Disability，2026-12-15 OnlineFirst，DOI 10.1177/10554181261512279](https://journals.sagepub.com/doi/abs/10.1177/10554181261512279)：出版机构摘要纳入 62 项正式教育技术研究，多数缺少学习结果证据；其中只报告 5 项统计显著改善，纳入试验没有随机分配，仅 2 项报告效应量。全文受限，这些数字仅描述该综述的纳入范围，不是对所有手语研究的评价或本项目效应估计。
- [Can gesture help? 德国手语 DGS，Open Linguistics 2026，DOI 10.1515/opli-2025-0082](https://www.degruyterbrill.com/document/doi/10.1515/opli-2025-0082/html)：全文的早期学习者复现任务比较词与手势的形态相似性。参数相似度较高时，动作表现优于低相似度条件，但位置维度方向相反；总体指标可能掩盖不同维度的表现。并非中国手语研究，不据此改动基础手形的 AI 权重或阈值。
- [Morett 等，Studies in Second Language Acquisition 2024，DOI 10.1017/S0272263124000196](https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/feeling-signs-motor-encoding-enhances-sign-language-learning-in-hearing-adults/007AF08B353F15DD7E8298B92001D05D)：41 名成人参与 ASL 产出/额外观察实验，5 分钟和一周后评估复现；动作产出相较观察有记忆优势。这支持将自愿、无需摄像头的试做作为设计假设，不要求闭眼，不代表本项目或 CSL 长期效果。

落实于既有回忆流程：有情境线索时明确为辅助回忆；“不加情境提示”仅去掉该情境，课程名称和动作维度问题仍是线索，不能称为无提示独立测验。学习者可心里回忆、轻松试做或直接揭示，无需相机。自评与原有间隔、分数和记录结构不变。

未来在至少一课经聋人母语手语者同意与审核的材料上，分别记录（1）评阅者在未见机器输出前实际理解的表达，（2）仅给出意义后的动作产出，（3）对照动作提示后的再试做；三项不合并成 AI 分数。以人的语言理解和分维度观察为验收，不以代码测试、浏览器样例匹配或学习者信心代替。尚未开展该人工实验。


## 2027-01 新一轮：自主学习、通信修复和可核验升级

- [CAST UDL Guidelines：选择和自主性](https://udlguidelines.cast.org/engagement/interests-identities/choice-autonomy/)及[多种互动与表达途径](https://udlguidelines.cast.org/action-expression/interaction/response-navigation-movement/)支持不必使用摄像头即可达到学习目标的设计。本轮将“今日小目标”设为完成课程或记录复习自评，满足任一即达成；AI 仍可选，未另加成绩或改变周活动和复习语义。合成事件测试通过，下一轮真实浏览器测试使用独立 context 和模拟日期，验证仅 shell 离线课与次日复习均可达成；尚未执行，不能宣称学习效果。
- [Zhou Lilan & Hasnah Binti Toran，International Journal of Special Education，2026-09-09](https://internationalsped.com/index.php/ijse/article/view/6007) 的[全文](https://internationalsped.com/index.php/ijse/article/download/6007/2203/15969)描述 10 名职前特殊教育教师及 5 名聋人大学生的两轮行动研究，指出交流中的澄清/修复与从模仿到真实互动的困难。单一场域、质性研究，不证明课程或 AI 有效，也不提供本项目手势认证。
- **可选聋人主导的交流修复试测（尚未开展）：** 仅在参与者明确同意且一个课程演示与其语言/地区/语域由母语手语者审核后实施；不录影、不上传、不招募，先由审核者确定任务及适合的含义线索。学习者得到一个私有含义，交流伙伴在看到答案、课程名或机器输出前独立记录理解。若出现真实误解，由伙伴自然邀请澄清、学习者自愿再试一次；不刻意制造错误，也不提供所谓通用修复手势。经同意仅记录“首次理解 / 澄清后理解 / 未解决 / 未尝试”，可另记匿名任务歧义或合理变体；没有误解时修复为未观察，不是失败。保留本项目三项其他人本观察、AI 匹配及自评各自的证据边界，不合并计分。
- [MediaPipe Hand Landmarker 图像坐标输出](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker#task-output)的 x/y 分别归一化到宽/高，z 是近似深度。合成同像素姿态在 1280×720 和 720×1280 下跨过现有 raw 食指阈值；试验将 y 转到宽轴单位，合成弯曲、拇指与非零 z 测试的指形一致。它仅是候选几何处理，不是模型精度或语言判断。当前生产评分、framing、overlay、历史记录和动作阈值不变；未来浏览器用同一仓库 420×420 示例无缩放加边到两个比例，分别记录有无可观察手部、指形，不把照片内容分数视为准确率。不具备观测即无结论；还需真实设备和代表性姿态验证。
- **课件可达性：** [WCAG 2.2 暂停、停止、隐藏](https://www.w3.org/TR/WCAG22/#pause-stop-hide)与[页面标题](https://www.w3.org/TR/WCAG22/#page-titled)指导在课堂与复习揭示后保留示范动画的暂停时间轴、保持减少动效偏好、设置每个课程/练习目标的页面标题、可聚焦跳过导航目标与复习保存回执。代码及行为断言编译通过，真实浏览器与实际辅助技术还需验证。
- **本地记录限制：** 仍至多保留100条练习记录（各来源合计）及500次活动，用户界面应解释保留范围与导出边界；最新事件与重载归一化一致。没有改写旧分数或增加云端数据收集。

### 两版本离线升级门槛（候选尚未运行）

`.github/workflows/browser-migration.yml` 为手动、独立、仅 contents:read 权限的验收：同一 Ubuntu Chrome runner checkout 固定旧 `349f9ca` 与候选的精确 SHA，各按 lockfile 重建生产产物（不是已存档的 Pages zip，不宣称其字节相同）；记录 Chrome 版本、源码 SHA 和实际构建 worker 哈希。亦可用已验证的两份归档在具有合法 Chrome 的 runner 运行 `node scripts/browserMigration.mjs OLD_DIST NEW_DIST`，明确归档来源及 SHA。

脚本以单一 loopback server、一个 browser context 和固定项目 scope 验证旧 v4 缓存以及非个人合成课程记录、旧离线示例；原子切换同源服务器目录指向新版，再通过网络独立获取 worker 哈希、控制中的 worker 读取完整 shell 的握手、实际 cache identity 与当前入口 chunk 核对更新。随后再次断网验证完整 AI 就绪、真实示例和合成记录不变、没有观测到 AI 网络重新下载。不清空 storage 或注销 worker；失败就是失败，不能等同于两次分别冷安装。

受限配额的单独模拟：只读取当前 AI manifest 对应的、实际字节长度和 SHA-256 均匹配的旧资源。复制失败时保留旧缓存、就绪状态计入已验证可用的历史字节、主动下载仅补缺项；如果旧资源被修改/丢失则重新验证、拒绝未经核验字节。VM 合成测试覆盖正常迁移及写入故障/内容变化，不估计真实浏览器配额或磁盘占用。完整真实 warm migration、跨版本并发页和实体设备未验证。


### AI 下载的字节准入与恢复（新增负向候选）

发布版的旧 AI CacheStorage 命名空间在普通下载与按需读取使用 HTTP 成功状态和 URL 存在性，依 [Service Worker Cache API addAll 算法](https://w3c.github.io/ServiceWorker/#cache-addAll) 并不会验证应用期望的 body。合成 handler 复现了 HTTP 200 维护页被错误缓存、后续尝试仍报告完整的缺陷；不是已观察到的生产事故或对 Chrome #5 正常路径的否定。

本地候选统一普通 AI 资源的显式准备及按需获取：HTTP 200、当前构建 manifest 的实际字节长度及 SHA-256 均通过才允许向推理或新 verified-v1 缓存提供资源。每项独立提交，失败保留已验证条目，重试绕过陈旧 HTTP 缓存且仅下载缺项；同一资产并发请求合并。新缓存命名空间不信任过去同 AI 内容标识的未验证缓存，激活仅迁入精确匹配的历史字节，配额不足保留唯一旧副本，按旧资源逐项再验证读取。正常已验证命名空间的状态轮询不重新哈希全包；受限配额仍依赖旧缓存时，只复核当前缺项的历史响应以防内容发生变化。不是针对拥有同源脚本执行权限的攻击防护，也不证明模型适配所有设备。

合成 VM 测试覆盖错误长度的 HTML、同长度错误字节、旧未验证缓存、配额失败和不同项目 scope、可恢复的单项重试及普通 shell 继续可用。独立手动托管 Chrome 验收的 integrity 矩阵项将使用另一个 loopback server/浏览器 context，先向按需 fetch 返回 HTTP 200 HTML 再向完整包最后一项提供同长度错误体，观察未就绪、已有合成学习记录和离线课件不受影响、恢复正确服务器后只下载缺项及实际断网示例推理。此用例与普通冷安装 smoke 和跨版本 warm migration 独立；本地尚无 Chrome 执行证据。

### 关键课程正文的默认对比度（窄范围候选）

按 [WCAG 2.2 1.4.3 的普通文本 4.5:1 指标](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)，在候选 4c0efce 的实际 CSS 中计算，动作步骤正文原色 #8c9981 在 mint / peach / lavender / sunny 不透明背景上分别为 2.53 / 2.51 / 2.52 / 2.58:1，课程说明 #8c9885 对白背景为 3.02:1。仅将两段直接用于学习的正文改为项目已有的 #52665a，计算分别为 5.20 / 5.14 / 5.17 / 5.30:1，说明为 6.16:1；插图、浅色主题背景、装饰文字、高对比模式 #36533d 均未修改。

本地源规则计算已通过。普通手动 Chrome smoke 新增独立上下文，在 320 和 1280 CSS px 逐一读取四主题的实际 computed foreground、最近不透明平坦背景及比值，并从真实设置切换高对比模式校验原规则；托管运行可生成一张 320px 合成课程截图供人工评阅。Chrome 检查和截图尚未实际运行；仅衡量这两段正文，不能据此宣称整个应用符合 WCAG 或已完成屏幕阅读器验收。
