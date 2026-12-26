import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'
import { rewriteTex } from './tex'
import { defaults } from './style'

let worker: { postMessage: ReturnType<typeof vi.fn>; terminate: ReturnType<typeof vi.fn>; onmessage?: (event: { data: unknown }) => void }

function register(instance: typeof worker) { worker = instance }

function mount(path = '/') {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({
    extensions: ['.cpp', '.zip', '.tex'], max_bytes: 20971520, rewritable: ['.cpp', '.tex'],
    languages: [{ name: 'C++', extensions: ['.cpp'], example: 'int x;', naming: true, formatting: true }], filenames: {},
  })))
  vi.stubGlobal('Worker', class {
    postMessage = vi.fn()
    terminate = vi.fn()
    constructor() { register(this) }
  })
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  URL.createObjectURL = vi.fn(() => 'blob:lab')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('独立报告工作区接收报告，检查、取消单项改写、导出同格式文件，全程不上传', async () => {
  mount('/lab')
  const area = await screen.findByRole('button', { name: /点击选择/ })
  const text = '综上所述，我们测得电压为 4.98 V。\n我们记录了波形。'
  const bytes = new TextEncoder().encode(text)
  const file = new File([bytes], '电路实验.tex')
  fireEvent.drop(area, { dataTransfer: { files: [file] } })
  expect(screen.getByRole('link', { name: '工科报告' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('radio', { name: '自动改写' })).toBeChecked()
  await userEvent.click(screen.getByRole('button', { name: '开始处理' }))
  expect(worker.postMessage).toHaveBeenCalledWith({ file, options: { ...defaults, local: { level: 'standard', auto: true }, protectedTerms: [], versions: {}, edits: {} }, excluded: [] })
  act(() => worker.onmessage?.({ data: rewriteTex(bytes, defaults) }))
  const link = await screen.findByRole('link', { name: '下载报告' })
  expect(link).toHaveAttribute('download', '电路实验-改写.tex')
  await userEvent.click(screen.getByRole('button', { name: '查看改动' }))
  expect(screen.getByText('测得电压为 4.98 V。')).toBeVisible()
  await userEvent.click(screen.getAllByRole('checkbox')[0])
  await userEvent.click(screen.getByRole('button', { name: '关闭' }))
  expect(screen.queryByRole('link', { name: '下载报告' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: '查看改动' }))
  expect(screen.getAllByRole('checkbox')[0]).not.toBeChecked()
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '应用选择' }))
  expect(worker.postMessage).toHaveBeenCalledWith({ file, options: { ...defaults, local: { level: 'standard', auto: true }, protectedTerms: [], versions: {}, edits: {} }, excluded: [0] })
  act(() => worker.onmessage?.({ data: rewriteTex(bytes, defaults, [0]) }))
  expect(await screen.findByText(/已改写 1 处/)).toBeVisible()
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
  vi.stubGlobal('confirm', confirm)
  await userEvent.click(screen.getByRole('radio', { name: '仅标记' }))
  expect(screen.getByRole('link', { name: '下载报告' })).toBeVisible()
  await userEvent.click(screen.getByRole('radio', { name: '仅标记' }))
  expect(confirm).toHaveBeenCalledTimes(2)
  await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:lab'))
  expect(screen.queryByRole('link', { name: '下载报告' })).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})

it('报告模式识别 PDF，与代码工作区独立，支持取消和错误重试', async () => {
  mount()
  await screen.findByLabelText('选择代码文件或 ZIP 压缩包')
  await userEvent.click(screen.getByRole('button', { name: '使用示例' }))
  await userEvent.click(screen.getByRole('link', { name: '工科报告' }))
  const input = await screen.findByLabelText('选择实验报告文件')
  await userEvent.upload(input, new File(['%PDF-1.7\n'], '测量.PDF'))
  await userEvent.click(screen.getByRole('button', { name: '开始处理' }))
  await userEvent.click(screen.getByRole('button', { name: '取消' }))
  expect(worker.terminate).toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: '开始处理' }))
  act(() => worker.onmessage?.({ data: { error: '扫描件请先做 OCR' } }))
  expect(await screen.findByRole('alert')).toHaveTextContent('扫描件请先做 OCR')
  await userEvent.click(screen.getByRole('link', { name: '代码改写' }))
  expect(await screen.findByLabelText('选择代码文件或 ZIP 压缩包')).toBeInTheDocument()
  expect(screen.queryByText('测量.PDF')).toBeNull()
})

it('粘贴实验记录可以核对仿真与实测的区别，导出 TXT，不发送模型请求', async () => {
  mount('/lab')
  fireEvent.click(await screen.findByText('粘贴正文'))
  fireEvent.change(screen.getByLabelText('实验报告正文'), { target: {
    value: '综上所述，我们测得电压为 4.98 V。\n仿真结果证明上板测试已经通过。' } })
  fireEvent.click(screen.getByText('使用正文'))
  expect(screen.getByRole('button', { name: 'AI 校对' })).toBeEnabled()
  fireEvent.click(screen.getByText('开始处理'))
  expect(await screen.findByRole('link', {name:'下载报告'})).toHaveAttribute('download', '实验报告-改写.txt')
  fireEvent.click(screen.getByText('查看改动'))
  expect(screen.getByText(/仿真不能替代/)).toBeVisible()
  expect(fetch).not.toHaveBeenCalled()
})

it('工科报告接收 Word 和 TXT，仍用工科规则检查读数', async () => {
  mount('/lab')
  const input = await screen.findByLabelText('选择实验报告文件')
  expect(input).toHaveAttribute('accept', expect.stringContaining('.docx'))
  await userEvent.upload(input, new File(['测得频率从 900 MHz 降到 1.2 GHz。'], '读数.txt'))
  fireEvent.click(screen.getByText('开始处理'))
  fireEvent.click(await screen.findByText('查看提示'))
  expect(screen.getByText(/1.2 GHz 高于 900 MHz/)).toBeVisible()
  expect(fetch).not.toHaveBeenCalled()
})

it('从工科对照打开 AI 校对本段，子弹窗的关闭事件不会清掉原对照', async () => {
  mount('/lab')
  const input = await screen.findByLabelText('选择实验报告文件')
  await userEvent.upload(input, new File(['我们测得电压为 4.98 V。'], '读数.txt'))
  fireEvent.click(screen.getByText('开始处理'))
  fireEvent.click(await screen.findByText('查看改动'))
  fireEvent.click(screen.getByText('AI 校对本段'))
  fireEvent.click(await screen.findByRole('button', { name: '选择模型' }))
  const dialog = await screen.findByRole('dialog', { name: 'AI 设置' })
  fireEvent(dialog, new Event('close'))
  expect(screen.getByRole('dialog', { name: '报告改动对照' })).toBeVisible()
  expect(screen.getByLabelText('模型服务')).toBeVisible()
  fireEvent.click(screen.getByLabelText('关闭 AI 面板'))
  expect(screen.getByRole('dialog', { name: '报告改动对照' })).toBeVisible()
})
