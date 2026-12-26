import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import GuardedApp from './GuardedApp'

it('建议信息与原稿同时存在时分别保护，关闭校对后仍保护原稿', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        content: JSON.stringify({
          summary: '调整开头',
          changes: [{ id: 'T1', before: '原文', after: '原稿', reason: '更换同义词' }],
          notes: [],
        }),
      })
    )
  )
  const router = createMemoryRouter([{ path: '*', element: <GuardedApp /> }], { initialEntries: ['/lab', '/paper'] })
  const ui = render(<RouterProvider router={router} />)
  try {
    fireEvent.click(await screen.findByText('粘贴正文'))
    fireEvent.change(screen.getByLabelText('论文正文'), { target: { value: '原文正在编辑。' } })
    fireEvent.click(screen.getByRole('button', { name: 'AI 校对' }))
    fireEvent.click(await screen.findByRole('button', { name: '选择模型' }))
    fireEvent.change(await screen.findByLabelText('API Key'), { target: { value: 'fake-only' } })
    fireEvent.click(screen.getByText('保存并继续'))
    fireEvent.click(await screen.findByText('预览发送内容'))
    fireEvent.click(screen.getByText('确认发送'))
    fireEvent.click(await screen.findByLabelText('采纳第 1 条建议'))
    await router.navigate(-1)
    expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('AI'))
    confirm.mockReturnValueOnce(true)
    fireEvent.click(screen.getByRole('button', { name: '关闭 AI 面板' }))
    await router.navigate(-1)
    expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('文稿'))
    expect(screen.getByLabelText('论文正文')).toHaveValue('原文正在编辑。')
  } finally {
    ui.unmount()
    router.dispose()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})
