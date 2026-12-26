import { useEffect, useRef, useState } from 'react'
import {
  CircleAlert, Download, FilePlus2, FileText, Info, LoaderCircle, PenLine, RefreshCw, ScanLine, X,
} from 'lucide-react'
import SiteChrome from '../rewrite/SiteChrome'
import { Assistant } from '../ai/Assistant'
import { sizeLabel } from '../rewrite/client'
import { defaults, polish, type Options } from './style'
import { exampleReport, extensions, isPdf, type Result } from './client'
import { runWriting, validateWriting } from '../humanities/client'
import LabSettings from './LabSettings'
import LabOutcome from './LabOutcome'
import { useDraftGuard } from '../humanities/useDraftGuard'
import './lab.css'

function Example({ options }: { options: Options }) {
  const example = polish('综上所述，我们对输出电压进行了测量，读数为 4.98 V。', options)
  return <div className="lab-example">
    <div><span>原句</span>{example.before}</div>
    <div><span>改写</span>{example.after}</div>
  </div>
}

export default function LabWorkspace() {
  const input = useRef<HTMLInputElement>(null)
  const pasteBox = useRef<HTMLDialogElement>(null)
  const [pasting, setPasting] = useState(false)
  const [text, setText] = useState('')
  const [draft, setDraft] = useState('')
  const [pasteError, setPasteError] = useState('')
  const request = useRef<AbortController | null>(null)
  const [file, setFile] = useState<File>()
  const [options, setOptions] = useState(defaults)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [result, setResult] = useState<Result>()
  const [excluded, setExcluded] = useState<number[]>([])
  const pending = result && (excluded.length !== result.excluded.length || excluded.some(n => !result.excluded.includes(n)))
  const [error, setError] = useState('')
  useDraftGuard(Boolean(text || draft || pending || excluded.length && result), text || draft
    ? '离开会清除粘贴的实验记录和改动，请先下载需要保留的内容。确定离开吗？'
    : '离开将清除你对实验报告的取舍。要放弃本次选择吗？')

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (pasting) pasteBox.current?.showModal()
  }, [pasting])
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url) }, [result])

  function mayReplace() {
    return !(text || pending || excluded.length && result) ||
      window.confirm('这会清除本次实验报告的正文或选择。确定继续吗？')
  }

  function select(files: File[], pasted = '') {
    if (busy) return
    const message = files.length === 1 ? validateWriting(files[0]) : '每次可选择一份实验报告。'
    setError(message || '')
    if (message || (!pasted && !mayReplace())) return
    setText(pasted)
    setFile(files[0])
    setExcluded([])
    setResult(undefined)
  }

  function closePaste() {
    if (draft !== text && draft.trim() && !window.confirm('要放弃这次输入的实验记录吗？')) return
    setDraft('')
    pasteBox.current?.close?.()
    setPasting(false)
  }

  function useText() {
    const source = new File([draft], '实验报告.txt', { type: 'text/plain' })
    const problem = validateWriting(source)
    if (problem) { setPasteError(problem); return }
    if (draft !== text) select([source], draft)
    setDraft('')
    pasteBox.current?.close?.()
    setPasting(false)
  }

  function cancel() {
    request.current?.abort()
    request.current = null
    setBusy(false)
  }

  async function processReport(excluded: number[] = []) {
    if (request.current) return
    if (!file) {
      input.current?.click()
      return
    }
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    try {
      const response = await runWriting({ file, options, excluded }, controller.signal)
      if (!controller.signal.aborted) {
        setExcluded(response.excluded)
        setResult({ ...response, url: URL.createObjectURL(response.blob) })
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : '处理失败，请重新选择文件。')
    } finally {
      if (request.current === controller) {
        request.current = null
        setBusy(false)
      }
    }
  }

  return <SiteChrome lab>{() =>
    <div className="lab-panel">
      <section className="cs-upload" aria-label="报告文件">
        <div className="cs-heading">
          <h2><FileText />实验报告</h2>
          {(!file || text) && <button className="cs-text cs-sample lab-paste" type="button" disabled={busy} onClick={() => {
            setDraft(text)
            setPasteError('')
            setPasting(true)
          }}><PenLine />{text ? '编辑正文' : '粘贴正文'}</button>}
          <button type="button" className="cs-text cs-sample" disabled={busy}
            onClick={() => file ? input.current?.click() : select([exampleReport()])}>
            {file ? <><RefreshCw />更换文件</> : <><FilePlus2 />使用示例</>}
          </button>
        </div>
        {pasting && <dialog ref={pasteBox} className="cs-dialog lab-paste-dialog" aria-label="粘贴实验记录"
          onCancel={e => { e.preventDefault(); closePaste() }}>
          <div>
            <div className="cs-heading"><h2>粘贴实验记录</h2>
              <button type="button" className="cs-icon" onClick={closePaste} aria-label="关闭正文输入"><X /></button>
            </div>
            <textarea value={draft} onChange={event => { setDraft(event.target.value); setPasteError('') }}
              aria-label="实验报告正文" placeholder="粘贴实验步骤、读数与结论…" spellCheck={false} />
            {pasteError && <p role="alert">{pasteError}</p>}
            <div className="cs-rule-actions"><span>{draft.length} 字符 · 导出 TXT</span>
              <button type="button" className="cs-primary" disabled={!draft.trim()} onClick={useText}>使用正文</button>
            </div>
          </div>
        </dialog>}
        <input ref={input} type="file" hidden accept={[...extensions, '.txt', '.docx'].join(',')} disabled={busy}
          aria-label="选择实验报告文件" onChange={event => {
            if (event.target.files?.length) select(Array.from(event.target.files))
            event.target.value = ''
          }} />
        <div className="cs-drop" data-dragging={dragging}
          onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true) }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false) }}
          onDrop={event => {
            event.preventDefault()
            setDragging(false)
            select(Array.from(event.dataTransfer.files))
          }}>
          {!file ? <button className="cs-pick" type="button" onClick={() => input.current?.click()}>
            <img src="/lab.svg" alt="" draggable={false} width="200" height="143" />
            <strong>{dragging ? '松开即可选择文件' : <>拖入实验报告，或<span>点击选择</span></>}</strong>
            <small>TeX / TXT ≤ 2 MB · DOCX / 文字版 PDF ≤ 20 MB</small>
          </button> : <div className="cs-state" aria-live="polite">
            {!busy && <button type="button" aria-label="移除文件" className="cs-icon cs-remove"
              onClick={() => {
                if (!mayReplace()) return
                setText(''); setFile(undefined); setResult(undefined); setError(''); setExcluded([])
              }}><X /></button>}
            <div className="cs-fileicon"><FileText /></div>
            <strong>{file.name}</strong>
            <small>{sizeLabel(file.size)}{result?.changed ? ' → ' + sizeLabel(result.blob.size) : ''}</small>
            {busy ? <button type="button" className="cs-text" onClick={cancel}>取消</button>
              : result && <LabOutcome reviewFile={pending ? undefined : file} result={result} onApply={processReport}
                excluded={excluded} setExcluded={setExcluded} />}
          </div>}
        </div>
        {error && <div className="cs-error" role="alert"><CircleAlert />{error}</div>}
        {!file ? <Example options={options} /> :
          <div className="ai-lab"><p className="lab-hint"><Info />{isPdf(file.name)
            ? '按原页修改可编辑文字。请复核断行、公式和图表。'
            : /\.docx$/i.test(file.name) ? '校对 Word 正文，保留标题、图表、链接和脚注。'
            : /\.txt$/i.test(file.name) ? '按行校对实验记录，修改稿为 UTF-8 文本。'
            : '保留 TeX 命令和数学环境。下载后请在原工程中编译。'}</p>
            {!busy && !pending && <Assistant source={() => ({
              area: 'lab', file: result?.changed ? new File([result.blob], file.name) : file, revised: !!result?.changed,
            })} />}
          </div>}
      </section>
      <section className="cs-options" aria-label="报告设置">
        <LabSettings value={options} disabled={busy} onChange={next => {
          if (Object.keys(next).some(key => next[key as keyof Options] !== options[key as keyof Options])) {
            setResult(undefined)
            setOptions(next)
          }
        }} />
        {pending && !busy ? <button className="cs-primary" onClick={() => processReport(excluded)}>应用选择</button>
          : result && file && !busy ? <a className="cs-primary" href={result.url}
          download={result.changed ? file.name.replace(/(\.[^.]+)$/, '-改写$1') : file.name}>
          <Download />{result.changed ? '下载报告' : '下载原件'}</a>
          : <button className="cs-primary" disabled={busy} onClick={() => processReport()}>
            {busy ? <><LoaderCircle className="cs-loading" />正在处理报告</> : <><ScanLine />开始处理</>}
          </button>}
        <p className="cs-notice"><Info />{pending ? '已保留你的选择，应用后即可下载' : result ? '更改设置后需重新处理' : '按原格式导出，可逐项选择改动'}</p>
      </section>
    </div>
  }</SiteChrome>
}
