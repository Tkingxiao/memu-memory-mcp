import path from 'node:path'
import { fileURLToPath } from 'node:url'

process.env.DSH_MEMU_MEMORY_HOME = path.resolve(fileURLToPath(new URL('../.local-data/', import.meta.url)))
process.env.MEMU_CONFIG = path.join(process.env.DSH_MEMU_MEMORY_HOME, 'config.env')
process.env.MEMU_CONFIG_ENV = process.env.MEMU_CONFIG
const { ensureEngine, engineStatus } = await import('../core/lib/engine.js')
const result = await ensureEngine({ log: message => console.log(message) })
console.log(JSON.stringify({ result, engine: engineStatus() }))
if (!result.ok) process.exitCode = 1
