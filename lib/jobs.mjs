import crypto from 'node:crypto'
import path from 'node:path'
import { readJson, writeJson, ensureDir, redactSecrets, withFileLock } from '../core/lib/paths.js'

export function createJobs(directory) {
  const file = path.join(directory, 'portable-jobs.json')
  const active = new Map()
  const safe = value => redactSecrets(String(value || '')).slice(0, 1200)
  function mutate(action) {
    return withFileLock(file, () => {
      const state = readJson(file, { jobs: [] })
      const value = action(state)
      state.jobs = state.jobs.slice(-100)
      writeJson(file, state)
      return value
    })
  }
  function list() {
    return readJson(file, { jobs: [] }).jobs.map(job => {
      if (job.status === 'running' && job.pid !== process.pid) {
        try { process.kill(job.pid, 0) } catch { return { ...job, status: 'interrupted', error: 'The owning process stopped before completion.' } }
      }
      return job
    })
  }
  return {
    list,
    get(id) { return list().find(job => job.id === id) || null },
    start(kind, action, scope = {}) {
      const existing = [...active.values()].find(item => item.kind === kind && JSON.stringify(item.scope) === JSON.stringify(scope))
      if (existing) return { ...existing.job, joined: true }
      const id = 'job-' + crypto.randomUUID()
      const job = { id, kind, status: 'running', pid: process.pid, scope, startedAt: new Date().toISOString() }
      ensureDir(directory)
      mutate(state => state.jobs.push(job))
      const controller = new AbortController()
      const promise = Promise.resolve().then(() => action({ signal: controller.signal, id })).then(result => {
        mutate(state => Object.assign(state.jobs.find(item => item.id === id), { status: 'completed', result, finishedAt: new Date().toISOString() }))
        return result
      }).catch(error => {
        mutate(state => Object.assign(state.jobs.find(item => item.id === id), { status: controller.signal.aborted ? 'cancelled' : 'failed', error: safe(error.message), code: error.code || null, finishedAt: new Date().toISOString() }))
      }).finally(() => active.delete(id))
      active.set(id, { kind, scope, job, controller, promise })
      return job
    },
    cancel(id) {
      const record = active.get(id)
      if (!record) return false
      record.controller.abort()
      return true
    },
    async settle(id) { await active.get(id)?.promise; return list().find(job => job.id === id) },
    close() { for (const record of active.values()) record.controller.abort() },
  }
}
