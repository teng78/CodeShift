import type { Comparison, RecurringPattern } from './types'

const opener = /^(此外|除此之外|同时|然而|因此|总的来说|综上所述|值得注意的是|首先|其次|最后|例如)[，,：:]/u
const parallel = /不仅[^，,。；！？\uE000\uE001]{1,60}[，,]\s*(?:也|还|而且)/u

// Only fixed labels and a few document locations leave the worker. Count each
// pattern once per sentence, regardless of how many rewrites are considered.
export function trackPatterns(stats: Comparison) {
  const entries = new Map<string, RecurringPattern>()
  function record(label: string, phase: 'before' | 'after', where: string) {
    let row = entries.get(label)
    if (!row) {
      row = { label, before: 0, after: 0, locations: [] }
      entries.set(label, row)
    }
    row[phase]++
    if (phase === 'after' && row.locations.length < 3 && !row.locations.includes(where)) row.locations.push(where)
    if (row[phase] === 3 && !stats.patterns?.includes(row)) (stats.patterns ??= []).push(row)
  }
  return (phase: 'before' | 'after') => (masked: string, where: string) => {
    for (const part of masked.split(/[。！？\n]/u)) {
      const sentence = part.trimStart()
      const opening = opener.exec(sentence)
      if (opening) record('句首“' + opening[1] + '”', phase, where)
      if (parallel.test(sentence)) record('不仅……还 / 也 / 而且……', phase, where)
    }
  }
}
