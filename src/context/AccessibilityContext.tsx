import type { ReactNode } from 'react'
import { useAccessibilityPreferences } from '../hooks/useAccessibilityPreferences'
import { AccessibilityContext } from './accessibility-context'

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const accessibility = useAccessibilityPreferences()
  return <AccessibilityContext.Provider value={accessibility}>{children}</AccessibilityContext.Provider>
}
