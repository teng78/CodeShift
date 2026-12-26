import { describe, expect, it } from 'vitest'
import { rewriteText } from '../humanities/text'
import { rewriteTex } from '../lab/tex'
import { defaults, type Options } from '../lab/style'
import { paperDefaults } from '../paper/polish'
import { matchLength, referenceLimit } from './types'
import { withoutDuplicate } from './report'

const phrase = '在沿河街区实地记录公交站点的分布情况'
const sample = '本文采用问卷调查法，对大学生的阅读习惯进行了分析。'
const enc = new TextEncoder()
const run = (src: string, reference = '', extra: Partial<Options> = {}, excluded: number[] = []) =>
  rewriteText(enc.encode(src), { ...paperDefaults, ...extra, local: { level: 'standard', reference, ...extra.local } }, excluded)

describe('本机比对统计可复核', () => {
  it('定位远隔多段且未命中任何规则的句子，首处不计入重复，窗口重合只计一次', () => {
    const text = [phrase, ...Array.from({ length: 50 }, (_, n) => '第' + n + '次记录。'), phrase, '最后' + phrase + '。'].join('\n')
    const { comparison, rows } = run(text)
    expect(rows).toHaveLength(2)
    expect(comparison?.internal).toEqual({ before: phrase.length * 2, after: phrase.length * 2 })
    expect(comparison?.reference).toBeUndefined()
    expect(rows[0].where).toBe('第 52 行')
    expect(rows[0].overlap?.before.internal).toEqual({ count: phrase.length, excerpt: phrase, where: '第 1 行' })
  })
  it('忽略空格，在标点处断开匹配，不统计纯数字，标出对照稿的原位置', () => {
    const { rows, comparison } = run(phrase + '。\n1234567890123456\n' + phrase.slice(0, 8) + '，' + phrase.slice(8),
      '其他记录\n\n' + phrase.slice(0, 5) + '  ' + phrase.slice(5) + '\n1234567890123456')
    expect(comparison?.reference).toEqual({ before: phrase.length, after: phrase.length })
    expect(rows[0].overlap?.after.reference?.where).toBe('第 3 行')
    expect(rows[0].overlap?.after.reference?.excerpt).toBe(phrase)
    expect(rows).toHaveLength(1)
  })
  it('同段自重不能用一处和自身匹配，连续片段以 12 字为界', () => {
    expect(run(phrase.slice(0, matchLength - 1), phrase).rows).toHaveLength(0)
    expect(run(phrase.slice(0, matchLength), phrase).comparison?.reference?.before).toBe(matchLength)
    expect(run('啊'.repeat(23)).comparison?.internal.before).toBe(0)
    expect(run('啊'.repeat(24)).comparison?.internal.before).toBe(12)
    expect(run(phrase + '，' + phrase + '。').comparison?.internal.before).toBe(phrase.length)
  })
  it('比对和三档规则共同避开引文、术语、链接、代码、公式及参考文献', () => {
    const text = ['“引用', phrase + '”', '《' + phrase + '》', 'https://example.org/abcdefghijklmnop',
      '$' + phrase + '$', '【' + phrase + '】', '> ' + phrase, '~~~', phrase, '~~~', '参考文献', phrase].join('\n')
    const { comparison, rows } = run(text, text + '\n' + phrase)
    expect(comparison?.internal.before).toBe(0)
    expect(comparison?.reference?.before).toBe(0)
    expect(rows).toEqual([])
    expect(run(phrase, phrase, { protectedTerms: [phrase.slice(4, 8)] }).comparison?.reference?.before).toBe(0)
    expect(run(phrase, '“' + phrase + '”').rows).toHaveLength(0)
  })
  it('只按用户最终导出的文本重算，包括保留原文和修改前文造成的差别', () => {
    const original = run(sample, sample)
    const count = '对大学生的阅读习惯进行了分析'.length
    expect(original.comparison?.reference).toEqual({ before: count, after: 0 })
    expect(run(sample, sample, {}, [0]).comparison?.reference?.after).toBe(count)
    expect(run(sample, sample, { versions: { 0: 'light' } }).comparison?.reference?.after).toBe(count)
    const result = run([phrase, phrase, sample].join('\n'), phrase, { edits: { 0: '第一项记录。', 2: phrase } })
    expect(result.rows[1].overlap?.after.internal).toBeUndefined()
    expect(result.rows[2].overlap?.after.internal?.where).toBe('第 2 行')
    expect(result.comparison?.internal).toEqual({ before: phrase.length, after: phrase.length })
    expect(result.comparison?.reference).toEqual({ before: phrase.length * 2, after: phrase.length * 2 })
  })
  it('对照材料限制明确，超长正文的局部覆盖要告知用户', () => {
    expect(() => run(phrase, '测'.repeat(referenceLimit + 1))).toThrow(/对照/)
    const result = run('测'.repeat(210000))
    expect(result.comparison?.limited).toBe(true)
    expect(result.warnings.join('')).toMatch(/比对/)
  })
  it('区分前后文，重复时推荐实测更少重合的可选写法，无需复制整份对照稿', () => {
    const result = run(sample + '\n' + sample, '仅供本机使用的对照稿含私密内容')
    expect(result.rows[1].recommended).toBe('deep')
    expect(result.rows[0].recommended).toBeUndefined()
    expect(JSON.stringify(result)).not.toContain('私密内容')
    const applied = run(sample + '\n' + sample, '', { versions: { 1: 'deep' } })
    expect(applied.comparison?.internal.after).toBeLessThan(result.comparison!.internal.after)
  })
  it('自动择句在输出前比较候选写法，手动指定、轻改和保留原文优先', () => {
    const src = sample + '\n' + sample
    const opts = { local: { level: 'standard' as const, auto: true } }
    const result = run(src, sample, opts)
    expect(result.rows[1].picked).toBe('deep')
    expect(result.rows[1].recommended).toBeUndefined()
    expect(result.comparison?.internal.after).toBe(0)
    expect(result.comparison?.reference?.after).toBe(0)
    const explicit = run(src, sample, { ...opts, versions: { 1: 'standard' } })
    expect(explicit.rows[1].recommended).toBe('deep')
    expect(explicit.comparison?.internal.after).toBeGreaterThan(0)
    expect(run(src, sample, { local: { level: 'light', auto: true } }).bytes).toEqual(enc.encode(src))
    expect(run(src, sample, opts, [0, 1]).bytes).toEqual(enc.encode(src))
  })
  it('工科 TeX 不比对命令、注释和公式；术语也对原规则生效', () => {
    const fragment = '\\section{' + phrase + '} $' + phrase + '$ % ' + phrase + '\r\n'
    const src = fragment + fragment + phrase + '\n' + phrase + '\n' + sample
    const result = rewriteTex(enc.encode(src), { ...defaults, local: { level: 'standard' }, protectedTerms: [sample] })
    expect(result.comparison?.internal.before).toBe(phrase.length)
    expect(result.rows[0].where).toBe('第 4 行')
    expect(new TextDecoder().decode(result.bytes)).toBe(src)
  })

  it('改动前文产生的新重合单列显示，不挪动其他段落的选择', () => {
    const src = [sample, phrase, sample].join('\n')
    const base = run(src)
    const edited = run(src, '', { edits: { 0: phrase, 1: '另一次调查。' } })
    expect(edited.rows.map(r => r.where)).toEqual(base.rows.map(r => r.where))
    expect(edited.comparison?.additional?.[0]).toEqual({
      where: '第 2 行', match: { where: '第 1 行', count: phrase.length, excerpt: phrase },
    })
    expect(new TextDecoder().decode(edited.bytes)).toBe([phrase, phrase, '另一次调查。'].join('\n'))
  })

  it('相邻重复句必须由用户决定，异文、读数、保护词或安全提示不提供删除建议', () => {
    const row = (s: string) => run(s + '。' + s + '。').rows[0]
    expect(withoutDuplicate(row(phrase), [])).toBe(phrase + '。')
    expect(withoutDuplicate(row(phrase), ['公交站点'])).toBeUndefined()
    expect(withoutDuplicate(row('关闭电源时必须确认所有线路已断开'), [])).toBeUndefined()
    expect(withoutDuplicate(row(phrase + '共 12 处'), [])).toBeUndefined()
    expect(withoutDuplicate(run(phrase + '。' + phrase + '有变化。').rows[0], [])).toBeUndefined()
    expect(run('“' + phrase + '。' + phrase + '。”').rows).toHaveLength(0)
  })

  it('保留原话优于重复替换时可以选择原句，不阻止作者换回标准版', () => {
    const plain = '本文对城市街区公交站点的空间布局进行了分析。'
    const revised = '本文分析了城市街区公交站点的空间布局。'
    const config = { local: { level: 'standard' as const, auto: true } }
    const result = run(revised + '\n' + plain, '', config)
    expect(result.rows.at(-1)?.picked).toBe('light')
    expect(new TextDecoder().decode(result.bytes)).toBe(revised + '\n' + plain)
    const chosen = run(revised + '\n' + plain, '', { ...config, versions: { 0: 'standard' } })
    expect(new TextDecoder().decode(chosen.bytes)).toBe(revised + '\n' + revised)
  })
})
