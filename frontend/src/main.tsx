import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import GuardedApp from './GuardedApp'
import './styles.css'

const router = createBrowserRouter([{ path: '*', element: <GuardedApp /> }])
createRoot(document.getElementById('root')!).render(<StrictMode><RouterProvider router={router} /></StrictMode>)
