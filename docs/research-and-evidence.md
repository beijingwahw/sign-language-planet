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

| 门槛 | 操作及通过条件 | 本批次状态 |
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
