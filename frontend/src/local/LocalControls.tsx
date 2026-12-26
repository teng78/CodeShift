import { useEffect, useRef, useState } from 'react'
import { Check, FileDiff, FileUp, LoaderCircle, ShieldCheck, Trash2, X } from 'lucide-react'
import { useDraftGuard } from '../humanities/useDraftGuard'
import { readReference } from './reader'
import { levelNames, levels, referenceLimit, type LocalOptions } from './types'
import './local.css'

const hints = {
  light: '精简套话和冗词，尽量保留原句结构。',
  standard: '理顺动作和语序，逐段检查重复表达。',
  deep: '可合并同主语步骤、拆分长句，建议逐项核对。',
}

type Props = {
  value: LocalOptions
  onChange: (value: LocalOptions) => void
  enabled: boolean
  busy: boolean
}

function ReferenceDialog({ source, onSave, onClose }: {
  source: string; onSave: (value: string) => void; onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const job = useRef<AbortController | null>(null)
  const [value, setValue] = useState(source)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const overflow = value.length > referenceLimit
  useDraftGuard(Boolean(value.trim()) && value !== source, '离开会清除未保存的对照稿，确定离开吗？')
  useEffect(() => {
    ref.current?.showModal()
    return () => job.current?.abort()
  }, [])

  function close() {
    if (value !== source && value.trim() && !window.confirm('要放弃刚刚输入的对照内容吗？')) return
    onClose()
  }

  async function read(file: File) {
    const task = new AbortController()
    job.current = task
    setError('')
    setLoading(true)
    try {
      const text = await readReference(file, task.signal)
      if (task.signal.aborted) return
      if (!text.trim()) throw Error('没有可比对的正文。')
      if (text.length > referenceLimit) throw Error('对照稿超过 10 万字符，请分章粘贴。')
      if (value.trim() && !window.confirm('用文件内容替换当前对照稿吗？')) return
      setValue(text)
    } catch (err) {
      if (!task.signal.aborted) setError(err instanceof Error ? err.message : '读取失败，请粘贴对照内容。')
    } finally {
      if (job.current === task) { job.current = null; setLoading(false) }
    }
  }

  return <dialog className="cs-dialog local-dialog" aria-labelledby="reference-title" ref={ref}
    onCancel={event => { event.preventDefault(); close() }}>
    <div>
      <div className="cs-heading">
        <h2 id="reference-title"><FileDiff />对照稿</h2>
        <button type="button" aria-label="关闭对照稿" className="cs-icon" onClick={close}><X /></button>
      </div>
      <p>可粘贴旧稿或参考材料，查找正文中与它连续相同的片段。只在此页比对，不上传、写入修改稿或交给模型。</p>
      <div className="local-file">
        <input hidden type="file" accept=".txt,.docx,.pdf" aria-label="选择对照文件" ref={input}
          onChange={e => { const file = e.target.files?.[0]; if (file) void read(file); e.target.value = '' }} />
        <button type="button" className="cs-text" disabled={loading} onClick={() => input.current?.click()}>
          {loading ? <><LoaderCircle className="cs-loading" />正在读取</> : <><FileUp />导入文件</>}
        </button>
        <span>TXT、DOCX、文字版 PDF</span>
        {value && <button type="button" className="cs-text" disabled={loading}
          onClick={() => { setValue(''); setError('') }}><Trash2 />清空</button>}
      </div>
      <textarea autoFocus spellCheck={false} value={value} disabled={loading} aria-label="对照稿正文"
        onChange={e => { setValue(e.target.value); setError('') }} placeholder="将需要对照的内容粘贴在这里…" />
      {(overflow || error) && <p role="alert">{overflow ? '对照稿超过 10 万字符，请分章粘贴。' : error}</p>}
      <div className="cs-rule-actions">
        <span>{value.length.toLocaleString('zh-CN')} / 100,000 字符</span>
        <button type="button" className="cs-text" onClick={close}>取消</button>
        <button type="button" className="cs-primary" disabled={loading || overflow || (!source && !value.trim())}
          onClick={() => onSave(value.trim() ? value : '')}>
          <Check />{source && !value.trim() ? '移除对照稿' : '使用对照稿'}
        </button>
      </div>
    </div>
  </dialog>
}

export default function LocalControls({ value, enabled, busy, onChange }: Props) {
  const [show, setShow] = useState(false)
  return <div className="local-controls">
    <div className="local-title">
      <span><ShieldCheck />本机改写 <small>无需 API</small></span>
      <button type="button" className="cs-text" disabled={busy} onClick={() => setShow(true)}>
        <FileDiff />{value.reference ? '对照稿 · ' + value.reference.length.toLocaleString('zh-CN') + ' 字符' : '添加对照稿'}
      </button>
    </div>
    <div role="group" aria-label="本机改写强度" className="local-switch">
      {levels.map(level => <button key={level} type="button" title={hints[level]} disabled={busy || !enabled}
        aria-pressed={enabled && value.level === level}
        onClick={() => { if (level !== value.level) onChange({ ...value, level }) }}>{levelNames[level]}</button>)}
    </div>
    <div className="local-tip local-behavior">
      <span>{enabled ? hints[value.level] : '句式调整已关闭，仍会检查正文重复。'}</span>
      {enabled && value.level !== 'light' && <label title="逐段比较不同档位，可保留重合更少的原句。每处写法都能手动切换。">
        <input type="checkbox" disabled={busy} checked={!!value.auto} aria-label="自动择句"
          onChange={event => onChange({ ...value, auto: event.target.checked })} />自动择句
      </label>}
    </div>
    {show && <ReferenceDialog source={value.reference ?? ''} onClose={() => setShow(false)}
      onSave={reference => {
        setShow(false)
        if (reference !== (value.reference ?? '')) onChange({ ...value, reference: reference || undefined })
      }} />}
  </div>
}

export function LocalProgress() {
  return <div className="local-progress" role="status">
    <progress aria-label="本机处理进度" />正在本机处理正文和比对重合片段…
  </div>
}
