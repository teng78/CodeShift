import { useEffect, useMemo, useRef } from 'react'
import { ArrowRight, ScanText, Crosshair, ShieldCheck } from 'lucide-react'
import type { Draft, Source } from './documents'
import { modes, type Mode } from './skills'
import { recommend, voiceProfile, type Signal } from './coaching'
import { scopes, type Scope, type Selection } from './review'
import SkillPicker from './SkillPicker'

const hints: Record<Scope, string> = {
  fragment: '只发送选中的文字。可在下方重新划选。',
  context: '附带只读的本行余文和前后各至多两行，每侧最多 1,000 字符。',
  full: '会发送本文件可提取的全部文字，包括未选中的部分。',
}
const modeTips: Record<Mode, string> = {
  single: '每处给一版最小改动，并说明理由。',
  compare: '一次请求，尝试给出轻改和重写两版。每处可选一版。',
  audit: '只列问题、依据与改进方向，保留原文。',
}

export type Choices = {
  scope: Scope
  ids?: string[]
  goal: string
  selection: Selection
  mode: Mode
  sample: string
}
type Props = {
  configured: boolean
  source: Source
  draft: Draft
  value: Choices
  change: (patch: Partial<Choices>) => void
  preview: () => void
  error: string
  round: number
}

export default function SelectionForm({ configured, source, draft, value, change, preview, error, round }: Props) {
  const { scope, selection, goal, mode, sample } = value
  const el = useRef<HTMLTextAreaElement>(null)
  const full = scope === 'full'
  const selected = full ? draft.text : draft.text.slice(selection.start, selection.end)
  const advice = useMemo(() => recommend(source.area, selected, source.course, source.terms, source.file.name),
    [source.area, selected, source.course, source.terms, source.file.name])
  const ids = value.ids ?? advice.ids
  const canContinue = selected.trim() && ids.length && (!ids.includes('personal-voice') || voiceProfile(sample))
  const code = source.area === 'code'
  useEffect(() => {
    const box = el.current
    if (!box || full) return
    if (box.selectionStart !== selection.start || box.selectionEnd !== selection.end) {
      box.setSelectionRange(selection.start, selection.end)
      box.scrollTop = Math.max(0, (box.scrollHeight * selection.start) / draft.text.length - 32)
    }
  }, [selection, full, draft])

  function locate(signal: Signal) {
    // Narrow only. Never expand beyond the text the user was just reviewing.
    const base = full ? 0 : selection.start
    const stops = code ? /\n/u : /[。！？；\n]/u
    const left = selected.slice(0, signal.start)
    const start = left.length - (left.split(stops).at(-1)?.length ?? 0)
    const rest = selected.slice(signal.end)
    const at = rest.search(stops)
    const end = at === -1 ? selected.length : signal.end + at + (rest[at] === '\n' ? 0 : 1)
    change({ scope: 'fragment', selection: { start: base + start, end: base + end } })
    el.current?.focus({preventScroll:true})
  }

  return (
    <>
      <div className="ai-body ai-compose">
        <div className="ai-editor">
          <fieldset className="ai-scope">
            <legend>发送范围</legend>
            <div className="ai-segments">
              {(Object.keys(scopes) as Scope[]).map(s => (
                <label key={s}>
                  <input type="radio" name="ai-scope" checked={scope === s} onChange={() => change({ scope: s })} />
                  {scopes[s]}
                </label>
              ))}
            </div>
            <p>{hints[scope]}{!full && selected.length === draft.text.length && ' 已选中全文。'}</p>
          </fieldset>
          <div className="ai-source">
            <div>
              <span>{round ? '上轮修改稿 · ' : source.revised ? '规则处理后 · ' : ''}{source.file.name}</span>
              <span>{full ? '全文' : '已选'} {selected.length} / {draft.text.length}</span>
            </div>
            <textarea ref={el} value={draft.text} readOnly aria-label="选取校对片段" spellCheck={false}
              className={code ? 'ai-code' : ''}
              onSelect={e => {
                const { selectionStart: start, selectionEnd: end } = e.currentTarget
                if (!full && (start !== selection.start || end !== selection.end)) change({ selection: { start, end } })
              }}
            />
            {!full && <p className="ai-chosen">
              {selected.trim() ? '当前片段 · ' + selected.slice(0, 70) + (selected.length > 70 ? '…' : '') : '请划选需要校对的文字'}
            </p>}
            {draft.hint && <p>{draft.hint}</p>}
          </div>
          <div className="ai-signals">
            <strong><ScanText />{code ? '源码提示' : '文风体检'}<small>本机分析</small></strong>
            {selected.length > 80000 ? <p>内容太长，请缩小选区。</p>
              : !selected.trim() ? <p>划选后可在这里查看提示。</p>
              : !advice.signals.length ? <p>选段未命中常见提示。仍可自行选择技能。</p>
              : advice.signals.map(signal => (
                <button key={signal.id} type="button" onClick={() => locate(signal)} title="只选中这一句">
                  <span><b>{signal.excerpt}</b><small>{signal.reason}</small></span>
                  <span><Crosshair />{code ? '选此行' : '选此句'}</span>
                </button>
              ))}
          </div>
          <label className="ai-goal">
            补充要求（选填）
            <input type="text" maxLength={300} autoComplete="off" spellCheck={false} value={goal}
              onChange={e => change({ goal: e.target.value })}
              placeholder={code ? '例如，只核对循环边界和可读性' : '例如，保留我的语气，重点核对第三句的依据'}
            />
          </label>
        </div>
        <div className="ai-tools">
          <fieldset className="ai-mode">
            <legend>校对方式</legend>
            <div className="ai-segments">
              {(Object.keys(modes) as Mode[]).filter(m => !(code && m === 'compare')).map(m =>
                <label key={m}>
                  <input type="radio" name="ai-mode" checked={mode === m} onChange={() => change({ mode: m })}/>
                  {modes[m]}
                </label>)}
            </div>
            <p>{modeTips[mode]}</p>
          </fieldset>
          <SkillPicker area={source.area} advice={advice} manual={value.ids} sample={sample}
            onSample={sample => change({ sample })} pick={ids => change({ ids })}/>
        </div>
      </div>
      <div className="ai-footer">
        {error ? <p role="alert">{error}</p> : <small><ShieldCheck />{!ids.length ? '请至少选择一项技能' : '预览不会调用模型，发送前还需确认'}</small>}
        <button type="button" className="ai-go" onClick={preview} disabled={!canContinue}>
          {configured ? '预览发送内容' : '选择模型并预览'}<ArrowRight />
        </button>
      </div>
    </>
  )
}
