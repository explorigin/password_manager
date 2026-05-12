<script>
  import { exportAll, importAll } from '../lib/storage/db.js'
  import { search as searchStore } from '../lib/stores/search.svelte.js'

  let showExport = $state(false)
  let showImport = $state(false)
  let importMode = $state('merge') // 'merge' or 'replace'
  let importResult = $state(null)
  let importError = $state('')
  let importing = $state(false)
  let exportData = $state(null)
  let exporting = $state(false)

  async function handleExport() {
    exporting = true
    try {
      exportData = await exportAll()
      const json = JSON.stringify(exportData, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `password-vault-export-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      showExport = false
    } catch (e) {
      importError = 'Export failed: ' + e.message
    }
    exporting = false
  }

  async function handleImport(event) {
    const file = event.target.files[0]
    if (!file) return

    importing = true
    importError = ''
    importResult = null

    try {
      const text = await file.text()
      const data = JSON.parse(text)

      if (!data.entries || !data.groups) {
        importError = 'Invalid file format — missing entries or groups data'
        importing = false
        return
      }

      const result = await importAll(data, importMode)
      importResult = result
      searchStore.refresh()
    } catch (e) {
      importError = 'Import failed: ' + e.message
    }

    importing = false
    // Reset file input
    event.target.value = ''
  }
</script>

<div class="import-export">
  <!-- Export button -->
  <button class="btn btn-ghost btn-sm" onclick={() => showExport = true} title="Export">
    📤 Export
  </button>

  <!-- Import button -->
  <button class="btn btn-ghost btn-sm" onclick={() => showImport = true} title="Import">
    📥 Import
  </button>

  <!-- Export modal -->
  {#if showExport}
    <div class="modal-overlay" role="presentation" onclick={() => showExport = false}>
      <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
      <div class="modal" role="dialog" aria-modal="true" aria-label="Export vault" tabindex="-1" onclick={(e) => e.stopPropagation()}>
        <h3>Export Vault</h3>
        <p>All entries and groups will be exported as encrypted JSON. You'll need your master password to import them later.</p>
        <div class="modal-actions">
          <button class="btn btn-primary" onclick={handleExport} disabled={exporting}>
            {exporting ? 'Exporting...' : '📤 Export JSON'}
          </button>
          <button class="btn btn-ghost" onclick={() => showExport = false}>Cancel</button>
        </div>
      </div>
    </div>
  {/if}

  <!-- Import modal -->
  {#if showImport}
    <div class="modal-overlay" role="presentation" onclick={() => showImport = false}>
      <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
      <div class="modal" role="dialog" aria-modal="true" aria-label="Import vault data" tabindex="-1" onclick={(e) => e.stopPropagation()}>
        <h3>Import Vault Data</h3>

        {#if importError}
          <div class="error-banner">{importError}</div>
        {/if}

        {#if importResult}
          <div class="success-banner">
            ✓ Imported {importResult.imported.entries} entries and {importResult.imported.groups} groups
            {#if importResult.skipped > 0}
              ({importResult.skipped} skipped)
            {/if}
          </div>
        {:else}
          <p>Select how to handle existing data:</p>

          <div class="import-mode">
            <label class="radio-label">
              <input type="radio" name="importMode" value="merge" bind:group={importMode} />
              <span>Merge — add to existing data</span>
            </label>
            <label class="radio-label">
              <input type="radio" name="importMode" value="replace" bind:group={importMode} />
              <span>Replace — clear all existing data first</span>
            </label>
          </div>

          <div class="form-group">
            <label for="import-file" class="file-label">Choose JSON file</label>
            <input
              id="import-file"
              type="file"
              accept=".json,application/json"
              onchange={handleImport}
              disabled={importing}
            />
          </div>
        {/if}

        <div class="modal-actions">
          <button class="btn btn-ghost" onclick={() => {
            showImport = false
            importResult = null
            importError = ''
          }}>Close</button>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 200;
    padding: 1rem;
  }

  .modal {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 24px;
    max-width: 420px;
    width: 100%;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  }

  .modal h3 {
    margin-bottom: 12px;
  }

  .modal p {
    color: var(--color-text-muted);
    font-size: 0.9rem;
    margin-bottom: 16px;
  }

  .modal-actions {
    display: flex;
    gap: 8px;
    margin-top: 16px;
  }

  .error-banner {
    padding: 10px 14px;
    background: rgba(229, 72, 77, 0.15);
    border: 1px solid rgba(229, 72, 77, 0.4);
    border-radius: var(--radius-md);
    color: var(--color-danger);
    font-size: 0.85rem;
    margin-bottom: 12px;
  }

  .success-banner {
    padding: 10px 14px;
    background: rgba(52, 211, 153, 0.15);
    border: 1px solid rgba(52, 211, 153, 0.4);
    border-radius: var(--radius-md);
    color: var(--color-success);
    font-size: 0.85rem;
    margin-bottom: 12px;
  }

  .import-mode {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 16px;
  }

  .radio-label {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    cursor: pointer;
    transition: border-color 150ms, background-color 150ms;
  }

  .radio-label:hover {
    border-color: var(--color-primary);
    background: var(--color-surface-hover);
  }

  .radio-label input[type="radio"] {
    accent-color: var(--color-primary);
    cursor: pointer;
  }

  .radio-label span {
    font-size: 0.85rem;
  }

  .file-label {
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--color-text-muted);
    margin-bottom: 4px;
  }

  input[type="file"] {
    font-size: 0.85rem;
    padding: 8px;
  }
</style>
