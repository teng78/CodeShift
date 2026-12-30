import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, CircleCheck, FileDiff, Info, X } from 'lucide-react'
import type { ArchiveEntry, Result } from './client'
import { changedRows, groupChanges, previewLimit, type Change } from './compare'
import { rules } from './rules'

const reasons: Record<string, string> = {
  unsupported: '该语言暂不支持改写，已保留原文',
  syntax: '语法解析失败，已保留原文',
  limit: '超出单文件处理限制，已保留原文',
  encoding: '编码无法安全转换，已保留原文',
  validation: '改写校验未通过，已回退到原文',
  directive: '包含需保留的特殊指令，已保留原文',
}

type Props = { file: File; result: Result }

function skipMessage(reason?: string) {
  if (reason === 'line_sensitive') return '检测到行号依赖，已跳过分块留白'
  if (reason === 'unsupported') return '该语言暂不支持分块留白'
  if (reason === 'validation') return '留白后未通过语法校验，已保留原间隔'
  return ''
}

function archiveDetail({ status, rules: counts, blank_lines, blank_skip }: ArchiveEntry) {
  if (status === 'limit') return '超过单份 512 KB 或压缩包处理限额'
  if (status !== 'changed' && status !== 'unchanged') return Object.hasOwn(reasons, status) ? reasons[status] : '已保留原件'
  const tags = rules.filter(rule => counts[rule.id]).map(rule => rule.title + ' × ' + counts[rule.id])
  if (blank_lines) tags.push('分块留白新增 ' + blank_lines + ' 个空行')
  if (!tags.length && status === 'changed') tags.push('命名、注释或排版已调整')
  if (blank_skip) tags.push(skipMessage(blank_skip))
  return tags.filter(Boolean).join(' · ') || '当前规则未产生改动'
}

function Summary({ result }: { result: Result }) {
  return <div className="cs-rule-summary">
    {result.structure.summary.map(({ title, count }) => <span key={title}>{title} × {count}</span>)}
  </div>
}

async function compare({ file, result }: Props) {
  const decoder = new TextDecoder(result.encoding, { fatal: true })
  const read = async (data: Blob) => decoder.decode(await data.arrayBuffer())
  const [before, after] = await Promise.all([read(file), read(result.blob)])
  return changedRows(before, after, result.removedLines, result.blankRuns)
}

function GapPreview({ change }: { change: Change }) {
  const [expanded, setExpanded] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (expanded) toggle.current?.parentElement?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [expanded])
  const { line, revisedLine, gap } = change
  if (!gap || !revisedLine) return null
  const start = revisedLine - gap.context.length
  return <>
    <button type="button" className="cs-gap-toggle" ref={toggle} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      原第 {line} 行前新增 {gap.added} 个空行
      <span>{expanded ? '收起间距' : '展开间距'}<ChevronDown /></span>
    </button>
    {expanded && gap.context.map((value, i) => {
      const inserted = start + i >= revisedLine - gap.added
      return <pre key={start + i} className={inserted ? 'cs-inserted' : 'cs-context'}>
        <span>{start + i}{inserted && ' +'}</span>{value}
      </pre>
    })}
  </>
}

function Diff({ file, result, close }: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [changes, setChanges] = useState<Change[]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    dialog.current?.showModal()
    compare({ file, result }).then(rows => {
      if (active) setChanges(rows)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [file, result])

  return <dialog className="cs-dialog cs-diff" ref={dialog} aria-labelledby="diff-title" onClose={close}
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div>
      <div className="cs-heading"><h2 id="diff-title"><FileDiff />改动对比</h2>
        <button type="button" className="cs-icon" onClick={close} aria-label="关闭"><X /></button>
      </div>
      <p>{file.name} · {result.renamed} 个变量 · {result.comments} 处注释 · {result.spacing} 处行内排版</p>
      {result.structure.total > 0 && <Summary result={result} />}
      {failed ? <p role="alert">浏览器无法预览此编码，请下载后查看。</p> :
        !changes ? <p>正在读取改动…</p> : <>
          <p>{changes.length > previewLimit ? '仅展示前 300' : '共 ' + changes.length}
            {result.blankLines ? ' 处改动，新增 ' + result.blankLines + ' 个空行。蓝色标记留白位置。' : ' 行改动。'}
            {(!result.blankLines || changes.some(c => c.before !== c.after)) && '红色为原文，绿色为改写结果。'}</p>
          <div className="cs-lines" tabIndex={0}>
            {groupChanges(changes, result.structure.byLine).map(({ rows, labels }) => {
              const [first] = rows
              const onlyBlank = first.gap && first.before === first.after && rows.length === 1
              return <div key={first.line}>
                {labels.length > 0 && <div className="cs-rule-tag">{labels.join(' · ')}</div>}
                {!onlyBlank && rows.map(row => <pre key={row.line}><span>{row.line} −</span>{row.before}</pre>)}
                {first.gap && <GapPreview change={first} />}
                {first.revisedLine !== undefined && <pre className={onlyBlank ? 'cs-context' : 'cs-revised'}>
                  <span>{first.revisedLine}{!onlyBlank && ' +'}</span>{first.after}
                </pre>}
              </div>
            })}
          </div>
        </>}
    </div>
  </dialog>
}

function ArchiveList({ result, close }: { result: Result; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState('全部')
  const [limit, setLimit] = useState(60)
  useEffect(() => { dialog.current?.showModal() }, [])
  const tabs: Record<string, number> = {
    全部: result.count, 已改写: result.changed, 已跳过: result.skipped, 未命中: result.count - result.changed - result.skipped,
  }
  const label = (status: string) => status === 'changed' ? '已改写' : status === 'unchanged' ? '未命中' : '已跳过'
  const rows = result.manifest.filter(item => (tab === '全部' || label(item.status) === tab) &&
    item.path.toLowerCase().includes(query.toLowerCase().trim()))
  return <dialog ref={dialog} className="cs-dialog cs-archive" aria-labelledby="zip-title" onClose={close}>
    <div>
      <div className="cs-heading"><h2 id="zip-title"><FileDiff />ZIP 处理明细</h2>
        <button type="button" className="cs-icon" aria-label="关闭" onClick={close}><X /></button></div>
      <input type="search" className="cs-search" aria-label="搜索文件路径" placeholder="按文件名或路径搜索" value={query}
        onChange={e => { setQuery(e.target.value); setLimit(60) }} />
      <div className="zip-tabs">{Object.entries(tabs).map(([key, count]) =>
        <button type="button" key={key} aria-pressed={key === tab} onClick={() => { setTab(key); setLimit(60) }}>{key} {count}</button>)}</div>
      <ul className="zip-list">
        {!rows.length && <li>没有匹配的文件。</li>}
        {rows.slice(0, limit).map(item => <li key={item.path}>
          <bdi>{item.path}</bdi><strong data-kind={item.status}>{label(item.status)}</strong>
          <small>{archiveDetail(item)}</small>
        </li>)}
        {rows.length > limit && <li><button type="button" className="cs-text" onClick={() => setLimit(limit + 60)}>显示更多（剩余 {rows.length - limit} 份）</button></li>}
      </ul>
      <p>每包最多处理 200 份、共 4 MB。附件保持原样，不计入源码清单。</p>
    </div>
  </dialog>
}

export default function Outcome({ file, result }: Props) {
  const [show, setShow] = useState(false)
  const archive = file.name.toLowerCase().endsWith('.zip')
  const message = archive
    ? '共 ' + result.count + ' 份代码，改写 ' + result.changed + ' 份，跳过 ' + result.skipped + ' 份'
    : result.changed ? '改写完成' : reasons[result.reason] || (result.blankRequested ? '已保留原文' : '未命中改写规则，已保留原文')

  return <>
    <div className={'cs-complete' + (result.changed ? '' : ' cs-unchanged')}>
      {result.changed ? <CircleCheck /> : <Info />}{message}
      {!archive && result.changed > 0 && <button className="cs-text" type="button" onClick={() => setShow(true)}>查看改动</button>}
      {archive && result.manifest.length > 0 && <button className="cs-text" type="button" onClick={() => setShow(true)}>查看明细</button>}
    </div>
    {result.blankLines > 0 && <div className="cs-rule-total">分块留白{!archive && result.blankRuns.size > 0
      ? ' ' + result.blankRuns.size + ' 处，' : ''}新增 {result.blankLines} 个空行</div>}
    {result.blankSkip && <div className="cs-rule-total">{skipMessage(result.blankSkip)}</div>}
    {result.blankRequested && !archive && !result.blankLines && !result.blankSkip && !result.reason &&
      <div className="cs-rule-total">间距已足够，或未找到适合分隔的代码块</div>}
    {result.structure.total > 0 && <>
      <div className="cs-rule-total">{result.structure.total} 处结构改写</div>
      {archive && <Summary result={result} />}
    </>}
    {show && (archive ? <ArchiveList result={result} close={() => setShow(false)} /> :
      <Diff file={file} result={result} close={() => setShow(false)} />)}
  </>
}
