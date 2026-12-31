const DRAFT_PREFIX = 'sign-language-planet.note-draft.v1.'

export interface NoteDraft {
  text: string
  baseUpdatedAt: string | null
}

export function readRecoverableNoteDraft(lessonId: string): NoteDraft | null {
  try {
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${lessonId}`)
    if (raw === null) return null
    const draft = JSON.parse(raw) as Partial<NoteDraft>
    if (typeof draft.text !== 'string' || draft.text.length > 1000
      || (draft.baseUpdatedAt !== null && typeof draft.baseUpdatedAt !== 'string')) return null
    return {text:draft.text, baseUpdatedAt:draft.baseUpdatedAt}
  } catch {
    return null
  }
}

export function readNoteDraft(lessonId: string, baseUpdatedAt?: string): string | null {
  const draft=readRecoverableNoteDraft(lessonId)
  return draft?.baseUpdatedAt === (baseUpdatedAt ?? null) ? draft.text : null
}

function sameDraft(a:NoteDraft | null,b:NoteDraft | null):boolean {
  return a===null || b===null ? a===b : a.text===b.text && a.baseUpdatedAt===b.baseUpdatedAt
}

export function writeNoteDraft(lessonId: string, text: string, baseUpdatedAt?: string, expected?: NoteDraft | null): boolean {
  try {
    if (expected !== undefined && !sameDraft(readRecoverableNoteDraft(lessonId),expected)) return false
    const draft: NoteDraft = { text: text.slice(0, 1000), baseUpdatedAt: baseUpdatedAt ?? null }
    localStorage.setItem(`${DRAFT_PREFIX}${lessonId}`, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

export function removeNoteDraft(lessonId: string, expected?: NoteDraft | null): boolean {
  try {
    if (expected !== undefined && !sameDraft(readRecoverableNoteDraft(lessonId),expected)) return false
    localStorage.removeItem(`${DRAFT_PREFIX}${lessonId}`)
    return true
  } catch {
    return false
  }
}

export type NoteDraftSnapshot = ReadonlyArray<readonly [key: string, raw: string]>

export function captureNoteDraftSnapshot(): NoteDraftSnapshot | null {
  try {
    const entries: Array<readonly [string, string]> = []
    for (let index=0; index<localStorage.length; index++) {
      const key=localStorage.key(index)
      if (!key?.startsWith(DRAFT_PREFIX)) continue
      const raw=localStorage.getItem(key)
      if (raw === null) return null
      entries.push([key,raw])
    }
    return entries.sort(([a],[b])=>a.localeCompare(b))
  } catch {
    return null
  }
}

export function noteDraftSnapshotMatches(expected: NoteDraftSnapshot, current: NoteDraftSnapshot | null): boolean {
  return current !== null && expected.length===current.length
    && expected.every(([key,raw],index)=>current[index][0]===key && current[index][1]===raw)
}

export function hasNoteDrafts(): boolean {
  return (captureNoteDraftSnapshot()?.length ?? 0) > 0
}

export interface DraftCleanupResult {
  removed: number
  remaining: number | null
  complete: boolean
}

// Clear only drafts included in the learner's confirmation. Removal still
// requires read-back verification; a quota/security failure or a newer draft
// is a partial outcome, never a claim that all local data was erased.
export function clearNoteDrafts(expected: NoteDraftSnapshot): DraftCleanupResult {
  let removed=0
  for (const [key,raw] of expected) {
    try {
      if (localStorage.getItem(key)!==raw) continue
      localStorage.removeItem(key)
      if (localStorage.getItem(key)===null) removed++
    } catch {
      continue
    }
  }
  const remaining=captureNoteDraftSnapshot()?.length ?? null
  return {removed,remaining,complete:remaining===0}
}
