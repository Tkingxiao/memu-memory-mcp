import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { standaloneHtml, standaloneAssetResponse } from '../core/lib/webui.js'
import { portableAttachment, streamMediaExport, importMediaStream } from '../core/lib/media.js'

const WEB = fileURLToPath(new URL('../web/', import.meta.url))
const COOKIE = 'memu_studio'

export async function startWebUi(config, admin) {
  const token = crypto.randomBytes(32).toString('base64url')
  const same = value => typeof value === 'string' && value.length === token.length && crypto.timingSafeEqual(Buffer.from(value), Buffer.from(token))
  let port
  function json(res, status, value) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
    res.end(JSON.stringify(value))
  }
  async function body(req, limit = 4 * 1024 * 1024) {
    const chunks = []
    let bytes = 0
    for await (const chunk of req) {
      bytes += chunk.length
      if (bytes > limit) throw Object.assign(new Error('Request body too large'), { status: 413 })
      chunks.push(chunk)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
  }
  const server = http.createServer(async (req, res) => {
    try {
      const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`])
      if (!allowedHosts.has(req.headers.host)) return json(res, 403, { error: 'Host is not allowed' })
      const origin = `http://${req.headers.host}`
      if (req.headers.origin && req.headers.origin !== origin) return json(res, 403, { error: 'Origin is not allowed' })
      const url = new URL(req.url, origin)
      const pathname = url.pathname
      res.setHeader('X-Frame-Options', 'DENY')
      res.setHeader('Referrer-Policy', 'no-referrer')
      if (req.method === 'GET' && pathname === '/auth') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        return res.end('<!doctype html><meta charset="utf-8"><title>MemU</title><p id="status">Connecting to MemU...</p><script>(async()=>{const token=new URLSearchParams(location.hash.slice(1)).get("token");history.replaceState(null,"","/auth");const r=await fetch("/api/auth",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token})});if(r.ok)location.replace("/#/settings/memories");else document.getElementById("status").textContent="Open the WebUI URL printed by the running memory server."})()</script>')
      }
      if (req.method === 'POST' && pathname === '/api/auth') {
        const payload = await body(req, 1024)
        if (!same(payload.token)) return json(res, 403, { error: 'Invalid WebUI token' })
        res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/`)
        return json(res, 200, { ok: true })
      }
      const cookie = String(req.headers.cookie || '').split(';').map(item => item.trim()).find(item => item.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)
      if (!same(cookie)) return json(res, 401, { error: 'Open the authenticated WebUI URL printed by the server' })
      if (req.method === 'GET' && ['/studio.css', '/conversations.js'].includes(pathname)) {
        res.writeHead(200, { 'Content-Type': pathname.endsWith('.css') ? 'text/css; charset=utf-8' : 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' })
        return res.end(fs.readFileSync(path.join(WEB, pathname.slice(1))))
      }
      if (req.method === 'GET' && pathname.startsWith('/dsh-memu-memory/ui-assets/')) {
        const asset = standaloneAssetResponse(pathname, req.headers['if-none-match'])
        if (!asset) { res.writeHead(404); return res.end() }
        res.writeHead(asset.notModified ? 304 : 200, { 'Content-Type': pathname.endsWith('.png') ? 'image/png' : pathname.endsWith('.svg') ? 'image/svg+xml' : 'application/javascript; charset=utf-8', ETag: asset.etag, 'Cache-Control': 'no-cache' })
        return res.end(asset.notModified ? undefined : asset.body)
      }
      if (req.method === 'GET' && ['/', '/dsh-memu-memory/ui', '/dsh-memu-memory/settings'].includes(pathname)) {
        const html = standaloneHtml().replace('</head>', '<link rel="stylesheet" href="/studio.css"></head>').replace('<body>', '<body data-portable="true">').replace('<script src="/dsh-memu-memory/ui-assets/react.js">', '<script>window.__MEMU_PORTABLE__=true</script><script src="/dsh-memu-memory/ui-assets/react.js">')
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        return res.end(html)
      }
      if (req.method === 'GET' && pathname === '/conversations') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        return res.end(fs.readFileSync(path.join(WEB, 'conversations.html')))
      }
      const attachment = /^\/dsh-memu-memory\/attachment\/([A-Za-z0-9_-]+)\/([a-f0-9]{64})$/.exec(pathname)
      if (req.method === 'GET' && attachment) {
        admin.checkLibrary(attachment[1])
        const image = await portableAttachment({ libraryId: attachment[1], sha256: attachment[2], original: url.searchParams.get('original') === '1' })
        if (!image) { res.writeHead(404); return res.end() }
        res.writeHead(200, { 'Content-Type': image.mime, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' })
        return res.end(image.data)
      }
      const archive = /^\/dsh-memu-memory\/(export|import)\/([A-Za-z0-9_-]+)\.zip$/.exec(pathname)
      if (archive) {
        admin.checkLibrary(archive[2])
        if (archive[1] === 'export' && req.method === 'GET') {
          const exported = await admin.invoke('exportLibrary', { libraryId: archive[2] }, { background: false })
          return await streamMediaExport(archive[2], exported, res)
        }
        if (archive[1] === 'import' && req.method === 'POST') {
          if (config.readOnly) throw new Error('Read-only server')
          const imported = await importMediaStream(archive[2], req)
          const value = await admin.invoke('importMemories', { libraryId: archive[2], memories: imported.memories, graph: imported.graph }, { background: false })
          return json(res, 200, { ok: true, value: { ...value, missingAttachments: imported.missing } })
        }
      }
      const match = /^\/(?:dsh-memu-memory|api)\/([A-Za-z][A-Za-z0-9]+)$/.exec(pathname)
      if (req.method === 'POST' && match) {
        if (!String(req.headers['content-type']).startsWith('application/json')) throw Object.assign(new Error('Expected application/json'), { status: 415 })
        const envelope = await body(req, match[1] === 'portableUpload' ? 12 * 1024 * 1024 : 4 * 1024 * 1024)
        const endpoint = match[1]
        if (envelope.method && envelope.method !== endpoint) throw new Error('RPC method does not match endpoint')
        let result
        try { result = { ok: true, value: await admin.invoke(endpoint, envelope.payload || envelope) } }
        catch (error) { result = { ok: false, error: { code: error.code || 'MEMU_OPERATION_FAILED', message: admin.scrub({ message: error.message }).message } } }
        return json(res, 200, { type: 'server-response', rpcId: envelope.rpcId || null, result })
      }
      json(res, 404, { error: 'Not found' })
    } catch (error) {
      if (res.headersSent) return res.destroy()
      json(res, error.status || 400, { error: admin.scrub({ message: error.message }).message })
    }
  })
  const listen = attempt => new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(attempt, '127.0.0.1', () => { server.removeListener('error', reject); resolve() })
  })
  for (let attempt = config.webPort, tries = 0; ; tries++, attempt++) {
    try { await listen(attempt); break } catch (error) { if (error.code !== 'EADDRINUSE' || tries >= 20 || attempt === 0) throw error }
  }
  port = server.address().port
  const url = `http://127.0.0.1:${port}/auth#token=${token}`
  return { url, port, close: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve) }) }
}
