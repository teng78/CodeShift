import { describe, expect, it } from 'vitest'
import { defaultSkills, buildSystem, skills } from './skills'
import { buildPlan, checkReply, combineEdits, firstSelection, type Scope } from './review'

const sample =
  '机密开头\n访谈共 12 人。\n其中 9 人赞成。\n总而言之，结果可能变化[2]。\n生活费 37 元。\n不应发出的材料A\n不应发出的材料B'
const focus = '总而言之，结果可能变化[2]。'
const first = sample.indexOf(focus)
const plan = (scope: Scope) => buildPlan(sample, { start: first, end: first + focus.length }, scope)
const valid = { id: 'T1', before: focus, after: '结果可能变化[2]。', reason: '精简开场' }
const reply = (changes: unknown[]) => JSON.stringify({ summary: '发现一处', changes, notes: [] })

describe('用户控制的范围和技能', () => {
  it('按规则定位到原稿或修改稿的具体段落，遇到重复或失效文本禁止猜选', () => {
    for (const text of ['前文\n同一句\n同一句', '正文已被作者改过']) {
      const range = firstSelection(text, 'paper', '同一句')
      expect(() => buildPlan(text, range, 'fragment')).toThrow(/选/)
    }
    const range = firstSelection(sample, 'paper', focus)
    expect(buildPlan(sample, range, 'fragment').blocks[0].text).toBe(focus)
  })
  it('片段不带上下文，不发送其他位置的保护词；关联范围有界，全文不丢字', () => {
    const narrow = plan('fragment')
    expect(JSON.parse(narrow.content).blocks).toEqual([{ id: 'T1', text: focus }])
    expect(narrow.content).not.toMatch(/机密|访谈|生活费/)
    const joined = plan('context')
    expect(joined.content).toContain('其中 9 人')
    expect(joined.content).not.toContain('材料B')
    expect(joined.content).toContain('C1')
    expect(
      plan('full')
        .blocks.map(b => b.text)
        .join('')
    ).toBe(sample)
    expect(() => buildPlan('字'.repeat(81000), { start: 0, end: 2 }, 'full')).toThrow(/过长/)
    expect(() => buildPlan(sample, { start: 0, end: 0 }, 'fragment')).toThrow(/选/)
  })
  it('中文长段和行结束符无损分块，不把完整文件伪装成片段', () => {
    const paragraphs = 'a\r\n' + '汉'.repeat(1750) + '。' + 'a😀b\n'.repeat(90)
    const p = buildPlan(paragraphs, { start: 0, end: 8 }, 'full')
    expect(p.blocks.map(b => b.text).join('')).toBe(paragraphs)
    expect(p.blocks.every(b => b.id.startsWith('T') && b.text.length <= 1200)).toBe(true)
  })
  it('五份技能内容实际进入对应工作区的系统提示，可独立选择', () => {
    expect(skills.length).toBeGreaterThanOrEqual(5)
    for (const kind of ['code', 'lab', 'humanities', 'paper'] as const) {
      const sys = buildSystem(kind, defaultSkills(kind))
      expect(sys).toContain('T1')
      for (const k of defaultSkills(kind)) expect(sys).toContain(skills.find(s => s.id === k)!.instruction)
    }
    expect(buildSystem('paper', ['anti-defensive-writing'])).toContain('研究限制')
    expect(buildSystem('paper', ['anti-defensive-writing'])).not.toContain('执行顺序')
    expect(() => buildSystem('code', ['humanizer-zh'])).toThrow()
  })
})
describe('模型建议由原文定位，逐条把关', () => {
  it('仅勾选后生成修改，未选文本不改变', () => {
    const r = checkReply(reply([valid]), plan('fragment'), 'paper', [])
    expect(r.changes[0].blocked).toBeFalsy()
    expect(combineEdits(sample, [])).toBe(sample)
    expect(combineEdits(sample, r.changes)).toBe(sample.replace(focus, valid.after))
    expect(() => combineEdits('原文已变化', r.changes)).toThrow()
  })
  it.each(['结果可能变化[3]。', '结果变化[2]。', '结果可能变化[2]，p=0.01。', '结果不可能变化[2]。'])(
    '保护数字、否定与限定 %s',
    after => {
      const changes = checkReply(reply([{ ...valid, after }]), plan('context'), 'paper', []).changes
      expect(changes[0].blocked).toBeTruthy()
      expect(() => combineEdits(sample, changes)).toThrow()
    }
  )
  it('不允许把关联文字当修改对象，也不能虚构、重叠或替换不唯一的原句', () => {
    const result = checkReply(
      reply([{ ...valid, id: 'C1' }, { ...valid, before: '原稿中不存在' }, valid, valid]),
      plan('context'),
      'paper',
      []
    )
    expect(result.changes.filter(c => !c.blocked)).toHaveLength(1)
    expect(result.rejected).toBe(3)
    const p = buildPlan('重复重复', { start: 0, end: 4 }, 'full')
    expect(checkReply(reply([{ ...valid, before: '重复', after: '一次' }]), p, 'paper', []).rejected).toBe(1)
  })
  it('保护引文、单位、公式、术语及从未返回给模型的原文', () => {
    for (const [before, after] of [
      ['由“记录”得出', '由“资料”得出'],
      ['读数为 15 mV', '读数为 15 V'],
      ['这是 $a+b$', '这是 $a-b$'],
      ['我们使用声学阵列', '我们使用阵列'],
      ['见\\cite{AB}', '见\\cite{AC}'],
    ]) {
      const p = buildPlan(before, { start: 0, end: 1 }, 'full')
      expect(checkReply(reply([{ ...valid, before, after }]), p, 'paper', ['声学阵列']).changes[0].blocked).toBeTruthy()
    }
  })
  it.each([
    ['观察期为 6 周。', '观察期为 6 天。'],
    ['电压为 8 毫伏。', '电压为 8 伏。'],
    ['浓度为 5 mg/L。', '浓度为 5 mg/mL。'],
    ['p < 0.05，记录见附表。', 'p > 0.05，记录见附表。'],
    ['测量值为 4.2 ± 0.3。', '测量值为 4.2 至 0.3。'],
    ['样本仅覆盖工作日。', '样本覆盖工作日。'],
    ['表现为上升趋势。', '表现为下降趋势。'],
  ])('即使数字没变也要保护原句的量纲、比较符和限定 %s', (before, after) => {
    const p = buildPlan(before, { start: 0, end: before.length }, 'full')
    const [suggestion] = checkReply(reply([{ ...valid, before, after }]), p, 'paper', [], before).changes
    expect(suggestion.blocked).toBeTruthy()
    expect(() => combineEdits(before, [{ ...suggestion, blocked: '' }], 'paper')).toThrow(/保护/)
  })
  it('只选中中文单位时也在本机核对读数，精简开场仍可使用', () => {
    const text = '值得注意的是，观察期为 6 周，p < 0.05。'
    const start = text.indexOf('周')
    const narrow = buildPlan(text, { start, end: start + 1 }, 'fragment')
    expect(narrow.content).not.toContain('6')
    expect(checkReply(reply([{ ...valid, before: '周', after: '天' }]), narrow, 'lab', [], text).changes[0].blocked)
      .toMatch(/单位/)
    const full = buildPlan(text, { start: 0, end: text.length }, 'full')
    const after = '观察期为 6 周，p < 0.05。'
    const r = checkReply(reply([{ ...valid, before: text, after }]), full, 'paper', [], text)
    expect(combineEdits(text, r.changes, 'paper')).toBe(after)
  })
  it('代码只允许对可定位的原片段提出建议，不能执行返回内容', () => {
    const text = 'const n = 9'
    const p = buildPlan(text, { start: 0, end: text.length }, 'full')
    const r = checkReply(reply([{ ...valid, before: text, after: 'const n = 10' }]), p, 'code', [])
    expect(r.changes[0].blocked).toBeTruthy()
    expect(() => checkReply('<script>invalid</script>', p, 'code', [])).toThrow(/格式/)
  })
  it('只选中引文或术语的一部分时，结合本机完整文稿阻止越界编辑', () => {
    for (const whole of ['据“研究对象”可知', '使用研究对象的记录', '见\\cite{研究对象}']) {
      const start = whole.indexOf('研究')
      const narrow = buildPlan(whole, { start, end: start + 2 }, 'fragment')
      const terms = whole.startsWith('使用') ? ['研究对象'] : []
      const raw = reply([{ ...valid, before: '研究', after: '分析' }])
      const changes = checkReply(raw, narrow, 'paper', terms, whole).changes
      expect(changes[0].blocked).toBeTruthy()
      expect(narrow.content).not.toContain('对象')
      expect(() => combineEdits(whole, [{ ...changes[0], blocked: '' }], 'paper', terms)).toThrow(/核对|保护/)
    }
  })
})
