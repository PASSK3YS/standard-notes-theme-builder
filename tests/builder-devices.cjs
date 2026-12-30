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
  const context = await browser.newContext({
    viewport: {width, height}, isMobile: mobile, hasTouch: mobile,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  mkdirSync("screenshots", {recursive:true});
  const capture = name => page.screenshot({path: "screenshots/" + name + ".png"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  try {
    await page.goto("http://127.0.0.1:8080/builder/");
    await page.locator('[data-preset="Bramble"]').click();
    if (mobile) await page.locator("#expand-preview").tap();
    const frame = page.frameLocator("iframe#snKC");
    const stripe = frame.locator(".content-list-item.selected").first();
    const style = (loc, key) => loc.evaluate((node, prop) => getComputedStyle(node)[prop], key);
    // WebKit coverage is visual only inside the sandbox. Select the two
    // layout states explicitly, without modifying any theme styles.
    async function showList() {
      if (engine === webkit) {
        await frame.locator(".app").evaluate(app => app.classList.add("showlist"));
      } else await frame.locator(".backlist").tap();
    }
    if (mobile) await showList();
    await stripe.waitFor();
    assert.equal(await style(stripe,"borderLeftColor"), "rgb(255, 155, 199)");
    assert.ok(parseFloat(await style(stripe,"borderLeftWidth")) > 0);
    await stripe.scrollIntoViewIfNeeded();
    await capture("selection");
    if (mobile) {
      if (engine === webkit) {
        await frame.locator(".app").evaluate(app => {
          app.classList.remove("showlist");
          app.querySelector("#editor-options").hidden = false;
        });
      } else {
        await stripe.tap();
        await frame.locator('[aria-controls="editor-options"]').tap();
      }
      const menu = frame.locator("#editor-options .overflow-y-auto");
      await menu.waitFor();
      const sheet = await style(menu,"backgroundColor");
      assert.equal(sheet,"rgb(75, 63, 75)");
      assert.equal(await style(menu.locator('[aria-pressed="false"]'),"backgroundColor"),"rgb(41, 27, 41)");
      assert.notEqual(await style(menu.locator('[aria-pressed="true"]'),"backgroundColor"),sheet);
      await capture("menu");
      await showList();
    }
    const css = page.locator(".theme-export textarea");
    assert.match(await css.inputValue(), /--sn-stylekit-passive-color-5: #4b3f4b;/);
    // Exercise the actual generated CSS outside the builder. Reproduce the
    // app's accessory-tint border and passive-5 sheet without preview styles.
    const installed = await context.newPage();
    await installed.setContent(`<meta name="viewport" content="width=device-width">
      <style>
        .border-accessory-tint-2 { border-left: 2px solid blue }
        .bg-passive-5 { background:var(--sn-stylekit-passive-color-5);padding:16px }
        .bg-default { background:var(--sn-stylekit-background-color);color:var(--sn-stylekit-foreground-color);padding:12px }
      </style>
      <div class="bg-passive-5">
        <div class="bg-default content-list-item selected border-accessory-tint-2">Selected note</div>
        <div class="bg-default">Menu option</div>
      </div>`);
    await installed.addStyleTag({content:await css.inputValue()});
    assert.equal(await style(installed.locator(".selected"),"borderLeftColor"), "rgb(255, 155, 199)");
    assert.equal(await style(installed.locator(".bg-passive-5"),"backgroundColor"), "rgb(75, 63, 75)");
    assert.equal(await style(installed.locator(".bg-default").last(),"backgroundColor"), "rgb(41, 27, 41)");
    await installed.screenshot({path:"screenshots/export.png"});
    await installed.close();
    await page.getByLabel("Accent hex value").fill("#123456");
    assert.equal(await style(stripe,"borderLeftColor"), "rgb(18, 52, 86)");
    assert.match(await css.inputValue(), /--sn-stylekit-info-color: #123456;/);
    assert.deepEqual(errors, []);
  } catch (error) {
    console.log(await page.locator("iframe#snKC").evaluate(frame => {
      const doc = frame.contentDocument;
      return [doc.querySelector(".app")?.className, ...[".backlist",".index",".selected",".results .selected",".panes"].map(sel => {
        const el = doc.querySelector(sel);
        if (!el) return sel;
        const {display,visibility} = doc.defaultView.getComputedStyle(el);
        return [sel,display,visibility,el.offsetWidth,el.offsetHeight];
      })];
    }).catch(() => null));
    await capture("failure").catch(() => {});
    throw error;
  }
});

test("hosting instructions and install checks on " + profile, async t => {
  const {readFileSync} = require("node:fs");
  const {unzipSync, strFromU8} = require("../assets/fflate.js");
  const browser = await engine.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport: {width, height}, isMobile: mobile, hasTouch: mobile});
  page.setDefaultTimeout(6000);
  await page.goto("http://127.0.0.1:8080/builder/");
  await page.click('[data-panel="project"]');
  const details = page.locator(".install-steps details");
  assert.equal(await details.evaluate(node => node.open), false);
  await details.locator("summary").click();
  assert.ok(await details.locator("ol").isVisible());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await details.locator("summary").click();

  const host = page.locator("#host-url");
  const check = page.locator("#test-install");
  const folder = "https://example.org/Bramble-Test/";
  const requests = [];
  let mode = "ok", files;
  await page.route("https://example.org/**", async route => {
    const url = route.request().url();
    requests.push(url);
    const file = url.split("/").pop();
    const headers = {"Access-Control-Allow-Origin": "*"};
    if (mode === "missing") return route.fulfill({status:404, headers});
    if (mode === "blocked") return route.abort();
    if (mode === "html") return route.fulfill({headers, contentType:"text/html", body:"<html>"});
    let body = Buffer.from(files[file]);
    if (mode === "wrong" && file === "ext.json")
      body = strFromU8(files[file]).replace("Bramble-Test", "bramble-test");
    if (mode === "badzip" && file === "theme.zip") body = "invalid";
    await route.fulfill({headers, body});
  });
  await host.fill("https://github.com/user/Bramble-Test");
  assert.ok(await check.isDisabled());
  await host.fill(folder.slice(0,-1));
  assert.equal(await page.inputValue("#install-link"), folder + "ext.json");
  const download = page.waitForEvent("download");
  await page.click("#package");
  files = unzipSync(readFileSync(await (await download).path()));
  assert.deepEqual(requests, []);
  async function verify(scenario, expected) {
    mode = scenario;
    await check.click();
    await page.waitForSelector("#test-install:enabled");
    assert.match(await page.textContent("#test-status"), expected);
  }
  await verify("ok", /all three files are reachable/);
  assert.deepEqual(requests, ["ext.json","theme.css","theme.zip"].map(file => folder + file));
  await verify("wrong", /capital letters/);
  await verify("missing", /404/);
  await verify("html", /published folder/);
  await verify("blocked", /CORS/);
  await verify("badzip", /inner ZIP/);
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route(folder + "ext.json", async route => {
    await pending;
    await route.abort().catch(() => {});
  });
  const started = page.waitForRequest(folder + "ext.json");
  await check.click();
  await started;
  await host.fill("https://example.org/Other/");
  release();
  assert.ok(await check.isEnabled());
  assert.equal(await page.textContent("#test-status"), "");
  await host.fill("");
  assert.ok(await check.isDisabled());
  assert.equal(await page.textContent("#test-status"), "");
});
