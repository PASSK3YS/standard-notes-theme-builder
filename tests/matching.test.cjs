const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { pathToFileURL } = require("node:url");
const { runInNewContext } = require("node:vm");
const read = name => readFileSync(require.resolve("../assets/" + name + ".js"), "utf8");
const palettes = runInNewContext(read("palettes") + "\nbuilderPalettes");
const match = runInNewContext(read("matching") + "\nmatchingTheme");
const checks = [["body","bg"],["fg","bg"],["fg","side"],["fg","sel"],
  ["tone","bg"],["muted","bg"],["muted","side"]].map(pair => ["", ...pair]);

test("matching palettes reverse appearance and meet the selected contrast target", () => {
  for (const {name} of palettes.themes) {
    for (const contrastTarget of ["4.5", "7"]) {
      const source = Object.freeze({...palettes.palette(name), name, contrastTarget,
        font:"Serif", customCSS:"body { color: blue; }", layers:{custom:{on:true}}});
      const copy = match(source, checks, palettes);
      assert.notEqual(palettes.luminance(copy.bg) < .18, palettes.luminance(source.bg) < .18);
      for (const [,fg,bg] of checks) assert.ok(palettes.ratio(copy[fg],copy[bg]) >= +contrastTarget);
      for (const key of ["font","customCSS","layers"]) assert.deepEqual(copy[key],source[key]);
      for (const key in palettes.palette(name)) assert.match(copy[key], /^#[a-f0-9]{6}$/);
    }
  }
});

test("preview, dismiss, save and reopen without replacing a draft", {
  skip: !process.env.CHROME_BIN && "set CHROME_BIN to run Chromium checks",
}, async t => {
  const browser = await require("playwright-core").chromium.launch({
    executablePath:process.env.CHROME_BIN, timeout:10000,
    args: process.env.CHROME_BIN.includes("vivaldi") ? ["--disable-vivaldi"] : [],
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  await page.route(/^https?:/, route => route.abort());
  await page.goto(pathToFileURL(require.resolve("../builder/index.html")).href);
  await page.click('[data-preset="Dusk"]');
  const draft = () => page.evaluate(() => localStorage.getItem("sn-builder-v3:draft"));
  const original = await draft();
  assert.ok(original);
  await page.click("#match-create");
  await page.keyboard.press("Escape");
  assert.equal(await page.innerText("#saved-count"), "0");
  for (const [index, appearance] of ["light","dark"].entries()) {
    if (index) {
      await page.setViewportSize({width:360,height:720});
      await page.uncheck("#auto-save", {force:true});
    }
    assert.equal(await page.innerText("#match-create"), "Create " + appearance + " version");
    await page.click("#match-create");
    assert.match(await page.innerText("#match-score"), /^7 of 7/);
    assert.ok(await page.locator("#match-dialog").evaluate(d => d.scrollWidth <= d.clientWidth));
    await page.fill("#match-name", "My " + appearance);
    await page.click("#match-save");
    assert.equal(await draft(), index ? null : original);
    assert.equal(await page.innerText("#saved-count"), String(index + 1));
    await page.click("#show-saved");
    await page.click('[aria-label="Open My ' + appearance + '"]');
    assert.equal(await page.inputValue("#theme-name"), "My " + appearance);
  }
});

test("paired edits, saved copies, reload, CSS archive and project import", {
  skip: !process.env.CHROME_BIN && "set CHROME_BIN to run Chromium checks",
}, async t => {
  const browser = await require("playwright-core").chromium.launch({
    executablePath:process.env.CHROME_BIN, timeout:10000,
    args: process.env.CHROME_BIN.includes("vivaldi") ? ["--disable-vivaldi"] : [],
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route(/^https?:/, route => route.abort());
  await page.goto(pathToFileURL(require.resolve("../builder/index.html")).href);
  const tab = name => page.click('[data-panel="' + name + '"]');
  // Inspect the Blob before the browser hands it to the OS download manager.
  const download = async selector => {
    await page.evaluate(() => {
      window.downloaded = null;
      HTMLAnchorElement.prototype.click = async function () {
        if (this.download) window.downloaded = Array.from(new Uint8Array(await (await fetch(this.href)).arrayBuffer()));
      };
    });
    await page.click(selector);
    await page.waitForFunction(() => window.downloaded);
    return Buffer.from(await page.evaluate(() => window.downloaded));
  };
  await page.click("#match-create");
  await page.fill("#match-name", "Dawn");
  await page.click("#pair-create");
  assert.equal(await page.getAttribute("#pair-light", "aria-pressed"), "true");
  const background = () => page.inputValue('[aria-label="Editor hex value"]');
  const light = await background();
  await page.click("#reset-palette");
  assert.equal(await background(), light);
  await page.click('[data-preset="Lagoon"]');
  assert.ok(palettes.luminance(await background()) >= .18);
  await page.click('[data-preset="Dusk"]');
  await tab("custom");
  await page.fill("#custom-css", "body { --sun: gold; }");
  await tab("layers");
  await page.click('[aria-controls="layer-grid"]');
  await page.click("#pair-dark");
  assert.equal(await page.getAttribute('[aria-controls="layer-grid"]', "aria-pressed"), "false");
  await tab("custom");
  assert.equal(await page.inputValue("#custom-css"), "");
  await page.fill("#custom-css", "body { --moon: ivory; }");
  await page.click("#undo");
  assert.equal(await page.inputValue("#custom-css"), "");
  await page.click("#redo");
  await page.reload();
  await tab("project");
  assert.equal(await page.getAttribute("#pair-dark", "aria-pressed"), "true");
  const json = await download("#save-project");
  const project = JSON.parse(json);
  assert.equal(project.pair.other.name, "Dawn");
  assert.equal(project.pair.other.layers.grid.on, true);
  const { unzipSync, strFromU8 } = require("../assets/fflate.js");
  const files = unzipSync(await download("#pair-zip"));
  assert.deepEqual(Object.keys(files).sort(), ["dark.css","light.css","project.json"]);
  assert.deepEqual(JSON.parse(strFromU8(files["project.json"])), project);
  await page.click("#publish");
  const submission = unzipSync(await download("#publish-export"));
  assert.deepEqual(Object.keys(submission).sort(), ["dark.css","light.css"]);
  await page.click("#close-publish");
  for (const mode of ["dark","light"]) {
    assert.deepEqual(submission[mode + ".css"], files[mode + ".css"]);
    await page.click("#pair-" + mode);
    const css = strFromU8(files[mode + ".css"]);
    assert.equal(css, await page.inputValue(".theme-export textarea"));
    assert.equal(css.includes("Dot Grid"), mode === "light");
    assert.equal(css.includes("--sun"), mode === "light");
    assert.equal(css.includes("--moon"), mode === "dark");
  }
  await page.click("#show-saved");
  await page.click("#copy-submit");
  await page.click("#close-saved");
  await tab("colours");
  await page.click("#pair-detach");
  assert.ok(await page.isHidden("#pair-bar"));
  await page.click("#show-saved");
  await page.click("#saved-list button:first-of-type");
  assert.ok(await page.isVisible("#pair-bar"));
  const load = async data => {
    await page.click("#quick-import");
    await page.setInputFiles("#project-file", {name:"pair.json", mimeType:"application/json",buffer:data});
  };
  await load(Buffer.from(JSON.stringify(project.pair.other)));
  await page.waitForSelector("#pair-bar", {state:"hidden"});
  await load(json);
  await page.waitForSelector("#pair-bar");
  assert.equal(await page.getAttribute("#pair-dark", "aria-pressed"), "true");
  await page.setViewportSize({width:320,height:740});
  await page.click("#pair-light");
  assert.equal(await page.inputValue("#custom-css"), "body { --sun: gold; }");
  assert.ok(await page.locator("#pair-bar").evaluate(el => el.scrollWidth <= el.clientWidth));
  project.pair.other.pair = {};
  await load(Buffer.from(JSON.stringify(project)));
  await page.waitForSelector("#import-error:not(:empty)");
  assert.deepEqual(errors, []);
});
