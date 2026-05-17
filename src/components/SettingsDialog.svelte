<script>
  import { settings } from '../lib/stores/settings.svelte.js'
  import { startAutoLock } from '../lib/stores/security.svelte.js'

  let { onBack } = $props()

  // Local copies so the user can cancel without losing values
  let minutes = $state(settings.autoLockMinutes)
  let lockOnTabSwitch = $state(settings.lockOnTabSwitch)
  let saving = $state(false)

  const minuteOptions = [1, 5, 10, 15, 30, 60]

  async function handleSave() {
    saving = true
    try {
      settings.autoLockMinutes = minutes
      settings.lockOnTabSwitch = lockOnTabSwitch
      await settings.save()
      startAutoLock()
    } catch (e) {
      console.error('Failed to save settings:', e)
    }
    saving = false
    onBack()
  }

  // Sync local values on mount
  $effect(() => {
    minutes = settings.autoLockMinutes
    lockOnTabSwitch = settings.lockOnTabSwitch
  })
</script>

<div class="settings-panel">
  <form class="form-card" onsubmit={(e) => { e.preventDefault(); handleSave(); }}>
    <h3>Settings</h3>

    <div class="form-group">
      <label for="auto-lock-minutes">Auto-lock after</label>
      <select id="auto-lock-minutes" bind:value={minutes}>
        {#each minuteOptions as m}
          <option value={m}>{m} {m === 1 ? 'minute' : 'minutes'}</option>
        {/each}
      </select>
      <p class="text-muted text-xs mt-1">
        Vault locks after {minutes} {minutes === 1 ? 'minute' : 'minutes'} of inactivity.
      </p>
    </div>

    <div class="form-group">
      <label class="toggle-label" for="lock-tab-switch">
        <input
          id="lock-tab-switch"
          type="checkbox"
          bind:checked={lockOnTabSwitch}
        />
        <span class="toggle-track">
          <span class="toggle-thumb"></span>
        </span>
        <span class="toggle-text">Lock when tab loses focus</span>
      </label>
      <p class="text-muted text-xs mt-1">
        {lockOnTabSwitch
          ? 'The vault locks immediately when you switch to another tab.'
          : 'The vault stays unlocked even when you switch tabs.'}
      </p>
    </div>

    <div class="form-actions">
      <button type="submit" class="btn btn-primary" disabled={saving}>
        {saving ? 'Saving...' : 'Save'}
      </button>
      <button type="button" class="btn btn-ghost" onclick={onBack}>Cancel</button>
    </div>
  </form>
</div>

<style>
  .settings-panel {
    max-width: 500px;
  }

  .form-card {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 24px;
  }

  .form-card h3 {
    margin-bottom: 16px;
  }

  .form-actions {
    display: flex;
    gap: 8px;
    margin-top: 20px;
  }

  .toggle-label {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    margin-bottom: 0;
  }

  .toggle-label input[type="checkbox"] {
    position: absolute;
    opacity: 0;
    width: 0;
    height: 0;
  }

  .toggle-track {
    width: 40px;
    height: 22px;
    background: var(--color-border);
    border-radius: 11px;
    position: relative;
    transition: background-color 150ms;
    flex-shrink: 0;
  }

  .toggle-track .toggle-thumb {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 16px;
    height: 16px;
    background: #fff;
    border-radius: 50%;
    transition: transform 150ms;
  }

  .toggle-label input:checked + .toggle-track {
    background: var(--color-primary);
  }

  .toggle-label input:checked + .toggle-track .toggle-thumb {
    transform: translateX(18px);
  }

  .toggle-text {
    font-size: 0.875rem;
    color: var(--color-text);
  }
</style>
