import { expect, it } from 'vitest'
import { buildPlan, checkReply, combineEdits, selectVersion } from './review'

const before = '总而言之，12 份记录仅覆盖工作日。'
const first = '12 份记录仅覆盖工作日。'
const second = '仅工作日有记录，共 12 份。'
const raw = '没有发送的上一段。\n' + before + '\n下一段未发送。'
const plan = buildPlan(raw, { start: raw.indexOf(before), end: raw.indexOf(before) + before.length }, 'fragment')
const policy = { ids: ['clear-endings'], mode: 'compare' as const }
const response = (after: string, alternative?: string) => JSON.stringify({
  summary: '存在套话', changes: [{ id: 'T1', before, after, alternative, skill: 'clear-endings', reason: '去掉套话' }],
  notes: [{ id: 'T1', detail: '核对样本量', skill: 'code-refactor' }],
})

it('同一处可以提供两种写法，独立核实后只采用指定的一种', () => {
  const { changes, notes } = checkReply(response(first,second), plan, 'paper', [], raw, policy)
  expect(changes).toHaveLength(1)
  expect(changes[0].skill).toBe('clear-endings')
  expect(changes[0].alternative?.after).toBe(second)
  const b = selectVersion(changes[0], 'alternative')
  expect(combineEdits(raw, [b], 'paper')).toBe(raw.replace(before, second))
  expect(combineEdits(raw, changes, 'paper')).toBe(raw.replace(before, first))
  expect(() => combineEdits(raw, [changes[0], b], 'paper')).toThrow()
  expect(notes[0].skill).toBeUndefined()
})
it('两版独立拦截阈值和事实变化，一个版本不通过不牵连另一版', () => {
  const bad = second.replace('12','16')
  const r = checkReply(response(bad,first), plan, 'paper', [], raw, policy).changes[0]
  expect(r.blocked).toBeTruthy()
  expect(combineEdits(raw, [selectVersion(r,'alternative')], 'paper')).toBe(raw.replace(before,first))
  const a = checkReply(response(first,bad), plan, 'paper', [], raw, policy).changes[0]
  expect(a.blocked).toBeFalsy()
  expect(a.alternative?.blocked).toBeTruthy()
  expect(() => combineEdits(raw, [selectVersion(a,'alternative')], 'paper')).toThrow()
})
it('只诊断时剔除改写，单版时不接受额外字段，重复的两版合并', () => {
  const result = checkReply(response(first,second), plan, 'paper', [], raw, { ...policy, mode: 'audit' })
  expect(result.changes).toEqual([])
  expect(result.notes[0].detail).toContain('核对')
  expect(result.rejected).toBe(1)
  for (const reply of [response(first), response(first,first), response(first, 'x'.repeat(5000))]) {
    const c = checkReply(reply, plan, 'paper', [], raw, policy).changes[0]
    expect(c.alternative).toBeUndefined()
    expect(() => selectVersion(c,'alternative')).toThrow()
  }
  expect(checkReply(response(first,second), plan, 'paper', [], raw).changes[0].alternative).toBeUndefined()
})
it('只启用注释减噪时不允许建议替换可执行源码', () => {
  const opts = { ids: ['lean-comments'], mode: 'single' as const }
  const code = 'let total = price // 价格合计'
  const p = buildPlan(code, { start:0,end:code.length }, 'full')
  function reply(part: string, after: string) {
    return checkReply(JSON.stringify({summary:'核对注释',changes:[{id:'T1',before:part,after,reason:'核对'}]}),p,'code',[],code,opts).changes[0].blocked
  }
  expect(reply('price','subtotal')).toBeTruthy()
  expect(reply('价格合计','含税合计')).toBeFalsy()
  expect(reply('价格合计','注释\nrun()')).toBeTruthy()
  expect(reply('// 价格合计','run()')).toBeTruthy()
})
