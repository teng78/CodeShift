export const levels = ['light', 'standard', 'deep'] as const
export type Level = typeof levels[number]
export const levelNames: Record<Level, string> = {
  light: '轻度精简', standard: '标准改写', deep: '深度重组',
}
export type LocalOptions = { level: Level; reference?: string; auto?: boolean }
export type ChoiceMap = Record<number, Level>
export type Variant = { after: string; reasons: string[] }
export type Versions = Record<Level, Variant>
export type Match = { count: number; excerpt: string; where: string }
export type Hits = { internal?: Match; reference?: Match }
export type RecurringPattern = { label: string; before: number; after: number; locations: string[] }
export type Comparison = {
  patterns?: RecurringPattern[]
  internal: { before: number; after: number }
  reference?: { before: number; after: number }
  limited: boolean
  additional?: { where: string; match: Match }[]
  additionalCount?: number
}
export const referenceLimit = 100_000
export const matchLength = 12
