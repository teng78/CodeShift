export type Change = {
  line: number
  before: string
  revisedLine?: number
  after?: string
  gap?: { added: number; context: string[] }
}
export const previewLimit = 300

// Deletions use source coordinates. Insertions use output coordinates.
// Anchor each new gap to its next line so the remaining rows stay aligned.
export function changedRows(original: string, edited: string, removedLines: number[], blankRuns?: ReadonlyMap<number, number>) {
  const before = original.split(/\r?\n/)
  const after = edited.split(/\r?\n/)
  const removed = new Set(removedLines)
  const changes: Change[] = []
  let next = 0
  for (let i = 0; i < before.length && changes.length <= previewLimit; i++) {
    const line = i + 1
    if (removed.has(line)) {
      changes.push({ line, before: before[i] })
      continue
    }
    const added = blankRuns?.get(next + 1)
    if (added) {
      // Capture the preceding line, original blank lines and inserted lines for an expandable preview.
      let start = Math.max(0, next - 1)
      while (start > 0 && next - start < 8 && !after[start]?.trim()) start--
      next += added
      const gap = { added, context: after.slice(start, next) }
      changes.push({ line, before: before[i], revisedLine: next + 1, after: after[next], gap })
    } else if (before[i] !== after[next]) {
      changes.push({ line, before: before[i], revisedLine: next + 1, after: after[next] })
    }
    next++
  }
  return changes
}

// Display all lines consumed by a rewrite before its replacement.
export function groupChanges(changes: Change[], byLine: Map<number, string[]>) {
  const groups: { rows: Change[]; labels: string[] }[] = []
  for (const row of changes.slice(0, previewLimit)) {
    const previous = groups.at(-1)
    const labels = byLine.get(row.line) ?? []
    if (previous?.labels.length && !labels.length && row.revisedLine === undefined &&
      previous.rows.at(-1)?.line === row.line - 1) {
      previous.rows.push(row)
    } else {
      groups.push({ rows: [row], labels })
    }
  }
  return groups
}
