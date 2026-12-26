import type { Course } from '../humanities/prose'
import { commentSignal } from './comments'
import { defaultSkills, skillsFor, type Area } from './skills'

export type Signal = { id: string; reason: string; excerpt: string; start: number; end: number }
export type Advice = { signals: Signal[]; ids: string[]; reasons: Record<string, string> }

export { voiceProfile } from './voice'

// Match cues in the target only. Context, other files and voice samples cannot
// influence automatic routing. This is a local style checklist, not a classifier.
const cues: [string, RegExp, string][] = [
  ['abstract-focus', /(?:^|\n)\s*(?:摘\s*要|引言|绪论|关键词|abstract\b)|随着[^。！？\n]{1,24}不断发展/iu, '可从具体问题开篇，检查摘要或引言的铺垫'],
  ['experiment-comparison', /消融(?:实验|分析)?|基线(?:模型|方法|算法)?|相比(?:于)?对照组|对比实验|ablation|baseline/iu, '涉及方法比较，核对基线和指标方向'],
  ['figure-reading', /(?:如|见|由)?[图表]\s*[一二三四五六七八九十\d]+(?:[.-]\d+)?|误差棒|横坐标|纵坐标|置信区间|波形图|(?:fig(?:ure)?\.?|table)\s*\d+/iu, '有图表引用或统计标记，核对图号与单位'],
  ['interview-voice', /受访(?:人|者)|访谈(?:记录|对象)?|问卷调查|位同学说|一致认为/u, '涉及访谈或群体判断，区分个人与集体意见'],
  ['literature-synthesis', /(?:国内外|现有|既有|以往|相关)研究|相关工作|文献综述|填补了?[^，。！？\n]{0,18}空白|首次提出/u, '出现研究脉络或创新主张，核对实际差异'],
  ['reproducible-methods', /实验(?:步骤|装置|条件|方法)|采样(?:率|频率|周期)|量程|示波器|对照组|控制变量|重复测量|超参数/u, '方法描述包含操作条件，检查复现信息'],
  ['scientific-review', /(?:仿真|上板|实测|充分证明|唯一原因|相关性|显著性|因果关系|必然导致|适用于所有)/u, '有实验或因果判断，核对证据与限定'],
  ['anti-defensive-writing', /需要(?:特别|事先)?(?:声明|说明|澄清)的是|(?:本文|本研究|笔者|我们)(?:并非|并不|无意)|可能在一定程度上|需要强调的是/u, '区分冗余辩解与真实研究边界'],
  ['attribution', /(?:有人|学者|有研究|大量研究|作者)(?:认为|指出|表明|显示|强调)|据(?:有关|相关)?(?:统计|研究|文献)|\[\d+(?:[-,，–]\s*\d+)*\]|\\cite\{[^}]{1,64}\}/u, '有引用或转述，检查观点归属'],
  ['sentence-rhythm', /首先[，,]?.{0,150}其次|一方面.{0,130}另一方面|不仅.{1,48}(?:而且|更是|还)|第一[，、].{0,130}第二[，、]/u, '有连续列举，核对句子之间的关系'],
  ['natural-chinese', /实现了?对于?|对于[^，。\n]{1,22}的(?:分析|应用|使用)|在[^，。\n]{2,20}的基础之上|被认为是|扮演着|进行(?:了)?(?:相关的|有效的|深入的)|通过[^，。\n]{1,22}的方式/u, '动作被长修饰语包住，可尝试理顺语序'],
  ['clear-endings', /总而言之|综上所述|由此可见|总体而言|总的来说|受益匪浅|获益良多|意义重大|具有重要[^，。]{0,10}意义/u, '可能有重复总结，检查末句有无新增信息'],
  ['humanizer-zh', /我(?:深刻|更加|充分)(?:地)?(?:理解|意识到|认识到|体会到)|深受启发|收获满满/u, '感想较概括，看看前文有没有具体细节'],
  ['academic-humanizer', /本文主要关注的是|研究目的(?:在于|是为了)|可以清晰地看出|在此基础之上/u, '可把研究动作写得更直接'],
]

function masked(text: string, terms: string[]) {
  const blank = (part: string) => '\0'.repeat(part.length)
  let result = text.replace(/“[^”]*”|‘[^’]*’|「[^」]*」|『[^』]*』|《[^》]*》|"[^"\n]*"|\$[^$\n]*\$|https?:\/\/[^\s，。]+/gu, blank)
  for (const term of terms) if (term) result = result.replaceAll(term, blank(term))
  return result
}

export function recommend(area: Area, target: string, course?: Course, terms: string[] = [], filename?: string): Advice {
  const allowed = new Set(skillsFor(area).map(s => s.id))
  const ids = defaultSkills(area)
  const reasons: Record<string, string> = {}
  const signals: Signal[] = []
  if (area === 'humanities' && course === 'practice') reasons['interview-voice'] = '社会实践课程适合核对访谈归属'
  if (area === 'humanities' && course === 'reading') reasons.attribution = '读书报告需要区分原著与读者理解'
  // Large requests must be narrowed before they can be previewed.
  const text = target.length > 80000 ? '' : area === 'code' ? target : masked(target, terms)
  if (area === 'code') {
    const signal = commentSignal(text, filename)
    if (signal) {
      reasons[signal.id] = signal.reason
      signals.push(signal)
    }
  }
  for (const [id, pattern, reason] of cues) {
    if (!allowed.has(id)) continue
    const match = pattern.exec(text)
    if (!match || match[0].includes('\0')) continue
    const end = match.index + match[0].length
    const start = match.index + match[0].length - match[0].trimStart().length
    signals.push({ id, reason, start, end, excerpt: target.slice(start, end) })
    reasons[id] = reason
  }
  for (const id of Object.keys(reasons)) {
    if (ids.length < 4 && !ids.includes(id)) ids.push(id)
  }
  return { ids, signals, reasons }
}
