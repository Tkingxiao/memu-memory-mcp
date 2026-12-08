import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const requested = process.argv[2] || process.env.MEMU_CORE_SOURCE
if (!requested) throw new Error('Provide an explicit source checkout: npm run sync:core -- PATH. Normal builds use the bundled core.')
const source = path.resolve(requested)
const target = path.join(root, 'core')
if (!fs.existsSync(path.join(source, 'lib', 'port-memory.js'))) throw new Error('Source must contain lib/port-memory.js')
const metadata = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'))
// This is an explicit maintainer import, never an installation/build dependency.
// Keep module-relative worker, prompt and engine paths intact.
fs.mkdirSync(target, { recursive: true })
fs.cpSync(path.join(source, 'lib'), path.join(target, 'lib'), { recursive: true })
for (const name of ['requirements.lock', 'LICENSE']) fs.copyFileSync(path.join(source, name), path.join(target, name))
fs.writeFileSync(path.join(target, 'package.json'), JSON.stringify({ name: 'memu-memory-core', version: metadata.version, type: 'module', private: true, license: metadata.license }, null, 2) + '\n')
const hashes = {}
function hashTree(directory, prefix = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const name = path.posix.join(prefix, entry.name)
    if (entry.isDirectory()) hashTree(path.join(directory, entry.name), name)
    else hashes[name] = crypto.createHash('sha256').update(fs.readFileSync(path.join(directory, entry.name))).digest('hex')
  }
}
hashTree(path.join(target, 'lib'), 'lib')
for (const name of ['requirements.lock', 'LICENSE', 'package.json']) hashes[name] = crypto.createHash('sha256').update(fs.readFileSync(path.join(target, name))).digest('hex')
fs.writeFileSync(path.join(target, 'snapshot.json'), JSON.stringify({ origin: { name: metadata.name, version: metadata.version }, files: hashes }, null, 2) + '\n')
console.log(`Imported memory core: ${Object.keys(hashes).length} files; origin ${metadata.name}@${metadata.version}.`)
