import { useState } from 'react'
import { ArrowRight, BookOpenCheck, ChevronDown, FileDown, ListChecks } from 'lucide-react'
import type { Result } from '../lab/client'
import type { Row } from '../lab/style'
import { comparisonReport, distinctLevels, method, patternMethod } from './report'
import { levelNames, type Level } from './types'

function Counts({ label, values }: { label: string; values: { before: number; after: number } }) {
  return <span className="local-count">{label}
    <b>{values.before.toLocaleString('zh-CN')}</b><ArrowRight aria-label="变为" />
    <b data-less={values.after < values.before}>{values.after.toLocaleString('zh-CN')} 字</b>
  </span>
}

export function LocalSummary({ result, name, dirty }: { result: Result; name: string; dirty: boolean }) {
  const [show, setShow] = useState(false)
  const stats = result.comparison
  if (!stats) return null
  function report() {
    const blob = new Blob(['\uFEFF', comparisonReport(name, result)], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.download = name.replace(/(\.[^.]+)?$/, '-比对记录.txt')
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <div className="local-summary">
    <div>
      <span className="local-label"><BookOpenCheck />本机比对</span>
      <Counts label="文内重复" values={stats.internal} />
      {stats.reference && <Counts label="对照稿重合" values={stats.reference} />}
      <button type="button" aria-expanded={show} onClick={() => setShow(!show)}>计算范围<ChevronDown /></button>
      {!dirty && <button type="button" onClick={report}><FileDown />导出比对记录</button>}
    </div>
    {dirty && <div className="local-tip">显示上次应用的结果。应用选择后将重新比对。</div>}
    {!!stats.patterns?.length && <details className="local-tip local-patterns">
      <summary>高频句式 · {stats.patterns.length} 类</summary>
      <p>{patternMethod}</p>
      <ul>{stats.patterns.map(item => <li key={item.label}>
        <span>{item.label}</span>
        <b>{item.before} → {item.after} 次</b>
        <span>{item.locations.join('、') || '修改稿中未出现'}</span>
      </li>)}</ul>
    </details>}
    {stats.additional && <details className="local-tip">
      <summary>改写后另有 {stats.additionalCount} 处与前文重复，可核对前面的写法{stats.additionalCount! > 100 && '（列出前 100 处）'}</summary>
      {stats.additional.map(({ where, match }, i) =>
        <div key={i}>{where} 与 {match.where} 重合 {match.count} 字 · <q>{match.excerpt}</q></div>)}
    </details>}
    {show && <div className="local-tip">{method}</div>}
  </div>
}

export function LocalMatches({ row }: { row: Row }) {
  if (!row.overlap) return null
  const { before, after } = row.overlap
  return <div className="local-hits">
    {(['internal', 'reference'] as const).map(key => {
      const old = before[key], next = after[key]
      const hit = old ?? next
      if (!hit) return null
      const source = key === 'internal' ? '文内' : '对照稿'
      const sameLocation = key === 'internal' && hit.where === row.where
      return <div key={key}>
        <span>{source}重合 {old?.count ?? 0} → {next?.count ?? 0} 字</span>
        <span>{old ? '原稿' : '修改后'}{sameLocation ? '在同一位置重复出现' : '与' + source + hit.where + '相同'}</span>
        <q>{hit.excerpt}</q>
        {old && next && (next.excerpt !== old.excerpt || old.where !== next.where) &&
          <span>修改后与{source}{next.where}相同 <q>{next.excerpt}</q></span>}
      </div>
    })}
  </div>
}

export function VersionPicker({ row, level, onSelect }: {
  row: Row; level: Level; onSelect: (level: Level) => void
}) {
  const choices = distinctLevels(row, level)
  if (choices.length < 2) return null
  return <div className="local-picker" role="group" aria-label={row.where + '写法'}>
    <span>本段写法</span>
    {choices.map(key => <button type="button" key={key} aria-pressed={level === key}
      title={row.versions![key].after.slice(0, 200)} onClick={() => onSelect(key)}>
      {row.versions![key].after === row.before ? '原句' : levelNames[key]}
      {row.recommended === key && <em>重合更少</em>}
      {row.picked === key && row.recommended !== key && <em>自动择句</em>}
    </button>)}
  </div>
}

export function UseRecommendations({ rows, accept }: { rows: Row[]; accept: () => void }) {
  if (!rows.length) return null
  return <button className="cs-text local-recommend" type="button"
    title="根据已应用的前文逐处比较。先查看写法，应用后再核算全文。" onClick={accept}>
    <ListChecks />预选重合更少的写法 · {rows.length} 处
  </button>
}
