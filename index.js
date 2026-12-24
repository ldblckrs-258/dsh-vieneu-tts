import { homedir } from 'node:os'
import { join } from 'node:path'
import z from '@deepseek-ai/schemastery'
import { SpeechSynthesisError } from '@deepseek-ai/dsh-text-to-speech'
import { VieNeuServer } from './server.js'
import { readKey, SpeechFailure, streamSpeech } from './speech.js'
import { VOICES } from './voices.js'

export const name = 'vieneu-tts'
export const inject = ['textToSpeech']

export const Config = z.object({
  baseURL: z.string().pattern(/^https?:\/\/\S+$/).default('http://127.0.0.1:8080').volatile(),
  speed: z.number().min(0.5).max(2).default(1).volatile(),
  style: z.union(['auto', 'tu_nhien', 'tin_tuc', 'doc_truyen']).default('auto').volatile(),
  serverDirectory: z.string().pattern(/^$|^(~|\/|[A-Za-z]:[\\/]|\\\\)/).default('').description('Folder that contains the vieneu program; when set, this plugin starts and stops VieNeu').volatile(),
  threads: z.natural().min(1).max(16).default(4).description('CPU threads for the VieNeu that this plugin starts').volatile(),
  apiKeyFile: z.string().min(1).default(join(homedir(), '.local/share/vieneu/api-key')),
  voices: z.dict(z.string().min(1)).default(VOICES).description('Name shown in the voice menu → VieNeu voice id; the first is the default'),
  sampleRate: z.natural().min(8000).default(48000),
  maxCharacters: z.natural().min(1).default(5000),
  idleTimeoutMs: z.natural().min(1).default(30000),
})

export function apply(ctx, config) {
  const { baseURL, speed, style, serverDirectory, threads, apiKeyFile, voices, sampleRate, maxCharacters, idleTimeoutMs } = config
  const server = new VieNeuServer()
  ctx.effect(() => () => server.close(), 'vieneu-tts: VieNeu process')
  const serverSettings = () => JSON.stringify([serverDirectory.get(), threads.get(), baseURL.get()])
  let applied = serverSettings()
  // Stopping at once frees the address for a server the user starts after clearing the folder.
  ctx.on('loader/volatile-update', () => {
    if (serverSettings() === applied) return
    applied = serverSettings()
    void server.stop()
  })

  ctx.effect(() => ctx.textToSpeech.register({
    info: {
      id: 'vieneu',
      name: 'VieNeu',
      location: 'host-local',
      audio: { encoding: 'pcm-s16le', sampleRate },
      maxCharacters,
      voices: Object.keys(voices),
    },
    async* synthesize({ text, voice }, signal) {
      try {
        const apiKey = await readKey(apiKeyFile)
        const url = baseURL.get()
        const directory = serverDirectory.get()
        if (directory) await server.ensure({ directory, threads: threads.get(), baseURL: url, apiKey, timeoutMs: idleTimeoutMs }, signal)
        yield* streamSpeech({ baseURL: url, apiKey, text, voice: voices[voice], speed: speed.get(), style: style.get(), sampleRate, idleTimeoutMs }, signal)
      } catch (error) {
        if (!(error instanceof SpeechFailure)) throw error
        console.error('[vieneu-tts]', error.message)
        throw new SpeechSynthesisError(error.code, error.message, { cause: error })
      }
    },
  }), 'vieneu-tts: provider')

  const { selected } = ctx.textToSpeech.snapshot()
  if (selected !== 'vieneu') console.warn(`[vieneu-tts] Read aloud uses "${selected}", not VieNeu. If Read aloud was enabled after this plugin was installed, remove this plugin and add it again.`)
}
