/**
 * App-level reactive state using Svelte 5 runes.
 */

import { stopAutoLock } from './security.svelte.js'

export class AppStore {
  isUnlocked = $state(false)
  encryptionKey = $state(null)
  salt = $state(null)

  /**
   * Lock the vault — clear the key from memory.
   */
  lockVault() {
    stopAutoLock()
    this.encryptionKey = null
    this.isUnlocked = false
  }
}

export const app = new AppStore()
