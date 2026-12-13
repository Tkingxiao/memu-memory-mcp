import fs from 'node:fs'
import path from 'node:path'
import { coreFiles } from './core-files.mjs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../core/', import.meta.url))
const snapshotFile = path.join(root, 'snapshot.json')
const snapshot = JSON.parse(fs.readFileSync(snapshotFile, 'utf8'))
snapshot.files = coreFiles(root)
fs.writeFileSync(snapshotFile, JSON.stringify(snapshot, null, 2) + '\n')
console.log(`Recorded ${Object.keys(snapshot.files).length} bundled core files.`)
