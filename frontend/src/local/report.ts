import type { Result } from '../lab/client'
import type { Row } from '../lab/style'
import { type ChoiceMap, type Level, matchLength } from './types'

export const patternMethod = '列出原稿或修改稿中出现至少 3 次的常见句首词和并列句式，最多列出修改稿中的前 3 个位置。转折、举例和有意排比可以保留。'

export const method = '逐段比对连续 ' + matchLength + ' 个及以上相同汉字、字母或数字，忽略空格，在标点处断开，跳过纯数字、引文和保护词。文内重复从第二处起计。同一位置在每项中只计一次。仅比较可处理的正文和你提供的对照稿，不能代表全网或学校查重率。'

export function pinChoices(rows: Row[], level: Level, choices: ChoiceMap): ChoiceMap {
  const pinned: ChoiceMap = {}
  for (const row of rows) {
    if (row.versions) pinned[row.id] = choices[row.id] ?? row.picked ?? level
  }
  return pinned
}

export function withChoice(row: Row, choices: ChoiceMap) {
  const choice = choices[row.id] && row.versions?.[choices[row.id]]
  return choice ? { ...row, ...choice } : row
}

export function distinctLevels(row: Row, active: Level) {
  if (!row.versions) return []
  const keys = Object.keys(row.versions) as Level[]
  const { versions } = row
  return keys.filter(level => {
    const text = versions[level].after
    if (text === versions[active].after) return level === active
    return keys.find(key => versions[key].after === text) === level
  })
}

// Offer deletion only for a verbatim, consecutive sentence that was already
// duplicated in the source. Never remove an entire paragraph or a measurement.
export function withoutDuplicate(row: Row, terms: string[]) {
  if (!row.overlap?.before.internal || row.insight?.kind === 'conflict' ||
      !row.before.includes('。') || row.before.length > 12_000 ||
      /[“”‘’「」『』《》〈〉"【】[\]$\x60]/u.test(row.before)) return
  const original = row.before.split('。')
  const draft = row.after.split('。')
  if (original.length !== draft.length) return
  const kept = draft.filter((text, index) => {
    if (!index || index === draft.length - 1 || text.trim() !== draft[index - 1].trim()) return true
    const sentence = original[index].trim()
    if (sentence !== original[index - 1].trim() || sentence.length < matchLength) return true
    if (!/^[\p{Script=Han}，、 ]+$/u.test(sentence) ||
        /反复|重复|再次|每次|第二|分别|依次|然后|随后|如果|除非|若|警告|禁止|不得|注意|必须|切勿|务必|电源|电压|开关|操作|测量|读数|对照组|实验组/u.test(sentence))
      return true
    return terms.some(term => sentence.includes(term))
  })
  if (kept.length !== draft.length && kept.join('。').trim()) return kept.join('。')
}

export function comparisonReport(name: string, result: Result) {
  const { comparison, rows, excluded, warnings } = result
  if (!comparison) return ''
  const lines = ['CodeShift 本机比对记录', name, '', method, '',
    '文内重复  ' + comparison.internal.before + ' → ' + comparison.internal.after + ' 字']
  if (comparison.reference) lines.push('对照稿重合  ' + comparison.reference.before + ' → ' + comparison.reference.after + ' 字')
  if (comparison.patterns?.length) {
    lines.push('', '高频句式', patternMethod)
    for (const item of comparison.patterns)
      lines.push(item.label + '  ' + item.before + ' → ' + item.after + ' 次  ' + item.locations.join('、'))
    lines.push('')
  }
  lines.push(...warnings)
  if (comparison.additional) {
    lines.push('', '改写前文后新增重合 ' + comparison.additionalCount + ' 处，最多列出 100 处')
    for (const { where, match } of comparison.additional)
      lines.push(where + ' 与 ' + match.where + ' 重合 ' + match.count + ' 字  ' + match.excerpt)
  }
  const skipped = new Set(excluded)
  for (const row of rows) {
    if (!row.overlap) continue
    lines.push('', row.where)
    for (const key of ['internal', 'reference'] as const) {
      const { before, after } = row.overlap
      const match = before[key] ?? after[key]
      if (!match) continue
      lines.push((key === 'internal' ? '文内' : '对照稿') + '  ' + (before[key]?.count ?? 0) + ' → ' + (after[key]?.count ?? 0) + ' 字')
      if (before[key]) lines.push('原稿匹配  ' + before[key].where + '  ' + before[key].excerpt)
      if (after[key]) lines.push('修改后匹配  ' + after[key].where + '  ' + after[key].excerpt)
    }
    lines.push('原文  ' + row.before, '导出  ' + (skipped.has(row.id) ? row.before : row.after))
  }
  return lines.join('\r\n')
}
