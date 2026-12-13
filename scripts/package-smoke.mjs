import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

const root = fileURLToPath(new URL('..', import.meta.url))
const npm = process.env.npm_execpath
if (!npm) throw new Error('Run this script with npm run test:package')
const logs = path.join(root, 'logs')
fs.mkdirSync(logs, { recursive: true })
const logFile = path.join(logs, 'package-smoke.log')
fs.writeFileSync(logFile, '')
function run(args, cwd) {
  const result = spawnSync(process.execPath, [npm, ...args], { cwd, encoding: 'utf8', timeout: 120000, windowsHide: true })
  fs.appendFileSync(logFile, `${result.stdout || ''}\n${result.stderr || ''}\n`)
  if (result.status !== 0) throw new Error(`npm ${args[0]} failed; see ${logFile}`)
  return result.stdout
}

async function verifyPackage(work) {
  // Install outside the workspace, without lifecycle scripts or the sibling repo.
  run(['pack', '--pack-destination', work], root)
  const archive = fs.readdirSync(work).find(name => name.endsWith('.tgz'))
  const installation = path.join(work, 'installation')
  fs.mkdirSync(installation)
  run(['install', path.join(work, archive), '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], installation)
  const installed = path.join(installation, 'node_modules', 'memu-memory-mcp')
  if (fs.existsSync(path.join(installation, 'node_modules', '@deepseek-ai'))) throw new Error('Unexpected host dependencies')
  for (const name of ['README.md', 'README.zh.md', 'AGENTS.md', 'docs/integrations.md', 'examples/opencode/opencode.json', 'examples/workbuddy-code/.mcp.json']) {
    if (!fs.existsSync(path.join(installed, name))) throw new Error(`Missing packaged documentation or example: ${name}`)
  }
  run(['run', 'build'], installed)
  run(['run', 'check'], installed)
  const client = new Client({ name: 'package-smoke', version: '1.0.0' })
  const transport = new StdioClientTransport({
    command: process.execPath, args: [path.join(installed, 'bin', 'memu-memory-mcp.mjs'), '--data-dir', path.join(work, 'data')], stderr: 'pipe',
  })
  transport.stderr?.on('data', chunk => fs.appendFileSync(logFile, chunk))
  try {
    await client.connect(transport)
    const tools = await client.listTools()
    if (tools.tools.length !== 13) throw new Error('Packaged tool discovery failed')
    const written = await client.callTool({ name: 'memu_private_remember', arguments: { content: 'Packaged standalone memory verifies the zircon checksum policy.' } })
    if (written.isError) throw new Error(JSON.stringify(written))
    const recalled = await client.callTool({ name: 'memu_private_recall', arguments: { query: 'zircon checksum' } })
    if (recalled.isError || !recalled.structuredContent?.items.some(item => item.id === written.structuredContent?.id)) throw new Error('Packaged write/recall failed')
    fs.appendFileSync(logFile, `Standalone production install, build, check, discovery, write and recall passed.\n`)
    console.log('Standalone production package passed.')
  } finally {
    await client.close()
  }
}

const tempRoot = fs.realpathSync(os.tmpdir())
const work = fs.mkdtempSync(path.join(tempRoot, 'memu-package-smoke-'))
try {
  await verifyPackage(work)
} finally {
  // Only remove this invocation's private staging directory.
  if (path.dirname(work) === tempRoot && fs.realpathSync(work) === work) {
    fs.rmSync(work, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 })
  }
}
if (fs.existsSync(work)) throw new Error('Package smoke staging directory could not be removed')
