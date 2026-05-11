/**
 * Security utilities: auto-lock timer, visibility change detection, cleanup.
 */

import { app } from './app.svelte.js'

const DEFAULT_AUTO_LOCK_MINUTES = 5

let autoLockTimer = null
let autoLockMinutes = 5

/**
 * Start the auto-lock timer. Resets every time the user interacts.
 * @param {number} minutes - Auto-lock after N minutes of inactivity
 */
export function startAutoLock(minutes = DEFAULT_AUTO_LOCK_MINUTES) {
  autoLockMinutes = minutes
  resetAutoLock()

  // Listen for user activity to reset the timer
  const events = ['mousedown', 'keydown', 'scroll', 'touchstart']
  const handler = () => resetAutoLock()
  events.forEach(evt => window.addEventListener(evt, handler, { passive: true }))

  // Listen for visibility change (user switches tabs)
  document.addEventListener('visibilitychange', handleVisibilityChange)

  // Listen for beforeunload to clear the key
  window.addEventListener('beforeunload', clearKeyOnExit)

  // Store cleanup function
  window.__vaultCleanup = () => {
    events.forEach(evt => window.removeEventListener(evt, handler))
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    window.removeEventListener('beforeunload', clearKeyOnExit)
    if (autoLockTimer) clearTimeout(autoLockTimer)
  }
}

/**
 * Reset the auto-lock timer.
 */
function resetAutoLock() {
  if (autoLockTimer) clearTimeout(autoLockTimer)
  autoLockTimer = setTimeout(() => {
    app.lockVault()
  }, autoLockMinutes * 60 * 1000)
}

/**
 * Handle visibility change — lock when user switches away from tab.
 */
function handleVisibilityChange() {
  if (document.hidden && app.isUnlocked) {
    app.lockVault()
  }
}

/**
 * Clear the encryption key when the page is closing.
 */
function clearKeyOnExit() {
  app.encryptionKey = null
}

/**
 * Stop auto-lock (e.g., when manually locking).
 */
export function stopAutoLock() {
  if (autoLockTimer) {
    clearTimeout(autoLockTimer)
    autoLockTimer = null
  }
}

/**
 * Check if Web Crypto API is available.
 * @returns {boolean}
 */
export function isCryptoAvailable() {
  return typeof crypto !== 'undefined' && crypto.subtle !== undefined
}
