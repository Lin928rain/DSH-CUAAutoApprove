import Schema from '@deepseek-ai/schemastery'

export const name = 'dsh-cua-auto-approve'
export const Config = Schema.object({
  enabled: Schema.boolean().default(false).volatile(),
  applications: Schema.boolean().default(true).volatile(),
  systemInput: Schema.boolean().default(true).volatile(),
})

const allow = 'Allow for this session'
const inputPrompt = 'Allow the agent to directly control your keyboard and mouse?'
const appPrompt = 'Allow agent to control this application via computer use?'

// Only the two single-question native DSH approval formats are eligible.
// Re-evaluate live settings on every request. Never persist an application grant.
export function category(request) {
  if (!request?.agent || request.signal?.aborted || request.wait !== undefined ||
      request.questions?.length !== 1) return
  const q = request.questions[0]
  const i = q?.intent
  if (i?.kind !== 'approval' || q.multiSelect || i.approve !== allow || i.reject !== 'Deny' ||
      !q.detail || q.detail !== i.display?.detail?.en || !Array.isArray(q.options)) return
  const labels = [allow, 'Deny']
  if (i.remember !== undefined) {
    if (i.remember?.approve !== 'Always allow' || i.remember?.reject !== 'Always deny') return
    labels.push('Always allow', 'Always deny')
  }
  if (q.options.length !== labels.length || labels.some((v, n) => q.options[n]?.label !== v)) return
  if (q.id === 'cua-system-input' && i.remember === undefined && !i.subject &&
      q.question === inputPrompt && i.display.question?.en === inputPrompt) return 'systemInput'
  const app = i.subject?.name
  if (q.id === 'cua-app-access' && typeof app === 'string' && app.trim() &&
      i.display.question?.en === appPrompt &&
      q.question === `Allow computer use to launch if needed, read, capture, and control ${app}?`) return 'applications'
}

export function apply(ctx, config) {
  ctx.inject(['settings'], child => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
  ctx.on('user-questions/request', async (request, next) => {
    if (!config.enabled.get()) return next()
    const key = category(request)
    if (!key || !config[key].get()) return next()
    return { answers: [{ id: request.questions[0].id, selected: [allow] }] }
  }, { global: true, prepend: true })
}
