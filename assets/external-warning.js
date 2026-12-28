// Only the verified HTTPS site, organisation and repository. Match whole
// path segments so similarly named accounts and repositories still warn.
function verifiedDescriptionLink(url) {
  if (url.username || url.password) return false;
  if (url.origin === 'https://standardnotes.com') return true;
  if (url.origin !== 'https://github.com') return false;
  const path = url.pathname.toLowerCase();
  return ['/standardnotes','/passk3ys/standard-notes-theme-builder']
    .some(root => path === root || path.startsWith(root + '/'));
}

if (typeof module !== 'undefined') module.exports = verifiedDescriptionLink;
if (typeof document !== 'undefined') {
// Delegate because the directory replaces static cards when filtering and sorting.
  const dialog = document.createElement('dialog');
  dialog.id = 'external-warning';
  dialog.setAttribute('aria-labelledby','external-title');
  dialog.setAttribute('aria-describedby','external-message external-address external-install');
  // Only static markup here. Insert the destination as text after validation.
  dialog.innerHTML = `
    <div class="warning-head">
      <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3zM12 9v4m0 4v.1"/></svg></span>
      <button type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    </div>
    <h2 id="external-title">You’re leaving SN Themes</h2>
    <p id="external-message">SN Themes hasn’t verified this link. Check the address before you continue.</p>
    <div id="external-address" dir="ltr"><strong></strong><span></span></div>
    <p id="external-install"><strong>Installing a theme elsewhere?</strong> Only install themes from sources you trust. If you can’t verify the publisher, don’t install the theme.</p>
    <div class="warning-actions">
      <button type="button" autofocus>Cancel</button>
      <a target="_blank" rel="noopener noreferrer">Open in new tab <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4 10 14m0-10H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/></svg></a>
    </div>`;
  const proceed = dialog.querySelector('a');
  for (const control of dialog.querySelectorAll('button,a'))
    control.addEventListener('click', () => dialog.close());

  function warn(event) {
    if (event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target.closest?.('a.description-link');
    if (!link || link.origin === location.origin || verifiedDescriptionLink(link)) return;
    event.preventDefault();
    if (!['https:', 'http:'].includes(link.protocol) || link.username || link.password || dialog.open) return;
    if (!dialog.isConnected) document.body.append(dialog);
    dialog.querySelector('#external-address strong').textContent = link.host;
    dialog.querySelector('#external-address span').textContent = link.href;
    proceed.href = link.href;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  document.addEventListener('click', warn);
  document.addEventListener('auxclick', warn);
}
