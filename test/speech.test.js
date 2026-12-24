import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { readKey, streamSpeech } from '../speech.js'

const PCM = 'audio/pcm; rate=48000; encoding=signed-int; bits=16; channels=1'

async function serve(t, handler) {
  const server = createServer(handler).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.closeAllConnections(); server.close() })
  return `http://127.0.0.1:${server.address().port}`
}

const request = (baseURL, extra) => ({ baseURL, apiKey: 'k', text: 'Xin chào', voice: 'hai_dang', speed: 1.25, style: 'tin_tuc', sampleRate: 48000, idleTimeoutMs: 2000, ...extra })

async function collect(options, signal = new AbortController().signal) {
  const chunks = []
  for await (const chunk of streamSpeech(options, signal)) chunks.push(chunk)
  return Buffer.concat(chunks)
}

test('sends the text, voice, speed, style and key, and returns the audio unchanged', async (t) => {
  let seen
  const url = await serve(t, async (req, res) => {
    let body = ''
    for await (const part of req) body += part
    seen = { path: req.url, key: req.headers.authorization, body: JSON.parse(body) }
    res.writeHead(200, { 'content-type': PCM }).end(Buffer.from([1, 2, 3, 4]))
  })
  assert.deepEqual(await collect(request(url)), Buffer.from([1, 2, 3, 4]))
  assert.deepEqual(seen, { path: '/v1/audio/speech', key: 'Bearer k', body: { input: 'Xin chào', voice: 'hai_dang', speed: 1.25, style: 'tin_tuc', response_format: 'pcm' } })
})

test('playback starts before the server has finished speaking', async (t) => {
  let finish
  const url = await serve(t, (_req, res) => {
    res.writeHead(200, { 'content-type': PCM }).write(Buffer.from([1, 2]))
    finish = () => res.end(Buffer.from([3, 4]))
  })
  const audio = streamSpeech(request(url), new AbortController().signal)
  assert.deepEqual(Buffer.from((await audio.next()).value), Buffer.from([1, 2]))
  finish()
  assert.deepEqual(Buffer.from((await audio.next()).value), Buffer.from([3, 4]))
  assert.equal((await audio.next()).done, true)
})

for (const [status, code] of [[401, 'api-key-invalid'], [400, 'text-rejected'], [503, 'service-unavailable'], [500, 'service-error']]) {
  test(`HTTP ${status} tells the listener ${code}`, async (t) => {
    const url = await serve(t, (_req, res) => { res.writeHead(status).end('{"error":{"message":"why"}}') })
    await assert.rejects(collect(request(url)), error => error.code === code && error.message.includes('why'))
  })
}

test('a stopped server is reported as unavailable', async () => {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = `http://127.0.0.1:${server.address().port}`
  await new Promise(resolve => server.close(resolve))
  await assert.rejects(collect(request(url)), { code: 'service-unavailable' })
})

test('a server killed while speaking fails the reading instead of ending it as complete', async (t) => {
  const url = await serve(t, (_req, res) => {
    res.writeHead(200, { 'content-type': PCM }).write(Buffer.from([1, 2]), () => setTimeout(() => res.destroy(), 20))
  })
  await assert.rejects(collect(request(url)), { code: 'service-error' })
})

test('a silent server times out', async (t) => {
  const url = await serve(t, () => {})
  await assert.rejects(collect(request(url, { idleTimeoutMs: 50 })), { code: 'timeout' })
})

test('a listener slower than the timeout does not lose the reading', async (t) => {
  const url = await serve(t, (_req, res) => {
    res.writeHead(200, { 'content-type': PCM }).write(Buffer.from([1, 2]), () => setTimeout(() => res.end(Buffer.from([3, 4])), 20))
  })
  const audio = streamSpeech(request(url, { idleTimeoutMs: 100 }), new AbortController().signal)
  await audio.next()
  await new Promise(resolve => setTimeout(resolve, 250))
  assert.deepEqual(Buffer.from((await audio.next()).value), Buffer.from([3, 4]))
})

test('an empty answer is a failure, not a silent reading', async (t) => {
  const url = await serve(t, (_req, res) => { res.writeHead(200, { 'content-type': PCM }).end() })
  await assert.rejects(collect(request(url)), { code: 'service-error' })
})

test('audio at another sample rate is refused rather than played at the wrong speed', async (t) => {
  const url = await serve(t, (_req, res) => { res.writeHead(200, { 'content-type': PCM.replace('48000', '24000') }).end(Buffer.from([1, 2])) })
  await assert.rejects(collect(request(url)), { code: 'service-error' })
})

for (const [how, stop] of [
  ['stopping the reading', async (audio, caller) => { caller.abort(new Error('stopped')); await assert.rejects(audio.next(), { message: 'stopped' }) }],
  ['leaving the stream early', async (audio) => { await audio.return() }],
]) {
  test(`${how} ends the request so VieNeu stops working`, async (t) => {
    let closed
    const url = await serve(t, (_req, res) => {
      closed = once(res, 'close')
      res.writeHead(200, { 'content-type': PCM }).write(Buffer.from([1, 2]))
    })
    const caller = new AbortController()
    const audio = streamSpeech(request(url), caller.signal)
    await audio.next()
    await stop(audio, caller)
    await closed
  })
}

test('VieNeu started without a key works with no key file', async (t) => {
  let authorization = 'not asked'
  const url = await serve(t, (req, res) => {
    authorization = req.headers.authorization
    res.writeHead(200, { 'content-type': PCM }).end(Buffer.from([1, 2]))
  })
  const apiKey = await readKey(join(tmpdir(), 'vieneu-no-such-key-file'))
  assert.deepEqual(await collect(request(url, { apiKey })), Buffer.from([1, 2]))
  assert.equal(authorization, undefined)
})

test('the line break an editor adds to the key file is not sent as part of the key', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'vieneu-'))
  t.after(() => rm(dir, { recursive: true }))
  await writeFile(join(dir, 'api-key'), 'secret\n')
  assert.equal(await readKey(join(dir, 'api-key')), 'secret')
})

test('a key file that exists but cannot be read is reported instead of reading without a key', async () => {
  await assert.rejects(readKey(tmpdir()), { code: 'api-key-invalid' })
})
