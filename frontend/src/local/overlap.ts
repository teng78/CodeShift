import type { Change, Options } from '../lab/style'
import { ProseShield } from './shield'
import { trackPatterns } from './patterns'
import { matchLength, referenceLimit, type Comparison, type Hits, type Level, type Match } from './types'

const bodyLimit = 180_000
const runs = new RegExp('[A-Za-z0-9\\u3400-\\u9fff]{' + matchLength + ',}', 'gu')

// Each window is stored exactly, never as a lossy hash. Offsets across runs
// are unique so two overlapping copies of a single occurrence cannot match.
class Index {
  private starts: { offset: number; where: string }[] = []
  private windows = new Map<string, number>()
  private shield: ProseShield
  offset = 0
  limited = false
  private observe?: (masked: string, where: string) => void
  constructor(options: Options, observe?: (masked: string, where: string) => void) {
    this.shield = new ProseShield(options)
    this.observe = observe
  }

  where(position: number) {
    let low = 0, high = this.starts.length
    while (low + 1 < high) {
      const mid = (low + high) >> 1
      if (this.starts[mid].offset <= position) low = mid
      else high = mid
    }
    return this.starts[low].where
  }

  scan(text: string, where: string, reference?: Index, preview = false): Hits {
    const { masked } = (preview ? this.shield.copy() : this.shield).mask(text)
    if (!preview && masked) this.observe?.(masked, where)
    if (masked.length < matchLength) return {}
    const internal = new Coverage(), external = new Coverage()
    const trial = preview ? new Map<string, number>() : undefined
    let offset = this.offset
    for (const match of masked.replace(/[ \u3000\t]/gu, '').matchAll(runs)) {
      if (offset >= bodyLimit) break
      const run = match[0].slice(0, bodyLimit - offset)
      if (run.length !== match[0].length && !preview) this.limited = true
      if (!preview && offset === this.offset) this.starts.push({ offset, where })
      internal.newRun()
      external.newRun()
      for (let i = 0; i <= run.length - matchLength; i++) {
        const key = run.slice(i, i + matchLength)
        if (/^\d+$/u.test(key)) continue
        const earlier = this.windows.get(key) ?? trial?.get(key)
        if (earlier === undefined) (trial ?? this.windows).set(key, offset + i)
        else if (earlier + matchLength <= offset + i) internal.add(i, earlier, run)
        const source = reference?.windows.get(key)
        if (source !== undefined) external.add(i, source, run)
      }
      offset += run.length
    }
    if (!preview) {
      this.offset = offset
      if (offset >= bodyLimit) this.limited = true
    }
    const result: Hits = {}
    if (internal.count) result.internal = internal.result(this, preview ? where : undefined)
    if (external.count && reference) result.reference = external.result(reference)
    return result
  }
}

// Merge intersecting matching windows for the count. The excerpt, unlike the
// union, must also be contiguous at its source location.
class Coverage {
  count = 0
  private end = -1
  private origin = -1
  private start = 0
  private best = 0
  private position = 0
  private excerpt = ''

  newRun() { this.end = -1 }

  add(at: number, origin: number, run: string) {
    if (at + matchLength !== this.end + 1 || this.origin + 1 !== origin) this.start = at
    this.count += at + matchLength - Math.max(at, this.end)
    this.end = at + matchLength
    this.origin = origin
    const length = this.end - this.start
    if (length > this.best && this.best < 56) {
      this.best = length
      this.position = origin - (at - this.start)
      this.excerpt = run.slice(this.start, this.end)
    }
  }
  result(index: Index, previewWhere?: string): Match {
    return { count: this.count, excerpt: this.excerpt, where: previewWhere ?? index.where(this.position) }
  }
}

const count = (hit?: Match) => hit?.count ?? 0
export function hasHits(hits?: Hits) { return Boolean(hits?.reference || hits?.internal) }
function improves(a: Hits, b: Hits) {
  const internal = count(a.internal) - count(b.internal)
  const reference = count(a.reference) - count(b.reference)
  return internal <= 0 && reference <= 0 && internal + reference < 0
}

export type Projection = (text: string) => string
export class ComparisonTracker {
  private before: Index
  private after: Index
  private reference?: Index
  readonly stats: Comparison = { internal: { before: 0, after: 0 }, limited: false }

  constructor(options: Options) {
    const patterns = options.paper && options.evidence ? trackPatterns(this.stats) : undefined
    this.before = new Index(options, patterns?.('before'))
    this.after = new Index(options, patterns?.('after'))
    const reference = options.local?.reference
    if (reference?.trim()) {
      if (reference.length > referenceLimit) throw new Error('对照材料过长，请分段比对。')
      this.reference = new Index(options)
      this.stats.reference = { before: 0, after: 0 }
      reference.split(/\r\n?|\n/u).forEach((line, i) => {
        if (line.trim()) this.reference!.scan(line, '第 ' + (i + 1) + ' 行')
      })
    }
  }

  private record(hits: Hits, phase: 'before' | 'after') {
    this.stats.internal[phase] += count(hits.internal)
    if (this.stats.reference) this.stats.reference[phase] += count(hits.reference)
    this.stats.limited = this.before.limited || this.after.limited
    return hits
  }

  original(text: string, where: string) {
    return this.record(this.before.scan(text, where, this.reference), 'before')
  }

  // Revising an earlier line can introduce a match in a later unchanged
  // paragraph. Surface that location without renumbering any review rows.
  unchanged(text: string, where: string, before: Hits, project?: Projection) {
    const match = this.final(text, where, before, project)?.after.internal
    if (!match) return
    const extras = this.stats.additional ??= []
    this.stats.additionalCount = (this.stats.additionalCount ?? 0) + 1
    if (extras.length < 100) extras.push({ where, match })
  }

  recommend(change: Change, where: string, project?: Projection) {
    const text = change.after
    const view = (value: string) => project ? project(value) : value
    let recommended: Level | undefined
    if (change.versions) {
      let best = this.after.scan(view(text), where, this.reference, true)
      if (hasHits(best)) {
        // Prefer a rewrite in a tie. Keep the original when it beats every
        // edit on at least one measure and performs no worse on the other.
        for (const level of ['standard', 'deep', 'light'] as const) {
          const variant = change.versions[level]
          if (variant.after === text) continue
          const next = this.after.scan(view(variant.after), where, this.reference, true)
          if (improves(next, best)) { recommended = level; best = next }
          if (!hasHits(best)) break
        }
      }
    }
    return recommended
  }

  final(text: string, where: string, before: Hits, project?: Projection) {
    const after = this.record(this.after.scan(project ? project(text) : text, where, this.reference), 'after')
    return hasHits(before) || hasHits(after) ? { before, after } : undefined
  }
}
