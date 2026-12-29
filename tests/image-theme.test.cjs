const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {pathToFileURL} = require("node:url");
const {runInNewContext} = require("node:vm");
const scripts = ["palettes","matching","image-theme"].map(name =>
  readFileSync(require.resolve("../assets/"+name+".js"),"utf8")).join("\n");
const {extractImageColours, imagePalette, builderPalettes} = runInNewContext(scripts +
  "\n({extractImageColours, imagePalette, builderPalettes})");
const checks = [["body","bg"],["fg","bg"],["fg","side"],["fg","sel"],
  ["tone","bg"],["muted","bg"],["muted","side"]].map(pair => ["", ...pair]);

test("sampling ignores invisible pixels and weights partially transparent colours", () => {
  assert.equal(extractImageColours([0,0,0,0]).length,0);
  const pixels = [0,0,0,0, 255,0,0,80, 25,40,60,255, 255,0,0,80];
  const result = extractImageColours(pixels);
  assert.deepEqual(Array.from(result, c=>c.hex),["#19283c","#ff0000"]);
  assert.equal(extractImageColours([255,255,255,255])[0].hex, "#ffffff");
});

test("generated colour patches respect the text contrast target in both modes", () => {
  const samples = [[0,0,0,255],[255,255,255,255],[240,45,55,255, 30,66,99,255, 255,220,75,255],
    Array.from({length:4096}, (_,i) => (i*73 + (i>>4)) % 256)];
  for (const pixels of samples) {
    const colours=extractImageColours(pixels);
    assert.ok(colours.length>0 && colours.length<=6);
    for (const {hex} of colours) for (const dark of [false,true]) for (const target of ["4.5","7"]) {
      const patch=imagePalette(colours,hex,dark,target,checks,builderPalettes);
      assert.deepEqual(Object.keys(patch).sort(),Object.keys(builderPalettes.palette("Dusk")).sort());
      for (const value of Object.values(patch)) assert.match(value,/^#[a-f0-9]{6}$/);
      assert.equal(builderPalettes.luminance(patch.bg)<.18,dark);
      if (builderPalettes.ratio(hex,patch.bg)>=+target) assert.equal(patch.tone,hex);
      for (const [,fg,bg] of checks) assert.ok(builderPalettes.ratio(patch[fg],patch[bg])>=Number(target));
    }
  }
});

test("image preview is local, cancellable, undoable and isolated to the edited version", {
  skip: !process.env.CHROME_BIN && "set CHROME_BIN to run Chromium checks",
}, async t => {
  const browser=await require("playwright-core").chromium.launch({executablePath:process.env.CHROME_BIN});
  t.after(()=>browser.close());
  for (const width of [1440,390,320,844]) {
    const phone=width<980;
    const page=await browser.newPage({viewport:{width,height:width===320?568:width===844?390:860},isMobile:phone,hasTouch:phone});
    const press=selector=>phone?page.tap(selector):page.click(selector);
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort()});
    await page.goto(pathToFileURL(require.resolve("../builder/index.html")).href);
    const draft=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("sn-builder-v3:draft")));
    await press('[data-preset="Dusk"]');
    const original=await draft();
    await press("#image-create");
    await page.setInputFiles("#image-file",{name:"broken.png",mimeType:"image/png",buffer:Buffer.from("bad")});
    await page.waitForFunction(()=>document.getElementById("image-error").textContent.includes("Couldn’t"));
    assert.ok(await page.isHidden("#image-result"));
    const buffer=await page.evaluate(()=>{
      const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
      ["#16374b","#33868a","#ebe0ac","#df7941","#bb3932","#8367a2"].forEach((colour,i)=>{
        ctx.fillStyle=colour;ctx.fillRect(i*50,0,50,150);
      });
      return canvas.toDataURL().split(",")[1];
    });
    const file={name:"personal-photo.png",mimeType:"image/png",buffer:Buffer.from(buffer,"base64")};
    await page.setInputFiles("#image-file",file);
    await page.waitForSelector("#image-apply");
    assert.equal(await page.locator("#image-swatches button").count(),6);
    assert.ok(await page.locator("#image-dialog").evaluate(d=>d.scrollWidth<=d.clientWidth));
    assert.ok(await page.locator("#image-apply").evaluate(button=>{
      const rect=button.getBoundingClientRect();
      return rect.bottom <= button.closest("dialog").getBoundingClientRect().bottom;
    }), "Apply action clipped at "+width);
    await press("#image-close");
    assert.deepEqual(await draft(),original);
    await press("#image-create");
    await page.evaluate(data=>{
      const dt=new DataTransfer();
      dt.items.add(new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],"dropped.png",{type:""}));
      document.querySelector("#image-dialog").dispatchEvent(new DragEvent("drop",{dataTransfer:dt}));
    },buffer);
    await press('#image-modes [data-mode="light"]');
    await press('#image-swatches button:last-child');
    assert.match(await page.innerText("#image-score"),/^7 of 7/);
    const tone=await page.innerText("#image-tone");
    await press("#image-apply");
    const changed=await draft();
    assert.equal(changed.tone,tone.toLowerCase());
    assert.ok(builderPalettes.luminance(changed.bg)>=.18);
    assert.deepEqual(Object.keys(changed).sort(),Object.keys(original).sort());
    assert.equal(changed.font,original.font);
    await press("#undo");
    assert.deepEqual(await draft(),original);
    await press("#match-create");
    await press("#pair-create");
    const pair=await draft();
    await press("#image-create");
    await page.setInputFiles("#image-file",file);
    await page.waitForSelector("#image-apply");
    assert.ok(await page.isHidden("#image-modes"));
    await press("#image-apply");
    const edited=await draft();
    assert.deepEqual(edited.pair,pair.pair);
    assert.notEqual(edited.tone,pair.tone);
    assert.doesNotMatch(JSON.stringify(edited),/personal-photo|blob:|data:image/);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});
