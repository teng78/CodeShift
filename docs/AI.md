# CodeShift 模型与技能使用指南

## 第一次使用

1. 在[论文润色](https://submitready.onrender.com/paper)点「试用示例」→「AI 校对」。不用密钥就能在本机查看文风提示、定位某句和选择技能。代码、工科与文科也有对应的入口。
2. 在只读原文框中划选片段。确认是否需要附带只读上下文，或改为当前文件全文。报告和论文可从对照页点「AI 校对本段」。已有规则改动时先点「应用选择」，再从当前修改稿继续。
3. 选择校对方式与技能，按需填写补充要求。尚未配置时点「选择模型并预览」，也可以先在右上角「AI 设置」里填写服务、模型 ID 和自己的密钥。密钥只在当前页面内存中使用，刷新或点「清除设置」后需重新填写。编辑地址或切换服务会清空输入框中的密钥。
4. 在[发送预览](images/codeshift-ai-preview.png)里核对目标地址、服务商、指令、原文、上下文、保护词与补充要求。只有点「确认发送」才会发出本次请求。
5. 一条条核对建议，按需勾选，点「生成修改稿」并下载副本。改动选择后需重新生成。也可点「继续校对修改稿」再检查一遍。新一轮自动回到片段范围，清空上轮补充要求，保留上轮下载入口，必须再次预览确认。

**试一段**　用示例第一段检查「需要特别说明的是」能否删掉，保留时间、街区数量和引文。再选最后一段，试用「只诊断」，核对相关性是否足以支持唯一因果解释。不要用未公开或未经授权的稿件试连服务。直接点「开始校对」仍可单独使用规则功能。

## 服务与数据去向

| 服务 | 预填模型 ID | 默认 API 基础地址 | 调用方式 |
|---|---|---|---|
| [DeepSeek](https://api-docs.deepseek.com/zh-cn/) | `deepseek-flash` | `https://api.deepseek.com` | 本站中转 |
| [OpenAI](https://developers.openai.com/api/docs/models/gpt-4.1-mini) | `gpt-4.1-mini` | `https://api.openai.com/v1` | 本站中转 |
| [通义千问](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope) | `qwen-plus` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | 本站中转 |
| [本机 Ollama](https://docs.ollama.com/api/openai-compatibility) | `qwen3:8b` | `http://127.0.0.1:11434/v1` | 浏览器直连 |
| 自定义兼容接口 | 填写服务商给出的 ID | 填写兼容地址 | 浏览器直连 |

- 预填值可修改，实际可用模型和计费取决于账号与服务商。通义千问支持保留北京兼容域名，或在地址栏粘贴百炼 `llm-…` 业务空间的官方兼容地址。专属地址支持北京、新加坡、弗吉尼亚和法兰克福，密钥地域需匹配。[百炼地域与域名说明](https://help.aliyun.com/zh/model-studio/regions)
- 三个云服务使用本站 `POST /api/ai/review`。浏览器把密钥放入认证头，本站后端在内存中将所选内容和认证头转给目标服务。接口不写入文稿历史，不记录密钥，不跟随重定向，不自动重试或切换服务。托管环境和模型服务有各自的日志与留存政策，只在信任的部署环境使用。建议使用独立、限额、可撤销的密钥。不要把密钥粘贴到文稿、附加要求、URL 或代码仓库。[密钥安全建议](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety)
- 本机和自定义接口按 [Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) 格式调用。Ollama 默认采用流式接收，自定义地址默认采用普通 JSON，可以在设置中切换。可粘贴 `https://example.com/v1` 或以 `/chat/completions` 结尾的完整地址。仅本机环回允许 HTTP。地址不得包含账号、密码、查询参数或片段。服务须允许当前网页来源、POST、JSON 和所需认证头。不要将不受信任的网页加入允许列表。
- 本机模式请启动 Ollama，填写本机已经安装的模型 ID。端点必须位于当前设备的环回地址。请自行核对实际推理位置，代理或本地服务仍可能转发请求。跨域设置见 [Ollama FAQ](https://docs.ollama.com/faq)。浏览器也可能要求允许访问本地网络。
- 保存设置和预览不触发模型调用。加载网页、格式目录、PDF 解析模块或打开外部来源链接会有相应的网络请求。报告与论文的规则校对在浏览器内完成，代码的「开始处理」会将文件发到本站的规则服务。

### 从网页连接本机 Ollama

1. 启动本机服务，用 `ollama list` 核对安装的模型 ID。默认兼容地址为 `http://127.0.0.1:11434/v1`。
2. 浏览器可能要求授权网页访问本地网络。先核对站点地址，只允许信任的来源。可查看 [Chrome 本地网络访问说明](https://developer.chrome.com/blog/local-network-access)。
3. 服务端也要允许该网页来源。展开「本机 Ollama 连接检查」，点「复制网页来源」。按 [Ollama 官方说明](https://docs.ollama.com/faq) 把实际来源加入 `OLLAMA_ORIGINS`，保留已有的可信条目并重启 Ollama。线上站点的来源为 `https://submitready.onrender.com`，在本机打开网页时以面板显示的来源为准。无需把 Ollama 暴露到公网或允许任意来源。
4. 用公开示例重新预览，确认目标地址后再发送。配置页不会自动探测本机服务，连接失败不会转到云端。

## 发送范围

| 选项 | 模型可以看到 | 允许提议修改 |
|---|---|---|
| 仅选中片段 | 当前选中的原文 | 选区内的文字 |
| 关联上下文 | 选区、本行余文及前后各至多两行，每侧至多 1,000 字符 | 仅选区 |
| 当前文件全文 | 当前单份文件提取出的全部可校对文本 | 预览中的全部目标段 |

原文按位置划分为编号片段，`T1` 等为校对目标，`C1` 等只读。网站另发送所选技能、统一规则、补充要求和出现在发送范围内的保护词。文科报告会附带当前课程的写作要求。主动启用「我的文风」才会加入下文列出的三种风格特征。预览可展开查看完整指令与正文数据。文件名、二进制附件、另一份文件和其他工作区内容不会自动附加。**正文中的姓名、路径、密钥、代码注释及其他敏感信息需要自行检查和移除。**

单个分块最多 1,200 个 UTF-16 代码单元。正文请求连同 JSON 标记、补充要求和保护词最多 80,000 个代码单元，实际可接受的长度还受模型上下文限制。超过限制须缩小选区，不会隐式截断或分批付费调用。取消会停止接收结果，已发送的内容无法撤回。

## 技能分工

在「AI 设置」内打开「查看 17 项内置技能」，默认列出当前工作区的技能。「分工总览」能查看下表，点击技能名可展开网站实际使用的指令和来源。四个工作区分别有 **2、10、8、13** 项适用技能，跨工作区共用的只计一次。

- **默认** 随工作区预选，可以取消。
- **按需** 依据目标选段和文科课程推荐，也能手动勾选。默认项和自动推荐合计至多 4 项，手动调整后会保留选择，点「恢复推荐」重新匹配。
- **手动** 只在你主动开启时参与。横线表示该工作区不能选，构造请求前也会检查。
- 下表链接固定到 GitHub 源版本。CodeShift 在本地改写规则，补充模块限制、只读上下文、逐条定位与回复格式。技能随前端发布，运行时不下载外部脚本。

| 技能与源版本 | 代码 | 工科 | 文科 | 论文 | 用途 |
|---|:---:|:---:|:---:|:---:|---|
| [小步重构](https://github.com/github/awesome-copilot/blob/72b50b3a8e3730d0d4f715cb8202740894414f74/skills/refactor/SKILL.md) | 默认 | — | — | — | 代码改写时消除重复，保持对外行为和接口。 |
| [注释减噪](https://github.com/github/awesome-copilot/blob/72b50b3a8e3730d0d4f715cb8202740894414f74/skills/lean-comments/SKILL.md) | 按需 | — | — | — | 只整理注释，留下约束、例外和实现原因。 |
| [实验与证据核对](https://github.com/K-Dense-AI/scientific-agent-skills/blob/e4e38c16181e688f379e7fbe287a9fae882b447d/skills/scientific-critical-thinking/SKILL.md) | — | 默认 | — | 按需 | 工科报告和论文中核对单位、实验条件与证据强度。 |
| [中文表达与作者语气](https://github.com/syw2039/humanizer-zh/blob/72d73f9c8132817e21f66369de6925a659f9a6a6/SKILL.md) | — | — | 默认 | — | 文科报告中保留引文和叙述者，精简空泛评价。 |
| [访谈原声](https://github.com/MrGeDiao/shuorenhua/blob/74358ec363d0b7272aa3372a42d6ef4a0fe6ebb0/skills/shuorenhua/SKILL.md) | — | — | 按需 | — | 分清受访者、记录者和作者的判断，保留不同意见。 |
| [学术表达润色](https://github.com/junbolian/Academic-Humanizer/blob/62b0a02627e063015466c70f0a4dd4929a9f7f5b/academic-humanizer/SKILL.md) | — | 按需 | — | 默认 | 论文中减少模板化句式，校对贡献、方法与论证的衔接。 |
| [减少防御性写作](https://github.com/Kiterlin/anti-defensive-writing/blob/f516147d017a3fe43ae99192cb89d8261b0c8679/SKILL.md) | — | 按需 | 按需 | 默认 | 去除不必要的辩解，准确保留研究限制和必要的不确定性。 |
| [摘要与引言](https://github.com/zh4men9/academic-deai-zh/blob/3229a029293839ac5d693a303e813bed6fc9d89a/SKILL.md) | — | — | — | 按需 | 用研究问题、方法和发现替代泛泛的背景介绍。 |
| [综述与贡献](https://github.com/yllscar728/academic-humanizer-zh/blob/c23a933564f89c2d4d19dd67f0d0bfb088efbabd/SKILL.md) | — | — | — | 按需 | 按观点和分歧串联已有研究，收窄空泛的创新宣称。 |
| [引文与归因](https://github.com/sokolmarek/researcher/blob/e4ddbf4eb8a93565a222c48797ed3e0dc6cf0945/skills/citation-audit/SKILL.md) | — | — | 按需 | 按需 | 区分原话、转述和推断，标出没有材料支持的归因。 |
| [对比实验与消融](https://github.com/Fwibo/ml-paper-humanizer/blob/a102a08724da5b3bf430706b4e00afd6a3a430ed/SKILL.md) | — | 按需 | — | 按需 | 写清基线、指标、比较条件和例外。 |
| [图表与结果解读](https://github.com/K-Dense-AI/scientific-agent-skills/blob/e4e38c16181e688f379e7fbe287a9fae882b447d/skills/scientific-visualization/SKILL.md) | — | 按需 | — | 按需 | 对照图号、轴、单位和误差范围，分开观察与解释。 |
| [方法与复现条件](https://github.com/K-Dense-AI/scientific-agent-skills/blob/e4e38c16181e688f379e7fbe287a9fae882b447d/skills/scientific-writing/SKILL.md) | — | 按需 | — | 按需 | 检查步骤、仪器、参数和对照条件是否齐全。 |
| [去掉模板收尾](https://github.com/ninehills/public-skills/blob/410a77cfe05797f6c22ea140b46c07a63941ed8e/deslop-zh/SKILL.md) | — | 按需 | 按需 | 按需 | 识别重复总结、空泛升华和机械过渡。 |
| [理顺翻译腔](https://github.com/Hyacehila/humanizer-zh-next/blob/0c3ee9cbba7a54b8ae180554c95a0ff906a7b8fd/SKILL.md) | — | 按需 | 按需 | 按需 | 找回中文句子的主语和动作，拆解抽象名词堆叠。 |
| [我的文风](https://github.com/sokolmarek/researcher/blob/e4ddbf4eb8a93565a222c48797ed3e0dc6cf0945/skills/writing-style-analysis/SKILL.md) | — | 手动 | 手动 | 手动 | 参考你的句长、分句和人称习惯，样文只在本机分析。 |
| [句式与节奏](https://github.com/blader/humanizer/blob/772ddef05eaca885ea74a24eb3ff56c96a200a3b/SKILL.md) | — | 按需 | 按需 | 按需 | 处理重复开头、机械排比和刻意分段。 |

### 为什么选了这项技能

- 代码遇到可识别的单行注释会推荐「注释减噪」。单独使用时，不能明确定位在注释内的修改只能查看。注释识别只覆盖部分语言与语法，仍需核对源码。
- 工科选段出现「图 2」「基线模型」时会检查图表和对比条件。模型只看到发送范围里的文字，无法据此读出未发送的曲线或补造读数。
- 文科的社会实践侧重「访谈原声」，悦读课侧重「引文与归因」。党课心得和通用心得也会保留各自的写作要求。
- 论文遇到「现有研究」「填补空白」会推荐「综述与贡献」。当选段出现「总而言之」等套话时，可在左侧点「选此句」缩小发送范围。
- 报告和论文的「参考我的文风」要求另填至少 30 字、两句完整样文。浏览器只提取句长、停顿和第一人称习惯三项固定描述。样文不会被附加到请求。取消该选项、恢复推荐或关闭面板会清空样文。请留意，放在正文或补充要求中的文字仍按预览发送。

查看[项目内的技能文件](../frontend/src/ai/skills)、[模块与组合规则](../frontend/src/ai/skills.ts)、[本机推荐依据](../frontend/src/ai/coaching.ts)和[MIT 许可与署名](../frontend/public/skills-NOTICE.txt)。

## 三种校对方式与进度

| 方式 | 适用模块 | 如何取舍 |
|---|---|---|
| 单版精修 | 全部 | 查看每处小改动及理由，默认都不勾选。 |
| 双版对照 | 工科、文科、论文 | 单次请求尝试给出「轻改」和「重写」。每处最多选一版，也可以保留原文。两版分别检查，缺少第二种有效改法时只显示一版。 |
| 只诊断 | 全部 | 只看问题和核对方向，即使模型给出替换稿也不会应用。 |

[进度面板](images/codeshift-progress.png)显示连接服务、模型处理、接收答复和本机核对。只有收到对应的推理字段才显示「模型正在思考」，不展示推理原文。收到正文时累计的是回复字符数，包含 JSON 标记。没有可靠的总长度，因此按阶段显示，并列出已用时间和浏览器等待上限。完成后可以查看总耗时和服务商实际返回的用量。

预设云服务默认采用流式接收，浏览器最多等 190 秒，普通模式为 110 秒。服务端处理上限分别为 180 秒和 100 秒。浏览器直连接口最多等 300 秒。对方若直接返回普通 JSON，网站会读取同一份响应。服务不支持流式接口时可手动关闭「流式接收」，重新预览后再发送。取消或失败不会重试，已提交的请求仍可能计费。

接口参考见 [OpenAI 流式响应](https://developers.openai.com/api/reference/resources/chat/subresources/completions/streaming-events)、[DeepSeek 思考模式](https://api-docs.deepseek.com/zh-cn/guides/thinking_mode_api_example_streaming/)、[通义千问兼容接口](https://help.aliyun.com/zh/model-studio/qwen-api-via-openai-chat-completions/)和 [Ollama 兼容接口](https://docs.ollama.com/api/openai-compatibility)。

## 如何判断和导出

点结果页「下载校对清单」，浏览器会生成一份 TXT，列出技能、原文定位、待核对项、建议、当前取舍和保护原因。「只诊断」也可以下载。清单包含原文摘录和模型反馈，请妥善保管。导出清单不会调用模型，也不会代替修改稿下载。

- 建议必须能在对应的目标块中唯一定位。不存在、重复、交叠或只读块中的改动会被过滤。基于规则的检查会尝试阻止改动保护词、数字、量纲、引文、公式、否定与限定。机器校验仍可能漏判，请对照原始证据核实。
- Word 会跳过表格、页眉页脚、链接、修订及可识别的特殊段落。修改写回 DOCX 副本，改动长度可能影响换行与分页。PDF 提取文字层，可能包含隐藏文字、页眉或错序内容。模型修改稿导出 TXT。需要 PDF 格式时使用原有规则校对。
- TXT、TeX 与代码的模型校对接收 UTF-8 文本，粘贴内容导出 TXT。ZIP 由代码规则处理，如需模型建议请单独选择一份源码。请自行编译与测试获得的代码和 TeX 源文件。
- 提示密钥无效、服务区域不匹配或访问受限时先检查账号、授权和模型 ID。服务返回非 JSON、截断内容或超时，请检查模型的输出能力并缩小范围。失败后不会自动重新发送。
- 每次回复最多展示 20 处修改和 12 条提醒。请按照课程、单位或期刊要求披露使用情况。本站不估算或保证任何检测分数。
