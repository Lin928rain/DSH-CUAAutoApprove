import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import * as plugin from '../index.js'

function request(app, persistent = false) {
  const prompt = app ? 'Allow agent to control this application via computer use?' :
    'Allow the agent to directly control your keyboard and mouse?'
  const intent = { kind: 'approval', approve: 'Allow for this session', reject: 'Deny',
    display: { question: { en: prompt }, detail: { en: 'scope' } } }
  if (app) intent.subject = { name: '计算器' }
  const labels = [intent.approve, intent.reject]
  if (persistent) {
    intent.remember = { approve: 'Always allow', reject: 'Always deny' }
    labels.push('Always allow', 'Always deny')
  }
  return { agent: { session: { id: 'test' } }, signal: new AbortController().signal, questions: [{
    id: app ? 'cua-app-access' : 'cua-system-input', detail: 'scope',
    question: app ? 'Allow computer use to launch if needed, read, capture, and control 计算器?' : prompt,
    intent, options: labels.map(label => ({ label })),
  }] }
}

for (const enabled of [false, true]) for (const applications of [false, true])
  for (const systemInput of [false, true]) {
    test(JSON.stringify({enabled, applications, systemInput}), async () => {
      const ctx = new Context()
      const fiber = ctx.plugin(plugin, {enabled, applications, systemInput})
      await fiber
      const run = q => ctx.waterfall('user-questions/request', q, async () => 'manual')
      for (const q of [request(true), request(true, true), request(false)]) {
        const id = q.questions[0].id
        const allowed = enabled && (id === 'cua-app-access' ? applications : systemInput)
        assert.deepEqual(await run(q), allowed ?
          { answers: [{id, selected: ['Allow for this session']}] } : 'manual')
      }
      await fiber.dispose()
      assert.equal(await run(request(true)), 'manual')
    })
  }

test('unrelated, malformed or cancelled requests cannot expand consent', () => {
  for (const modify of [
    r => r.questions.push(r.questions[0]), r => { r.questions[0].id = 'other' },
    r => { r.questions[0].intent.kind = 'plan-review' }, r => { delete r.questions[0].intent },
    r => { r.questions[0].options.reverse() }, r => { r.questions[0].question = 'delete files?' },
    r => { r.signal = AbortSignal.abort() }, r => { delete r.agent },
    r => { r.questions[0].multiSelect = true }, r => { r.wait = 3 },
  ]) {
    const r = request(true)
    modify(r)
    assert.equal(plugin.category(r), undefined)
  }
  assert.equal(plugin.category(request(false, true)), undefined)
})


test('rc.4 blocking deadlines preserve the native prompt and cancellation', async () => {
  const ctx = new Context()
  const fiber = ctx.plugin(plugin, { enabled: true })
  await fiber
  try {
    for (const q of [request(true, true), request(false)]) {
      q.timeout = { id: 'deadline' }
      const run = () => ctx.waterfall('user-questions/request', q, async () => 'manual')
      assert.deepEqual((await run()).answers[0].selected, ['Allow for this session'])
      q.signal = AbortSignal.abort()
      assert.equal(await run(), 'manual')
    }
    const first = { ...request(true), questions: [{id:'cua-first-use', question:'New feature: computer use', options:[{label:'Got it'}]}] }
    assert.equal(await ctx.waterfall('user-questions/request', first, async () => 'manual'), 'manual')
  } finally { await fiber.dispose() }
})
