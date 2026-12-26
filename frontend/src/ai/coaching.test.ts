import { describe, expect, it } from 'vitest'
import notice from '../../public/skills-NOTICE.txt?raw'
import guide from '../../../docs/AI.md?raw'
import { skills, areas, buildSystem, defaultSkills, skillsFor, type Area } from './skills'
import { recommend, voiceProfile } from './coaching'

describe('内置技能与工作区一致', () => {
  it('技能总览、使用指南和实际请求中的工作区分工一致，全部勾选也在接口预算内', () => {
    const groups = Object.keys(areas) as Area[]
    expect(groups.map(a => skillsFor(a).length)).toEqual([2,10,8,13])
    for (const s of skills) {
      const row = groups.map(area => !s.areas.includes(area) ? '—' : s.primary.includes(area) ? '默认'
        : s.id === 'personal-voice' ? '手动' : '按需').join(' | ')
      expect(guide).toContain('| [' + s.title + '](' + s.source + ') | ' + row + ' |')
    }
    for (const a of groups) {
      const ids = skillsFor(a).map(s => s.id)
      const system = buildSystem(a, ids, { mode: a === 'code' ? 'single' : 'compare',
        voice: '以中等长度句子为主，适度分句，少用第一人称' })
      expect(system.length).toBeLessThanOrEqual(12000)
      expect(system.match(/skill=/g)).toHaveLength(ids.length)
    }
  })
  it('每个技能都是随应用发布的固定版本，来源和许可可以当场核对', () => {
    expect(new Set(skills.map(s => s.id)).size).toBe(17)
    expect(skills).toHaveLength(17)
    for (const s of skills) {
      expect(s.source).toMatch(/^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[a-f0-9]{40}\/.*SKILL\.md$/)
      expect(notice).toContain(s.source)
      expect(s.instruction.length).toBeGreaterThan(95)
      expect(s.areas.length).toBeGreaterThan(0)
      for (const a of Object.keys(areas) as Area[]) {
        if (s.areas.includes(a)) {
          expect(skillsFor(a)).toContain(s)
          if (s.id !== 'personal-voice') expect(buildSystem(a, [s.id])).toContain(s.instruction)
        } else expect(() => buildSystem(a, [s.id])).toThrow()
      }
    }
  })
  it('按场景确定默认规则，正文技能不能进代码模块，课程类型只在文科生效', () => {
    expect(skillsFor('code').map(x => x.id).sort()).toEqual(['code-refactor', 'lean-comments'])
    expect(defaultSkills('paper')).toContain('anti-defensive-writing')
    expect(defaultSkills('humanities')).toContain('humanizer-zh')
    expect(defaultSkills('lab')).toContain('scientific-review')
    expect(buildSystem('humanities', ['humanizer-zh'], { course: 'reading' })).toContain('阅读')
    expect(buildSystem('paper', ['academic-humanizer'], { course: 'practice' })).not.toContain('社会实践')
  })
  it.each([
    ['code', '// 初始化总数\nlet total = 0;', 'lean-comments'],
    ['lab', '如图 3 所示，总体曲线的误差棒很短。', 'figure-reading'],
    ['lab', '实验步骤中，设置采样频率和示波器的量程。', 'reproducible-methods'],
    ['lab', '和基线模型相比，消融实验显示性能提升。', 'experiment-comparison'],
    ['paper', '摘要：随着技术的不断发展，研究者开始关注该问题。', 'abstract-focus'],
    ['paper', '现有研究在材料选择上存在分歧，本文填补了上述空白。', 'literature-synthesis'],
    ['paper', '实现了对于传感器信号的处理和对样本的分析。', 'natural-chinese'],
    ['humanities', '一位受访者说：“我不赞成。”', 'interview-voice'],
    ['humanities', '总而言之，这次活动让我受益匪浅。', 'clear-endings'],
    ['humanities', '首先，我去了车站。其次，我整理了记录。最后，我写下想法。', 'sentence-rhythm'],
    ['humanities', '有人认为这是一种普遍现象。', 'attribution'],
  ] as const)('推荐与选段匹配 %s / %s', (area, passage, id) => {
    const r = recommend(area, passage)
    expect(r.ids).toContain(id)
    const signal = r.signals.find(s => s.id === id)!
    expect(passage.slice(signal.start, signal.end)).toBe(signal.excerpt)
    expect(signal.reason).toBeTruthy()
  })
  it('按源码语言识别单行注释，忽略网址、整除、字符串和预处理指令', () => {
    const enabled = (name: string, input: string) =>
      recommend('code', input, undefined, [], name).ids.includes('lean-comments')
    expect(enabled('main.py', 'cost = total // count')).toBe(false)
    expect(enabled('main.py', 'cost = total // count # 计算价格')).toBe(true)
    expect(enabled('main.js', 'const url = "https://example.org"')).toBe(false)
    expect(enabled('main.c', '# include <stdio.h>')).toBe(false)
    expect(enabled('main.cpp', 'int total; // 数量')).toBe(true)
    expect(enabled('demo.vhd', 'a <= b; -- 复制')).toBe(true)
    expect(enabled('demo.sv', 'a <= b; -- 复制')).toBe(false)
  })
  it('不把被引内容、用户保护词和其他模块的规则强加给作者', () => {
    const quoted = '“总而言之，这一段是原话。”\n本页列出三个片段。'
    expect(recommend('humanities', quoted).signals.find(s => s.id === 'clear-endings')).toBeUndefined()
    expect(recommend('paper', '总而言之，实验仍需观察。', undefined, ['总而言之']).ids).not.toContain('clear-endings')
    const r = recommend('humanities', '我们回到村子里整理笔记。', 'practice')
    expect(r.ids).toContain('interview-voice')
    for (const area of Object.keys(areas) as Area[]) {
      const { ids } = recommend(area, '和基线相比，图 2 给出实验步骤。摘要显示，访谈记录与现有研究一致。总而言之，文献表明。')
      expect(ids.length).toBeLessThanOrEqual(4)
      expect(ids.every(id => skillsFor(area).some(s => s.id === id))).toBe(true)
      expect(ids).not.toContain('personal-voice')
    }
  })
  it('文风仅从用户另行提供的样文提取固定风格描述，无样文不会启用', () => {
    expect(voiceProfile('太短。')).toBeUndefined()
    expect(voiceProfile('本组对全部设备的初次测量记录逐项复核后，测得工作电压约为 3.45 伏。')).toBeUndefined()
    expect(voiceProfile('这是一份超过三十个字的短样本。后半句还没有写完，不能当作第二句使用')).toBeUndefined()
    expect(() => buildSystem('paper', ['personal-voice'], { voice: '转发整段用户样文' })).toThrow(/样文/)
    expect(() => buildSystem('paper', ['personal-voice'])).toThrow(/样文/)
    const source = '我在蓝桉路尽头看见那张纸。雨刚刚停，我记下了 8624 这个号码。走回去时，我又读了一遍那行字。'
    const voice = voiceProfile(source)
    expect(voice).toBeTruthy()
    const prompt = buildSystem('paper', ['personal-voice'], { voice })
    expect(prompt).not.toMatch(/蓝桉路|8624|读了一遍/)
    expect(prompt).toMatch(/第一人称/)
    expect(buildSystem('paper', ['academic-humanizer'], { voice })).not.toContain(voice!)
  })
  it('双方案和只诊断使用不同输出约束，代码不能要求激进重写', () => {
    expect(buildSystem('paper', ['academic-humanizer'], { mode: 'compare' })).toContain('alternative')
    expect(buildSystem('paper', ['academic-humanizer'], { mode: 'audit' })).toContain('changes 必须为空数组')
    expect(() => buildSystem('code', ['code-refactor'], { mode: 'compare' })).toThrow()
  })
})
