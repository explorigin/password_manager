/**
 * Minimal base class for custom vanilla-JS components.
 *
 * Subclasses override:
 *   - render()   → returns a DOM element (or fragment)
 *   - destroy()  → cleanup (optional, called on unmount)
 *
 * Helpers:
 *   - this.el          — root DOM element
 *   - this.container   — mount target
 *   - this.subscribe(store, prop, fn) — reactive binding
 *   - this.q(sel)      — querySelector on this.el
 *   - this.qa(sel)     — querySelectorAll on this.el
 *   - this.html(html)  — set innerHTML (use sparingly; prefer createElement for interactive DOM)
 *   - this.on(el, event, fn) — addEventListener with auto-cleanup
 */

export class Component {
  /** @param {HTMLElement} container — parent to mount into */
  constructor(container) {
    this.container = container
    this.el = null
    this._listeners = []   // { el, event, fn }
    this._unsubs = []      // store unsubscribe fns
  }

  /** Render and mount the component. */
  mount() {
    this.el = this.render()
    if (this.el) {
      this.container.appendChild(this.el)
      this.afterMount?.()
    }
    return this
  }

  /** Override in subclass. Must return a DOM node. */
  render() {
    return document.createElement('div')
  }

  /** Called after the element is appended to the DOM. Override in subclass. */
  afterMount() {}

  /** Remove the component and clean up. */
  destroy() {
    // Unsubscribe from stores
    this._unsubs.forEach(fn => fn())
    this._unsubs = []

    // Remove event listeners
    this._listeners.forEach(({ el, event, fn }) => {
      el.removeEventListener(event, fn)
    })
    this._listeners = []

    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el)
    }
    this.el = null
  }

  /** Subscribe to a store property. Auto-unsubscribed on destroy. */
  subscribe(store, prop, fn) {
    const unsub = store.onChange(prop, fn)
    this._unsubs.push(unsub)
    return unsub
  }

  /** Add an event listener with auto-cleanup. */
  on(target, event, fn, options) {
    target.addEventListener(event, fn, options)
    this._listeners.push({ el: target, event, fn })
    return fn
  }

  /** Convenience: querySelector on this.el */
  q(sel) {
    return this.el?.querySelector(sel)
  }

  /** Convenience: querySelectorAll on this.el */
  qa(sel) {
    return this.el?.querySelectorAll(sel) || []
  }

  /** Set innerHTML. Warning: loses event listeners on replaced children. */
  html(htmlStr) {
    if (this.el) this.el.innerHTML = htmlStr
  }

  /**
   * Create an element with tag, attributes, and children.
   * @param {string} tag
   * @param {Object} [attrs] — { className, id, style, textContent, innerHTML, ...dataset, ...rest }
   * @param {...*} children — DOM nodes, strings, or arrays
   * @returns {HTMLElement}
   */
  ce(tag, attrs, ...children) {
    const el = document.createElement(tag)
    attrs = attrs || {}
    if (attrs.className) el.className = attrs.className
    if (attrs.id) el.id = attrs.id
    if (attrs.style) {
      if (typeof attrs.style === 'string') el.style.cssText = attrs.style
      else Object.assign(el.style, attrs.style)
    }
    if (attrs.title) el.title = attrs.title
    if (attrs.disabled !== undefined) el.disabled = attrs.disabled
    if (attrs.checked !== undefined) el.checked = attrs.checked
    if (attrs.value !== undefined) el.value = attrs.value
    if (attrs.type) el.type = attrs.type
    if (attrs.placeholder) el.placeholder = attrs.placeholder
    if (attrs.autocomplete) el.autocomplete = attrs.autocomplete
    if (attrs.draggable !== undefined) el.draggable = attrs.draggable
    if (attrs.role) el.setAttribute('role', attrs.role)
    if (attrs['aria-modal']) el.setAttribute('aria-modal', attrs['aria-modal'])
    if (attrs['aria-label']) el.setAttribute('aria-label', attrs['aria-label'])
    if (attrs['aria-hidden']) el.setAttribute('aria-hidden', attrs['aria-hidden'])
    if (attrs['aria-labelledby']) el.setAttribute('aria-labelledby', attrs['aria-labelledby'])
    if (attrs.tabindex !== undefined) el.tabIndex = attrs.tabindex
    if (attrs.href) el.href = attrs.href
    if (attrs.target) el.target = attrs.target
    if (attrs.rel) el.rel = attrs.rel
    if (attrs.accept) el.accept = attrs.accept
    if (attrs.name) el.name = attrs.name
    // data-* attributes (e.g. 'data-group-id': 'abc')
    for (const key in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, key) && key.startsWith('data-') && key.length > 5) {
        el.dataset[key.slice(5)] = attrs[key]
      }
    }
    // dataset object (e.g. { dataset: { groupId: 'abc' } })
    if (attrs.dataset) Object.assign(el.dataset, attrs.dataset)
    // innerHTML (if provided, skip children)
    if (attrs.innerHTML) {
      el.innerHTML = attrs.innerHTML
    } else if (attrs.textContent) {
      el.textContent = attrs.textContent
    } else {
      this._appendChildren(el, children.flat())
    }
    return el
  }

  _appendChildren(parent, children) {
    for (const child of children) {
      if (child === null || child === undefined) continue
      if (typeof child === 'string' || typeof child === 'number') {
        parent.appendChild(document.createTextNode(String(child)))
      } else if (child instanceof Node) {
        parent.appendChild(child)
      } else if (Array.isArray(child)) {
        this._appendChildren(parent, child)
      }
    }
  }

  /**
   * Create a text node helper.
   */
  text(str) {
    return document.createTextNode(String(str))
  }

  /**
   * Create a fragment with children.
   */
  frag(...children) {
    const f = document.createDocumentFragment()
    this._appendChildren(f, children.flat())
    return f
  }
}
