const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const fflate = require("../assets/fflate.js");

test("desktop loads the same stylesheet as web and mobile", () => {
  const script = readFileSync(require.resolve("../assets/builder.js"), "utf8");
  const createBundle = runInNewContext(script + "\ncreateThemeBundle", { fflate, URL });
  const folder = new URL("https://example.org/sea-glass/");
  const css = "body { color: teal; }";
  const icon = {
    type: "circle",
    background_color: "#83e6c3",
    foreground_color: "#000000",
    border_color: "#3e445c",
  };
  const hosted = fflate.unzipSync(createBundle(css, "Sea Glass", "abc", folder, "2.3.10", icon));
  assert.deepEqual(Object.keys(hosted).sort(), ["ext.json", "theme.css", "theme.zip"]);
  const manifest = JSON.parse(fflate.strFromU8(hosted["ext.json"]));
  assert.equal(manifest.version, "2.3.10");
  assert.deepEqual(manifest.dock_icon, icon);
  assert.equal(manifest.url, folder + "theme.css");
  assert.equal(manifest.download_url, folder + "theme.zip");
  assert.equal(manifest.latest_url, folder + "ext.json");
  assert.equal(fflate.strFromU8(hosted["theme.css"]), css);

  const installed = fflate.unzipSync(hosted["theme.zip"]);
  assert.deepEqual(installed["ext.json"], hosted["ext.json"]);
  const pkg = JSON.parse(fflate.strFromU8(installed["package.json"]));
  assert.equal(pkg.version, manifest.version);
  assert.equal(pkg.sn.main, "theme.css");
  assert.deepEqual(installed[pkg.sn.main], hosted["theme.css"]);
});

test("hosting ZIP preserves the theme name and handles unsafe filenames", () => {
  const script = readFileSync(require.resolve("../assets/builder.js"), "utf8");
  const filename = runInNewContext(script + "\nhostingZipFilename");
  assert.equal(filename(" Sea Glass "), "Sea Glass.zip");
  assert.equal(filename("夜空 🌙"), "夜空 🌙.zip");
  assert.equal(filename("Day/Night"), "Day-Night.zip");
  assert.equal(filename("CON"), "_CON.zip");
  assert.equal(filename("  "), "My theme.zip");
});

test("theme versions increase the patch number and reject invalid input", () => {
  const script = readFileSync(require.resolve("../assets/builder.js"), "utf8");
  const { nextThemeVersion, validThemeVersion } = runInNewContext(
    script + "\n({nextThemeVersion, validThemeVersion})",
  );
  assert.equal(nextThemeVersion("1.0.0"), "1.0.1");
  assert.equal(nextThemeVersion("2.13.99"), "2.13.100");
  for (const value of ["", "1.0", "1.02.3", "1.-2.0", "1.0.x", "1.0.0.1", 1, null]) {
    assert.equal(validThemeVersion(value), false);
    assert.equal(nextThemeVersion(value), undefined);
  }
});

test("Support opens the creator’s coffee page without replacing the builder", () => {
  const html = readFileSync(require.resolve("../builder/index.html"), "utf8");
  const support = html.match(/<aside class="builder-support"[\s\S]*?<\/aside>/)?.[0];
  assert.ok(support && html.indexOf(support) > html.indexOf('</dialog>'));
  assert.ok(html.indexOf(support) < html.indexOf('<footer>'));
  assert.ok(support.includes('aria-label="Buy me a coffee (opens in a new tab)"'));
  const button = support.match(/<a href="https:\/\/buymeacoffee\.com\/passkeys"[^>]+>([\s\S]*?)<\/a>/)[1];
  assert.equal(button.match(/<svg aria-hidden="true"/g).length, 2);
  assert.equal(button.replace(/<[^>]*>/g, "").trim(), "");
  assert.ok(support.includes('If you found the theme builder helpful, please consider starring it on GitHub or buying me a coffee.'));
  assert.ok(support.includes('href="https://buymeacoffee.com/passkeys" target="_blank" rel="noopener noreferrer"'));
});

test("Support collapses and restores, including when storage is unavailable", () => {
  const script = readFileSync(require.resolve("../assets/support.js"), "utf8");
  const html = readFileSync(require.resolve("../builder/index.html"), "utf8");
  assert.doesNotMatch(html, /Support the builder/);
  const memory = new Map();
  function mount(blocked = false) {
    const button = { hidden:true, setAttribute(k,v){this[k]=v}, addEventListener(k,v){this[k]=v} };
    const desc = {};
    const panel = { querySelector:s=>s==="button"?button:desc,
      classList:{toggle:(key,on)=>{panel[key]=on}} };
    const storage = {getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
    runInNewContext(script, { document:{querySelector:()=>panel}, localStorage:blocked?null:storage });
    assert.equal(button.hidden,false);
    return {button,desc,panel};
  }
  let ui=mount();
  ui.button.click();
  assert.equal(ui.desc.hidden,true);
  assert.equal(ui.button["aria-expanded"],"false");
  ui=mount();
  assert.equal(ui.panel.minimised,true);
  ui.button.click();
  assert.equal(ui.button["aria-expanded"],"true");
  assert.equal(mount().desc.hidden,false);
  ui=mount(true);
  ui.button.click();
  assert.equal(ui.desc.hidden,true);
  ui.button.click();
  assert.equal(ui.desc.hidden,false);
});

test("bug reports open a prefilled GitHub issue independently of the coffee panel", () => {
  const html = readFileSync(require.resolve("../builder/index.html"), "utf8");
  const report = html.match(/<p class="builder-bug-report">([\s\S]*?)<\/p>/);
  assert.ok(report && report.index > html.lastIndexOf("</aside>"));
  assert.match(report[1], /target="_blank" rel="noopener noreferrer"/);
  const url = new URL(report[1].match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&"));
  assert.equal(url.origin + url.pathname, "https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new");
  assert.match(url.searchParams.get("title"), /Theme Builder/);
  assert.match(url.searchParams.get("body"), /Steps to reproduce[\s\S]*Browser and device/);
});
