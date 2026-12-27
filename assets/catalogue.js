// Only reviewed local files can be loaded, even if a visitor changes the URL.
function validLayers(item) {
  if (item.layers === undefined) return true;
  const ids = new Set(), names = new Set(), links = new Set([item.install]);
  return Array.isArray(item.layers) && item.layers.length <= 6 && item.layers.every(layer => {
    if (!layer || typeof layer.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,47}$/.test(layer.id) ||
        typeof layer.name !== "string" || !layer.name.trim() || layer.name.length > 48 ||
        /[<>|\p{Cc}\p{Cf}]/u.test(layer.name) ||
        (layer.target !== undefined && layer.target !== "list")) return false;
    const name = layer.name.trim().toLowerCase();
    if (ids.has(layer.id) || names.has(name)) return false;
    ids.add(layer.id);
    names.add(name);
    if (layer.install === undefined) return true;
    if (typeof layer.install !== "string" || !/^https:\/\/[a-z\d.-]+\/[\w./@+-]+\.json$/i.test(layer.install) ||
        links.has(layer.install)) return false;
    links.add(layer.install);
    return true;
  });
}

function validEntry(item) {
  return validLayers(item) && /^[a-z0-9][a-z0-9-]*$/.test(item.id) &&
    ["light", "dark"].includes(item.appearance) &&
    [item.name, item.description, item.creator, item.licence].every(value =>
      typeof value === "string" && value.trim().length > 0) &&
    item.name.length <= 64 && /^[a-z0-9-]+$/i.test(item.github) &&
    /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(item.source) &&
    (!item.install || /^https:\/\/[^\s]+\/[^\s]*\.json$/.test(item.install));
}

async function catalogue() {
  const response = await fetch("themes/catalogue.json?v=4");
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
  return css;
}
