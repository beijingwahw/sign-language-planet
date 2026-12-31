import { DEFAULT_WEEKLY_GOAL } from './weeklyGoal.ts'
import { normalizeProgress } from './storage.ts'
import type { ProgressState } from './storage.ts'

export interface BackupPreview {
  progress: ProgressState
  exportedAt: string
  adjustedFields: string[]
  empty: boolean
}

export function buildProgressBackup(progress: ProgressState, exportedAt = new Date().toISOString()): string {
  return JSON.stringify({
    app: 'sign-language-planet',
    version: 1,
    exportedAt,
    data: progress,
  }, null, 2)
}

const ARRAY_FIELDS = ['completed','favorites','practices','activityDates'] as const
const OBJECT_FIELDS = ['completedAt','quizResults','reviews','notes'] as const
const FIELD_LABELS = {
  completed:'完成课程', favorites:'收藏', practices:'练习记录', activityDates:'活动日期',
  completedAt:'完成日期', quizResults:'自测', reviews:'复习计划', notes:'笔记',
  lastLessonId:'上次课程', weeklyGoal:'每周目标',
} as const

function isRecord(value:unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function equalJson(a:unknown,b:unknown):boolean {
  if(a===b) return true
  if(Array.isArray(a) && Array.isArray(b)) return a.length===b.length && a.every((v,i)=>equalJson(v,b[i]))
  if(isRecord(a) && isRecord(b)) {
    const keys=Object.keys(a).filter(k=>a[k]!==undefined)
    const other=Object.keys(b).filter(k=>b[k]!==undefined)
    return keys.length===other.length && keys.every(k=>Object.hasOwn(b,k)&&equalJson(a[k],b[k]))
  }
  return false
}

export function hasLearnerData(progress:ProgressState):boolean {
  return ARRAY_FIELDS.some(field=>progress[field].length>0)
    || OBJECT_FIELDS.some(field=>Object.keys(progress[field]).length>0)
    || progress.lastLessonId !== 'hello' || progress.weeklyGoal !== DEFAULT_WEEKLY_GOAL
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
  // Version 1 has included these fields since the first published exporter.
  // Local storage recovery may tolerate incomplete data; destructive restore may not.
  const data=backup.data
  if (!isRecord(data)
    || !ARRAY_FIELDS.every(field=>Array.isArray(data[field]))
    || !OBJECT_FIELDS.every(field=>isRecord(data[field]))
    || typeof data.lastLessonId !== 'string'
    || typeof data.weeklyGoal !== 'number' || !Number.isFinite(data.weeklyGoal)) {
    throw new Error('备份缺少必要的学习记录字段，或字段格式不正确；未恢复任何数据')
  }
  const progress=normalizeProgress(data)
  const adjustedFields=(Object.keys(FIELD_LABELS) as (keyof typeof FIELD_LABELS)[])
    .filter(field=>!equalJson(data[field],progress[field]))
    .map(field=>FIELD_LABELS[field])
  return { progress, exportedAt:backup.exportedAt, adjustedFields, empty:!hasLearnerData(progress) }
}
