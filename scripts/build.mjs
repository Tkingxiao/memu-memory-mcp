import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const core = path.join(root, 'core')
const snapshot = JSON.parse(fs.readFileSync(path.join(core, 'snapshot.json'), 'utf8'))
for (const [name, expected] of Object.entries(snapshot.files)) {
  const target = path.resolve(core, name)
  if (!target.startsWith(core + path.sep)) throw new Error('Invalid core snapshot path')
  const actual = crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex')
  if (actual !== expected) throw new Error(`Core snapshot mismatch: ${name}. Update the snapshot explicitly with npm run sync:core.`)
}
console.log(`Verified bundled memory core: ${Object.keys(snapshot.files).length} files; no external source checkout required.`)
