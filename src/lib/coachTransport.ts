export interface FrameEnvelope<TPayload> {
  type: 'frame'
  generation: number
  frameEpoch: number
  payload: TPayload
}

export interface FrameResult<TResult> {
  type: 'frame-result'
  generation: number
  frameEpoch: number
  result: TResult
}

export interface CoachTransportState<TPayload> {
  active: boolean
  generation: number
  nextFrameEpoch: number
  inFlight: FrameEnvelope<TPayload> | null
  pending: FrameEnvelope<TPayload> | null
  shutdownRequested: boolean
  shutdownAcknowledged: boolean
}

export function createCoachTransport<TPayload>(generation: number): CoachTransportState<TPayload> {
  return {
    active: true,
    generation,
    nextFrameEpoch: 0,
    inFlight: null,
    pending: null,
    shutdownRequested: false,
    shutdownAcknowledged: false,
  }
}

export function queueFrame<TPayload>(
  state: CoachTransportState<TPayload>,
  payload: TPayload,
): { state: CoachTransportState<TPayload>; dispatch: FrameEnvelope<TPayload> | null } {
  if (!state.active || state.shutdownRequested) return { state, dispatch: null }
  const frameEpoch = state.nextFrameEpoch + 1
  const frame = { type: 'frame' as const, generation: state.generation, frameEpoch, payload }
  if (state.inFlight) {
    return {
      state: { ...state, nextFrameEpoch: frameEpoch, pending: frame },
      dispatch: null,
    }
  }
  return {
    state: { ...state, nextFrameEpoch: frameEpoch, inFlight: frame },
    dispatch: frame,
  }
}

export function resolveFrame<TPayload, TResult>(
  state: CoachTransportState<TPayload>,
  response: FrameResult<TResult>,
): {
  state: CoachTransportState<TPayload>
  result: TResult | null
  dispatch: FrameEnvelope<TPayload> | null
  stale: boolean
} {
  const current = state.inFlight
  const matches = current?.generation === response.generation && current.frameEpoch === response.frameEpoch
  if (!matches || !current) return { state, result: null, dispatch: null, stale: true }
  if (state.pending) {
    return {
      state: { ...state, inFlight: state.pending, pending: null },
      result: response.result,
      dispatch: state.pending,
      stale: false,
    }
  }
  return { state: { ...state, inFlight: null }, result: response.result, dispatch: null, stale: false }
}

export function rotateCoachTransport<TPayload>(
  state: CoachTransportState<TPayload>,
  generation: number,
): CoachTransportState<TPayload> {
  return {
    ...state,
    active: true,
    generation,
    inFlight: null,
    pending: null,
    shutdownRequested: false,
    shutdownAcknowledged: false,
  }
}

export function requestShutdown<TPayload>(state: CoachTransportState<TPayload>): {
  state: CoachTransportState<TPayload>
  canTerminate: boolean
} {
  const canTerminate = !state.inFlight
  return {
    state: { ...state, shutdownRequested: true, pending: null },
    canTerminate,
  }
}

export function acknowledgeShutdown<TPayload>(state: CoachTransportState<TPayload>): {
  state: CoachTransportState<TPayload>
  canTerminate: boolean
} {
  return {
    state: { ...state, shutdownAcknowledged: true, active: false, inFlight: null, pending: null },
    canTerminate: true,
  }
}

export function forceTerminate<TPayload>(state: CoachTransportState<TPayload>): CoachTransportState<TPayload> {
  return { ...state, active: false, inFlight: null, pending: null, shutdownRequested: true }
}
