/**
 * Minimal reactive store — subscriber/callback pattern.
 *
 * Usage:
 *   const store = new Store({ count: 0, name: '' })
 *   store.onChange('count', v => console.log('count is now', v))
 *   store.set('count', 5)
 *   store.get('count') // 5
 *   // or via proxy: store.count = 5; console.log(store.count)
 */

export class Store {
  #data
  #subscribers = {} // prop -> Set<fn>

  /** @param {Record<string, any>} initial */
  constructor(initial) {
    this.#data = { ...initial }
    // Build a live proxy so `store.prop` reads/writes go through get/set
    const self = this
    const proxy = new Proxy({}, {
      get(_, prop) {
        if (prop === '_data') return self.#data
        if (prop in self.#data) return self.#data[prop]
        return undefined
      },
      set(_, prop, value) {
        if (prop in self.#data) {
          const old = self.#data[prop]
          self.#data[prop] = value
          if (old !== value) self.#emit(prop, value)
          return true
        }
        return false
      },
    })
    // Attach proxy methods onto the instance so `store.set(...)` works
    // but property access goes through the proxy.  We do this by
    // forwarding store.get/set/onChange through the instance and
    // exposing the proxy as `store.$` for direct property binding.
    this.$ = proxy
    // Also make direct property access on the instance work by
    // defining getters/setters dynamically.  We update them when
    // new props are added.
    this.#syncDescriptors()
  }

  /** @param {string} prop @param {*} value */
  set(prop, value) {
    const old = this.#data[prop]
    this.#data[prop] = value
    if (old !== value) this.#emit(prop, value)
    this.#syncDescriptors()
  }

  /** @param {string} prop @returns {*} */
  get(prop) {
    return this.#data[prop]
  }

  /** @param {string} prop @param {Function} fn @returns {Function} unsubscribe */
  onChange(prop, fn) {
    if (!this.#subscribers[prop]) this.#subscribers[prop] = new Set()
    this.#subscribers[prop].add(fn)
    return () => this.#subscribers[prop].delete(fn)
  }

  /** @param {string} prop @param {Function} fn */
  onChangeOnce(prop, fn) {
    const unsub = this.onChange(prop, (...args) => {
      fn(...args)
      unsub()
    })
    return unsub
  }

  /** @param {string} prop @param {*} value */
  #emit(prop, value) {
    const fns = this.#subscribers[prop]
    if (fns) {
      const snap = [...fns]
      snap.forEach(fn => {
        try { fn(value) } catch (e) { console.error('Store subscriber error:', e) }
      })
    }
  }

  // Keep instance-level property access in sync with internal data
  #syncDescriptors() {
    for (const key of Object.keys(this.#data)) {
      if (Object.getOwnPropertyDescriptor(this, key)) continue
      Object.defineProperty(this, key, {
        get: () => this.#data[key],
        set: (value) => {
          const old = this.#data[key]
          this.#data[key] = value
          if (old !== value) this.#emit(key, value)
        },
        enumerable: true,
        configurable: true,
      })
    }
  }
}
