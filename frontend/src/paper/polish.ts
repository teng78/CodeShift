import { withVersions } from '../local/revision'
import { restore } from '../local/shield'
import type { Change, Options } from '../lab/style'

export const paperDefaults: Options = {
  course: 'general',
  paper: true,
  direct: true,
  person: 'keep',
  filler: true,
  concise: true,
  evidence: true,
}

export const examplePaper = [
  '需要特别说明的是，本文主要关注的是 2021—2023 年间 12 个街区的通行时间[1]。',
  '值得注意的是，改造后，工作日的平均通行时间从 18.4 分钟降至 16.9 分钟。',
  '这一结果可能在一定程度上表明，增设出入口与通行时间缩短有关。',
  '本文并不试图解释所有街区的出行差异。样本仅覆盖工作日，不能据此推断周末的通行情况。',
  '两项指标的相关性充分证明了改造是通行时间缩短的唯一原因。',
  '本文采用问卷调查法，对居民在街区内的出行习惯进行了分析。',
  '本文采用访谈法，对居民在街区内的出行习惯进行了分析。',
].join('\n')

// Adapted from anti-defensive-writing and Academic-Humanizer. Run only on
// unquoted prose after masking user terms, references and book titles.
function assertsStrongClaim(text: string) {
  for (const clause of text.split(/[。！？；，,\n]|(?:然而|但是|不过|而是|却)/u)) {
    const claim = clause.search(/充分证明|必然导致|唯一原因|完全证实|适用于所有|排除了所有/u)
    if (claim < 0) continue
    const prefix = clause.slice(Math.max(0, claim - 32), claim)
    if (!/(?:无法|难以|不能|不足以|未能|并未|并非|不是|未必|没有|不一定|不意味着|不代表|不可|不构成|尚未|不适合)/u.test(prefix))
      return true
  }
  return false
}

export function polishPaper(
  before: string,
  masked: string,
  spans: string[],
  options: Options,
  glyphs?: Set<string>
): Change {
  let draft = masked
  const reasons = new Set<string>(),
    notes = new Set<string>()
  const edit = (rule: RegExp, replacement: string, why: string) => {
    const next = draft.replace(rule, replacement)
    if (!next.trim() || next === draft) return
    if (glyphs && [...next].some(c => !/[\s\uE000\uE001]/u.test(c) && !glyphs.has(c))) {
      notes.add('原 PDF 字体缺少所需字形，这一处保留原文。')
      return
    }
    reasons.add(why)
    draft = next
  }
  if (options.direct) {
    edit(
      /(^\s*|[。！？]\s*)(?:需要特别说明的是|需要事先声明的是|首先需要澄清的是|这里需要说明的是|有必要在此说明的是)[，,：:]\s*(?=[\u3400-\u9fffA-Za-z0-9])/gu,
      '$1',
      '精简辩解'
    )
    edit(/可能在一定程度上(表明|意味着|反映)/gu, '可能$1', '合并重复限定')
    edit(/或许有可能(?=说明|表明|意味着|反映)/gu, '可能', '合并重复限定')
    if (
      /(本文|本研究|我们|笔者)(?:并)?(?:不试图|无意|不打算|不声称|不主张|不旨在)|(?:这|上述结果)并不意味着/u.test(
        masked
      )
    )
      notes.add('先写研究对象和适用范围。若这句话限制了结论的适用条件，请保留它。')
    if (/(?:本文|本研究|我们|笔者)(?:并非|并不是|不是|无意)(?:要|想|为了|试图)?(?:否认|否定|质疑|贬低|推翻|排斥|反驳)[^。！？；]{1,64}而是/u.test(masked))
      notes.add('先写“而是”后的研究主张。前半句若只在预先辩解，可以省去。若涉及真实分歧或范围，请保留。')
  }
  if (options.filler) {
    edit(
      /(^\s*|[。！？]\s*)(?:值得注意的是|值得一提的是|众所周知|不难发现|总的来说|综上所述|毋庸置疑的是)[，,：:]\s*(?=[\u3400-\u9fffA-Za-z0-9])/gu,
      '$1',
      '删去空泛开场'
    )
    if (
      /具有(?:极为|十分|非常)?重要(?:的现实|的理论|的研究|的实践)?意义|填补了.{0,14}空白|提供了.{0,12}全新视角|为.{0,16}奠定了坚实基础/u.test(
        masked
      )
    )
      notes.add('写清哪项发现改变了已有认识，或指出能支持这句话的图表和结果。')
  }
  if (options.concise) {
    edit(/(本文|本研究|本节)(?:所)?主要关注的是(?![ \t]*不是)(?=[^\s，。！？]|[ \t]+[^\s，。！？])/gu, '$1主要关注', '精简学术句式')
    edit(/(本文|本研究|本节)所采用的(?:研究)?方法为/gu, '$1采用的方法是', '精简学术句式')
    edit(/(本文|本研究|本节)的主要目的是为了/gu, '$1的主要目的是', '精简学术句式')
    edit(
      /对(上述数据|样本数据|研究结果|模型参数|实验结果)进行了(分析|比较|评估|检验)(?=[，。；]|$)/gu,
      '$2了$1',
      '动词前置'
    )
  }
  if (options.evidence) {
    if (assertsStrongClaim(masked))
      notes.add(
        /相关|观察|横断面|问卷|回归|调查/u.test(masked)
          ? '相关性并不足以确定因果关系。请核对研究设计、混杂因素与替代解释。'
          : '核对结论强度。原始证据是否足以支持“唯一”“所有”或确定性的判断？'
      )
    if (
      /据(?:有关|相关)?(?:研究|文献|统计|调查|数据)(?:显示|表明)|已有大量研究表明/u.test(masked) &&
      !/[\uE000\uE001]/u.test(masked)
    )
      notes.add('请核对这项判断的具体出处。这里只提示缺少的依据，不会代填作者、年份或文献。')
    if (/[\u3400-\u9fff]{2}[^。！？\n]{88,}/u.test(masked))
      notes.add('这句话较长。可以把研究条件、发现与解释分开写，并确认限定语仍对应原结论。')
  }
  const after = restore(draft, spans)
  const change = { before, after, people: 0, reasons: [...reasons], notes: [...notes] }
  return withVersions(change, draft, spans, options, glyphs)
}
