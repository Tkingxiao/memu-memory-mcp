import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import { readConfig } from '../lib/config.mjs'

test('storage is isolated from inherited DSH profile variables', () => {
  const config = readConfig([], { DSH_MEMU_HOME: '/existing-host', DSH_MEMU_MEMORY_HOME: '/other-host' })
  assert.equal(config.dataDir, path.join(os.homedir(), '.memu-memory-mcp'))
  assert.equal(config.readOnly, false)
  assert.equal(config.allowGlobal, false)
})

test('library pin cannot be widened through an implicit default', () => {
  const config = readConfig(['--library', 'lib_one'], {})
  assert.deepEqual([...config.allowedLibraries], ['lib_one'])
  assert.throws(() => readConfig(['--library', 'lib_one', '--allowed-libraries', 'lib_two'], {}), /default library/)
})

test('explicit flags and environment produce bounded access', () => {
  const config = readConfig(['--data-dir', '.', '--allow-global'], {
    MEMU_MCP_READ_ONLY: 'true', MEMU_ALLOWED_LIBRARIES: 'lib_one, lib_two',
  })
  assert.equal(config.readOnly, true)
  assert.equal(config.allowGlobal, true)
  assert.deepEqual([...config.allowedLibraries], ['lib_one', 'lib_two'])
  assert.throws(() => readConfig([], { MEMU_MCP_READ_ONLY: 'maybe' }), /must be/)
  assert.throws(() => readConfig(['--library', '../escape'], {}), /Invalid library/)
  assert.throws(() => readConfig(['--unknown'], {}), /Unknown option/)
})
