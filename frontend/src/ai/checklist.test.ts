import { expect, it } from 'vitest'
import { checklist, type Answer } from './checklist'

const result: Answer = {
  summary: '请核对实验条件。', duration: 8002, mode: 'compare', scope: 'context',
  ids: ['scientific-review', 'figure-reading'], target: {start: 12, end: 40},
  targets: [{id: 'T1', text: '由图 2 读出振幅 2 V。', offset: 12}],
  notes: [{id: 'T1', detail: '横坐标单位未给出。', skill: 'figure-reading'}],
  changes: [{
    id: 'T1', skill: 'scientific-review', before: '读出振幅 2 V', after: '振幅为 2 V',
    offset: 20, reason: '理顺语序', blocked: '', alternative: { after: '振幅为 7 V', blocked: '数字或单位有变化' },
  }],
  rejected: 0,
}

it('清单标记技能、选项与保护依据，不混入被拦截的版本', () => {
  const text = checklist('lab', result, new Map([[0,'after']]))
  expect(text).toContain('工科报告 · 双版对照 · 关联上下文 · 耗时 00:08')
  expect(text).toContain('□ T1 · 图表与结果解读')
  expect(text).toContain('T1 · 实验与证据核对 · 已选修改')
  expect(text).toContain('轻改（已选）　振幅为 2 V')
  expect(text).toContain('重写　已保护，数字或单位有变化')
  expect(text).not.toContain('7 V')
  expect(checklist('lab', result, new Map())).toContain('保留原文')
})

it('只诊断清单保留摘录和核对项，不附整段长文或只读上下文', () => {
  const targets = [{id:'T1', text:'由图 2 读出振幅 2 V。'.repeat(40) + '末尾私有文字', offset: 12}]
  const text = checklist('lab', {...result, mode: 'audit', changes: [], targets}, new Map())
  expect(text).toContain('只诊断')
  expect(text).toContain('横坐标单位未给出')
  expect(text).not.toContain('末尾私有文字')
  expect(text).not.toContain('逐项建议')
})
