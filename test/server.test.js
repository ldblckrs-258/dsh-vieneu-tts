import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { VieNeuServer } from '../server.js'

// Stands in for the vieneu program: records each start, answers /health, and keeps answering for a moment while it shuts down.
const PROGRAM = `#!${process.execPath}
const { appendFileSync, existsSync } = require('node:fs')
const { createServer } = require('node:http')
const args = process.argv.slice(2), option = name => args[args.indexOf(name) + 1]
appendFileSync('starts', JSON.stringify({ pid: process.pid, command: args[0], host: option('--host'), threads: option('--threads'), env: process.env }) + '\\n')
if (existsSync('broken')) { console.error('[lỗi] missing model'); process.exit(1) }
process.on('SIGTERM', () => setTimeout(() => process.exit(), 150))
setTimeout(() => createServer((req, res) => res.writeHead(req.url === '/health' ? 200 : 404).end()).listen(option('--port'), '127.0.0.1'), existsSync('slow') ? 60000 : 100)
`

const never = new AbortController().signal

async function freeAddress() {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise(resolve => server.close(resolve))
  return `http://127.0.0.1:${port}`
}

async function setup(t, flag) {
  const directory = await mkdtemp(join(tmpdir(), 'vieneu-'))
  const program = join(directory, 'vieneu')
  await writeFile(program, PROGRAM)
  await chmod(program, 0o755)
  if (flag) await writeFile(join(directory, flag), '')
  const server = new VieNeuServer()
  t.after(async () => { await server.close(); await rm(directory, { recursive: true }) })
  const starts = async () => {
    const lines = await readFile(join(directory, 'starts'), 'utf8').catch(() => '')
    return lines.split('\n').filter(Boolean).map(line => JSON.parse(line))
  }
  const started = async () => {
    for (;;) {
      const all = await starts()
      if (all.length > 0) return all
      await new Promise(resolve => setTimeout(resolve, 20))
    }
  }
  return { server, directory, starts, started, options: { directory, threads: 4, baseURL: await freeAddress(), apiKey: 'k', timeoutMs: 5000 } }
}

const healthy = baseURL => fetch(`${baseURL}/health`).then(response => response.ok, () => false)

function alive(pid) {
  try { process.kill(pid, 0); return true } catch { return false }
}

const skip = process.platform === 'win32' && 'the stand-in program is a Unix script'

test('a reading starts VieNeu with the chosen threads and key, on this computer only', { skip }, async (t) => {
  const { server, options, starts } = await setup(t)
  await server.ensure(options, never)
  assert.equal(await healthy(options.baseURL), true)
  const [{ command, host, threads, env }] = await starts()
  assert.deepEqual({ command, host, threads, key: env.VIENEU_API_KEY }, { command: 'serve', host: '127.0.0.1', threads: '4', key: 'k' })
})

test('keys in the environment of DSH are not passed to VieNeu', { skip }, async (t) => {
  process.env.DEEPSEEK_API_KEY = 'private'
  t.after(() => { delete process.env.DEEPSEEK_API_KEY })
  const { server, options, starts } = await setup(t)
  await server.ensure(options, never)
  assert.equal((await starts())[0].env.DEEPSEEK_API_KEY, undefined)
})

test('a server the user already runs is used, and is left running', { skip }, async (t) => {
  const { server, options, starts } = await setup(t)
  const own = createServer((_req, res) => { res.end() }).listen(new URL(options.baseURL).port, '127.0.0.1')
  await once(own, 'listening')
  t.after(() => { own.closeAllConnections(); own.close() })
  await server.ensure(options, never)
  await server.close()
  assert.deepEqual(await starts(), [])
  assert.equal(await healthy(options.baseURL), true)
})

test('readings share one VieNeu instead of starting one each', { skip }, async (t) => {
  const { server, options, starts } = await setup(t)
  await Promise.all([server.ensure(options, never), server.ensure(options, never)])
  await server.ensure(options, never)
  assert.equal((await starts()).length, 1)
})

test('closing the plugin ends the process it started', { skip }, async (t) => {
  const { server, options, starts } = await setup(t)
  await server.ensure(options, never)
  await server.close()
  assert.equal(alive((await starts())[0].pid), false)
  await assert.rejects(server.ensure(options, never), { code: 'service-unavailable' })
})

test('closing the plugin while VieNeu is starting leaves no process behind', { skip }, async (t) => {
  const { server, options, started } = await setup(t, 'slow')
  const reading = assert.rejects(server.ensure(options, never), { code: 'service-unavailable' })
  const [{ pid }] = await started()
  await server.close()
  await reading
  assert.equal(alive(pid), false)
})

test('a new thread count replaces the running VieNeu', { skip }, async (t) => {
  const { server, options, starts } = await setup(t)
  await server.ensure(options, never)
  await server.ensure({ ...options, threads: 2 }, never)
  const all = await starts()
  assert.deepEqual(all.map(start => [start.threads, alive(start.pid)]), [['4', false], ['2', true]])
})

test('a reading right after a settings change does not rely on the VieNeu that is shutting down', { skip }, async (t) => {
  const { server, options, starts } = await setup(t)
  await server.ensure(options, never)
  void server.stop()
  await server.ensure(options, never)
  await new Promise(resolve => setTimeout(resolve, 400))
  assert.equal(await healthy(options.baseURL), true)
  assert.equal((await starts()).length, 2)
})

test('VieNeu that quit is started again by the next reading', { skip }, async (t) => {
  const { server, options, starts } = await setup(t)
  await server.ensure(options, never)
  process.kill((await starts())[0].pid, 'SIGKILL')
  while (await healthy(options.baseURL));
  await new Promise(resolve => setTimeout(resolve, 100))
  await server.ensure(options, never)
  assert.equal((await starts()).length, 2)
  assert.equal(await healthy(options.baseURL), true)
})

test('the reason VieNeu gives for not starting is reported, and the next reading tries again', { skip }, async (t) => {
  const { server, directory, options } = await setup(t, 'broken')
  await assert.rejects(server.ensure(options, never), error => error.code === 'service-unavailable' && error.message.includes('missing model'))
  await rm(join(directory, 'broken'))
  await server.ensure(options, never)
  assert.equal(await healthy(options.baseURL), true)
})

test('a folder without the program is named in the failure', async (t) => {
  const { server, options } = await setup(t)
  const directory = join(tmpdir(), 'vieneu-no-such-folder')
  await assert.rejects(server.ensure({ ...options, directory }, never), error => error.code === 'service-unavailable' && error.message.includes(directory))
})

test('VieNeu that never answers is stopped instead of left running', { skip }, async (t) => {
  const { server, options, starts } = await setup(t, 'slow')
  await assert.rejects(server.ensure({ ...options, timeoutMs: 500 }, never), { code: 'timeout' })
  assert.equal(alive((await starts())[0].pid), false)
})

test('stopping a reading does not wait for VieNeu to start', { skip }, async (t) => {
  const { server, options, started } = await setup(t, 'slow')
  const caller = new AbortController()
  const reading = assert.rejects(server.ensure(options, caller.signal), { message: 'stopped' })
  await started()
  caller.abort(new Error('stopped'))
  await reading
})

test('VieNeu is not started for an address on another computer', { skip }, async (t) => {
  const { server, options, starts } = await setup(t)
  await assert.rejects(server.ensure({ ...options, baseURL: 'http://vieneu.invalid:8080' }, never), { code: 'service-unavailable' })
  assert.deepEqual(await starts(), [])
})
