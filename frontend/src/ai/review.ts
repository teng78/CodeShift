import { commentMarker, commentStart } from './comments'
import type { Area, Mode } from './skills'

export type Scope = 'fragment' | 'context' | 'full'
export const scopes: Record<Scope, string> = { fragment: '仅选中片段', context: '关联上下文', full: '当前文件全文' }
export type Selection = { start: number; end: number }
type Block = { id: string; text: string; offset: number }
export type Plan = { blocks: Block[]; content: string; scope: Scope; count: number; target: Selection }
type Version = { after: string; blocked: string }
export type VersionName = 'after' | 'alternative'
export type Suggestion = Version & {
  before: string
  offset: number
  reason: string
  id: string
  skill?: string
  alternative?: Version
}
export type ReviewPolicy = { ids: string[]; mode: Mode; filename?: string }
export type ReviewResult = {
  summary: string
  changes: Suggestion[]
  rejected: number
  notes: { id: string; detail: string; skill?: string }[]
}

export function firstSelection(text: string, area: Area, focus?: string): Selection {
  if (focus !== undefined) {
    const start = text.indexOf(focus)
    if (start !== -1 && text.lastIndexOf(focus) === start) return { start, end: start + focus.length }
    return { start: 0, end: 0 }
  }
  const firstBody =
    area !== 'code' && /^\s*\\(?:documentclass|begin|section)/u.test(text)
      ? text.search(/^[ \t]*[\u3400-\u9fff]/mu)
      : -1
  const start = firstBody >= 0 ? firstBody : Math.max(0, text.search(/\S/u))
  const sample = text.slice(start, start + 800)
  const pattern = area === 'code' ? /\r?\n\s*\r?\n/u : /[\r\n]/u
  const breakAt = sample.search(pattern)
  let end = start + (breakAt > 0 ? breakAt : sample.length)
  if (/[\ud800-\udbff]/.test(text.charAt(end - 1))) end--
  return { start, end }
}

// Keep source positions local. The model sees only request-local block IDs and
// text. Prefer complete sentences or code lines at boundaries.
export function buildPlan(text: string, part: Selection, scope: Scope, goal = '', terms: string[] = []): Plan {
  const target = scope === 'full' ? { start: 0, end: text.length } : part
  const { start, end } = target
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end > text.length ||
    start >= end ||
    !text.slice(start, end).trim()
  )
    throw Error('请在原文中选中要修改的片段。')
  const long = '发送范围过长，请缩小选区。不会自动截断或分批发送。'
  if (end - start > 80000) throw Error(long)
  const blocks: Block[] = []
  let t = 0,
    c = 0
  function add(a: number, b: number, editable: boolean) {
    while (a < b) {
      let cut = Math.min(b, a + 1200)
      if (cut < b) {
        const piece = text.slice(a, cut)
        const last = Math.max(...['。', '！', '？', '；', '\n'].map(s => piece.lastIndexOf(s)))
        if (last >= 400) cut = a + last + 1
        else if (/[\ud800-\udbff\r]/.test(text.charAt(cut - 1))) cut--
      }
      const value = text.slice(a, cut)
      if (editable || value.trim()) blocks.push({ id: editable ? 'T' + ++t : 'C' + ++c, text: value, offset: a })
      a = cut
    }
  }
  if (scope === 'context') {
    // The nearest two paragraphs on either side are read-only.
    const left = text.slice(Math.max(0, start - 1000), start).match(/(?:[^\n]*\n){0,2}[^\n]*$/u)?.[0] ?? ''
    let from = start - left.length
    if (/[\udc00-\udfff]/.test(text.charAt(from))) from++
    add(from, start, false)
  }
  add(start, end, true)
  if (scope === 'context') {
    const right = text.slice(end, end + 1000).match(/^[^\n]*(?:\n[^\n]*){0,2}/u)?.[0] ?? ''
    let to = end + right.length
    if (/[\ud800-\udbff]/.test(text.charAt(to - 1))) to--
    add(end, to, false)
  }
  const protectedTerms = terms.filter(word => word && blocks.some(b => b.text.includes(word)))
  const content = JSON.stringify({
    ...(goal.trim() ? { request: goal.trim() } : {}),
    ...(protectedTerms.length ? { protectedTerms } : {}),
    blocks: blocks.map(({ id, text }) => ({ id, text })),
  })
  if (content.length > 80000) throw Error(long)
  return { blocks, content, scope, count: blocks.reduce((n, b) => n + b.text.length, 0), target }
}

function mismatch(before: string, after: string, pattern: RegExp) {
  return JSON.stringify(before.match(pattern) ?? []) !== JSON.stringify(after.match(pattern) ?? [])
}

// Include localized and compound units. Identical digits can refer to different
// measurements (6 周 vs 6 天) or opposite conclusions (p < .05 vs p > .05).
const measuredValue = /[+−-]?\d+(?:[.,]\d+)*(?:[eE][+−-]?\d+)?(?:[ \t]*(?:[a-zA-ZμµΩ℃°%％²³]+(?:[·/][a-zA-ZμµΩ²³]+)*|个百分点|个(?:月|星期|工作日)|小时|分钟|毫秒|微秒|纳秒|千克|毫克|千米|公里|厘米|毫米|微米|毫升|摄氏度|平方(?:千|厘|毫)?米|(?:兆|千|毫|微|纳)?(?:伏特?|安培?|欧姆|赫兹|法拉|瓦特?)|[年周月天日秒米克升人名位户例次份组项倍岁元万亿个]))?/gu

function protection(before: string, after: string, area: Area, terms: string[]) {
  if (
    /[\u007f\u202a-\u202e\u2066-\u2069\ufffd]/u.test(after) ||
    [...after].some(ch => ch.charCodeAt(0) < 32 && !'\n\r\t'.includes(ch))
  )
    return '含不可见控制符'
  if (terms.some(t => t && before.split(t).length !== after.split(t).length)) return '保护词有变化'
  if (mismatch(before, after, measuredValue)) return '数字或单位有变化'
  if (area === 'code') {
    if (
      mismatch(
        before,
        after,
        /["'][^"'\r\n]*["']|(?:SPDX-License-Identifier|Copyright|#pragma|#include|#!|#define|@ts-|eslint-|noqa)[^\n]*/giu
      )
    )
      return '字符串、许可或工具指令有变化'
    return ''
  }
  if (mismatch(before, after, /[<>=≤≥≠≈±∓≦≧＜＞＝]|大于|小于|高于|低于|上升|下降|升高|降低|增加|减少|增大|减小/gu))
    return '比较关系或趋势被改动'
  if (
    mismatch(
      before,
      after,
      /“[^“”]*”|‘[^‘’]*’|「[^「」]*」|『[^『』]*』|《[^《》]*》|"[^"]*"|【[^【】]*】|\[[^[\]\n]+\]|https?:\/\/[^\s，。]+/gu
    )
  )
    return '引文、作品名或引用有变化'
  if (
    mismatch(
      before,
      after,
      /\$\$[\s\S]*?\$\$|\$[^$]*\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\\begin\{(equation|align|gather|math|displaymath|multline|verbatim|lstlisting)\*?\}[\s\S]*?\\end\{\1\*?\}|\\[a-zA-Z@]+\*?(?:\[[^\]]*\])?(?:\{[^{}]*\})*|[\\$%{}^_&~#]/gu
    )
  )
    return '公式或 TeX 标记有变化'
  if (
    mismatch(
      before,
      after,
      /尚未|并非|不(?!断|禁)|无(?!论)|未|没有|不能|可能|或许|也许|推测|仅(?:限|在)?|只(?:限|涉及|包含|覆盖|在)|至多|至少|假设|相关性|因果|显著|均未|无法|不超过|\b(?:no|not|never|may|might|only|unless|without|cannot)\b/giu
    )
  )
    return '否定、限定语或结论强度有变化'
  if (mismatch(before, after, /\r\n?|\n|\t/gu)) return '段落或制表符有变化'
  return ''
}

// Selection boundaries can split a quote, term or formula. Recheck each
// replacement against its surroundings locally, never extending the payload.
function checkSurroundings(
  text: string,
  offset: number,
  length: number,
  replacement: string,
  area: Area,
  terms: string[]
) {
  const left = text.slice(Math.max(0, offset - 8000), offset)
  const right = text.slice(offset + length, offset + length + 8000)
  return protection(left + text.slice(offset, offset + length) + right, left + replacement + right, area, terms)
}

// A comment-only pass accepts edits inside a recognizable single-line comment.
// For ambiguous syntax or block comments, leave the suggestion for inspection.
function commentOnly(text: string, offset: number, before: string, after: string, filename?: string) {
  const prefix = text.slice(text.lastIndexOf('\n', offset - 1) + 1, offset)
  const at = commentStart(prefix, commentMarker(filename))
  if (at < 0 || /[\r\n]|\\$/u.test(after) || /[\r\n]/u.test(before))
    return '请仅在可识别的单行注释内修改文字'
  return ''
}

export function selectVersion(s: Suggestion, version: VersionName): Suggestion {
  if (version === 'after') return s
  if (!s.alternative) throw Error('未找到第二种写法。')
  return { ...s, ...s.alternative, alternative: undefined }
}

export function checkReply(raw: string, plan: Plan, area: Area, terms: string[], original?: string, policy?: ReviewPolicy): ReviewResult {
  const invalid = '模型回复格式不符合校对要求，请换用支持 JSON 输出的模型或缩小范围。'
  let result
  try {
    result = JSON.parse(
      raw
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/u, '')
    )
  } catch {
    throw Error(invalid)
  }
  if (
    !result ||
    !Array.isArray(result.changes) ||
    !Array.isArray(result.notes ?? []) ||
    typeof result.summary !== 'string' ||
    result.summary.length > 1500
  )
    throw Error(invalid)
  const changes: Suggestion[] = []
  const notes: ReviewResult['notes'] = []
  const known = new Map(plan.blocks.filter(b => b.id.startsWith('T')).map(b => [b.id, b]))
  const skill = (id: unknown) => typeof id === 'string' && policy?.ids.includes(id) ? id : undefined
  let rejected = 0
  for (const item of result.changes.slice(0, 20)) {
    const block = known.get(item?.id)
    if (
      policy?.mode === 'audit' ||
      !block ||
      typeof item.before !== 'string' ||
      !item.before.trim() ||
      typeof item.after !== 'string' ||
      !item.after.trim() ||
      item.after.length > 3600 ||
      item.before === item.after ||
      typeof item.reason !== 'string' ||
      !item.reason.trim()
    ) {
      rejected++
      continue
    }
    const at = block.text.indexOf(item.before)
    const offset = block.offset + at
    if (
      at < 0 ||
      block.text.lastIndexOf(item.before) !== at ||
      changes.some(s => s.offset < offset + item.before.length && s.offset + s.before.length > offset)
    ) {
      rejected++
      continue
    }
    const version = (after: string): Version => {
      const updated = block.text.slice(0, at) + after + block.text.slice(at + item.before.length)
      const comments = area === 'code' && policy?.ids.includes('lean-comments') &&
        (policy.ids.length === 1 || item.skill === 'lean-comments')
      const blocked = protection(block.text, updated, area, terms) ||
        (original ? checkSurroundings(original, offset, item.before.length, after, area, terms) : '') ||
        (comments ? commentOnly(original ?? block.text, original ? offset : at, item.before, after, policy?.filename) : '')
      return { after, blocked }
    }
    const alt = item.alternative
    changes.push({
      before: item.before,
      ...version(item.after),
      alternative: policy?.mode === 'compare' && area !== 'code' && typeof alt === 'string' &&
        alt.trim() && alt.length <= 3600 && alt !== item.after && alt !== item.before ? version(alt) : undefined,
      offset,
      reason: item.reason.slice(0, 600),
      skill: skill(item.skill),
      id: block.id,
    })
  }
  rejected += Math.max(0, result.changes.length - 20)
  for (const note of (result.notes ?? []).slice(0, 12)) {
    if (known.has(note?.id) && typeof note.detail === 'string' && note.detail.trim())
      notes.push({ id: note.id, detail: note.detail.slice(0, 800), skill: skill(note.skill) })
    else rejected++
  }
  return { summary: result.summary, changes, rejected, notes }
}

export function combineEdits(text: string, changes: Suggestion[], area?: Area, terms: string[] = []) {
  let out = text,
    last = text.length
  for (const c of [...changes].sort((a, b) => b.offset - a.offset)) {
    if (c.blocked || c.offset < 0 || c.offset + c.before.length > last || !text.startsWith(c.before, c.offset))
      throw Error('原文已变化、建议重叠或触及保护内容。请重新核对。')
    if (area && checkSurroundings(out, c.offset, c.before.length, c.after, area, terms))
      throw Error('组合后的改动触及保护内容，请重新核对。')
    out = out.slice(0, c.offset) + c.after + out.slice(c.offset + c.before.length)
    last = c.offset
  }
  return out
}
