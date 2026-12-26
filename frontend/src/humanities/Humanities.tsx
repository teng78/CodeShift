import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, FileText, FileUp, LockKeyhole, PenLine, ScrollText, X } from 'lucide-react'
import SiteChrome from '../rewrite/SiteChrome'
import { defaults, type Options } from '../lab/style'
import { runWriting, validateWriting, type Result } from './client'
import type { Course } from './prose'
import { courses } from './courses'
import { useDraftGuard } from './useDraftGuard'
import Proof from './Proof'
import { Assistant } from '../ai/Assistant'
import { examplePaper, paperDefaults } from '../paper/polish'
import LocalControls, { LocalProgress } from '../local/LocalControls'
import type { ChoiceMap, LocalOptions } from '../local/types'
import './humanities.css'
import '../paper/paper.css'

const toggles = { filler: '精简套话', concise: '调整句式', person: '检查人称', evidence: '写作建议' } as const
const keys = Object.keys(courses) as Course[]
const formats = '.txt,.docx,.tex,.latex,.xelatex,.pdf'
type Draft = { file: File; proposals: Result['rows']; result: Result }

export default function Humanities({ paper = false }: { paper?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const manuscript = useRef<HTMLTextAreaElement>(null)
  const controller = useRef<AbortController | null>(null)
  const [course, setCourse] = useState<Course>(paper ? 'general' : 'reading')
  const [options, setOptions] = useState<Options>(paper ? paperDefaults : { ...defaults, person: 'check' })
  const [local, setLocal] = useState<LocalOptions>({ level: 'standard', auto: true })
  const [terms, setTerms] = useState('')
  const [paste, setPaste] = useState(false)
  const [text, setText] = useState('')
  const [file, setFile] = useState<File>()
  const [drag, setDrag] = useState(false)
  const [draft, setDraft] = useState<Draft>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = paper ? { label: '论文', example: examplePaper, tip: '保留引文、数据和必要限定。真实的研究局限只提醒核对。' } : courses[course]
  const personalText = Boolean(text.trim()) && text !== current.example
  const protectedTerms = [...new Set(terms.split(/[,，、]/u).map(t => t.trim()).filter(Boolean))]
  const sourceFile = () => paste ? new File([text], current.label + '.txt', { type: 'text/plain' }) : file
  useDraftGuard(!draft && (personalText || Boolean(local.reference)))
  const url = draft?.result.url
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  useEffect(() => () => controller.current?.abort(), [])

  function choose(files: FileList | null) {
    setDrag(false)
    if (!files?.length || busy) return
    const next = files[0]
    const warning = files.length > 1 ? '一次请选择一份报告。' : validateWriting(next)
    setError(warning || '')
    setFile(warning ? undefined : next)
    setPaste(false)
  }

  function sample() {
    if (personalText && !window.confirm('将当前输入的正文替换为示例？')) return
    setPaste(true)
    setText(current.example)
    setError('')
  }

  async function process(excluded: number[] = [], edits: Record<number, string> = {}, adopted: number[] = [], versions: ChoiceMap = {}) {
    if (busy) return
    const source = draft?.file ?? sourceFile()
    if (!source || (paste && !text.trim())) {
      if (paste) setError('请先粘贴正文，或选择一篇示例。')
      else input.current?.click()
      return
    }
    if (protectedTerms.length > 30) { setError('请将保护词控制在 30 个以内。'); return }
    const task = new AbortController()
    controller.current = task
    setError('')
    setBusy(true)
    try {
      const data = await runWriting({ file: source, options: { ...options, course, protectedTerms, edits, adopted, local, versions }, excluded }, task.signal)
      if (task.signal.aborted) return
      const result = { ...data, url: URL.createObjectURL(data.blob) }
      setDraft({ file: source, proposals: draft?.proposals ?? result.rows, result })
      if (!draft) document.querySelector('.cs-header')?.scrollIntoView?.({ block: 'start' })
      return result.rows.filter(r => r.withdrawn).map(r => r.id)
    } catch (err) {
      if (!task.signal.aborted) setError(err instanceof Error ? err.message : '无法处理这份文件，请检查后重试。')
    } finally {
      if (controller.current === task) { setBusy(false); controller.current = null }
    }
  }
  const cancel = () => { controller.current?.abort(); controller.current = null; setBusy(false) }

  return <SiteChrome humanities paper={paper} reviewing={!!draft}>{() => draft
    ? <Proof {...draft} paper={paper} course={course} terms={protectedTerms} personalText={personalText || Boolean(local.reference)} level={local.level} busy={busy} error={error} onApply={process} onCancel={cancel}
        onBack={() => { setDraft(undefined); setError('') }} />
    : <section className="arts-desk" aria-label={paper ? '论文润色工作区' : '文科报告工作区'}>
      <fieldset className="arts-source" disabled={busy}>
        <div className="arts-tabs">
          <button aria-pressed={!paste} onClick={() => { setPaste(false); setError('') }}><FileUp />上传文件</button>
          <button aria-pressed={paste} onClick={() => { setPaste(true); setError('') }}><PenLine />粘贴正文</button>
          <button className="arts-example" onClick={sample}><ScrollText />试用示例</button>
        </div>
        <input hidden type="file" accept={formats} ref={input} aria-label="选择报告文件"
          onChange={e => { choose(e.target.files); e.target.value = '' }} />
        {paste ? <textarea ref={manuscript} className="arts-notes" value={text} aria-label={paper ? '论文正文' : '报告正文'} spellCheck={false}
          placeholder={'在这里粘贴或输入' + current.label + '正文…'} onChange={e => { setText(e.target.value); setError('') }} />
          : <button className="arts-drop" data-drag={drag} onClick={() => input.current?.click()}
            onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
            onDrop={e => { e.preventDefault(); choose(e.dataTransfer.files) }}>
            {file ? <>
              <FileText className="arts-file" />
              <strong>{file.name}</strong>
              <span>{(file.size / 1024).toFixed(1)} KB · 点击更换文件</span>
            </> : <>
              <img src={paper ? '/paper.svg' : '/reading.svg'} alt="" />
              <strong><b>点击选择</b> 或拖入一份{paper ? '论文' : '报告'}</strong>
              <span>Word 文档、文字版 PDF、TeX 或 TXT</span>
            </>}
          </button>}
        <div className="arts-meta">
          {(paste ? text.trim() : file) && <Assistant source={() => {
            const el = manuscript.current
            return {
              area: paper ? 'paper' : 'humanities', course: paper ? undefined : course, file: sourceFile()!, terms: protectedTerms,
              selection: el && el.selectionEnd > el.selectionStart ? { start: el.selectionStart, end: el.selectionEnd } : undefined,
            }
          }} />}
          {paste ? <><span>{text.length} 字符 · 可导出 TXT</span>
            <button disabled={!text} onClick={() => { setText(''); setError('') }}>清空</button></>
            : file ? <><span>将按原格式导出</span><button onClick={() => { setFile(undefined); setError('') }}><X />移除</button></>
            : <span>DOCX / PDF 最大 20 MB · TeX / TXT 最大 2 MB</span>}
        </div>
        <LocalControls value={local} onChange={setLocal} busy={busy} enabled={options.concise} />
      </fieldset>
      <div className="arts-tools">
        <fieldset disabled={busy}>
          <legend>{paper ? '论文校对规则' : '课程类型'}</legend>
          {paper ? <div className="paper-rules">
            {([
              ['direct', '减少防御性写作', '区分多余辩解和真实的研究限制'],
              ['filler', '精简模板表达', '删去空泛开场，指出缺少细节的评价'],
              ['concise', '理顺学术句式', '明确研究对象、方法和动作'],
              ['evidence', '核对论证边界', '标出因果跳跃、泛化和待补出处'],
            ] as const).map(([id, label, help]) => <label key={id}>
              <input type="checkbox" aria-label={label} checked={!!options[id]}
                onChange={e => setOptions({ ...options, [id]: e.target.checked })} />
              <span>{label}<small>{help}</small></span>
            </label>)}
          </div> : <div className="arts-courses">{keys.map(key => {
            const { label, icon: Icon } = courses[key]
            return <label key={key}>
              <input type="radio" name="course" aria-label={label} checked={course === key} onChange={() => {
                if (text === current.example) setText(courses[key].example)
                setCourse(key)
              }} />
              <Icon />{label}{course === key && <Check />}
            </label>
          })}</div>}
          <p>{current.tip}</p>
          {!paper && <><h2>改写选项</h2>
          <div className="arts-flags">{(Object.keys(toggles) as (keyof typeof toggles)[]).map(key =>
            <label key={key}><input type="checkbox" checked={key === 'person' ? options.person === 'check' : options[key]}
              onChange={e => setOptions({ ...options, [key]: key === 'person' ? (e.target.checked ? 'check' : 'keep') : e.target.checked })} />
              {toggles[key]}</label>)}</div></>}
          <label className="arts-terms"><LockKeyhole /><input aria-label="保护词" value={terms} maxLength={500}
            onChange={e => setTerms(e.target.value)} placeholder="保护词（选填，用逗号分隔）" /></label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        {busy && <LocalProgress />}
        {busy ? <button className="arts-cta" onClick={cancel}>正在处理，点击取消</button>
          : <button className="arts-cta" onClick={() => process()}>{paper ? '开始校对' : '开始改写'} <ArrowRight /></button>}
      </div>
    </section>}
  </SiteChrome>
}
