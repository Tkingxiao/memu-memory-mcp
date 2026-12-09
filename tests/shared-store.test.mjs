import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

function run(code, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', code], {
      cwd: root, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk })
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk })
    child.once('error', reject)
    child.once('close', code => code === 0 ? resolve(stdout) : reject(new Error(stderr || `child exited ${code}`)))
  })
}

test('independent harness processes can write to one explicitly shared private library', { timeout: 30000 }, async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'memu-shared-store-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  const env = {
    ...process.env,
    DSH_MEMU_MEMORY_HOME: directory,
    MEMU_CONFIG: path.join(directory, 'config.env'),
    MEMU_CONFIG_ENV: path.join(directory, 'config.env'),
  }
  const library = JSON.parse(await run(`
    const { createLibrary } = await import('./core/lib/state.js')
    console.log(JSON.stringify(createLibrary({ name: 'Shared Harness Test', scopeKey: 'shared-harness-test' })))
  `, env))
  const writer = worker => {
    const items = Array.from({ length: 8 }, () => ({
      title: `Worker ${worker} ${randomUUID()}`,
      content: `qxvory-${randomUUID()} zelmik-${randomUUID()}`,
    }))
    return run(`
      const memory = await import('./core/lib/port-memory.js')
      const items = ${JSON.stringify(items)}
      const results = await Promise.all(items.map(item => memory.privateRemember({
        libraryId: ${JSON.stringify(library.id)}, ...item, source: 'tool',
      })))
      console.log(JSON.stringify(results.map(result => result.id)))
    `, env)
  }

  const writes = await Promise.all([writer(1), writer(2)])
  assert.equal(JSON.parse(writes[0]).length, 8)
  assert.equal(JSON.parse(writes[1]).length, 8)
  const listed = JSON.parse(await run(`
    const memory = await import('./core/lib/port-memory.js')
    const result = await memory.privateList({ libraryId: ${JSON.stringify(library.id)}, offset: 0, limit: 100 })
    console.log(JSON.stringify({ total: result.total, count: result.files.length }))
  `, env))
  assert.equal(listed.total, 16)
  assert.equal(listed.count, 16)
})
