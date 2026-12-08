import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import http from 'node:http'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const localDirectory = path.join(root, '.local-data')
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'memu-remote-vector-'))
process.env.DSH_MEMU_MEMORY_HOME = directory
process.env.MEMU_CONFIG = path.join(directory, 'config.env')
process.env.MEMU_CONFIG_ENV = process.env.MEMU_CONFIG
const { readConfig } = await import('../lib/config.mjs')
const { createService } = await import('../lib/service.mjs')
const { createAdmin } = await import('../lib/admin.mjs')
const { readVectorState } = await import('../core/lib/vector-profile.js')
const { embeddingWorkerManager, closeEmbeddingWorkers } = await import('../core/lib/local-embedding-manager.js')
const { closeMemuResident } = await import('../core/lib/memu.js')
// Test-only reuse of verified installed binaries; all SQLite indexes and API
// configuration are isolated. The external HTTP endpoint returns real ONNX vectors.
fs.mkdirSync(path.join(directory, 'engine'), { recursive: true })
fs.copyFileSync(path.join(localDirectory, 'engine', 'current.json'), path.join(directory, 'engine', 'current.json'))
const active = JSON.parse(fs.readFileSync(path.join(localDirectory, 'index', 'vector-active.json'), 'utf8'))
const sourceProfile = active.active.profile
sourceProfile.modelDir = path.resolve(localDirectory, sourceProfile.modelDir)
sourceProfile.runtimeDir = path.resolve(localDirectory, sourceProfile.runtimeDir)
const upstream = await embeddingWorkerManager().acquire(sourceProfile)
let requests = 0
const endpoint = http.createServer(async (req, res) => {
  try {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    requests++
    const response = await fetch(upstream.baseUrl.replace(/\/$/, '') + '/embeddings', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + upstream.token }, body: JSON.stringify({ ...payload, model: upstream.model + ':passage' }),
    })
    res.writeHead(response.status, { 'content-type': 'application/json' })
    res.end(await response.text())
  } catch { res.writeHead(500); res.end('{}') }
})
await new Promise(resolve => endpoint.listen(0, '127.0.0.1', resolve))
const config = readConfig(['--data-dir', directory], {})
const service = createService(config)
const admin = createAdmin(config, service)
try {
  await admin.invoke('saveMemuConfig', { provider: 'openai', model: 'independent-bge-endpoint', baseUrl: `http://127.0.0.1:${endpoint.address().port}/v1`, apiKey: 'local-contract-test-key' })
  const written = await service.remember({ title: 'Remote vector test', content: '用户晚间避免摄入咖啡因，以免影响入睡和睡眠质量。', source: 'user_said' })
  const rebuilt = await admin.invoke('rebuildRemoteIndex', { confirmed: true }, { background: false })
  assert.ok(rebuilt.ok)
  const result = await service.recall({ query: '晚上失眠时应该少喝哪些提神饮品？' })
  assert.ok(result.items.some(item => item.id === written.id), JSON.stringify(result))
  assert.ok(requests >= 2)
  assert.equal(service.status().backend, 'remote-api')
  const report = { ok: true, endpoint: 'isolated OpenAI-compatible HTTP service backed by real BGE ONNX inference', modelDimension: 512, requests, recallRoute: result.recallRoute, match: written.id }
  fs.writeFileSync(path.join(root, 'logs', 'remote-vector-live-report.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
} finally {
  admin.close()
  closeMemuResident()
  closeEmbeddingWorkers()
  endpoint.closeAllConnections()
  await new Promise(resolve => endpoint.close(resolve))
}
