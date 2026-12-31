import assert from 'node:assert/strict'
import test from 'node:test'
import { MOBILE_NAVIGATION_QUERY, navigationAccess } from '../src/lib/navigationAccess.ts'

test('closed narrow drawer alone is inert; desktop links remain available', () => {
  assert.equal(MOBILE_NAVIGATION_QUERY,'(max-width: 960px)')
  assert.deepEqual(navigationAccess(true,false),{drawerOpen:false,sidebarInert:true,backgroundInert:false})
  for (const requestedOpen of [true,false]) assert.deepEqual(navigationAccess(false,requestedOpen),{drawerOpen:false,sidebarInert:false,backgroundInert:false})
})

test('open narrow drawer alone accepts keyboard interaction', () => {
  assert.deepEqual(navigationAccess(true,true),{drawerOpen:true,sidebarInert:false,backgroundInert:true})
})
