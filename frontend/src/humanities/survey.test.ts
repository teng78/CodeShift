import { describe, expect, it } from 'vitest'
import { defaults, type Options } from '../lab/style'
import { rewriteText } from './text'

function check(text: string, options: Partial<Options> = {}) {
  return rewriteText(new TextEncoder().encode(text), {
    ...defaults, course: 'practice', person: 'check', local: { level: 'deep' }, ...options,
  })
}

const split = '调查了 18 名居民，其中 12 人支持延长夜间公交服务，6 人反对。'
const wrong = '所有受访者都支持延长夜间公交服务。'
const preference = '访谈了 15 位同学，其中 10 人愿意共享笔记，5 人不愿意共享笔记。'

describe('汇总结论与人数', () => {
  it.each(['所有受访者都支持', '全体参与者均赞成', '全部被访者都同意'])('结论不能覆盖原始记录 %s', start => {
    const line = start + '延长夜间公交服务。'
    const row = check(split + '\n' + line).rows.at(-1)
    expect(row?.insight).toMatchObject({ where: '第 1 行', kind: 'conflict', source: split })
    expect(row?.notes.join()).toContain('6 人反对')
    expect(row?.after).toBe(line)
  })
  it('同段中的人数也优先于总结，下一段仍可回查原始记录', () => {
    const result = check(split + wrong + '\n' + wrong)
    expect(result.rows.map(r => r.insight?.kind)).toEqual(['conflict', 'conflict'])
  })
  it('完整统计下可以复核同一意愿的比例，不自动改写记录', () => {
    const claim = '愿意共享笔记的同学占受访者的 88%。'
    const row = check(preference + '\n' + claim).rows.at(-1)
    expect(row?.insight?.kind).toBe('conflict')
    expect(row?.notes.join()).toContain('66.67%')
    expect(row?.after).toBe(claim)
    expect(row?.insight?.suggestion).toBeUndefined()
  })
  it.each([
    '愿意共享笔记的同学占受访者的 67%。',
    '愿意共享笔记的同学占受访者的 66.7%。',
    '愿意共享笔记的同学约占受访者的 70%。',
    '愿意共享笔记的同学占受访者的 60% 以上。',
    '愿意共享笔记的同学占受访者的 60% 至 70%。',
    '支持共享笔记的同学占受访者的 10%。',
    '愿意共享文档的同学占受访者的 10%。',
    '不愿意共享笔记的同学占受访者的 33%。',
    '所有受访者都支持共享笔记。',
    '第二轮调查结束。\n愿意共享笔记的同学占受访者的 10%。',
  ])('尊重统计口径、舍入和样本范围 %s', report => {
    expect(check(preference + '\n' + report).rows.some(r => r.insight?.kind === 'conflict')).toBe(false)
  })
  it.each([
    '并非所有受访者都支持延长夜间公交服务。',
    '假如所有受访者都支持延长夜间公交服务，我们将再次讨论。',
    '“所有受访者都支持延长夜间公交服务。”',
    '全体受访者都支持修建公园。',
    '另一批居民的记录如下。\n' + wrong,
  ])('不替其他群体或发言者作结论 %s', text => {
    expect(check(split + '\n' + text).rows.some(r => r.insight?.kind === 'conflict')).toBe(false)
  })
  it('受保护内容和关闭证据核对时不推断', () => {
    expect(check(split + '\n' + wrong, { protectedTerms: [wrong] }).rows).toHaveLength(0)
    expect(check(split + '\n' + wrong, { evidence: false }).rows).toHaveLength(0)
  })
})

describe('阅读札记的叙述者', () => {
  const reading = (s: string) => check(s, { course: 'reading' })
  it('仅提醒核对模型身份和重复对话，保留有意排比', () => {
    const original = '我是一个语言模型。我想说说这本书。\n她问我：“下雨吗？”\n她问我：“明天呢？”\n她问我：“你还去吗？”'
    const result = reading(original)
    expect(result.rows[0].notes.join()).toContain('叙述')
    expect(result.rows.at(-1)?.notes.join()).toContain('排比')
    expect(new TextDecoder().decode(result.bytes)).toBe(original)
  })
  it.each(['“我是一个AI。”', '“我是一个\n语言模型。”', '我是AI专业的学生。', '我是一名人工智能工程师。'])('保护引文和职业 %s', text => {
    expect(reading(text).rows).toHaveLength(0)
  })
})
