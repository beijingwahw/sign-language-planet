import assert from 'node:assert/strict'
import test from 'node:test'
import { createStepRecall, reduceStepRecall } from '../src/lib/stepRecall.ts'

test('step recall requires an explicit reveal before self-rating', () => {
  const start = createStepRecall(3)
  assert.equal(start.phase, 'recall')
  assert.strictEqual(reduceStepRecall(start, { type: 'rate', rating: 'remembered' }), start)
  const revealed = reduceStepRecall(start, { type: 'reveal' })
  assert.equal(revealed.phase, 'revealed')
  assert.equal(start.phase, 'recall')
  assert.strictEqual(reduceStepRecall(revealed, { type: 'reveal' }), revealed)
})

test('step recall advances exactly once per rating and preserves both self-ratings', () => {
  let state = createStepRecall(2)
  state = reduceStepRecall(state, { type: 'reveal' })
  state = reduceStepRecall(state, { type: 'rate', rating: 'again' })
  assert.deepEqual([state.phase, state.stepIndex, state.again], ['recall', 1, 1])
  state = reduceStepRecall(state, { type: 'reveal' })
  state = reduceStepRecall(state, { type: 'rate', rating: 'remembered' })
  assert.deepEqual(state, { phase: 'complete', stepIndex: 2, stepCount: 2, remembered: 1, again: 1 })
  assert.strictEqual(reduceStepRecall(state, { type: 'reveal' }), state)
  assert.strictEqual(reduceStepRecall(state, { type: 'rate', rating: 'again' }), state)
})

test('empty or non-finite step count completes without an answer index', () => {
  assert.equal(createStepRecall(0).phase, 'complete')
  assert.equal(createStepRecall(Number.NaN).phase, 'complete')
})
