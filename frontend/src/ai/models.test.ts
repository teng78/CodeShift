import { afterEach, expect, it, vi } from 'vitest'
import { createConfig, endpoint, sendReview, updateAddress, validateConfig } from './models'

afterEach(() => vi.unstubAllGlobals())
const input = { system: 'rules', content: 'original' }
const signal = new AbortController().signal
it('通义千问可粘贴百炼专属地址，经本站仅转发至指定的官方业务空间', async () => {
  const mock = vi.fn().mockResolvedValue(Response.json({ content: 'result' }))
  vi.stubGlobal('fetch', mock)
  const c = {
    ...createConfig('qwen'),
    key: 'test-only',
    base: 'https://llm-demo123.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions/',
  }
  expect(validateConfig(c)).toBe('')
  await sendReview(c, input, signal)
  const [url, params] = mock.mock.calls[0]
  expect(url).toBe('/api/ai/review')
  expect(JSON.parse(params.body).qwen_workspace).toBe('llm-demo123.cn-beijing')
  expect(validateConfig({ ...c, base: c.base.replace('.com/', '.com.invalid/') })).toBeTruthy()
  expect(validateConfig({ ...c, base: c.base.replace('llm-demo123', 'trial') })).toBeTruthy()
  expect(validateConfig({ ...c, base: c.base.replace('cn-beijing', 'invalid') })).toBeTruthy()
})
it('云服务走同源地址，Key 只放在认证头，不发到任意地址', async () => {
  const mock = vi.fn().mockResolvedValue(Response.json({ content: 'answer', model: 'actual', tokens: 40 }))
  vi.stubGlobal('fetch', mock)
  const cfg = { ...createConfig('openai'), key: 'test-only' }
  expect(await sendReview(cfg, input, signal)).toMatchObject({ content: 'answer', tokens: 40 })
  const [url, opts] = mock.mock.calls[0]
  expect(url).toBe('/api/ai/review')
  expect(opts.headers.Authorization).toBe('Bearer test-only')
  expect(opts.body).not.toContain('test-only')
  expect(opts.redirect).toBe('error')
  expect(opts.credentials).toBe('omit')
  expect(validateConfig({ ...cfg, base: 'https://other.example/v1' })).toBeTruthy()
  expect(validateConfig(createConfig('qwen'))).toMatch(/Key/)
})
it('自定义接口支持根路径或完整地址，修改目的地即清除 Key', () => {
  const cfg = {
    ...createConfig('custom'),
    base: 'https://private.invalid/compatible-mode/v1/',
    key: 'test-only',
    model: 'my-model',
  }
  expect(endpoint(cfg)).toBe('https://private.invalid/compatible-mode/v1/chat/completions')
  const updated = updateAddress(cfg, 'https://demo.invalid/v1/chat/completions')
  expect(updated.key).toBe('')
  expect(endpoint(updated)).toBe(updated.base)
  expect(validateConfig(updated)).toBeFalsy()
})
it.each([
  'http://provider.invalid/v1',
  'https://john:word@provider.invalid/v1',
  'javascript:alert(1)',
  'https://provider.invalid/v1?x=1',
  'https://provider.invalid/#k',
  'http://127.0.0.1.invalid/',
  '',
])('拒绝不合规地址 %s', base => {
  expect(validateConfig({ ...createConfig('custom'), model: 'ok', base })).toBeTruthy()
})
it('本机服务不经本站、不假造凭据，禁用云模型标记', async () => {
  const mock = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: '本机结果' } }] }))
  vi.stubGlobal('fetch', mock)
  const cfg = createConfig('ollama')
  expect(await sendReview(cfg, input, signal)).toMatchObject({ content: '本机结果' })
  const [url, opts] = mock.mock.calls[0]
  expect(url).toBe('http://127.0.0.1:11434/v1/chat/completions')
  expect(opts.headers.Authorization).toBeUndefined()
  expect(JSON.parse(opts.body).messages.map((m: { content: string }) => m.content)).toEqual(['rules', 'original'])
  expect(validateConfig({ ...cfg, model: 'example:cloud' })).toBeTruthy()
})
it('响应出错不回显错误体，拒绝截断，不自动重发', async () => {
  const mock = vi
    .fn()
    .mockResolvedValueOnce(new Response('sensitive test-token', { status: 401 }))
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: 'truncated' }, finish_reason: 'length' }] }))
  vi.stubGlobal('fetch', mock)
  const cfg = createConfig('ollama')
  await expect(sendReview(cfg, input, signal)).rejects.toThrow(/密钥/)
  await expect(sendReview(cfg, input, signal)).rejects.toThrow(/完整/)
  expect(mock).toHaveBeenCalledTimes(2)
})
