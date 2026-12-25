const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const catalogue = require("../themes/catalogue.json");
const read = name => readFileSync(require.resolve("../" + name), "utf8");
const valid = runInNewContext(read("assets/catalogue.js") + "\nvalidEntry");
test("each Spotlight entry has a unique ID, attribution and a local stylesheet", () => {
  assert.equal(new Set(catalogue.map(t => t.id)).size, catalogue.length);
  for (const entry of catalogue) {
    assert.ok(valid(entry), entry.id);
    const css = read("themes/" + entry.id + ".css");
    assert.ok(css.trim() && css.length <= 65536);
    assert.doesNotMatch(css, /@import\b|url\(\s*['"]?https?:/i);
  }
});
test("reject invalid paths, broken credits and unsafe URLs", () => {
  for (const patch of [{ id: "../index" }, { creator: "" }, { install: "javascript:alert()" },
    { source: "https://example.com" }, {appearance: "unknown"}]) {
    assert.equal(valid({ ...catalogue[0], ...patch }), false);
  }
});
test("both pages have local assets and all inline scripts parse", () => {
  for (const page of ["index.html", "spotlight.html"]) {
    const html = read(page);
    for (const [,file] of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)) assert.ok(read(file.split("?")[0]));
    for (const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(code);
  }
});
