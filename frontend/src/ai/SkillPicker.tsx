import { useState } from 'react'
import { ChevronDown, RotateCcw, Fingerprint, ExternalLink } from 'lucide-react'
import { skillsFor, type Area } from './skills'
import { type Advice, voiceProfile } from './coaching'

type Props = {
  area: Area
  advice: Advice
  manual?: string[]
  sample: string
  onSample: (sample: string) => void
  pick: (ids?: string[]) => void
}

export default function SkillPicker({ area, advice, manual, sample, onSample, pick }: Props) {
  const [expanded, setExpanded] = useState(false)
  const ids = manual ?? advice.ids
  const toggle = (id: string, enabled: boolean) => {
    if (id === 'personal-voice' && !enabled) onSample('')
    pick(enabled ? [...ids, id] : ids.filter(k => k !== id))
  }
  const options = skillsFor(area)
  const voice = options.find(s => s.id === 'personal-voice')
  const profile = voice && ids.includes(voice.id) ? voiceProfile(sample) : undefined
  const more = options.filter(s => s !== voice && !advice.ids.includes(s.id))
  const recommended = options.filter(s => advice.ids.includes(s.id))
  const visible = expanded ? [...recommended, ...more] : [...recommended, ...more.filter(s => ids.includes(s.id))]
  const hidden = more.filter(s => !ids.includes(s.id)).length

  return (
    <>
      {voice && (
        <div className="ai-voice">
          <label>
            <Fingerprint />
            <span><b>参考我的文风</b><small>只发送风格特征，样文留在本机</small></span>
            <input type="checkbox" aria-label="我的文风" checked={ids.includes(voice.id)}
              onChange={e => toggle(voice.id, e.target.checked)} />
          </label>
          {ids.includes(voice.id) && <>
            <textarea aria-label="我的样文" rows={3} maxLength={4000} autoComplete="off" spellCheck={false}
              value={sample} placeholder="粘贴一段自己写的文字，至少 30 字、两句。"
              onChange={e => onSample(e.target.value)} />
            <p role="status">{profile ? '文风特征 · ' + profile : '请至少填写 30 字、两句完整的样文。'}</p>
          </>}
        </div>
      )}
      <fieldset className="ai-skills">
        <legend>校对技能 <small>已选 {ids.length} / {options.length}</small></legend>
        {manual ? <button type="button" className="ai-reset" onClick={() => { onSample(''); pick() }}>
          <RotateCcw />恢复推荐
        </button> : <span className="ai-auto">根据选段推荐</span>}
        {visible.map(s => (
          <div className="ai-skill" key={s.id} data-selected={ids.includes(s.id)}>
            <label>
              <input type="checkbox" checked={ids.includes(s.id)} aria-label={s.title}
                onChange={e => toggle(s.id, e.target.checked)} />
              <span>
                <strong>{s.title}</strong>
                <small>{advice.reasons[s.id] ?? s.description}</small>
              </span>
            </label>
            <a href={s.source} aria-label={s.title + '的技能来源'} title="在 GitHub 查看来源" target="_blank" rel="noreferrer">
              <ExternalLink />
            </a>
          </div>
        ))}
        {more.length > 0 && (expanded || hidden > 0) &&
          <button type="button" aria-expanded={expanded} className="ai-more" onClick={() => setExpanded(!expanded)}>
            {expanded ? '收起未选技能' : '查看其余 ' + hidden + ' 项技能'}<ChevronDown />
          </button>}
      </fieldset>
    </>
  )
}
