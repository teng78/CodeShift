import type { Options } from '../lab/style'

// Neither text rules nor the comparison index can see inside opaque spans.
// Keep the stack across paragraphs, including quotes split by a TeX command.
export const book = '\uE000', protectedSpan = '\uE001'
const pairs = new Map(Object.entries({ '“': '”', '‘': '’', '「': '」', '『': '』', '《': '》', '〈': '〉', '"': '"' }))
const literalToken = /(?:https?:\/\/[^\s，。！？；“”《》]+|\[[\d ,，\-–—]+\]|【[^】\n]{1,100}】|\x60[^\x60\r\n]+\x60|\\\([^\r\n]*?\\\)|\\\[[^\r\n]*?\\\]|\$\$[^$\r\n]+\$\$|\$[^$\r\n]+\$)/uy

export class ProseShield {
  private closing: string[] = []
  private terms: string[]
  private references = false
  private codeFence = ''
  private mathClose = ''

  constructor(options: Pick<Options, 'protectedTerms'>) {
    this.terms = (options.protectedTerms ?? []).filter(Boolean).sort((a,b) => b.length - a.length)
  }

  copy() {
    const copy = new ProseShield({})
    copy.terms = this.terms
    copy.references = this.references
    copy.closing = [...this.closing]
    copy.codeFence = this.codeFence
    copy.mathClose = this.mathClose
    return copy
  }

  get open() { return this.closing.length > 0 }

  mask(source: string) {
    const spans: string[] = []
    const skip = { masked: '', spans, skip: true }
    if (!this.open && !this.mathClose) {
      const fence = /^\s*(\x60{3,}|~{3,})/u.exec(source)?.[1]
      if (this.codeFence) {
        if (fence?.startsWith(this.codeFence)) this.codeFence = ''
        return skip
      }
      if (fence) { this.codeFence = fence; return skip }
      if (/^\s*(?:参考文献|参考资料|引用文献|References)[：:]?\s*$/iu.test(source)) this.references = true
      if (this.references || /^\s*>/u.test(source)) return skip
    }
    if (!source.trim()) return skip
    if (/[\uE000\uE001]/u.test(source)) return skip
    if (!this.open && !this.mathClose && !this.terms.length && !/[h“‘「『《〈"【[$\x60\\]/u.test(source))
      return { masked: source, spans, skip: false }
    let masked = '', plain = 0
    for (let i = 0; i < source.length;) {
      if (!this.open) {
        const opener = !this.mathClose && (source.startsWith('$$', i) ? '$$' : source.startsWith('\\[', i) ? '\\[' : '')
        if (opener) this.mathClose = opener === '$$' ? '$$' : '\\]'
        if (this.mathClose) {
          const close = source.indexOf(this.mathClose, i + (opener ? 2 : 0))
          const end = close < 0 ? source.length : close + 2
          spans.push(source.slice(i, end))
          masked += source.slice(plain, i) + protectedSpan
          i = end
          plain = end
          if (close >= 0) this.mathClose = ''
          continue
        }
      }
      const start = i
      const title = !this.open && source[i] === '《'
      literalToken.lastIndex = i
      const literal = !this.open && (this.terms.find(t => source.startsWith(t, i)) || literalToken.exec(source)?.[0])
      if (literal) i += literal.length
      else if (this.open || pairs.has(source[i])) {
        do {
          const c = source[i++]
          if (c === this.closing.at(-1)) this.closing.pop()
          else if (pairs.has(c)) this.closing.push(pairs.get(c)!)
        } while (i < source.length && this.open)
      } else { i++; continue }
      spans.push(source.slice(start, i))
      masked += source.slice(plain, start) + (title ? book : protectedSpan)
      plain = i
    }
    masked += source.slice(plain)
    return { masked, spans, skip: false }
  }
}

export function restore(masked: string, spans: string[]) {
  let index = 0
  return masked.replace(/[\uE000\uE001]/gu, () => spans[index++])
}
