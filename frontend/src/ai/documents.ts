import type { Area } from './skills'
import type { Selection } from './review'
import type { Course } from '../humanities/prose'

export type Source = {
  area: Area
  course?: Course
  file: File
  terms?: string[]
  selection?: Selection
  focus?: string
  revised?: boolean
}

export type Draft = {
  text: string
  name: string
  hint: string
  write: (text: string) => Blob
}

async function readPdf(file: File, signal: AbortSignal) {
  const worker = new Worker(new URL('../lab/report.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<string>((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      worker.onmessage = ({ data }: MessageEvent<{ text: string } | { error: string }>) => {
        if ('error' in data) reject(Error(data.error))
        else resolve(data.text)
      }
      worker.onerror = () => reject(Error('无法加载 PDF 处理模块，请刷新页面重试。'))
      worker.postMessage({ action: 'text', file })
    })
  } finally {
    worker.terminate()
  }
}

function readBytes(file: File, signal: AbortSignal) {
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader()
    signal.addEventListener('abort', () => reader.abort(), { once: true })
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onabort = () => reject(signal.reason)
    reader.onerror = () => reject(Error('文件无法读取，请重新选择。'))
    reader.readAsArrayBuffer(file)
  })
}

const textType = 'text/plain;charset=utf-8'

export async function readDraft({ file, terms }: Source, signal: AbortSignal): Promise<Draft> {
  signal.throwIfAborted()
  const name = file.name.replace(/(\.[^.]+)?$/u, '-AI校对$1')
  if (terms && terms.length > 30) throw Error('请将保护词控制在 30 个以内。')
  if (/\.zip$/i.test(file.name)) throw Error('请从压缩包中单独选择一份源码进行校对。')
  const binary = /\.(pdf|docx)$/i.test(file.name)
  if (file.size > (binary ? 20 : 2) * 1024 * 1024) throw Error('文件过大，请拆分后再试。')
  if (/\.pdf$/i.test(file.name)) {
    return {
      text: await readPdf(file, signal),
      name: name.replace(/\.pdf$/i, '.txt'),
      hint: 'PDF 仅提取文字层，可能包含页眉、隐藏文字或错序行。请核对预览，修改稿导出为 TXT。',
      write: text => new Blob([text], { type: textType }),
    }
  }
  const bytes = await readBytes(file, signal)
  signal.throwIfAborted()
  if (/\.docx$/i.test(file.name)) {
    const { wordReviewSource } = await import('../humanities/docx')
    signal.throwIfAborted()
    const doc = wordReviewSource(bytes)
    return {
      name,
      text: doc.text,
      hint: '仅提取可校对的 Word 正文，跳过表格、页眉、图片和特殊段落。修改稿保留 DOCX 格式。',
      write: text =>
        new Blob([new Uint8Array(doc.write(text))], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
    }
  }
  let raw: string
  try {
    raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw Error('AI 校对只支持 UTF-8 文本，请先转换编码。')
  }
  if (!raw.trim() || raw.includes('\0')) throw Error('没有找到可校对的文本。')
  const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? '\ufeff' : ''
  // The selection APIs on a textarea always index LF-normalized text.
  const endings = raw.match(/\r\n?|\n/g) ?? []
  const text = raw.replace(/\r\n?/g, '\n')
  return {
    name,
    text,
    hint: /\.(?:tex|latex|xelatex)$/i.test(name) ? 'TeX 预览包含命令、公式与注释，请核对范围。' : '',
    write: revised => {
      if (revised === text) return file
      let i = 0
      const body = revised.replace(/\n/g, () => endings[i++] ?? endings[0] ?? '\n')
      return new Blob([bom, body], { type: textType })
    },
  }
}
