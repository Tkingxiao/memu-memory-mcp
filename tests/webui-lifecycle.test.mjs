import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

const root = fileURLToPath(new URL('..', import.meta.url))
const bin = path.join(root, 'bin', 'memu-memory-mcp.mjs')

test('WebUI starts only after explicit MCP tool call and returns an authenticated local link', { timeout: 30000 }, async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'memu-webui-lifecycle-'))
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [bin, '--data-dir', directory, '--webui-port', '0'],
    env: { ...process.env, DSH_MEMU_RT_INDEX: 'off' },
    stderr: 'pipe',
  })
  let diagnostics = ''
  transport.stderr.on('data', chunk => { diagnostics += chunk.toString() })
  const client = new Client({ name: 'webui-lifecycle-test', version: '1.0.0' })
  t.after(async () => {
    await client.close()
    fs.rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  })

  await client.connect(transport)
  const before = await client.callTool({ name: 'memu_status', arguments: {} })
  assert.equal(before.structuredContent.webuiAvailable, true)
  assert.equal(before.structuredContent.webuiRunning, false)
  assert.doesNotMatch(diagnostics, /WebUI:/)

  const opened = await client.callTool({ name: 'memu_open_webui', arguments: {} })
  assert.ok(!opened.isError)
  const { url, port } = opened.structuredContent
  const parsed = new URL(url)
  assert.equal(parsed.hostname, '127.0.0.1')
  assert.equal(Number(parsed.port), port)
  const token = new URLSearchParams(parsed.hash.slice(1)).get('token')
  assert.ok(token)

  const unauthorized = await fetch(parsed.origin + '/')
  assert.equal(unauthorized.status, 401)
  const authenticated = await fetch(parsed.origin + '/api/auth', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  assert.equal(authenticated.status, 200)
  const status = await client.callTool({ name: 'memu_status', arguments: {} })
  assert.equal(status.structuredContent.webuiRunning, true)
})
