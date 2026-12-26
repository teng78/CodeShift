import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'

const sample = '本文采用问卷调查法，对大学生的阅读习惯进行了分析。'
const standard = '本文用问卷调查法分析了大学生的阅读习惯。'
const deep = '分析大学生的阅读习惯时，本文采用了问卷调查法。'
const phrase = '沿河街区的受访者主要通过公共交通出行。'

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}
function fill(name: string, value: string) {
  fireEvent.change(screen.getByLabelText(name), { target: { value } })
}
async function mount(path: '/paper' | '/lab' | '/humanities', text: string) {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
  fireEvent.click(await screen.findByText('粘贴正文'))
  fill(path === '/lab' ? '实验报告正文' : path === '/paper' ? '论文正文' : '报告正文', text)
  if (path === '/lab') click('使用正文')
}
async function lastText() {
  const reader = new FileReader()
  const blob = vi.mocked(URL.createObjectURL).mock.calls.at(-1)![0] as Blob
  return new Promise(resolve => {
    reader.onload = () => resolve(reader.result)
    reader.readAsText(blob)
  })
}
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  URL.createObjectURL = vi.fn(() => 'blob:local')
  URL.revokeObjectURL = vi.fn()
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('对照稿导入只在浏览器，逐段锁定与自动择句都能写入实际文件', async () => {
  await mount('/paper', sample + '\n' + sample)
  click('添加对照稿')
  const reference = sample + '\n私有的参考材料不进入修改稿'
  fireEvent.change(screen.getByLabelText('选择对照文件'), { target: { files: [new File([reference], '对照.txt')] } })
  await waitFor(() => expect(screen.getByLabelText('对照稿正文')).toHaveValue(reference))
  click('使用对照稿')
  click('开始校对')
  await screen.findByText('下载修改稿')
  expect(await lastText()).toBe(standard + '\n' + deep)
  expect(screen.getByText('对照稿重合')).toHaveTextContent(/28.*0 字/u)
  const row = screen.getByRole('group', { name: '第 2 行写法' })
  expect(within(row).getByRole('button', { name: /深度重组/ })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(within(row).getByText('标准改写'))
  expect(screen.queryByText('下载修改稿')).toBeNull()
  expect(screen.queryByText('导出比对记录')).toBeNull()
  click('应用选择')
  await screen.findByText('下载修改稿')
  expect(await lastText()).toBe(standard + '\n' + standard)
  click(/预选重合更少的写法/)
  click('应用选择')
  await screen.findByText('下载修改稿')
  expect(await lastText()).toBe(standard + '\n' + deep)
  expect(fetch).not.toHaveBeenCalled()
})

it('可关闭自动择句、清除对照、预览换档及手动决定是否删去相邻重复句', async () => {
  await mount('/paper', sample + '\n' + sample + '\n' + phrase + phrase)
  fireEvent.click(screen.getByLabelText('自动择句'))
  click('添加对照稿')
  fill('对照稿正文', phrase)
  click('使用对照稿')
  click(/对照稿 ·/)
  fireEvent.click(within(screen.getByRole('dialog')).getByText('清空'))
  click('移除对照稿')
  click('开始校对')
  await screen.findByText('下载修改稿')
  expect(await lastText()).toBe(standard + '\n' + standard + '\n' + phrase + phrase)
  expect(screen.queryByText('对照稿重合')).toBeNull()
  click('去掉相邻重复句')
  click('应用选择')
  await screen.findByText('下载修改稿')
  expect(await lastText()).toBe(standard + '\n' + standard + '\n' + phrase)
  click('还原建议')
  click('应用选择')
  await screen.findByText('下载修改稿')
  expect(await lastText()).toBe(standard + '\n' + standard + '\n' + phrase + phrase)
  expect(fetch).not.toHaveBeenCalled()
})

it('文科报告只筛选有重合的段落，允许逐条取舍', async () => {
  await mount('/humanities', '读完《故乡》这本书之后，我想到旧友。\n' + phrase + '\n' + phrase)
  click('开始改写')
  await screen.findByText('下载报告')
  click(/有重合 1/)
  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByText('第 3 行')).toBeVisible()
  expect(screen.getByText(/原稿与文内第 2 行相同/)).toBeVisible()
  click('自己修改 · 第 3 行')
  fill('修改第 3 行', '沿河街区居民更多乘坐公共交通出行。')
  click('应用选择')
  await screen.findByText('下载报告')
  expect(await lastText()).toContain('沿河街区居民更多乘坐公共交通出行。')
  expect(fetch).not.toHaveBeenCalled()
})

it('工科报告在对照弹窗内处理重复、修改、恢复，待应用时不提供旧下载', async () => {
  await mount('/lab', phrase + phrase)
  click('开始处理')
  fireEvent.click(await screen.findByText('查看提示'))
  click('去掉相邻重复句')
  click('关闭')
  expect(screen.queryByRole('link', { name: '下载原件' })).toBeNull()
  click('应用选择')
  await screen.findByText('下载报告')
  expect(await lastText()).toBe(phrase)
  click('查看改动')
  click('自己修改')
  fill('修改第 1 行', '')
  expect(within(screen.getByRole('dialog')).getByText('应用选择')).toBeDisabled()
  fill('修改第 1 行', '沿河街区居民多乘坐公共交通。')
  click('完成编辑')
  fireEvent.click(within(screen.getByRole('dialog')).getByText('应用选择'))
  await screen.findByText('下载报告')
  expect(await lastText()).toBe('沿河街区居民多乘坐公共交通。')
  expect(fetch).not.toHaveBeenCalled()
})
