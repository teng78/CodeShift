import { Fragment, useEffect, useState } from 'react'
import { Check, Copy, Download, ListChecks, PenLine } from 'lucide-react'
import type { Draft } from './documents'
import { modes, skillTitle, type Area } from './skills'
import { combineEdits, selectVersion, type VersionName } from './review'
import { highlights } from '../humanities/changes'
import { duration } from './stream'
import { checklist, downloadChecklist, type Answer } from './checklist'

function compare(before: string, after: string, side: 'before' | 'after') {
  return highlights(before, after).map((chunk, i) => (
    <Fragment key={i}>
      {chunk.start}
      {chunk[side] && <mark>{chunk[side]}</mark>}
      {chunk.end}
    </Fragment>
  ))
}
type Props = {
  result: Answer
  draft: Draft
  area: Area
  terms: string[]
  back: () => void
  dirty: (value: boolean) => void
  onSave: () => void
  next: (text: string, blob: Blob, downloaded: boolean) => void
}

type Output = { url: string; text: string; blob: Blob }
export default function Recommendations({ result, draft, area, terms, back, dirty, onSave, next }: Props) {
  const [picked, setPicked] = useState(new Map<number, VersionName>())
  const [output, setOutput] = useState<Output>()
  const [copy, setCopy] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const audit = result.mode === 'audit'
  const protectedCount = result.changes.reduce((n, c) => n + Number(!!c.blocked) + Number(!!c.alternative?.blocked), 0)
  useEffect(() => () => { if (output) URL.revokeObjectURL(output.url) }, [output])

  function markSaved() {
    setSaved(true)
    onSave()
  }
  function choose(i: number, version: VersionName, checked: boolean) {
    const selection = new Map(picked)
    if (checked) selection.set(i, version)
    else selection.delete(i)
    setPicked(selection)
    dirty(selection.size > 0)
    setSaved(false)
    setOutput(undefined)
    setCopy('')
    setError('')
  }
  function generate() {
    if (!picked.size) return
    try {
      const changes = [...picked.entries()].map(([i, version]) => selectVersion(result.changes[i], version))
      const text = combineEdits(draft.text, changes, area, terms)
      const blob = draft.write(text)
      setOutput({ url: URL.createObjectURL(blob), text, blob })
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : '请核对选择后重试。')
    }
  }
  async function copyText() {
    if (!output) return
    try {
      await navigator.clipboard.writeText(output.text)
      setCopy('已复制')
      markSaved()
    } catch {
      setCopy('复制失败，请下载')
    }
  }
  return (
    <>
      <div className="ai-body ai-results">
        <div className="ai-destination">
          <button type="button" className="ai-link ai-checklist" title="保存本轮核对问题、建议及当前选择，包含原文摘录"
            onClick={() => downloadChecklist(checklist(area, result, picked), draft.name)}>
            <ListChecks />下载校对清单
          </button>
          <strong>{result.summary || '校对完成'}</strong>
          <p>
            {result.model} · {modes[result.mode]} · 耗时 {duration(result.duration)}
            {result.tokens !== undefined ? ' · ' + result.tokens + ' tokens' : ''}
          </p>
          <p>{result.ids.map(skillTitle).join('、')}</p>
          {result.rejected > 0 && <p>已过滤 {result.rejected} 条定位、范围或格式不符的建议。</p>}
          {protectedCount > 0 && <p>有 {protectedCount} 个版本触及保护内容，仅供核对。</p>}
        </div>
        <p>{area === 'code'
          ? '模型输出未经编译或运行。请检查行为、依赖和安全性。'
          : audit ? '只诊断模式保留原文，请结合原始材料判断。'
          : result.mode === 'compare'
            ? '每处可选一版，也可都不选以保留原文。两版分别核对数据、引文和格式。'
            : '逐项对照原稿，核对数据、论证和引文后再使用。'}</p>
        {result.notes.length > 0 && (
          <div className="ai-notes">
            <b>需要你核对 · {result.notes.length}</b>
            {result.notes.map((note, i) => {
              const block = result.targets.find(b => b.id === note.id)
              return <div key={i}>
                <p><strong>{note.skill && skillTitle(note.skill) + ' · '}</strong>{note.detail}</p>
                {block && <details>
                  <summary>对照原文 · {block.id}</summary>
                  <pre>{block.text}</pre>
                </details>}
              </div>
            })}
          </div>
        )}
        {!result.changes.length && !result.notes.length && <p>没有可定位的建议，已保留原文。</p>}
        {result.changes.map((c, i) => {
          const selected = picked.get(i)
          const versions: VersionName[] = c.alternative ? ['after','alternative'] : ['after']
          return <article key={i} className="ai-suggestion">
            <div className="ai-choice-head">
              <strong>{i + 1} · {c.skill ? skillTitle(c.skill) : c.id}</strong>
              <span>{c.reason}</span>
            </div>
            <div className="ai-before">
              <b>原文</b>
              <span>{compare(c.before, selected === 'alternative' ? c.alternative!.after : c.after, 'before')}</span>
            </div>
            <div className="ai-options">
              {versions.map(version => {
                const v = selectVersion(c, version)
                const title = !c.alternative ? '建议' : version === 'after' ? '轻改' : '重写'
                return <label className="ai-after" key={version} data-selected={selected === version}>
                  <span>
                    <input type="checkbox" disabled={!!v.blocked}
                      aria-label={'采纳第 ' + (i + 1) + ' 条' + title}
                      checked={selected === version} onChange={e => choose(i, version, e.target.checked)} />
                    <b>{title}</b>
                  </span>
                  <span>{compare(v.before, v.after, 'after')}</span>
                  {v.blocked && <span className="ai-blocked">已保护 · {v.blocked}，仅供核对</span>}
                </label>
              })}
            </div>
          </article>
        })}
        {output && (
          <div className="ai-notes">
            <b>已生成 {draft.name}</b>
            <p>已采纳 {picked.size} 项，原文件未覆盖。</p>
            <details><summary>查看修改稿文字</summary><pre>{output.text}</pre></details>
          </div>
        )}
      </div>
      <div className="ai-footer">
        <button type="button" className="ai-link" onClick={back}>重新选择</button>
        {error && <p role="alert">{error}</p>}
        {output ? (
          <>
            <button type="button" className="ai-link" onClick={() => next(output.text, output.blob, saved)}>
              <PenLine />继续校对修改稿
            </button>
            {/\.txt$/i.test(draft.name) && (
              <button type="button" className="ai-link" onClick={copyText}><Copy />{copy || '复制修改稿'}</button>
            )}
            <a className="ai-go" download={draft.name} href={output.url} onClick={markSaved}>
              <Download />下载修改稿
            </a>
          </>
        ) : !audit && result.changes.length > 0 ? (
          <>
            <small>已选 {picked.size} 项</small>
            <button type="button" className="ai-go" disabled={!picked.size} onClick={generate}>
              <Check />生成修改稿
            </button>
          </>
        ) : <small>原稿已保留</small>}
      </div>
    </>
  )
}
