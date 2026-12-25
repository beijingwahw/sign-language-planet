export interface StoppableTrack {
  stop(): void
}

export interface TrackSource {
  getTracks(): readonly StoppableTrack[]
}

export interface CameraLifecycleState {
  active: boolean
  generation: number
  frameEpoch: number
}

export function createCameraLifecycle(): CameraLifecycleState {
  return { active: false, generation: 0, frameEpoch: 0 }
}

export function beginCameraSession(previous: CameraLifecycleState): {
  state: CameraLifecycleState
  generation: number
} {
  const generation = previous.generation + 1
  return {
    generation,
    state: { active: true, generation, frameEpoch: previous.frameEpoch + 1 },
  }
}

export function cancelCameraSession(previous: CameraLifecycleState): CameraLifecycleState {
  return {
    active: false,
    generation: previous.generation + 1,
    frameEpoch: previous.frameEpoch + 1,
  }
}

export function advanceFrameEpoch(previous: CameraLifecycleState): {
  state: CameraLifecycleState
  frameEpoch: number
} {
  const frameEpoch = previous.frameEpoch + 1
  return {
    frameEpoch,
    state: { ...previous, frameEpoch },
  }
}

export function isCameraCallbackCurrent(
  state: CameraLifecycleState,
  generation: number,
  frameEpoch = state.frameEpoch,
): boolean {
  return state.active && state.generation === generation && state.frameEpoch === frameEpoch
}

export function stopMediaTracks(source: TrackSource): void {
  for (const track of source.getTracks()) track.stop()
}
