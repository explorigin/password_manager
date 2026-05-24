/**
 * ImportExport — export with group selection + import with source password.
 */

import { Component } from './component.js'
import { exportSelected, importAll, getGroups, getEntries } from '../lib/storage/db.js'
import { search } from '../lib/stores/search.js'
import { app } from '../lib/stores/app.js'
import { isTrashGroup } from '../lib/models/schema.js'

export class ImportExport extends Component {
  showExport = false
  showImport = false
  importMode = 'merge'
  importResult = null
  importError = ''
  importing = false
  exporting = false
  sourcePassword = ''
  parsedFileData = null
  allGroups = []
  allEntries = []
  selectedGroupIds = []

  get selectAll() {
    return this.allGroups.length > 0 && this.allGroups.every(g => this.selectedGroupIds.includes(g.id))
  }

  get exportEntryCount() {
    return this.allEntries.filter(e => this.selectedGroupIds.includes(e.groupId)).length
  }

  mount() {
    super.mount()
    return this
  }

  render() {
    this.el = this.ce('div', { className: 'import-export' },
      this.ce('button', { className: 'btn btn-ghost btn-sm', id: 'export-btn', title: 'Export', textContent: '📤 Export' }),
      this.ce('button', { className: 'btn btn-ghost btn-sm', id: 'import-btn', title: 'Import', textContent: '📥 Import' }),
    )

    this.on(this.q('#export-btn'), 'click', () => this.#openExportModal())
    this.on(this.q('#import-btn'), 'click', () => { this.showImport = true; this.#renderImportModal() })

    return this.el
  }

  async #openExportModal() {
    const groups = (await getGroups()).filter(g => !isTrashGroup(g.id))
    this.allGroups = [{ id: '', name: 'Ungrouped', color: '#6b7280' }, ...groups]
    this.allEntries = await getEntries()
    this.selectedGroupIds = this.allGroups.map(g => g.id)
    this.showExport = true
    this.#renderExportModal()
  }

  #renderExportModal() {
    const existing = this.q('.ie-modal-overlay')
    if (existing) existing.remove()

    const overlay = this.ce('div', { className: 'ie-modal-overlay', role: 'presentation' })
    const modal = this.ce('div', { className: 'ie-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Export vault', tabindex: '-1' })

    modal.appendChild(this.ce('h3', { textContent: 'Export Vault' }))
    modal.appendChild(this.ce('p', { textContent: "Select which groups to export. You'll need the source vault's master password when importing into another vault." }))

    // Group select header
    const header = this.ce('div', { className: 'group-select-header' },
      this.ce('label', { className: 'checkbox-label' },
        this.ce('input', { type: 'checkbox', id: 'select-all-checkbox', checked: this.selectAll }),
        this.ce('span', { textContent: 'Select all' }),
      ),
      this.ce('span', { className: 'entry-count', id: 'export-count', textContent: `${this.exportEntryCount} entries` }),
    )
    modal.appendChild(header)

    // Group list
    const list = this.ce('div', { className: 'group-select-list' })
    for (const group of this.allGroups) {
      const label = this.ce('label', { className: 'checkbox-label group-checkbox' },
        this.ce('input', {
          type: 'checkbox',
          'data-group-id': group.id,
          checked: this.selectedGroupIds.includes(group.id),
        }),
        this.ce('span', { className: 'group-color-dot', style: `background-color: ${group.color || '#6c63ff'}` }),
        this.ce('span', { className: 'group-name', textContent: group.name }),
      )
      list.appendChild(label)
    }
    modal.appendChild(list)

    // Actions
    const actions = this.ce('div', { className: 'ie-modal-actions' },
      this.ce('button', { className: 'btn btn-primary', id: 'do-export-btn', disabled: this.exporting || this.selectedGroupIds.length === 0, textContent: this.exporting ? 'Exporting...' : '📤 Export JSON' }),
      this.ce('button', { className: 'btn btn-ghost', id: 'cancel-export-btn', textContent: 'Cancel' }),
    )
    modal.appendChild(actions)

    overlay.appendChild(modal)

    this.el.appendChild(overlay)

    this.on(overlay, 'click', () => { this.showExport = false; overlay.remove() })
    this.on(modal, 'click', (e) => e.stopPropagation())

    // Select all
    const selectAllCb = overlay.querySelector('#select-all-checkbox')
    if (selectAllCb) {
      this.on(selectAllCb, 'change', () => this.#toggleSelectAll())
    }

    // Individual checkboxes
    overlay.querySelectorAll('.group-select-list input[data-group-id]').forEach(cb => {
      this.on(cb, 'change', () => {
        const gid = cb.dataset.groupId
        this.#toggleGroup(gid)
      })
    })

    // Export button
    const exportBtn = overlay.querySelector('#do-export-btn')
    if (exportBtn) this.on(exportBtn, 'click', () => this.#handleExport())

    // Cancel
    const cancelBtn = overlay.querySelector('#cancel-export-btn')
    if (cancelBtn) this.on(cancelBtn, 'click', () => { this.showExport = false; overlay.remove() })
  }

  #toggleSelectAll() {
    if (this.selectAll) {
      this.selectedGroupIds = []
    } else {
      this.selectedGroupIds = this.allGroups.map(g => g.id)
    }
    this.#renderExportModal()
  }

  #toggleGroup(groupId) {
    if (this.selectedGroupIds.includes(groupId)) {
      this.selectedGroupIds = this.selectedGroupIds.filter(id => id !== groupId)
    } else {
      this.selectedGroupIds = [...this.selectedGroupIds, groupId]
    }
    // Update select-all checkbox and count
    const overlay = this.q('.ie-modal-overlay')
    if (overlay) {
      const selectAllCb = overlay.querySelector('#select-all-checkbox')
      if (selectAllCb) selectAllCb.checked = this.selectAll
      const countEl = overlay.querySelector('#export-count')
      if (countEl) countEl.textContent = `${this.exportEntryCount} entries`
      const exportBtn = overlay.querySelector('#do-export-btn')
      if (exportBtn) exportBtn.disabled = this.exporting || this.selectedGroupIds.length === 0
    }
  }

  async #handleExport() {
    this.exporting = true
    try {
      const exportData = await exportSelected(
        this.selectedGroupIds.length === this.allGroups.length ? null : this.selectedGroupIds
      )
      const json = JSON.stringify(exportData, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `password-vault-export-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      this.showExport = false
    } catch (e) {
      this.importError = 'Export failed: ' + e.message
    }
    this.exporting = false
  }

  #renderImportModal() {
    const existing = this.q('.ie-modal-overlay')
    if (existing) existing.remove()

    const overlay = this.ce('div', { className: 'ie-modal-overlay', role: 'presentation' })
    const modal = this.ce('div', { className: 'ie-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Import vault data', tabindex: '-1' })

    modal.appendChild(this.ce('h3', { textContent: 'Import Vault Data' }))

    if (this.importError) {
      modal.appendChild(this.ce('div', { className: 'ie-error-banner', textContent: this.importError }))
    }

    if (this.importResult) {
      const msg = `✓ Imported ${this.importResult.imported.entries} entries and ${this.importResult.imported.groups} groups` +
        (this.importResult.skipped > 0 ? ` (${this.importResult.skipped} skipped)` : '')
      modal.appendChild(this.ce('div', { className: 'success-banner', textContent: msg }))
    } else if (this.parsedFileData) {
      modal.appendChild(this.ce('p', {},
        this.text('File loaded. Enter the '),
        this.ce('strong', { textContent: "source vault's master password" }),
        this.text(' to decrypt and re-encrypt entries under your current vault.'),
      ))

      modal.appendChild(this.ce('div', { className: 'form-group' },
        this.ce('label', { htmlFor: 'source-password', className: 'file-label', textContent: 'Source vault password' }),
        this.ce('input', { id: 'source-password', type: 'password', placeholder: 'Enter source vault password', autocomplete: 'current-password', value: this.sourcePassword }),
      ))

      // Import mode radios
      const modeDiv = this.ce('div', { className: 'import-mode' })
      const mergeRadio = this.ce('label', { className: 'radio-label' },
        this.ce('input', { type: 'radio', name: 'importMode', value: 'merge', checked: this.importMode === 'merge' }),
        this.ce('span', { textContent: 'Merge — add to existing data' }),
      )
      const replaceRadio = this.ce('label', { className: 'radio-label' },
        this.ce('input', { type: 'radio', name: 'importMode', value: 'replace', checked: this.importMode === 'replace' }),
        this.ce('span', { textContent: 'Replace — clear all existing data first' }),
      )
      modeDiv.appendChild(mergeRadio)
      modeDiv.appendChild(replaceRadio)
      modal.appendChild(modeDiv)

      const actions = this.ce('div', { className: 'ie-modal-actions' },
        this.ce('button', { className: 'btn btn-primary', id: 'do-import-btn', disabled: this.importing, textContent: this.importing ? 'Importing...' : '📥 Import' }),
        this.ce('button', { className: 'btn btn-ghost', id: 'cancel-import-btn', textContent: 'Cancel' }),
      )
      modal.appendChild(actions)

      overlay.appendChild(modal)
      this.el.appendChild(overlay)

      this.on(overlay, 'click', () => { this.showImport = false; overlay.remove() })
      this.on(modal, 'click', (e) => e.stopPropagation())

      const srcPwdInput = overlay.querySelector('#source-password')
      if (srcPwdInput) this.on(srcPwdInput, 'input', (e) => { this.sourcePassword = e.target.value })

      overlay.querySelectorAll('input[name="importMode"]').forEach(radio => {
        this.on(radio, 'change', (e) => { this.importMode = e.target.value })
      })

      const importBtn = overlay.querySelector('#do-import-btn')
      if (importBtn) this.on(importBtn, 'click', () => this.#handleImportSubmit())

      const cancelBtn = overlay.querySelector('#cancel-import-btn')
      if (cancelBtn) this.on(cancelBtn, 'click', () => {
        this.parsedFileData = null
        this.sourcePassword = ''
        overlay.remove()
      })
    } else {
      modal.appendChild(this.ce('p', { textContent: 'Select how to handle existing data:' }))

      const modeDiv = this.ce('div', { className: 'import-mode' })
      const mergeRadio = this.ce('label', { className: 'radio-label' },
        this.ce('input', { type: 'radio', name: 'importMode', value: 'merge', checked: this.importMode === 'merge' }),
        this.ce('span', { textContent: 'Merge — add to existing data' }),
      )
      const replaceRadio = this.ce('label', { className: 'radio-label' },
        this.ce('input', { type: 'radio', name: 'importMode', value: 'replace', checked: this.importMode === 'replace' }),
        this.ce('span', { textContent: 'Replace — clear all existing data first' }),
      )
      modeDiv.appendChild(mergeRadio)
      modeDiv.appendChild(replaceRadio)
      modal.appendChild(modeDiv)

      modal.appendChild(this.ce('div', { className: 'form-group' },
        this.ce('label', { htmlFor: 'import-file', className: 'file-label', textContent: 'Choose JSON file' }),
        this.ce('input', { id: 'import-file', type: 'file', accept: '.json,application/json', disabled: this.importing }),
      ))

      const closeActions = this.ce('div', { className: 'ie-modal-actions' },
        this.ce('button', { className: 'btn btn-ghost', id: 'close-import-btn', textContent: 'Close' }),
      )
      modal.appendChild(closeActions)

      overlay.appendChild(modal)
      this.el.appendChild(overlay)

      this.on(overlay, 'click', () => { this.showImport = false; overlay.remove() })
      this.on(modal, 'click', (e) => e.stopPropagation())

      overlay.querySelectorAll('input[name="importMode"]').forEach(radio => {
        this.on(radio, 'change', (e) => { this.importMode = e.target.value })
      })

      const fileInput = overlay.querySelector('#import-file')
      if (fileInput) this.on(fileInput, 'change', (e) => this.#handleFileSelect(e))

      const closeBtn = overlay.querySelector('#close-import-btn')
      if (closeBtn) this.on(closeBtn, 'click', () => {
        this.showImport = false
        this.importResult = null
        this.importError = ''
        overlay.remove()
      })
    }
  }

  async #handleFileSelect(event) {
    const file = event.target.files[0]
    if (!file) return

    this.importError = ''
    this.importResult = null
    this.sourcePassword = ''

    try {
      const text = await file.text()
      const data = JSON.parse(text)

      if (!data.entries || !data.groups) {
        this.importError = 'Invalid file format — missing entries or groups data'
        this.#renderImportModal()
        return
      }

      this.parsedFileData = data
    } catch (e) {
      this.importError = 'Failed to parse file: ' + e.message
    }

    event.target.value = ''
    this.#renderImportModal()
  }

  async #handleImportSubmit() {
    if (!this.parsedFileData) return
    const srcPwdInput = this.q('#source-password')
    if (srcPwdInput) this.sourcePassword = srcPwdInput.value

    if (!this.sourcePassword.trim()) {
      this.importError = 'Source vault password is required'
      this.#renderImportModal()
      return
    }

    this.importing = true
    this.importError = ''
    this.importResult = null

    try {
      this.importResult = await importAll(this.parsedFileData, this.importMode, this.sourcePassword, app.encryptionKey)
      this.sourcePassword = ''
      this.parsedFileData = null
      search.refresh()
    } catch (e) {
      this.importError = 'Import failed: ' + e.message
    }

    this.importing = false
    this.#renderImportModal()
  }
}
