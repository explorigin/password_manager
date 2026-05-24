/**
 * Sidebar — group list + search bar + group management.
 */

import { Component } from './component.js'
import { getGroups, addGroup, updateGroup, deleteGroup, moveEntryToGroup, ensureTrashGroup } from '../lib/storage/db.js'
import { createGroup, validateGroup, isTrashGroup, TRASH_GROUP_NAME, TRASH_GROUP_COLOR, GROUP_COLORS } from '../lib/models/schema.js'
import { search } from '../lib/stores/search.js'
import { autofocus } from '../lib/autofocus.js'

export class Sidebar extends Component {
  groups = []

  // Group management state
  showGroupForm = false
  editingGroupId = null
  groupName = ''
  groupColor = '#6c63ff'
  groupError = ''
  showDeleteGroupConfirm = null
  dragOverGroupId = null
  droppedGroupId = null

  mount() {
    super.mount()
    // Subscribe to store changes
    this.subscribe(search, 'refreshTrigger', () => this.#loadData())
    this.subscribe(search, 'activeGroupId', () => {
      this.#renderGroups()
      this.#updateTrashButton()
    })
    // Event delegation on the nav for all group interactions
    const nav = this.q('.groups-nav')
    if (nav) {
      // Click: select group or handle action buttons
      this.on(nav, 'click', (e) => {
        const editBtn = e.target.closest('.group-action-btn[title="Edit group"]')
        if (editBtn) {
          e.stopPropagation()
          const row = editBtn.closest('.group-row')
          const groupId = row?.querySelector('[data-group-id]')?.dataset.groupId
          const group = this.groups.find(g => g.id === groupId)
          if (group) this.#openGroupForm(group)
          return
        }
        const delBtn = e.target.closest('.group-action-btn[title="Delete group"]')
        if (delBtn) {
          e.stopPropagation()
          const row = delBtn.closest('.group-row')
          const groupId = row?.querySelector('[data-group-id]')?.dataset.groupId
          if (groupId) {
            this.showDeleteGroupConfirm = groupId
            this.#renderDeleteModal()
          }
          return
        }
        // Group selection
        const groupBtn = e.target.closest('.group-item[data-group-id]')
        if (groupBtn) {
          search.activeGroupId = groupBtn.dataset.groupId
          return
        }
        // All entries button
        if (e.target.closest('#all-entries-btn')) {
          search.activeGroupId = 'all'
        }
      })

      // Drag-and-drop via delegation
      this.on(nav, 'dragover', (e) => {
        const btn = e.target.closest('.group-item[data-group-id]')
        if (btn) {
          const gid = btn.dataset.groupId
          if (this.#canDrop(gid)) {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'move'
            this.dragOverGroupId = gid
            btn.classList.add('drag-over')
          }
        }
      })
      this.on(nav, 'dragleave', (e) => {
        const btn = e.target.closest('.group-item[data-group-id]')
        if (btn && this.dragOverGroupId === btn.dataset.groupId) {
          this.dragOverGroupId = null
          btn.classList.remove('drag-over')
        }
      })
      this.on(nav, 'drop', (e) => {
        e.preventDefault()
        const btn = e.target.closest('.group-item[data-group-id]')
        if (btn) {
          btn.classList.remove('drag-over')
          const gid = btn.dataset.groupId
          if (this.#canDrop(gid)) {
            const entryId = e.dataTransfer.getData('text/plain')
            if (entryId) this.#handleDrop(gid, entryId)
          }
        }
        this.dragOverGroupId = null
      })
    }
    this.#loadData()
    return this
  }

  render() {
    this.el = this.ce('div', { className: 'sidebar-content' },
      this.ce('div', { className: 'sidebar-header' },
        this.ce('h2', { textContent: '🔐 Vault' }),
      ),
      this.ce('div', { className: 'search-box' },
        this.ce('input', { id: 'sidebar-search', type: 'text', placeholder: 'Search entries...' }),
      ),
      this.ce('nav', { className: 'groups-nav' }), // populated dynamically
      this.ce('div', { className: 'trash-section' },
        this.ce('button', { className: 'group-item trash-btn', id: 'trash-btn' },
          this.ce('span', { className: 'group-color', style: `background-color: ${TRASH_GROUP_COLOR}` }),
          this.ce('span', { className: 'group-name', textContent: TRASH_GROUP_NAME }),
        ),
      ),
      this.ce('div', { className: 'sidebar-footer' },
        this.ce('button', { className: 'btn btn-ghost btn-sm w-full', id: 'new-group-btn', textContent: '+ New Group' }),
      ),
    )

    // Wire search input
    const searchInput = this.q('#sidebar-search')
    if (searchInput) {
      this.on(searchInput, 'input', (e) => search.setSearchQuery(e.target.value))
    }

    // Wire trash button
    const trashBtn = this.q('#trash-btn')
    if (trashBtn) {
      this.on(trashBtn, 'click', () => { search.activeGroupId = 'trash' })
    }

    // Wire new group button
    const newGroupBtn = this.q('#new-group-btn')
    if (newGroupBtn) {
      this.on(newGroupBtn, 'click', () => this.#openGroupForm(null))
    }

    this.#renderGroups()
    this.#updateTrashButton()

    return this.el
  }

  #renderGroups() {
    const nav = this.q('.groups-nav')
    if (!nav) return

    // Clear existing
    nav.innerHTML = ''

    // "All Entries" button
    const allBtn = this.ce('button', {
      className: `group-item${search.activeGroupId === 'all' ? ' active' : ''}`,
      id: 'all-entries-btn',
    },
      this.ce('span', { className: 'group-icon', textContent: '📋' }),
      this.ce('span', { className: 'group-name', textContent: 'All Entries' }),
    )
    nav.appendChild(allBtn)

    // Group items
    for (const group of this.groups) {
      if (isTrashGroup(group.id)) continue

      const row = this.ce('div', { className: 'group-row' })

      const btn = this.ce('button', {
        className: `group-item${search.activeGroupId === group.id ? ' active' : ''}`,
        'data-group-id': group.id,
      },
        this.ce('span', { className: 'group-color', style: `background-color: ${group.color || '#6c63ff'}` }),
        this.ce('span', { className: 'group-name', textContent: group.name }),
        this.ce('span', { className: 'drop-icon', textContent: '📥' }),
      )

      row.appendChild(btn)

      // Group actions (edit, delete) — handled via event delegation on .groups-nav
      const actions = this.ce('div', { className: 'group-actions' })
      actions.appendChild(this.ce('button', { className: 'group-action-btn', title: 'Edit group', textContent: '✏️' }))
      actions.appendChild(this.ce('button', { className: 'group-action-btn', title: 'Delete group', textContent: '🗑' }))
      row.appendChild(actions)

      nav.appendChild(row)
    }
  }

  #renderDeleteModal() {
    // Remove existing modal
    const existing = this.q('.sb-modal-overlay')
    if (existing) existing.remove()

    if (!this.showDeleteGroupConfirm) return

    const group = this.groups.find(g => g.id === this.showDeleteGroupConfirm)
    if (!group) return

    const overlay = this.ce('div', { className: 'sb-modal-overlay', role: 'presentation' },
      this.ce('div', { className: 'sb-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Delete group confirmation', tabindex: '-1' },
        this.ce('h3', { textContent: 'Delete Group' }),
        this.ce('p', {},
          this.text(`Delete "`),
          this.ce('strong', { textContent: group.name }),
          this.text(`"? Entries in this group will become ungrouped.`),
        ),
        this.ce('div', { className: 'sb-modal-actions' },
          this.ce('button', { className: 'btn btn-danger', id: 'confirm-delete-group-btn', textContent: 'Yes, delete' }),
          this.ce('button', { className: 'btn btn-ghost', id: 'cancel-delete-group-btn', textContent: 'Cancel' }),
        ),
      ),
    )

    // Append overlay first so querySelector finds the elements
    this.el.appendChild(overlay)

    this.on(overlay, 'click', () => {
      this.showDeleteGroupConfirm = null
      overlay.remove()
    })
    this.on(overlay.querySelector('.sb-modal'), 'click', (e) => e.stopPropagation())
    this.on(overlay.querySelector('#confirm-delete-group-btn'), 'click', () => this.#confirmDeleteGroup(this.showDeleteGroupConfirm))
    this.on(overlay.querySelector('#cancel-delete-group-btn'), 'click', () => {
      this.showDeleteGroupConfirm = null
      overlay.remove()
    })
  }

  #renderGroupFormModal() {
    // Remove existing modal
    const existing = this.q('.sb-modal-overlay')
    if (existing) existing.remove()

    if (!this.showGroupForm) return

    const overlay = this.ce('div', { className: 'sb-modal-overlay', role: 'presentation' },
      this.ce('div', { className: 'sb-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Group settings', tabindex: '-1' },
        this.ce('h3', { textContent: this.editingGroupId ? 'Edit Group' : 'New Group' }),
        this.groupError ? this.ce('div', { className: 'ie-error-banner', textContent: this.groupError }) : null,
        this.ce('div', { className: 'form-group' },
          this.ce('label', { htmlFor: 'group-name', textContent: 'Group Name' }),
          this.ce('input', { id: 'group-name', type: 'text', placeholder: 'e.g. Work, Personal', value: this.groupName }),
        ),
        this.ce('div', { className: 'form-group' },
          this.ce('span', { className: 'field-label', textContent: 'Color' }),
          this.#buildColorPicker(),
        ),
        this.ce('div', { className: 'sb-modal-actions' },
          this.ce('button', { className: 'btn btn-primary', id: 'save-group-btn', textContent: this.editingGroupId ? 'Update' : 'Create' }),
          this.ce('button', { className: 'btn btn-ghost', id: 'cancel-group-btn', textContent: 'Cancel' }),
        ),
      ),
    )

    // Append overlay first so querySelector finds the elements
    this.el.appendChild(overlay)

    this.on(overlay, 'click', () => {
      this.showGroupForm = false
      overlay.remove()
    })
    this.on(overlay.querySelector('.sb-modal'), 'click', (e) => e.stopPropagation())
    this.on(overlay.querySelector('#save-group-btn'), 'click', () => this.#saveGroup())
    this.on(overlay.querySelector('#cancel-group-btn'), 'click', () => {
      this.showGroupForm = false
      overlay.remove()
    })

    // Wire group name input
    const nameInput = overlay.querySelector('#group-name')
    if (nameInput) {
      this.groupName = nameInput.value
      this.on(nameInput, 'input', (e) => { this.groupName = e.target.value })
      if (!this.editingGroupId) autofocus(nameInput, true)
    }
  }

  #buildColorPicker() {
    const picker = this.ce('div', { className: 'color-picker' })
    for (const color of GROUP_COLORS) {
      const swatch = this.ce('button', {
        className: `color-swatch${this.groupColor === color ? ' selected' : ''}`,
        style: `background-color: ${color}`,
        title: color,
        type: 'button',
      })
      const c = color
      this.on(swatch, 'click', () => {
        this.groupColor = c
        this.qa('.color-swatch').forEach(s => s.classList.remove('selected'))
        swatch.classList.add('selected')
      })
      picker.appendChild(swatch)
    }
    return picker
  }

  #openGroupForm(group) {
    if (group) {
      this.editingGroupId = group.id
      this.groupName = group.name
      this.groupColor = group.color || '#6c63ff'
    } else {
      this.editingGroupId = null
      this.groupName = ''
      this.groupColor = GROUP_COLORS[Math.floor(Math.random() * GROUP_COLORS.length)]
    }
    this.groupError = ''
    this.showGroupForm = true
    this.#renderGroupFormModal()
  }

  async #saveGroup() {
    this.groupError = ''
    const nameInput = this.q('#group-name')
    if (nameInput) this.groupName = nameInput.value

    const validation = validateGroup(this.groupName)
    if (!validation.valid) {
      this.groupError = validation.errors[0]
      this.#renderGroupFormModal()
      return
    }

    try {
      if (this.editingGroupId) {
        const existing = this.groups.find(g => g.id === this.editingGroupId)
        const updated = { ...existing, name: this.groupName.trim(), color: this.groupColor }
        await updateGroup(updated)
      } else {
        const group = createGroup(this.groupName, this.groupColor)
        await addGroup(group)
      }
      this.showGroupForm = false
      const overlay = this.q('.sb-modal-overlay')
      if (overlay) overlay.remove()
      await this.#loadData()
    } catch (e) {
      this.groupError = 'Failed to save group: ' + e.message
      this.#renderGroupFormModal()
    }
  }

  async #confirmDeleteGroup(groupId) {
    try {
      await deleteGroup(groupId)
      if (search.activeGroupId === groupId) {
        search.activeGroupId = 'all'
      }
      this.showDeleteGroupConfirm = null
      const overlay = this.q('.sb-modal-overlay')
      if (overlay) overlay.remove()
      await this.#loadData()
    } catch (e) {
      this.groupError = 'Failed to delete group: ' + e.message
    }
  }

  #updateTrashButton() {
    const trashBtn = this.q('#trash-btn')
    if (trashBtn) {
      trashBtn.classList.toggle('active', search.activeGroupId === 'trash')
    }
  }

  async #handleDrop(groupId, entryId) {
    try {
      await moveEntryToGroup(entryId, groupId)
      this.droppedGroupId = groupId
      // Flash the dropped group
      const btn = this.q(`[data-group-id="${groupId}"]`)
      if (btn) {
        btn.classList.add('dropped')
        setTimeout(() => btn.classList.remove('dropped'), 600)
      }
      await this.#loadData()
      search.refresh()
    } catch (e) {
      // silent fail
    }
  }

  #canDrop(groupId) {
    return groupId !== search.activeGroupId && !isTrashGroup(groupId)
  }

  async #loadData() {
    await ensureTrashGroup()
    this.groups = await getGroups()
    this.#renderGroups()
  }
}
