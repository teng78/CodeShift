import { useState } from 'react'
import { Copy } from 'lucide-react'

export default function OllamaHelp({ expanded = false }: { expanded?: boolean }) {
  const [copied, setCopied] = useState('')
  const origin = window.location.origin
  async function copyOrigin() {
    try {
      await navigator.clipboard.writeText(origin)
      setCopied('已复制网页来源')
    } catch {
      setCopied('请手动复制左侧地址')
    }
  }
  return (
    <details className="ai-ollama-help" open={expanded}>
      <summary>本机 Ollama 连接检查</summary>
      <ol>
        <li>启动 Ollama，检查本机服务地址。用 <code>ollama list</code> 核对已安装的模型 ID。</li>
        <li>从公网网页连接本机时，请核对浏览器的「本地网络访问」权限。只允许你信任的站点。</li>
        <li>若仍被跨域限制，在 Ollama 的 <code>OLLAMA_ORIGINS</code> 中加入下方网页来源并重启服务。请保留原有可信来源，避免使用通配符。</li>
      </ol>
      <div>
        <code>{origin}</code>
        <button type="button" className="ai-link" onClick={copyOrigin}><Copy />复制网页来源</button>
        {copied && <small role="status">{copied}</small>}
      </div>
      <a href="https://docs.ollama.com/faq" target="_blank" rel="noreferrer">Ollama 官方配置说明</a>
    </details>
  )
}
