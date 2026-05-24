/**
 * SettingsDialog — auto-lock and tab-switch settings.
 */

import { Component } from './component.js'
import { settings } from '../lib/stores/settings.js'
import { startAutoLock } from '../lib/stores/security.js'

export class SettingsDialog extends Component {
  /** @param {{ onBack: Function }} props */
  constructor(container, props = {}) {
    super(container)
    this.onBack = props.onBack || (() => {})
    this.minutes = settings.autoLockMinutes
    this.lockOnTabSwitch = settings.lockOnTabSwitch
    this.saving = false
  }

  mount() {
    super.mount()
    // Sync local values
    this.minutes = settings.autoLockMinutes
    this.lockOnTabSwitch = settings.lockOnTabSwitch
    return this
  }

  render() {
    this.el = this.ce('div', { className: 'settings-panel' })
    this.#renderContent()
    return this.el
  }

  #renderContent() {
    this.el.innerHTML = ''

    const form = this.ce('form', { className: 'sd-form-card', id: 'settings-form' },
      this.ce('h3', { textContent: 'Settings' }),

      // Auto-lock minutes
      this.ce('div', { className: 'form-group' },
        this.ce('label', { htmlFor: 'auto-lock-minutes', textContent: 'Auto-lock after' }),
        this.#buildMinuteSelect(),
        this.ce('p', { className: 'text-muted text-xs mt-1', id: 'lock-hint' }),
      ),

      // Lock on tab switch
      this.ce('div', { className: 'form-group' },
        this.ce('label', { className: 'toggle-label', htmlFor: 'lock-tab-switch' },
          this.ce('input', { id: 'lock-tab-switch', type: 'checkbox', checked: this.lockOnTabSwitch }),
          this.ce('span', { className: 'toggle-track' },
            this.ce('span', { className: 'toggle-thumb' }),
          ),
          this.ce('span', { className: 'toggle-text', textContent: 'Lock when tab loses focus' }),
        ),
        this.ce('p', { className: 'text-muted text-xs mt-1', id: 'tab-hint' }),
      ),

      // Actions
      this.ce('div', { className: 'sd-form-actions' },
        this.ce('button', { type: 'submit', className: 'btn btn-primary', disabled: this.saving, id: 'save-settings-btn', textContent: this.saving ? 'Saving...' : 'Save' }),
        this.ce('button', { type: 'button', className: 'btn btn-ghost', id: 'cancel-settings-btn', textContent: 'Cancel' }),
      ),
    )

    this.el.appendChild(form)

    // Update hints
    const lockHint = this.q('#lock-hint')
    if (lockHint) lockHint.textContent = `Vault locks after ${this.minutes} ${this.minutes === 1 ? 'minute' : 'minutes'} of inactivity.`

    const tabHint = this.q('#tab-hint')
    if (tabHint) tabHint.textContent = this.lockOnTabSwitch
      ? 'The vault locks immediately when you switch to another tab.'
      : 'The vault stays unlocked even when you switch tabs.'

    // Wire events
    const formEl = this.q('#settings-form')
    if (formEl) this.on(formEl, 'submit', this.#handleSave)

    const cancelBtn = this.q('#cancel-settings-btn')
    if (cancelBtn) this.on(cancelBtn, 'click', () => this.onBack())

    const minutesSelect = this.q('#auto-lock-minutes')
    if (minutesSelect) this.on(minutesSelect, 'change', (e) => {
      this.minutes = Number(e.target.value)
      if (lockHint) lockHint.textContent = `Vault locks after ${this.minutes} ${this.minutes === 1 ? 'minute' : 'minutes'} of inactivity.`
    })

    const tabCheckbox = this.q('#lock-tab-switch')
    if (tabCheckbox) this.on(tabCheckbox, 'change', (e) => {
      this.lockOnTabSwitch = e.target.checked
      if (tabHint) tabHint.textContent = this.lockOnTabSwitch
        ? 'The vault locks immediately when you switch to another tab.'
        : 'The vault stays unlocked even when you switch tabs.'
    })
  }

  #buildMinuteSelect() {
    const select = this.ce('select', { id: 'auto-lock-minutes' })
    for (const m of [1, 5, 10, 15, 30, 60]) {
      const opt = this.ce('option', { value: m }, this.text(`${m} ${m === 1 ? 'minute' : 'minutes'}`))
      if (m === this.minutes) opt.selected = true
      select.appendChild(opt)
    }
    return select
  }

  #handleSave = async (e) => {
    e.preventDefault()
    this.saving = true
    try {
      settings.autoLockMinutes = this.minutes
      settings.lockOnTabSwitch = this.lockOnTabSwitch
      await settings.save()
      startAutoLock()
    } catch (err) {
      console.error('Failed to save settings:', err)
    }
    this.saving = false
    this.onBack()
  }
}
