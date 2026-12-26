import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, ExternalLink, Table2 } from 'lucide-react'
import { areas, skills, skillsFor, type Area } from './skills'

type Category = Area | 'all'
const workspaces = Object.keys(areas) as Area[]
const groups: Category[] = ['all', ...workspaces]
const library = (a: Category) => a === 'all' ? skills : skillsFor(a)
const byWorkspace = [...skills].sort((a, b) => {
  const rank = (s: typeof a) => s.primary.length ? workspaces.indexOf(s.primary[0]) * 2
    : s.areas.length === 1 ? workspaces.indexOf(s.areas[0]) * 2 + 1 : 8 + s.areas.length
  return rank(a) - rank(b)
})

function SkillMap({ open }: { open: (id: string) => void }) {
  return (
    <div className="ai-map" role="region" tabIndex={0} aria-label="查看技能分工">
      <table aria-label="技能与工作区对应表">
        <thead><tr>
          <th scope="col">技能名称</th>
          {workspaces.map(a => <th key={a} scope="col">{areas[a]}</th>)}
        </tr></thead>
        <tbody>
          {byWorkspace.map(s => <tr key={s.id}>
            <th scope="row"><button type="button" onClick={() => open(s.id)}>{s.title}</button></th>
            {workspaces.map(a => {
              const label = !s.areas.includes(a) ? '—' : s.primary.includes(a) ? '默认'
                : s.id === 'personal-voice' ? '手动' : '按需'
              return <td key={a} data-kind={label}>{label}</td>
            })}
          </tr>)}
        </tbody>
      </table>
    </div>
  )
}

export default function SkillLibrary({ area, back }: { area: Area; back: () => void }) {
  const [active, choose] = useState<Category>(area)
  const [map, setMap] = useState(false)
  const reveal = useRef<string | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const top = useRef<HTMLButtonElement>(null)
  useEffect(() => { top.current?.focus() }, [])
  useEffect(() => {
    if (!list.current) return
    list.current.scrollTop = 0
    if (!reveal.current) return
    const detail = list.current.querySelector<HTMLDetailsElement>('[data-id="' + reveal.current + '"]')
    reveal.current = null
    if (!detail) return
    detail.open = true
    detail.querySelector('summary')?.focus({ preventScroll: true })
    list.current.scrollTop = detail.getBoundingClientRect().top - list.current.getBoundingClientRect().top - 12
  }, [active, map])
  return (
    <>
      <div className="ai-body ai-library">
        <div className="ai-library-intro">
          <b>内置技能库</b>
          <p>{map ? '默认项可以取消。按需项根据选段推荐，手动项需要你开启。点技能名称查看规则。'
            : '按工作区查看用途和规则。校对时会根据选段推荐，也可以自己勾选。'}</p>
        </div>
        <div className="ai-categories" role="group" aria-label="按工作区筛选技能">
          {groups.map(id => (
            <button key={id} type="button" aria-pressed={!map && id === active} onClick={() => { setMap(false); choose(id) }}>
              {id === 'all' ? '全部' : areas[id]} <small>{library(id).length}</small>
            </button>
          ))}
          <button type="button" aria-pressed={map} className="ai-map-tab" onClick={() => setMap(!map)}>
            <Table2 />分工总览
          </button>
        </div>
        {map ? <SkillMap open={id => { reveal.current = id; choose('all'); setMap(false) }} /> :
        <ul key={active} ref={list} aria-label="内置技能说明" tabIndex={0}>
          {library(active).map(s => (
            <li key={s.id}>
              <details data-id={s.id}>
                <summary>
                  <ChevronDown />
                  <span>
                    <strong>{s.title}</strong>
                    {active !== 'all' && s.primary.includes(active) && <em>默认</em>}
                    <small>{s.description}</small>
                    <small>适用模块 · {s.areas.map(a => areas[a]).join(' / ')}</small>
                  </span>
                </summary>
                <pre>{s.instruction}</pre>
              </details>
              <a href={s.source} target="_blank" rel="noreferrer" aria-label={s.title + '的来源'}>
                来源 <ExternalLink />
              </a>
            </li>
          ))}
        </ul>}
      </div>
      <div className="ai-footer">
        <a className="ai-attribution" href="/skills-NOTICE.txt" target="_blank" rel="noreferrer">技能许可</a>
        <button ref={top} type="button" className="ai-link" onClick={back}><ArrowLeft />返回设置</button>
      </div>
    </>
  )
}
