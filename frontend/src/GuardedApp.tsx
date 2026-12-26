import { useCallback, useEffect, useRef } from 'react'
import { useBlocker, type BlockerFunction } from 'react-router-dom'
import { DraftPrompt } from './humanities/useDraftGuard'
import App from './App'

// A data router intercepts browser back/forward as well as in-app links.
export default function GuardedApp() {
  const prompt = useRef(new Map<symbol, string>())
  const block = useCallback<BlockerFunction>(({ currentLocation, nextLocation }) => {
    const latest = Array.from(prompt.current.values()).at(-1)
    return currentLocation.pathname !== nextLocation.pathname && !!latest && !window.confirm(latest)
  }, [])
  const blocker = useBlocker(block)
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset()
  }, [blocker])
  return (
    <DraftPrompt.Provider value={prompt}>
      <App />
    </DraftPrompt.Provider>
  )
}
