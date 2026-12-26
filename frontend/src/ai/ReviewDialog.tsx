import { useContext, useEffect, useRef, useState } from 'react'
import { Bot, SlidersHorizontal, X } from 'lucide-react'
import { ModelContext } from './context'
import { areas, buildSystem, type Area } from './skills'
import { readDraft, type Draft, type Source } from './documents'
import { buildPlan, checkReply, firstSelection } from './review'
import { providers, reviewTimeout, sendReview, type Config } from './models'
import { recommend, voiceProfile } from './coaching'
import ModelSettings from './ModelSettings'
import SelectionForm, { type Choices } from './SelectionForm'
import Preview, { type RequestPreview } from './Preview'
import Recommendations from './Recommendations'
import type { Answer } from './checklist'
import ReviewProgress, { ReadingProgress, type Progress } from './ReviewProgress'
import { useDraftGuard } from '../humanities/useDraftGuard'
import './review.css'

type Props = { source?: Source; area: Area; close: () => void }
type Saved = { url: string; name: string; downloaded: boolean }

export default function ReviewDialog({ source, area, close }: Props) {
  const { config, save } = useContext(ModelContext)
  const [settings, setSettings] = useState<'edit' | 'preview' | undefined>(source ? undefined : 'edit')
  const [draft, setDraft] = useState<Draft>()
  const [choices, setChoices] = useState<Choices>()
  const [preview, setPreview] = useState<RequestPreview>()
  const [answer, setAnswer] = useState<Answer>()
  const [progress, setProgress] = useState<Progress>()
  const [previous, setPrevious] = useState<Saved>()
  const [round, setRound] = useState(0)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const [dirty, setDirty] = useState(false)
  const request = useRef<AbortController | null>(null)
  const unsaved = dirty || (!!previous && !previous.downloaded)
  useDraftGuard(unsaved || !!progress, progress
    ? '离开会中止 AI 校对并清除未保存的修改。已发送的内容无法撤回。确定离开吗？'
    : '离开会清除未保存的 AI 修改。请先下载或复制需要的内容。确定离开吗？')
  const composing = !settings && !!draft && !answer && !preview
  const title = settings ? 'AI 设置' : progress ? '校对进度' : answer ? '逐项核对建议'
    : preview ? '确认发送内容' : areas[area] + ' · AI 校对'

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => {
      request.current?.abort()
      request.current = null
      if (element.open) element.close?.()
    }
  }, [])
  const lastUrl = previous?.url
  useEffect(() => () => { if (lastUrl) URL.revokeObjectURL(lastUrl) }, [lastUrl])
  useEffect(() => {
    dialog.current?.querySelector('h2')?.focus({ preventScroll: true })
    const body = dialog.current?.querySelector('.ai-body')
    if (body) body.scrollTop = 0
  }, [title, composing])
  useEffect(() => {
    if (settings || !source || draft) return
    const controller = new AbortController()
    readDraft(source, controller.signal)
      .then(doc => {
        if (controller.signal.aborted) return
        const selection = source.selection ?? firstSelection(doc.text, area, source.focus)
        if (source.focus && selection.start === selection.end)
          setError('在当前修改稿中无法唯一定位该段，请重新划选文字。')
        setDraft(doc)
        setChoices({ scope: 'fragment', goal: '', sample: '', selection, mode: 'single' })
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : '未能读取原文。')
      })
    return () => controller.abort()
  }, [area, source, settings, draft])

  function discard() {
    return !dirty || window.confirm('将清除已勾选的 AI 修改。请先下载或复制需要的内容。确定放弃吗？')
  }
  function dismiss() {
    if (progress) {
      if (!window.confirm('确定关闭并停止接收吗？本页未保存的修改会清除，已发送的内容无法撤回。')) return
    } else if (unsaved && !window.confirm('关闭后会清除未保存的修改。确定放弃吗？')) return
    close()
  }
  function prepare(using?: Config) {
    if (!source || !draft || !choices) return
    try {
      const plan = buildPlan(draft.text, choices.selection, choices.scope, choices.goal, source.terms)
      const { mode } = choices
      const target = draft.text.slice(plan.target.start, plan.target.end)
      const ids = choices.ids ?? recommend(area, target, source.course, source.terms, source.file.name).ids
      const voice = ids.includes('personal-voice') ? voiceProfile(choices.sample) : undefined
      const system = buildSystem(area, ids, { mode, voice, course: source.course })
      setError('')
      if (!using) setSettings('preview')
      else setPreview({ plan, system, config: using, ids, mode, voice })
    } catch (err) {
      setError(err instanceof Error ? err.message : '无法生成预览。')
    }
  }
  function cancel() {
    request.current?.abort()
    request.current = null
    setProgress(undefined)
    setError('已取消接收。已经发送的内容无法撤回，服务商仍可能计费。')
  }
  async function send() {
    if (request.current || !preview || !source || !draft) return
    const controller = new AbortController()
    request.current = controller
    const started = performance.now()
    function update(state: Progress['state']) {
      if (request.current === controller && !controller.signal.aborted) setProgress({ started, state })
    }
    update({ phase: preview.config.stream ? 'connecting' : 'waiting' })
    setError('')
    const timer = window.setTimeout(() => controller.abort(), reviewTimeout(preview.config))
    try {
      const response = await sendReview(preview.config,
        { system: preview.system, content: preview.plan.content }, controller.signal, update)
      if (request.current !== controller) return
      controller.signal.throwIfAborted()
      update({ phase: 'checking', received: [...response.content].length })
      // Yield to the browser before potentially expensive local comparisons.
      await new Promise(resolve => window.setTimeout(resolve, 0))
      if (request.current !== controller) return
      controller.signal.throwIfAborted()
      const { plan, ids, mode } = preview
      const result = checkReply(response.content, plan, area, source.terms ?? [], draft.text, {
        ids, mode, filename: source.file.name,
      })
      setAnswer({ ...result, model: response.model, tokens: response.tokens, mode, ids,
        duration: performance.now() - started, target: plan.target, scope: plan.scope,
        targets: plan.blocks.filter(b => b.id.startsWith('T')) })
      setPreview(undefined)
    } catch (err) {
      if (request.current === controller)
        setError(controller.signal.aborted ? '等待模型超时。请检查服务状态或缩小范围。'
          : err instanceof Error ? err.message : '请求失败，请检查接口和设置。')
    } finally {
      window.clearTimeout(timer)
      if (request.current === controller) {
        request.current = null
        setProgress(undefined)
      }
    }
  }
  function continueEditing(text: string, blob: Blob, downloaded: boolean) {
    if (!draft || !choices || !answer) return
    setPrevious({ url: URL.createObjectURL(blob), name: draft.name, downloaded })
    setDraft({ ...draft, text, name: draft.name.replace(/-AI校对(?:-第\d+轮)?(?=\.[^.]+$|$)/u, '-AI校对-第' + (round + 2) + '轮') })
    const start = answer.target.start
    const end = answer.target.end + text.length - draft.text.length
    const selection = choices.scope === 'full' ? firstSelection(text, area) : { start, end }
    setChoices({ ...choices, scope: 'fragment', selection, goal: '' })
    setRound(round + 1)
    setDirty(false)
    setAnswer(undefined)
  }

  return (
    <dialog ref={dialog} className="ai-dialog" aria-labelledby="ai-title"
      data-view={composing ? 'compose' : answer ? 'result' : settings ? 'settings' : 'review'}
      onCancel={e => { e.preventDefault(); dismiss() }}>
      <div className="ai-heading">
        <h2 id="ai-title" tabIndex={-1}>{settings ? <SlidersHorizontal /> : <Bot />}{title}</h2>
        {composing && <button type="button" className="ai-switch" title={config ? '更换模型' : '选择模型'}
          aria-label={config ? '更换模型，当前为 ' + providers[config.provider].title + ' · ' + config.model : '选择模型'}
          onClick={() => { setError(''); setSettings('edit') }}>
          <SlidersHorizontal /><span>{config ? providers[config.provider].title + ' · ' + config.model : '选择模型'}</span>
        </button>}
        <button type="button" className="cs-icon" aria-label="关闭 AI 面板" onClick={dismiss}><X /></button>
      </div>
      {settings ? (
        <ModelSettings area={area} initial={config} reviewing={!!source}
          close={() => source ? setSettings(undefined) : close()}
          save={value => {
            save(value)
            if (!source || !value) {
              if (source && !value && previous) setSettings(undefined)
              else close()
            } else {
              setSettings(undefined)
              if (settings === 'preview') prepare(value)
            }
          }}/>
      ) : !source || !draft || !choices ? <ReadingProgress error={error} />
        : answer ? (
          <Recommendations area={area} draft={draft} terms={source.terms ?? []} result={answer}
            dirty={setDirty} next={continueEditing}
            onSave={() => {
              setDirty(false)
              // This copy already includes all edits carried over from the previous round.
              setPrevious(last => last && { ...last, downloaded: true })
            }}
            back={() => { if (discard()) { setDirty(false); setAnswer(undefined) } }} />
        ) : preview && progress ? <ReviewProgress request={preview} progress={progress} cancel={cancel}/>
        : preview ? (
          <Preview value={preview} error={error} send={send}
            back={() => { setPreview(undefined); setError('') }} />
        ) : (
          <>
            {previous && <div className="ai-previous">
              第 {round + 1} 轮 · 已载入上轮修改稿，发送范围已恢复为片段
              <a href={previous.url} download={previous.name} onClick={() => setPrevious({...previous, downloaded: true})}>
                下载上轮修改稿
              </a>
            </div>}
            <SelectionForm configured={!!config} source={source} draft={draft} value={choices} round={round} error={error}
              change={patch => {
                setChoices(last => last && ({...last,...patch}))
                setError('')
              }}
              preview={() => prepare(config)}/>
          </>
        )}
    </dialog>
  )
}
