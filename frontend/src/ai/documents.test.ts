import { expect, it } from 'vitest'
import { readDraft } from './documents'

function read(blob: Blob) {
  return new Promise<Uint8Array>(resolve => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.readAsArrayBuffer(blob)
  })
}

it('原始换行和 UTF-8 BOM 在模型修改后保留，选区使用浏览器的 LF 偏移', async () => {
  const encoder = new TextEncoder()
  const raw = '\ufeffline 1\r\n这是第二行。\r\n'
  const file = new File([encoder.encode(raw)], 'baseline.txt')
  const view = await readDraft({ file, area: 'paper' }, new AbortController().signal)
  expect(view.text).toBe('line 1\n这是第二行。\n')
  expect(view.write(view.text)).toBe(file)
  const revised = await read(view.write(view.text.replace('这是', '这里是')))
  expect([...revised]).toEqual([...encoder.encode(raw.replace('这是', '这里是'))])
})

it('禁止把二进制、非 UTF-8 文件或整个压缩包作为模型输入', async () => {
  const signal = new AbortController().signal
  for (const [name, byte] of [
    ['bad.txt', 255],
    ['code.py', 0],
    ['archive.zip', 65],
  ] as const) {
    const file = new File([new Uint8Array([byte])], name)
    await expect(readDraft({ file, area: 'code' }, signal)).rejects.toThrow()
  }
})

it('取消后不读取稿件', async () => {
  const file = new File(['original'], 'original.txt')
  const controller = new AbortController()
  controller.abort()
  await expect(readDraft({ file, area: 'humanities' }, controller.signal)).rejects.toThrow()
})
