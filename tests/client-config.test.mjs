import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const root = new URL('..', import.meta.url)

test('generic and Claude Code configurations select the same portable server', () => {
  const generic = JSON.parse(fs.readFileSync(new URL('examples/mcp.json', root), 'utf8')).mcpServers.memu
  const claude = JSON.parse(fs.readFileSync(new URL('examples/claude-code.mcp.json', root), 'utf8')).mcpServers.memu
  assert.equal(claude.type, 'stdio')
  assert.equal(claude.command, generic.command)
  assert.deepEqual(claude.args, generic.args)
  assert.deepEqual(claude.env, generic.env)
})

test('installed Codex recognizes its configuration in an isolated CODEX_HOME', { timeout: 30000 }, t => {
  const available = spawnSync('codex', ['--version'], { encoding: 'utf8', timeout: 10000, windowsHide: true })
  if (available.error?.code === 'ENOENT') return t.skip('Codex CLI is not installed')
  assert.equal(available.status, 0, available.stderr)
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'memu-codex-config-'))
  try {
    fs.copyFileSync(new URL('examples/codex.toml', root), path.join(home, 'config.toml'))
    const result = spawnSync('codex', ['mcp', 'list', '--json'], {
      encoding: 'utf8', timeout: 15000, windowsHide: true, env: { ...process.env, CODEX_HOME: home },
    })
    assert.equal(result.status, 0, result.stderr)
    const configured = JSON.parse(result.stdout).find(server => server.name === 'memu')
    assert.ok(configured, result.stdout)
    assert.equal(configured.transport.type, 'stdio')
    assert.equal(configured.transport.command, 'node')
    assert.match(configured.transport.args[0], /memu-memory-mcp\.mjs$/)
    const details = spawnSync('codex', ['mcp', 'get', 'memu', '--json'], {
      encoding: 'utf8', timeout: 15000, windowsHide: true, env: { ...process.env, CODEX_HOME: home },
    })
    assert.equal(details.status, 0, details.stderr)
    assert.equal(JSON.parse(details.stdout).enabled, false)
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})
