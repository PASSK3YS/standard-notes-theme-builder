// Shared by the static site generator and live directory. Only inline web
// links are supported. Everything else remains text, including raw HTML.
function descriptionParts(value) {
  const parts = [];
  const links = /(?<!!)\[([^\[\]\n]+)\]\((https?:\/\/(?:[^\s()<>"'\\]|\([^\s()<>"'\\]*\))+)\)/gi;
  let start = 0;
  for (const match of value.matchAll(links)) {
    const [, text, target] = match;
    if (!text.trim() || /[\p{Cc}\p{Cf}]/u.test(target)) continue;
    let url;
    try { url = new URL(target); } catch { continue; }
    if (!url.hostname || url.username || url.password) continue;
    if (start < match.index) parts.push({text:value.slice(start, match.index)});
    parts.push({text, href:url.href});
    start = match.index + match[0].length;
  }
  if (start < value.length) parts.push({text:value.slice(start)});
  return parts;
}
if (typeof module !== 'undefined') module.exports = descriptionParts;
