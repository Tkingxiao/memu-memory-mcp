import fs from 'node:fs'
import path from 'node:path'
import { coreFiles } from './core-files.mjs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const core = path.join(root, 'core')
const snapshot = JSON.parse(fs.readFileSync(path.join(core, 'snapshot.json'), 'utf8'))
const actual = coreFiles(core)
const names = new Set([...Object.keys(snapshot.files), ...Object.keys(actual)])
const changed = [...names].filter(name => actual[name] !== snapshot.files[name])
if (changed.length) throw new Error(`Core snapshot mismatch: ${changed.join(', ')}. Review the core diff before running npm run snapshot.`)
console.log(`Verified bundled memory core: ${Object.keys(snapshot.files).length} files; no external source checkout required.`)
