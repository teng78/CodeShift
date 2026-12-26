import { describe, expect, it } from 'vitest'
import { rewriteText } from '../humanities/text'
import { rewriteTex } from '../lab/tex'
import { defaults, polish, type Options } from '../lab/style'
import { paperDefaults } from '../paper/polish'
import { levels, type Level } from './types'

const paper: Options = { ...paperDefaults, local: { level: 'standard' } }
const deep: Options = { ...paper, local: { level: 'deep' } }
const sample = '本文采用问卷调查法，对大学生的阅读习惯进行了分析。'
const encoder = new TextEncoder()
function run(value: string, options = paper, excluded: number[] = []) {
  const result = rewriteText(encoder.encode(value), options, excluded)
  return { ...result, text: new TextDecoder().decode(result.bytes) }
}

describe('免 API 的分档改写', () => {
  it('同一段可保留原先的轻改规则、收紧方法句或改成对象开头', () => {
    const row = run(sample).rows[0]
    expect(row.after).toBe('本文用问卷调查法分析了大学生的阅读习惯。')
    expect(row.versions?.light.after).toBe(sample)
    expect(row.versions?.deep.after).toBe('分析大学生的阅读习惯时，本文采用了问卷调查法。')
    expect(run(sample, deep).text).toBe(row.versions?.deep.after)
    expect(run(sample, { ...paper, concise: false }).text).toBe(sample)
    expect(run(sample, paperDefaults).text).toBe(sample)
  })
  it.each([
    ['通过对访谈资料的分析可以发现，受访者的选择存在差异。', '分析访谈资料后可见，受访者的选择存在差异。'],
    ['本研究的主要目的是为了探讨空间分布特征。', '本研究主要探讨空间分布特征。'],
    ['本文在前人研究的基础上，对区域差异进行了系统的研究。', '本文基于前人研究，系统研究了区域差异。'],
    ['研究结果表明，在相同条件下，样本数量可能会对结果产生影响。', '研究结果表明，在相同条件下，样本数量可能会影响结果。'],
    ['从图 3 中可以清晰地看出，温度升高了 2.1 ℃[3]。', '由图 3 可见，温度升高了 2.1 ℃[3]。'],
    ['调查结果显示，在被调查的学生当中，有 28 人选择步行。', '调查结果显示，受访学生中，有 28 人选择步行。'],
    ['本研究通过实地走访的方式，对社区服务情况进行了调查。', '本研究通过实地走访调查了社区服务情况。'],
    ['本章首先对相关文献进行了梳理，然后对研究方法进行了介绍。', '本章先梳理了相关文献，再介绍了研究方法。'],
  ])('标准改写保留具体内容 %s', (source, expected) => {
    expect(run(source).text).toBe(expected)
  })
  it('按课程区分文本，保留个人经历、分工和步骤顺序', () => {
    const options = (course: Options['course']): Options => ({ ...deep, paper: false, course })
    const book = '在第二次阅读《故乡》的时候，我才注意到结尾的比喻。'
    expect(run(book, options('reading')).text).toBe('第二次读《故乡》时，我才注意到结尾的比喻。')
    expect(run(book).text).toBe(book)
    expect(run('在与社区居民进行深入交流的过程中，我们发现两条路线都要绕行。', options('practice')).text)
      .toBe('与社区居民深入交流时，我们发现两条路线都要绕行。')
    expect(run('这次党课使我对党员的责任有了更加深刻的认识。', options('party')).text)
      .toBe('这次党课让我更清楚地认识到党员的责任。')
    expect(run('实验过程中，我们首先利用数字万用表对电阻值进行测量，然后对所得数据进行记录。', { ...defaults, local: deep.local }).text)
      .toBe('先用数字万用表测量电阻值，再记录所得数据。')
  })
  it('重组连续主语和过长的操作链，不改变步骤的先后', () => {
    const source = '本研究首先对样本来源进行了说明。本研究随后对影响因素进行了分析。'
    expect(run(source, deep).text).toBe('本研究先说明了样本来源，随后分析了影响因素。')
    expect(run('本文分析了数据。我们随后描述了误差。', deep).text).toBe('本文分析了数据。我们随后描述了误差。')
    expect(run('本研究采用访谈法，分析了参与者的需求，结果表明，晚班工人更关注末班车的时间。', deep).text)
      .toBe('本研究用访谈法分析了参与者的需求。结果表明，晚班工人更关注末班车的时间。')
  })
  it('每次写入都按原文确定行号，手改、排除与不同档位可并存', () => {
    const src = [sample, sample, sample, sample].join('\r\n') + '\r\n'
    const versions: Record<number, Level> = { 0: 'light', 1: 'deep', 2: 'light' }
    const result = run(src, { ...paper, versions, edits: { 2: '我自行核对了这一段。' } }, [3])
    expect(result.rows.map(r => r.id)).toEqual([0, 1, 2, 3])
    expect(result.text).toBe([sample, run(sample, deep).text, '我自行核对了这一段。', sample, ''].join('\r\n'))
  })
  it.each(levels)('保留 %s 档的引文、书名、公式、术语、条件、参考文献及否定', level => {
    const protectedPhrase = '对目标群体进行了调查'
    const original = [
      '“' + sample + '”《' + sample + '》' + protectedPhrase + '。',
      '若不满足条件，则不能对这些样本进行分析。',
      '在 10 ℃ 条件下，A 组可能比 B 组低 2.5%[12-14]。',
      '如果环境发生变化，结果未必相同，结果表明，数据仍不足。',
      '本文未对相关数据进行分析，也没有对其他群体进行调查。',
      '公式 $' + sample + '$ 和 ' + '\\(' + sample + '\\)' + '。',
      '参考文献', sample,
    ].join('\n')
    expect(run(original, { ...paper, protectedTerms: [protectedPhrase], local: { level } }).text).toBe(original)
  })
  it('PDF 仅允许有字体支持且能放得下的版本', () => {
    const partial = polish(sample, paper, new Set(sample.replace('用', '')))
    expect(partial.after).toBe(sample)
    expect(partial.versions).toBeUndefined()
    const valid = polish(sample, paper, new Set(sample + '用'))
    expect(valid.after).toBe(run(sample).text)
    expect(valid.versions).toBeUndefined()
  })
  it('多行数学环境、引文和代码块均不可触碰，闭合后恢复校对', () => {
    for (const [open, close] of [['$$', '$$'], ['\\[', '\\]'], ['~~~', '~~~'], ['“', '”']]) {
      const input = [open, sample, sample, close, sample].join('\n')
      const output = run(input, deep)
      expect(output.text).toBe([open, sample, sample, close, run(sample, deep).text].join('\n'))
      expect(output.comparison?.internal.before).toBe(0)
    }
  })
  it.each([
    '本文采用问卷调查法，调查对象为在校学生。',
    '本文采用回归分析法，分析结果表明，差异并不显著。',
    '本研究采用实验法，对照组在同一时段完成测试。',
    '研究团队尝试提出了具有针对性的建议。',
    '若电压超过 5 V，立即断开开关，不得直接触碰电路。',
    '样本中有 4 名受访者未回答此项，比例仅根据有效回答计算。',
    '对照组的变化未达到统计学显著性水平（P > 0.05）。',
  ])('保留限定范围、对象和独立结果句 %s', source => {
    expect(run(source, deep).text).toBe(source)
  })
  it('TeX 分别合成各档改写，命令、数学、注释和原换行保持原样', () => {
    const src = sample + ' $x+y$ ' + sample + '  % ' + sample + '\r\n' + '\\section{参考文献}\r\n' + sample
    const result = rewriteTex(encoder.encode(src), { ...paper, versions: { 0: 'deep' } })
    const alt = run(sample, deep).text
    expect(new TextDecoder().decode(result.bytes)).toBe(alt + ' $x+y$ ' + alt + '  % ' + sample + '\r\n' + '\\section{参考文献}\r\n' + sample)
    expect(result.rows[0].versions?.light.after).toBe(src.split('\r')[0])
  })
})
