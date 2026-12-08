import { createService } from './service.mjs'
import { createAdmin } from './admin.mjs'
import { createConversations } from './conversations.mjs'
import { startWebUi } from './web.mjs'

export async function createRuntime(config) {
  const service = createService(config)
  const admin = createAdmin(config, service)
  const conversations = createConversations(config, service, admin)
  admin.conversations = conversations
  let webui = config.webui ? await startWebUi(config, admin) : null
  if (webui) process.stderr.write(`[memu-memory-mcp] WebUI: ${webui.url}\n`)
  async function openWebUi() {
    if (!webui) {
      webui = await startWebUi(config, admin)
      process.stderr.write(`[memu-memory-mcp] WebUI: ${webui.url}\n`)
    }
    return { url: webui.url, port: webui.port }
  }
  let closed = false
  return { service, admin, conversations, openWebUi, get webuiRunning() { return webui !== null },
    async close() {
      if (closed) return
      closed = true
      conversations.close()
      admin.close()
      await webui?.close()
    },
  }
}
