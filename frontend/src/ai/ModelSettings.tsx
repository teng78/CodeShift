import { useState } from 'react'
import { Check, LockKeyhole, Trash2 } from 'lucide-react'
import { areas, skills } from './skills'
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
  initial?: Config
  reviewing: boolean
  close: () => void
  save: (value: Config | undefined) => void
}

export default function ModelSettings({ initial, reviewing, close, save }: Props) {
  const [draft, setDraft] = useState(() => initial ?? createConfig('deepseek'))
  const [error, setError] = useState('')
  const direct = isDirect(draft)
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
        <p>选用自己的模型。保存设置不会发送请求，使用原有规则无需配置。</p>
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
        <div className="ai-privacy">
          <LockKeyhole />
          <div>
            <strong>密钥仅在当前页面内存中使用，刷新即清除。</strong>
            <p>{routeNotice(draft)}</p>
          </div>
        </div>
        {draft.provider === 'ollama' && (
          <p>请先启动 Ollama，填写已安装的模型名称。浏览器受跨域或本地网络权限限制时，请检查服务的来源白名单。</p>
        )}
        <details className="ai-library">
          <summary>查看 {skills.length} 项内置技能</summary>
          <p>载入文件或正文后，点「AI 校对」选择技能。下列规则已随网站打包，打开来源链接才会访问 GitHub。</p>
          <ul aria-label="内置技能说明">
            {skills.map(item => (
              <li key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <a href={item.source} target="_blank" rel="noreferrer" aria-label={item.title + '的来源'}>
                    GitHub 来源
                  </a>
                </div>
                <p>
                  {item.areas.map(a => areas[a]).join('、')} · {item.description}
                </p>
                <details>
                  <summary>阅读规则</summary>
                  <pre>{item.instruction}</pre>
                </details>
              </li>
            ))}
          </ul>
        </details>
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
