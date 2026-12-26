import { describe, expect, it } from 'vitest'
import { rewriteText } from '../humanities/text'
import type { Options } from '../lab/style'
import { paperDefaults } from '../paper/polish'
import type { Level } from './types'

function paper(source: string, level: Level = 'standard', extra: Partial<Options> = {}, skipped: number[] = []) {
  const result = rewriteText(new TextEncoder().encode(source),
    { ...paperDefaults, local: { level }, ...extra }, skipped)
  return { ...result, text: new TextDecoder().decode(result.bytes) }
}

describe('论文论述', () => {
  it.each([
    ['此外，公交系统还可以记录换乘时间。', '公交系统还可以记录换乘时间。'],
    ['在分析图像的过程中，研究者发现了噪点。', '在分析图像时，研究者发现了噪点。'],
    ['用户在使用平台时通常需要登录。', '用户使用平台时通常需要登录。'],
    ['通过对纳入的原始档案进行系统分析，本文考察两种策略的区别。', '通过系统分析纳入的原始档案，本文考察两种策略的区别。'],
    ['研究团队对观测结果进行了核对和补充。', '研究团队核对并补充了观测结果。'],
    ['该模型在交通调度中得到了广泛应用。', '该模型已广泛用于交通调度。'],
    ['这一工具的使用可以降低检索成本。', '使用这一工具可以降低检索成本。'],
    ['本研究的目标是检验误差来源。', '本研究旨在检验误差来源。'],
  ])('精简后保留研究方法和对象 %s', (input, output) => {
    expect(paper(input).text).toBe(output)
    expect(paper(input, 'light').text).toBe(input)
    expect(paper(input, 'deep', { concise: false }).text).toBe(input)
  })

  it.each([
    ['通过比较两组记录，研究人员可以判断峰值出现的时间。', '研究人员通过比较两组记录，可以判断峰值出现的时间。'],
    ['在整理笔记时，读者通常会标记页码。', '读者整理笔记时通常会标记页码。'],
    ['在车辆调度中，预测模型能够提供实时信息。', '预测模型在车辆调度中能够提供实时信息。'],
    ['预测模型在车辆调度中的应用引发了讨论。', '将预测模型用于车辆调度，引发了讨论。'],
    ['这项措施不仅缩短了等待时间，还降低了调度成本。', '这项措施既缩短了等待时间，也降低了调度成本。'],
    ['本文通过实地观察和访谈，旨在分析路径选择。', '本文旨在通过实地观察和访谈分析路径选择。'],
  ])('仅深度档移动完整成分 %s', (input, output) => {
    expect(paper(input).text).toBe(input)
    expect(paper(input, 'deep').text).toBe(output)
  })

  it.each([
    '要为教师和学生在使用软件时提供必要的帮助。',
    '我们鼓励读者在分析材料时提出不同看法。',
    '这项措施不仅缩短了等待时间，还可能降低调度成本。',
    '这项措施不仅降低了能耗，还减少了未经授权的操作。',
    '本研究的主要目标是分析城市公交线路分布。',
    '在车辆调度中，预测模型可能影响路线选择。',
    '如果预测模型在车辆调度中的应用引发了讨论，请注明场景。',
    '通过观察两组记录，研究者未能确认误差来源。',
    '此外，研究人员还原了原始录音。',
    '同时，老师还可以核对记录。',
    '“该模型在交通调度中得到了广泛应用。”',
    '在整理笔记时，读者通常会标记页码[17]。',
    '小组按照这一工具的使用说明书校验设备。',
    '我发现该系统在研究中得到了广泛应用。',
  ])('保留嵌套成分、条件和限定 %s', source => {
    expect(paper(source, 'deep').text).toBe(source)
  })
  it('服从精简开关、保护词和模块选择', () => {
    const input = '此外，该模型还可以用于预测。'
    expect(paper(input, 'standard', { filler: false }).text).toBe(input)
    expect(paper(input, 'deep', { protectedTerms: ['此外'] }).text).toBe(input)
    expect(paper(input, 'deep', { paper: false, course: 'reading' }).text).toBe(input)
  })
})

describe('论文高频句式', () => {
  const lines = ['此外，记录很短。', '此外，样本有限。', '此外，设备还可以计时。']
  const sample = lines.join('\n')
  it('在较短的句子中按句统计，列出采用版本的位置', () => {
    const result = paper(sample)
    expect(result.comparison?.patterns).toEqual([
      { label: '句首“此外”', before: 3, after: 2, locations: ['第 1 行', '第 2 行'] },
    ])
    expect(paper(sample, 'standard', {}, [0]).comparison?.patterns?.[0].after).toBe(3)
  })
  it('不重复统计候选，不计对照稿、引文、跨段引文、保护词和参考文献', () => {
    const original = sample + '\n“' + sample + '”\n参考文献\n' + sample
    const local = { level: 'standard' as const, auto: true, reference: sample }
    const result = paper(original, 'standard', { local })
    expect(result.comparison?.patterns?.[0]).toMatchObject({ before: 3, after: 2 })
    expect(paper(sample, 'standard', { protectedTerms: ['此外'] }).comparison?.patterns).toBeUndefined()
    expect(paper(sample, 'standard', { evidence: false }).comparison?.patterns).toBeUndefined()
    expect(paper(sample, 'standard', { paper: false, course: 'reading' }).comparison?.patterns).toBeUndefined()
  })
  it('同段多句，只有一个定位，同类并列按句计数', () => {
    const s = '设备不仅缩短了等待时间，还减少了能源消耗。'
    expect(paper(s.repeat(3), 'deep').comparison?.patterns).toEqual([
      { label: '不仅……还 / 也 / 而且……', before: 3, after: 0, locations: [] },
    ])
    expect(paper(lines.join('')).comparison?.patterns?.[0].locations).toEqual(['第 1 行'])
  })
})
