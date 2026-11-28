import { createContext, useContext } from 'react'
import type { useAccessibilityPreferences } from '../hooks/useAccessibilityPreferences'

export const AccessibilityContext = createContext<ReturnType<typeof useAccessibilityPreferences> | null>(null)

export function useAccessibility() {
  const accessibility = useContext(AccessibilityContext)
  if (!accessibility) throw new Error('useAccessibility 必须在 AccessibilityProvider 内使用')
  return accessibility
}
