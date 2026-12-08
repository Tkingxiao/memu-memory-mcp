(() => {
  const $ = id => document.getElementById(id)
  let selected = null
  const notice = (text, error = false) => { $('notice').textContent = text; $('notice').className = 'portable-notice' + (error ? ' error' : '') }
  async function call(method, payload = {}) {
    const response = await fetch('/api/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ payload }) })
    const value = await response.json()
    if (!value.result?.ok) throw new Error(value.result?.error?.message || value.error || 'Request failed')
    return value.result.value
  }
  async function refresh() {
    const [conversations, libraries, jobs] = await Promise.all([call('portableConversationList'), call('listLibraries'), call('listJobs')])
    const chosen = $('library').value
    $('library').replaceChildren(...libraries.map(library => Object.assign(document.createElement('option'), { value: library.id, textContent: library.name })))
    if (chosen) $('library').value = chosen
    $('conversations').replaceChildren(...conversations.items.map(row => {
      const button = document.createElement('button')
      button.className = 'portable-row'
      button.setAttribute('aria-pressed', String(row.id === selected))
      button.textContent = row.title
      const detail = document.createElement('small')
      detail.textContent = `${row.messages} 条记录 · ${row.pendingMessages} 条待整理`
      button.append(detail)
      button.onclick = () => { selected = row.id; $('selected-title').textContent = row.title; $('library').value = row.libraryId; void refresh().catch(error => notice(error.message, true)) }
      return button
    }))
    $('jobs').textContent = JSON.stringify(jobs.jobs, null, 2)
    for (const id of ['append', 'consolidate', 'curate', 'maintenance']) $(id).disabled = !selected
  }
  async function act(button, action) {
    button.disabled = true
    try { const result = await action(); notice(result.id ? `任务：${result.id}` : '已保存'); await refresh() }
    catch (error) { notice(error.message, true) }
    finally { button.disabled = false }
  }
  $('refresh').onclick = event => act(event.target, refresh)
  $('create').onclick = event => act(event.target, async () => { const row = await call('portableConversationCreate', { title: $('title').value || '新对话', libraryId: $('library').value }); selected = row.id; return row })
  $('append').onclick = event => act(event.target, async () => { const result = await call('portableConversationAppend', { conversationId: selected, messages: [{ role: $('role').value, text: $('transcript').value }] }); $('transcript').value = ''; return result })
  $('consolidate').onclick = event => act(event.target, () => call('portableConsolidate', { conversationId: selected }))
  $('curate').onclick = event => act(event.target, () => call('portableCurate', { conversationIds: [selected] }))
  $('maintenance').onclick = event => act(event.target, () => call('portableMaintenance', { libraryId: $('library').value }))
  void refresh().catch(error => notice(error.message, true))
  setInterval(() => { if (!document.hidden) void refresh().catch(() => {}) }, 5000)
})()
