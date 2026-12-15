import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { create, act } from 'react-test-renderer'

test('settings has three independent preferences plus two native controls', async () => {
  let mod, render
  globalThis.window = { __ModuleLoader__: { load({factory}) { mod = factory(createRequire(import.meta.url)) } } }
  await import('../client.js')
  delete globalThis.window
  const form = value => {
    const subscribers = new Set()
    let state = { value, writable: true, status: 'ready' }
    return {
      getSnapshot: () => state,
      subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn) },
      async set(key, v) {
        state = { ...state, value: { ...state.value, [key]: v } }
        for (const fn of subscribers) fn()
        return true
      },
    }
  }
  const local = form({enabled:false,applications:true,systemInput:true})
  const native = form({enabled:false,blockSystemInput:true})
  mod.apply({
    effect: fn => fn(), configForms: {get: id => id === 'ui-cua' ? native : local},
    slots: {inject: (name,fn) => fn(), register: (_,fn) => {render=fn}},
  })
  let view
  await act(async () => { view = create(render()) })
  const buttons = () => view.root.findAllByProps({role:'switch'})
  assert.deepEqual(buttons().map(b => b.props['aria-checked']),[false,true,true,false,false])
  for (let i=0;i<5;i++) await act(async () => { await buttons()[i].props.onClick() })
  assert.deepEqual(local.getSnapshot().value,{enabled:true,applications:false,systemInput:false})
  assert.deepEqual(native.getSnapshot().value,{enabled:true,blockSystemInput:false})
  await act(async () => view.unmount())
})
