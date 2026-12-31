import assert from 'node:assert/strict'
import test from 'node:test'
import { registerAndWaitForControl } from '../src/lib/offlineControl.ts'

function harness() {
  const listeners=new Set<()=>void>(), timers=new Map<number,()=>void>()
  let nextTimer=0
  const workers={
    controller:null as object|null,
    addEventListener(_type:'controllerchange', listener:()=>void){ listeners.add(listener) },
    removeEventListener(_type:'controllerchange', listener:()=>void){ listeners.delete(listener) },
  }
  return {
    workers, listeners, timers,
    clock:{ schedule(callback:()=>void){const id=++nextTimer;timers.set(id,callback);return id},cancel(id:number){timers.delete(id)} },
    claim(){ workers.controller={}; for(const event of [...listeners]) event() },
    timeout(){ for(const fire of [...timers.values()]) fire() },
  }
}
test('failed or hung registration cannot leave offline control in permanent installing state', async () => {
  const h=harness()
  const result=registerAndWaitForControl(h.workers,()=>new Promise(()=>{}),h.clock)
  h.timeout()
  assert.equal(await result,false)
  assert.equal(h.listeners.size,0)
  assert.equal(h.timers.size,0)
  h.claim()
  const recovery=registerAndWaitForControl(h.workers,()=>Promise.reject(new Error('offline update')),h.clock)
  assert.equal(await recovery,true)
  assert.equal(h.listeners.size,0)
  assert.equal(h.timers.size,0)
})

test('controller claim before registration completion is accepted and cleans subscription', async () => {
  const h=harness()
  const result=registerAndWaitForControl(h.workers,()=>new Promise(()=>{}),h.clock)
  h.claim()
  assert.equal(await result,true)
  assert.equal(h.listeners.size,0)
  assert.equal(h.timers.size,0)
  const failed=harness()
  assert.equal(await registerAndWaitForControl(failed.workers,()=>Promise.reject(new Error('install failed')),failed.clock),false)
  assert.equal(failed.listeners.size,0)
  assert.equal(failed.timers.size,0)
})
