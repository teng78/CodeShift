import { areas, modes, skillTitle, type Area, type Mode } from './skills'
import { scopes, type Plan, type ReviewResult, type VersionName } from './review'
import { duration } from './stream'

export type Answer = ReviewResult & {
  model?: string
  tokens?: number
  duration: number
  mode: Mode
  ids: string[]
  scope: Plan['scope']
  target: Plan['target']
  targets: Plan['blocks']
}

// This export needs no draft, private settings, read-only context, or request body.
export function checklist(area: Area, result: Answer, picked: ReadonlyMap<number, VersionName>) {
  const rows = [
    'CodeShift 校对清单',
    [areas[area], modes[result.mode], scopes[result.scope], '耗时 ' + duration(result.duration)].join(' · '),
    '本次技能　' + result.ids.map(skillTitle).join('、'),
    '清单记录下载时的选择。修改稿请单独生成并下载。',
    '',
    result.summary,
  ]
  if (result.notes.length) rows.push('', '待核对')
  for (const note of result.notes) {
    const target = result.targets.find(b => b.id === note.id)
    rows.push('', '□ ' + [note.id, note.skill && skillTitle(note.skill)].filter(Boolean).join(' · '), note.detail)
    if (target) rows.push('定位　' + target.text.trim().slice(0, 100) + (target.text.trim().length > 100 ? '…' : ''))
  }
  if (result.changes.length) rows.push('', '逐项建议　已选 ' + picked.size + ' / ' + result.changes.length)
  result.changes.forEach((change, i) => {
    const selected = picked.get(i)
    const field = [change.id, change.skill && skillTitle(change.skill), selected ? '已选修改' : '保留原文']
    rows.push('', (i + 1) + '. ' + field.filter(Boolean).join(' · '), '原文　' + change.before, '理由　' + change.reason)
    for (const key of ['after', 'alternative'] as const) {
      const v = key === 'after' ? change : change.alternative
      if (!v) continue
      const label = !change.alternative ? '建议' : key === 'after' ? '轻改' : '重写'
      if (v.blocked) rows.push(label + '　已保护，' + v.blocked)
      else rows.push(label + (key === selected ? '（已选）' : '') + '　' + v.after)
    }
  })
  return rows.join('\n').replace(/[\u202a-\u202e\u2066-\u2069]/gu, '') + '\n'
}

export function downloadChecklist(guide: string, name: string) {
  const a = document.createElement('a')
  a.download = name.replace(/-AI校对(-第\d+轮)?(?:\.[^.]+)?$/u, '-校对清单$1.txt')
  const url = URL.createObjectURL(new Blob(['\ufeff', guide], { type: 'text/plain;charset=utf-8' }))
  a.href = url
  try {
    a.click()
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
