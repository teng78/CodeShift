import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, CircleHelp, Github, Menu, Moon, ShieldCheck, Sun, X } from 'lucide-react'
import FormatCatalog from './FormatCatalog'
import type { SourceLanguage, Formats } from './client'
import { Waves } from './Artwork'
import { Assistant } from '../ai/Assistant'
import './workspace.css'

const titles = { guide: '使用指南', privacy: '隐私说明', formats: '支持的格式', faq: '常见问题' }
type Topic = keyof typeof titles

type CatalogProps = { formats?: Formats; onSample?: (language: SourceLanguage) => void; lab?: boolean; humanities?: boolean; paper?: boolean }

function Details({ topic, formats, onSample, close, lab, humanities, paper }: CatalogProps & { topic: Topic; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-labelledby="cs-info-title" className={topic === 'formats' ? 'cs-dialog cs-catalog' : 'cs-dialog'} onClose={close}
    onClick={(event) => { if (event.target === event.currentTarget) close() }}>
    <div>
      <div className="cs-heading">
        <h2 id="cs-info-title">{titles[topic]}</h2>
        <button className="cs-icon" aria-label="关闭" onClick={close}><X /></button>
      </div>
      {topic === 'guide' && (lab || humanities) && <>
        <h3>无需 API 也能改写</h3>
        <p>轻度精简侧重措辞，标准改写会调整语序，深度重组还会合并同主语步骤、拆分部分长句。开启「自动择句」后，系统会比较不同写法与前文、对照稿的重合字数，必要时保留原句。可逐段换回。</p>
        <h3>定位重复内容</h3>
        <p>文内比对自动运行。「添加对照稿」可粘贴旧稿或导入 TXT、DOCX、文字版 PDF。查看「有重合」了解片段和位置。应用选择后重新计数，可导出比对记录。请保留必要的引文和来源。</p>
      </>}
      {topic === 'guide' && lab && <>
        <h3>选择中文实验报告</h3>
        <p>可以直接粘贴实验记录，也可以选择 Word 正文、UTF-8 编码的 TXT 或 TeX 源文件、不超过 150 页的文字版 PDF。点击「使用示例」可试用 RC 电路实验报告。</p>
        <h3>按课程要求设置第一人称</h3>
        <p>自动改写会将“我们测得”改为“测得”。主观感想和分工会提示复核。仅标记会保留人称并提示位置，保留则跳过人称检查。</p>
        <h3>核对改动</h3>
        <p>按行号或页码检查改动。Word 和 TXT 支持手动编辑，TeX 保留命令和公式，PDF 受原字体和行宽限制。核对完请点「应用选择」。</p>
        <h3>按原格式下载</h3>
        <p>TeX 在原工程中编译。PDF 尽量保留原排版，复杂文字块和缺少字形的片段可能跳过。下载后请检查断行、图表、公式及数据。</p>
      </>}
      {topic === 'guide' && paper && <>
        <h3>从原文开始</h3>
        <p>粘贴论文或选择 DOCX、TXT、TeX、文字版 PDF，填入要保留的术语。可先试用示例，查看改写、依据和提醒。</p>
        <h3>区分多余辩解和必要限定</h3>
        <p>规则会精简重复的开场和句式。涉及样本范围、研究限制和因果关系时，请根据原始数据判断。请勿删除有实际含义的限定。</p>
        <h3>逐项确认</h3>
        <p>取消勾选即可保留原句。Word 和 TXT 可手动编辑，再点「应用选择」。请对照修改稿复核公式、引文、统计量与排版。本站不计算 AI 率，也不承诺检测结果。</p>
      </>}
      {topic === 'guide' && humanities && !paper && <>
        <h3>先选课程，再读一遍原稿</h3>
        <p>悦读课关注作品细节和你的理解，党课心得区分课堂观点与个人计划，社会实践关注访谈和观察依据。其他课程可用通用心得。点击「试用示例」可载入当前课程的模拟习作。</p>
        <h3>保留原话和个人表达</h3>
        <p>自动改写跳过引号、书名号中的内容，保留第一人称。把课程术语或人名填入保护词，用逗号分开。人称检查会提示同段交替使用“我”和“我们”的位置。</p>
        <h3>逐段核对并补充</h3>
        <p>逐项勾选要采纳的修改。写作建议只提问，不替你编写经历。Word 和 TXT 可直接编辑建议段落。改完后点「应用选择」，再下载同格式文件。</p>
        <h3>检查版面</h3>
        <p>Word 仅处理 .docx 正文，跳过表格、页眉页脚、链接和脚注等。段落改长时可能重新分页。TeX 和 TXT 使用 UTF-8 编码。PDF 需要可选中文字，最多 150 页，字形不足或复杂排版会跳过。请核对导出的引文、换行和样式。</p>
      </>}
      {topic === 'guide' && !lab && !humanities && <>
        <h3>选择工作区</h3>
        <p>工科报告可核对实验记录，文科报告适合读书报告与课程心得，论文润色侧重学术表达和论证。代码工作区只对 LaTeX 源文件处理代码注释。</p>
        <h3>选择一个文件</h3>
        <p>点上传区选择源代码或 ZIP，也可以直接拖入文件。点击「更多格式」可按语言或扩展名搜索并试用示例。Makefile 等特殊文件名也可以直接拖入。</p>
        <h3>设置改写偏好</h3>
        <p>轻度保留变量名和代码结构。标准可以缩短局部变量名、消除多余临时变量、简化循环等。深度还可合并部分分支、嵌套判断，或生成 Python 列表推导式。</p>
        <h3>选择结构规则</h3>
        <p>在「优化代码结构」旁点规则数量，查看当前语言的示例并逐项选择。关闭开关可保留代码结构。每次改写后会重新解析代码，校验失败则返回原文件。</p>
        <h3>分块留白</h3>
        <p>打开「分块留白」，可在函数、类和模块之间留 1–8 行，在多行循环、判断等逻辑块前后留 0–4 行。选择「不加」可保留逻辑块的原有间距。原本留得更宽的地方会保留。处理后在「查看改动」中点「展开间距」核对效果。</p>
        <h3>精简注释</h3>
        <p>当注释只是在复述附近的简单运算、返回或输出时，会自动删除。例如 a + b 上方的「计算两数之和」。解释进位、边界条件等原因的内容会保留。</p>
        <h3>下载原格式文件</h3>
        <p>点击「开始处理」上传。单文件可查看逐行改动与使用的规则，ZIP 可按文件名和处理状态查看明细。请下载后自行编译或测试。</p>
      </>}
      {topic === 'guide' && <>
        <h3>用自己的模型校对</h3>
        <p>载入一份文件或示例后点「AI 校对」，先在本机查看选段提示。右上角「AI 设置」的内置技能库有「分工总览」，可以核对每项技能适用的模块、规则和来源。自己勾选后可点「恢复推荐」。</p>
        <p>选择服务、模型和范围。可附带只读上下文，或选择当前文件全文。每次都要先预览，再确认发送。进度条会显示处理阶段、耗时和已收到的字符数。取消会停止接收，已发出的内容无法撤回。</p>
        <p>用「单版精修」逐项选择小改动，或用「只诊断」查看问题。报告和论文还可用「双版对照」逐处选择轻改或重写，参考自己的样文。生成修改稿后可下载，也可以接着校对，下一轮会恢复为片段范围。</p>
        <p>AI 一次处理一份文件，代码需为 UTF-8。若已完成规则处理，将使用当前可下载的版本。报告和论文可从对照页点击「AI 校对本段」。PDF 仅校对文字层，AI 修改稿为 TXT。</p>
      </>}
      {topic === 'formats' && (formats
        ? <FormatCatalog formats={formats} onSample={onSample && (item => { onSample(item); close() })} />
        : <p>格式列表暂时不可用，请返回上传区重试。</p>)}
      {topic === 'privacy' && <>
        <h3>报告和论文默认在浏览器中处理</h3>
        <p>使用本地规则时，文稿和对照稿不上传，不执行 TeX 命令。对照稿不会加入 AI 请求。处理 PDF 时会加载本站提供的解析模块。</p>
        <h3>代码点击「开始处理」才会上传</h3>
        <p>文件仅用于本次规则改写。服务端不执行源码，请求结束后清理临时上传文件。</p>
        <h3>AI 辅助需单独确认</h3>
        <p>预览后才会发送所选文字和校对指令。预设云服务由本站中转请求和密钥，Ollama 和自定义服务由浏览器直连。请只使用信任的接口，并核对其数据留存与计费政策。不要发送未获许可的材料。</p>
        <p>密钥只在当前页面内存中使用，刷新后需重新填写。网站不会将文稿或密钥存入浏览器本地存储。「我的文风」只附加句长、停顿和人称习惯，单独填写的样文留在本机。</p>
        <p>移除文件、切换工作区或关闭页面后，浏览器将释放对应的下载链接。</p>
      </>}
      {topic === 'faq' && <>
        <h3>能保证检测分数下降吗？</h3>
        <p>不能。CodeShift 帮助识别模板化措辞和缺少支撑的结论，不估算 AI 率。请确认修改符合课程或投稿要求。</p>
        <h3>本机比对能算出查重率吗？</h3>
        <p>只统计文内和你提供的对照稿中连续相同的片段，不接入论文库或搜索引擎。相同的技术表述可能需要保留，引用他人内容仍需注明出处。</p>
        <h3>为什么报告有些地方没改？</h3>
        <p>仅在命中规则时改写，尽量保留引文、公式和代码。扫描件请先做 OCR。加密、带数字签名或无法安全回写的 PDF 请使用原稿。</p>
        <h3>为什么下载的代码没有变化？</h3>
        <p>点击「更多格式」查看各语言可用的规则。未命中规则、超出限制或解析失败的文件会保留原文。代码风格改写不保证 AI 检测分数。</p>
        <h3>改写后还需要跑测试吗？</h3>
        <p>需要。语法校验无法证明行为完全相同。请先查看改动，再用原项目的工具编译并运行测试。</p>
        <h3>怎么批量处理多个文件？</h3>
        <p>将整个项目打包为一个 ZIP 后上传。不要加密，也不要包含符号链接或重复路径。</p>
        <h3>文件名或编码会改变吗？</h3>
        <p>代码规则尽量保留原名和原编码。报告的规则修改稿加上「-改写」，模型修改稿加上「-AI校对」。模型校对源码与纯文本需要 UTF-8，PDF 的 AI 修改稿为 TXT。若已有同名文件，浏览器可能追加序号。</p>
      </>}
    </div>
  </dialog>
}

type Props = CatalogProps & { reviewing?: boolean; children: (showFormats: () => void) => ReactNode }

export default function SiteChrome({ formats, onSample, children, lab, humanities, paper, reviewing }: Props) {
  const [topic, setTopic] = useState<Topic>()
  const [menu, setMenu] = useState(false)
  const [dark, setDark] = useState(() => {
    try { return window.localStorage.getItem('codeshift-theme') === 'dark' }
    catch { return false }
  })
  const title = paper ? '论文润色' : humanities ? '文科报告润色' : lab ? '实验报告核对' : '代码改写'
  const subtitle = paper ? '减少模板化表达和多余辩解，保留数据、引用与研究边界' : humanities ? '对照前文核对结论，精简套话，保留你的表达' : lab ? '检查读数与变化方向，保留实验分工、公式和图表' : '整理代码结构与命名，保留原始文件格式与目录结构'
  useEffect(() => {
    document.title = title + (reviewing ? ' · 逐段校对' : '') + ' · CodeShift'
    document.querySelector('meta[name="description"]')?.setAttribute('content', subtitle + '。使用规则检查或选择自己的模型，核对后下载副本。')
  }, [title, reviewing, subtitle])
  return <div className={paper ? 'cs arts paper' : humanities ? 'cs arts' : lab ? 'cs lab' : 'cs cs-code'} data-theme={dark ? 'dark' : 'light'} onKeyDown={(event) => { if (event.key === 'Escape') setMenu(false) }}>
    <a className="skip-link" href="#workspace">跳到上传区</a>
    <Waves />
    <header className="cs-header">
      <div className="cs-bar">
        <Link to="/" className="cs-brand" onClick={() => setMenu(false)}><img src="/mark.svg" alt="" />CodeShift</Link>
        <nav className="cs-nav" aria-label="主导航" id="cs-nav" data-open={menu}>
          <Link to="/" aria-current={!lab && !humanities ? 'page' : undefined} onClick={() => setMenu(false)}>代码改写</Link>
          <Link to="/lab" aria-current={lab ? 'page' : undefined} onClick={() => setMenu(false)}>工科报告</Link>
          <Link to="/humanities" aria-current={humanities && !paper ? 'page' : undefined} onClick={() => setMenu(false)}>文科报告</Link>
          <Link to="/paper" aria-current={paper ? 'page' : undefined} onClick={() => setMenu(false)}>论文润色</Link>
          <button onClick={() => { setTopic('guide'); setMenu(false) }}>使用指南</button>
        </nav>
        <div className="cs-actions">
          <Assistant area={paper ? 'paper' : humanities ? 'humanities' : lab ? 'lab' : 'code'} />
          <a className="cs-icon" href="https://github.com/teng78/CodeShift" aria-label="GitHub 仓库" title="GitHub 仓库" target="_blank" rel="noreferrer">
            <Github />
          </a>
          <button className="cs-icon" aria-label={dark ? '切换浅色模式' : '切换深色模式'}
            onClick={() => {
              try { window.localStorage.setItem('codeshift-theme', dark ? 'light' : 'dark') }
              catch { /* Storage can be disabled in private browsing. */ }
              setDark(!dark)
            }}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <button className="cs-icon cs-menu" aria-expanded={menu} aria-label="导航菜单" aria-controls="cs-nav"
            onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
        </div>
      </div>
      <div className="cs-mobile-areas">
        <Link to="/" aria-label="切换到代码改写" aria-current={!lab && !humanities ? 'page' : undefined}>代码改写</Link>
        <Link to="/lab" aria-label="切换到工科报告" aria-current={lab ? 'page' : undefined}>工科报告</Link>
        <Link to="/humanities" aria-label="切换到文科报告" aria-current={humanities && !paper ? 'page' : undefined}>文科报告</Link>
        <Link to="/paper" aria-label="切换到论文润色" aria-current={paper ? 'page' : undefined}>论文润色</Link>
      </div>
    </header>

    <main id="workspace" onClick={() => setMenu(false)}>
      <div className={reviewing ? 'cs-title cs-review-title' : 'cs-title'}>
        <h1>{reviewing ? '逐段' : title.slice(0, -2)}<em>{reviewing ? '校对' : title.slice(-2)}<svg viewBox="0 0 92 13" aria-hidden="true">
          <path fill="currentColor" d="M2 10Q36-3 87 3Q93 4 89 6Q42 4 4 13Q-1 14 2 10Z" />
        </svg></em></h1>
        {!reviewing && <p>{subtitle}</p>}
      </div>
      {children(() => setTopic('formats'))}
      <div className="cs-safety">
        <button onClick={() => setTopic('privacy')}><ShieldCheck />{lab || humanities ? '规则校对在浏览器内完成，AI 发送前需确认' : '点击处理才上传代码，AI 发送前需确认'}<ChevronRight /></button>
      </div>
    </main>
    <footer className="cs-footer">
      <span>© 2026 CodeShift</span>
      <div><button onClick={() => setTopic('privacy')}>隐私说明</button>
      <button onClick={() => setTopic('faq')}><CircleHelp />常见问题</button></div>
    </footer>
    {topic && <Details lab={lab} humanities={humanities} paper={paper} topic={topic} formats={formats} onSample={onSample} close={() => setTopic(undefined)} />}
  </div>
}
