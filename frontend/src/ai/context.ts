import { createContext } from 'react'
import type { Config } from './models'

export const ModelContext = createContext<{
  config?: Config
  save: (config?: Config) => void
}>({ save: () => {} })
