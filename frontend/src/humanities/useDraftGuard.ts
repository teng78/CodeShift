import { createContext, useContext, useEffect, type RefObject } from 'react'
import { useLocation } from 'react-router-dom'

export const DraftPrompt = createContext<RefObject<Map<symbol, string>> | null>(null)

// This workspace intentionally keeps manuscripts out of local storage.
export function useDraftGuard(enabled: boolean, message = '离开会清除当前文稿和修改。请先复制或下载需要保留的内容。确定离开吗？') {
  const promptRef = useContext(DraftPrompt)
  const { pathname } = useLocation()
  useEffect(() => {
    if (!enabled) return
    const prompts = promptRef?.current
    const key = Symbol()
    prompts?.set(key, message)
    const leave = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true }
    const navigate = (event: MouseEvent) => {
      if (event.button || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('.cs-header a[href]')
      if (!link || link.target || link.pathname === pathname) return
      if (!window.confirm(message)) event.preventDefault()
    }
    window.addEventListener('beforeunload', leave)
    if (!promptRef) document.addEventListener('click', navigate, true)
    return () => {
      window.removeEventListener('beforeunload', leave)
      document.removeEventListener('click', navigate, true)
      prompts?.delete(key)
    }
  }, [enabled, pathname, promptRef, message])
}
