import assert from 'node:assert/strict'
import test from 'node:test'
import { resolvePageTitle } from '../src/lib/pageTitle.ts'
import { LESSONS } from '../src/data/lessons.ts'

test('each route and lesson target has its own descriptive title',()=>{
  assert.equal(new Set(['/','/lessons','/review','/progress'].map(path=>resolvePageTitle(path))).size,4)
  for(const lesson of LESSONS){
    assert.equal(resolvePageTitle('/lesson/'+lesson.id),lesson.title+' · 课程详情 · 手语星球')
    assert.equal(resolvePageTitle('/practice','?lesson='+lesson.id),lesson.title+' · AI 练习室 · 手语星球')
  }
  assert.equal(resolvePageTitle('/practice','?lesson=missing'),resolvePageTitle('/practice'))
  assert.equal(resolvePageTitle('/__proto__'),'手语星球')
})
