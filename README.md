# CodeShift

交课程报告、论文或代码作业前，用 CodeShift 逐段核对结论和原始记录，或逐行查看源码改动。**四个工作区都能直接用规则处理，无需模型密钥。**

[文科报告](https://submitready.onrender.com/humanities) · [工科报告](https://submitready.onrender.com/lab) · [论文润色](https://submitready.onrender.com/paper) · [代码改写](https://submitready.onrender.com/) · [本地启动](#docker-compose-启动)

## 试一次访谈校对

打开[文科报告](https://submitready.onrender.com/humanities)，选「社会实践」→「粘贴正文」，复制下面两行模拟记录，点「开始改写」。

```text
我们访谈了 16 位同学，其中 11 人支持增设雨棚，5 人反对。
大家一致认为应该增设雨棚。
```

<picture>
  <source media="(max-width: 650px)" srcset="docs/images/codeshift-survey-check-mobile.png">
  <img src="docs/images/codeshift-survey-check.png" alt="第 1 行有 11 人支持、5 人反对。CodeShift 指出第 2 行的「大家一致」与记录不符，提供「概括观点」和「列出人数」两种写法">
</picture>

确认两行说的是同一批受访者、同一个问题后，保留「概括观点」，点「采用这条建议」→「应用选择」→「下载报告」。

导出的 TXT 保留了第 1 行的人数，第 2 行改为 **“多数受访者支持增设雨棚，也有人反对。”** 想在结论中再写一次数字，可在采纳前切换到「列出人数」。

## 文件在哪里处理

- **报告和论文**的规则在浏览器内运行。可粘贴正文或选择 DOCX、UTF-8 TXT、TeX、文字版 PDF。比对范围是当前正文和你添加的对照稿，不联网查询论文库。
- 在**代码改写**里点「开始处理」后，浏览器会把整个源文件或 ZIP 上传到当前站点的后端。规则只整理代码，不执行源码。需要让源码留在自己的电脑上时，请[在本机启动](#docker-compose-启动)。
- **AI 校对可选**。先[预览发送内容](docs/images/codeshift-ai-preview.png)，每次点「确认发送」才调用模型。预设云服务由本站中转文字和密钥，Ollama 和自定义接口由浏览器直连。模型调用可能收费。AI 校对代码仅支持单个 UTF-8 源文件，ZIP 不会发给模型。

切换工作区或刷新前，请下载或复制要保留的内容。

| 在线试用 | 适合核对什么 | 查看结果 |
| :--- | :--- | :--- |
| [文科报告](https://submitready.onrender.com/humanities) | 人数、比例和结论能否对应 | [访谈对照](docs/images/codeshift-context.png) |
| [工科报告](https://submitready.onrender.com/lab) | 单位换算后读数是升是降，仿真与实测是否混淆 | [读数对照](docs/images/codeshift-lab-review.png) |
| [论文润色](https://submitready.onrender.com/paper) | 方法和限定语是否保留，哪些片段与前文或对照稿重合 | [本机比对](docs/images/codeshift-local-review.png) |
| [代码改写](https://submitready.onrender.com/) | 命名、注释、重复分支和模块间距有哪些改动 | [代码差异](docs/images/codeshift-diff.png) · [分块留白](docs/images/codeshift-block-spacing.png) |

[免 API 改写指南](docs/LOCAL.md) · [17 项技能分工与来源](docs/AI.md#技能分工) · [模型设置](docs/AI.md#服务与数据去向) · [本地启动](#docker-compose-启动) · [开发环境](#本地开发) · [API 文档](docs/API.md) · [原版 SubmitReady 后端](#保留的-submitready-后端)

## 不接 API 怎么改写

报告和论文都有「轻度精简」「标准改写」「深度重组」三档。内置论文示例用问卷和访谈研究同一问题。调整重复的句式时，记得保留这两种方法。

1. 打开[论文润色](https://submitready.onrender.com/paper)，点「试用示例」和「开始校对」。在「有重合」里查看第 7 行与第 6 行相同的片段。
2. 切换「原句」「标准改写」「深度重组」，核对方法、对象、数据和引用。启用「自动择句」会优先选与前文或对照稿重合更少的写法，可手动换回。
3. 改过选择后，点「应用选择」重新比对。沿用默认结果可直接下载修改稿，点「导出比对记录」另存 TXT。工科报告在「查看改动」或「查看提示」里逐项核对。
4. 论文可展开「高频句式」，核对常见句首词和并列句式的出现次数及位置。文科社会实践可核对人数、比例和一致性结论，工科报告会提醒区分仿真与实测。

![示例里的两种研究方法均被保留，文内重合由 17 字降到 0 字](docs/images/codeshift-local-review.png)

示例数字仅指这份样稿中连续相同的字数。比对范围限于可读取的正文和你添加的对照稿，不查询第三方数据库。引用他人的内容仍需标明来源。详见[计算范围与文件限制](docs/LOCAL.md#怎样计算重合)。

## 体验论文校对

在[论文润色](https://submitready.onrender.com/paper)中，逐段检查哪些句子可以精简，哪些结论仍需补充依据。

| 示例原句 | 如何处理 |
|---|---|
| 需要特别说明的是，本文主要关注的是 2021—2023 年间 12 个街区的通行时间[1]。 | 建议改成“本文主要关注 2021—2023 年间 12 个街区的通行时间[1]。” |
| 样本仅覆盖工作日，不能据此推断周末的通行情况。 | 保留研究范围和限制。 |
| 两项指标的相关性充分证明了改造是通行时间缩短的唯一原因。 | 提醒核对混杂因素与替代解释，交由作者判断。 |

可单独开关减少防御性写作、精简模板表达、理顺学术句式和核对论证边界。网站不估算 AI 率，也不承诺任何检测结果。

## 选用自己的模型

点「AI 校对」可以先在浏览器里查看选段提示，点「选此句」缩小范围。点「AI 设置」→「查看 17 项内置技能」→「分工总览」，能直接查看[每项技能用在哪个模块](docs/AI.md#技能分工)。共用技能会出现在多个工作区。

| 工作区 | 默认技能 | 按需使用 |
|---|---|---|
| 代码改写 · 2 项 | 小步重构 | 注释减噪 |
| 工科报告 · 10 项 | 实验与证据核对 | 方法与复现条件、图表与结果解读、对比实验与消融等 |
| 文科报告 · 8 项 | 中文表达与作者语气 | 访谈原声、引文与归因、去掉模板收尾等 |
| 论文润色 · 13 项 | 学术表达润色、减少防御性写作 | 摘要与引言、综述与贡献、理顺翻译腔、句式与节奏等 |

1. 选择 DeepSeek、OpenAI、通义千问、本机 Ollama 或自定义 Chat Completions 兼容地址。云服务填写自己的 API Key，密钥仅在当前页面内存使用。
2. 选择「单版精修」或「只诊断」。报告和论文还支持「双版对照」，一次请求尝试给出轻改与重写。启用「我的文风」后，样文留在本机，只把句长、停顿和人称习惯加入指令。
3. 选择片段、附带只读上下文或当前文件全文。预览地址、指令和正文，每次点「确认发送」才调用模型。进度条显示处理阶段、用时与收到的字符数，可以中途取消。
4. 对照原文逐条选择，可导出带有技能和核对依据的 TXT 清单、下载修改稿或再校对一轮。数字、单位和引文等检查逐版进行，触发保护的版本只能查看。AI 校对 PDF 导出 TXT，ZIP 仅支持代码规则。

| [技能分工](docs/images/codeshift-skills.png) | [实时进度](docs/images/codeshift-progress.png) | [双版对照](docs/images/codeshift-compare.png) |
|:---:|:---:|:---:|
| [![各模块的技能分工](docs/images/codeshift-skills.png)](docs/images/codeshift-skills.png) | [![接收模拟模型的流式建议](docs/images/codeshift-progress.png)](docs/images/codeshift-progress.png) | [![选择版本和核对数字](docs/images/codeshift-compare.png)](docs/images/codeshift-compare.png) |

截图使用演示文本和模拟回复。预设云服务通过本站中转正文和密钥，本机和自定义接口由浏览器直连。请检查地址、内容授权与计费规则。取消请求后服务商仍可能计费。详细步骤见[模型与技能指南](docs/AI.md)。

## 体验上下文校对

也可用[内置访谈示例](.github/overview.svg)练习。选择「文科报告」→「社会实践」→「试用示例」→「开始改写」。这次有 9 人支持延长开放时间、3 人反对，结尾却说大家意见一致。校对页会显示对应的原始记录。除了采纳建议，你也可以保留原句或自己修改。

改变前文证据后，点击「应用选择」会再次校验原先采用的结论。依据不再支持的自动建议会撤回，手写内容仍保留。请查看[桌面版对照](docs/images/codeshift-context.png)。

| 原文线索 | 校对方式 |
|---|---|
| 受访人数、态度与比例 | 针对相同议题核对人数合计、明确支持率与一致性。证据不足时保留原结论，提醒核实。 |
| 两段写法相近或心得过于笼统 | 指出可以对照的前文，检查下一段是否已有时间和行动。 |
| 实验读数从 900 mV 下降到 1.1 V | 换算单位后提示方向冲突，由作者核实原始记录。 |
| 对照组与本组分别读数 | 尽量保留主体与归属，区分「完全一致」和「并不完全一致」。 |

这些判断在浏览器中完成，无需模型下载或推理服务。文科报告查找调查证据最多回看三个相邻正文片段，近似表述提示最多比较十二个片段。独立的文内连续字串比对可跨越更远的段落，统计上限为 18 万个可比对字符。只识别部分明确的中文表述和常见单位。切换调查对象、近义改写、PDF 分栏或 TeX 命令拆分都可能影响判断，请对照原始材料确认。Word 和 TXT 使用手改后的选中文本重新核对，TeX 和 PDF 保留逐项取舍方式。

## 文科报告工作区

进入 [文科报告](https://submitready.onrender.com/humanities)，选择一种课程，点击「试用示例」即可体验。也可直接粘贴正文，或选择 Word、TXT、TeX、文字版 PDF。使用规则时，文稿只在当前浏览器处理。退出或刷新前请下载副本。

![文科报告工作区](docs/images/codeshift-humanities.png)

| 类型 | 校对重点 | 示例 |
|---|---|---|
| 悦读课 | 作品中的细节、原话与个人解读 | “在阅读《背影》的过程中” → “读《背影》时” |
| 党课心得 | 课堂讨论、个人体会、将来行动 | “通过本次党课的学习，我深刻认识到” → “这次党课让我认识到” |
| 社会实践 | 访谈、分工、样本范围与结论 | “我们对 12 位同学进行了访谈” → “我们访谈了 12 位同学” |
| 通用心得 | 反复出现的段首和缺少实例的感想 | “在与同学们进行讨论的过程中” → “和同学们讨论时” |

1. 可单独选择精简套话、调整句式、检查人称、写作建议。自动改写保留第一人称，标记同段“我”和“我们”的切换。引号、书名号、用户填写的保护词会尽量跳过。跨行、跨样式或排版复杂的引文请再次核对。
2. 开始改写后[逐段对照](docs/images/codeshift-humanities-review.png)。黄色标出原句中的改动范围，绿色标出改写部分。建议只用于核对，导出的正文不会包含批注、追问或自动补写的经历。
3. 可取消单项，或在 DOCX 与 TXT 中直接编辑建议段落、补入自己的细节。点击「应用选择」，按原文件重新生成后再下载。粘贴正文支持复制全文或导出 TXT。原文件名带有后缀 `-改写` 时表示实际发生了修改。

常规 DOCX 最大 20 MB，解压后最多 64 MB，单个 XML 最多 4 MB。只改正文，跳过标题样式、表格、脚注、链接和修订等。拒绝含宏、签名、加密或强制限制编辑的文档。新增文字会沿用相邻样式，长度变化可能影响换行与分页。TXT 使用 UTF-8，最大 2 MB。TeX 与 PDF 的限制见下表，支持逐项取舍。

设计参考了 [Humanizer-zh](https://github.com/syw2039/humanizer-zh/blob/main/SKILL.md) 对作者声音和引用的处理，以及 [zh-humanizer](https://github.com/yzongy/zh-humanizer/blob/main/README.md) 的规则检查思路。课程规则、跨段引文保护、文件回写和交互由本项目实现。参见 [文科规则](frontend/src/humanities/prose.ts)、[Word 处理](frontend/src/humanities/docx.ts) 和 [测试用例](frontend/src/humanities/prose.test.ts)。

## 工科实验报告工作区

启动 CodeShift 后，点击「工科报告」或访问站内 `/lab`。可粘贴记录或试用 RC 电路示例。规则处理在浏览器内完成，TeX 与 PDF 由工作线程解析，不上传报告，不执行 TeX 命令。选择模型时另行预览和确认。

![实验报告工作区](docs/images/codeshift-lab.png)

1. 选择一份报告。第一人称可选自动改写、仅标记或保留。精简套话、简化实验措辞、标记待核实的结论可分别开关。
2. 点击「开始处理」，用「查看改动」按行号或页码核对。取消勾选可保留某一处原文，点「应用选择」将从原文件重新生成。对个人感想、结论依据不足等情况给出复核提示，不补写实验现象。
3. 下载与原文件扩展名相同的副本。改动过的文件名附加 `-改写`，未改动时提供原件。例句“综上所述，我们对输出电压进行了测量，读数为 4.98 V。”可改成“测量了输出电压，读数为 4.98 V。”

| 文件 | 支持范围 | 复核重点 |
|---|---|---|
| Word / TXT | 标准 DOCX 最多 20 MB，UTF-8 TXT 最多 2 MB | 核对正文中的实验记录、微安与毫安、微秒与毫秒等。仿真结果直接推出上板测试通过时提示复核。图表、页眉页脚和特殊段落按原样保留。 |
| TeX | UTF-8 的 `.tex`、`.latex`、`.xelatex`，最多 2 MB | 处理正文，跳过常见数学环境、命令参数、注释、代码、图表和未知环境。保留换行与 BOM。自定义宏或跨行语句可能漏检，请在原工程中重新编译。 |
| PDF | 文字版，最多 20 MB、150 页 | 在原页面修改可识别的水平文字，保存后重新校验页数、修改页的文字及非文字对象类型。字体缺字或复杂排版可能跳过，无法安全回写时会报错。请检查间距、断行、公式、表格及图注。 |

扫描件需先做 OCR。加密或带数字签名的 PDF 请改用未加密、未签名的原稿。报告模式不处理 ZIP，代码工作区的 LaTeX 规则只处理源码注释。

[查看逐项改写对照截图](docs/images/codeshift-lab-review.png)

规则设计参考 [Humanizer](https://github.com/blader/humanizer/blob/main/SKILL.md) 的技术语体、[中文学术润色](https://github.com/Weijinchen/humanizer-zh/blob/main/SKILL.md) 的事实与限定语保护，以及 [de-AIGC-skill](https://github.com/zczjyq/de-AIGC-skill) 的 LaTeX 结构保护思路。实现见 [报告规则](frontend/src/lab/style.ts)、[TeX 扫描](frontend/src/lab/tex.ts) 和 [PDF 读写](frontend/src/lab/pdf.ts)。

## 代码改写工作区

上传单个文件或项目 ZIP，按语言选择结构改写、注释处理、排版整理、分块留白和局部变量简写，保留原始文件名与目录。下载后请运行自己的编译、测试或仿真流程。

![CodeShift 工作台](docs/images/codeshift-preview.png)

### 试用流程

1. 点击「更多格式」，搜索语言、文件名或扩展名，选择「试用」。也可以拖入自己的源文件或 ZIP。
2. 选择强度，点击「优化代码结构」旁的规则数量，逐项选择。命名和排版可以独立开关。注释可以保留原文、精简或删除普通注释。程序会尝试保护许可证、编码声明及工具指令。
3. 点击「开始处理」。单文件按原始行号标注改动和命中的规则。ZIP 可点「查看明细」，按相对路径和状态筛选源码，核对命中次数与跳过原因。点击「下载文件」保存，更换文件或修改选项会清除上一次的下载链接。

![单文件改动对比](docs/images/codeshift-diff.png)

### 支持的格式

「更多格式」列出 105 组语言与文件格式，每组有一份可直接试用的示例。单文件上传后，不适用的选项自动禁用。ZIP 中的源码按各自语言处理。

| 可用操作 | 组数 | 代表格式 |
|---|---:|---|
| 结构改写、注释、排版、局部变量简写 | 13 | C、C++、Python、Verilog / SystemVerilog、Java、JavaScript / JSX、TypeScript、TSX、Go、Rust、C#、Kotlin、Swift |
| 注释、排版 | 44 | VHDL、MATLAB、R、Julia、CUDA、Arduino、Dart、PHP、Ruby、Lua、Scala、SQL、CSS、SCSS 等 |
| 注释 | 48 | Bash、PowerShell、HTML、Vue、Svelte、XML、GraphQL、CMake、Make、Dockerfile 等 |

- 所有支持的后缀、示例及能力由[语言目录](backend/app/services/source_languages.py)提供，可通过 [API](docs/API.md) 查询。`.m` 按 MATLAB 解析，`.h` 按 C++ 解析，`.v` 按 Verilog 解析。汇编文件 `.asm` 和 `.s` 仅保留原件。
- 支持直接拖入 Makefile、GNUmakefile、Dockerfile、Containerfile、CMakeLists.txt、meson.build、Rakefile、Gemfile。这些文件放在 ZIP 的子目录中也能识别。
- 标记文件只处理可识别的注释。内嵌脚本和样式、JSX 标签及模板字符串按原样保留。排版只调整各语言可识别的间距。不同语言的解析器对方言和新语法支持程度不同。

### 改写规则

#### 分块留白

网页默认开启，上传代码后直接点「开始处理」。每份源码按模块选 **最多 5 处**，每处留 **4–5 个空行**。小文件有几处合适就分几处。ZIP 中的文件各自计算。

- 普通函数组之间留 4 行，类、模块和主程序入口等重要位置留 5 行。函数多时优先分开不同功能组，尽量保留同一组辅助函数的连续性。普通循环、判断和返回语句不会单独拉开。
- 有明确分节标题的单段脚本也可以按标题留白。紧贴声明的说明注释、装饰器和注解会跟随声明。
- 只补缺少的空行。目标 4 行、已有 1 行就补 3 行。模块之间已有 4 行及以上的间隔会保留并计入上限，重复处理不会继续增加间隔。
- 支持 49 组语言和格式，无需模型密钥，可在「更多格式」查看「留白」标记。关闭「分块留白」可停用这一步。
- 识别到 `__LINE__` 等行号依赖会跳过留白。插入后重新解析并核对语法结构和词元，校验不通过就撤回这一步，保留已通过检查的其他改动。
- 单文件在「查看改动」里点「展开间距」，可对照原行号、已有空行和新增空行。ZIP 在「查看明细」中显示每份文件新增的行数和跳过留白的原因。

[查看展开间距后的示例](docs/images/codeshift-block-spacing.png)

#### 代码结构

网页默认使用标准强度并开启适用的结构规则。可在「优化代码结构」旁预览规则、单独勾选，也可以关闭整个开关。轻度保留代码结构和变量名，仍可调整排版、留白和注释。直接调用 API 时需显式传入 `refactors`，旧请求保持原有行为。

| 规则 | 示例或条件 | 最低强度 |
|---|---|---|
| 直接返回表达式 | 去掉只用于返回的简单局部变量，如把 `t = a + b` 和 `return t` 合并成 `return a + b` | 标准 |
| 简化布尔返回 | 两个分支分别返回真、假时，直接返回布尔结果。Python 会在需要时显式转换 | 标准 |
| 精简 range 参数 | Python 循环中的 `range(0, n, 1)` 变成 `range(n)` | 标准 |
| 简化循环更新 | 在声明了计数器的 `for` 循环中将 `i = i + 2` 改为 `i += 2` | 标准 |
| 合并连续位段 | Verilog 的 `{a[7:4], a[3:0]}` 变为 `a[7:0]`，要求同一降序输入总线且位段相邻 | 标准 |
| 压缩重复拼接 | Verilog 的 `{s, s, s, s}` 变为 `{4{s}}` | 标准 |
| 合并条件返回 | 把两条简单返回分支合成一条条件表达式，保留分支选择顺序 | 深度 |
| 合并嵌套判断 | 将只含直接返回的两层判断改为短路判断 | 深度 |
| 合并同结果分支 | 相邻两个简单判断返回相同值时合并为短路或判断，保留条件顺序 | 深度 |
| 生成列表推导式 | 仅对创建空列表、遍历整数区间或普通函数形参、逐项追加并立即返回该列表的 Python 函数生效 | 深度 |

各语言适用的规则不同。可用「使用示例」切换到 Python，选深度后查看列表推导式等改动。每份源码最多执行 96 处结构改写，跳过依赖行号的文件和含注释的候选片段。结构改写会检查候选语法节点和改动范围以外的词法单元，然后再处理命名、排版和注释。服务不执行上传的代码，无法推断所有外部宏、运行时绑定和类型。使用前请复核差异并测试。

#### 命名与排版

深度模式保留 `elapsed_time_ms` 等带单位或业务含义的长名称。对于 `custom_score_value` 等明确表示数值的局部变量，只在作用域和命名冲突检查通过时去掉冗余后缀。

| 强度 | 排版 | 命名 |
|---|---|---|
| 轻度 | 整理赋值和分隔符间距 | 保留原名 |
| 标准 | 额外整理运算符和代码块周围的空格 | 将常见的多词局部名简写，如 `final_result` 改为 `ans` |
| 深度 | 额外对齐可识别的 C、C++ 和 Verilog 代码块 | 仅对部分数值类局部名额外精简冗余后缀 |

- C 和 C++ 处理函数体内的简单声明与循环变量。宏、参数列表及可能涉及字符串化的调用参数会保守处理。
- Python 排版保留缩进层级，结构规则合并嵌套判断时会同步调整返回语句的缩进。保留文档字符串和函数接口。涉及反射、动态查找和闭包等高风险场景时会跳过改名。
- Verilog 和 SystemVerilog 只对可识别的过程块、函数或任务内部变量尝试改名，保留模块、端口及模块级信号。
- Java、JavaScript、TypeScript、TSX、Go、Rust、C#、Kotlin 和 Swift 只尝试简写声明后直接返回的简单局部变量。出现命名冲突、其他引用或复杂初始化时保留原名。
- 命名、注释和排版处理前后会检查语法树形状及非注释词法单元。Python 额外通过标准库 AST 校验。解析失败、编码不确定或验证未通过时返回原文。该检查无法证明行为等价。

#### 精简注释

默认模式先去掉「步骤 1」等前缀，再结合相邻语句判断是否还有额外信息。比如 `return a + b` 上方的「计算两数之和」会整行删除，「先扩展到 9 位，保留进位」会保留。规则也覆盖简单的返回、结果输出、计数器初始化与自增、按位异或。

匹配依据是有限的中英文表达和语法结构。没有明确匹配时保留内容。遇到 `__LINE__` 等依赖源文件行号的写法，删除注释时会留下换行。单文件对比会显示删除前后的实际行号。

### 文件与隐私

默认上传上限 20 MiB。批量上传请使用未加密的标准 ZIP（存储或 Deflate），最多 2,000 个条目，展开后最多 100 MiB。每份源码改写上限 512 KiB，每包最多尝试改写 200 份、累计 4 MiB。超过处理预算的文件、其他语言和附件保留原文，内嵌压缩包不递归展开。无改动时直接返回原包。

代码规则尽量保留 UTF-8、带 BOM 的 UTF-16 和常见中文编码，以及原始换行。规则接口不执行源码、不调用模型、不写入检查历史。临时上传数据随请求结束清理。超过 512 KiB 的单个源文件会在浏览器内提示拆分。AI 校对限单个 UTF-8 源文件，ZIP 不作为模型输入。格式查询与响应字段见 [API 文档](docs/API.md)。

## 保留的 SubmitReady 后端

检查台已从网站移除。原有检查、规则和历史报告页面的书签会返回代码改写首页。后端接口和已有记录保留，详见 [API 文档](docs/API.md)。

## 架构

```mermaid
flowchart LR
    U["浏览器"] --> F["React + Vite / nginx"]
    F --> A["FastAPI"]
    F --> L["浏览器内完成报告和论文规则校对"]
    F --> V["可选模型 · 逐次预览与确认"]
    V --> M["浏览器直连 Ollama 或自定义接口"]
    V --> Q["本站 /api/ai/review 中转到所选云服务"]
    A --> P["文件和改写参数校验"]
    P --> S["语法解析、风格改写和复核"]
    S --> B["原格式下载"]
    A --> R["规则服务"]
    A --> Z["安全解压"]
    Z --> C["确定性检查引擎"]
    C --> X["受控 Runner"]
    A --> D[("SQLite 报告历史")]
    A --> E["Template Explanation"]
```

改写工作台与提交检查共用 ZIP 路径和大小校验。提交检查台的模块说明见 [架构文档](docs/ARCHITECTURE.md)。

## 环境要求

- Python 3.11+（本机验证：3.12.10）
- Node.js 与 npm，推荐 Node.js 24（前端也提供 pnpm 锁文件）
- 可选：Docker Engine + Compose v2
- 本地运行使用 SQLite。规则处理无需外部数据库、账号或 API Key

## Docker Compose 启动

```bash
docker compose up --build
```

访问 [代码改写首页](http://localhost:8080)。

停止并清理容器：

```bash
docker compose down --remove-orphans
```

Compose 将后端设为非 root、只读根文件系统、禁用额外 capabilities，并限制 CPU、内存和进程数。

## 单镜像分发

直接从源码构建并运行：

```bash
docker build -t submitready:local .
docker run --rm --name submitready -p 8080:8080 \
  -e SUBMITREADY_ALLOW_UNTRUSTED_EXECUTION=false \
  -v submitready-data:/data \
  submitready:local
```

也可以获取 GitHub Container Registry 镜像：

```bash
docker pull ghcr.io/teng78/submitready:latest
docker run --rm --name submitready -p 8080:8080 \
  -e SUBMITREADY_ALLOW_UNTRUSTED_EXECUTION=false \
  -v submitready-data:/data \
  ghcr.io/teng78/submitready:latest
```

打开 <http://localhost:8080>。停止前台容器使用 `Ctrl+C`；若使用后台模式，则运行 `docker stop submitready`。镜像使用非 root 用户，但单镜像运行命令本身不等同于任务级无网络沙箱；不要在公网实例开启不可信代码执行。

## 本地开发

首次获取项目可运行 `git clone https://github.com/teng78/CodeShift.git`。旧版工作区可运行 `git remote set-url origin https://github.com/teng78/CodeShift.git` 更新远程地址。已有部署继续使用原来的站点域名、容器镜像名和环境变量。

在后端终端创建虚拟环境，再安装依赖。Linux 和 macOS 可运行

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Windows PowerShell 可直接使用虚拟环境中的 Python

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

另开一个终端，从仓库根目录进入前端目录

```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

打开 [本地工作台](http://127.0.0.1:5173)。后端接口文档见 [Swagger UI](http://127.0.0.1:8000/docs)。Vite 会把 `/api` 代理到 `127.0.0.1:8000`。必须从 `frontend/` 目录启动 Vite；从仓库根直接启动会找不到 `index.html`。

## 一键测试

先安装后端与前端依赖，然后任选一个入口：

```bash
python scripts/test_all.py
make test
```

Windows PowerShell：

```powershell
./scripts/test-all.ps1
```

如果已使用 pnpm 安装前端依赖，在后端虚拟环境中运行 `python scripts/test_all.py --skip-install`，可直接执行静态检查、测试、凭据扫描和生产构建。

## 原版检查 API 演示

应用已启动时可自动验证 API 路径：

```bash
python scripts/demo.py --base-url http://localhost:8080
```

仅生成/校验离线样例：

```bash
python scripts/demo.py
```

旧版界面演示归档在 [演示文档](docs/DEMO.md)。

## 规则配置

检查 API 使用 schema version 1 的 YAML 规则，内置示例位于 `examples/rules/`。模板下载和规则导入见 [API 文档](docs/API.md)，字段和命令限制见 [SPEC](docs/SPEC.md)。

## AI 功能与凭据

原检查台只启用 `TemplateExplanationProvider`，测试使用 `MockExplanationProvider`，不连接付费 LLM、不需要 API Key。核心检查全部是普通确定性代码。

CodeShift 的可选「AI 校对」独立于原检查台。用户在网页内自行选择模型和数据范围，云服务密钥仅在确认时随请求传递。本站不提供共享密钥。请勿将密钥写入源码、环境示例、构建变量或日志。详见[数据去向与风险](docs/AI.md#服务与数据去向)。

## 第三方依赖与许可证

项目自身采用 MIT License。主要直接依赖包括 FastAPI、Pydantic、SQLAlchemy、Uvicorn、PyYAML、Tree-sitter、React、React Router、Lucide、Vite、TypeScript、Vitest、pytest、Ruff 和 mypy；这些依赖分别采用 MIT、ISC、BSD 或 Apache-2.0 等开源许可证。完整的直接依赖、用途和许可证核对入口见 [第三方依赖说明](docs/DEPENDENCIES.md)。最终分发者仍应以锁文件和各依赖发布页中的许可证文件为准。

## 安全边界

- 上传、归档内容和规则一律视为不可信；验证失败默认拒绝。
- 默认配置为 `SUBMITREADY_ALLOW_UNTRUSTED_EXECUTION=false`，此时构建和测试显示“跳过”。
- 受控 subprocess 有参数、环境、输出和超时边界，但不是完整沙箱，也不能保证 Windows 上阻断网络或所有子进程。
- Compose 的容器限制降低风险，应用内按运行创建 Docker 沙箱的 `DockerRunner` 仍只是接口。
- 公网演示保持 `SUBMITREADY_ALLOW_UNTRUSTED_EXECUTION=false`；不要用它执行陌生来源代码。

详见 [安全文档](docs/SECURITY.md)。

## 项目目录

```text
backend/        FastAPI、规则、解压、检查、Runner、SQLite、pytest
frontend/       React/TypeScript 代码改写工作台、Vitest
examples/       三份规则、七类项目、八个 ZIP 夹具
scripts/        测试、样例、演示、凭据扫描脚本
docker/         后端/前端镜像与 nginx 配置
docs/           规格、计划、过程、安全、演示与验证证据
.github/        GitHub Actions 质量门禁
```

## 常见问题

**为什么通过样例的构建/测试是“跳过”？**  
默认关闭不可信执行。这表示静态检查通过，不表示代码已在沙箱中运行。只对自己信任的项目设置 `SUBMITREADY_ALLOW_UNTRUSTED_EXECUTION=true`。

**上传后规则列表为空？**  
确认从仓库根启动 Compose，或后端工作目录为 `backend/`；也可设置 `SUBMITREADY_BUILTIN_RULES_DIR` 为 `examples/rules` 的绝对路径。

**Docker 启动失败？**  
先运行 `docker compose config`，确认 Compose v2 可用，并查看 [故障排查](docs/TROUBLESHOOTING.md)。

**是否会把项目发给 AI？**  
使用规则不会调用模型。只有在「AI 校对」里确认发送，才会把预览中的文字和指令发给所选服务。压缩包和其他文件不会附加。正文内的身份信息、密钥和未公开材料需要自行移除。

## 提交检查台原版文档索引

原项目演示地址为 [Render 实例](https://submitready.onrender.com)，线上版本取决于部署状态。免费实例闲置后可能休眠，SQLite 历史数据可能在重启或重新部署后丢失。课程交付的开发环境与冷读限制见原始记录。原版学生反思文档包含课程身份信息。

- [产品与工程规格](docs/SPEC.md)
- [实现计划](docs/PLAN.md)
- [规约形成过程](docs/SPEC_PROCESS.md)
- [架构](docs/ARCHITECTURE.md)
- [安全](docs/SECURITY.md)
- [API](docs/API.md)
- [演示](docs/DEMO.md)
- [冷启动报告](docs/COLD_START_REPORT.md)
- [开发日志](docs/AGENT_LOG.md)
- [本地 PR 替代记录](docs/PR_HISTORY.md)
- [第三方依赖与许可证](docs/DEPENDENCIES.md)
- [学生最终反思报告](docs/REFLECTION.md)
- [贡献指南](CONTRIBUTING.md)

## 已知限制

- 暂不改写公共函数名、跨文件符号和算法结构。压缩格式仅支持标准 ZIP。
- 检查请求同步执行，未实现后台队列和真实逐阶段进度流。
- subprocess 不是完整沙箱；应用内 DockerRunner 未实现。
- SQLite 适合单实例，不支持多副本共享状态。

## 许可证

MIT，见 [LICENSE](LICENSE)。
