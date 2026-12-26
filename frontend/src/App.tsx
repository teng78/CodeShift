import { lazy, Suspense } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { AssistantProvider } from './ai/Assistant'

const Workspace = lazy(() => import('./rewrite/Workspace'))
const LabWorkspace = lazy(() => import('./lab/LabWorkspace'))
const Humanities = lazy(() => import('./humanities/Humanities'))
const previousRoutes = ['check', 'new', 'runs', 'history', 'rules']

export default function App() {
  return (
    <Suspense fallback={<main role="status">正在加载工作区…</main>}>
      <AssistantProvider><Routes>
        <Route index element={<Workspace />} />
        <Route path="lab" element={<LabWorkspace />} />
        <Route path="humanities" element={<Humanities key="humanities" />} />
        <Route path="paper" element={<Humanities key="paper" paper />} />
        {previousRoutes.map(path =>
          <Route key={path} path={path + '/*'} element={<Navigate to="/" replace />} />
        )}
        <Route path="*" element={
          <main className="page narrow">
            <p className="eyebrow">404</p>
            <h1>页面不存在</h1>
            <Link className="button" to="/">返回首页</Link>
          </main>
        } />
      </Routes></AssistantProvider>
    </Suspense>
  )
}
