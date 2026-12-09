import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import sharp from 'sharp'

const root = fileURLToPath(new URL('..', import.meta.url))
async function open(t, flags = []) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'memu-admin-'))
  const transport = new StdioClientTransport({ command: process.execPath, args: [path.join(root, 'bin', 'memu-memory-mcp.mjs'), '--data-dir', directory, '--allow-management', '--webui', '--webui-port', '0', ...flags], env: { ...process.env, DSH_MEMU_RT_INDEX: 'off' }, stderr: 'pipe' })
  let diagnostics = ''
  transport.stderr.on('data', chunk => { diagnostics += chunk.toString() })
  const client = new Client({ name: 'portable-admin-test', version: '1' })
  await client.connect(transport)
  t.after(async () => { await client.close(); fs.rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }) })
  const url = /WebUI: (http[^\s]+)/.exec(diagnostics)?.[1]
  assert.ok(url, diagnostics)
  const parsed = new URL(url)
  const token = new URLSearchParams(parsed.hash.slice(1)).get('token')
  const auth = await fetch(parsed.origin + '/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) })
  assert.equal(auth.status, 200)
  const cookie = auth.headers.get('set-cookie').split(';')[0]
  const request = async (method, payload = {}) => {
    const response = await fetch(parsed.origin + '/api/' + method, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ payload }) })
    const envelope = await response.json()
    if (!envelope.result?.ok) throw new Error(envelope.result?.error?.message || envelope.error)
    return envelope.result.value
  }
  return { client, request, origin: parsed.origin, cookie, directory }
}

test('authenticated standalone WebUI serves real assets and rejects unauthorized/cross-origin requests', { timeout: 30000 }, async t => {
  const { origin, cookie, request } = await open(t)
  assert.equal((await fetch(origin + '/')).status, 401)
  const html = await fetch(origin + '/', { headers: { cookie } })
  assert.match(await html.text(), /__MEMU_PORTABLE__/)
  for (const asset of ['react.js', 'react-dom.js', 'client.js', 'standalone.js', 'graph-view.js', 'icon.png']) {
    const result = await fetch(origin + '/dsh-memu-memory/ui-assets/' + asset, { headers: { cookie } })
    assert.equal(result.status, 200, asset)
    assert.ok((await result.arrayBuffer()).byteLength > 100, asset)
  }
  const refused = await fetch(origin + '/api/getSettingsState', { method: 'POST', headers: { cookie, origin: 'https://untrusted.invalid', 'content-type': 'application/json' }, body: '{}' })
  assert.equal(refused.status, 403)
  assert.equal((await request('getSettingsState')).portable, true)
  assert.equal((await fetch(origin + '/conversations', { headers: { cookie } })).status, 200)
})

test('portable management covers review, archive/restore, graph, lexicon, export/import and backup', { timeout: 60000 }, async t => {
  const { client, request } = await open(t)
  const status = await request('portableStatus')
  const libraryId = status.defaultLibraryId
  const fact = { libraryId, title: 'Juniper engineering rule', content: 'Juniper production database migrations require an independently reviewed rollback script.' }
  const first = await request('addMemory', fact)
  assert.ok(first.id)
  const draft = await request('addMemory', fact)
  assert.equal(draft.deduped, true)
  const reviews = await request('listReviews', { libraryId })
  assert.ok(reviews.items.some(item => item.id === draft.id))
  await request('resolveReview', { libraryId, id: draft.id, action: 'reject', reason: 'Confirmed duplicate of the existing rule.' })
  assert.equal((await request('listReviews', { libraryId })).items.length, 0)
  await request('archiveMemory', { libraryId, id: first.id })
  assert.equal((await request('getMemory', { libraryId, id: first.id })).entry.status, 'archived')
  await request('updateMemory', { libraryId, id: first.id, patch: { status: 'active' } })
  assert.equal((await request('getMemory', { libraryId, id: first.id })).entry.status, 'active')
  const entity = await request('createEntity', { libraryId, name: 'Juniper', kind: 'org' })
  await request('linkEntries', { libraryId, fromId: first.id, toId: entity.id, kind: 'relation', note: 'Juniper is explicitly named in the database migration requirement.' })
  const graph = await request('getGraph', { libraryId, includeOrphans: true, limit: 200, depth: 1 })
  assert.ok(graph.nodes.some(node => node.id === entity.id))
  const term = await request('lexiconAdd', { libraryId, term: 'Juniper', kind: 'term', meaning: 'The project with the independent rollback review requirement.' })
  assert.ok(term.term?.termId)
  assert.ok((await request('lexiconList', { libraryId })).items.length > 0)
  const exported = await request('exportLibrary', { libraryId })
  assert.ok(exported.memories.some(item => item.id === first.id))
  const other = await request('createLibrary', { name: 'Imported project' })
  const imported = await request('importMemories', { libraryId: other.id, memories: JSON.stringify(exported) })
  assert.ok(imported.ids.length > 0)
  await assert.rejects(() => request('deleteMemory', { libraryId, id: first.id }), /confirmation/)
  const backup = await request('createBackup')
  assert.ok(backup.ok !== false)
  assert.ok((await request('listBackups')).backups.length > 0)
  const mcp = await client.callTool({ name: 'memu_manage', arguments: { operation: 'getGraph', payload: { libraryId, includeOrphans: true } } })
  assert.ok(!mcp.isError, JSON.stringify(mcp))
})

test('verified images are stored, attached, previewed and exported as a checked ZIP', { timeout: 30000 }, async t => {
  const { request, origin, cookie } = await open(t)
  const libraryId = (await request('portableStatus')).defaultLibraryId
  const png = await sharp({ create: { width: 64, height: 48, channels: 3, background: '#328873' } }).png().toBuffer()
  const image = await request('portableUpload', { libraryId, base64: png.toString('base64'), caption: 'Portable green image fixture.' })
  assert.match(image.sha256, /^[a-f0-9]{64}$/)
  const memory = await request('addMemory', { libraryId, title: 'Image evidence', content: 'The attached image is a plain green rectangle.', layer: 'long_term' })
  await request('updateMemory', { libraryId, id: memory.id, patch: { attachments: [{ sha256: image.sha256 }] } })
  const result = await fetch(`${origin}/dsh-memu-memory/attachment/${libraryId}/${image.sha256}`, { headers: { cookie } })
  assert.equal(result.status, 200)
  assert.equal((await sharp(Buffer.from(await result.arrayBuffer())).metadata()).format, 'webp')
  const exported = await request('exportLibrary', { libraryId, includeAttachments: true })
  assert.ok(exported.base64.length > 100)
  const other = await request('createLibrary', { name: 'Image import' })
  const imported = await request('importMemories', { libraryId: other.id, archiveBase64: exported.base64 })
  assert.equal(imported.missingAttachments, 0)
  assert.ok(imported.ids.length > 0)
})

test('conversations are explicit, durable, deduplicated and jobs expose configuration errors', { timeout: 30000 }, async t => {
  const { request, client } = await open(t)
  const row = await request('portableConversationCreate', { title: 'Independent coding transcript' })
  const messages = [{ id: 'source-1', role: 'user', text: 'The deployment must include a rollback checklist.' }]
  assert.equal((await request('portableConversationAppend', { conversationId: row.id, messages })).appended, 1)
  assert.equal((await request('portableConversationAppend', { conversationId: row.id, messages })).appended, 0)
  const job = await request('portableConsolidate', { conversationId: row.id })
  let completed
  for (let i = 0; i < 30; i++) {
    completed = await request('jobStatus', { jobId: job.id })
    if (completed.status !== 'running') break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  assert.equal(completed.status, 'failed')
  assert.match(completed.error, /summary endpoint/)
  assert.equal((await request('portableConversationList')).items[0].pendingMessages, 1)
  const status = await client.callTool({ name: 'memu_vector_status', arguments: {} })
  assert.equal(status.structuredContent.backend, 'lexical')
  assert.equal(status.structuredContent.engine.installed, false)
})

test('a library pin also restricts management, aggregate metadata and conversation jobs', { timeout: 30000 }, async t => {
  const { request, directory } = await open(t)
  const own = (await request('portableStatus')).defaultLibraryId
  const other = (await request('createLibrary', { name: 'Other project boundary' })).id
  const foreign = await request('portableConversationCreate', { libraryId: other, title: 'Other project transcript' })
  await request('portableConversationAppend', { conversationId: foreign.id, messages: [{ role: 'user', text: 'Other project evidence.' }] })
  const foreignJob = await request('portableConsolidate', { conversationId: foreign.id })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(root, 'bin', 'memu-memory-mcp.mjs'), '--data-dir', directory, '--library', own, '--allow-management'],
    env: { ...process.env, DSH_MEMU_RT_INDEX: 'off' }, stderr: 'pipe',
  })
  transport.stderr.on('data', () => {})
  const client = new Client({ name: 'pinned-admin-test', version: '1' })
  try {
    await client.connect(transport)
    const manage = (operation, payload = {}) => client.callTool({ name: 'memu_manage', arguments: { operation, payload } })
    for (const operation of ['listGlobal', 'getActivityLog', 'getDiagnosticReport', 'setSettings', 'clearActivityLog', 'deleteLibrary', 'portableMaintenance', 'portableCurate']) {
      const result = await manage(operation, { libraryId: own, confirmed: true, patch: { memoryBackend: 'api' } })
      assert.equal(result.isError, true, operation)
      assert.match(result.content[0].text, /allowlist/, operation)
    }
    for (const payload of [{}, { libraryId: 'global' }, { libraryId: 'all' }, { libraryId: other }]) {
      assert.equal((await manage('portableUpload', { ...payload, base64: 'AAAA' })).isError, true)
    }
    const settings = await manage('getSettingsState', { libraryId: own })
    assert.ok(!settings.isError, JSON.stringify(settings))
    assert.deepEqual(settings.structuredContent.libraries.map(library => library.id), [own])
    assert.ok(!JSON.stringify(settings).includes(other))
    assert.ok(!JSON.stringify(settings).includes(foreignJob.id))
    assert.equal((await manage('browseLibrary', { libraryId: other })).isError, true)
    assert.ok(!(await manage('browseLibrary', { libraryId: own })).isError)
    const created = await client.callTool({ name: 'memu_conversation', arguments: { action: 'create', title: 'Pinned conversation' } })
    const conversationId = created.structuredContent.id
    await client.callTool({ name: 'memu_conversation', arguments: { action: 'append', conversationId, messages: [{ role: 'user', text: 'Pinned project evidence.' }] } })
    const job = await client.callTool({ name: 'memu_conversation', arguments: { action: 'consolidate', conversationId } })
    assert.ok(!job.isError, JSON.stringify(job))
    const jobs = await client.callTool({ name: 'memu_job', arguments: { action: 'list' } })
    assert.deepEqual(jobs.structuredContent.jobs.map(item => item.id), [job.structuredContent.id])
    const result = await client.callTool({ name: 'memu_job', arguments: { action: 'get', jobId: job.structuredContent.id } })
    assert.ok(!result.isError, JSON.stringify(result))
    assert.equal(result.structuredContent.scope.libraryId, own)
    assert.equal((await client.callTool({ name: 'memu_job', arguments: { action: 'get', jobId: foreignJob.id } })).isError, true)
  } finally {
    await client.close()
  }
})
