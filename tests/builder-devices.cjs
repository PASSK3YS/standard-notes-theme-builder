// Run against the local checkout served by the Pages workflow.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const test = require("node:test");
const { mkdirSync } = require("node:fs");

const profiles = {
  desktop: [chromium, 1440, 960],
  android: [chromium, 412, 915],
  iphone: [webkit, 390, 844],
};
const profile = process.env.PROFILE;
const [engine, width, height] = profiles[profile];
const mobile = profile !== "desktop";

test("Bramble selection and mobile menu on " + profile, async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: {width, height}, isMobile: mobile, hasTouch: mobile,
  });
  page.setDefaultTimeout(10000);
  mkdirSync("screenshots", {recursive:true});
  const capture = name => page.screenshot({path: "screenshots/" + name + ".png"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  try {
    await page.goto("http://127.0.0.1:8080/builder/");
    await page.locator('[data-preset="Bramble"]').click();
    if (mobile) await page.locator("#expand-preview").click();
    const frame = page.frameLocator("iframe#snKC");
    const stripe = frame.locator(".content-list-item.selected").first();
    const style = (loc, key) => loc.evaluate((node, prop) => getComputedStyle(node)[prop], key);
    if (mobile) await frame.locator(".backlist").click();
    await stripe.waitFor();
    assert.equal(await style(stripe,"borderLeftColor"), "rgb(255, 155, 199)");
    assert.ok(parseFloat(await style(stripe,"borderLeftWidth")) > 0);
    await stripe.scrollIntoViewIfNeeded();
    await capture("selection");
    if (mobile) {
      await stripe.click();
      await frame.locator('[aria-controls="editor-options"]').click();
      const menu = frame.locator("#editor-options .overflow-y-auto");
      await menu.waitFor();
      const sheet = await style(menu,"backgroundColor");
      assert.equal(sheet,"rgb(75, 63, 75)");
      assert.equal(await style(menu.locator('[aria-pressed="false"]'),"backgroundColor"),"rgb(41, 27, 41)");
      assert.notEqual(await style(menu.locator('[aria-pressed="true"]'),"backgroundColor"),sheet);
      await capture("menu");
      await frame.locator(".backlist").click();
    }
    const css = page.locator(".theme-export textarea");
    assert.match(await css.inputValue(), /--sn-stylekit-passive-color-5: #4b3f4b;/);
    await page.getByLabel("Accent hex value").fill("#123456");
    assert.equal(await style(stripe,"borderLeftColor"), "rgb(18, 52, 86)");
    assert.match(await css.inputValue(), /--sn-stylekit-info-color: #123456;/);
    assert.deepEqual(errors, []);
  } catch (error) {
    await capture("failure").catch(() => {});
    throw error;
  }
});
