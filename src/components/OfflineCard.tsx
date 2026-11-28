import { useState } from 'react'
import { CheckCircle2, ChevronRight, Wifi, WifiOff } from 'lucide-react'
import Modal from './Modal'
import { useOfflineStatus } from '../hooks/useOfflineStatus'

export default function OfflineCard() {
  const { online, status } = useOfflineStatus()
  const [showInfo, setShowInfo] = useState(false)
  const label = status === 'ready'
    ? online ? '资源已就绪' : '当前离线，可继续'
    : status === 'installing' ? '资源准备中…' : status === 'unsupported' ? '查看离线能力' : '资源未就绪'
  const description = status === 'ready'
    ? online ? '应用和 AI 模型已保存在本机，断网也能继续学习。' : '当前处于离线状态，课程、复习和本地 AI 分析仍可继续。'
    : status === 'installing'
      ? '正在准备应用和 AI 模型。首次离线使用前，需要联网完成一次资源加载。'
      : status === 'unsupported'
        ? '当前环境不支持离线缓存，仍可联网使用全部功能。'
        : '离线资源尚未准备好，请联网后刷新页面，再尝试离线学习。'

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
            <ul className="check-list">
              <li>课程、示范、自测、复习和笔记均可离线查看</li>
              <li>AI 手形模型在本机运行，无需在线识别服务</li>
              <li>摄像头仍需主动许可，影像不会被缓存或上传</li>
              <li>学习记录只在当前浏览器，不会自动同步到其他设备</li>
            </ul>
            <p className="muted-copy">首次资源加载需要网络。若资源尚未就绪，请联网后刷新页面，缓存完成前不会显示为离线可用。</p>
          </div>
          <button className="button button-primary button-full" onClick={() => setShowInfo(false)}><CheckCircle2 size={17} />我知道了</button>
        </Modal>
      )}
    </>
  )
}
