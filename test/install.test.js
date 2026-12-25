import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { handleInstall, VieNeuInstall } from '../install.js'
import { VieNeuServer } from '../server.js'

// Stands in for the vieneu program: `download` writes a model as the files in its folder say, `serve` needs that model.
const PROGRAM = `#!${process.execPath}
const { existsSync, mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const [command, ...args] = process.argv.slice(2), option = name => args[args.indexOf(name) + 1]
const models = join(option('--home'), 'models'), model = join(models, 'model')
if (command === 'download') {
  mkdirSync(models, { recursive: true })
  writeFileSync(join(option('--home'), 'pid'), String(process.pid))
  if (existsSync(join(option('--home'), 'offline'))) { console.error('[lỗi] no connection'); process.exit(1) }
  writeFileSync(model, 'x'.repeat(1000))
  if (existsSync(join(option('--home'), 'slow'))) setTimeout(() => {}, 60000)
} else if (existsSync(model)) {
  require('node:http').createServer((_req, res) => res.end()).listen(option('--port'), '127.0.0.1')
} else process.exit(1)
`

const skip = process.platform === 'win32' && 'the stand-in program is a Unix script'

async function setup(t, { flag, sha256 } = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'vieneu-install-'))
  const root = join(directory, 'root')
  await mkdir(join(directory, 'vieneu-test'))
  await writeFile(join(directory, 'vieneu-test', 'vieneu'), PROGRAM, { mode: 0o755 })
  execFileSync('tar', ['-czf', join(directory, 'vieneu-test.tar.gz'), '-C', directory, 'vieneu-test'])
  await mkdir(root)
  if (flag) await writeFile(join(root, flag), '')
  const archive = await readFile(join(directory, 'vieneu-test.tar.gz'))
  const release = createServer((request, response) => {
    if (request.url === '/vieneu-test.tar.gz') response.end(archive)
    else response.writeHead(404).end()
  }).listen(0, '127.0.0.1')
  await once(release, 'listening')
  const build = { file: 'vieneu-test.tar.gz', bytes: archive.length, sha256: sha256 ?? createHash('sha256').update(archive).digest('hex') }
  const options = { root, builds: { [`${process.platform}-${process.arch}`]: build }, release: `http://127.0.0.1:${release.address().port}` }
  const install = new VieNeuInstall(options)
  t.after(async () => { await install.close(); release.closeAllConnections(); release.close(); await rm(directory, { recursive: true }) })
  return { root, build, options, install }
}

async function until(install, wanted) {
  for (;;) {
    const status = await install.status()
    if (wanted(status)) return status
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}

const settled = install => until(install, ({ phase }) => phase !== 'downloading')

function alive(pid) {
  try { process.kill(pid, 0); return true } catch { return false }
}

test('one start is enough to have a VieNeu that can read', { skip }, async (t) => {
  const { root, install } = await setup(t)
  assert.equal((await install.status()).phase, 'absent')
  install.start()
  assert.equal((await settled(install)).phase, 'installed')
  assert.deepEqual((await readdir(root)).sort(), ['models', 'pid', 'v0.2.7'])

  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address()
  await new Promise(resolve => probe.close(resolve))
  const server = new VieNeuServer()
  t.after(() => server.close())
  await server.ensure({ directory: install.directory, home: install.home, threads: 4, baseURL: `http://127.0.0.1:${port}`, apiKey: '', timeoutMs: 5000 }, new AbortController().signal)
})

test('a finished download is still there after DSH restarts', { skip }, async (t) => {
  const { options, install } = await setup(t)
  install.start()
  await settled(install)
  assert.equal(await new VieNeuInstall(options).installed(), true)
})

test('a program that differs from the tested release is neither unpacked nor run', { skip }, async (t) => {
  const { root, install } = await setup(t, { sha256: '0'.repeat(64) })
  install.start()
  const status = await settled(install)
  assert.equal(status.phase, 'failed')
  assert.match(status.detail, /checksum/)
  assert.deepEqual(await readdir(root), [])
})

test('a failed model download does not count as installed, says why, and can be tried again', { skip }, async (t) => {
  const { root, install } = await setup(t, { flag: 'offline' })
  install.start()
  const status = await settled(install)
  assert.equal(status.phase, 'failed')
  assert.match(status.detail, /no connection/)
  assert.equal(await install.installed(), false)
  await rm(join(root, 'offline'))
  install.start()
  assert.equal((await settled(install)).phase, 'installed')
})

test('a missing release is reported with its address', { skip }, async (t) => {
  const { options } = await setup(t)
  const install = new VieNeuInstall({ ...options, release: `${options.release}/gone` })
  install.start()
  const { phase, detail } = await settled(install)
  assert.equal(phase, 'failed')
  assert.match(detail, /gone\/vieneu-test\.tar\.gz answered HTTP 404/)
})

test('progress counts what has arrived', { skip }, async (t) => {
  const { build, install } = await setup(t, { flag: 'slow' })
  install.start()
  const { received, total } = await until(install, status => status.received > build.bytes)
  assert.equal(received, build.bytes + 1000)
  assert.ok(total > received)
})

for (const [how, kept] of [['cancel', false], ['close', true]]) {
  test(`${how} ends the download and ${kept ? 'keeps what arrived for the next one' : 'deletes what arrived'}`, { skip }, async (t) => {
    const { root, build, install } = await setup(t, { flag: 'slow' })
    install.start()
    await until(install, status => status.received > build.bytes)
    const pid = Number(await readFile(join(root, 'pid'), 'utf8'))
    await install[how]()
    assert.equal(alive(pid), false)
    assert.equal(existsSync(join(root, 'models')), kept)
    assert.equal((await install.status()).phase, 'absent')
  })
}

test('a computer without a VieNeu build is told so', async (t) => {
  const { options } = await setup(t)
  const install = new VieNeuInstall({ ...options, builds: {} })
  install.start()
  assert.equal((await install.status()).phase, 'unsupported')
})

test('only the owner of DSH can start a download', { skip }, async (t) => {
  const { install } = await setup(t, { flag: 'slow' })
  const ask = async (method, kind) => {
    let status, body
    await handleInstall(install, { method }, { writeHead(code) { status = code; return this }, end(text) { body = JSON.parse(text) } }, kind && { principal: { kind } })
    return [status, body.phase]
  }
  assert.deepEqual(await ask('POST', 'guest'), [403, undefined])
  assert.deepEqual(await ask('POST', undefined), [403, undefined])
  assert.deepEqual(await ask('GET', 'owner'), [200, 'absent'])
  assert.deepEqual(await ask('POST', 'owner'), [200, 'downloading'])
  assert.deepEqual(await ask('DELETE', 'owner'), [200, 'absent'])
  assert.deepEqual(await ask('PUT', 'owner'), [405, undefined])
})
