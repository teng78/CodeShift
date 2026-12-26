export async function readPdf(file: File, signal: AbortSignal) {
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

export function readBytes(file: File, signal: AbortSignal) {
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader()
    signal.addEventListener('abort', () => reader.abort(), { once: true })
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onabort = () => reject(signal.reason)
    reader.onerror = () => reject(Error('文件无法读取，请重新选择。'))
    reader.readAsArrayBuffer(file)
  })
}

// Only file readers are shared with the opt-in assistant. Reference material
// never becomes a Source, a request, or a part of the user's output document.
export async function readReference(file: File, signal: AbortSignal) {
  signal.throwIfAborted()
  if (!/\.(txt|docx|pdf)$/i.test(file.name)) throw Error('请选择 TXT、DOCX 或文字版 PDF。')
  const max = /\.txt$/i.test(file.name) ? 2 : 20
  if (!file.size || file.size > max * 1024 * 1024) throw Error('文件为空或超过 ' + max + ' MB，请更换文件。')
  if (/\.pdf$/i.test(file.name)) return readPdf(file, signal)
  const bytes = await readBytes(file, signal)
  signal.throwIfAborted()
  if (/\.docx$/i.test(file.name)) {
    const { wordReviewSource } = await import('../humanities/docx')
    signal.throwIfAborted()
    return wordReviewSource(bytes).text
  }
  let value: string
  try { value = new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  catch { throw Error('请将对照材料另存为 UTF-8 编码的 TXT。') }
  if (!value.trim() || value.includes('\0') || value.startsWith('%PDF-')) throw Error('无法识别正文，请检查对照稿。')
  return value.replace(/\r\n?/g, '\n')
}
