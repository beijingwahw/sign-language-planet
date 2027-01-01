import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, ChevronRight, Download, Wifi, WifiOff } from 'lucide-react'
import Modal from './Modal'
import { useOfflineStatus } from '../hooks/useOfflineStatus'
import { requestOfflineAI, type OfflineAIStatus } from '../lib/offline'

export default function OfflineCard() {
  const { online, status } = useOfflineStatus()
  const [showInfo, setShowInfo] = useState(false)
  const [aiStatus, setAIStatus] = useState<OfflineAIStatus | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState(false)
  const checking = useRef(0)
  const refreshAI = useCallback(async () => {
    const current = ++checking.current
    try {
      const next = await requestOfflineAI('ai-cache-status')
      if (checking.current === current) {
        setAIStatus(next)
        if (next.complete) setDownloadError(false)
      }
    } catch {
      if (checking.current === current) setAIStatus(null)
    }
  }, [])

  useEffect(() => {
    if (!showInfo || status !== 'ready' || downloading) return
    void refreshAI()
    const serviceWorker = navigator.serviceWorker
    const onChange = () => { void refreshAI() }
    serviceWorker?.addEventListener('controllerchange', onChange)
    window.addEventListener('focus', onChange)
    return () => {
      ++checking.current
      serviceWorker?.removeEventListener('controllerchange', onChange)
      window.removeEventListener('focus', onChange)
    }
  }, [showInfo, status, downloading, refreshAI])

  async function downloadAI() {
    if (downloading || !online || !aiStatus || aiStatus.complete) return
    ++checking.current
    setDownloading(true)
    setDownloadError(false)
    try {
      const next = await requestOfflineAI('prepare-ai-cache')
      setAIStatus(next)
      setDownloadError(!next.complete)
    } catch {
      setDownloadError(true)
    } finally {
      setDownloading(false)
    }
  }

  const label = status === 'ready'
    ? online ? '课程资源已就绪' : '当前离线，课程可用'
    : status === 'installing' ? '课程准备中…' : status === 'unsupported' ? '查看离线能力' : '课程资源未就绪'
  const description = status === 'ready'
    ? '课程、示范、自测、复习和笔记已可离线使用。AI 资源包独立下载，不需要用 AI 也能学习。'
    : status === 'installing'
      ? '首次联网时正在准备课程资源，不会自动下载完整 AI 包。'
      : status === 'unsupported'
        ? '当前环境不支持离线缓存，仍可联网使用全部功能。'
        : '离线课程资源尚未准备好，请联网后刷新页面再试。'

  return (
    <>
      <button className={`offline-card ${status === 'ready' ? 'is-ready' : ''}`} onClick={() => setShowInfo(true)} aria-label={`离线学习：${label}`}>
        {online ? <Wifi size={18} /> : <WifiOff size={18} />}
        <span><strong>离线学习</strong><small aria-live="polite">{label}</small></span>
        <ChevronRight size={14} />
      </button>
      {showInfo && (
        <Modal title="离线也能继续学习" onClose={() => setShowInfo(false)}>
          <div className="modal-feature-icon"><Wifi size={27} /></div>
          <div className="prose-block">
            <h3>{description}</h3>
            <div className="offline-ai-package">
              <h3>可选离线 AI 资源包</h3>
              <p role="status" aria-live="polite">{downloading ? '正在下载 AI 资源包，请保持联网…'
                : downloadError ? '下载未完成，可联网重试；课程离线功能不受影响。'
                : aiStatus?.complete ? 'AI 资源包已下载；实际运行仍取决于当前设备。'
                : aiStatus ? `尚需下载约 ${(aiStatus.missingBytes / 1_000_000).toFixed(1)} MB（完整包 ${(aiStatus.totalBytes / 1_000_000).toFixed(1)} MB）`
                : '尚无法确认 AI 包状态，联网后可再次检查。'}</p>
              {aiStatus && !aiStatus.complete && <button type="button" className="button button-secondary button-full" disabled={!online || downloading} onClick={downloadAI}><Download size={17} />{downloading ? '下载中…' : '下载离线 AI 资源'}</button>}
              {!aiStatus && status === 'ready' && !downloading && <button type="button" className="button button-secondary button-full" onClick={() => void refreshAI()}>重新检查 AI 资源</button>}
              {aiStatus && aiStatus.legacyBytes > 0 && <p className="muted-copy">已验证可用的历史 AI 资源约 {(aiStatus.legacyBytes / 1_000_000).toFixed(1)} MB，直接读取，不需要再复制或下载。</p>}
              <p className="muted-copy">联网使用 AI 时会按需缓存；完整包包含不同设备所需的模型和 WASM 文件。建议在不限流量的网络下载。</p>
            </div>
            <ul className="check-list">
              <li>AI 手形模型在本机运行，无需在线识别服务</li>
              <li>摄像头仍需主动许可，影像不会被缓存或上传</li>
              <li>学习记录只在当前浏览器，不会自动同步到其他设备</li>
            </ul>
            <p className="muted-copy">缓存可能被浏览器清理。准备好后再断网；资源已下载不代表所有设备都能运行 AI。</p>
          </div>
          <button className="button button-primary button-full" onClick={() => setShowInfo(false)}><CheckCircle2 size={17} />我知道了</button>
        </Modal>
      )}
    </>
  )
}
