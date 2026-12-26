import { Send } from 'lucide-react'
import { providers, endpoint, routeNotice, type Config } from './models'
import { scopes, type Plan } from './review'
import { modes, skillTitle, type Mode } from './skills'
import OllamaHelp from './OllamaHelp'

export type RequestPreview = {
  plan: Plan
  system: string
  config: Config
  ids: string[]
  mode: Mode
  voice?: string
}
type Props = {
  value: RequestPreview
  error: string
  back: () => void
  send: () => void
}

export default function Preview({ value, error, back, send }: Props) {
  const { plan, config, system, ids, mode, voice } = value
  const { request, protectedTerms } = JSON.parse(plan.content) as { request?: string; protectedTerms?: string[] }
  return (
    <>
      <div className="ai-body ai-preview">
        {error && <p role="alert">{error}</p>}
        {config.provider === 'ollama' && error && !error.startsWith('已取消') &&
          <OllamaHelp expanded={error.startsWith('无法连接')} />}
        <div className="ai-destination">
          <strong>
            {providers[config.provider].title} · {config.model}
          </strong>
          <code>{endpoint(config)}</code>
          <p>{routeNotice(config)}</p>
        </div>
        <div className="ai-tool-summary">
          <b>{modes[mode]}</b> · {ids.map(skillTitle).join('、')}
          {voice && <p>仅传递文风特征 · {voice}。样文未附加。</p>}
        </div>
        <div className="ai-summary">
          <b>{scopes[plan.scope]}</b> · {plan.scope === 'context' ? '原文与上下文共' : '原文'} {plan.count} 字符
        </div>
        <div className="ai-blocks" tabIndex={0} aria-label="即将发送的文字">
          {plan.blocks.map(block => (
            <div key={block.id}>
              <b>
                {block.id} · {block.id.startsWith('C') ? '只读上下文' : '校对片段'}
              </b>
              <pre>{block.text}</pre>
            </div>
          ))}
        </div>
        {request && <p>补充要求 · {request}</p>}
        {protectedTerms?.length && <p>随文保护词 · {protectedTerms.join('、')}</p>}
        <details>
          <summary>查看完整技能指令和正文数据</summary>
          <pre>{system}</pre>
          <pre>{plan.content}</pre>
        </details>
        <p>请确认有权发送这些内容，并自行移除原文中的密钥和身份信息。不会自动附带文件、附件和文件名。</p>
      </div>
      <div className="ai-footer">
        <small>本次发送 1 个请求 · {config.stream ? '流式接收' : '普通接收'}</small>
        <button type="button" className="ai-link" onClick={back}>返回调整</button>
        <button type="button" className="ai-go" onClick={send}>确认发送<Send /></button>
      </div>
    </>
  )
}
