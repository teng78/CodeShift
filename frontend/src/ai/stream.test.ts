import { afterEach, expect, it, vi } from 'vitest'
import { createConfig, sendReview, type Config } from './models'
import type { Transfer } from './stream'

const input = { system: 'rules', content: 'text' }
const chat = { ...createConfig('deepseek'), key: 'fictional' }
const direct = createConfig('ollama')
const finish = 'data: [DONE]\n\n'
function event(obj: unknown) {
  return 'data: ' + JSON.stringify(obj) + '\r\n\r\n'
}
function chunk(delta: unknown, reason: string | null = null) {
  return event({ choices: [{ index: 0, delta, finish_reason: reason }], model: 'stream-test' })
}
function stream(data: string) {
  const bytes = new TextEncoder().encode(data)
  let offset = 0
  return new Response(new ReadableStream<Uint8Array>({
    pull(c) {
      if (offset >= bytes.length) return c.close()
      c.enqueue(bytes.slice(offset, offset + 5))
      offset += 5
    },
  }), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } })
}
function run(config: Config, data: string | Response) {
  const updates: Transfer[] = []
  const fn = vi.fn().mockResolvedValueOnce(typeof data === 'string' ? stream(data) : data)
  vi.stubGlobal('fetch', fn)
  const task = sendReview(config, input, new AbortController().signal, s => updates.push(s))
  return { task, updates, fn }
}
afterEach(() => vi.unstubAllGlobals())

it('云端按确认的同一请求更新阶段和字数，结束前不暴露建议正文', async () => {
  const { task, updates, fn } = run(chat,
    ': keep-alive\n\n' + event({ phase: 'waiting' }) + event({ phase:'thinking' }) +
    event({ received: 2 }) + event({ result: { content: '稿件', model:'abc', tokens:12 } }) + finish)
  expect(await task).toEqual({ content: '稿件', model:'abc', tokens:12 })
  expect(updates).toContainEqual({ phase:'thinking' })
  expect(updates).toContainEqual({ phase:'receiving', received:2 })
  expect(JSON.stringify(updates)).not.toMatch(/稿件|fictional/)
  expect(fn).toHaveBeenCalledTimes(1)
  expect(fn.mock.calls[0][1].headers.Accept).toBe('text/event-stream')
  expect(JSON.parse(fn.mock.calls[0][1].body)).not.toHaveProperty('stream')
})
it('本机能解析分开的中文、表情、思考标记和末尾统计，丢弃思考内容', async () => {
  const { task, updates, fn } = run(direct,
    chunk({role:'assistant'}) + chunk({reasoning_content:'完全不应出现'}) +
    chunk({content:'核对'}) + chunk({content:'完成🌐'},'stop') + event({choices:[], usage:{total_tokens:33}}) + finish)
  const answer = await task
  expect(answer).toEqual({content:'核对完成🌐',model:'stream-test',tokens:33})
  expect(updates).toContainEqual({phase:'thinking'})
  expect(updates).toContainEqual({phase:'receiving',received:5})
  expect(JSON.stringify([updates,answer])).not.toContain('完全不应出现')
  expect(JSON.parse(fn.mock.calls[0][1].body).stream).toBe(true)
})
it('自定义兼容服务默认走普通 JSON，可主动启用流式，不以重试代替兼容', async () => {
  const cfg = {...createConfig('custom'), model:'abc',base:'https://custom.invalid/v1'}
  const plain = run(cfg,Response.json({choices:[{message:{content:'ok'}}]}))
  expect((await plain.task).content).toBe('ok')
  expect(JSON.parse(plain.fn.mock.calls[0][1].body).stream).toBe(false)
  const fallback = run({...cfg,stream:true},Response.json({choices:[{message:{content:'ok'}}]}))
  expect((await fallback.task).content).toBe('ok')
  expect(fallback.fn).toHaveBeenCalledTimes(1)
  expect(JSON.parse(fallback.fn.mock.calls[0][1].body).stream).toBe(true)
  const disabled = run({...chat,stream:false},Response.json({content:'once'}))
  await disabled.task
  expect(disabled.fn.mock.calls[0][1].headers.Accept).not.toBe('text/event-stream')
})
it.each([
  [direct,chunk({content:'incomplete'})],
  [direct,chunk({content:'truncated'}, 'length') + finish],
  [direct,'data: malformed\n\n' + finish],
  [direct,chunk({tool_calls:[{}]}) + finish],
  [direct,event({error:{message:'sensitive'}})+finish],
  [chat,event({received:30})+finish],
  [chat,event({result:{content:'lost'}})],
  [chat,event({result:{content:'lost'}})+event({error:{status:502}})+finish],
  [chat,event({error:{status:401, message:'sensitive'}})+finish],
  [chat,event({result:{content:42}})+finish],
] as const)('截断或出错的流不交付部分结果，不自动重试 %s', async (cfg, data) => {
  const {task,fn} = run(cfg,data)
  await expect(task).rejects.toThrow(/完整|密钥|返回|中断/)
  expect(fn).toHaveBeenCalledTimes(1)
})
it('中途收到错误时取消读取，不回显提供方的原始内容', async () => {
  const cancel = vi.fn()
  const body = new ReadableStream({start(c){
    c.enqueue(new TextEncoder().encode(event({error:{status:429,message:'sensitive'}})))
  },cancel})
  const {task} = run(chat,new Response(body,{headers:{'content-type':'text/event-stream'}}))
  await expect(task).rejects.toThrow(/配额/)
  expect(cancel).toHaveBeenCalledOnce()
})
