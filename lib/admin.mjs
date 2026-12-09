import path from 'node:path'
import fs from 'node:fs'
import { dispatch } from '../core/lib/rpc.js'
import * as state from '../core/lib/state.js'
import * as memory from '../core/lib/memory.js'
import { engineStatus, ensureEngine } from '../core/lib/engine.js'
import { getMemuConfig, saveMemuConfig } from '../core/lib/memu-config.js'
import { getLocalVectorState, closeLocalVectorService } from '../core/lib/local-vector-service.js'
import { closeMemuResident, commit, listFiles, forget } from '../core/lib/memu.js'
import { closeEmbeddingWorkers } from '../core/lib/local-embedding-manager.js'
import { dataDir, redactSecrets, ensureDir, writeJson } from '../core/lib/paths.js'
import { storeImageBytes } from '../core/lib/media.js'
import { createJobs } from './jobs.mjs'

const READS = new Set(`getState getSettingsState getSidebarState listVersions listLibraries listArchivedLibraries browseLibrary getMemory getStats browseWall getGraph listEntities suggestEntityMerges listEntityMergeReviews getAnchorCandidates getRelationship listGlobal listReviews lexiconList lexiconSearch listBackups getPrompts getMemuConfig getLocalVectorState getEngineSizes getEngine getActivityLog getConsolidationFeed getDiagnostics getDiagnosticReport getDiagnosticAlerts getRepairOptions runEnvironmentCheck`.split(' '))
const WRITES = new Set(`createLibrary renameLibrary archiveLibrary deleteLibrary restoreLibrary addMemory updateMemory importMemories exportLibrary createEntity renameEntity deleteEntity mergeEntities setEntityMergeRejection confirmEntities purgeAutoLinks clearLinkSuppression linkEntries unlinkEntry updateRelationship resolveReview lexiconAdd lexiconUpdate lexiconDelete lexiconArchive lexiconRestore archiveMemory deleteMemory setup switchEngine pruneEngineVersions removeEngineVersion deleteBackup restoreBackup setEmbeddingSource saveMemuConfig testMemuConfig downloadLocalVectorModel selectLocalVectorModel installLocalVectorRuntime switchLocalVectorProfile rollbackLocalVectorProfile abortLocalVectorMigration testLocalVector savePrompt resetPrompt resetAllPrompts addPromptDomain removePromptDomain setSettings resetSettings clearActivityLog clearConsolidationFailures acknowledgeDiagnostics clearDiagnostics repairEnvironment`.split(' '))
const LONG = new Set(['downloadLocalVectorModel', 'installLocalVectorRuntime', 'switchLocalVectorProfile', 'rollbackLocalVectorProfile', 'switchEngine', 'testMemuConfig', 'testLocalVector'])
const CONFIRM = new Set(['deleteLibrary', 'deleteMemory', 'restoreBackup', 'removeEngineVersion', 'deleteBackup', 'lexiconDelete', 'deleteEntity', 'mergeEntities', 'purgeAutoLinks'])
const GLOBAL = new Set(['getSettingsState', 'getState', 'browseWall', 'listLibraries', 'listArchivedLibraries', 'getPrompts', 'getDiagnostics', 'getDiagnosticReport', 'getActivityLog'])
const LIBRARY_OPERATIONS = new Set(`renameLibrary browseLibrary getMemory getStats addMemory updateMemory importMemories exportLibrary getGraph listEntities createEntity renameEntity deleteEntity mergeEntities suggestEntityMerges listEntityMergeReviews setEntityMergeRejection getAnchorCandidates confirmEntities purgeAutoLinks clearLinkSuppression linkEntries unlinkEntry getRelationship updateRelationship listReviews resolveReview lexiconList lexiconSearch lexiconAdd lexiconUpdate lexiconDelete lexiconArchive lexiconRestore archiveMemory deleteMemory`.split(' '))
const SCOPED_VIEWS = new Set(['getSettingsState', 'getState', 'browseWall', 'listLibraries', 'listArchivedLibraries'])

export function createAdmin(config, service) {
  const jobs = createJobs(config.dataDir)
  const logger = { info() {}, warn: text => process.stderr.write(`[memu-memory-mcp] ${redactSecrets(text)}\n`) }
  const context = { get: () => undefined, logger }
  const permitted = id => !config.allowedLibraries || config.allowedLibraries.has(id)
  function checkLibrary(id) {
    if (!id) return
    if (!permitted(id)) throw new Error('Library is outside this server\'s configured scope')
    if (id === 'all' || id === 'global') return
    if (!state.getLibrary(id)) throw new Error('Unknown library')
  }
  function requireOwner() {
    if (config.allowedLibraries) throw new Error('This operation requires a server without a library allowlist')
  }
  const scrub = value => {
    const secrets = Object.entries(process.env).filter(([key, secret]) => /KEY|TOKEN|PASSWORD|SECRET/i.test(key) && secret?.length >= 8).map(([, secret]) => secret)
    const configPath = process.env.MEMU_CONFIG || process.env.MEMU_CONFIG_ENV || ''
    const saved = fs.existsSync(configPath) ? fs.readFileSync(configPath, 'utf8') : ''
    for (const line of saved.split(/\r?\n/)) if (/KEY|TOKEN|PASSWORD|SECRET/i.test(line.split('=')[0])) secrets.push(line.slice(line.indexOf('=') + 1))
    return JSON.parse(redactSecrets(JSON.stringify(value), secrets))
  }
  async function invoke(method, payload = {}, { background = true } = {}) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('payload must be an object')
    if (payload.sessionId !== undefined || payload.exec !== undefined) throw new Error('Host sessions are not accepted by the portable administration API')
    if (method === 'portableStatus') {
      const full = { ...service.status(), engine: engineStatus(), connection: getMemuConfig(), localVector: getLocalVectorState(), jobs: jobs.list() }
      if (config.allowedLibraries) {
        delete full.localVector.vector.indexed
        delete full.localVector.vector.missingLibraries
        full.jobs = full.jobs.filter(job => job.scope?.libraryId && permitted(job.scope.libraryId))
      }
      return scrub(full)
    }
    if (method === 'listJobs') return { jobs: jobs.list().filter(job => !config.allowedLibraries || job.scope?.libraryId && permitted(job.scope.libraryId)) }
    if (method === 'jobStatus') { const job = jobs.get(payload.jobId); if (!job || config.allowedLibraries && (!job.scope?.libraryId || !permitted(job.scope.libraryId))) throw new Error('Unknown job'); return job }
    if (method === 'cancelJob') { if (config.readOnly) throw new Error('Read-only server'); const job = jobs.get(payload.jobId); if (!job || config.allowedLibraries && (!job.scope?.libraryId || !permitted(job.scope.libraryId))) throw new Error('Unknown job'); return { ok: jobs.cancel(payload.jobId) } }
    if (method === 'listSessions') return { sessions: [] }
    if (method === 'portableUpload') {
      if (config.readOnly) throw new Error('Read-only server')
      if (!payload.libraryId) throw new Error('libraryId is required')
      checkLibrary(payload.libraryId)
      if (typeof payload.base64 !== 'string' || payload.base64.length > 12 * 1024 * 1024) throw new Error('Image payload is too large')
      const image = await storeImageBytes({ libraryId: payload.libraryId, data: Buffer.from(payload.base64, 'base64'), caption: payload.caption || '' })
      return { sha256: image.sha256, bytes: image.bytes, mime: image.mime, caption: image.caption }
    }
    if (['portableConversationCreate', 'portableConversationAppend', 'portableConsolidate', 'portableCurate', 'portableMaintenance'].includes(method)) {
      if (config.readOnly) throw new Error('Read-only server')
      if (method === 'portableMaintenance' || method === 'portableCurate') requireOwner()
      checkLibrary(payload.libraryId)
      const libraryId = payload.conversationId
        ? admin.conversations.list().find(row => row.id === payload.conversationId)?.libraryId
        : payload.libraryId || service.status().defaultLibraryId
      if (payload.conversationId && !libraryId) throw new Error('Unknown or inaccessible conversation')
      const action = () => admin.conversations[{
        portableConversationCreate: 'create', portableConversationAppend: 'append', portableConsolidate: 'consolidate', portableCurate: 'curate', portableMaintenance: 'maintenance',
      }[method]](payload)
      return background && /Consolidate|Curate|Maintenance/.test(method) ? jobs.start(method, action, { libraryId: libraryId || null }) : action()
    }
    if (method === 'portableConversationList') return { items: admin.conversations.list() }
    if (method === 'generatePrivate') throw new Error('Select an imported conversation in Conversations to consolidate; no host transcript is available.')
    if (method === 'generateGlobal') throw new Error('Use Conversations to curate explicitly supplied source transcripts.')
    if (['listFolders', 'listFolderSessions'].includes(method)) return method === 'listFolders' ? { folders: [] } : { sessions: [] }
    if (method === 'listForkModelOptions') return { options: [], models: [], available: false, reason: 'Configure the independent summary endpoint in Connections.' }
    if (method === 'discoverForkModels') throw new Error('Configure the independent summary endpoint in Connections.')
    if (method === 'createBackup') {
      if (config.readOnly) throw new Error('Read-only server')
      requireOwner()
      return state.backupDatabases()
    }
    if (method === 'rebuildRemoteIndex') {
      if (config.readOnly) throw new Error('Read-only server')
      requireOwner()
      if (payload.confirmed !== true) throw new Error('Index rebuild requires confirmation')
      const action = async () => {
        if (!engineStatus().current) throw new Error('Install the memory engine first')
        const connection = getMemuConfig()
        if (!connection.model || !connection.baseUrl) throw new Error('Configure the embedding endpoint and model first')
        const summary = []
        for (const lib of [...state.listLibraries(), { id: null }]) {
          const index = lib.id ? state.loadPrivateIndex(lib.id) : state.loadGlobalIndex()
          const db = lib.id ? path.join(config.dataDir, 'libraries', lib.id + '.sqlite3') : path.join(config.dataDir, 'global.sqlite3')
          let count = 0
          for (const [id, entry] of Object.entries(index.entries || {})) {
            if (!memory.isMemoryEligible(entry)) continue
            await commit({ route: 'remote-api', db, payload: { recall_files: [{ name: id, track: entry.track || 'memory', description: entry.title || '', content: entry.content || '' }], resource: [], user: {} } })
            count++
          }
          const stored = await listFiles({ route: 'remote-api', db })
          const names = new Set(Object.entries(index.entries || {}).filter(([, entry]) => memory.isMemoryEligible(entry)).map(([id]) => id))
          for (const row of stored.recall_files || []) if (!names.has(row.name)) await forget({ db, name: row.name })
          summary.push({ libraryId: lib.id, indexed: count })
        }
        state.updateSettings({ memoryBackend: 'api', vectorSource: 'api' })
        return { ok: true, libraries: summary }
      }
      return background ? jobs.start(method, action) : action()
    }
    if (!READS.has(method) && !WRITES.has(method)) throw new Error('Unsupported portable operation: ' + method)
    if (config.readOnly && WRITES.has(method) && method !== 'exportLibrary') throw new Error('Read-only server')
    if (config.allowedLibraries && !LIBRARY_OPERATIONS.has(method) && !SCOPED_VIEWS.has(method)) requireOwner()
    checkLibrary(payload.libraryId)
    if (config.allowedLibraries && LIBRARY_OPERATIONS.has(method) && (!payload.libraryId || payload.libraryId === 'all' || payload.libraryId === 'global')) throw new Error('Select an allowed library explicitly')
    if (config.allowedLibraries && payload.scope === 'global') requireOwner()
    if (CONFIRM.has(method) && payload.confirmed !== true) throw new Error('Explicit confirmation is required')
    if (method === 'setup') {
      requireOwner()
      if (payload.confirmed !== true) throw new Error('Engine installation requires confirmation')
      return jobs.start('engine-install', async () => {
        closeMemuResident()
        const result = await ensureEngine({ force: payload.force === true, beforeSwitch: state.backupDatabases, log: logger.info })
        if (!result.ok) throw new Error(result.error || 'Engine installation did not finish')
        return { ok: true, version: result.current?.version }
      })
    }
    if (method === 'createLibrary') return service.createLibrary({ name: payload.name, scopeKey: payload.cwd || payload.scopeKey })
    if (method === 'saveMemuConfig') {
      for (const key of ['baseUrl', 'summaryBaseUrl']) if (payload[key]) {
        const url = new URL(payload[key])
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Connection endpoints must be HTTP(S) URLs without embedded credentials')
      }
    }
    if (method === 'getSettingsState' || method === 'getState') {
      const result = await dispatch(context, method, payload)
      if (config.allowedLibraries) {
        result.libraries = result.libraries.filter(lib => permitted(lib.id))
        result.archivedLibraries = result.archivedLibraries.filter(lib => permitted(lib.id))
        result.globalCount = 0
        result.privateCount = 0
        if (result.localVector?.vector) {
          delete result.localVector.vector.indexed
          delete result.localVector.vector.missingLibraries
        }
        delete result.rtIndex
        delete result.lexiconRt
        delete result.graphAdjacency
      }
      return scrub({ ...result, portable: true, readOnly: config.readOnly, backgroundMaintenance: config.backgroundMaintenance, jobs: jobs.list().filter(job => !config.allowedLibraries || job.scope?.libraryId && permitted(job.scope.libraryId)) })
    }
    if (config.allowedLibraries && method === 'browseWall') {
      const result = await Promise.all([...config.allowedLibraries].map(libraryId => dispatch(context, 'browseLibrary', { ...payload, libraryId })))
      const items = result.flatMap((page, i) => page.files.map(item => ({ ...item, libraryId: [...config.allowedLibraries][i], libraryName: state.getLibrary([...config.allowedLibraries][i])?.name, preview: item.content })))
      return { items, total: items.length, offset: 0, libraries: state.listLibraries().filter(lib => permitted(lib.id)), domains: [], counts: {} }
    }
    if (config.allowedLibraries && ['getGraph', 'lexiconList', 'lexiconSearch'].includes(method) && (!payload.libraryId || payload.libraryId === 'all' || payload.libraryId === 'global')) throw new Error('Select an allowed library explicitly')
    const action = async () => {
      let result = await dispatch(context, method, payload)
      if (method === 'switchLocalVectorProfile' && result.result?.ok === true) state.updateSettings({ memoryBackend: 'api', vectorSource: 'local' })
      if (config.allowedLibraries && GLOBAL.has(method)) {
        if (Array.isArray(result)) result = result.filter(lib => permitted(lib.id))
        else for (const key of ['libraries', 'archivedLibraries']) if (Array.isArray(result[key])) result[key] = result[key].filter(lib => permitted(lib.id))
      }
      return scrub(result)
    }
    return background && LONG.has(method) && !['pause', 'stop'].includes(payload.action) ? jobs.start(method, action, { libraryId: payload.libraryId || null }) : action()
  }
  const admin = {
    invoke, jobs, checkLibrary, requireOwner, scrub, conversations: null,
    close() { jobs.close(); closeMemuResident(); closeLocalVectorService(); closeEmbeddingWorkers() },
  }
  return admin
}
