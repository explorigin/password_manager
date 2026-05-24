/**
 * EntryDetail — view single entry with copy-to-clipboard, trash, and permanent delete.
 */

import { Component } from './component.js'
import { getEntryById, moveToTrash, deleteEntry } from '../lib/storage/db.js'
import { decrypt } from '../lib/crypto/crypto.js'
import { app } from '../lib/stores/app.js'
import { isTrashGroup } from '../lib/models/schema.js'

export class EntryDetail extends Component {
  /** @param {{ entryId: string, onEdit: Function, onBack: Function }} props */
  constructor(container, props = {}) {
    super(container)
    this.entryId = props.entryId
    this.onEdit = props.onEdit || (() => {})
    this.onBack = props.onBack || (() => {})

    this.entry = null
    this.passwordVisible = false
    this.decryptedPassword = ''
    this.loading = true
    this.error = ''
    this.showDeleteConfirm = false
    this.showPermanentDeleteConfirm = false
    this.deleting = false
    this.toast = ''
    this.toastTimer = null
  }

  mount() {
    super.mount()
    this.#loadEntry()
    return this
  }

  render() {
    this.el = this.ce('div', { className: 'entry-detail' })
    this.#renderContent()
    return this.el
  }

  #renderContent() {
    this.el.innerHTML = ''

    // Toast
    if (this.toast) {
      this.el.appendChild(this.ce('div', { className: 'toast', textContent: this.toast }))
    }

    if (this.loading) {
      this.el.appendChild(this.ce('div', { className: 'loading', textContent: 'Loading...' }))
      return
    }

    if (this.error) {
      this.el.appendChild(this.ce('div', { className: 'error-banner', textContent: this.error }))
      return
    }

    if (!this.entry) {
      this.el.appendChild(this.ce('div', { className: 'empty-state', textContent: 'Entry not found' }))
      return
    }

    const isInTrash = isTrashGroup(this.entry.groupId)

    const card = this.ce('div', { className: 'detail-card' })

    // Header
    const header = this.ce('div', { className: 'detail-header' },
      this.ce('h2', { textContent: this.entry.title }),
      this.ce('div', { className: 'header-actions' },
        isInTrash
          ? this.ce('button', { className: 'btn btn-primary btn-sm', id: 'restore-btn', textContent: '↩️ Restore' })
          : this.ce('button', { className: 'btn btn-ghost btn-sm', id: 'edit-btn', textContent: '✏️ Edit' }),
        isInTrash
          ? this.ce('button', { className: 'btn btn-danger btn-sm', id: 'perm-delete-btn', textContent: '🗑 Delete Forever' })
          : this.ce('button', { className: 'btn btn-danger btn-sm', id: 'trash-btn', textContent: '🗑 Move to Trash' }),
      ),
    )
    card.appendChild(header)

    // Fields
    const fields = this.ce('div', { className: 'detail-fields' })

    if (this.entry.username) {
      fields.appendChild(this.ce('div', { className: 'detail-field' },
        this.ce('span', { className: 'field-label', textContent: 'Username' }),
        this.ce('div', { className: 'field-value' },
          this.ce('span', { textContent: this.entry.username }),
          this.ce('button', { className: 'btn btn-ghost btn-sm copy-btn', textContent: '📋', title: 'Copy username', 'data-copy': this.entry.username }),
        ),
      ))
    }

    // Password
    fields.appendChild(this.ce('div', { className: 'detail-field' },
      this.ce('span', { className: 'field-label', textContent: 'Password' }),
      this.ce('div', { className: 'field-value' },
        this.ce('span', { id: 'pwd-display', textContent: this.passwordVisible ? this.decryptedPassword : '••••••••••••' }),
        this.ce('button', { className: 'btn btn-ghost btn-sm', id: 'toggle-pwd', textContent: this.passwordVisible ? '🙈' : '👁', title: 'Toggle visibility' }),
        this.ce('button', { className: 'btn btn-ghost btn-sm copy-btn', textContent: '📋', title: 'Copy password', 'data-copy': this.decryptedPassword }),
      ),
    ))

    if (this.entry.url) {
      const urlField = this.ce('div', { className: 'detail-field' },
        this.ce('span', { className: 'field-label', textContent: 'URL' }),
        this.ce('div', { className: 'field-value' },
          this.ce('a', { href: this.entry.url, target: '_blank', rel: 'noopener noreferrer', textContent: this.entry.url }),
          this.ce('button', { className: 'btn btn-ghost btn-sm copy-btn', textContent: '📋', title: 'Copy URL', 'data-copy': this.entry.url }),
        ),
      )
      fields.appendChild(urlField)
    }

    if (this.entry.notes) {
      fields.appendChild(this.ce('div', { className: 'detail-field' },
        this.ce('span', { className: 'field-label', textContent: 'Notes' }),
        this.ce('div', { className: 'field-value notes', textContent: this.entry.notes }),
      ))
    }

    card.appendChild(fields)

    // Meta
    card.appendChild(this.ce('div', { className: 'detail-meta' },
      this.ce('span', { className: 'text-xs text-muted', textContent: `Created: ${new Date(this.entry.createdAt).toLocaleString()}` }),
      this.ce('span', { className: 'text-xs text-muted', textContent: `Updated: ${new Date(this.entry.updatedAt).toLocaleString()}` }),
    ))

    this.el.appendChild(card)

    // Wire up buttons
    const editBtn = this.q('#edit-btn')
    if (editBtn) this.on(editBtn, 'click', () => this.onEdit(this.entry.id))

    const restoreBtn = this.q('#restore-btn')
    if (restoreBtn) this.on(restoreBtn, 'click', () => this.onEdit(this.entry.id))

    const trashBtn = this.q('#trash-btn')
    if (trashBtn) this.on(trashBtn, 'click', () => { this.showDeleteConfirm = true; this.#renderModal() })

    const permDeleteBtn = this.q('#perm-delete-btn')
    if (permDeleteBtn) this.on(permDeleteBtn, 'click', () => { this.showPermanentDeleteConfirm = true; this.#renderModal() })

    // Toggle password visibility
    const togglePwd = this.q('#toggle-pwd')
    if (togglePwd) {
      this.on(togglePwd, 'click', () => {
        this.passwordVisible = !this.passwordVisible
        const display = this.q('#pwd-display')
        if (display) display.textContent = this.passwordVisible ? this.decryptedPassword : '••••••••••••'
        togglePwd.textContent = this.passwordVisible ? '🙈' : '👁'
      })
    }

    // Copy buttons
    this.qa('[data-copy]').forEach(btn => {
      this.on(btn, 'click', () => {
        const text = btn.dataset.copy
        this.#copyToClipboard(text, btn.title || 'Text')
      })
    })
  }

  async #loadEntry() {
    this.loading = true
    this.error = ''
    try {
      this.entry = await getEntryById(this.entryId)
      if (this.entry && app.encryptionKey) {
        this.decryptedPassword = await decrypt(this.entry.encryptedPassword, app.encryptionKey)
      }
    } catch (e) {
      this.error = 'Failed to load entry: ' + e.message
    }
    this.loading = false
    this.#renderContent()
  }

  #showToast(message) {
    this.toast = message
    if (this.toastTimer) clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => { this.toast = '' }, 3000)
  }

  async #copyToClipboard(text, label) {
    try {
      await navigator.clipboard.writeText(text)
      this.#showToast(`✓ ${label} copied (auto-clear in 15s)`)
      setTimeout(async () => {
        try { await navigator.clipboard.writeText('') } catch {}
      }, 15000)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      this.#showToast(`✓ ${label} copied`)
    }
  }

  #renderModal() {
    const existing = this.q('.ed-modal-overlay')
    if (existing) existing.remove()

    let title, message, actionId, actionLabel
    if (this.showDeleteConfirm) {
      title = 'Move to Trash'
      message = `Move "${this.entry.title}" to the trash? You can restore it later.`
      actionId = 'confirm-trash-btn'
      actionLabel = this.deleting ? 'Moving...' : 'Move to Trash'
    } else {
      title = 'Delete Forever'
      message = `Permanently delete "${this.entry.title}"? This cannot be undone.`
      actionId = 'confirm-perm-delete-btn'
      actionLabel = this.deleting ? 'Deleting...' : 'Delete Forever'
    }

    const overlay = this.ce('div', { className: 'ed-modal-overlay', role: 'presentation' },
      this.ce('div', { className: 'ed-modal', role: 'dialog', 'aria-modal': 'true', tabindex: '-1' },
        this.ce('h3', { textContent: title }),
        this.ce('p', { textContent: message }),
        this.ce('div', { className: 'ed-modal-actions' },
          this.ce('button', { className: 'btn btn-danger', id: actionId, disabled: this.deleting, textContent: actionLabel }),
          this.ce('button', { className: 'btn btn-ghost', id: 'cancel-modal-btn', textContent: 'Cancel' }),
        ),
      ),
    )

    this.el.appendChild(overlay)

    this.on(overlay, 'click', () => {
      this.showDeleteConfirm = false
      this.showPermanentDeleteConfirm = false
      overlay.remove()
    })
    this.on(overlay.querySelector('.ed-modal'), 'click', (e) => e.stopPropagation())

    const actionBtn = overlay.querySelector(`#${actionId}`)
    if (actionBtn) {
      if (this.showDeleteConfirm) {
        this.on(actionBtn, 'click', () => this.#handleMoveToTrash())
      } else {
        this.on(actionBtn, 'click', () => this.#handlePermanentDelete())
      }
    }

    const cancelBtn = overlay.querySelector('#cancel-modal-btn')
    if (cancelBtn) {
      this.on(cancelBtn, 'click', () => {
        this.showDeleteConfirm = false
        this.showPermanentDeleteConfirm = false
        overlay.remove()
      })
    }
  }

  async #handleMoveToTrash() {
    this.deleting = true
    try {
      await moveToTrash(this.entryId)
      this.onBack()
    } catch (e) {
      this.error = 'Failed to move to trash: ' + e.message
    }
    this.deleting = false
    this.showDeleteConfirm = false
  }

  async #handlePermanentDelete() {
    this.deleting = true
    try {
      await deleteEntry(this.entryId)
      this.onBack()
    } catch (e) {
      this.error = 'Failed to permanently delete: ' + e.message
    }
    this.deleting = false
    this.showPermanentDeleteConfirm = false
  }
}
