import { readStream, type Transfer } from './stream'

export const providers = {
  deepseek: { title: 'DeepSeek', base: 'https://api.deepseek.com', model: 'deepseek-flash' },
  openai: { title: 'OpenAI', base: 'https://api.openai.com/v1', model: 'gpt-4.1-mini' },
  qwen: { title: '通义千问', base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  ollama: { title: '本机 Ollama', base: 'http://127.0.0.1:11434/v1', model: 'qwen3:8b' },
  custom: { title: '自定义兼容接口', base: '', model: '' },
}
export type Provider = keyof typeof providers
export type Config = { provider: Provider; base: string; model: string; key: string; stream: boolean }
export type ModelReply = { content: string; model?: string; tokens?: number }
export const isDirect = (c: Config) => c.provider === 'custom' || c.provider === 'ollama'

export function routeNotice(config: Config) {
  if (config.provider === 'ollama') return '浏览器直连本机服务。请确认实际运行的是本地模型。'
  if (isDirect(config)) return '浏览器将文字和已填写的密钥直接发往此接口。请确认地址可信，且服务允许本站跨域访问。'
  return '本站通过 /api/ai/review 中转文字和密钥到所选服务。调用可能产生费用，请核对服务商的数据政策。'
}

export function createConfig(provider: Provider): Config {
  const { base, model } = providers[provider]
  return { provider, base, model, key: '', stream: provider !== 'custom' }
}

export const reviewTimeout = (c: Config) => isDirect(c) ? 300_000 : c.stream ? 190_000 : 110_000

export function updateAddress(config: Config, base: string): Config {
  // Credentials never follow an edited service destination.
  return base === config.base ? config : { ...config, base, key: '' }
}

export function endpoint(config: Config) {
  const address = config.base.trim().replace(/\/+$/u, '')
  return address.endsWith('/chat/completions') ? address : address + '/chat/completions'
}

function qwenWorkspace(c: Config) {
  if (c.provider !== 'qwen') return undefined
  return endpoint(c).match(
    /^https:\/\/(llm-[a-z0-9](?:[a-z0-9-]{0,57}[a-z0-9])?\.(?:cn-beijing|ap-southeast-1|us-east-1|eu-central-1))\.maas\.aliyuncs\.com\/compatible-mode\/v1\/chat\/completions$/u
  )?.[1]
}

export function validateConfig(c: Config) {
  if (!isDirect(c) && endpoint(c) !== endpoint(createConfig(c.provider)) && !qwenWorkspace(c))
    return c.provider === 'qwen'
      ? '请使用百炼官方业务空间地址或默认北京兼容地址。其他地址请选自定义接口。'
      : '预设地址不匹配，请改用自定义接口。'
  let url: URL
  try {
    url = new URL(c.base.trim())
  } catch {
    return '请填写完整的 API 接口地址。'
  }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (
    url.username ||
    url.password ||
    /[?#\\\s]/u.test(c.base.trim()) ||
    !(url.protocol === 'https:' || (local && url.protocol === 'http:'))
  )
    return '请使用不含账号、密码、查询参数或片段的 HTTPS 地址。本机可用 HTTP。'
  if (c.provider === 'ollama' && (!local || /[:-]cloud\b/i.test(c.model)))
    return '本机模式仅支持本地地址和本地模型。远程服务请使用自定义接口。'
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,159}$/u.test(c.model.trim())) return '请填写有效的模型 ID，例如 qwen3:8b。'
  if ((!isDirect(c) || c.key) && !/^[!-~]{1,4096}$/u.test(c.key.trim())) return '请填写有效的 API Key。'
  if (
    (!isDirect(c) || c.key.trim()) &&
    typeof location !== 'undefined' &&
    location.protocol === 'http:' &&
    !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  )
    return '请通过 HTTPS 或本机打开 CodeShift，避免明文传送密钥。'
  return ''
}

const statusText: Record<number, string> = {
  400: '请求不兼容，请检查模型 ID 或缩小范围。',
  401: '密钥校验失败，请检查 API Key 和服务。',
  402: '模型账户余额不足，请检查计费状态。',
  403: '无模型访问权限，请检查密钥和服务区域。',
  404: '未找到该接口或模型，请确认地址、模型 ID 及服务版本。',
  413: '内容过长，请缩小范围。',
  422: '模型或请求格式不兼容，请检查设置。',
  429: '调用受到限制，请检查配额或稍后重试。',
  502: '模型未返回完整结果，请检查接口或缩小范围。',
  504: '模型响应超时，请稍后重试。',
}

async function readResponse(response: Response) {
  const reader = response.body?.getReader()
  if (!reader) throw Error('没有收到模型回复。')
  const decoder = new TextDecoder()
  let size = 0,
    result = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 1_048_576) {
      await reader.cancel()
      throw Error('模型返回过长，请缩小范围。')
    }
    result += decoder.decode(value, { stream: true })
  }
  try {
    return JSON.parse(result + decoder.decode())
  } catch {
    throw Error('返回格式不兼容，请检查是否支持 Chat Completions。')
  }
}

export async function sendReview(
  c: Config,
  input: { system: string; content: string },
  signal: AbortSignal,
  update: (state: Transfer) => void = () => {}
): Promise<ModelReply> {
  const invalid = validateConfig(c)
  if (invalid) throw Error(invalid)
  const model = c.model.trim(),
    direct = isDirect(c)
  const body = direct
    ? {
        model,
        stream: c.stream,
        messages: [
          { role: 'system', content: input.system },
          { role: 'user', content: input.content },
        ],
      }
    : { model, provider: c.provider, qwen_workspace: qwenWorkspace(c), system: input.system, content: input.content }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (c.stream) headers.Accept = 'text/event-stream'
  if (c.key.trim()) headers.Authorization = 'Bearer ' + c.key.trim()
  const message = (code: number) => statusText[code] || '模型服务暂时不可用，请检查服务状态。'
  try {
    const response = await fetch(direct ? endpoint(c) : '/api/ai/review', {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal,
      headers,
      body: JSON.stringify(body),
    })
    if (!response.ok) throw Error(message(response.status))
    if (response.headers.get('content-type')?.toLowerCase().includes('text/event-stream')) {
      if (direct) update({ phase: 'waiting' })
      const result = await readStream(response, direct, update, message)
      return { ...result, model: result.model || model }
    }
    update({ phase: 'waiting' })
    const data = await readResponse(response)
    const choice = direct ? data?.choices?.[0] : null
    const content = direct ? choice?.message?.content : data?.content
    if (typeof content !== 'string' || !content.trim() || (choice?.finish_reason && choice.finish_reason !== 'stop'))
      throw Error('模型未返回完整内容，请检查模型或缩小范围。')
    const tokens = direct ? data?.usage?.total_tokens : data?.tokens
    update({ phase: 'receiving', received: [...content].length })
    return {
      content,
      model: typeof data?.model === 'string' && data.model.length <= 160 ? data.model : model,
      tokens: Number.isSafeInteger(tokens) && tokens >= 0 ? tokens : undefined,
    }
  } catch (e) {
    if (signal.aborted) throw signal.reason
    if (e instanceof TypeError)
      throw Error(
        direct
          ? '无法连接。请确认服务在运行、允许本站跨域访问，且接口不重定向。没有切换到其他服务。'
          : '无法连接本站模型接口，请检查网络和本地后端。'
      )
    throw e
  }
}
