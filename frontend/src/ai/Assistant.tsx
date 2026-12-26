import { lazy, Suspense, useContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Bot, SlidersHorizontal } from 'lucide-react'
import { ModelContext } from './context'
import type { Config } from './models'
import type { Source } from './documents'
import type { Area } from './skills'
import './assistant.css'

const ReviewDialog = lazy(() => import('./ReviewDialog'))

// This provider lives above the four routes. No key, text or model history
// is persisted or synced with a different tab.
export function AssistantProvider({ children }: { children: ReactNode }) {
  const [config, save] = useState<Config>()
  return <ModelContext.Provider value={{ config, save }}>{children}</ModelContext.Provider>
}

type Props = { source?: () => Source; passage?: string; area?: Area }

export function Assistant({ source, passage, area }: Props) {
  const { config } = useContext(ModelContext)
  const [open, setOpen] = useState<{ parent: Element; input?: Source }>()
  return (
    <>
      <button
        type="button"
        className={passage ? 'ai-passage' : source ? 'ai-action' : 'ai-settings'}
        aria-haspopup="dialog"
        aria-label={passage ? 'AI 校对本段 · ' + passage : source ? 'AI 校对' : 'AI 设置'}
        title={source ? '选择技能与发送范围' : config ? '已设置 ' + config.model : '可选，使用自己的模型'}
        onClick={e => setOpen({ parent: e.currentTarget.closest('.cs') ?? document.body, input: source?.() })}
      >
        {source ? (
          <>
            <Bot />
            {passage ? 'AI 校对本段' : 'AI 校对'}
          </>
        ) : (
          <>
            <SlidersHorizontal />
            AI 设置{config && <span aria-label="已设置" />}
          </>
        )}
      </button>
      {open &&
        createPortal(
          <Suspense
            fallback={
              <span role="status" className="ai-loading">
                正在加载校对工具…
              </span>
            }
          >
            <ReviewDialog area={open.input?.area ?? area ?? 'code'} source={open.input} close={() => setOpen(undefined)} />
          </Suspense>,
          open.parent
        )}
    </>
  )
}
