// Deliberately small subset for owner-reviewed Spotlight submissions.
// This checks the original file; it never strips rules to make it pass.
class ReviewError extends Error {}
const properties = new Set((
  'color background background-color border-color outline-color caret-color font-family font-size '+
  'font-weight line-height border-radius box-shadow color-scheme caret-shape outline outline-offset '+
  'text-shadow accent-color scrollbar-color fill stroke border -webkit-text-fill-color text-transform '+
  'letter-spacing border-left-color border-right-color border-top-color border-bottom-color '+
  'font-style text-decoration text-decoration-color text-underline-offset'
).split(' '));

// Only accept a single, static, path-only icon. No arbitrary SVG, links or styles.
function staticIcon(value) {
  const data = /^url\("data:image\/svg\+xml,([^"\\\r\n]+)"\)$/i.exec(value);
  if (!data || data[1].length > 4096) return false;
  let svg;
  try { svg = decodeURIComponent(data[1]); } catch { return false; }
  return /^<svg xmlns='http:\/\/www\.w3\.org\/2000\/svg' viewBox='[0-9. -]+'><path d='[MmLlHhVvCcSsQqTtAaZz0-9., +\-]+'(?: (?:fill|stroke)='(?:none|currentColor|#[a-fA-F0-9]{3,8})'| stroke-width='[0-9.]+'| stroke-linecap='(?:round|square|butt)')*\/><\/svg>$/.test(svg);
}

function screen(css,{layer=false}={}) {
  if (!css.trim() || css.length>65536) throw new ReviewError('Use a non-empty stylesheet up to 65,536 characters.');
  // Preserve offsets for diagnostics. Do not treat comment markers in strings as comments.
  const clean=css.replace(/"[^"\r\n]*"|'[^'\r\n]*'|\/\*[\s\S]*?\*\//g,
    m=>m.startsWith('/*') ? m.replace(/[^\r\n]/g,' ') : m);
  const groups=[], colours=new Set();
  let hasDeclarations=false;
  function fail(at,message,manual=false) {
    const line=clean.slice(0,at).split(/\r\n?|\n/).length;
    throw new ReviewError((manual?'Manual review required':'Blocked')+' at CSS line '+line+': '+message.slice(0,200));
  }
  const unsafe=/[\\<\x00-\x08\x0b\x0c\x0e-\x1f]|\/\*|\*\//.exec(clean);
  if (unsafe) fail(unsafe.index,'Escapes, markup, control characters and unfinished comments are unsupported.');
  function declaration(rule,at) {
    const match=/^([a-zA-Z_-][\w-]*)\s*:\s*([\s\S]+)$/.exec(rule);
    if (!match) fail(at,'Expected a property and value.',true);
    const key=match[1].toLowerCase(), value=match[2];
    if (key==='background-image' && staticIcon(value)) return;
    if (/url\s*\(\s*['"]?data:/i.test(value)) fail(at,'Only simple inline SVG path icons are supported.',true);
    if (/url\s*\(/i.test(value)) fail(at,'External or unsupported URL in '+key+'.');
    if (/[:@>]/.test(value)) fail(at,'Unsupported value for '+key+'.',true);
    for (const [,fn] of value.matchAll(/(?<![\w-])([\w-]+)\s*\(/g)) {
      if (!/^(var|rgba?|hsla?|hwb|oklch|oklab|lab|lch|color|color-mix|calc|clamp|min|max|(?:repeating-)?(?:linear|radial|conic)-gradient)$/i.test(fn))
        fail(at,'Unsupported function '+fn+'() in '+key+'.',true);
    }
    if (/^(display|visibility|position|pointer-events|z-index|content|transform|clip-path)$/.test(key))
      fail(at,key+' can hide or reposition controls.');
    if (key==='opacity' && value!=='1') fail(at,'Only fully opaque controls (opacity: 1) are supported.');
    const printReset=groups.includes('print') && key==='backdrop-filter' && /^none(?:\s*!important)?$/i.test(value);
    if (!properties.has(key) && !key.startsWith('--') && key!=='opacity' && !printReset)
      fail(at,'Unsupported property '+key+'.',true);
    if (!groups.length) colours.add(match[1]);
  }

  // Only grouping rules can nest. Quoted values cannot contain delimiters.
  let start=0, inRule=false;
  for (const token of clean.matchAll(/[{};]/g)) {
    const end=token.index, text=clean.slice(start,end).trim();
    const at=start+clean.slice(start,end).search(/\S|$/);
    start=end+1;
    if (/["']/.test(text.replace(/"[^"\r\n]*"|'[^'\r\n]*'/g,'')))
      fail(at,'Unbalanced quotes or a delimiter in a string.',true);
    if (inRule) {
      if (token[0]==='{') fail(at,'Nested style selectors are unsupported.',true);
      if (text) { declaration(text,at); hasDeclarations=true; }
      if (token[0]==='}') inRule=false;
      continue;
    }
    if (token[0]==='}' && !text && groups.length) { groups.pop(); continue; }
    if (/^@import\b/i.test(text)) fail(at,'External @import rules are not allowed.');
    if (token[0]!=='{' || !text) fail(at,'Expected a complete CSS block.',true);
    if (/^@media\s+print$/i.test(text)) groups.push('print');
    else if (/^@supports\s*\(\s*[\w-]+\s*:\s*[\w-]+\s*\)$/i.test(text)) groups.push('supports');
    else {
      if (text.includes('@')) fail(at,'Unsupported at-rule '+(/^@[\w-]+/.exec(text)?.[0] || 'in selector')+'.',true);
      if (/\b(?:url|image|src)\s*\(/i.test(text)) fail(at,'Unsupported resource in selector.');
      inRule=true;
    }
    if (groups.length>8) fail(at,'Too many nested conditions.',true);
  }
  if (groups.length || inRule || clean.slice(start).trim()) fail(start,'Incomplete CSS block.');
  if (layer && !hasDeclarations) throw new ReviewError('Include CSS rules for the layer.');
  // Accent themes inherit the rest of the app palette. Still require a
  // recognised colour outside print/supports and screen every declaration.
  if (!layer && ![...colours].some(key=>/^--sn-stylekit-(?:(?:secondary-|contrast-|editor-)?(?:foreground|background)-color|info-color|border-color|success-color|warning-color|danger-color|accessory-tint-color-[1-6])$/.test(key)))
    throw new ReviewError('Include an unconditional StyleKit colour outside conditional rules, such as foreground, background or accent (--sn-stylekit-info-color).');
}

// Keep the normal palette even if print overrides contain nested selectors.
function screenStyles(css) {
  let depth=0, skip=-1, start=0, result='';
  for (const token of css.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@media\s+print\s*\{|[{}]/gi)) {
    const t=token[0];
    if (t.startsWith('@')) {
      if (skip<0) { result+=css.slice(start,token.index); skip=depth; }
      depth++;
    } else if (t==='{') depth++;
    else if (t==='}') {
      depth--;
      if (skip>=0 && depth===skip) { start=token.index+1; skip=-1; }
    }
  }
  return result+(skip<0?css.slice(start):'');
}
module.exports={screen,screenStyles,ReviewError};
