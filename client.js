window.__ModuleLoader__.load({
  id: 'dsh-vieneu-tts',
  factory(require) {
    const { createElement: h, useCallback, useEffect, useState } = require('react')
    const { Button, SettingsForm, SettingsFormModel, SettingsValueField, Tag, settingsNumberField, settingsTextField } = require('@deepseek-ai/dsh-client-ui-primitives/client')

    const NS = 'vieneu-tts'
    const INSTALL_ROUTE = 'vieneu-tts/install'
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
      serverDirectoryHint: 'Only needed to use your own copy of VieNeu: the full path of the folder that contains the vieneu program, for example ~/vieneu. Leave empty to use the VieNeu downloaded here, or one you start yourself.',
      serverDirectoryInvalid: 'Enter a full path, for example ~/vieneu or C:\\vieneu.',
      'install.absent': 'VieNeu, the program that makes the voices, is not downloaded yet. The download is about {total} MB, from GitHub and Hugging Face. You do not need it if you run VieNeu yourself.',
      'install.start': 'Download VieNeu',
      'install.downloading': 'Downloading VieNeu: {received} of {total} MB',
      'install.cancel': 'Cancel',
      'install.failed': 'VieNeu could not be downloaded: {detail}',
      'install.retry': 'Try again',
      'install.installed': 'VieNeu {version} is downloaded. It starts when a reply is read and stops with DSH.',
      'install.unsupported': 'There is no VieNeu download for this type of computer. Run VieNeu yourself and enter its address below.',
      threads: 'CPU threads',
      threadsHint: 'From 1 to 16. Applies only to a VieNeu that this plugin starts.',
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
      serverDirectoryHint: '仅在使用你自己的 VieNeu 时需要：vieneu 程序所在文件夹的完整路径，例如 ~/vieneu。留空则使用在此处下载的 VieNeu，或你自行启动的 VieNeu。',
      serverDirectoryInvalid: '请输入完整路径，例如 ~/vieneu 或 C:\\vieneu。',
      'install.absent': '尚未下载生成语音的程序 VieNeu。下载量约 {total} MB，来自 GitHub 和 Hugging Face。如果你自行运行 VieNeu，则无需下载。',
      'install.start': '下载 VieNeu',
      'install.downloading': '正在下载 VieNeu：{received} / {total} MB',
      'install.cancel': '取消',
      'install.failed': '无法下载 VieNeu：{detail}',
      'install.retry': '重试',
      'install.installed': '已下载 VieNeu {version}。朗读时自动启动，并随 DSH 一起停止。',
      'install.unsupported': '没有适用于此类电脑的 VieNeu 下载。请自行运行 VieNeu，并在下方填写其地址。',
      threads: 'CPU 线程数',
      threadsHint: '1 到 16。仅对由本插件启动的 VieNeu 生效。',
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

    function Installer({ t }) {
      const [state, setState] = useState()
      const send = useCallback(async (method) => {
        const next = await fetch(INSTALL_ROUTE, { method }).then(response => response.ok ? response.json() : undefined).catch(() => undefined)
        // A new object, even after a failed request, keeps the polling below going.
        setState(previous => next ?? (previous && { ...previous }))
      }, [])
      useEffect(() => { void send('GET') }, [send])
      useEffect(() => {
        if (state?.phase !== 'downloading') return
        const timer = setTimeout(() => { void send('GET') }, 1000)
        return () => { clearTimeout(timer) }
      }, [state, send])
      if (state === undefined) return null
      const { phase } = state
      const megabytes = bytes => String(Math.round(bytes / 1e6))
      const text = t(`install.${phase}`, { received: megabytes(state.received), total: megabytes(state.total), version: state.version, detail: state.detail })
      const button = (key, method, variant) => h(Button, { variant, size: 'sm', onClick: () => { void send(method) } }, t(`install.${key}`))
      return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, padding: '12px 0', borderBottom: '0.5px solid var(--dsw-alias-border-l2)' } },
        h('p', { id: 'vieneu-install', style: { ...small, fontSize: 13, overflowWrap: 'anywhere', color: 'var(--dsw-alias-label-primary)' } }, text),
        phase === 'downloading' && h('progress', { 'aria-labelledby': 'vieneu-install', value: state.received, max: state.total, style: { width: '100%' } }),
        phase === 'downloading' && button('cancel', 'DELETE', 'outline'),
        phase === 'absent' && button('start', 'POST', 'primary'),
        phase === 'failed' && button('retry', 'POST', 'primary'))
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
      form.serverDirectory.text === '' && h(Installer, { t }),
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
