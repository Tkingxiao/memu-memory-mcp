#!/usr/bin/env node
import { readConfig, HELP } from '../lib/config.mjs'
import path from 'node:path'

try {
  const config = readConfig()
  if (config.help || config.version) {
    process.stdout.write(config.help ? HELP : '0.2.0\n')
  } else {
    // Select storage before loading any stateful memory module. Do not inherit a
    // DSH profile implicitly: sharing a data directory must be an explicit choice.
    process.env.DSH_MEMU_MEMORY_HOME = config.dataDir
    const memuConfigPath = path.join(config.dataDir, 'config.env')
    process.env.MEMU_CONFIG = memuConfigPath
    process.env.MEMU_CONFIG_ENV = memuConfigPath
    if (process.env.MEMU_PYTHON) process.env.DSH_MEMU_PYTHON = process.env.MEMU_PYTHON
    const { serveStdio } = await import('@modelcontextprotocol/server/stdio')
    const { createRuntime } = await import('../lib/runtime.mjs')
    const { createMcpServer } = await import('../lib/server.mjs')
    const runtime = await createRuntime(config)
    const handle = config.webOnly ? null : serveStdio(() => createMcpServer(runtime.service, config, undefined, runtime), {
      onerror: error => process.stderr.write(`[memu-memory-mcp] transport error: ${error.name || 'Error'}\n`),
    })
    let closing = false
    const close = async () => {
      if (closing) return
      closing = true
      await handle?.close()
      await runtime.close()
    }
    process.once('SIGINT', () => { void close() })
    process.once('SIGTERM', () => { void close() })
    if (!config.webOnly) process.stdin.once('end', () => { void close() })
  }
} catch (error) {
  // Startup diagnostics contain configuration problems, never environment dumps.
  process.stderr.write(`[memu-memory-mcp] ${error?.message || 'Startup failed'}\n`)
  process.exitCode = 1
}
