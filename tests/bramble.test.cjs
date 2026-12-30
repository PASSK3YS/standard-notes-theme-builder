const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const fflate = require("../assets/fflate.js");
const script = name => readFileSync(require.resolve("../assets/" + name + ".js"), "utf8");
const p = runInNewContext(script("palettes") + "\nbuilderPalettes");
const bundle = runInNewContext(script("builder") + "\ncreateThemeBundle", { fflate, URL });
const settings = name => ({ ...p.defaults, ...p.palette(name) });

test("Bramble keeps the accent stripe and separate menu surfaces in both install formats", () => {
  const css = p.stylesheet(settings("Bramble"), "bramble");
  const files = fflate.unzipSync(bundle(css, "Bramble", "bramble", new URL("https://example.org/bramble/"), "1.0.0", {}));
  for (const zip of [files, fflate.unzipSync(files["theme.zip"])]) {
    const installed = fflate.strFromU8(zip["theme.css"]);
    assert.equal(installed, css);
    assert.match(installed, /--sn-stylekit-info-color: #ff9bc7;/);
    assert.match(installed, /\.content-list-item\.selected\s*\{\s*border-left-color: var\(--sn-stylekit-info-color\);/);
    assert.match(installed, /--sn-stylekit-background-color: #291b29;/);
    assert.doesNotMatch(installed, /--sn-stylekit-passive-color-5: #291b29;/);
  }
});

test("mobile menu sheet stays distinct for every preset and identical custom surfaces", () => {
  for (const s of [...p.themes.map(t => settings(t.name)), {...settings("Bramble"), sel:"#291b29", side:"#291b29"}]) {
    const css = p.stylesheet(s, "test");
    const sheet = css.match(/--sn-stylekit-passive-color-5: (#[\da-f]+);/i)[1];
    assert.ok(p.ratio(sheet,s.bg) >= 1.25, s.bg + " vs " + sheet);
  }
});

test("edited palettes retain both fixes after JSON serialisation", () => {
  for (const {name} of p.themes) {
    const original = settings(name);
    for (const bg of ["#000000", "#ffffff", "#717171", original.bg]) {
      const edited = { ...original, bg, side:bg, tone:"#d95f86", name, version:1, preset:name, layers:{}, customCSS:"" };
      const css = p.stylesheet(edited, "custom");
      assert.equal(p.stylesheet(JSON.parse(JSON.stringify(edited)), "custom"), css);
      assert.match(css, /--sn-stylekit-info-color: #d95f86;/);
      assert.match(css, /\.content-list-item\.selected\s*\{\s*border-left-color: var\(--sn-stylekit-info-color\);/);
      const sheet = css.match(/--sn-stylekit-passive-color-5: (#[\da-f]+);/i)[1];
      for (const row of [bg, edited.sel]) assert.ok(p.ratio(sheet,row) >= 1.25, name);
    }
  }
});
