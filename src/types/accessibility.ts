export type InterfaceScale = 'standard' | 'large' | 'largest'
export type ContrastPreference = 'standard' | 'high'
export type MotionPreference = 'system' | 'reduce' | 'full'
export type DemoSpeed = 0.75 | 1 | 1.5

export interface AccessibilityPreferences {
  interfaceScale: InterfaceScale
  contrast: ContrastPreference
  motion: MotionPreference
  demoSpeed: DemoSpeed
}

export const DEFAULT_ACCESSIBILITY_PREFERENCES: AccessibilityPreferences = {
  interfaceScale: 'standard',
  contrast: 'standard',
  motion: 'system',
  demoSpeed: 1,
}

export const INTERFACE_SCALE_VALUES: Record<InterfaceScale, number> = {
  standard: 1,
  large: 1.12,
  largest: 1.25,
}
