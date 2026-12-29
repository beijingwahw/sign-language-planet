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

export interface VideoTrackState {
  enabled?: boolean
  muted?: boolean
  readyState?: 'live' | 'ended' | string
}

export interface VideoFrameReadiness {
  visibility: 'visible' | 'hidden' | string
  readyState: number
  videoWidth: number
  videoHeight: number
  track?: VideoTrackState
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

export function canProcessVideoFrame(
  state: CameraLifecycleState,
  generation: number,
  frame: VideoFrameReadiness,
): boolean {
  if (!isCameraCallbackCurrent(state, generation)) return false
  if (frame.visibility === 'hidden' || frame.readyState < 2) return false
  if (frame.videoWidth <= 0 || frame.videoHeight <= 0) return false
  if (!frame.track) return false
  return frame.track.enabled !== false
    && frame.track.muted !== true
    && frame.track.readyState !== 'ended'
}

export function stopMediaTracks(source: TrackSource): void {
  for (const track of source.getTracks()) track.stop()
}
