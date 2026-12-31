interface ControllerEvents {
  controller: unknown
  addEventListener(type: 'controllerchange', listener: () => void): void
  removeEventListener(type: 'controllerchange', listener: () => void): void
}

interface Timers {
  schedule(callback: () => void, delay: number): number
  cancel(timer: number): void
}

// navigator.serviceWorker.ready can remain pending indefinitely after a failed
// install. The controlling worker is the relevant condition for this page.
export function registerAndWaitForControl(
  workers: ControllerEvents,
  register: () => Promise<unknown>,
  timers: Timers,
  timeoutMs = 10_000,
): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false
    let timer: number | undefined
    const finish = (controlled: boolean) => {
      if (done) return
      done = true
      if (timer !== undefined) timers.cancel(timer)
      workers.removeEventListener('controllerchange', check)
      resolve(controlled)
    }
    const check = () => { if (workers.controller) finish(true) }
    // Subscribe before launching registration; claiming can precede its resolve.
    workers.addEventListener('controllerchange', check)
    timer = timers.schedule(() => finish(Boolean(workers.controller)), timeoutMs)
    check()
    // A controlled offline page is still usable if its update check fails.
    void Promise.resolve().then(register).then(check, () => finish(Boolean(workers.controller)))
  })
}
