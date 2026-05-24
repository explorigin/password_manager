/**
 * EntryList — credential entries grid with search/filter support.
 */

import { Component } from './component.js'
import { getEntries, searchEntries, restoreEntry, TRASH_GROUP_ID } from '../lib/storage/db.js'
import { search } from '../lib/stores/search.js'

export class EntryList extends Component {
  entries = []
  loading = true
  error = ''
  resultCount = 0
  dragging = false

  /** @param {{ onSelect: Function, onAdd: Function }} props */
  constructor(container, props = {}) {
    super(container)
    this.onSelect = props.onSelect || (() => {})
    this.onAdd = props.onAdd || (() => {})
  }

  mount() {
    super.mount()
    // Subscribe to reactive changes
    this.subscribe(search, 'debouncedQuery', () => this.#loadEntries())
    this.subscribe(search, 'activeGroupId', () => this.#loadEntries())
    this.subscribe(search, 'refreshTrigger', () => this.#loadEntries())
    // Initial load (subscribers only fire on change, not on mount)
    this.#loadEntries()
    return this
  }

  render() {
    this.el = this.ce('div', { className: 'entry-list' })
    this.#renderContent()
    return this.el
  }

  #renderContent() {
    this.el.innerHTML = ''
    const isTrashView = search.activeGroupId === 'trash'

    if (this.loading) {
      this.el.appendChild(this.ce('div', { className: 'loading', textContent: 'Loading entries...' }))
      return
    }

    if (this.error) {
      this.el.appendChild(this.ce('div', { className: 'error-banner', textContent: this.error }))
      return
    }

    if (this.entries.length === 0) {
      const emptyState = this.ce('div', { className: 'empty-state' })
      const icon = search.query ? '🔍' : (isTrashView ? '🗑' : '🔑')
      const text = search.query ? 'No results found' : (isTrashView ? 'Trash is empty' : 'No entries yet')
      const hint = search.query
        ? 'Try a different search term'
        : (isTrashView ? 'Deleted entries will appear here' : 'Add your first login credential to get started')

      emptyState.appendChild(this.ce('p', { className: 'empty-icon', textContent: icon }))
      emptyState.appendChild(this.ce('p', { className: 'empty-text', textContent: text }))
      emptyState.appendChild(this.ce('p', { className: 'empty-hint', textContent: hint }))

      if (!search.query && !isTrashView) {
        const addBtn = this.ce('button', { className: 'btn btn-primary mt-3', textContent: '+ New Entry' })
        this.on(addBtn, 'click', () => this.onAdd())
        emptyState.appendChild(addBtn)
      }

      this.el.appendChild(emptyState)
      return
    }

    // Results info
    const info = this.ce('div', { className: 'results-info' })
    const countSpan = this.ce('span', { className: 'text-sm text-muted' })
    countSpan.appendChild(this.text(`${this.resultCount} entr${this.resultCount === 1 ? 'y' : 'ies'}`))
    if (search.query) {
      countSpan.appendChild(this.text(' matching "'))
      const strong = document.createElement('strong')
      strong.textContent = this.#escapeHtml(search.query)
      countSpan.appendChild(strong)
      countSpan.appendChild(this.text('"'))
    }
    info.appendChild(countSpan)
    this.el.appendChild(info)

    // Table
    const table = this.ce('table', { className: 'entries-table' },
      this.ce('thead', null,
        this.ce('tr', null,
          this.ce('th', { textContent: 'Title' }),
          this.ce('th', { textContent: 'Username' }),
          this.ce('th', { textContent: 'URL' }),
          this.ce('th', { textContent: 'Notes' }),
          isTrashView ? this.ce('th', { style: 'width: 60px' }) : null,
        ),
      ),
      this.ce('tbody'),
    )

    const tbody = table.querySelector('tbody')
    for (const entry of this.entries) {
      const tr = this.ce('tr', {
        className: `entry-row${this.dragging ? ' dragging' : ''}`,
        draggable: !isTrashView,
      })

      // Title cell
      const tdTitle = this.ce('td')
      if (!isTrashView) {
        tdTitle.appendChild(this.ce('span', { className: 'drag-handle', 'aria-hidden': 'true', textContent: '⠿' }))
      }
      tdTitle.appendChild(this.ce('span', { className: 'entry-title', textContent: entry.title }))
      tr.appendChild(tdTitle)

      // Username cell
      tr.appendChild(this.ce('td', null,
        this.ce('span', { className: 'entry-username', textContent: entry.username || '—' }),
      ))

      // URL cell
      tr.appendChild(this.ce('td', null,
        this.ce('span', { className: 'entry-url truncate', textContent: entry.url || '—' }),
      ))

      // Notes cell
      const tdNotes = this.ce('td')
      if (entry.notes) {
        const tooltip = this.ce('div', { className: 'notes-tooltip' },
          this.ce('span', { className: 'notes-icon', title: entry.notes, textContent: '🔍' }),
          this.ce('div', { className: 'tooltip-popup', textContent: entry.notes }),
        )
        tdNotes.appendChild(tooltip)
      } else {
        tdNotes.appendChild(this.ce('span', { textContent: '—' }))
      }
      tr.appendChild(tdNotes)

      // Restore button (trash view)
      if (isTrashView) {
        const tdRestore = this.ce('td')
        const eid = entry.id
        const restoreBtn = this.ce('button', { className: 'btn btn-ghost btn-sm restore-btn', title: 'Restore entry', textContent: '↩️' })
        this.on(restoreBtn, 'click', (e) => { e.stopPropagation(); this.#handleRestore(eid) })
        tdRestore.appendChild(restoreBtn)
        tr.appendChild(tdRestore)
      }

      // Row click → select entry
      const eid = entry.id
      this.on(tr, 'click', () => this.onSelect(eid))

      // Drag events
      if (!isTrashView) {
        this.on(tr, 'dragstart', (e) => {
          this.dragging = true
          e.dataTransfer.setData('text/plain', eid)
          e.dataTransfer.effectAllowed = 'move'
        })
        this.on(tr, 'dragend', () => { this.dragging = false })
      }

      tbody.appendChild(tr)
    }

    this.el.appendChild(table)
  }

  async #loadEntries() {
    this.loading = true
    this.error = ''
    try {
      const query = search.debouncedQuery.trim()
      const groupId = search.activeGroupId
      const resolvedGroupId = groupId === 'trash' ? TRASH_GROUP_ID : groupId

      if (query) {
        const options = resolvedGroupId !== 'all' ? { groupId: resolvedGroupId } : {}
        this.entries = await searchEntries(query, options)
      } else if (resolvedGroupId !== 'all') {
        this.entries = await getEntries({ groupId: resolvedGroupId })
      } else {
        this.entries = (await getEntries()).filter(e => e.groupId !== TRASH_GROUP_ID)
      }

      this.resultCount = this.entries.length
    } catch (e) {
      this.error = 'Failed to load entries: ' + e.message
    }
    this.loading = false
    this.#renderContent()
  }

  async #handleRestore(entryId) {
    try {
      await restoreEntry(entryId)
      search.refresh()
    } catch (e) {
      this.error = 'Failed to restore: ' + e.message
      this.#renderContent()
    }
  }

  #escapeHtml(str) {
    const div = document.createElement('div')
    div.textContent = str
    return div.innerHTML
  }
}
