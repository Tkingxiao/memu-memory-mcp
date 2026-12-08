import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'memu-studio-browser-'))
const evidence = path.join(root, 'logs', 'browser')
fs.mkdirSync(evidence, { recursive: true })
const child = spawn(process.execPath, [path.join(root, 'bin', 'memu-memory-mcp.mjs'), '--data-dir', directory, '--webui-only', '--webui-port', '0'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, DSH_MEMU_RT_INDEX: 'off' } })
let stderr = ''
const ready = new Promise((resolve, reject) => {
  child.on('error', reject)
  child.stderr.on('data', chunk => { stderr += chunk.toString(); const matched = /WebUI: (http[^\s]+)/.exec(stderr); if (matched) resolve(matched[1]) })
  child.once('exit', code => reject(new Error(`WebUI exited ${code}: ${stderr}`)))
})
let browser
const report = { pages: [], errors: [], rpcErrors: [], screenshots: [] }
try {
  const url = await ready
  const executable = process.env.PLAYWRIGHT_EXECUTABLE_PATH || (process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : undefined)
  browser = await chromium.launch({ ...(executable && fs.existsSync(executable) ? { executablePath: executable } : {}), headless: true })
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.on('pageerror', error => report.errors.push(error.message))
  page.on('response', async response => {
    if (response.url().includes('/dsh-memu-memory/') && response.request().method() === 'POST') {
      const value = await response.json().catch(() => null)
      if (value?.result?.ok === false) report.rpcErrors.push({ path: new URL(response.url()).pathname, message: value.result.error?.message })
    }
  })
  await page.goto(url)
  await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 30000 })
  async function call(method, payload = {}) {
    return page.evaluate(async ({ method, payload }) => {
      const response = await fetch('/api/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ payload }) })
      const envelope = await response.json()
      if (!envelope.result.ok) throw new Error(envelope.result.error.message)
      return envelope.result.value
    }, { method, payload })
  }
  const libraryId = (await call('portableStatus')).defaultLibraryId
  const memory = await call('addMemory', { libraryId, title: '发布迁移验收规则', content: '项目 Juniper 的每次数据库结构变更都要提供经过复核的回滚脚本。', source: 'user_said', tags: ['migration', 'review'] })
  await call('addMemory', { libraryId, title: '沟通偏好', content: '用户希望先给结论，再说明验证证据，保留明确的未完成事项。', source: 'user_said' })
  await call('createEntity', { libraryId, name: 'Juniper', kind: 'org' })
  await call('lexiconAdd', { libraryId, term: 'Juniper', kind: 'term', meaning: '需要数据库迁移回滚验收的项目。' })
  const pages = ['memories', 'connection', 'engine', 'settings', 'folders', 'libraries', 'browser', 'global', 'prompts', 'stats', 'graph', 'logs', 'lexicon', 'help', 'diagnostics']
  for (const slug of pages) {
    await page.goto(new URL('/#/settings/' + slug, url).href)
    await page.waitForSelector('.dshm-page', { timeout: 15000 })
    await page.waitForTimeout(450)
    const heading = await page.locator('.dshm-h1').textContent()
    const errors = await page.locator('.dshm-error').allTextContents()
    report.pages.push({ slug, heading, errors })
    if (['memories', 'connection', 'graph'].includes(slug)) {
      const file = path.join(evidence, slug + '-desktop.png')
      await page.screenshot({ path: file, fullPage: true })
      report.screenshots.push(file)
    }
  }
  await page.goto(new URL('/#/settings/memories', url).href)
  await page.waitForSelector('.dshm-page')
  await page.getByText('发布迁移验收规则', { exact: true }).first().click()
  await page.waitForTimeout(300)
  assert.ok((await page.locator('body').innerText()).includes('回滚脚本'))
  await page.setViewportSize({ width: 390, height: 844 })
  const mobile = path.join(evidence, 'memories-mobile.png')
  await page.screenshot({ path: mobile, fullPage: true })
  report.screenshots.push(mobile)
  report.mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2)
  await page.goto(new URL('/conversations', url).href)
  await page.locator('#title').fill('浏览器对话导入')
  await page.locator('#create').click()
  await page.waitForFunction(() => document.querySelector('#conversations').textContent.includes('浏览器对话导入'))
  await page.locator('#transcript').fill('用户要求每次部署都保存回滚方案。')
  await page.locator('#append').click()
  await page.waitForFunction(() => document.querySelector('#conversations').textContent.includes('1 条记录'))
  report.conversationFlow = true
  assert.deepEqual(report.errors, [], JSON.stringify(report))
  assert.deepEqual(report.rpcErrors, [], JSON.stringify(report))
  assert.ok(!report.mobileOverflow, 'Mobile document must not overflow horizontally')
  report.ok = true
} finally {
  fs.writeFileSync(path.join(evidence, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser?.close()
  child.kill()
  await new Promise(resolve => { if (child.exitCode !== null) resolve(); else child.once('exit', resolve) })
  fs.rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
}
console.log(JSON.stringify(report, null, 2))
