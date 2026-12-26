import { useContext, useEffect, useRef, useState } from 'react'
import { Bot, SlidersHorizontal, X } from 'lucide-react'
import { ModelContext } from './context'
import { areas, buildSystem, defaultSkills } from './skills'
import { readDraft, type Draft, type Source } from './documents'
import { buildPlan, checkReply, firstSelection } from './review'
import { sendReview } from './models'
import ModelSettings from './ModelSettings'
import SelectionForm, { type Choices } from './SelectionForm'
import Preview, { type RequestPreview } from './Preview'
import Recommendations, { type Answer } from './Recommendations'
import { useDraftGuard } from '../humanities/useDraftGuard'

type Props = { source?: Source; close: () => void }

export default function ReviewDialog({ source, close }: Props) {
  const { config, save } = useContext(ModelContext)
  const [settings, setSettings] = useState(!source || !config)
  const [draft, setDraft] = useState<Draft>()
  const [choices, setChoices] = useState<Choices>()
  const [preview, setPreview] = useState<RequestPreview>()
  const [answer, setAnswer] = useState<Answer>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const [dirty, setDirty] = useState(false)
  useDraftGuard(dirty, '离开会清除已勾选的 AI 修改和本页文稿。确定放弃吗？')
  const request = useRef<AbortController | null>(null)
  const title = settings
    ? 'AI 设置'
    : answer
      ? '逐项核对建议'
      : preview
        ? '确认发送内容'
        : areas[source!.area] + ' · AI 校对'

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => {
      request.current?.abort()
      request.current = null
      if (element.open) element.close?.()
    }
  }, [])
  useEffect(() => {
    dialog.current?.querySelector('h2')?.focus({ preventScroll: true })
    const body = dialog.current?.querySelector('.ai-body')
    if (body) body.scrollTop = 0
  }, [title])
  useEffect(() => {
    if (settings || !source || draft) return
    const controller = new AbortController()
    readDraft(source, controller.signal)
      .then(doc => {
        if (controller.signal.aborted) return
        const selection = source.selection ?? firstSelection(doc.text, source.area, source.focus)
        if (source.focus && selection.start === selection.end)
          setError('在当前修改稿中无法唯一定位该段，请重新划选文字。')
        setDraft(doc)
        setChoices({
          scope: 'fragment',
          ids: defaultSkills(source.area),
          goal: '',
          selection,
        })
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : '未能读取原文。')
      })
    return () => controller.abort()
  }, [source, settings, draft])

  function discard() {
    return !dirty || window.confirm('关闭后会清除已勾选的 AI 修改。请先下载或复制需要的内容。确定放弃吗？')
  }
  function dismiss() {
    if (discard()) close()
  }
  function prepare() {
    if (!source || !draft || !choices || !config) return
    try {
      const plan = buildPlan(draft.text, choices.selection, choices.scope, choices.goal, source.terms)
      const system = buildSystem(source.area, choices.ids)
      setError('')
      setPreview({ plan, system, config })
    } catch (err) {
      setError(err instanceof Error ? err.message : '无法生成预览。')
    }
  }
  function cancel() {
    request.current?.abort()
    request.current = null
    setBusy(false)
    setError('已取消接收。已经发送的内容无法撤回，服务商仍可能计费。')
  }
  async function send() {
    if (request.current || !preview || !source || !draft) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    const timer = window.setTimeout(() => controller.abort(), 110000)
    try {
      const response = await sendReview(
        preview.config,
        {
          system: preview.system,
          content: preview.plan.content,
        },
        controller.signal
      )
      if (request.current !== controller) return
      controller.signal.throwIfAborted()
      const result = checkReply(response.content, preview.plan, source.area, source.terms ?? [], draft.text)
      setAnswer({ ...result, model: response.model, tokens: response.tokens })
      setPreview(undefined)
    } catch (err) {
      if (request.current === controller)
        setError(
          controller.signal.aborted
            ? '等待模型超时。请检查服务状态或缩小范围。'
            : err instanceof Error
              ? err.message
              : '请求失败，请检查接口和设置。'
        )
    } finally {
      window.clearTimeout(timer)
      if (request.current === controller) {
        request.current = null
        setBusy(false)
      }
    }
  }

  return (
    <dialog
      ref={dialog}
      className="ai-dialog"
      aria-labelledby="ai-title"
      onCancel={e => {
        e.preventDefault()
        dismiss()
      }}
    >
      <div className="ai-heading">
        <h2 id="ai-title" tabIndex={-1}>
          {settings ? <SlidersHorizontal /> : <Bot />}
          {title}
        </h2>
        <button type="button" className="cs-icon" aria-label="关闭 AI 面板" onClick={dismiss}>
          <X />
        </button>
      </div>
      {settings ? (
        <ModelSettings
          initial={config}
          reviewing={!!source}
          close={() => (source && config ? setSettings(false) : close())}
          save={value => {
            save(value)
            if (!source || !value) close()
            else setSettings(false)
          }}
        />
      ) : !source || !draft || !choices || !config ? (
        <div className="ai-body">{error ? <p role="alert">{error}</p> : <p role="status">正在本机读取文字…</p>}</div>
      ) : answer ? (
        <Recommendations
          area={source.area}
          draft={draft}
          terms={source.terms ?? []}
          result={answer}
          dirty={setDirty}
          back={() => {
            if (!discard()) return
            setDirty(false)
            setAnswer(undefined)
          }}
        />
      ) : preview ? (
        <Preview
          value={preview}
          error={error}
          sending={busy}
          send={send}
          cancel={cancel}
          back={() => {
            setPreview(undefined)
            setError('')
          }}
        />
      ) : (
        <SelectionForm
          config={config}
          source={source}
          draft={draft}
          value={choices}
          error={error}
          change={value => {
            setChoices(value)
            setError('')
          }}
          settings={() => {
            setError('')
            setSettings(true)
          }}
          preview={prepare}
        />
      )}
    </dialog>
  )
}
