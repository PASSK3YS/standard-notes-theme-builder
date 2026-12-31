// AGPL-3.0. The sandbox has no same-origin privilege. The child offers a
// dedicated port before it starts the app. Never broadcast stylesheet data.
const client = document.getElementById('snKC')
const health = document.getElementById('preview-state')
let port, lastCSS = ''
window.sendTheme = css => {
  lastCSS = css
  port?.postMessage(css)
}
const trouble = () => { health.dataset.state = 'error'; health.textContent = 'Unavailable. Reload or try the standard builder.' }
const timer = setTimeout(trouble, 60000)
window.addEventListener('message', event => {
  if (port || event.source !== client.contentWindow || event.origin !== 'null' ||
      event.data !== 'preview-port' || event.ports.length !== 1) return
  port = event.ports[0]
  port.onmessage = ({data}) => {
    if (data === 'failed') trouble()
    if (data === 'ready') {
      clearTimeout(timer)
      health.dataset.state = 'ready'
      health.textContent = 'Ready'
    }
  }
  port.postMessage(lastCSS)
})
mountSample(document.getElementById('measure'), initBuilder)
const root = new URL('builder-experimental/',document.baseURI)
const nonce = crypto.randomUUID().replaceAll('-','')
const policy = "default-src 'none'; script-src 'nonce-"+nonce+"' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src data: blob:; worker-src blob:; form-action 'none'; base-uri "+location.origin
fetch(new URL('app.css',root)).then(r=>{
  if (!r.ok) throw Error('Client stylesheet unavailable')
  return r.text()
}).then(styles => {
  client.srcdoc = `<!doctype html><html><head>
  <meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}">
  <base href="${root.href}"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Standard Notes · sample workspace</title>
  <style>${styles.replace(/<\/style/gi,'<\\/style')}</style>
  <script nonce="${nonce}" src="memory.js"></script>
  <script nonce="${nonce}" src="app.js"></script>
  </head><body></body></html>`
}).catch(trouble)

// Keep Desktop in the app's multi-pane layout even on narrower laptops.
// A phone or a stacked mobile workspace uses native sizing for touch.
const appWindow = client.parentElement
function fitPreview() {
  const phone = client.classList.contains('phone')
  const width = appWindow.clientWidth
  if (!width) return
  const scale = !phone && matchMedia('(min-width: 981px)').matches ? Math.min(1, width / 960) : 1
  client.style.width = Math.round(width / scale) + 'px'
  client.style.height = Math.floor(appWindow.clientHeight / scale) + 'px'
  client.style.transform = 'scale(' + scale + ')'
}
new ResizeObserver(fitPreview).observe(appWindow)
new MutationObserver(fitPreview).observe(client, {attributes:true, attributeFilter:['class']})
fitPreview()
