import { useEffect, useRef } from 'react'
import { ArrowRight, ExternalLink, Settings2 } from 'lucide-react'
import { providers, type Config } from './models'
import type { Draft, Source } from './documents'
import { skills } from './skills'
import { scopes, type Scope, type Selection } from './review'

const hints: Record<Scope, string> = {
  fragment: '仅发送选中文字。可在下方重新划选。',
  context: '另带前后各至多两行及本行余文，每侧最多 1,000 字符。上下文只读。',
  full: '全部可提取文字都将发送，包括未选中部分。超出长度限制时请改用片段。',
}

export type Choices = { scope: Scope; selection: Selection; ids: string[]; goal: string }
type Props = {
  config: Config
  source: Source
  draft: Draft
  value: Choices
  change: (value: Choices) => void
  settings: () => void
  preview: () => void
  error: string
}

export default function SelectionForm({ config, source, draft, value, change, settings, preview, error }: Props) {
  const { scope, selection, ids, goal } = value
  const el = useRef<HTMLTextAreaElement>(null)
  const full = scope === 'full'
  const selected = full ? draft.text : draft.text.slice(selection.start, selection.end)
  useEffect(() => {
    const box = el.current
    if (!box || full) return
    if (box.selectionStart !== selection.start || box.selectionEnd !== selection.end) {
      box.setSelectionRange(selection.start, selection.end)
      if (selection.start > 0)
        box.scrollTop = Math.max(0, (box.scrollHeight * selection.start) / draft.text.length - 32)
    }
  }, [selection, full, draft])

  return (
    <>
      <div className="ai-body">
        <div className="ai-switch">
          <span>
            <b>{providers[config.provider].title}</b> · {config.model}
          </span>
          <button className="ai-link" aria-label="更换模型" type="button" onClick={settings}>
            <Settings2 />
            更换模型
          </button>
        </div>
        <fieldset className="ai-skills">
          <legend>校对技能</legend>
          {skills
            .filter(item => item.areas.includes(source.area))
            .map(item => (
              <div key={item.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={ids.includes(item.id)}
                    aria-label={item.title}
                    onChange={e =>
                      change({ ...value, ids: e.target.checked ? [...ids, item.id] : ids.filter(i => i !== item.id) })
                    }
                  />
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.description}</small>
                  </span>
                </label>
                <a
                  href={item.source}
                  aria-label={item.title + '的技能来源'}
                  title="在 GitHub 查看来源"
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink />
                </a>
              </div>
            ))}
        </fieldset>
        <fieldset className="ai-scope">
          <legend>发送范围</legend>
          <div>
            {(Object.keys(scopes) as Scope[]).map(s => (
              <label key={s}>
                <input
                  type="radio"
                  name="ai-scope"
                  checked={scope === s}
                  onChange={() => change({ ...value, scope: s })}
                />
                {scopes[s]}
              </label>
            ))}
          </div>
          <p>
            {hints[scope]}
            {!full && selected.length === draft.text.length && ' 当前选区已覆盖全部文字。'}
          </p>
        </fieldset>
        <div className="ai-source">
          {error && <p role="alert">{error}</p>}
          <div>
            <span>
              {source.revised ? '规则处理后 · ' : ''}
              {source.file.name}
            </span>
            <span>
              {full ? '全文' : '已选'} {selected.length} / {draft.text.length}
            </span>
          </div>
          <textarea
            ref={el}
            value={draft.text}
            readOnly
            aria-label="选取校对片段"
            spellCheck={false}
            className={source.area === 'code' ? 'ai-code' : ''}
            onSelect={e => {
              const { selectionStart: start, selectionEnd: end } = e.currentTarget
              if (!full && (start !== selection.start || end !== selection.end))
                change({ ...value, selection: { start, end } })
            }}
          />
          {!full && (
            <p className="ai-chosen">
              {selected.trim()
                ? '当前片段 · ' + selected.slice(0, 70) + (selected.length > 70 ? '…' : '')
                : '请划选需要校对的文字'}
            </p>
          )}
          {draft.hint && <p>{draft.hint}</p>}
        </div>
        <label className="ai-goal">
          补充要求（可选）
          <input
            type="text"
            maxLength={300}
            autoComplete="off"
            spellCheck={false}
            value={goal}
            placeholder={
              source.area === 'code' ? '例如，只核对循环边界和可读性' : '例如，保留我的表达，重点核对第三句的依据'
            }
            onChange={e => change({ ...value, goal: e.target.value })}
          />
        </label>
      </div>
      <div className="ai-footer">
        <a className="ai-attribution" href="/skills-NOTICE.txt" target="_blank" rel="noreferrer">
          技能许可
        </a>
        <button type="button" className="ai-go" onClick={preview} disabled={!ids.length || !selected.trim()}>
          预览发送内容
          <ArrowRight />
        </button>
      </div>
    </>
  )
}
