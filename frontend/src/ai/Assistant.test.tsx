import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'

const original = '总而言之，本研究分析了 12 份问卷。'
const next = '本研究分析了 12 份问卷。'
const rest = '第二段未公开的数据及保护词。'
const mock = vi.fn()
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const input = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  URL.createObjectURL = vi.fn(() => 'blob:review')
  URL.revokeObjectURL = vi.fn()
  vi.stubGlobal('fetch', mock.mockReset())
  render(
    <MemoryRouter initialEntries={['/paper']}>
      <App />
    </MemoryRouter>
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function start() {
  fireEvent.click(await screen.findByText('粘贴正文'))
  input('论文正文', original + '\n' + rest)
  input('保护词', '保护词,问卷')
  click('AI 校对')
  await screen.findByLabelText('模型服务')
  input('API Key', 'fictional-demo-key')
  click('保存并继续')
  await screen.findByLabelText('选取校对片段')
}

it('无需填写密钥就能阅读五份内置技能和来源，设置页不请求 GitHub', async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'AI 设置' }))
  fireEvent.click(await screen.findByText('查看 5 项内置技能'))
  const list = screen.getByLabelText('内置技能说明')
  expect(within(list).getAllByRole('link')).toHaveLength(5)
  expect(list).toHaveTextContent('不确定性')
  expect(list).toHaveTextContent('仿真')
  expect(mock).not.toHaveBeenCalled()
})

it('从规则提醒进入模型校对时只预选目标段落，默认不带其他证据', async () => {
  fireEvent.click(await screen.findByText('试用示例'))
  click('开始校对')
  fireEvent.click(await screen.findByRole('button', { name: 'AI 校对本段 · 第 5 行' }))
  await screen.findByLabelText('模型服务')
  input('模型服务', 'ollama')
  click('保存并继续')
  await screen.findByLabelText('选取校对片段')
  click('预览发送内容')
  const box = screen.getByRole('dialog')
  expect(box).toHaveTextContent('两项指标的相关性')
  expect(box).not.toHaveTextContent('12 个街区')
  expect(mock).not.toHaveBeenCalled()
})

it('必须经过预览和明确确认。只发选中文字与其中的保护词，逐项选择后才能下载副本', async () => {
  mock.mockResolvedValueOnce(
    Response.json({
      content: JSON.stringify({
        summary: '发现一处重复',
        notes: [],
        changes: [{ id: 'T1', before: original, after: next, reason: '去掉套话' }],
      }),
    })
  )
  await start()
  click('预览发送内容')
  expect(screen.getByRole('dialog')).not.toHaveTextContent(rest)
  expect(screen.getByRole('dialog')).not.toHaveTextContent('fictional-demo-key')
  expect(screen.getByRole('dialog')).toHaveTextContent('https://api.deepseek.com/chat/completions')
  expect(mock).not.toHaveBeenCalled()
  click('确认发送')
  const pick = await screen.findByLabelText('采纳第 1 条建议')
  expect(mock).toHaveBeenCalledTimes(1)
  const [url, options] = mock.mock.calls[0]
  expect(url).toBe('/api/ai/review')
  expect(options.body).not.toContain(rest)
  const { system, content } = JSON.parse(options.body)
  expect(system).toContain('减少防御性写作')
  expect(JSON.parse(content)).toEqual({ protectedTerms: ['问卷'], blocks: [{ id: 'T1', text: original }] })
  expect(pick).not.toBeChecked()
  expect(screen.getByRole('button', { name: '生成修改稿' })).toBeDisabled()
  fireEvent.click(pick)
  click('生成修改稿')
  expect(await screen.findByRole('link', { name: '下载修改稿' })).toHaveAttribute('download', '论文-AI校对.txt')
  const reader = new FileReader()
  reader.readAsText(vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob)
  await waitFor(() => expect(reader.result).toBe(next + '\n' + rest))
  expect(screen.getByLabelText('论文正文')).toHaveValue(original + '\n' + rest)
  expect(JSON.stringify(localStorage) + JSON.stringify(sessionStorage)).not.toContain('fictional-demo-key')
})

it('切换服务清掉密钥，设置和取消预览均不发送文稿，断开后需重新设置', async () => {
  await start()
  fireEvent.click(screen.getByLabelText('关联上下文'))
  click('预览发送内容')
  expect(screen.getByRole('dialog')).toHaveTextContent(rest)
  click('返回调整')
  click('更换模型')
  input('模型服务', 'custom')
  expect(screen.getByLabelText('API Key')).toHaveValue('')
  input('API 地址', 'https://example.invalid/v1')
  input('API Key', 'fake-key')
  input('API 地址', 'https://elsewhere.invalid/v1')
  expect(screen.getByLabelText('API Key')).toHaveValue('')
  click('清除设置')
  expect(screen.queryByRole('dialog')).toBeNull()
  click('AI 设置')
  await screen.findByLabelText('模型服务')
  expect(screen.getByLabelText('API Key')).toHaveValue('')
  expect(mock).not.toHaveBeenCalled()
})

it('错误后不自动重发，取消正在进行的请求会中断并忽略迟到的回复', async () => {
  mock
    .mockResolvedValueOnce(new Response('secret', { status: 401 }))
    .mockImplementationOnce(() => new Promise(() => {}))
  await start()
  click('预览发送内容')
  click('确认发送')
  expect(await screen.findByRole('alert')).toHaveTextContent('密钥')
  expect(screen.getByRole('alert')).not.toHaveTextContent('secret')
  expect(mock).toHaveBeenCalledTimes(1)
  click('确认发送')
  fireEvent.click(await within(screen.getByRole('dialog')).findByText('取消请求'))
  expect(mock.mock.calls[1][1].signal.aborted).toBe(true)
  expect(mock).toHaveBeenCalledTimes(2)
})
