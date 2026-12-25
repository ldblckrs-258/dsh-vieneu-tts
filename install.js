import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { access, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { environment, PROGRAM } from './server.js'

const VERSION = '0.2.7'
const RELEASE = `https://github.com/vuisme/VieNeu-TTS-Rust/releases/download/v${VERSION}`
const BUILDS = {
  'darwin-arm64': { file: 'vieneu-macos-arm64.tar.gz', bytes: 12628024, sha256: 'be80091b96165516eb57587cc814c9189bfd18dae7b7ea9be44e1ca094193f62' },
  'darwin-x64': { file: 'vieneu-macos-x86_64.tar.gz', bytes: 13931928, sha256: 'f88329b32dad278e1ba4ac8bc58319f08d4c67e162d749d3ef5defbd0ccede66' },
  'linux-arm64': { file: 'vieneu-linux-arm64.tar.gz', bytes: 15654332, sha256: '878558cdd4bedebdb515415eca49fed35a2f588d2a6a91067c5a4b3899d8b73f' },
  'linux-x64': { file: 'vieneu-linux-x86_64.tar.gz', bytes: 17327747, sha256: '29e3d570a8f9dd8b45ee9d5d23fdf0a9c8f23ef8eabd91b3f4394770cb036141' },
  'win32-x64': { file: 'vieneu-windows-x86_64.zip', bytes: 12921389, sha256: 'a0e6c3179d08d92e97c4b44885c4313355757d45443dd9b4f1ba0ad4403b27e1' },
}
const MODEL_BYTES = 399_012_266
const DETAIL_LIMIT = 500

// Windows' own tar also reads zip files; another tar found first in PATH may not.
const TAR = process.platform === 'win32' ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar'

const exists = path => access(path).then(() => true, () => false)

async function sizeOf(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true }).catch(() => [])
  // A temporary file can be renamed between listing and measuring it.
  const sizes = await Promise.all(entries.filter(entry => entry.isFile()).map(entry => stat(join(entry.parentPath, entry.name)).then(({ size }) => size, () => 0)))
  return sizes.reduce((sum, size) => sum + size, 0)
}

async function download(url, path, sha256, signal, onBytes) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`${url} answered HTTP ${response.status}`)
  const hash = createHash('sha256')
  await pipeline(response.body, async function* (chunks) {
    for await (const chunk of chunks) {
      hash.update(chunk)
      onBytes(chunk.byteLength)
      yield chunk
    }
  }, createWriteStream(path), { signal })
  if (hash.digest('hex') === sha256) return
  await rm(path)
  throw new Error(`${basename(path)} does not match its expected checksum`)
}

async function run(program, args, cwd, signal) {
  signal.throwIfAborted()
  const child = spawn(program, args, { cwd, env: environment(), stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true })
  let output = ''
  child.stderr.setEncoding('utf8').on('data', (text) => { output = (output + text).slice(-DETAIL_LIMIT) })
  const kill = () => child.kill()
  signal.addEventListener('abort', kill, { once: true })
  try {
    const code = await new Promise((resolve, reject) => { child.once('error', reject).once('close', resolve) })
    signal.throwIfAborted()
    if (code !== 0) throw new Error(output.trim() || `${basename(program)} exited with ${code}`)
  } finally {
    signal.removeEventListener('abort', kill)
  }
}

/** Downloads one tested VieNeu release and its voice model into a folder that belongs to this plugin. */
export class VieNeuInstall {
  #root
  #build
  #release
  #job
  #failure

  constructor({ root = join(homedir(), '.local/share/dsh-vieneu-tts'), builds = BUILDS, release = RELEASE } = {}) {
    this.#root = root
    this.#build = builds[`${process.platform}-${process.arch}`]
    this.#release = release
  }

  /** Folder of the program. */
  get directory() { return join(this.#root, `v${VERSION}`) }

  /** Folder of the voice model, which a later VieNeu version can keep using. */
  get home() { return this.#root }

  get #complete() { return join(this.directory, 'complete') }
  get #models() { return join(this.#root, 'models') }

  installed() { return exists(this.#complete) }

  async status() {
    const total = this.#build && this.#build.bytes + MODEL_BYTES
    if (this.#job) return { phase: 'downloading', received: Math.min(this.#job.received + await sizeOf(this.#models), total), total }
    if (await this.installed()) return { phase: 'installed', version: VERSION, directory: this.#root }
    if (!this.#build) return { phase: 'unsupported' }
    return this.#failure === undefined ? { phase: 'absent', total } : { phase: 'failed', detail: this.#failure, total }
  }

  start() {
    if (this.#job || !this.#build) return
    const job = { controller: new AbortController(), received: 0 }
    const { signal } = job.controller
    this.#failure = undefined
    this.#job = job
    job.done = this.#install(job, signal).catch((error) => {
      if (signal.aborted) return
      this.#failure = error.cause?.message || error.message
      console.error('[vieneu-tts] VieNeu could not be downloaded:', this.#failure)
    }).finally(() => { this.#job = undefined })
  }

  /** Stops a download but keeps what arrived, so that the next one continues from there. */
  async close() {
    this.#job?.controller.abort()
    await this.#job?.done
  }

  /** Stops a download and deletes what arrived. */
  async cancel() {
    if (!this.#job) return
    await this.close()
    await Promise.all([this.directory, this.#models, this.#archive].map(path => rm(path, { recursive: true, force: true })))
  }

  get #archive() { return join(this.#root, this.#build.file) }

  async #install(job, signal) {
    const { file, sha256 } = this.#build
    await mkdir(this.#root, { recursive: true })
    await download(`${this.#release}/${file}`, this.#archive, sha256, signal, (bytes) => { job.received += bytes })
    await rm(this.directory, { recursive: true, force: true })
    await mkdir(this.directory)
    // The zip has no top folder, unlike the tar.gz files.
    await run(TAR, ['-xf', this.#archive, ...(file.endsWith('.zip') ? [] : ['--strip-components=1'])], this.directory, signal)
    await rm(this.#archive)
    await run(join(this.directory, PROGRAM), ['download', '--home', this.#root], this.directory, signal)
    await writeFile(this.#complete, '')
  }
}

/** Serves the installer to the plugin's settings page: GET reads its state, POST starts it, DELETE cancels it. */
export async function handleInstall(install, request, response, peer) {
  const send = (status, body) => { response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body)) }
  if (peer?.principal.kind !== 'owner') return send(403, { message: 'owner access required' })
  if (!['GET', 'POST', 'DELETE'].includes(request.method)) return send(405, { message: 'method not allowed' })
  if (request.method === 'POST' && !await install.installed()) install.start()
  if (request.method === 'DELETE') await install.cancel()
  send(200, await install.status())
}
