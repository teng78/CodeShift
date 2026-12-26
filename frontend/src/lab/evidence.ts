// Analyse a read-only view. Only original substrings are eligible for rewriting.
// Other actors are independent of the verb the author used. A device may
// split a line between person and action, so avoid requiring an exact verb.
const otherActor = /(?:对照组|实验组|另一组|第[一二三四五六七八九十\d]+组|[甲乙丙丁ABCD]组|同组同学|搭档|组员|老师|[他她]们?)(?!要求|规定|建议|标准|数据|结果|的)/u
const strongClaim = /充分证明|完美(?:符合|吻合|验证)|完全(?:一致|吻合|消除|正确)|绝对(?:可靠|准确|正确)|毫无误差|无可辩驳|必然是|误差(?:很小|极小|可忽略)|效果显著/gu

export function assertsCertainty(text: string) {
  for (const clause of text.split(/[。？！；，,：:\n]|(?:但是|然而|但|却)/u)) {
    for (const match of clause.matchAll(strongClaim)) {
      const prefix = clause.slice(0, match.index)
      if (!/(?:不|未|没有|并非|并无|难以|无法|不能|不足以|未能|未必)(?:[是很太再算够]|保证|确认|完全|直接|证明|表明|说明|认为|得出|代表|充分证明|充分说明|该|两者|电路|结果|测量结果|\s){0,6}$/u.test(prefix))
        return true
    }
  }
  return false
}

const units: Record<string, [string, number]> = {
  V: ['V', 1], mV: ['V', 1e-3], A: ['A', 1], mA: ['A', 1e-3], s: ['s', 1], ms: ['s', 1e-3],
  Hz: ['Hz', 1], kHz: ['Hz', 1e3], MHz: ['Hz', 1e6], Ω: ['Ω', 1], kΩ: ['Ω', 1e3],
  '℃': ['℃', 1], '°C': ['℃', 1], '%': ['%', 1],
  ns: ['s', 1e-9], GHz: ['Hz', 1e9], 'MΩ': ['Ω', 1e6], kV: ['V', 1e3],
}
for (const prefix of ['μ', 'µ', 'u']) {
  for (const unit of ['s', 'V', 'A']) units[prefix + unit] = [unit, 1e-6]
}
const value = String.raw`([+\-−]?\d{1,12}(?:\.\d{1,10})?)\s*(${Object.keys(units).join('|')})`
const trend = new RegExp(String.raw`(?:从|由)\s*${value}\s*(上升|升高|增加|增大|升|下降|降低|减少|减小|降)(?:到|至)\s*${value}(?![a-zA-Z0-9²³]|\s*(?:[/·±~～]|[+]/-))`, 'gu')
const number = (s: string) => Number(s.replace('−', '-'))

function directionWarnings(text: string) {
  const notes: string[] = []
  for (const m of text.matchAll(trend)) {
    const prefix = text.slice(Math.max(0, m.index - 48), m.index).split(/[，。；！？,\n]/u).at(-1)!
    if (/(?:没有|未|不|并非|不会|可能)\s*$|假设|假如|若|如果|例如|举例|设想/u.test(prefix)) continue
    const [, a, u, verb, b, v] = m
    if (units[u][0] !== units[v][0]) continue
    const from = number(a) * units[u][1], to = number(b) * units[v][1]
    if (Math.abs(to - from) <= 1e-10 * Math.max(Math.abs(to), Math.abs(from))) continue
    if ((to > from) === /[升增]/u.test(verb)) continue
    notes.push('读数与变化方向不符。' + b + ' ' + v + (to > from ? ' 高于 ' : ' 低于 ') + a + ' ' + u + '，请核对“' + verb + '”或原始读数。')
    if (notes.length === 5) break
  }
  return notes
}

// Require a direct inference, not just a successful simulation and a later
// hardware test in the same sentence. Keep hypothetical outcomes separate.
const simulation = /仿真(?:结果|波形|数据|测试)?\s*(?:(?:符合(?:设计)?预期|正确|正常|通过|成功|与(?:设计)?预期(?:相符|一致))\s*[，,]\s*(?:因此|所以|由此|因而|据此|这就|这也|这))?\s*(?:就能|可以|可|即可|已|就)?(?:充分|直接)?(?:确认|断定|认定|证明|表明|证实|说明|验证)了?\s*[，,]?\s*/giu
const hardwareResult = /^(?:该|本次|本|此)?(?:FPGA\s*)?(?:实物(?:电路|系统|样机)?|硬件(?:电路|系统)?|实板|上板|板级|电路板)(?:验证|测试|实验|功能)?(?:已经|已|全部|均|完全|了|都){0,3}(?:通过|成功|正确|(?:工作|运行)?正常)(?!与否|率|的(?:可能|概率)|吗|[？?])/iu

function infersHardware(text: string) {
  for (const claim of text.matchAll(simulation)) {
    const prefix = text.slice(Math.max(0, claim.index - 32), claim.index).split(/[。！？；\n]/u).at(-1)!
    if (/假设|假如|如果|若|不能|无法|并非|不足以|并不|未能|并未|不应|不代表|不能说|例如|举例/u.test(prefix)) continue
    if (hardwareResult.test(text.slice(claim.index + claim[0].length))) return true
  }
  return false
}

export function inspectLine(source: string, evidence: boolean) {
  const text = source.replace(/“[^“”]*”|「[^「」]*」|『[^『』]*』|‘[^‘’]*’|"[^"]*"|《[^《》]*》/gu, ' ')
  const shifts = /我们/u.test(text) && /我(?!们|国|方|校|省|院|市)/u.test(text)
  const notes = evidence ? directionWarnings(text) : []
  if (evidence && infersHardware(text))
    notes.push('仿真不能替代上板实测。请对照板卡操作和实际观察，区分仿真结果与预期现象。')
  return { keepSpeaker: otherActor.test(text) || shifts, notes }
}
export type LineContext = ReturnType<typeof inspectLine>

const pairs: Record<string, string> = { '“': '”', '‘': '’', '「': '」', '『': '』', '《': '》', '"': '"' }

// A formula, PDF text boundary or newline may interrupt a direct quotation.
export class QuoteGuard {
  private ends: string[] = []
  get open() { return this.ends.length > 0 }
  spansBoundary(text: string) {
    const continued = this.open
    for (const c of text) {
      if (c === this.ends.at(-1)) this.ends.pop()
      else if (pairs[c]) this.ends.push(pairs[c])
    }
    return continued || this.open
  }
}
