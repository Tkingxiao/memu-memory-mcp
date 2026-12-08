import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../core/', import.meta.url))
const snapshotFile = path.join(root, 'snapshot.json')
const snapshot = JSON.parse(fs.readFileSync(snapshotFile, 'utf8'))
const files = {}
function visit(directory, relative = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const name = path.posix.join(relative, entry.name)
    if (name === 'snapshot.json') continue
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) visit(file, name)
    else files[name] = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  }
}
visit(root)
snapshot.files = files
snapshot.adaptations = ['Host consolidation is lazy-loaded; portable services provide their own execution.', 'Standalone browser assets use the portable HTTP service.']
fs.writeFileSync(snapshotFile, JSON.stringify(snapshot, null, 2) + '\n')
console.log(`Recorded ${Object.keys(files).length} bundled core files.`)
