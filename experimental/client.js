import catalogue from "../compiled/locales/config/locales.json"
// Never expose real media devices or attach native devicechange listeners
// in the sample app. Native listeners trigger device discovery in WebKit.
Object.defineProperty(navigator, 'mediaDevices', {
  value: Object.assign(new EventTarget(), { enumerateDevices: async () => [] })
})
const originalFetch = window.fetch.bind(window)
window.fetch = (input, init) => {
  const path = new URL(input.url || input, document.baseURI).pathname
  if (path === "/locales/config/locales.json") return Promise.resolve(Response.json(catalogue))
  return originalFetch(input, init)
}
// AGPL-3.0. In-memory storage for the opaque-origin Standard Notes frame.
import * as db from 'fake-indexeddb'
for (const key of Object.keys(db)) {
  if (key.startsWith('IDB') || key === 'indexedDB')
    Object.defineProperty(window, key, { value: db[key], configurable: true })
}
for (const name of ['localStorage', 'sessionStorage']) {
  const values = new Map()
  const store = {
    get length() { return values.size },
    key(i) { return Array.from(values.keys())[i] ?? null },
    getItem(k) { return values.get(String(k)) ?? null },
    setItem(k,v) { values.set(String(k), String(v)) },
    removeItem(k) { values.delete(String(k)) },
    clear() { values.clear() }
  }
  Object.defineProperty(window, name, { value: store })
}
Object.assign(window, {
  defaultSyncServer:'https://offline.invalid', defaultFilesHost:'https://offline.invalid',
  enabledUnfinishedFeatures:false, websocketUrl:'wss://offline.invalid',
  purchaseUrl:'#', plansUrl:'#', dashboardUrl:'#'
})
const css = document.createElement('style')
const channel = new MessageChannel()
channel.port1.onmessage = ({data}) => {
  if (typeof data !== 'string' || data.length > 1000000) return
  css.textContent = data
  document.head.append(css)
}
const status = () => channel.port1.postMessage(document.documentElement.dataset.preview)
new MutationObserver(status).observe(document.documentElement,{attributes:true,attributeFilter:['data-preview']})
parent.postMessage('preview-port', new URL(document.baseURI).origin,[channel.port2])
document.addEventListener('click', e => {
  if (e.target.closest('a[href]') || /^(sign in|register|create account|sign up|log in|open account menu)/i.test(e.target.closest('button')?.textContent.trim() || '')) {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
}, true)
