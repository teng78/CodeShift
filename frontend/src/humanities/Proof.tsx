import { Fragment, useState } from 'react'
import { ArrowLeft, Check, CircleCheck, Copy, Download, Lightbulb, PenLine, RotateCcw, ScanSearch, TriangleAlert } from 'lucide-react'
import type { Result } from './client'
import { highlights } from './changes'
import { useDraftGuard } from './useDraftGuard'
import { Assistant } from '../ai/Assistant'
import type { Source } from '../ai/documents'

import type { ChoiceMap, Level } from '../local/types'
import { pinChoices, withChoice, withoutDuplicate } from '../local/report'
import { LocalMatches, LocalSummary, UseRecommendations, VersionPicker } from '../local/LocalResults'
import { LocalProgress } from '../local/LocalControls'

type Props = {
  level: Level
  paper?: boolean
  course?: Source['course']
  terms: string[]
  file: File
  result: Result
  proposals: Result['rows']
  busy: boolean
  personalText: boolean
  error: string
  onBack: () => void
  onCancel: () => void
  onApply: (excluded: number[], edits: Record<number, string>, adopted: number[], versions: ChoiceMap) => Promise<number[] | undefined>
}

export default function Proof({ file, result, proposals, busy, personalText, error, onBack, onCancel, onApply, paper, course, terms, level }: Props) {
  const [excluded, setExcluded] = useState(new Set<number>())
  const [edits, setEdits] = useState<Record<number, string>>({})
  const [adopted, setAdopted] = useState<number[]>([])
  const [editing, setEditing] = useState<number>()
  const [filter, setFilter] = useState<'all' | 'notes' | 'overlap'>('all')
  const [versions, setVersions] = useState<ChoiceMap>({})
  const [limit, setLimit] = useState(25)
  const [copy, setCopy] = useState('')
  const [summarize, setSummarize] = useState<Record<number, boolean>>({})
  const canEdit = /\.(txt|docx)$/i.test(file.name)
  function reviewSource(focus?: string): Source {
    return { area: paper ? 'paper' : 'humanities', course: paper ? undefined : course, file: new File([result.blob], file.name), terms, focus, revised: !!result.changed }
  }
  const download = result.changed ? file.name.replace(/(\.[^.]+)$/, '-改写$1') : file.name
  const reviewed = proposals.map(r => {
    const latest = result.rows[r.id]
    return latest.withdrawn ? latest : {
      ...withChoice(r, versions), notes: latest.notes, insight: latest.insight,
      overlap: latest.overlap, recommended: latest.recommended,
    }
  })
  const notes = reviewed.filter(r => r.notes.length)
  const overlaps = reviewed.filter(r => r.overlap)
  const recommendations = reviewed.filter(r => r.recommended && !excluded.has(r.id) && edits[r.id] === undefined)
  const active = filter === 'notes' && !notes.length || filter === 'overlap' && !overlaps.length ? 'all' : filter
  const visible = active === 'notes' ? notes : active === 'overlap' ? overlaps : reviewed
  const priority = visible.filter(r => r.insight?.kind === 'conflict')
  const ordered = [...priority, ...visible.filter(r => r.insight?.kind !== 'conflict')]
  const changes = reviewed.filter(r => (edits[r.id] ?? r.after) !== r.before)
  const pending = changes.filter(r => !excluded.has(r.id))
  const appliedExclusions = new Set(result.excluded)
  const updated = reviewed.filter(r => (excluded.has(r.id) ? r.before : edits[r.id] ?? r.after) !==
    (appliedExclusions.has(r.id) ? r.before : result.rows[r.id].after))
  const dirty = updated.length > 0
  const invalid = pending.some(r => !(edits[r.id] ?? r.after).trim())
  useDraftGuard(personalText || dirty || Object.keys(versions).length > 0 || excluded.size > 0 || Object.keys(edits).length > 0)

  function toggle(id: number, skip: boolean) {
    const next = new Set(excluded)
    if (skip) next.add(id)
    else next.delete(id)
    setExcluded(next)
    setCopy('')
  }
  async function copyText() {
    try {
      await navigator.clipboard.writeText(await result.blob.text())
      setCopy('已复制')
    } catch { setCopy('复制失败，请下载文件') }
  }
  function back() {
    if ((dirty || Object.keys(edits).length || Object.keys(versions).length) && !window.confirm('返回后将保留原稿，清除这次校对的选择和手动修改。继续吗？')) return
    onBack()
  }
  return <section className="arts-proof" aria-label="逐段校对">
    <div className="arts-status">
      <button className="cs-text" disabled={busy} onClick={back}><ArrowLeft />返回原稿</button>
      <div>
        <h2>{file.name}</h2>
        <p role="status">{dirty ? updated.length + ' 项待应用 · 应用后重新核对' :
          (result.changed ? '已改写 ' + result.changed + ' 项' : '已保留原稿') +
          (notes.length ? ' · ' + notes.length + ' 项需核对' : ' · 暂无待核对项')}</p>
      </div>
      {busy ? <button className="arts-cta" onClick={onCancel}>取消处理</button>
        : dirty ? <button className="arts-cta" disabled={invalid} onClick={async () => {
          setCopy('')
          const withdrawn = await onApply([...excluded], edits, adopted, pinChoices(proposals, level, versions))
          if (!withdrawn) return
          if (withdrawn.length) {
            const next = { ...edits }
            for (const id of withdrawn) delete next[id]
            setEdits(next)
            setAdopted(adopted.filter(id => !withdrawn.includes(id)))
          }
          setEditing(undefined)
          if (filter === 'notes') setFilter('all')
        }}><Check />应用选择</button>
        : <>
          <Assistant source={reviewSource} />
          {/\.txt$/i.test(file.name) && <button className="cs-text" onClick={copyText}><Copy />{copy || '复制全文'}</button>}
          <a className="arts-cta" href={result.url} download={download}><Download />{result.changed ? (paper ? '下载修改稿' : '下载报告') : '下载原稿'}</a>
        </>}
    </div>
    <LocalSummary result={result} name={file.name} dirty={dirty} />
    {busy && <LocalProgress />}
    {error && <p role="alert">{error}</p>}
    {invalid && <p role="alert">修改后请保留至少一个有效字符，或取消采纳对应段落。</p>}
    {result.warnings.map((w, index) => <p key={index} className="arts-warning">{w}</p>)}
    {!proposals.length ? <p className="arts-empty">{result.comparison?.patterns?.length
      ? '没有自动改写的段落。可以展开上方的高频句式，按位置核对原稿。'
      : '未找到可改写或需要核对的内容。可返回原稿调整选项，也可直接下载原文件。'}</p>
      : <fieldset disabled={busy}>
        <div className="arts-bulk">
          <button aria-pressed={active === 'all'} onClick={() => setFilter('all')}>全部 {proposals.length}</button>
          {!!notes.length && <button aria-pressed={active === 'notes'} onClick={() => setFilter('notes')}>需核对 {notes.length}</button>}
          {!!overlaps.length && <button aria-pressed={active === 'overlap'} onClick={() => setFilter('overlap')}>有重合 {overlaps.length}</button>}
          {!dirty && <UseRecommendations rows={recommendations} accept={() => {
            const next = { ...versions }
            for (const row of recommendations) next[row.id] = row.recommended!
            setVersions(next)
            setFilter('overlap')
            setCopy('')
          }} />}
          {!!changes.length && <button className="cs-text" onClick={() => {
            setExcluded(pending.length === changes.length ? new Set(changes.map(row => row.id)) : new Set())
            setCopy('')
          }}>{pending.length === changes.length ? '全部保留原文' : '全部采纳'}</button>}
        </div>
        {ordered.slice(0, limit).map(row => {
          const { id, where, before, after, reasons, insight } = row
          const conflict = insight?.kind === 'conflict'
          const resolved = !insight && !row.notes.length && !!proposals[id].notes.length
          const Icon = conflict ? TriangleAlert : insight?.kind === 'supported' ? CircleCheck : ScanSearch
          const preferSummary = summarize[id] ?? (insight?.summary && insight.where !== where)
          const suggestion = preferSummary && insight?.summary ? insight.summary : insight?.suggestion
          const showSuggestion = !!suggestion && canEdit && !dirty && editing !== id && edits[id] === undefined
          const proposal = edits[id] ?? after
          const shorter = canEdit && edits[id] === undefined && editing !== id ? withoutDuplicate(row, terms) : undefined
          const changed = before !== proposal
          const editLabel = editing === id ? '完成编辑' : changed ? '编辑修改稿' : conflict || row.overlap ? '自己修改' : '补写细节'
          const selected = !excluded.has(id)
          const chunks = changed && editing !== id ? highlights(before, proposal) : []
          const compare = (side: 'before' | 'after') => chunks.map((c, i) =>
            <Fragment key={i}>{c.start}{c[side] && <mark>{c[side]}</mark>}{c.end}</Fragment>)
          return <article key={id} className="arts-row" data-review={insight?.kind}>
            <div className="arts-loc">
              {insight && <strong><Icon />{insight.title}</strong>}
              <b>{where}</b>
              {reasons.map(reason => <span key={reason}>{reason}</span>)}
              {edits[id] !== undefined && <span>{adopted.includes(id) ? '按记录修改' : '手动修改'}</span>}
              {!dirty && resolved && <span>已重新核对</span>}
              {!dirty && editing === undefined && <Assistant passage={where}
                source={() => reviewSource(selected ? proposal : before)} />}
              {changed && <label><input aria-label={'采纳' + where} type="checkbox" checked={selected}
                onChange={() => toggle(id, selected)} />{selected ? '采纳' : '保留原文'}</label>}
            </div>
            <LocalMatches row={row} />
            {edits[id] === undefined && editing !== id && !row.withdrawn && !conflict &&
              <VersionPicker row={row} level={versions[id] ?? row.picked ?? level} onSelect={choice => {
                setVersions({ ...versions, [id]: choice })
                toggle(id, false)
              }} />}
            {insight && <div className="arts-evidence">
              <small>{insight.where === where ? '本处依据' : '对照' + insight.where}</small>
              <p>{insight.source}</p>
            </div>}
            <div className="arts-compare" data-single={!changed && editing !== id && !showSuggestion}>
              <div>
                <small>原文</small>
                <p>{chunks.length ? compare('before') : before}</p>
              </div>
              {(changed || editing === id) && <div data-muted={!selected}>
                <small>修改稿</small>
                {editing === id ? <textarea autoFocus aria-label={'修改' + where} value={proposal} rows={Math.min(10, 2 + Math.ceil(proposal.length / 24))}
                  onChange={e => {
                    toggle(id, false)
                    setAdopted(adopted.filter(n => n !== id))
                    setEdits({ ...edits, [id]: e.target.value.replace(/[\r\n]+/gu, ' ') })
                  }} /> : <p>{compare('after')}</p>}
              </div>}
              {showSuggestion && <div className="arts-proposal">
                <div className="arts-variants">
                  <small>建议写法 · 尚未采用</small>
                  {insight?.summary && <div role="group" aria-label="建议写法">
                    {['列出人数', '概括观点'].map((label, i) =>
                      <button key={label} type="button" aria-pressed={!!preferSummary === !!i}
                        onClick={() => setSummarize({ ...summarize, [id]: !!i })}>{label}</button>)}
                  </div>}
                </div>
                <p aria-live="polite">{suggestion}</p>
              </div>}
            </div>
            {row.notes.map(note => <p key={note} className="arts-advice"><Lightbulb /><span>{note}</span></p>)}
            {canEdit && <div className="arts-edit">
              {shorter && <button type="button" className="cs-text" onClick={() => {
                toggle(id, false)
                setEdits({ ...edits, [id]: shorter })
              }}>去掉相邻重复句</button>}
              {edits[id] !== undefined && <button className="cs-text" onClick={() => {
                const next = { ...edits }
                delete next[id]
                setAdopted(adopted.filter(n => n !== id))
                setEdits(next)
                setEditing(undefined)
                setCopy('')
              }}><RotateCcw />还原建议</button>}
              <button className="cs-text" aria-label={editLabel + ' · ' + where}
                onClick={() => setEditing(editing === id ? undefined : id)}>
                {editing === id ? <Check /> : <PenLine />}{editLabel}
              </button>
              {showSuggestion && <button type="button" className="arts-adopt" onClick={() => {
                toggle(id, false)
                setAdopted([...adopted, id])
                setEdits({ ...edits, [id]: suggestion })
              }}><Check />采用这条建议</button>}
            </div>}
          </article>
        })}
        {ordered.length > limit && <button className="cs-text" onClick={() => setLimit(limit + 25)}>显示更多（剩余 {ordered.length - limit} 处）</button>}
      </fieldset>}
  </section>
}
