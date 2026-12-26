import { useState } from 'react'
import { Check, LockKeyhole, Trash2, BookOpen, ChevronRight } from 'lucide-react'
import { skills, type Area } from './skills'
import SkillLibrary from './SkillLibrary'
import {
  createConfig,
  isDirect,
  providers,
  routeNotice,
  updateAddress,
  validateConfig,
  type Config,
  type Provider,
} from './models'

type Props = {
  area: Area
  initial?: Config
  reviewing: boolean
  close: () => void
  save: (value: Config | undefined) => void
}

export default function ModelSettings({ area, initial, reviewing, close, save }: Props) {
  const [draft, setDraft] = useState(() => initial ?? createConfig('deepseek'))
  const [error, setError] = useState('')
  const direct = isDirect(draft)
  const [library, setLibrary] = useState(false)
  if (library) return <SkillLibrary area={area} back={() => setLibrary(false)} />
  function change(value: Config) {
    setDraft(value)
    setError('')
  }
  function apply() {
    const issue = validateConfig(draft)
    if (issue) return setError(issue)
    save({ ...draft, model: draft.model.trim(), base: draft.base.trim(), key: draft.key.trim() })
  }
  return (
    <>
      <div className="ai-body ai-model">
        <button type="button" className="ai-library-link" onClick={() => setLibrary(true)}>
          <BookOpen />查看 {skills.length} 项内置技能<ChevronRight />
        </button>
        <div className="ai-pair">
          <label>
            模型服务
            <select
              aria-label="模型服务"
              value={draft.provider}
              onChange={e => change(createConfig(e.target.value as Provider))}
            >
              {Object.entries(providers).map(([value, p]) => (
                <option key={value} value={value}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            模型 ID
            <input
              value={draft.model}
              maxLength={160}
              autoComplete="off"
              spellCheck={false}
              placeholder="填入服务商提供的模型 ID"
              onChange={e => change({ ...draft, model: e.target.value })}
            />
          </label>
        </div>
        <label>
          API 地址
          <input
            value={draft.base}
            type="url"
            maxLength={512}
            readOnly={!direct && draft.provider !== 'qwen'}
            autoComplete="off"
            spellCheck={false}
            placeholder="https://example.com/v1"
            onChange={e => change(updateAddress(draft, e.target.value))}
          />
        </label>
        {direct && <p>支持兼容 OpenAI 的基础地址或完整 /chat/completions 地址。更换地址会清空密钥。</p>}
        {draft.provider === 'qwen' && (
          <p>
            可保留北京兼容地址，或粘贴百炼业务空间的兼容地址。支持北京、新加坡、弗吉尼亚和法兰克福。更换地址会清空密钥。
          </p>
        )}
        <label>
          API Key{direct && <span aria-hidden="true">（可选）</span>}
          <input
            aria-label="API Key"
            value={draft.key}
            type="password"
            autoComplete="off"
            maxLength={4096}
            spellCheck={false}
            placeholder={direct ? '无需认证时留空' : '粘贴自己的 API Key'}
            onChange={e => change({ ...draft, key: e.target.value })}
          />
        </label>
        <label className="ai-stream">
          <input type="checkbox" checked={draft.stream} aria-label="流式接收" onChange={e => change({...draft, stream: e.target.checked})} />
          <span>流式接收<small>显示模型返回进度。接口不支持时可关闭，不会自动重试。</small></span>
        </label>
        <div className="ai-privacy">
          <LockKeyhole />
          <div>
            <strong>保存设置不会发起请求。密钥仅在本页使用，刷新即清除。</strong>
            <p>{routeNotice(draft)}</p>
          </div>
        </div>
        {draft.provider === 'ollama' && (
          <p>请先启动 Ollama，填写已安装的模型名称。浏览器受跨域或本地网络权限限制时，请检查服务的来源白名单。</p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="ai-footer">
        {initial && (
          <button className="ai-clear" type="button" onClick={() => save(undefined)}>
            <Trash2 />
            清除设置
          </button>
        )}
        <button type="button" className="ai-link" onClick={close}>
          取消
        </button>
        <button type="button" className="ai-go" onClick={apply}>
          <Check />
          {reviewing ? '保存并继续' : '保存设置'}
        </button>
      </div>
    </>
  )
}
