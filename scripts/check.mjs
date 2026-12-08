import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const files = []
function walk(directory) {
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, item.name)
    if (item.isDirectory()) walk(file)
    else if (/\.m?js$/.test(item.name)) files.push(file)
  }
}
for (const directory of ['bin', 'lib', 'web', 'scripts', 'tests']) {
  if (fs.existsSync(path.join(root, directory))) walk(path.join(root, directory))
}
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(result.stderr || `Syntax check failed: ${file}`)
}
// This process has neither DSH peer packages nor its test loader.
const result = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('./core/lib/port-memory.js'); await import('./lib/runtime.mjs')"], { cwd: root, encoding: 'utf8', timeout: 30_000 })
if (result.status !== 0) throw new Error(result.stderr || 'The standalone memory core could not load.')
console.log(`Checked ${files.length} source files and the host-independent memory entry.`)
