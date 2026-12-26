// Recognize a conservative subset of line comments. Avoid confusing floor
// division, string literals, a URL, or a preprocessor directive with prose.
export function commentMarker(filename?: string) {
  if (!filename) return '//'
  if (/\.(py|pyw|sh|bash|rb|ya?ml|r|toml|pl|ps1|jl|conf|zsh|mk|cmake)$/i.test(filename)
    || /^(makefile|cmakelists\.txt|dockerfile)$/i.test(filename)) return '#'
  if (/\.(sql|lua|vhd|vhdl|hs)$/i.test(filename)) return '--'
  if (/\.(tex|latex|xelatex|m)$/i.test(filename)) return '%'
  if (/\.(c|cc|cxx|cpp|h|hpp|cs|js|jsx|tsx|ts|mjs|go|rs|java|kt|scala|dart|swift|v|sv|vh|svh|php)$/i.test(filename)) return '//'
  return ''
}

export function commentStart(line: string, mark: string) {
  if (!mark) return -1
  const i = line.indexOf(mark)
  if (i < 0 || /["'\x60]|\/\*|:$/u.test(line.slice(0, i)) || line.startsWith('#!', i)) return -1
  if ((mark === '#' || mark === '--') && i > 0 && !/\s/u.test(line[i - 1])) return -1
  return i
}

export function commentSignal(text: string, filename?: string) {
  const mark = commentMarker(filename)
  if (!mark) return
  let offset = 0
  for (const line of text.split('\n')) {
    const at = commentStart(line, mark)
    if (at >= 0 && line.slice(at + mark.length).trim()) {
      const start = offset + at
      const excerpt = line.slice(at, at + 42).trimEnd()
      return { id: 'lean-comments', start, end: start + excerpt.length, excerpt,
        reason: '有源码注释，可检查是否只是复述动作' }
    }
    offset += line.length + 1
  }
}
