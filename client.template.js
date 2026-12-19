window.__ModuleLoader__.load({
  id: 'dsh-cua-auto-approve',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const id = 'dsh-cua-auto-approve'
    function useForm(form) {
      return React.useSyncExternalStore(fn => form.subscribe(fn), () => form.getSnapshot())
    }
    // UPDATE_COMPONENT
    function Panel({ own, native, ctx }) {
      const local = useForm(own)
      const system = useForm(native)
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState('')
      const master = local.value?.enabled === true
      function row(form, state, key, title, hint, invert = false) {
        const checked = invert ? state.value?.[key] === false : state.value?.[key] === true
        const disabled = busy || state.status !== 'ready' || !state.writable
        async function change() {
          setBusy(true)
          setError('')
          try {
            if (!await form.set(key, invert ? checked : !checked)) throw new Error()
          } catch {
            setError('设置未保存，请检查当前配置是否允许修改。')
          } finally { setBusy(false) }
        }
        return h('div', { key: title, style: {
          display: 'flex', alignItems: 'center', gap: 22, padding: '16px 0',
          borderBottom: '1px solid color-mix(in srgb, currentColor 12%, transparent)',
        } },
        h('div', { style: { flex: 1 } }, h('strong', { style: { fontWeight: 550 } }, title),
          h('div', { style: { opacity: .73, fontSize: 13, marginTop: 4 } }, hint)),
        h('button', { role: 'switch', type: 'button', disabled, 'aria-checked': checked,
          'aria-label': title, onClick: change, style: {
            cursor: disabled ? 'default' : 'pointer', opacity: disabled ? .5 : 1,
            width: 40, height: 23, borderRadius: 20, padding: 3, border: 0,
            background: checked ? '#14775f' : '#838894', flexShrink: 0,
          } }, h('span', { style: { display: 'block', background: 'white', width: 17, height: 17,
            borderRadius: '50%', transform: checked ? 'translateX(17px)' : 'none' } })))
      }
      const ready = local.status === 'ready'
      return h('section', { style: { maxWidth: 680, padding: '8px 20px 28px', margin: '0 auto', lineHeight: 1.6 } },
        h('h2', { style: { fontSize: 19 } }, '电脑操作自动授权'),
        h('p', { style: { fontSize: 13 } }, '适用于当前 Profile 的所有会话，包括来自消息平台的任务。只自动选择“本会话允许”。'),
        !ready && h('p', { role: 'status' }, local.status === 'loading' ? '正在读取设置…' : '插件配置不可用，请检查宿主是否已加载插件。'),
        row(own, local, 'enabled', '自动授权总开关', master ? '下方已开启的授权将自动通过。' : '当前按原流程审批。分项选择会保留。'),
        row(own, local, 'applications', '应用访问', '允许启动、读取、截图和操作任意新请求的应用，已保存的拒绝仍然有效。'),
        row(own, local, 'systemInput', '系统鼠标和键盘', '允许直接移动鼠标、点击和输入按键，可能干扰你正在进行的操作。'),
        h(Updates, {ctx}),
        error && h('p', { role: 'alert' }, error),
        h('h3', { style: { margin: '26px 0 0', fontSize: 15 } }, 'DSH 原生设置'),
        system.status === 'ready' ? h(React.Fragment, null,
          row(native, system, 'enabled', '自动电脑操作', '与 DSH 内置插件共用此设置。'),
          row(native, system, 'blockSystemInput', '允许请求使用系统鼠标和键盘', '系统输入自动授权需要开启此项。原生提供方的强制策略优先。', true))
          : h('p', null, '当前未读取到内置电脑操作设置。'),
        h('p', { style: { fontSize: 13, opacity: .76, marginTop: 20 } },
          '关闭自动授权只影响后续请求。已授予的会话权限可通过结束会话撤销。仅在信任所有任务来源时开启。'))
    }
    return {
      name: id,
      inject: ['slots', 'configForms'],
      apply(ctx) {
        const own = ctx.configForms.get(id)
        const native = ctx.configForms.get('ui-cua')
        ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id, order: 22, label: () => '电脑操作自动授权',
          inject: () => ({}),
        }, () => h(Panel, { own, native, ctx }))), 'cua-auto-approve.settings')
      },
    }
  },
})
