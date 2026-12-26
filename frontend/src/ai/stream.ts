import type { ModelReply } from './models'

export function duration(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
}

export type Transfer = { phase: 'waiting' | 'thinking' } | { phase: 'receiving'; received: number }
type Update = (state: Transfer) => void
const maxSize = 1_048_576
const invalid = '模型返回不完整或格式不兼容，未采用任何改动。'
const long = '模型返回过长，请缩小发送范围。'
const encoder = new TextEncoder()

async function* events(response: Response): AsyncGenerator<string> {
  const reader = response.body?.getReader()
  if (!reader) throw Error(invalid)
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let total = 0
  let pending = ''
  const fields: string[] = []
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > 8 * maxSize) throw Error(long)
      const lines = decoder.decode(value, { stream: true }).split('\n')
      lines[0] = pending + lines[0]
      pending = lines.pop()!
      for (let line of lines) {
        if (line.endsWith('\r')) line = line.slice(0, -1)
        if (line.startsWith('data:')) fields.push(line.slice(5).replace(/^ /, ''))
        else if (!line && fields.length) {
          yield fields.join('\n')
          fields.length = 0
        }
      }
    }
    if (decoder.decode() || pending || fields.length) throw Error(invalid)
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

export async function readStream(
  response: Response,
  direct: boolean,
  update: Update,
  status: (code: number) => string
): Promise<ModelReply> {
  let done = false, stop = false, thinking = false
  let size = 0, count = 0, displayed = 0, lastUpdate = 0
  let model: string | undefined, tokens: number | undefined
  const parts: string[] = []
  function progress(next: number, flush = false) {
    if (next <= displayed) return
    const now = performance.now()
    if (!displayed || flush || now - lastUpdate >= 100) {
      update({ phase: 'receiving', received: next })
      displayed = next
      lastUpdate = now
    }
  }
  function reasoning() {
    if (!thinking && !count) update({ phase: 'thinking' })
    thinking = true
  }
  function meta(id: unknown, total: unknown) {
    if (typeof id === 'string' && id.length <= 160) model = id
    if (typeof total === 'number' && Number.isSafeInteger(total) && total >= 0) tokens = total
  }
  function append(text: unknown) {
    if (typeof text !== 'string') throw Error(invalid)
    size += encoder.encode(text).length
    if (size > maxSize) throw Error(long)
    if (text) {
      parts.push(text)
      count += [...text].length
      progress(count)
    }
  }
  for await (const data of events(response)) {
    if (data.trim() === '[DONE]') { done = true; break }
    let event
    try { event = JSON.parse(data) } catch { throw Error(invalid) }
    if (!event || typeof event !== 'object') throw Error(invalid)
    if (event.error) throw Error(status(typeof event.error.status === 'number' ? event.error.status : 502))
    if (!direct) {
      // Our relay sends status and counts only, then a single complete result.
      if (stop) throw Error(invalid)
      if (event.phase === 'thinking') reasoning()
      else if (event.phase === 'waiting') update({ phase: 'waiting' })
      else if (Number.isSafeInteger(event.received) && event.received > 0 && event.received <= maxSize)
        progress(event.received)
      else if (event.result) {
        meta(event.result.model, event.result.tokens)
        append(event.result.content)
        stop = true
      } else throw Error(invalid)
      continue
    }
    // Direct OpenAI-compatible endpoints emit delta objects. Do not forward
    // their reasoning, raw chunks or hidden fields to the presentation layer.
    meta(event.model, event.usage?.total_tokens)
    if (!Array.isArray(event.choices)) throw Error(invalid)
    if (event.choices.length === 0) continue
    const choice = event.choices[0]
    if (!choice || (choice.index ?? 0) !== 0 || stop) throw Error(invalid)
    const delta = choice.delta ?? {}
    if (typeof delta !== 'object' || delta.tool_calls || delta.refusal) throw Error(invalid)
    if (choice.finish_reason != null && choice.finish_reason !== 'stop') throw Error(invalid)
    if (delta.reasoning_content || delta.reasoning) reasoning()
    if (delta.content != null) append(delta.content)
    stop = choice.finish_reason === 'stop'
  }
  const content = parts.join('')
  if (!content.trim() || (direct ? !(stop || done) : !(stop && done))) throw Error(invalid)
  progress(count, true)
  return { content, model, tokens }
}
