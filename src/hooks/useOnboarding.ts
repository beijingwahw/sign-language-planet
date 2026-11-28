import { useCallback, useState } from 'react'

const ONBOARDING_KEY = 'sign-language-planet.onboarding.done'

function shouldShowGuide(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) !== '1'
  } catch {
    return true
  }
}

export function useOnboarding() {
  const [showGuide, setShowGuide] = useState(shouldShowGuide)

  const completeOnboarding = useCallback(() => {
    try {
      localStorage.setItem(ONBOARDING_KEY, '1')
    } catch {
      return
    } finally {
      setShowGuide(false)
    }
  }, [])

  const reopenGuide = useCallback(() => {
    setShowGuide(true)
  }, [])

  return { showGuide, completeOnboarding, reopenGuide }
}
