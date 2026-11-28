import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_ACCESSIBILITY_PREFERENCES, INTERFACE_SCALE_VALUES } from '../types/accessibility'
import type { AccessibilityPreferences } from '../types/accessibility'

const PREFERENCES_KEY = 'sign-language-planet.accessibility.v1'

function loadPreferences(): AccessibilityPreferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY)
    if (!raw) return { ...DEFAULT_ACCESSIBILITY_PREFERENCES }
    const value = JSON.parse(raw) as Partial<AccessibilityPreferences>
    return {
      interfaceScale: value.interfaceScale === 'standard' || value.interfaceScale === 'large' || value.interfaceScale === 'largest'
        ? value.interfaceScale
        : 'standard',
      contrast: value.contrast === 'high' ? 'high' : 'standard',
      motion: value.motion === 'reduce' || value.motion === 'full' ? value.motion : 'system',
      demoSpeed: value.demoSpeed === 0.75 || value.demoSpeed === 1 || value.demoSpeed === 1.5
        ? value.demoSpeed
        : 1,
    }
  } catch {
    return { ...DEFAULT_ACCESSIBILITY_PREFERENCES }
  }
}

export function useAccessibilityPreferences() {
  const [preferences, setPreferences] = useState<AccessibilityPreferences>(loadPreferences)
  const [systemReducedMotion, setSystemReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const allowsAnimation = preferences.motion === 'full' || (preferences.motion === 'system' && !systemReducedMotion)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = (event: MediaQueryListEvent) => setSystemReducedMotion(event.matches)
    media.addEventListener('change', updatePreference)
    return () => media.removeEventListener('change', updatePreference)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.contrast = preferences.contrast
    root.dataset.motion = allowsAnimation ? 'full' : 'reduce'
    root.style.setProperty('--app-zoom', String(INTERFACE_SCALE_VALUES[preferences.interfaceScale]))
    root.style.setProperty('--demo-duration', `${2.5 / preferences.demoSpeed}s`)
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences))
    } catch {
      return
    }
  }, [preferences, allowsAnimation])

  const updatePreferences = useCallback((patch: Partial<AccessibilityPreferences>) => {
    setPreferences((current) => ({ ...current, ...patch }))
  }, [])

  return { preferences, updatePreferences, allowsAnimation, systemReducedMotion }
}
