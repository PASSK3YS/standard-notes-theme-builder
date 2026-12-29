// Check the public link format only. Reviewers verify the manifest and
// package before approval. Never fetch submitted install URLs for previews.
function validInstallLink(value) {
  if (typeof value !== "string" || value.length > 2048 ||
      !/^https:\/\/[a-z0-9.-]+\/[\w./@+~-]+(?:\?[\w.@+~=&%-]+)?$/i.test(value) ||
      /%(?![a-f0-9]{2})/i.test(value)) return false;
  const [host, ...parts] = value.slice(8).split("?")[0].toLowerCase().split("/");
  if (host.length > 253 || !/\.[a-z]{2,63}$/.test(host) ||
      /\.(localhost|local|internal|invalid)$/.test(host) ||
      !host.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return false;
  if (!parts[0] || parts.some(part => part === "." || part === "..")) return false;
  const last = parts.filter(Boolean).pop();
  return !last.includes(".") || last.endsWith(".json");
}

// Only reviewed local files can be loaded, even if a visitor changes the URL.
function validLayers(item) {
  if (item.layers === undefined) return true;
  let paired = false;
  const ids = new Set(), names = new Set(), links = new Set([item.install]);
  return Array.isArray(item.layers) && item.layers.length <= 7 && item.layers.every(layer => {
    if (!layer || typeof layer.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,47}$/.test(layer.id) ||
        typeof layer.name !== "string" || !layer.name.trim() || layer.name.length > 48 ||
        /[<>|\p{Cc}\p{Cf}]/u.test(layer.name) ||
        (layer.target !== undefined && layer.target !== "list")) return false;
    if (layer.appearance !== undefined) {
      if (paired || layer.target || layer.appearance !== (item.appearance === "light" ? "dark" : "light")) return false;
      paired = true;
    }
    const name = layer.name.trim().toLowerCase();
    if (ids.has(layer.id) || names.has(name)) return false;
    ids.add(layer.id);
    names.add(name);
    if (layer.install === undefined) return true;
    if (!validInstallLink(layer.install) ||
        links.has(layer.install)) return false;
    links.add(layer.install);
    return true;
  }) && (paired || item.layers.length <= 6);
}

function alternate(item) {
  return item.layers?.find(layer => layer.appearance);
}

function appearanceInstall(item, variant) {
  if (!alternate(item)) return installButton(item);
  const {appearance, install} = variant || item;
  const name = item.name + " " + (appearance === "dark" ? "Dark" : "Light");
  const button = installButton({name, install});
  button.setAttribute("aria-label", install ? "Install " + name : name + " is preview only");
  return button;
}

function validEntry(item) {
  return validLayers(item) && /^[a-z0-9][a-z0-9-]*$/.test(item.id) &&
    ["light", "dark"].includes(item.appearance) &&
    [item.name, item.description, item.creator, item.licence].every(value =>
      typeof value === "string" && value.trim().length > 0) &&
    item.name.length <= 64 && /^[a-z0-9-]+$/i.test(item.github) &&
    /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(item.source) &&
    (item.install === undefined || validInstallLink(item.install));
}

async function catalogue() {
  const response = await fetch("themes/catalogue.json?v=6");
  if (!response.ok) throw Error("Catalogue unavailable");
  const entries = await response.json();
  if (!entries.every(validEntry)) throw Error("Invalid theme information");
  return entries;
}

async function themeCSS(item, layer) {
  if (!validEntry(item)) throw Error("Unknown theme");
  if (layer && !item.layers?.includes(layer)) throw Error("Unknown layer");
  const path = layer ? "layers/" + item.id + "/" + layer.id : item.id;
  const response = await fetch("themes/" + path + ".css");
  if (!response.ok) throw Error("Theme unavailable");
  const css = await response.text();
  if (!css.trim() || css.length > 65536) throw Error("Invalid theme");
  return layer && !layer.appearance ? css : previewCSS(css, layer?.appearance || item.appearance);
}

// Supply app defaults only in previews. Never change the reviewed file or
// insert defaults between an optional layer and its base theme.
function previewCSS(css, appearance) {
  const clean=css.replace(/\/\*[\s\S]*?\*\//g,'');
  if (/--sn-stylekit-background-color\s*:/.test(clean) &&
      /--sn-stylekit-foreground-color\s*:/.test(clean)) return css;
  const dark=appearance==='dark';
  const defaults=[
    ['background',dark?'#191d2c':'#ffffff'],
    ['foreground',dark?'#f4efff':'#19191c'],
    ['secondary-background',dark?'#111523':'#eeeff1'],
    ['contrast-background',dark?'#30364b':'#e6e9ed'],
    ['border',dark?'#3e445c':'#dfe1e4'],
    ['info',dark?'#86beff':'#086dd6']
  ];
  return ':where(:root){'+defaults.map(([name,value])=>'--sn-stylekit-'+name+'-color:'+value+';').join('')+'}\n'+
    '@layer sample {#navigation{background:var(--navigation-column-background-color,var(--side));color:var(--navigation-item-text-color,var(--sn-stylekit-secondary-foreground-color,var(--fg)));--muted:currentColor}'+
    '#navigation .section-title-bar{color:var(--navigation-section-title-color,inherit)}'+
    '#navigation .search{color:var(--fg)}#navigation .tag small{color:var(--navigation-item-count-color,currentColor)}}\n'+css;
}
