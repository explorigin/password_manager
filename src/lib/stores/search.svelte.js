/**
 * Search and filter state.
 * Shared between Sidebar and EntryList for coordinated filtering.
 */

export class SearchStore {
  query = $state('')
  activeGroupId = $state('all') // 'all' or a group id

  clear() {
    this.query = ''
    this.activeGroupId = 'all'
  }
}

export const search = new SearchStore()
