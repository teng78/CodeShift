import { useEffect, useState } from 'react'
import { Check, Clock3, Square } from 'lucide-react'
import { providers, reviewTimeout } from './models'
import type { RequestPreview } from './Preview'
import { modes, skillTitle } from './skills'
import { scopes } from './review'
import { duration, type Transfer } from './stream'

export type Progress = {
  started: number
  state: Transfer | { phase: 'connecting' } | { phase: 'checking'; received: number }
}

const stages = [
  { label: '连接服务', description: '正在提交本次校对请求' },
  { label: '模型处理', description: '等待模型答复' },
  { label: '接收答复', description: '正在接收校对建议' },
  { label: '本机核对', description: '正在核对原文位置和保护内容' },
]
const position = { connecting: 0, waiting: 1, thinking: 1, receiving: 2, checking: 3 }

function Elapsed({ started, limit, stream }: { started: number; limit: number; stream: boolean }) {
  const [elapsed, setElapsed] = useState(() => performance.now() - started)
  useEffect(() => {
    const clock = window.setInterval(() => setElapsed(performance.now() - started), 500)
    return () => window.clearInterval(clock)
  }, [started])
  return (
    <div className="ai-elapsed">
      <span role="timer" aria-label="已用时间"><Clock3 />已用 {duration(elapsed)}</span>
      <span>等待上限 {duration(limit)}</span>
      {elapsed >= 15000 && <p>长文本和推理模型通常需要更多时间。你可以继续等待，或取消后缩小范围。</p>}
      {!stream && <p>当前接口一次性返回结果，收到完整答复后会自动核对。</p>}
    </div>
  )
}

export function ReadingProgress({ error }: { error: string }) {
  if (error) return <div className="ai-body"><p role="alert">{error}</p></div>
  return (
    <div className="ai-body ai-reading">
      <p role="status">正在本机提取可校对文字…</p>
      <div className="ai-running" role="progressbar" aria-label="本机读取进度" />
    </div>
  )
}

type Props = { progress: Progress; request: RequestPreview; cancel: () => void }

export default function ReviewProgress({ progress, request, cancel }: Props) {
  const { config, plan, mode, ids } = request
  const { state, started } = progress
  const step = position[state.phase]
  const label = state.phase === 'thinking' ? '模型正在思考'
    : state.phase === 'waiting' && !config.stream ? '请求已发出，等待完整答复'
    : stages[step].description
  return (
    <>
      <div className="ai-body ai-progress">
        <div className="ai-progress-top">
          <span>{providers[config.provider].title} · {config.model}</span>
          <span>{modes[mode]}</span>
        </div>
        <h3 role="status">{label}</h3>
        <div className="ai-meter" role="progressbar" aria-label="模型校对进度" aria-valuetext={label}>
          {stages.map(({ label }, i) => (
            <span key={label} className={i < step ? 'ai-finished' : i === step ? 'ai-running' : ''} />
          ))}
        </div>
        <ol aria-label="校对阶段" className="ai-phases">
          {stages.map(({ label }, i) => (
            <li key={label} aria-current={i === step ? 'step' : undefined} data-done={i < step}>
              {i < step && <Check />}{label}
            </li>
          ))}
        </ol>
        <Elapsed started={started} limit={reviewTimeout(config)} stream={config.stream} />
        <dl className="ai-progress-data">
          <div><dt>发送范围</dt><dd>{scopes[plan.scope]} · {plan.count.toLocaleString()} 字符</dd></div>
          <div><dt>本次技能</dt><dd>{ids.map(skillTitle).join('、')}</dd></div>
          <div><dt>有效答复</dt><dd>{'received' in state ? '已收到 ' + state.received.toLocaleString() + ' 字符' : '等待正文'}</dd></div>
        </dl>
      </div>
      <div className="ai-footer ai-progress-footer">
        <small>取消会停止接收，服务商仍可能计费。</small>
        <button type="button" className="ai-link" onClick={cancel}><Square />取消请求</button>
      </div>
    </>
  )
}
