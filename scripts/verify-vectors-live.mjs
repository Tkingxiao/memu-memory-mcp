import path from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const directory = path.resolve(fileURLToPath(new URL('../.local-data/', import.meta.url)))
process.env.DSH_MEMU_MEMORY_HOME = directory
process.env.MEMU_CONFIG = path.join(directory, 'config.env')
process.env.MEMU_CONFIG_ENV = process.env.MEMU_CONFIG
const local = await import('../core/lib/local-vector-service.js')
const state = await import('../core/lib/state.js')
const memory = await import('../core/lib/port-memory.js')
const { closeEmbeddingWorkers } = await import('../core/lib/local-embedding-manager.js')
const { closeMemuResident } = await import('../core/lib/memu.js')
const { engineStatus } = await import('../core/lib/engine.js')
const report = { at: new Date().toISOString(), engine: engineStatus().version, checks: [] }
try {
  const id = 'bge-small-zh-v1.5-int8'
  console.log('Installing/verifying the managed ONNX runtime...')
  const runtime = await local.installLocalVectorRuntime({ modelId: id, confirmed: true, source: 'npmjs' })
  report.checks.push({ name: 'runtime', result: runtime.result || runtime.runtime || 'installed' })
  console.log('Downloading/verifying the pinned embedding model...')
  const downloaded = await local.downloadLocalVectorModel(id, { confirmed: true })
  report.checks.push({ name: 'model', result: downloaded.result })
  local.selectLocalVectorModel(id)
  const health = await local.testLocalVector()
  assert.equal(health.ok, true)
  assert.ok(health.dimension > 0)
  report.checks.push({ name: 'real-embedding-health', model: health.model, dimension: health.dimension })
  const lib = state.createLibrary({ name: 'Vector acceptance', scopeKey: 'portable-vector-acceptance' })
  const existing = await memory.privateList({ libraryId: lib.id })
  let idMemory = existing.files.find(file => file.entry?.title === 'Caffeine preference')?.name
  if (!idMemory) idMemory = (await memory.privateRemember({ libraryId: lib.id, title: 'Caffeine preference', content: '用户晚上睡不着，医生建议傍晚以后不要喝咖啡、浓茶等含咖啡因的饮料。', source: 'user_said' })).id
  console.log('Building a shadow vector generation...')
  const migration = await local.switchLocalVectorProfile({ id, force: true })
  assert.equal(migration.result?.ok, true, JSON.stringify(migration.result))
  state.updateSettings({ memoryBackend: 'api', vectorSource: 'local' })
  const recalled = await memory.privateRecall({ libraryId: lib.id, query: '为了改善失眠，睡前应该避免哪些提神饮品？', topK: 3 })
  assert.ok(recalled.files.some(file => file.name === idMemory), JSON.stringify(recalled))
  report.checks.push({ name: 'semantic-recall', id: idMemory, route: recalled.recallRoute, matches: recalled.files.map(file => file.name) })
  assert.ok(!/lexical|degrad|fallback/i.test(recalled.recallRoute || ''))
  const added = await memory.privateRemember({ libraryId: lib.id, title: 'Release acceptance', content: 'Project Solstice requires an independent rollback checklist for database schema updates.', source: 'user_said' })
  const db = state.memoryDbPath(lib.id)
  const checked = spawnSync(engineStatus().current.python, ['-c', 'import sqlite3,sys,json; c=sqlite3.connect(sys.argv[1]); print(json.dumps({"segments":c.execute("select count(*) from memu_recall_file_segments").fetchone()[0],"files":c.execute("select count(*) from memu_recall_files").fetchone()[0]}))', db], { encoding: 'utf8', windowsHide: true, timeout: 30000 })
  assert.equal(checked.status, 0, checked.stderr)
  const counts = JSON.parse(checked.stdout)
  assert.ok(counts.segments > 0)
  report.checks.push({ name: 'actual-sqlite-vector-rows', ...counts, writtenId: added.id })
  report.ok = true
  fs.writeFileSync(new URL('../logs/vector-live-report.json', import.meta.url), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
} finally {
  closeMemuResident()
  closeEmbeddingWorkers()
  local.closeLocalVectorService()
}
