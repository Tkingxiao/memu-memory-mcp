import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import http from 'node:http'

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'memu-consolidation-'))
process.env.DSH_MEMU_MEMORY_HOME = directory
process.env.MEMU_CONFIG = path.join(directory, 'config.env')
process.env.MEMU_CONFIG_ENV = process.env.MEMU_CONFIG
const { readConfig } = await import('../lib/config.mjs')
const { createService } = await import('../lib/service.mjs')
const { createAdmin } = await import('../lib/admin.mjs')
const { createConversations } = await import('../lib/conversations.mjs')
const { getSummaryConfig } = await import('../core/lib/memu-config.js')
const state = await import('../core/lib/state.js')
const config = readConfig(['--data-dir', directory], {})
const service = createService(config)
const admin = createAdmin(config, service)
const calls = []
let responder = () => JSON.stringify({ memories: [] })
const endpoint = http.createServer(async (req, res) => {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  calls.push({ url: req.url, model: payload.model })
  const prompt = payload.messages[0].content
  const content = responder(prompt)
  res.writeHead(200, { 'content-type': 'application/json' })
  res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content } }] }))
})
await new Promise(resolve => endpoint.listen(0, '127.0.0.1', resolve))
await admin.invoke('saveMemuConfig', { summaryModel: 'test-summary-contract', summaryBaseUrl: `http://127.0.0.1:${endpoint.address().port}/v1`, clearSummaryKey: true })
const conversations = createConversations(config, service, admin)
admin.conversations = conversations
test.after(async () => { conversations.close(); admin.close(); endpoint.closeAllConnections(); await new Promise(resolve => endpoint.close(resolve)); state.clearCaches(); fs.rmSync(directory, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }) })

test('supplied transcripts run through a real independent HTTP summary contract and checkpoint only on success', async () => {
  const row = conversations.create({ title: 'Standalone evidence' })
  conversations.append({ conversationId: row.id, messages: [{ role: 'user', text: 'Project Atlas requires a reviewed rollback plan before database migration.' }] })
  responder = () => JSON.stringify({ memories: [{ title: 'Atlas rollback acceptance', content: 'Project Atlas requires a reviewed rollback plan before database migration.', source: 'user_said' }] })
  const result = await conversations.consolidate({ conversationId: row.id })
  assert.equal(result.written.length, 1)
  assert.equal(conversations.list().find(item => item.id === row.id).pendingMessages, 0)
  assert.ok((await service.recall({ query: 'Atlas rollback' })).items.some(item => item.id === result.written[0].id))
  conversations.append({ conversationId: row.id, messages: [{ role: 'user', text: 'Another useful constraint is awaiting review.' }] })
  responder = () => 'malformed output'
  await assert.rejects(() => conversations.consolidate({ conversationId: row.id }), /invalid JSON/)
  assert.equal(conversations.list().find(item => item.id === row.id).pendingMessages, 1)
  assert.equal(calls[0].url, '/v1/chat/completions')
  assert.equal(calls[0].model, 'test-summary-contract')
})

test('global curation commits grounded evidence and refuses invented quote membership', async () => {
  const row = conversations.create({ title: 'Global source' })
  const quote = 'I prefer concise answers with an explicit verification result at the end.'
  conversations.append({ conversationId: row.id, messages: [{ role: 'user', text: quote }] })
  responder = () => JSON.stringify({ memories: [{ op: 'create', domain: 'personal', title: 'Answer preference', content: quote, confidence: 0.85, evidence: [{ sessionId: row.id, quote }] }] })
  const result = await conversations.curate({ conversationIds: [row.id] })
  assert.ok(result.created + result.pending > 0, JSON.stringify(result))
  const saved = Object.values(state.loadGlobalIndex().entries)
  assert.ok(saved.some(entry => entry.title === 'Answer preference' && entry.evidence.some(evidence => evidence.sessionId === row.id)))
  const count = saved.length
  responder = () => JSON.stringify({ memories: [{ op: 'create', domain: 'personal', title: 'Invented secret', content: 'An unsupported invented global claim.', confidence: 0.9, evidence: [{ sessionId: 'other-conversation', quote: 'This quote was not in the selected source.' }] }] })
  const rejected = await conversations.curate({ conversationIds: [row.id] })
  assert.equal(rejected.created, 0)
  assert.equal(Object.values(state.loadGlobalIndex().entries).filter(entry => entry.status === 'active').length, saved.filter(entry => entry.status === 'active').length)
})

test('maintenance closes only the same action with exact user evidence', async () => {
  const row = conversations.create({ title: 'Commitment proof' })
  const written = await service.remember({ title: 'Release checklist', content: 'The user promised to review the release checklist.', commitment: { action: 'review release checklist', status: 'open' }, source: 'user_said' })
  const quote = 'I completed the review release checklist and delivered the signed release document.'
  conversations.append({ conversationId: row.id, messages: [{ role: 'user', text: quote }] })
  responder = () => JSON.stringify({ results: [{ assignedId: written.id, result: 'done', evidence: [{ sessionId: row.id, seq: 1, quote }] }] })
  const result = await conversations.maintenance({ libraryId: written.libraryId })
  assert.ok(result.results.some(item => item.id === written.id && item.applied), JSON.stringify(result))
  assert.equal((await service.read({ id: written.id })).commitment.status, 'done')
  const unproven = await service.remember({ title: 'Security audit', content: 'The user promised to finish the separate security audit.', commitment: { action: 'finish security audit', status: 'open' }, source: 'user_said' })
  responder = () => JSON.stringify({ results: [{ assignedId: unproven.id, result: 'done', evidence: [{ sessionId: row.id, seq: 1, quote: 'I completed the security audit.' }] }] })
  await conversations.maintenance({ libraryId: unproven.libraryId })
  assert.equal((await service.read({ id: unproven.id })).commitment.status, 'open')
})
