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
  const session = JSON.parse(fs.readFileSync(new URL('examples/mcp-session.json', root), 'utf8')).mcpServers.memu
  const trae = JSON.parse(fs.readFileSync(new URL('examples/trae/mcp.json', root), 'utf8')).mcpServers.memu
  const opencode = JSON.parse(fs.readFileSync(new URL('examples/opencode/opencode.json', root), 'utf8')).mcp.servers.memu
  assert.equal(claude.type, 'stdio')
  assert.equal(claude.command, generic.command)
  assert.deepEqual(claude.args, generic.args)
  assert.deepEqual(claude.env, generic.env)
  assert.equal(trae.type, 'stdio')
  assert.equal(trae.command, generic.command)
  assert.deepEqual(trae.args, generic.args)
  assert.deepEqual(trae.env, generic.env)
  assert.equal(session.type, 'stdio')
  assert.equal(session.command, generic.command)
  assert.match(session.args[0], /memu-memory-mcp\.mjs$/)
  assert.equal(session.args[1], '--data-dir')
  assert.equal(opencode.type, 'local')
  assert.equal(opencode.disabled, true)
  assert.equal(opencode.command[0], generic.command)
  assert.match(opencode.command[1], /memu-memory-mcp\.mjs$/)
})

test('additional harness templates are scoped and disabled where supported', () => {
  const qoder = JSON.parse(fs.readFileSync(new URL('examples/qoder/settings.local.json', root), 'utf8')).mcpServers.memu
  const workbuddyProject = JSON.parse(fs.readFileSync(new URL('examples/workbuddy-code/.mcp.json', root), 'utf8'))
  const workbuddyUser = JSON.parse(fs.readFileSync(new URL('examples/workbuddy-ide/mcp.json', root), 'utf8')).mcpServers.memu
  const codex = fs.readFileSync(new URL('examples/codex.toml', root), 'utf8')
  const dsh = fs.readFileSync(new URL('examples/dsh/mcp-server.yml', root), 'utf8')

  assert.equal(qoder.type, 'stdio')
  assert.equal(qoder.disabled, true)
  assert.deepEqual(workbuddyProject.disabledMcpServers, ['memu'])
  assert.equal(workbuddyUser.disabled, true)
  assert.match(codex, /enabled = false/)
  assert.match(dsh, /\n- insert:/)
  assert.match(dsh, /@deepseek-ai\/dsh-mcp-client/)
  assert.doesNotMatch(dsh, /--webui(?:\s|$)/m)
})

test('shared guidance requires opt-in and shortcuts only open the WebUI on explicit request', () => {
  const policy = fs.readFileSync(new URL('examples/agent-instructions.md', root), 'utf8')
  const claudeSkill = fs.readFileSync(new URL('examples/claude/skills/memu-webui/SKILL.md', root), 'utf8')
  const codexSkill = fs.readFileSync(new URL('examples/codex/skills/memu-webui/SKILL.md', root), 'utf8')
  assert.match(policy, /At the start of each new conversation, do not call any `memu_\*` tool/)
  assert.match(policy, /Global memory is cross-project/)
  assert.match(claudeSkill, /disable-model-invocation: true/)
  assert.match(codexSkill, /allow_implicit_invocation: false/)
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

    fs.copyFileSync(new URL('examples/codex-session.config.toml', root), path.join(home, 'memu-session.config.toml'))
    const base = spawnSync('codex', ['mcp', 'list', '--json'], {
      encoding: 'utf8', timeout: 15000, windowsHide: true, env: { ...process.env, CODEX_HOME: home },
    })
    assert.equal(base.status, 0, base.stderr)
    assert.ok(!JSON.parse(base.stdout).some(server => server.name === 'memu_session'))
    const session = spawnSync('codex', ['--profile', 'memu-session', 'mcp', 'list', '--json'], {
      encoding: 'utf8', timeout: 15000, windowsHide: true, env: { ...process.env, CODEX_HOME: home },
    })
    assert.equal(session.status, 0, session.stderr)
    const approved = JSON.parse(session.stdout).find(server => server.name === 'memu_session')
    assert.ok(approved, session.stdout)
    assert.equal(approved.enabled, true)
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})
