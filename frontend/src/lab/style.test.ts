import { describe, expect, it } from 'vitest'
import { defaults, polish } from './style'
import { inspectLine } from './evidence'

describe('实验报告正文', () => {
  it.each([
    ['对照组使用示波器对电流进行了测量。', '对照组使用示波器测量了电流。'],
    ['监测模块可以针对不同频率的信号进行处理。', '监测模块可以针对不同频率的信号进行处理。'],
    ['对相对误差进行了分析。', '分析了相对误差。'],
    ['对照组测得电压为 5.1 V，我们测得电压为 4.8 V。', '对照组测得电压为 5.1 V，我们测得电压为 4.8 V。'],
    ['我记录了电流，她测量了电压。', '我记录了电流，她测量了电压。'],
    ['我用万用表读出电压，搭档记录电流。', '我用万用表读出电压，搭档记录电流。'],
    ['我接通电源，搭档记录波形。', '我接通电源，搭档记录波形。'],
    ['我搭建了电路，另一组测量输入电流。', '我搭建了电路，另一组测量输入电流。'],
    ['手册写道：『先通电，我们记录了波形。』', '手册写道：『先通电，我们记录了波形。』'],
    ['我们按照实验组要求记录数据。', '按照实验组要求记录数据。'],
  ])('保护操作归属和词界 %s', (text, expected) => {
    expect(polish(text, defaults).after).toBe(expected)
    expect(polish(expected, defaults).after).toBe(expected)
  })
  it.each([
    ['两次测量的结果并不完全一致。', false],
    ['还不能充分证明电路绝对可靠。', false],
    ['结果并不是完全一致。', false],
    ['暂时不能保证完全一致。', false],
    ['未作校准，两次测量的结果完全一致。', true],
    ['结果并不完全一致，误差可忽略。', true],
  ])('识别分句否定 %s', (text, check) => {
    expect(polish(text, defaults).notes.some(n => n.includes('结论强度'))).toBe(check)
  })
  it.each([
    ['电压从 4.8 V 降至 5.2 V。', true],
    ['电压由 900 mV 下降到 1.1 V。', true],
    ['电流从 900 μA 下降到 1.1 mA。', true],
    ['电流从 900 µA 降至 1.1 mA。', true],
    ['周期从 800 us 减少到 1 ms。', true],
    ['上升时间由 1.2 ms 增加到 800 μs。', true],
    ['周期从 0.9 μs 上升到 850 ns。', true],
    ['频率由 1200 MHz 增大到 1 GHz。', true],
    ['电阻从 1.2 MΩ 增加至 800 kΩ。', true],
    ['电压从 2 V 降至 3 V / s。', false],
    ['若电压从 900 mV 下降到 1.1 V，则应重新检查。', false],
    ['假设输出端电压从 2 V 降至 5 V。', false],
    ['如果电路正常，电压由 2 V 降至 5 V。', true],
    ['电流从 1 mA 上升到 2000 μA。', false],
    ['电压从 -2.50 mV 降至 -3.20 mV。', false],
    ['电压由 900 mV 升至 1.1 V。', false],
    ['电流从 8 mA 升至 0.005 A。', true],
    ['电压从 2 V 降至 5 V/s。', false],
    ['电压并未从 2 V 降至 5 V。', false],
    ['从 2 V 降至 5 A。', false],
    ['从 2 V 降至 5 V ± 1 V。', false],
  ])('只提示可比读数的方向冲突 %s', (text, conflict) => {
    const result = polish(text, defaults)
    expect(result.after).toBe(text)
    expect(result.notes.some(n => n.includes('方向'))).toBe(conflict)
    expect(polish(text, { ...defaults, evidence: false }).notes).toEqual([])
  })
  it.each([
    ['综上所述，我们测得电压为 4.98 V。', '测得电压为 4.98 V。'],
    ['值得注意的是，误差可能来自温漂，尚不能排除噪声。', '误差可能来自温漂，尚不能排除噪声。'],
    ['通过本次实验，我们可以清晰地看到，电流逐渐减小。', '电流逐渐减小。'],
    ['在本次实验中，我使用示波器对输出波形进行了测量。', '使用示波器测量了输出波形。'],
    ['由图 3 可以明显看出，信号存在失真。', '由图 3 可见，信号存在失真。'],
    ['首先，我们接通电源。随后，我们记录了电流值。', '首先，接通电源。随后，记录了电流值。'],
    ['本次实验的主要目的是为了验证欧姆定律。', '本次实验旨在验证欧姆定律。'],
    ['实验结果充分表明，波形并未发生明显变化。', '实验结果表明，波形并未发生明显变化。'],
    ['经过分析可以得出结论，二极管未导通。', '分析表明，二极管未导通。'],
    ['我认为，偏差可能与接触电阻有关。', '推测偏差可能与接触电阻有关。'],
    ['我们发现电压从 -2.50 mV 降至 -3.20 mV。', '观察到电压从 -2.50 mV 降至 -3.20 mV。'],
    ['“我们测得 7 V”是记录原文。', '“我们测得 7 V”是记录原文。'],
    ['该系统具备自我校准功能。我国标准规定了量程。', '该系统具备自我校准功能。我国标准规定了量程。'],
    ['请勿对输出电压进行测量，直到电容放电。', '请勿测量输出电压，直到电容放电。'],
    ['我们没有测量该电流。', '我们没有测量该电流。'],
    ['我们在本次实验中使用万用表进行了测量。', '使用万用表进行了测量。'],
    ['由实验结果可以得出如下结论：电路未起振。', '实验结果表明，电路未起振。'],
    ['我们通过对实验数据进行分析发现，误差不超过 0.1%。', '分析实验数据发现，误差不超过 0.1%。'],
    ['通过对波形的观察可以发现，输出存在延时。', '观察波形发现，输出存在延时。'],
    ['我们从图 2 可以看出，增益随频率升高而降低。', '由图 2 可见，增益随频率升高而降低。'],
    ['本组数据由三次测量得到。', '本组数据由三次测量得到。'],
    ['我们发现了两个异常点。', '观察到两个异常点。'],
    ['综上所述，值得注意的是，输出未达到 2.5 V。', '输出未达到 2.5 V。'],
    ['不难看出，当温度低于 0 ℃ 时，读数接近零。', '当温度低于 0 ℃ 时，读数接近零。'],
    ['我们观察到的波形如图所示。', '观察到的波形如图所示。'],
  ])('处理 %s', (input, expected) => {
    const result = polish(input, defaults)
    expect(result.after).toBe(expected)
    expect(polish(result.after, defaults).after).toBe(expected)
  })
  it('独立控制第一人称和套话，不把主观感想变成事实', () => {
    const s = '综上所述，我们认为，电压偏高。'
    expect(polish(s, { ...defaults, person: 'check' })).toMatchObject({ after: '我们认为，电压偏高。', people: 1 })
    expect(polish(s, { ...defaults, filler: false }).after).toBe('综上所述，推测电压偏高。')
    expect(polish('这次实验使我受益匪浅。', defaults).notes.length).toBeGreaterThan(0)
    expect(polish('我和同学没有完成测试。', defaults).people).toBe(1)
    expect(polish('自我检测，我国标准。', defaults).people).toBe(0)
  })
  it('标记缺少依据的表述，保留统计显著性和限定语', () => {
    const input = '这充分证明了电路绝对可靠，具有重要意义。'
    expect(polish(input, defaults).notes.length).toBeGreaterThan(0)
    expect(polish('差异有统计学意义（p < 0.05），可能与负载有关。', defaults).after)
      .toBe('差异有统计学意义（p < 0.05），可能与负载有关。')
  })
})
it('仅提醒从仿真直接推出上板通过的断言，区分预期、实测和否定句', () => {
  const claim = '仿真波形表明 FPGA 上板测试已通过。'
  expect(inspectLine(claim, true).notes.join('')).toContain('仿真不能替代')
  expect(inspectLine(claim, false).notes).toEqual([])
  for (const text of ['仿真通过，随后上板测试通过。','仿真无法证明上板测试已通过。','仿真结果表明，预期上板时 LED 亮起。','“仿真结果证明上板测试已通过。”']) {
    expect(inspectLine(text, true).notes).toEqual([])
  }
})
it.each([
  '仿真结果与设计预期相符，所以可以确认该硬件已通过测试。',
  '仿真正常，因此断定实物系统工作正常。',
  '仿真波形符合预期，由此可认定电路板测试已通过。',
])('识别仿真代替硬件验证的推断 %s', text => {
  expect(inspectLine(text, true).notes.join()).toContain('仿真不能替代')
  expect(inspectLine(text, false).notes).toEqual([])
})
it.each([
  '仿真符合预期，随后完成上板测试，硬件已通过测试。',
  '仿真波形符合预期，因此无法确认实物电路已通过测试。',
  '仿真正常，因此需确认硬件是否已通过测试。',
  '假如仿真结果表明硬件正常，还要到现场核对。',
  '仿真结果表明硬件测试通过率偏低。',
  '“仿真结果正常，因此可以确认硬件测试已通过。”',
])('不把实测、假设、通过率或引文视为以仿真替代实测 %s', text => {
  expect(inspectLine(text, true).notes).toEqual([])
})
