import { useEffect, useRef, useState } from 'react'
import { Check, CircleCheck, FileCheck2, Info, PenLine, RotateCcw, X } from 'lucide-react'
import type { Result } from './client'
import { Assistant } from '../ai/Assistant'
import { LocalMatches, LocalSummary, UseRecommendations, VersionPicker } from '../local/LocalResults'
import type { ChoiceMap, Level } from '../local/types'
import { withoutDuplicate } from '../local/report'

type Props = {
  reviewFile?: File
  file: File
  rows: Result['rows']
  terms: string[]
  level: Level
  versions: ChoiceMap
  setVersions: (choices: ChoiceMap) => void
  edits: Record<number, string>
  setEdits: (edits: Record<number, string>) => void
  pending: boolean
  invalid: boolean
  result: Result
  excluded: number[]
  setExcluded: (ids: number[]) => void
  onApply: (excluded: number[]) => void
}

function Details({ reviewFile, result, onApply, close, excluded, setExcluded, file, rows, terms,
  level, versions, setVersions, edits: manual, setEdits, pending, invalid }: Props & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [filter, setFilter] = useState('all')
  const [limit, setLimit] = useState(50)
  useEffect(() => { ref.current?.showModal() }, [])
  const [editing, setEditing] = useState<number>()
  const editable = /\.(txt|docx)$/i.test(file.name)
  const edits = rows.filter(r => r.after !== r.before)
  const overlap = rows.filter(r => r.overlap)
  const recommendations = rows.filter(r => r.recommended && !excluded.includes(r.id) && manual[r.id] === undefined)
  const notes = rows.filter(r => r.notes.length)
  const shown = filter === 'notes' ? notes : filter === 'edits' ? edits : filter === 'overlap' ? overlap : rows
  // A nested AI dialog is portaled to the workspace. React still propagates
  // its close event through this component, including Strict Mode remounts.
  return <dialog ref={ref} className="cs-dialog lab-dialog" aria-labelledby="lab-title"
    onClose={event => { if (event.currentTarget === event.target) close() }}
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div>
      <div className="cs-heading">
        <h2 id="lab-title"><FileCheck2 />报告改动对照</h2>
        <button type="button" className="cs-icon" onClick={close} aria-label="关闭"><X /></button>
      </div>
      <LocalSummary result={result} name={file.name} dirty={pending} />
      <div className="lab-filters">
        {[['all', '全部', result.rows.length], ['edits', '可改写', edits.length], ['notes', '待复核', notes.length]].map(([key, label, count]) =>
          <button key={key} type="button" aria-pressed={filter === key}
            onClick={() => { setFilter(String(key)); setLimit(50) }}>{label} {count}</button>)}
        {overlap.length > 0 && <button type="button" aria-pressed={filter === 'overlap'}
          onClick={() => { setFilter('overlap'); setLimit(50) }}>有重合 {overlap.length}</button>}
        {!pending && <UseRecommendations rows={recommendations} accept={() => {
          const choices = { ...versions }
          for (const row of recommendations) choices[row.id] = row.recommended!
          setVersions(choices)
          setFilter('overlap')
        }} />}
      </div>
      <div className="lab-list">
        {!shown.length && <p>此分类下没有内容。</p>}
        {shown.slice(0, limit).map(row => {
          const edit = row.before !== row.after
          const shorter = editable && manual[row.id] === undefined && editing !== row.id ? withoutDuplicate(row, terms) : undefined
          const skip = excluded.includes(row.id)
          return <article key={row.id} className={skip ? 'lab-skipped' : ''}>
            <div><b>{row.where}</b>
              <span>{row.reasons.join(' · ') || (row.people ? '第一人称' : '待复核')}</span>
              {reviewFile && <Assistant passage={row.where} source={() => ({
                area: 'lab', terms, file: new File([result.blob], reviewFile.name), revised: !!result.changed,
                focus: skip ? row.before : row.after,
              })} />}
              {edit && <label><input type="checkbox" checked={!skip} onChange={() =>
                setExcluded(skip ? excluded.filter(n => n !== row.id) : [...excluded, row.id])} />
                {skip ? '保留原文' : '采用改写'}</label>}
            </div>
            <LocalMatches row={row} />
            {manual[row.id] === undefined && editing !== row.id &&
              <VersionPicker row={row} level={versions[row.id] ?? row.picked ?? level} onSelect={choice => {
                setVersions({ ...versions, [row.id]: choice })
                if (skip) setExcluded(excluded.filter(n => n !== row.id))
              }} />}
            <p><span>原文</span><span>{row.before}</span></p>
            {edit && editing !== row.id && <p className="lab-after"><span>改写</span><span>{row.after}</span></p>}
            {editing === row.id && <textarea className="local-rewrite" autoFocus aria-label={'修改' + row.where}
              value={row.after} rows={Math.min(10, 2 + Math.ceil(row.after.length / 36))}
              onChange={e => {
                if (skip) setExcluded(excluded.filter(n => n !== row.id))
                setEdits({ ...manual, [row.id]: e.target.value.replace(/[\r\n]+/gu, ' ') })
              }} />}
            {editable && <div className="local-edit">
              {shorter && <button type="button" className="cs-text" onClick={() => {
                if (skip) setExcluded(excluded.filter(n => n !== row.id))
                setEdits({ ...manual, [row.id]: shorter })
              }}>去掉相邻重复句</button>}
              {manual[row.id] !== undefined && <button type="button" className="cs-text" onClick={() => {
                const next = { ...manual }
                delete next[row.id]
                setEdits(next)
                setEditing(undefined)
              }}><RotateCcw />还原建议</button>}
              <button type="button" className="cs-text" onClick={() => setEditing(editing === row.id ? undefined : row.id)}>
                {editing === row.id ? <><Check />完成编辑</> : <><PenLine />自己修改</>}
              </button>
            </div>}
            {row.notes.map(note => <small key={note} className={note.includes('方向') ? 'lab-check' : undefined}><Info />{note}</small>)}
          </article>
        })}
        {shown.length > limit && <button className="cs-text" type="button"
          onClick={() => setLimit(limit + 50)}>显示更多（剩余 {shown.length - limit} 处）</button>}
      </div>
      {invalid && <p role="alert">请补全空白的修改内容，或保留原文。</p>}
      {(edits.length > 0 || pending) && <div className="cs-rule-actions">
        <button type="button" className="cs-text" onClick={() => setExcluded([])}>全部采用</button>
        <button type="button" className="cs-text" onClick={() => setExcluded(edits.map(row => row.id))}>全部保留</button>
        <button disabled={invalid} type="button" className="cs-primary" onClick={() => {
          close()
          if (pending) onApply(excluded)
        }}>应用选择</button>
      </div>}
    </div>
  </dialog>
}

export default function LabOutcome(props: Props) {
  const { result } = props
  const [show, setShow] = useState(false)
  const count = result.rows.filter(row => row.notes.length).length
  const people = result.rows.reduce((n, row) => n + row.people, 0)
  return <>
    <div className="cs-complete">
      {result.changed ? <><CircleCheck />已改写 {result.changed} 处</> : <><Info />已保留原文</>}
      {!!count && ' · ' + count + ' 处待复核'}
      {!!result.rows.length && <button type="button" className="cs-text" onClick={() => setShow(true)}>
        {result.rows.some(r => r.before !== r.after) ? '查看改动' : '查看提示'}
      </button>}
    </div>
    {result.comparison && <small className="local-lab-count">{props.pending ? '应用后重新比对' : <>
      文内重复 {result.comparison.internal.before} → {result.comparison.internal.after} 字
      {result.comparison.reference && ' · 对照稿重合 ' + result.comparison.reference.before + ' → ' + result.comparison.reference.after + ' 字'}
    </>}</small>}
    {!!people && <small>原文中发现 {people} 处第一人称</small>}
    {!result.rows.length && <small>可读正文中没有命中当前规则</small>}
    {result.warnings.map(warning => <small key={warning}>{warning}</small>)}
    {show && <Details {...props} close={() => setShow(false)} />}
  </>
}
