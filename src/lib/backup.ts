import { normalizeProgress } from './storage'
import type { ProgressState } from './storage'

export interface BackupPreview {
  progress: ProgressState
  exportedAt: string
}

export function buildProgressBackup(progress: ProgressState, exportedAt = new Date().toISOString()): string {
  return JSON.stringify({
    app: 'sign-language-planet',
    version: 1,
    exportedAt,
    data: progress,
  }, null, 2)
}

export function parseProgressBackup(text: string): BackupPreview {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('备份文件不是有效的 JSON，请重新选择')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('这不是手语星球的备份文件')
  }
  const backup = value as { app?: unknown; version?: unknown; exportedAt?: unknown; data?: unknown }
  if (backup.app !== 'sign-language-planet') throw new Error('这不是手语星球的备份文件')
  if (backup.version !== 1) throw new Error('暂不支持这个版本的备份文件')
  if (typeof backup.exportedAt !== 'string' || !Number.isFinite(Date.parse(backup.exportedAt))) {
    throw new Error('备份的导出时间无效')
  }
  return {
    progress: normalizeProgress(backup.data),
    exportedAt: backup.exportedAt,
  }
}
