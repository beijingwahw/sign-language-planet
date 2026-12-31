import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, CheckCircle2, FileText, RotateCcw, Save, Trash2 } from 'lucide-react'
import type { Lesson } from '../data/lessons'
import { useLearning } from '../context/learning-context'
import { readRecoverableNoteDraft, removeNoteDraft, writeNoteDraft } from '../lib/noteDrafts'
import type { NoteDraft } from '../lib/noteDrafts'
import Modal from './Modal'

export default function LessonNotes({ lesson }: { lesson: Lesson }) {
  const { progress, saveLessonNote } = useLearning()
  const savedNote = progress.notes[lesson.id]
  const savedText = savedNote?.text ?? ''
  const [initialDraft] = useState(() => readRecoverableNoteDraft(lesson.id))
  const storedDraftRef = useRef(initialDraft)
  const [draft, setDraft] = useState(initialDraft?.text ?? savedText)
  const [draftBase, setDraftBase] = useState(initialDraft && initialDraft.text !== savedText ? initialDraft.baseUpdatedAt : savedNote?.updatedAt ?? null)
  const previousSaved = useRef({text:savedText, updatedAt:savedNote?.updatedAt ?? null})
  const [writing, setWriting] = useState(false)
  const [draftStatus, setDraftStatus] = useState<'idle' | 'saved' | 'error'>(initialDraft === null ? 'idle' : 'saved')
  const [showSaved, setShowSaved] = useState(false)
  const [saveError, setSaveError] = useState(Boolean(initialDraft && initialDraft.text !== savedText && initialDraft.baseUpdatedAt !== (savedNote?.updatedAt ?? null)))
  const [deleteTarget, setDeleteTarget] = useState<{expectedUpdatedAt:string|null; expectedNoteText:string|null; draft:NoteDraft|null} | null>(null)
  const [draftCleanupNotice, setDraftCleanupNotice] = useState(false)
  const showDelete = deleteTarget !== null
  const isDirty = draft !== savedText
  useEffect(() => {
    const prior = previousSaved.current
    const updatedAt = savedNote?.updatedAt ?? null
    if (prior.updatedAt === updatedAt && prior.text === savedText) return
    if (draft === prior.text || draft === savedText || showSaved) {
      setDraft(savedText)
      setDraftBase(updatedAt)
    }
    previousSaved.current = {text:savedText,updatedAt}
  }, [savedText, savedNote?.updatedAt, draft, showSaved])

  function discardOwnDraft(expected = storedDraftRef.current) {
    const removed = removeNoteDraft(lesson.id, expected)
    if (removed) storedDraftRef.current=null
    return removed
  }

  function openDelete() {
    setSaveError(false)
    // A later storage refresh may update the editor; it must never update the
    // note identity that the learner already opened the confirmation for.
    setDeleteTarget({expectedUpdatedAt:draftBase, expectedNoteText:savedNote?.text ?? null, draft:storedDraftRef.current})
  }

  function updateDraft(text: string) {
    setDraft(text)
    setDraftCleanupNotice(false)
    setShowSaved(false)
    setSaveError(false)
    if (text === savedText) {
      discardOwnDraft()
      setDraftBase(savedNote?.updatedAt ?? null)
      setDraftStatus('idle')
    } else {
      const stored=writeNoteDraft(lesson.id, text, draftBase ?? undefined, storedDraftRef.current)
      if (stored) storedDraftRef.current={text,baseUpdatedAt:draftBase}
      setDraftStatus(stored ? 'saved' : 'error')
    }
  }

  function restoreSaved() {
    setDraft(savedText)
    setDraftBase(savedNote?.updatedAt ?? null)
    discardOwnDraft()
    setDraftStatus('idle')
    setShowSaved(false)
    setSaveError(false)
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isDirty || writing) return
    if (!draft.trim()) {
      if (savedNote) openDelete()
      return
    }
    const text = draft.trimEnd()
    setWriting(true)
    const saved = await saveLessonNote(lesson.id, text, draftBase)
    setWriting(false)
    if (!saved) {
      setSaveError(true)
      return
    }
    setSaveError(false)
    setDraft(text)
    setDraftCleanupNotice(!discardOwnDraft())
    setDraftStatus('idle')
    setShowSaved(true)
  }

  async function deleteNote() {
    if (writing || !deleteTarget) return
    const target = deleteTarget
    setWriting(true)
    const saved = await saveLessonNote(lesson.id, '', target.expectedUpdatedAt, target.expectedNoteText)
    setWriting(false)
    if (!saved) {
      setSaveError(true)
      return
    }
    setSaveError(false)
    setDraft('')
    setDraftCleanupNotice(!discardOwnDraft(target.draft))
    setDraftStatus('idle')
    setDeleteTarget(null)
    setShowSaved(false)
  }

  return (
    <section className="lesson-notes-card">
      <div className="lesson-notes-heading"><span><BookOpen size={20} /></span><div><h2>我的学习笔记</h2><p>记下容易混淆的细节，下次复习会更轻松。</p></div>{savedNote && <span className="note-local-badge"><CheckCircle2 size={14} />本地保存</span>}</div>
      <form onSubmit={handleSave}>
        <label className="sr-only" htmlFor={`note-${lesson.id}`}>{lesson.title}的学习笔记</label>
        <textarea
          id={`note-${lesson.id}`}
          value={draft}
          disabled={writing}
          onChange={(event) => updateDraft(event.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="例如：我总是忘记伸出拇指，练习时要特别注意…"
        />
        <div className="note-editor-meta"><span>{draft.length} / 1000 字</span><span className={draftStatus === 'error' ? 'note-draft-error' : undefined}>{isDirty ? draftStatus === 'error' ? '未保存修改 · 草稿未写入本机' : '未保存修改 · 草稿已暂存' : showSaved ? '笔记已保存' : savedNote ? `更新于 ${new Date(savedNote.updatedAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : '只保存文字，不保存图片'}</span></div>
        {saveError && !showDelete && <p className="note-draft-error" role="alert">笔记未能保存到本机，或其他标签页已修改笔记。修改仍在编辑框中，请重试或先复制文字。</p>}
        <div className="note-editor-actions">
          {(savedNote || draft) && <button type="button" className="text-button note-delete-button" disabled={writing} onClick={openDelete}><Trash2 size={15} />删除笔记</button>}
          {isDirty && <button type="button" className="text-button" title="撤销未保存的修改，恢复已保存内容" disabled={writing} onClick={restoreSaved}><RotateCcw size={15} />撤销修改</button>}
          <button type="submit" className="button button-primary" disabled={writing || !isDirty || (!draft.trim() && !savedNote)}><Save size={16} />保存笔记</button>
        </div>
      </form>
      {draftCleanupNotice && <p className="note-draft-error" role="status">已处理保存的笔记，但未能移除本机全部草稿（可能有更新的草稿）。请重开本课核对。</p>}
      <p className="note-privacy-hint"><FileText size={14} />笔记和未保存草稿仅保存在当前浏览器，不会上传，也不会用于 AI 评估；保存后的笔记才会纳入备份。</p>
      {showDelete && <Modal title="删除这条学习笔记？" onClose={() => setDeleteTarget(null)}><p className="modal-description">将删除“{lesson.title}”课程中已保存的笔记和未保存草稿，不会影响课程进度、收藏或练习记录。</p>{saveError && <p className="note-draft-error" role="alert">删除未成功；笔记可能已在另一标签页更新，现有数据已保留。请取消后重新核对。</p>}<div className="modal-actions"><button className="button button-secondary" onClick={() => setDeleteTarget(null)}>保留笔记</button><button className="button button-danger" disabled={writing} onClick={deleteNote}><Trash2 size={16} />确认删除</button></div></Modal>}
    </section>
  )
}
