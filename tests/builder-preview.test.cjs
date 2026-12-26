// Run with playwright-core available and CHROME_BIN set.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { pathToFileURL } = require("node:url");
const { unzipSync, strFromU8 } = require("../assets/fflate.js");

test("custom CSS is isolated, interactive and preserved on export", {
  skip: !process.env.CHROME_BIN && "set CHROME_BIN to run Chromium checks",
}, async t => {
  const { chromium } = require("playwright-core");
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  const network = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(/^https?:/, route => {
    network.push(route.request().url());
    return route.abort();
  });
  await page.goto(pathToFileURL(require.resolve("../builder/index.html")).href);
  const frame = page.frameLocator("iframe#snKC");
  const field = page.locator("#custom-css");
  const style = (selector, key) => frame.locator(selector).evaluate(
    (node, property) => getComputedStyle(node)[property], key,
  );
  const selected = "#notes-scrollable .content-list-item.selected";
  const css = `
    :root { --highlight: rgb(255, 87, 51); }
    ${selected} { border-inline-start-color: var(--highlight); }
    #navigation .tag.selected { letter-spacing: 3px; }
    #editor-column { background: linear-gradient(red, blue); }
    #blocks-editor h2 { font-size: 28px; }
    [data-popover] > div { border-radius: 14px; }
    @media(max-width: 500px) { #note-title-editor { color: red; } }
    body { background-image: url(https://example.org/never.png); }
    button { text-transform: uppercase; }
    /* </style><script>parent.document.body.remove()</script> */
  `;
  assert.equal(await page.locator(".workbar h1").innerText(), "Theme Builder");
  await page.click("#quick-import");
  await page.fill("#import-code", "not css");
  await page.click("#apply-css");
  assert.ok(await page.locator("#import-error").innerText());
  await page.fill("#import-code", css);
  await page.click("#apply-css");
  assert.equal(await field.inputValue(), css);
  const warning = page.locator("#blocked-preview");
  assert.ok(await warning.isVisible());
  await page.click("#undo");
  assert.equal(await field.inputValue(), "");
  assert.ok(await warning.isHidden());
  await page.click("#redo");
  assert.ok(await warning.isVisible());
  assert.equal(await style(selected, "borderLeftColor"), "rgb(255, 87, 51)");
  assert.equal(await style(".tag.selected", "letterSpacing"), "3px");
  assert.match(await style("#editor-column", "backgroundImage"), /gradient/);
  assert.equal(await style(selected, "textTransform"), "uppercase");
  assert.notEqual(await page.locator("#compare").evaluate(e => getComputedStyle(e).textTransform), "uppercase");
  await page.click("#compare");
  assert.ok(await warning.isHidden());
  assert.notEqual(await style(selected, "borderLeftColor"), "rgb(255, 87, 51)");
  await page.click("#compare");
  assert.ok(await warning.isVisible());
  const picker = frame.locator(".editor-picker > button");
  await frame.locator("#note-text-editor").fill("Updated sample\n\nPlans\nLunch");
  await picker.click();
  assert.equal(await style("[data-popover] > div", "borderRadius"), "14px");
  await frame.locator("#editor-options button").last().click();
  assert.equal(await style("#blocks-editor h2:first-of-type", "fontSize"), "28px");
  assert.match(await frame.locator("#blocks-editor").textContent(), /Updated sample/);
  await frame.locator(".content-list-item").nth(1).click();
  assert.match(await frame.locator("#blocks-editor").textContent(), /Standard Notes themes/);
  await picker.click();
  await frame.locator("#editor-options button").first().click();
  assert.match(await frame.locator("#note-text-editor").inputValue(), /Standard Notes themes/);
  await frame.locator(".content-list-item").first().click();
  assert.match(await frame.locator("#note-text-editor").inputValue(), /Updated sample/);
  await page.click("#compact");
  assert.equal(await style("#note-title-editor", "color"), "rgb(255, 0, 0)");
  await page.click("#desktop");
  await page.click("#export");
  await page.fill("#host-url", "https://example.org/demo/");
  const download = page.waitForEvent("download");
  await page.click("#package");
  const files = unzipSync(readFileSync(await (await download).path()));
  assert.ok(strFromU8(files["theme.css"]).includes(css));
  assert.deepEqual(unzipSync(files["theme.zip"])["theme.css"], files["theme.css"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("#quick-import");
  const mobileCSS = ":root { --sn-stylekit-editor-background-color: #123456; } #note-title-editor { color: teal }";
  await page.setInputFiles("#css-file", {
    name: "mobile.css", mimeType: "text/css", buffer: Buffer.from(mobileCSS),
  });
  await page.getByText("mobile.css", {exact:true}).waitFor();
  assert.equal(await page.inputValue("#import-code"), mobileCSS);
  await page.click("#apply-css");
  await frame.locator("#note-title-editor").waitFor();
  assert.equal(await style(".editor", "backgroundColor"), "rgb(18, 52, 86)");
  assert.equal(await style("#note-title-editor", "color"), "rgb(0, 128, 128)");
  await field.fill(css);
  assert.ok(await warning.isVisible());
  await page.click("#expand-preview");
  assert.equal(await style("#note-title-editor", "color"), "rgb(255, 0, 0)");
  assert.deepEqual(network, []);
  assert.deepEqual(errors, []);
});

test("collapsed mobile preview follows direct edits, undo and comparison", {
  skip: !process.env.CHROME_BIN && "set CHROME_BIN to run Chromium checks",
}, async t => {
  const { chromium } = require("playwright-core");
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(require.resolve("../builder/index.html")).href);
  const mini = page.locator("#mini");
  const accent = mini.locator('[data-pick="tone"]');
  const colour = () => accent.evaluate(node => getComputedStyle(node).color);
  await page.getByLabel("Accent hex value").waitFor();
  const original = await colour();
  await page.getByLabel("Accent hex value").fill("#123456");
  assert.equal(await colour(), "rgb(18, 52, 86)");
  await page.click("#compare");
  assert.equal(await colour(), original);
  await page.click("#compare");
  assert.equal(await colour(), "rgb(18, 52, 86)");
  await page.click("#undo");
  assert.equal(await colour(), original);
  await page.click("#redo");
  assert.equal(await colour(), "rgb(18, 52, 86)");
  await page.click('#palette button:text-is("Editor")');
  await page.getByLabel("Editor hex value").fill("#abcdef");
  assert.equal(await mini.evaluate(node => getComputedStyle(node).backgroundColor), "rgb(171, 205, 239)");
  await page.click('#palette button:text-is("Success")');
  await page.getByLabel("Success hex value").fill("#128844");
  const success = page.locator('[data-sample="success"]');
  assert.ok(await success.isVisible());
  assert.equal(await success.evaluate(node => getComputedStyle(node).backgroundColor), "rgb(18, 136, 68)");
  assert.equal(await page.getAttribute("#expand-preview", "aria-expanded"), "false");
  assert.ok(await mini.isVisible());
});
