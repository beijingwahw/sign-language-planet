const DRAFT_PREFIX = 'sign-language-planet.note-draft.v1.'

interface NoteDraft {
  text: string
  baseUpdatedAt: string | null
}

export function readNoteDraft(lessonId: string, baseUpdatedAt?: string): string | null {
  try {
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${lessonId}`)
    if (raw === null) return null
    const draft = JSON.parse(raw) as Partial<NoteDraft>
    if (typeof draft.text !== 'string' || draft.text.length > 1000
      || draft.baseUpdatedAt !== (baseUpdatedAt ?? null)) return null
    return draft.text
  } catch {
    return null
  }
}

export function writeNoteDraft(lessonId: string, text: string, baseUpdatedAt?: string): boolean {
  try {
    const draft: NoteDraft = { text: text.slice(0, 1000), baseUpdatedAt: baseUpdatedAt ?? null }
    localStorage.setItem(`${DRAFT_PREFIX}${lessonId}`, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

export function removeNoteDraft(lessonId: string): void {
  try {
    localStorage.removeItem(`${DRAFT_PREFIX}${lessonId}`)
  } catch {
    return
  }
}

function draftKeys(): string[] {
  try {
    return Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
      .filter((key): key is string => key?.startsWith(DRAFT_PREFIX) ?? false)
  } catch {
    return []
  }
}

export function hasNoteDrafts(): boolean {
  return draftKeys().length > 0
}

export function clearNoteDrafts(): void {
  for (const key of draftKeys()) {
    try {
      localStorage.removeItem(key)
    } catch {
      continue
    }
  }
}
