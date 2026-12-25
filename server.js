import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { SpeechFailure } from './speech.js'

export const PROGRAM = process.platform === 'win32' ? 'vieneu.exe' : 'vieneu'
const LOCAL_HOSTS = ['127.0.0.1', 'localhost']
const UNLOAD_MODEL_AFTER_SECONDS = 600
const POLL_MS = 50
const PROBE_MS = 1000
const KILL_AFTER_MS = 3000
const DETAIL_LIMIT = 500

async function answers(baseURL) {
  try {
    const response = await fetch(new URL('/health', baseURL), { redirect: 'error', signal: AbortSignal.timeout(PROBE_MS) })
    await response.body?.cancel()
    return response.ok
  } catch {
    return false
  }
}

// DSH's environment can hold model keys, which VieNeu has no use for.
export function environment(apiKey) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/KEY|SECRET|TOKEN|PASSWORD/i.test(name)))
  return apiKey ? { ...env, VIENEU_API_KEY: apiKey } : env
}

function launch({ directory, home, threads, baseURL, apiKey }) {
  const { protocol, hostname, port } = new URL(baseURL)
  if (protocol !== 'http:' || !LOCAL_HOSTS.includes(hostname)) {
    throw new SpeechFailure('service-unavailable', `VieNeu is not reachable at ${baseURL}, and it can only be started at an http://127.0.0.1 or http://localhost address`)
  }
  const cwd = directory.replace(/^~(?=$|[\\/])/, homedir())
  const program = join(cwd, PROGRAM)
  const child = spawn(program, ['serve', '--host', '127.0.0.1', '--port', port || '80', '--threads', String(threads), '--idle-timeout', String(UNLOAD_MODEL_AFTER_SECONDS), ...(home ? ['--home', home] : [])],
    { cwd, env: environment(apiKey), stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true })

  const running = { child, ended: undefined }
  let output = ''
  child.stderr.setEncoding('utf8').on('data', (text) => { output = (output + text).slice(-DETAIL_LIMIT) })
  // DSH can exit without unloading its plugins, for example on a second Ctrl+C.
  const killWithDsh = () => child.kill('SIGKILL')
  process.once('exit', killWithDsh)
  running.exited = new Promise((resolve) => {
    const end = (reason) => {
      running.ended ??= reason
      process.off('exit', killWithDsh)
      resolve()
    }
    child.once('error', error => end(`${program} (${error.code})`))
    child.once('close', (code, signal) => end(output.trim() || `it exited with ${signal ?? code}`))
  })
  return running
}

async function terminate({ child, exited }) {
  child.kill()
  const timer = setTimeout(() => child.kill('SIGKILL'), KILL_AFTER_MS)
  await exited
  clearTimeout(timer)
}

/** Starts VieNeu for the readings that need it and owns that process until `close`. */
export class VieNeuServer {
  #current
  #stopped = Promise.resolve()
  #closed = false

  /**
   * Resolves once a server answers at `baseURL`. A server that already answers there is used as it is;
   * otherwise VieNeu is started from `directory`, or restarted when it was started with other options.
   * `home` names the folder of the voice model when it is not in `directory`.
   */
  async ensure(options, signal) {
    signal.throwIfAborted()
    if (this.#closed) throw new SpeechFailure('service-unavailable', 'The VieNeu plugin is stopping')
    const key = JSON.stringify(options)
    if (this.#current?.key !== key) {
      const stopped = this.stop()
      const current = { key, cancelled: false, running: undefined }
      current.ready = stopped.then(() => this.#start(current, options))
      this.#current = current
    }
    const aborted = new Promise((_, reject) => { signal.addEventListener('abort', () => reject(signal.reason), { once: true }) })
    await Promise.race([this.#current.ready, aborted])
  }

  /** Stops VieNeu if this plugin started it; the next reading starts it again. */
  stop() {
    const current = this.#current
    this.#current = undefined
    if (current) current.cancelled = true
    if (current?.running) this.#stopped = terminate(current.running)
    return this.#stopped
  }

  async close() {
    this.#closed = true
    await this.stop()
  }

  async #start(current, options) {
    const { baseURL, timeoutMs } = options
    const forget = () => { if (this.#current === current) this.#current = undefined }
    try {
      const external = await answers(baseURL)
      if (current.cancelled) throw new SpeechFailure('service-unavailable', 'VieNeu was stopped while starting')
      if (external) { forget(); return }

      const running = launch(options)
      current.running = running
      void running.exited.then(forget)
      const deadline = Date.now() + timeoutMs
      while (!await answers(baseURL)) {
        if (running.ended !== undefined) throw new SpeechFailure('service-unavailable', `VieNeu did not start: ${running.ended}`)
        if (Date.now() > deadline) {
          await terminate(running)
          throw new SpeechFailure('timeout', `VieNeu did not answer within ${timeoutMs} ms of being started`)
        }
        await sleep(POLL_MS)
      }
    } catch (error) {
      forget()
      throw error
    }
  }
}
