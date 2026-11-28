import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_PRACTICE_PREFERENCES } from '../types/practice'
import type { PracticePreferences } from '../types/practice'

const PREFERENCES_KEY = 'sign-language-planet.practice-preferences.v1'

function loadPreferences(): PracticePreferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY)
    if (!raw) return { ...DEFAULT_PRACTICE_PREFERENCES }
    const value = JSON.parse(raw) as Partial<PracticePreferences>
    return {
      mirror: typeof value.mirror === 'boolean' ? value.mirror : true,
      difficulty: value.difficulty === 'relaxed' || value.difficulty === 'standard' || value.difficulty === 'challenge'
        ? value.difficulty
        : 'standard',
      repeatGoal: value.repeatGoal === 1 || value.repeatGoal === 3 || value.repeatGoal === 5
        ? value.repeatGoal
        : 3,
    }
  } catch {
    return { ...DEFAULT_PRACTICE_PREFERENCES }
  }
}

export function usePracticePreferences() {
  const [preferences, setPreferences] = useState<PracticePreferences>(loadPreferences)

  useEffect(() => {
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences))
    } catch {
      return
    }
  }, [preferences])

  const updatePreferences = useCallback((patch: Partial<PracticePreferences>) => {
    setPreferences((current) => ({ ...current, ...patch }))
  }, [])

  return { preferences, updatePreferences }
}
