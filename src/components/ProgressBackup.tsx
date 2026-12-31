import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { AlertTriangle, CheckCircle2, Download, FileText, Upload } from 'lucide-react'
import { buildProgressBackup, hasLearnerData, parseProgressBackup } from '../lib/backup'
import type { BackupPreview } from '../lib/backup'
import { localDay } from '../lib/storage'
import { describeWeeklyGoalTransition } from '../lib/weeklyGoal'
import { useLearning } from '../context/learning-context'
import Modal from './Modal'

export default function ProgressBackup() {
  const { progress, replaceProgress } = useLearning()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [candidate, setCandidate] = useState<BackupPreview | null>(null)
  const [reading, setReading] = useState(false)
  const [restoreError, setRestoreError] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const hasData = hasLearnerData(progress)
  const [confirmRisk, setConfirmRisk] = useState(false)
  const [expectedSnapshot, setExpectedSnapshot] = useState<string | null>(null)

  function exportBackup() {
    const blob = new Blob([buildProgressBackup(progress)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `手语星球-学习备份-${localDay()}.json`
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice({ type: 'success', text: '备份文件已生成，未包含照片或摄像头画面' })
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    const input = event.currentTarget
    if (!file) return
    const previewBaseline = JSON.stringify(progress)
    setReading(true)
    setConfirmRisk(false)
    setRestoreError(false)
    setNotice(null)
    setCandidate(null)
    try {
      if (!file.name.toLowerCase().endsWith('.json')) throw new Error('请选择 JSON 格式的学习备份文件')
      if (file.size > 1024 * 1024) throw new Error('备份文件不能超过 1MB')
      const parsed = parseProgressBackup(await file.text())
      setCandidate(parsed)
      setExpectedSnapshot(previewBaseline)
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : '无法读取备份，请重新选择文件' })
    } finally {
      setReading(false)
      input.value = ''
    }
  }

  async function confirmRestore() {
    if (!candidate || expectedSnapshot === null || restoring || ((candidate.empty || candidate.adjustedFields.length > 0) && !confirmRisk)) return
    setRestoring(true)
    const restored = await replaceProgress(candidate.progress, expectedSnapshot)
    setRestoring(false)
    if (!restored) {
      setRestoreError(true)
      return
    }
    setRestoreError(false)
    setCandidate(null)
    setNotice({ type: 'success', text: '学习记录已恢复，笔记和复习计划也已同步' })
  }

  return (
    <div className="progress-backup">
      <div className="backup-actions">
        <button className="text-button" onClick={exportBackup} disabled={!hasData} title={hasData ? '下载学习记录' : '开始学习后即可导出'}><Download size={15} />导出备份</button>
        <button className="text-button" onClick={() => fileInputRef.current?.click()} disabled={reading}><Upload size={15} />{reading ? '读取中…' : '导入备份'}</button>
      </div>
      <input ref={fileInputRef} type="file" accept=".json,application/json" aria-label="导入学习备份" onChange={importBackup} hidden />
      <p className="backup-hint">备份包含笔记文字，请妥善保管；不包含任何影像。</p>
      {notice && <p className={`backup-notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>{notice.text}</p>}

      {candidate && (
        <Modal title="确认恢复这份学习备份？" onClose={() => setCandidate(null)}>
          <div className="modal-feature-icon"><FileText size={27} /></div>
          <p className="modal-description">备份校验通过。恢复后将覆盖当前浏览器中的学习记录，且无法撤销，建议先导出当前记录。</p>
          <div className="backup-preview-stats">
            <div><strong>{candidate.progress.completed.length}</strong><span>完成课程</span></div>
            <div><strong>{candidate.progress.practices.length}</strong><span>练习记录</span></div>
            <div><strong>{Object.values(candidate.progress.quizResults).filter((result) => result.passed).length}</strong><span>自测通过</span></div>
            <div><strong>{Object.keys(candidate.progress.reviews).length}</strong><span>复习计划</span></div>
            <div><strong>{Object.keys(candidate.progress.notes).length}</strong><span>课程笔记</span></div>
          </div>
          <p className="backup-goal-preview">{describeWeeklyGoalTransition(progress.weeklyGoal,candidate.progress.weeklyGoal)}</p>
          <p className="backup-export-time">导出时间：{new Date(candidate.exportedAt).toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
          <p className="backup-warning"><AlertTriangle size={17} />此操作会替换当前学习记录，不会上传备份文件。</p>
          {(candidate.empty || candidate.adjustedFields.length > 0) && <div className="backup-risk">
            {candidate.empty && <p>这份备份没有学习记录或自定义目标，恢复将覆盖当前记录。</p>}
            {candidate.adjustedFields.length > 0 && <p>以下内容存在无效项或旧格式，预览已按当前规则修正：{candidate.adjustedFields.join('、')}。部分内容可能无法恢复。</p>}
            <label><input type="checkbox" checked={confirmRisk} disabled={restoring} onChange={(event)=>setConfirmRisk(event.target.checked)} />我已确认预览结果，并了解覆盖风险。</label>
          </div>}
          {restoreError && <p className="backup-notice error" role="alert">恢复未写入本机，或预览之后记录已被更新。现有记录和备份预览仍保留；可重试，或取消后重新导入核对。</p>}<div className="modal-actions"><button className="button button-secondary" onClick={() => setCandidate(null)}>取消</button><button className="button button-danger" disabled={restoring || ((candidate.empty || candidate.adjustedFields.length > 0) && !confirmRisk)} onClick={confirmRestore}><CheckCircle2 size={17} />确认覆盖并恢复</button></div>
        </Modal>
      )}
    </div>
  )
}
