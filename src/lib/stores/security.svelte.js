/**
 * Security utilities: auto-lock timer, visibility change detection, cleanup.
 */

import { app } from './app.svelte.js'
import { settings } from './settings.svelte.js'

let autoLockTimer = null

// Activity listeners — registered once, cleaned up on stop
let activityHandler = null
let activityEvents = null

/**
 * Start (or restart) the auto-lock timer using current settings.
 */
export function startAutoLock() {
  resetAutoLock()

  // Listen for user activity to reset the timer
  if (!activityHandler) {
    activityEvents = ['mousedown', 'keydown', 'scroll', 'touchstart']
    activityHandler = () => resetAutoLock()
    activityEvents.forEach(evt => window.addEventListener(evt, activityHandler, { passive: true }))
  }

  // Listen for visibility change (user switches tabs)
  document.addEventListener('visibilitychange', handleVisibilityChange)

  // Listen for beforeunload to clear the key
  window.addEventListener('beforeunload', clearKeyOnExit)

  // Store cleanup function
  window.__vaultCleanup = stopAutoLock
}

/**
 * Reset the auto-lock timer using the current settings value.
 */
function resetAutoLock() {
  if (autoLockTimer) clearTimeout(autoLockTimer)
  const minutes = settings.autoLockMinutes ?? 5
  autoLockTimer = setTimeout(() => {
    app.lockVault()
  }, minutes * 60 * 1000)
}

/**
 * Handle visibility change — lock when user switches away from tab
 * (only if lockOnTabSwitch is enabled).
 */
function handleVisibilityChange() {
  if (document.hidden && app.isUnlocked && settings.lockOnTabSwitch) {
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
 * Stop auto-lock and remove all listeners.
 */
export function stopAutoLock() {
  if (autoLockTimer) {
    clearTimeout(autoLockTimer)
    autoLockTimer = null
  }

  if (activityHandler && activityEvents) {
    activityEvents.forEach(evt => window.removeEventListener(evt, activityHandler))
    activityHandler = null
    activityEvents = null
  }

  document.removeEventListener('visibilitychange', handleVisibilityChange)
  window.removeEventListener('beforeunload', clearKeyOnExit)
}

/**
 * Check if Web Crypto API is available.
 * @returns {boolean}
 */
export function isCryptoAvailable() {
  return typeof crypto !== 'undefined' && crypto.subtle !== undefined
}
