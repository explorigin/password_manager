/**
 * Search and filter state.
 * Shared between Sidebar and EntryList for coordinated filtering.
 */

export class SearchStore {
  query = $state('')
  activeGroupId = $state('all') // 'all' or a group id
  refreshTrigger = $state(0) // incremented to force a re-fetch

  clear() {
    this.query = ''
    this.activeGroupId = 'all'
  }

  /** Force subscribed components to re-fetch data. */
  refresh() {
    this.refreshTrigger++
  }
}

export const search = new SearchStore()
