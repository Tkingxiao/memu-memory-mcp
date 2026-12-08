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
