import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'
import GuardedApp from '../GuardedApp'

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  URL.createObjectURL = vi.fn(() => 'blob:paper')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('论文独立入口可离线编辑、撤回、导出，普通规则无需 AI', async () => {
  render(
    <MemoryRouter initialEntries={['/paper']}>
      <App />
    </MemoryRouter>
  )
  expect(await screen.findByRole('link', { name: '论文润色' })).toHaveAttribute('aria-current', 'page')
  expect(screen.queryByRole('radio', { name: '悦读课' })).toBeNull()
  fireEvent.click(screen.getByText('试用示例'))
  expect((screen.getByLabelText('论文正文') as HTMLTextAreaElement).value).toContain('街区')
  fireEvent.click(screen.getByText('开始校对'))
  await screen.findByRole('link', { name: '下载修改稿' })
  expect(screen.getAllByText(/适用范围/).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByText('全部保留原文'))
  fireEvent.click(screen.getByText('应用选择'))
  expect(await screen.findByRole('link', { name: '下载原稿' })).toHaveAttribute('download', '论文.txt')
  expect(fetch).not.toHaveBeenCalled()
})

it('后退或直接切换工作区时可取消离开，正文仍在', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const router = createMemoryRouter([{ path: '*', element: <GuardedApp /> }], { initialEntries: ['/lab', '/paper'] })
  render(<RouterProvider router={router} />)
  fireEvent.click(await screen.findByText('粘贴正文'))
  fireEvent.change(screen.getByLabelText('论文正文'), { target: { value: '我的未保存研究内容。' } })
  fireEvent.click(screen.getByRole('link', { name: '工科报告' }))
  expect(confirm).toHaveBeenCalledTimes(1)
  await router.navigate(-1)
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(screen.getByLabelText('论文正文')).toHaveValue('我的未保存研究内容。')
  router.dispose()
})
