import { getLesson } from '../data/lessons'
import type { PracticeRecord } from './storage'

const SOURCE_LABELS: Record<PracticeRecord['source'], string> = {
  camera: '摄像头练习',
  sample: '官方示例分析',
  photo: '本地照片分析',
}

function csvCell(value: string | number): string {
  const text = String(value)
  const safe = /^\s*[=+\-@]/.test(text) || /^[\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

export function buildPracticeCsv(records: PracticeRecord[]): string {
  const header = ['课程', '练习方式', '得分（满分100）', '完成时间', '记录ID']
  const rows = records.map((record) => [
    getLesson(record.lessonId)?.title ?? '已移除课程',
    SOURCE_LABELS[record.source] ?? '未知方式',
    record.score,
    record.completedAt,
    record.id,
  ])
  return `\uFEFF${[header, ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n')}`
}
