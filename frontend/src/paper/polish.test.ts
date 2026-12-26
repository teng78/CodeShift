import { describe, expect, it } from 'vitest'
import { defaults } from '../lab/style'
import { rewriteText } from '../humanities/text'
import { rewriteTex } from '../lab/tex'
import { paperDefaults } from './polish'

const enc = new TextEncoder(),
  dec = new TextDecoder()
function review(text: string, options = {}, excluded: number[] = []) {
  const out = rewriteText(enc.encode(text), { ...defaults, ...paperDefaults, ...options }, excluded)
  return { ...out, text: dec.decode(out.bytes) }
}

describe('论文规则', () => {
  it('按功能精简引导语和重复的犹豫，保留适用范围、数值与引文，可撤销', () => {
    const before =
      '需要特别说明的是，本文主要关注的是 2021—2023 年的 12 个样本[3]。\r\n结果可能在一定程度上表明，温度与电流有关。'
    const result = review(before)
    expect(result.text).toBe('本文主要关注 2021—2023 年的 12 个样本[3]。\r\n结果可能表明，温度与电流有关。')
    expect(result.rows.map(r => r.where)).toEqual(['第 1 行', '第 2 行'])
    expect(review(before, {}, [0, 1]).text).toBe(before)
    expect(review(result.text).text).toBe(result.text)
  })

  it('仅提示研究范围、因果风险与泛化，不删除真实限制', () => {
    const text =
      '本文并不试图解释所有地区的差异。\n本研究为横断面调查，不能据此推断因果关系。\n这两项指标存在相关性，这充分证明湿度导致噪声。'
    const out = review(text)
    expect(out.text).toBe(text)
    expect(out.rows.flatMap(r => r.notes).join()).toMatch(/范围/)
    expect(out.rows.flatMap(r => r.notes).join()).toMatch(/因果/)
    expect(out.rows.map(r => r.where)).not.toContain('第 2 行')
  })

  it('保护跨行引文、书名、数字、保护词与参考文献', () => {
    const text =
      '“值得注意的是，\n需要特别说明的是，可能在一定程度上表明。”\n本文主要关注的是《研究方法》中的 0.3 mg/L。\n参考文献\n值得注意的是，原文不动。'
    expect(review(text, { protectedTerms: ['本文主要关注的是'] }).text).toBe(text)
  })

  it('兼容 TeX，跳过公式、命令与引文标记', () => {
    const tex = '\\begin{document}\n需要特别说明的是，结果为 $x_1=4.98$，见\\cite{test01}。\n\\end{document}'
    const out = rewriteTex(enc.encode(tex), { ...defaults, ...paperDefaults })
    expect(dec.decode(out.bytes)).toBe(tex.replace('需要特别说明的是，', ''))
  })
  it('关闭规则时原字节不动', () => {
    const text = '值得注意的是，本文主要关注的是样本内误差。'
    expect(review(text, { filler: false, concise: false, direct: false, evidence: false }).text).toBe(text)
  })
  it('论文中实质性的概念辨析不改写，明确否定的强结论不报警', () => {
    const text = '这项相关性不能证明通行改善是改造的唯一原因。\n差异并不意味着该方法适用于所有街区。\n本文主要关注的是不是样本偏差？'
    const out = review(text)
    expect(out.text).toBe(text)
    expect(out.rows.flatMap(r => r.notes).join()).not.toMatch(/相关性并不足以|核对结论强度/)
  })
  it('提请核对预防性辩解和后续主张，保留概念对比和真实范围', () => {
    const text = '本文并非要否认已有研究的价值，而是考察样本选择的影响。'
    const out = review(text)
    expect(out.text).toBe(text)
    expect(out.rows.flatMap(r => r.notes).join()).toMatch(/辩解|主张/)
    expect(review('该指标并非增长率，而是同比增量。').rows).toEqual([])
    expect(review(text, { direct: false }).rows).toEqual([])
  })
})
