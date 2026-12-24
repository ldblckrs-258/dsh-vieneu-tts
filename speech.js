import { readFile } from 'node:fs/promises'

const FAILURE_CODES = new Map([[400, 'text-rejected'], [401, 'api-key-invalid'], [413, 'text-rejected'], [503, 'service-unavailable']])
const DETAIL_LIMIT = 200

export class SpeechFailure extends Error {
  constructor(code, message, options) {
    super(message, options)
    this.code = code
  }
}

// VieNeu runs without a key unless started with one, so a missing file means "no key"; a server that wants one answers 401.
export async function readKey(file) {
  try {
    return (await readFile(file, 'utf8')).trim()
  } catch (error) {
    if (error.code === 'ENOENT') return ''
    throw new SpeechFailure('api-key-invalid', `Cannot read the VieNeu key file ${file}: ${error.code}`, { cause: error })
  }
}

export async function* streamSpeech({ baseURL, apiKey, text, voice, speed, style, sampleRate, idleTimeoutMs }, caller) {
  const own = new AbortController()
  const signal = AbortSignal.any([caller, own.signal])
  let timedOut = false
  let received = 0

  // Only time spent waiting for the server counts; a listener who pauses playback must not time out.
  const waiting = async (pending) => {
    const timer = setTimeout(() => { timedOut = true; own.abort() }, idleTimeoutMs)
    try { return await pending } finally { clearTimeout(timer) }
  }

  try {
    const response = await waiting(fetch(new URL('/v1/audio/speech', baseURL), {
      method: 'POST',
      redirect: 'error',
      signal,
      headers: { 'content-type': 'application/json', ...(apiKey && { authorization: `Bearer ${apiKey}` }) },
      body: JSON.stringify({ input: text, voice, speed, style, response_format: 'pcm' }),
    }))
    if (!response.ok) {
      const detail = (await waiting(response.text())).slice(0, DETAIL_LIMIT)
      throw new SpeechFailure(FAILURE_CODES.get(response.status) ?? 'service-error', `VieNeu answered HTTP ${response.status}: ${detail}`)
    }
    // The nano model speaks at 24 kHz; played at the registered rate it would sound twice as fast.
    const rate = Number(/rate=(\d+)/.exec(response.headers.get('content-type') ?? '')?.[1])
    if (rate !== sampleRate) throw new SpeechFailure('service-error', `VieNeu speaks at ${rate} Hz but sampleRate is ${sampleRate}`)

    const reader = response.body.getReader()
    for (;;) {
      const { done, value } = await waiting(reader.read())
      if (done) break
      received += value.byteLength
      yield value
    }
    if (received === 0) throw new SpeechFailure('service-error', 'VieNeu returned no audio')
  } catch (error) {
    if (caller.aborted) throw caller.reason
    if (timedOut) throw new SpeechFailure('timeout', `VieNeu sent no audio within ${idleTimeoutMs} ms`, { cause: error })
    if (error instanceof SpeechFailure) throw error
    if (received > 0) throw new SpeechFailure('service-error', `VieNeu audio ended early after ${received} bytes`, { cause: error })
    throw new SpeechFailure('service-unavailable', `VieNeu is not reachable at ${baseURL}`, { cause: error })
  } finally {
    own.abort()
  }
}
