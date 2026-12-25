// Only reviewed local files can be loaded, even if a visitor changes the URL.
function validEntry(item) {
  return /^[a-z0-9][a-z0-9-]*$/.test(item.id) &&
    ["light", "dark"].includes(item.appearance) &&
    [item.name, item.description, item.creator, item.licence].every(value =>
      typeof value === "string" && value.trim().length > 0) &&
    item.name.length <= 64 && /^[a-z0-9-]+$/i.test(item.github) &&
    /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(item.source) &&
    (!item.install || /^https:\/\/[^\s]+\/[^\s]*\.json$/.test(item.install));
}

async function catalogue() {
  const response = await fetch("themes/catalogue.json?v=3");
  if (!response.ok) throw Error("Catalogue unavailable");
  const entries = await response.json();
  if (!entries.every(validEntry)) throw Error("Invalid theme information");
  return entries;
}

async function themeCSS(item) {
  if (!validEntry(item)) throw Error("Unknown theme");
  const response = await fetch("themes/" + item.id + ".css");
  if (!response.ok) throw Error("Theme unavailable");
  const css = await response.text();
  if (!css.trim() || css.length > 65536) throw Error("Invalid theme");
  return css;
}
