import os from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'

function booleanEnv(env, key) {
  const value = env[key]
  if (value === undefined || value === '') return false
  if (!['true', 'false', '1', '0'].includes(value)) throw new Error(`${key} must be true, false, 1 or 0`)
  return value === 'true' || value === '1'
}

export function readConfig(args = process.argv.slice(2), env = process.env) {
  const { values } = parseArgs({ args, options: {
    help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
    'data-dir': { type: 'string' }, library: { type: 'string' },
    'allowed-libraries': { type: 'string' }, 'read-only': { type: 'boolean' },
    'allow-global': { type: 'boolean' },
    webui: { type: 'boolean' }, 'webui-only': { type: 'boolean' },
    'webui-port': { type: 'string' }, 'allow-management': { type: 'boolean' },
    'background-maintenance': { type: 'boolean' },
  } })
  const libraryId = (values.library ?? env.MEMU_LIBRARY_ID)?.trim() || null
  const allowed = (values['allowed-libraries'] ?? env.MEMU_ALLOWED_LIBRARIES ?? '').split(',').map(id => id.trim()).filter(Boolean)
  for (const id of [libraryId, ...allowed].filter(Boolean)) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new Error('Invalid library id')
  }
  if (libraryId && allowed.length && !allowed.includes(libraryId)) throw new Error('The default library must be in MEMU_ALLOWED_LIBRARIES')
  const webPort = Number(values['webui-port'] ?? env.MEMU_WEBUI_PORT ?? 3210)
  if (!Number.isInteger(webPort) || webPort < 0 || webPort > 65535) throw new Error('webui-port must be an integer in 0..65535')
  return {
    help: values.help || false, version: values.version || false,
    dataDir: path.resolve(values['data-dir'] || env.MEMU_MCP_HOME || path.join(os.homedir(), '.memu-memory-mcp')),
    libraryId, allowedLibraries: allowed.length ? new Set(allowed) : libraryId ? new Set([libraryId]) : null,
    readOnly: values['read-only'] ?? booleanEnv(env, 'MEMU_MCP_READ_ONLY'),
    allowGlobal: values['allow-global'] ?? booleanEnv(env, 'MEMU_MCP_ALLOW_GLOBAL'),
    webui: values.webui || values['webui-only'],
    webOnly: values['webui-only'] || false, webPort,
    allowManagement: values['allow-management'] ?? booleanEnv(env, 'MEMU_MCP_ALLOW_MANAGEMENT'),
    backgroundMaintenance: values['background-maintenance'] ?? booleanEnv(env, 'MEMU_MCP_BACKGROUND_MAINTENANCE'),
  }
}

export const HELP = `memu-memory-mcp 0.2.0
Usage: memu-memory-mcp [options]

  --data-dir PATH          Storage directory (MEMU_MCP_HOME; default ~/.memu-memory-mcp)
  --library ID             Default library; restrict access to this library
  --allowed-libraries IDS  Comma-separated allowed library ids (overrides the pin)
  --read-only              Omit all memory/library write tools
  --allow-global           Enable restricted, read-only global memory tools
  --webui                  Start the authenticated local memory studio
  --webui-only             Run only the studio; no stdin connection required
  --webui-port PORT        Studio port (default 3210; 0 selects a free port)
  --allow-management       Expose owner administration through MCP tools
  --background-maintenance Process supplied conversations while idle
  -h, --help               Print help
  -v, --version            Print version

Transport: MCP stdio. Diagnostics go to stderr.
`
