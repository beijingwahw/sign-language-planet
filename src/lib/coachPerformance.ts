export type PerformanceCapability = 'supported' | 'unsupported'
export type FramePerformanceStatus = 'good' | 'degraded' | 'inconclusive'

export interface FrameProvenance {
  generation: number
  frameEpoch: number
  capturedAt: number
  analyzedAt: number
}

export interface LongTaskSample {
  startTime: number
  duration: number
}

export interface FramePerformanceEvidence {
  status: FramePerformanceStatus
  capability: PerformanceCapability
  frameAge: number | null
  longTaskDuration: number | null
  reason: 'within-budget' | 'frame-age' | 'longtask' | 'stale-frame' | 'invalid-timestamps' | 'longtask-unsupported'
}

export interface PerformanceWindowSummary {
  status: FramePerformanceStatus
  sampleCount: number
  observedCount: number
  inconclusiveCount: number
  degradedCount: number
  maxFrameAge: number | null
  maxLongTaskDuration: number | null
  reason: 'within-budget' | 'degraded-sample' | 'insufficient-evidence' | 'no-samples'
}

export function detectLongTaskCapability(
  supportedEntryTypes: readonly string[] | undefined,
): PerformanceCapability {
  return supportedEntryTypes?.includes('longtask') ? 'supported' : 'unsupported'
}

export function summarizePerformanceWindow(
  evidence: readonly FramePerformanceEvidence[],
): PerformanceWindowSummary {
  const degradedCount = evidence.filter((sample) => sample.status === 'degraded').length
  const inconclusiveCount = evidence.filter((sample) => sample.status === 'inconclusive').length
  const observedCount = evidence.length - inconclusiveCount
  const frameAges = evidence.flatMap((sample) => sample.frameAge === null ? [] : [sample.frameAge])
  const longTaskDurations = evidence.flatMap((sample) => sample.longTaskDuration === null ? [] : [sample.longTaskDuration])
  if (evidence.length === 0) {
    return {
      status: 'inconclusive', sampleCount: 0, observedCount: 0, inconclusiveCount: 0,
      degradedCount: 0, maxFrameAge: null, maxLongTaskDuration: null, reason: 'no-samples',
    }
  }
  if (degradedCount > 0) {
    return {
      status: 'degraded', sampleCount: evidence.length, observedCount, inconclusiveCount,
      degradedCount, maxFrameAge: frameAges.length ? Math.max(...frameAges) : null,
      maxLongTaskDuration: longTaskDurations.length ? Math.max(...longTaskDurations) : null,
      reason: 'degraded-sample',
    }
  }
  if (inconclusiveCount > 0) {
    return {
      status: 'inconclusive', sampleCount: evidence.length, observedCount, inconclusiveCount,
      degradedCount, maxFrameAge: frameAges.length ? Math.max(...frameAges) : null,
      maxLongTaskDuration: longTaskDurations.length ? Math.max(...longTaskDurations) : null,
      reason: 'insufficient-evidence',
    }
  }
  return {
    status: 'good', sampleCount: evidence.length, observedCount, inconclusiveCount,
    degradedCount, maxFrameAge: frameAges.length ? Math.max(...frameAges) : null,
    maxLongTaskDuration: longTaskDurations.length ? Math.max(...longTaskDurations) : null,
    reason: 'within-budget',
  }
}

export function getFrameAge(provenance: FrameProvenance): number | null {
  if (!Number.isFinite(provenance.capturedAt) || !Number.isFinite(provenance.analyzedAt)) return null
  const age = provenance.analyzedAt - provenance.capturedAt
  return age < 0 ? null : age
}

function overlappingLongTaskDuration(
  provenance: FrameProvenance,
  tasks: readonly LongTaskSample[],
): number | null {
  if (getFrameAge(provenance) === null) return null
  return tasks.reduce((total, task) => {
    if (!Number.isFinite(task.startTime) || !Number.isFinite(task.duration) || task.duration <= 0) return total
    const taskEnd = task.startTime + task.duration
    const overlapStart = Math.max(task.startTime, provenance.capturedAt)
    const overlapEnd = Math.min(taskEnd, provenance.analyzedAt)
    return total + Math.max(0, overlapEnd - overlapStart)
  }, 0)
}

export function assessFramePerformance(input: {
  provenance: FrameProvenance
  currentGeneration: number
  currentFrameEpoch: number
  longTaskCapability: PerformanceCapability
  longTasks?: readonly LongTaskSample[]
  maxFrameAge?: number
  longTaskBudget?: number
}): FramePerformanceEvidence {
  const frameAge = getFrameAge(input.provenance)
  const stale = input.provenance.generation !== input.currentGeneration
    || input.provenance.frameEpoch !== input.currentFrameEpoch
  if (stale) {
    return { status: 'inconclusive', capability: input.longTaskCapability, frameAge, longTaskDuration: null, reason: 'stale-frame' }
  }
  if (frameAge === null) {
    return { status: 'inconclusive', capability: input.longTaskCapability, frameAge: null, longTaskDuration: null, reason: 'invalid-timestamps' }
  }
  if (input.longTaskCapability === 'unsupported') {
    return { status: 'inconclusive', capability: 'unsupported', frameAge, longTaskDuration: null, reason: 'longtask-unsupported' }
  }
  const longTaskDuration = overlappingLongTaskDuration(input.provenance, input.longTasks ?? [])
  const maxFrameAge = Number.isFinite(input.maxFrameAge) ? Math.max(0, input.maxFrameAge as number) : 250
  const longTaskBudget = Number.isFinite(input.longTaskBudget) ? Math.max(0, input.longTaskBudget as number) : 50
  if (frameAge > maxFrameAge) {
    return { status: 'degraded', capability: 'supported', frameAge, longTaskDuration, reason: 'frame-age' }
  }
  if ((longTaskDuration ?? 0) > longTaskBudget) {
    return { status: 'degraded', capability: 'supported', frameAge, longTaskDuration, reason: 'longtask' }
  }
  return { status: 'good', capability: 'supported', frameAge, longTaskDuration, reason: 'within-budget' }
}
