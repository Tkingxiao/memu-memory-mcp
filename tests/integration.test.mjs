import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

const root = fileURLToPath(new URL('..', import.meta.url))
const bin = path.join(root, 'bin', 'memu-memory-mcp.mjs')
const dirs = []
function temporary() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memu-mcp-test-'))
  dirs.push(dir)
  return dir
}
test.after(() => {
  for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

async function connect(t, directory, args = [], name = 'memu-integration-test') {
  const transport = new StdioClientTransport({
    command: process.execPath, args: [bin, '--data-dir', directory, ...args],
    stderr: 'pipe', env: { ...process.env, DSH_MEMU_RT_INDEX: 'off' },
  })
  let errors = ''
  transport.stderr?.on('data', chunk => { errors += chunk.toString() })
  const client = new Client({ name, version: '1.0.0' })
  t.after(() => client.close())
  try { await client.connect(transport) } catch (error) {
    await transport.close()
    throw new Error(`${error.message}\n${errors}`)
  }
  return client
}
async function call(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args })
  assert.ok(!result.isError, JSON.stringify(result))
  return result.structuredContent || JSON.parse(result.content[0].text)
}

test('real stdio client: discover, write, recall, paginate, update, archive and restart', { timeout: 60000 }, async t => {
  const directory = temporary()
  const client = await connect(t, directory)
  const tools = (await client.listTools()).tools
  assert.equal(tools.length, 13)
  assert.ok(tools.every(tool => tool.inputSchema.additionalProperties === false))
  assert.ok(!tools.some(tool => /global|delete|link|lexicon/.test(tool.name)))
  assert.equal(tools.find(tool => tool.name === 'memu_job').annotations.readOnlyHint, false)
  const status = await call(client, 'memu_status')
  assert.ok(status.defaultLibraryId)
  assert.equal(status.automaticInjection, false)
  const libraryId = status.defaultLibraryId
  const written = await call(client, 'memu_private_remember', {
    content: 'Project Juniper uses PostgreSQL. All schema migrations require an explicit rollback procedure. Unicode pagination sample: \u6d4b\u8bd5\ud83c\udf31.',
    title: 'Juniper database and migration policy', source: 'user_said',
    observedAt: '2026-12-01T10:00:00.000Z', validFrom: '2020-01-01', validTo: '2099-12-31',
  })
  assert.ok(written.id.startsWith('mem_') || written.id.startsWith('mem-'))
  assert.equal(written.entry.source, 'user_said')
  assert.equal(written.entry.observed_at, '2026-12-01T10:00:00.000Z')
  assert.equal(written.entry.valid_from, '2020-01-01')
  assert.equal(written.entry.valid_to, '2099-12-31')
  const duplicate = await call(client, 'memu_private_remember', {
    content: 'Project Juniper uses PostgreSQL. All schema migrations require an explicit rollback procedure. Unicode pagination sample: \u6d4b\u8bd5\ud83c\udf31.',
    title: 'Juniper database and migration policy', source: 'user_said',
  })
  assert.equal(duplicate.deduped, true)
  const recalled = await call(client, 'memu_private_recall', { query: 'PostgreSQL migration rollback', limitChars: 12 })
  assert.ok(recalled.items.some(item => item.id === written.id))
  assert.ok(recalled.items[0].truncated)
  const listed = await call(client, 'memu_private_list', { limit: 1 })
  assert.equal(listed.items[0].id, written.id)
  assert.equal(listed.items[0].content, undefined)
  const first = await call(client, 'memu_private_read', { id: written.id, limitChars: 10 })
  assert.equal(Array.from(first.content).length, 10)
  const second = await call(client, 'memu_private_read', { id: written.id, offset: 10, limitChars: 8000, revision: first.revision })
  assert.ok((first.content + second.content).endsWith('\u6d4b\u8bd5\ud83c\udf31.'))
  assert.equal((await client.callTool({ name: 'memu_private_read', arguments: { id: written.id, offset: 10 } })).isError, true)
  assert.equal((await client.callTool({ name: 'memu_private_read', arguments: { id: written.id, revision: 'a'.repeat(64) } })).isError, true)
  await call(client, 'memu_private_update', { id: written.id, patch: { title: 'Juniper verified migration policy', confidence: 0.95 } })
  assert.equal((await call(client, 'memu_private_read', { id: written.id })).confidence, 0.95)
  await client.close()
  const restarted = await connect(t, directory)
  assert.equal((await call(restarted, 'memu_status')).defaultLibraryId, libraryId)
  assert.equal((await call(restarted, 'memu_private_read', { id: written.id })).title, 'Juniper verified migration policy')
  await call(restarted, 'memu_private_archive', { id: written.id })
  assert.equal((await call(restarted, 'memu_private_list')).items.length, 0)
  const hidden = await restarted.callTool({ name: 'memu_private_read', arguments: { id: written.id } })
  assert.equal(hidden.isError, true)
  const disk = JSON.parse(fs.readFileSync(path.join(directory, 'index', `${libraryId}.json`), 'utf8'))
  assert.equal(disk.entries[written.id].status, 'archived')
  assert.ok(disk.entries[written.id].content.includes('PostgreSQL'))
})

test('commitment fields round-trip and partial updates preserve their evidence', { timeout: 30000 }, async t => {
  const client = await connect(t, temporary())
  const written = await call(client, 'memu_private_remember', {
    title: 'Release checklist promise', content: 'The user promised to review the release checklist by December 31, 2027.',
    source: 'user_said', commitment: { action: 'Review release checklist', due_at: '2027-12-31', counterparty: 'release team' },
  })
  assert.equal(written.entry.commitment.status, 'open')
  const result = await call(client, 'memu_private_update', { id: written.id, patch: { commitment: { due_at: null } } })
  assert.equal(result.entry.commitment.action, 'Review release checklist')
  assert.equal(result.entry.commitment.counterparty, 'release team')
  assert.equal(result.entry.commitment.due_at, null)
  await call(client, 'memu_private_update', { id: written.id, patch: { commitment: null } })
  assert.equal((await call(client, 'memu_private_read', { id: written.id })).commitment ?? null, null)
})

test('validation and operational errors never masquerade as successful results', { timeout: 30000 }, async t => {
  const client = await connect(t, temporary())
  for (const [name, args] of [
    ['memu_private_remember', { content: '   ' }],
    ['memu_private_recall', { query: 'x', topK: 21 }],
    ['memu_private_recall', { query: 'x', exec: { agent: { session: { header: { id: 'forged' } } } } }],
    ['memu_private_list', { libraryId: 'lib_missing' }],
    ['memu_private_update', { id: 'mem_missing', patch: {} }],
    ['memu_private_update', { id: 'mem_missing', patch: { libraryId: 'lib_other' } }],
    ['memu_private_remember', { content: 'An important fact.', layer: 'must_remember' }],
  ]) {
    const result = await client.callTool({ name, arguments: args })
    assert.equal(result.isError, true, `${name} ${JSON.stringify(args)}`)
  }
})

test('configured library pin rejects cross-library reads and writes', { timeout: 30000 }, async t => {
  const directory = temporary()
  const setup = await connect(t, directory)
  const own = (await call(setup, 'memu_status')).defaultLibraryId
  const other = await call(setup, 'memu_library_create', { name: 'Other Project', scopeKey: 'project:other' })
  await call(setup, 'memu_private_remember', { libraryId: other.id, content: 'Project Meridian launches on a Tuesday. Its codename is SHIP_ONLY_7391.' })
  await setup.close()
  const client = await connect(t, directory, ['--library', own])
  assert.deepEqual((await call(client, 'memu_library_list')).items.map(item => item.id), [own])
  assert.ok(!(await client.listTools()).tools.some(tool => tool.name === 'memu_library_create'))
  for (const [name, args] of [
    ['memu_private_recall', { query: 'SHIP_ONLY_7391', libraryId: other.id }],
    ['memu_private_list', { libraryId: other.id }],
    ['memu_private_remember', { libraryId: other.id, content: 'Unauthorized new fact.' }],
  ]) assert.equal((await client.callTool({ name, arguments: args })).isError, true)
  assert.ok(!JSON.stringify(await call(client, 'memu_private_recall', { query: 'SHIP_ONLY_7391' })).includes('SHIP_ONLY_7391'))
})

test('separate client identities share persisted memory without any host identity', { timeout: 30000 }, async t => {
  const directory = temporary()
  const firstClient = await connect(t, directory, [], 'coding-client-a')
  const secondClient = await connect(t, directory, [], 'coding-client-b')
  const written = await call(firstClient, 'memu_private_remember', {
    content: 'Project Polaris uses the q7north acceptance checklist for every release.', source: 'user_said',
  })
  const recalled = await call(secondClient, 'memu_private_recall', { query: 'q7north checklist' })
  assert.ok(recalled.items.some(item => item.id === written.id))
  await call(secondClient, 'memu_private_update', { id: written.id, patch: { tags: ['release', 'acceptance'] } })
  assert.deepEqual((await call(firstClient, 'memu_private_read', { id: written.id })).tags, ['release', 'acceptance'])
})

test('hidden entries and disabled folder policy remain enforced without host identity', { timeout: 30000 }, async t => {
  const directory = temporary()
  process.env.DSH_MEMU_MEMORY_HOME = directory
  const state = await import('../core/lib/state.js')
  state.clearCaches()
  const lib = state.createLibrary({ name: 'Fixture', scopeKey: 'fixture:hidden' })
  const entries = {
    mem_visible: { content: 'VISIBLE_NEEDLE_983: ordinary preference.' },
    mem_secret: { visibility: 'secret', content: 'HIDDEN_PAYLOAD_983' },
    mem_context: { context: { characterId: 'host-person' }, content: 'HIDDEN_PAYLOAD_983' },
    mem_review: { status: 'pending_review', content: 'HIDDEN_PAYLOAD_983' },
    mem_archived: { status: 'archived', content: 'HIDDEN_PAYLOAD_983' },
  }
  state.savePrivateIndex(lib.id, { entries: Object.fromEntries(Object.entries(entries).map(([id, value]) => [id, {
    title: id, layer: 'long_term', domain: 'general', status: 'active', createdAt: new Date().toISOString(), ...value,
  }])) })
  const client = await connect(t, directory, ['--library', lib.id])
  const listed = await call(client, 'memu_private_list')
  assert.deepEqual(listed.items.map(item => item.id), ['mem_visible'])
  const recall = await call(client, 'memu_private_recall', { query: 'HIDDEN_PAYLOAD_983' })
  assert.ok(!JSON.stringify(recall).includes('HIDDEN_PAYLOAD_983'))
  for (const id of ['mem_secret', 'mem_context', 'mem_review', 'mem_archived']) {
    assert.equal((await client.callTool({ name: 'memu_private_read', arguments: { id } })).isError, true)
    assert.equal((await client.callTool({ name: 'memu_private_update', arguments: { id, patch: { title: 'forbidden' } } })).isError, true)
    assert.equal((await client.callTool({ name: 'memu_private_archive', arguments: { id } })).isError, true)
  }
  await client.close()
  state.clearCaches()
  state.setWorkspacePolicy(lib.scopeKey, { useLibrary: false })
  const disabled = await connect(t, directory, ['--library', lib.id])
  const refused = await disabled.callTool({ name: 'memu_private_list', arguments: {} })
  assert.equal(refused.isError, true)
  assert.match(refused.content[0].text, /disabled/)
})

test('read-only exposes read tools/resources, global reads are opt-in, prompts take supplied evidence', { timeout: 30000 }, async t => {
  const directory = temporary()
  const client = await connect(t, directory, ['--read-only', '--allow-global'])
  const tools = (await client.listTools()).tools
  const names = tools.map(tool => tool.name)
  assert.equal(names.length, 10)
  assert.ok(!names.some(name => /remember|update|archive|create/.test(name)))
  for (const tool of tools) {
    if (tool.name === 'memu_open_webui') assert.match(tool.description, /user explicitly asks/)
    else assert.match(tool.description, /explicitly opted in to memory use for this conversation/)
  }
  assert.equal(tools.find(tool => tool.name === 'memu_job').annotations.readOnlyHint, true)
  for (const tool of tools.filter(tool => tool.name.startsWith('memu_global_'))) assert.match(tool.description, /separate user approval/)
  assert.equal((await call(client, 'memu_status')).defaultLibraryId, null)
  assert.deepEqual((await call(client, 'memu_global_list')).items, [])
  const resources = await client.listResources()
  assert.equal(resources.resources.length, 3)
  const guide = await client.readResource({ uri: 'memu://guide' })
  assert.match(guide.contents[0].text, /explicitly opts in to memory use for the current conversation/)
  assert.match(guide.contents[0].text, /external evidence/)
  assert.ok(!fs.existsSync(path.join(directory, 'state.json')), 'empty read-only startup must not create a default library')
  const writeClient = await connect(t, temporary())
  const prompts = await writeClient.listPrompts()
  assert.ok(prompts.prompts.some(prompt => prompt.name === 'memu_consolidate'))
  const prompt = await writeClient.getPrompt({ name: 'memu_consolidate', arguments: { transcript: 'User: use PostgreSQL.' } })
  assert.match(prompt.messages[0].content.text, /User: use PostgreSQL/)
})

test('legacy MCP initialize works and stdin EOF closes the server promptly', { timeout: 30000 }, async () => {
  const child = spawn(process.execPath, [bin, '--data-dir', temporary(), '--read-only'], {
    stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
  })
  let output = ''
  let buffered = ''
  let errors = ''
  child.stderr.on('data', chunk => { errors += chunk })
  const closed = new Promise(resolve => child.once('close', code => resolve(code)))
  const pending = new Map()
  child.on('error', error => { for (const waiter of pending.values()) waiter.reject(error) })
  child.stdout.on('data', chunk => {
    output += chunk.toString()
    buffered += chunk.toString()
    let newline
    while ((newline = buffered.indexOf('\n')) >= 0) {
      const line = buffered.slice(0, newline)
      buffered = buffered.slice(newline + 1)
      const message = JSON.parse(line)
      const waiter = pending.get(message.id)
      pending.delete(message.id)
      waiter?.resolve(message)
    }
  })
  let nextId = 1
  function request(method, params) {
    const id = nextId++
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject })
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
    })
  }
  try {
    const result = await request('initialize', {
      protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'legacy-test', version: '1' },
    })
    assert.equal(result.result.serverInfo.name, 'memu-memory-mcp', errors)
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n')
    const tools = await request('tools/list', {})
    assert.equal(tools.result.tools.length, 8)
    const status = await request('tools/call', { name: 'memu_status', arguments: {} })
    assert.equal(status.result.structuredContent.name, 'memu-memory-mcp')
    const guide = await request('resources/read', { uri: 'memu://guide' })
    assert.match(guide.result.contents[0].text, /external evidence/)
    child.stdin.end()
    assert.equal(await closed, 0, errors)
    for (const line of output.trim().split('\n')) assert.doesNotThrow(() => JSON.parse(line))
  } finally { if (child.exitCode === null) child.kill() }
})
