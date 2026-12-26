import { Fragment, useEffect, useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import type { Draft } from './documents'
import type { Area } from './skills'
import { combineEdits, type ReviewResult } from './review'
import { highlights } from '../humanities/changes'

export type Answer = ReviewResult & { model?: string; tokens?: number }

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
}

export default function Recommendations({ result, draft, area, terms, back, dirty }: Props) {
  const [picked, setPicked] = useState<number[]>([])
  const [output, setOutput] = useState<{ url: string; text: string }>()
  const [copy, setCopy] = useState('')
  const [error, setError] = useState('')
  useEffect(
    () => () => {
      if (output) URL.revokeObjectURL(output.url)
    },
    [output]
  )
  function generate() {
    if (!picked.length) return
    try {
      const text = combineEdits(
        draft.text,
        picked.map(i => result.changes[i]),
        area,
        terms
      )
      const url = URL.createObjectURL(draft.write(text))
      setOutput({ url, text })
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
      dirty(false)
    } catch {
      setCopy('复制失败，请下载')
    }
  }
  return (
    <>
      <div className="ai-body">
        <div className="ai-destination">
          <strong>{result.summary || '校对完成'}</strong>
          <p>
            {result.model}
            {result.tokens !== undefined ? ' · ' + result.tokens + ' tokens' : ''}
          </p>
          {result.rejected > 0 && <p>已过滤 {result.rejected} 条定位不明、范围不符或格式异常的建议。</p>}
        </div>
        <p>
          {area === 'code'
            ? '只生成代码副本。模型输出未经编译或运行，请逐项检查行为、依赖和安全性。'
            : '模型可能误读原意。逐项对照原稿，核对数据、论证和引文后再使用。'}
        </p>
        {result.notes.length > 0 && (
          <div className="ai-notes">
            <b>需要你核对</b>
            {result.notes.map((note, i) => (
              <p key={i}>
                {note.id} · {note.detail}
              </p>
            ))}
          </div>
        )}
        {!result.changes.length && <p>没有可定位的修改，已保留原文。</p>}
        {result.changes.map((c, i) => (
          <label key={i} className="ai-suggestion">
            <span>
              <input
                type="checkbox"
                disabled={!!c.blocked}
                aria-label={'采纳第 ' + (i + 1) + ' 条建议'}
                checked={picked.includes(i)}
                onChange={e => {
                  const next = e.target.checked ? [...picked, i] : picked.filter(n => n !== i)
                  setPicked(next)
                  dirty(next.length > 0)
                  setOutput(undefined)
                  setCopy('')
                  setError('')
                }}
              />
              <strong>
                {i + 1} · {c.id}
              </strong>
              {c.reason}
            </span>
            <span className="ai-before">
              <b>原文</b>
              <span>{compare(c.before, c.after, 'before')}</span>
            </span>
            <span className="ai-after">
              <b>建议</b>
              <span>{compare(c.before, c.after, 'after')}</span>
            </span>
            {c.blocked && <span className="ai-blocked">已保护 · {c.blocked}，仅供核对</span>}
          </label>
        ))}
        {error && <p role="alert">{error}</p>}
        {output && (
          <div className="ai-notes" role="status">
            <b>已生成 {draft.name}</b>
            <p>已采纳 {picked.length} 项，原文件未覆盖。</p>
          </div>
        )}
      </div>
      <div className="ai-footer">
        <button type="button" className="ai-link" onClick={back}>
          重新选择
        </button>
        {output ? (
          <>
            {/\.txt$/i.test(draft.name) && (
              <button type="button" className="ai-link" onClick={copyText}>
                <Copy />
                {copy || '复制修改稿'}
              </button>
            )}
            <a className="ai-go" download={draft.name} href={output.url} onClick={() => dirty(false)}>
              <Download />
              下载修改稿
            </a>
          </>
        ) : (
          <>
            <small>已选 {picked.length} 项</small>
            <button type="button" className="ai-go" disabled={!picked.length} onClick={generate}>
              <Check />
              生成修改稿
            </button>
          </>
        )}
      </div>
    </>
  )
}
