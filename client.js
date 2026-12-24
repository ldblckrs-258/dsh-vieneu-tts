window.__ModuleLoader__.load({
  id: 'dsh-vieneu-tts',
  factory(require) {
    const { createElement: h } = require('react')
    const { SettingsForm, SettingsFormModel, SettingsValueField, Tag, settingsNumberField, settingsTextField } = require('@deepseek-ai/dsh-client-ui-primitives/client')

    const NS = 'vieneu-tts'
    const STYLES = ['auto', 'tu_nhien', 'tin_tuc', 'doc_truyen']

    const en = {
      speed: 'Reading speed',
      speedHint: 'From 0.5 (half speed) to 2 (double speed). 1 is normal.',
      speedInvalid: 'Enter a number from 0.5 to 2.',
      style: 'Reading style',
      styleHint: 'Automatic lets VieNeu choose the style.',
      'style.auto': 'Automatic',
      'style.tu_nhien': 'Natural',
      'style.tin_tuc': 'News',
      'style.doc_truyen': 'Storytelling',
      serverDirectory: 'VieNeu folder',
      serverDirectoryHint: 'Full path of the folder that contains the vieneu program, for example ~/vieneu. VieNeu then starts when a reply is read and stops with DSH. Leave empty to start VieNeu yourself.',
      serverDirectoryInvalid: 'Enter a full path, for example ~/vieneu or C:\\vieneu.',
      threads: 'CPU threads',
      threadsHint: 'From 1 to 16. Applies only to VieNeu started from the folder above.',
      threadsInvalid: 'Enter a whole number from 1 to 16.',
      baseURL: 'VieNeu server address',
      baseURLHint: 'Reply text is sent to this address.',
      baseURLInvalid: 'Enter an address that starts with http:// or https://.',
      note: 'Changes apply from the next part of a reply that is read. Changing the folder, threads or address stops the VieNeu that this plugin started, and any reading in progress. Choose the voice in Plugins > Read aloud.',
      overridden: 'Changed',
      reset: 'Reset to default',
      readOnly: 'Settings are read-only here.',
      unavailable: 'Turn this plugin on to change its settings.',
      save: 'Save',
      saving: 'Saving…',
      saveFailed: 'These settings could not be saved. Check them and try again.',
    }
    const zh = {
      speed: '朗读速度',
      speedHint: '0.5（半速）到 2（两倍速），1 为正常速度。',
      speedInvalid: '请输入 0.5 到 2 之间的数字。',
      style: '朗读风格',
      styleHint: '“自动”由 VieNeu 选择风格。',
      'style.auto': '自动',
      'style.tu_nhien': '自然',
      'style.tin_tuc': '新闻',
      'style.doc_truyen': '讲故事',
      serverDirectory: 'VieNeu 文件夹',
      serverDirectoryHint: 'vieneu 程序所在文件夹的完整路径，例如 ~/vieneu。填写后，朗读时会自动启动 VieNeu，并随 DSH 一起停止。留空则由你自行启动 VieNeu。',
      serverDirectoryInvalid: '请输入完整路径，例如 ~/vieneu 或 C:\\vieneu。',
      threads: 'CPU 线程数',
      threadsHint: '1 到 16。仅对从上述文件夹启动的 VieNeu 生效。',
      threadsInvalid: '请输入 1 到 16 之间的整数。',
      baseURL: 'VieNeu 服务地址',
      baseURLHint: '回复文本会发送到此地址。',
      baseURLInvalid: '请输入以 http:// 或 https:// 开头的地址。',
      note: '更改从下一段朗读开始生效。更改文件夹、线程数或地址会停止由本插件启动的 VieNeu 以及正在进行的朗读。音色请在“插件 > 语音朗读”中选择。',
      overridden: '已更改',
      reset: '恢复默认',
      readOnly: '此处的设置为只读。',
      unavailable: '启用本插件后才能更改设置。',
      save: '保存',
      saving: '保存中…',
      saveFailed: '设置未能保存，请检查后重试。',
    }

    const speedField = {
      field: 'speed',
      format: value => typeof value === 'number' ? String(value) : '',
      parse: (text) => {
        if (text.trim() === '') return { kind: 'clear' }
        const value = Number(text.trim().replace(',', '.'))
        return value >= 0.5 && value <= 2 ? { kind: 'set', value } : undefined
      },
    }
    const threadsField = {
      ...settingsNumberField('threads'),
      parse: (text) => {
        if (text.trim() === '') return { kind: 'clear' }
        const value = Number(text)
        return Number.isInteger(value) && value >= 1 && value <= 16 ? { kind: 'set', value } : undefined
      },
    }
    const matchingField = (name, pattern) => {
      const field = settingsTextField(name)
      return {
        ...field,
        parse: (text) => {
          const write = field.parse(text)
          return write.kind === 'clear' || pattern.test(write.value) ? write : undefined
        },
      }
    }
    const addressField = matchingField('baseURL', /^https?:\/\/\S+$/)
    const directoryField = matchingField('serverDirectory', /^(~|\/|[A-Za-z]:[\\/]|\\\\)/)

    const small = { margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary)' }

    function StyleField({ t, state, disabled, onEdit, onReset }) {
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6, padding: '12px 0', borderTop: '0.5px solid var(--dsw-alias-border-l2)', borderBottom: '0.5px solid var(--dsw-alias-border-l2)' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
          h('label', { htmlFor: 'vieneu-style', style: { flex: 1, fontSize: 13, fontWeight: 500, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary)' } }, t('style')),
          state.overridden && h(Tag, { tone: 'neutral' }, t('overridden')),
          state.overridden && h('button', { type: 'button', disabled, onClick: onReset, style: { border: 'none', background: 'none', padding: 0, font: 'inherit', fontSize: 12, color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer' } }, t('reset'))),
        h('select', {
          id: 'vieneu-style', value: state.text, disabled, 'aria-describedby': 'vieneu-style-hint', onChange: event => onEdit(event.target.value),
          style: { height: 34, padding: '0 12px', border: '0.5px solid var(--dsw-alias-border-l4)', borderRadius: 'var(--dsw-radius-md)', background: 'var(--dsw-alias-bg-layer-3)', font: 'inherit', fontSize: 13, color: 'var(--dsw-alias-label-primary)' },
        }, STYLES.map(style => h('option', { key: style, value: style }, t(`style.${style}`)))),
        h('p', { id: 'vieneu-style-hint', style: small }, t('styleHint')))
    }

    function Settings({ t, useForm, edit, resetField, save, discard }) {
      const form = useForm(snapshot => snapshot)
      const disabled = !form.shell.writable
      const field = name => ({
        id: `vieneu-${name}`, label: t(name), hint: t(`${name}Hint`), invalidLabel: t(`${name}Invalid`),
        overriddenLabel: t('overridden'), resetLabel: t('reset'), disabled, ...form[name],
        onEdit: text => edit(name, text), onReset: () => resetField(name),
      })
      return h(SettingsForm, {
        flushStart: true, state: form.shell, onSave: save, onDiscard: discard,
        labels: { unavailable: t('unavailable'), readOnly: t('readOnly'), saveFailed: t('saveFailed'), save: t('save'), saving: t('saving') },
      },
      h(SettingsValueField, field('speed')),
      h(StyleField, { t, state: form.style, disabled, onEdit: text => edit('style', text), onReset: () => resetField('style') }),
      h(SettingsValueField, field('serverDirectory')),
      h(SettingsValueField, field('threads')),
      h(SettingsValueField, field('baseURL')),
      h('p', { style: small }, t('note')))
    }

    return {
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'vieneu-tts: dictionaries')
        const model = new SettingsFormModel(ctx.configForms.get('vieneu-tts'), [speedField, settingsTextField('style'), directoryField, threadsField, addressField])
        ctx.effect(() => () => model.dispose(), 'vieneu-tts: settings form')
        const form = model.bind(() => ({
          shell: model.shell(), speed: model.field('speed'), style: model.field('style'),
          serverDirectory: model.field('serverDirectory'), threads: model.field('threads'), baseURL: model.field('baseURL'),
        }))
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: 'dsh-vieneu-tts', locale: NS, inject: () => ({ hooks: { form }, ...model.actions() }),
        }, Settings))
      },
    }
  },
})
