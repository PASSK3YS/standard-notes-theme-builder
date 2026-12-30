const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {runInNewContext} = require('node:vm');
const layers = runInNewContext(fs.readFileSync(require.resolve('../assets/layers.js'),'utf8') + '\nbuilderLayers');
test('layer projects allow legacy drafts and reject invalid controls', () => {
  assert.equal(Object.keys(layers.parse()).length,0);
  for (const [id,,,,min,max,value,,generate] of layers.presets) {
    assert.equal(layers.parse({[id]:{on:true,value}})[id].value,value);
    for (const bad of [min-1,max+1,'10; color:red']) assert.throws(()=>layers.parse({[id]:{on:true,value:bad}}));
    assert.doesNotMatch(generate(value),/undefined|NaN|url\(/);
  }
  assert.throws(()=>layers.parse({custom:{on:true,syntax:'js',code:''}}));
  assert.throws(()=>layers.parse({custom:{on:true,syntax:'css',code:'x'.repeat(12289)}}));
});
test('desktop and phone layer preview, undo, SCSS and CSS downloads', {skip:!process.env.CHROME_BIN},async t=>{
  const {browser,origin}=await serveSite(t);
  await checkBuilder(browser,origin);
});

async function serveSite(t) {
  const {chromium} = require('playwright-core');
  const path = require('node:path');
  const root = path.resolve(__dirname,'..','_site');
  const server = require('node:http').createServer((req,res)=>{
    const file = path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/, '/index.html'));
    if (!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end(); return;
    }
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css'})[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
    args:process.env.CHROME_BIN.includes("vivaldi") ? ["--disable-vivaldi"] : []});
  t.after(()=>browser.close());
  return {browser,origin:'http://127.0.0.1:'+server.address().port};
}

async function checkBuilder(browser,origin) {
  for(const width of [1440,390,320]) {
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
    page.setDefaultTimeout(12000);
    console.log('Testing width',width);
    const errors=[];
    page.on('pageerror',error=>{console.error(error.message); errors.push(error.message)});
    await page.goto(origin+'/builder/');
    const tab=page.locator('[data-panel="layers"]');
    await tab.click();
    const frame=page.frameLocator('#snKC');
    const style=(sel,key)=>frame.locator(sel).evaluate((n,k)=>getComputedStyle(n)[k],key);
    const toggle=id=>page.locator('[aria-controls="layer-'+id+'"]').click();
    assert.equal(await page.locator('.layer-option > button[aria-pressed=true]').count(),0);
    for(const [id] of layers.presets) await toggle(id);
    assert.equal(await style('.content-list-item.selected','borderInlineStartWidth'),'5px');
    assert.equal(await style('.content-list-item.selected','borderRadius'),'12px');
    if(width<500) assert.ok(await frame.locator('#items-column').isVisible());
    await page.click('#undo');
    assert.equal(await page.locator('#layer-markers').isVisible(),false);
    await page.click('#redo');
    await toggle('custom');
    await page.selectOption('#layer-custom select','scss');
    await page.fill('#layer-code','#editor-content { color: $missing; }');
    await page.locator('#layer-custom p').filter({hasText:'SCSS error'}).waitFor();
    assert.ok(await page.isDisabled('#package'));
    await page.fill('#layer-code','$gap: 7px; #editor-content { padding: $gap; }');
    await page.locator('#layer-custom p').filter({hasText:'Compiled locally'}).waitFor();
    assert.equal(await style('#editor-content','paddingTop'),'7px');
    assert.equal(await style('#editor-content','animationName'),'none');
    assert.match(await style('#editor-content','backgroundImage'),/conic-gradient/);
    assert.ok(await frame.locator('#editor-content').isVisible());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'overflow at '+width);
    assert.ok(await page.locator('.switcher').evaluate(e=>e.scrollWidth<=e.clientWidth),'tab overflow at '+width);
    const download=page.waitForEvent('download');
    await page.click('#layer-grid button');
    const css=fs.readFileSync(await (await download).path(),'utf8');
    assert.match(css,/--snt-grid:/);
    assert.doesNotMatch(css,/--snt-aurora:/);
    await page.click('#export');
    const full=await page.inputValue('#project textarea');
    assert.match(full,/padding: 7px/);
    assert.match(full,/--snt-aurora:/);
    await page.reload();
    await tab.click();
    assert.equal(await page.locator('.layer-option > button[aria-pressed=true]').count(),9);
    assert.deepEqual(errors,[]);
    await page.close();
  }
}

test('Spotlight controls preserve the live frame on desktop and mobile', {skip:!process.env.CHROME_BIN}, async t=>{
  const {browser,origin}=await serveSite(t);
  for(const width of [1440,900,390,320]) {
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
    page.setDefaultTimeout(6500);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const mode=width===390||width===900?'dark':'light';
    await page.addInitScript(value=>localStorage.setItem('sn-builder-mode',value),mode);
    const size=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
    for(const id of ['overcast','cypherpunk','standard-notes-obsidian-glass']) {
      console.log('Checking preview',id,width,mode);
      await page.goto(origin+'/preview/'+id+'/');
      const iframe=page.locator('#canvas iframe');
      await iframe.waitFor();
      assert.equal(await page.locator('.theme-info').evaluate(el => el.open), false);
      assert.equal(await page.getAttribute('html','data-theme'),mode);
      assert.equal(await page.getAttribute('#mobile','aria-pressed'),String(width<620));
      assert.ok(await size(),'overflow '+id+' '+width);
      assert.equal(await page.locator('.layer-bar').count(),id==='cypherpunk'?1:0);
      await page.click('#desktop');
      assert.ok(await iframe.evaluate(f=>f.clientWidth>=930));
      const frame=page.frameLocator('iframe');
      await frame.locator('.content-list-item').nth(1).click();
      const title=await frame.locator('#note-title-editor').inputValue();
      assert.ok(title && title!=='Weekend in Cork');
      await page.click('#mobile');
      assert.ok(await iframe.evaluate(f=>f.clientWidth<=390));
      assert.equal(await frame.locator('#note-title-editor').inputValue(),title);
      await page.click('#full');
      await page.locator('#viewer.wide').waitFor();
      await page.click('#full');
      await page.locator('#viewer.wide').waitFor({state:'detached'});
      assert.ok(await size());
      assert.ok(await page.locator('.chips').isHidden());
      await page.click('.theme-info summary');
      assert.ok(await page.locator('.chips').isVisible());
      await page.locator('[data-hex]').first().click();
      await page.locator('#copied:not(:empty)').waitFor();
      await page.click('.theme-info summary');
      assert.ok(await page.locator('.chips').isHidden());
      if(id==='cypherpunk'){
        await page.getByRole('button',{name:'Digital Rain',exact:true}).click();
        await frame.locator('#items-column').waitFor();
        await page.getByRole('button',{name:'Scanlines',exact:true}).click();
        assert.equal(await page.locator('.layer-toggle[aria-pressed=true]').count(),2);
        await page.getByRole('button',{name:'Install Digital Rain'}).click();
        assert.match(await page.inputValue('dialog input'),/rain\/ext.json$/);
        await page.click('dialog .install');
      }
      await page.click('header .install');
      await page.locator('dialog input').waitFor();
      await page.click('dialog .install');
      assert.deepEqual(errors,[]);
    }
    await page.close();
  }
});

test('builder support links, touch targets and saved compact view', {skip:!process.env.CHROME_BIN},async t=>{
  const {browser,origin}=await serveSite(t);
  for(const width of [1440,768,561,560,390,320]) {
    const phone=width<=560;
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/builder/');
    const panel=page.locator('.builder-support');
    const toggle=panel.locator('button');
    const press=()=>phone?toggle.tap():toggle.click();
    assert.deepEqual(await panel.locator('a').evaluateAll(links=>links.map(a=>[a.href,a.target,a.relList.contains('noopener')])),[
      ['https://github.com/PASSK3YS/standard-notes-theme-builder','_blank',true],
      ['https://buymeacoffee.com/passkeys','_blank',true]
    ]);
    async function check(compact) {
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await toggle.getAttribute('aria-expanded'),String(!compact));
      assert.equal(await panel.locator('p').isVisible(),!compact);
      assert.equal(await panel.locator('.star-project span').isVisible(),!compact);
      const ok=await panel.evaluate(el=>{
        const panel=el.getBoundingClientRect();
        const controls=[...el.querySelectorAll('a,button')].map(e=>e.getBoundingClientRect());
        return panel.left>=0 && panel.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+1 &&
          controls.every((r,i)=>r.width>=44 && r.height>=44 && r.left>=panel.left-1 &&
            r.right<=panel.right+1 && Math.abs(r.top-controls[0].top)<1 &&
            (!i || r.left>=controls[i-1].right)) &&
          [...el.querySelectorAll('a svg:first-child')].every(svg=>svg.getBoundingClientRect().width>0);
      });
      assert.ok(ok,'Layout at '+width+'px, compact='+compact);
    }
    await check(false);
    await press();
    await check(true);
    await page.reload();
    await check(true);
    await toggle.press('Enter');
    await check(false);
    await page.locator('header .mode').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await check(false);
    await press();
    await check(true);
    assert.deepEqual(errors,[]);
    console.log(width+'px passed');
    await page.close();
  }
});

test('local copies, draft restoration and deletion on desktop and touch screens', {skip:!process.env.CHROME_BIN},async t=>{
  const {browser,origin}=await serveSite(t);
  for (const width of [1440,768,430,390,360,320]) {
    const phone=width<=430;
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const press=selector=>phone?page.tap(selector):page.click(selector);
    const check=async()=>{
      await page.evaluate(()=>document.fonts.ready);
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('.builder-privacy,.save-bar,.save-toggle,#show-saved,.save-sheet[open],.save-sheet[open] h2,#saved-list li,#save-copy-form,.shelf-links,.shelf-info,#saved-themes header')]
        .filter(n=>n.clientWidth && (n.scrollWidth>n.clientWidth+1 || n.getBoundingClientRect().right>innerWidth+1))
        .map(n=>n.id||n.className||n.tagName));
      assert.deepEqual(overflow,[],'Overflow at '+width+'px: '+overflow);
    };
    await page.goto(origin+'/builder/');
    if(width===390) await press('header .mode');
    assert.ok(await page.isVisible('.builder-privacy'));
    assert.ok(await page.isChecked('#auto-save'));
    await check();
    const title='M'.repeat(64);
    await press('#show-saved');
    assert.ok(await page.isHidden('#clear-saved'));
    assert.match(await page.textContent('#shelf-help'),/one draft/);
    assert.ok(await page.isVisible('#copies-heading'));
    await check();
    const field=await page.locator('#copy-name').boundingBox();
    const save=await page.locator('#save-copy-form button').boundingBox();
    assert.ok(save.height>=44 && field.height>=44);
    if(width<=380) assert.ok(save.y>=field.y+field.height);
    await page.fill('#copy-name',title);
    await press('#save-copy-form button');
    assert.equal(await page.textContent('#saved-list strong'),title);
    await check();
    assert.equal(await page.textContent('#clear-saved'),'Delete all copies');
    await press('.save-sheet #saved-list .remove-copy');
    await check();
    await press('#cancel-delete');
    await press('#saved-list button:first-of-type');
    assert.equal(await page.inputValue('#theme-name'),title);
    await press('#undo');
    assert.notEqual(await page.inputValue('#theme-name'),title);
    await press('#redo');
    await press('#show-saved');
    assert.equal(await page.textContent('#clear-saved'),'Delete draft and copies');
    await check();
    await press('#clear-saved');
    assert.equal(await page.textContent('#confirm-title'),'Delete draft and copies?');
    await press('#cancel-delete');
    await press('#close-saved');
    await page.reload();
    assert.equal(await page.inputValue('#theme-name'),title);
    await press('.save-toggle');
    assert.equal(await page.isChecked('#auto-save'),false);
    await page.reload();
    assert.notEqual(await page.inputValue('#theme-name'),title);
    assert.equal(await page.textContent('#saved-count'),'1');
    await press('#show-saved');
    assert.match(await page.textContent('#shelf-help'),/Auto-save is off/);
    await press('#saved-list .remove-copy');
    await press('#confirm-delete');
    assert.equal(await page.textContent('#saved-count'),'0');
    await press('#close-saved');
    await press('.save-toggle');
    await press('#show-saved');
    assert.equal(await page.textContent('#clear-saved'),'Delete draft');
    await press('#clear-saved');
    await press('#confirm-delete');
    assert.ok(await page.isHidden('#clear-saved'));
    assert.ok(await page.isDisabled('#clear-saved'));
    assert.deepEqual(errors,[]);
    console.log('Saved themes passed at',width);
    await page.close();
  }
});

test('editing confirms the draft in view and restores each setting on reload', {skip:!process.env.CHROME_BIN},async t=>{
  const {browser,origin}=await serveSite(t);
  for (const width of [1440,390,320]) {
    const phone=width<500;
    const page=await browser.newPage({viewport:{width,height:800},isMobile:phone,hasTouch:phone});
    page.setDefaultTimeout(8000);
    const press=s=>phone?page.tap(s):page.click(s);
    const panel=id=>press('[data-panel="'+id+'"]');
    const hex='input[aria-label="Accent hex value"]';
    const feedback=page.locator('#save-feedback');
    async function confirmed() {
      assert.match(await page.textContent('#save-status'),/Draft saved at/);
      assert.equal(await feedback.innerText(),'✓ Draft saved');
      assert.ok(await feedback.evaluate(n=>{
        const r=n.getBoundingClientRect();
        return r.height>0 && r.top>=0 && r.bottom<=innerHeight+1 && r.left>=0 && r.right<=innerWidth+1;
      }),'Visible confirmation at '+width);
    }
    await page.goto(origin+'/builder/');
    await page.fill(hex,'#123abc');
    await confirmed();
    await page.fill(hex,'#123');
    assert.ok(await feedback.isHidden());
    await page.fill(hex,'#123abc');
    await panel('type');
    await page.press('#size','ArrowRight');
    await confirmed();
    await panel('access');
    await page.selectOption('#target','7');
    await confirmed();
    await panel('layers');
    await press('[aria-controls="layer-grid"]');
    await confirmed();
    await panel('custom');
    await page.fill('#custom-css','body { color: teal; }');
    await confirmed();
    await panel('project');
    await page.fill('#theme-name','New design');
    await page.fill('#theme-version','1.2.3');
    await confirmed();
    await page.reload();
    assert.match(await page.textContent('#save-status'),/Draft restored/);
    for(const [selector,value] of [[hex,'#123abc'],['#size','15'],['#target','7'],['#custom-css','body { color: teal; }'],['#theme-name','New design'],['#theme-version','1.2.3']])
      assert.equal(await page.inputValue(selector),value,selector);
    assert.equal(await page.getAttribute('[aria-controls="layer-grid"]','aria-pressed'),'true');
    assert.equal(await page.textContent('#saved-count'),'0');
    await press('.save-toggle');
    await page.fill(hex,'#abcdef');
    assert.ok(await feedback.isHidden());
    assert.match(await page.textContent('#save-status'),/Unsaved edits/);
    console.log('Draft feedback and reload passed at',width);
    await page.close();
  }
});

test('light accent preview keeps contrasting sidebar and readable editor', {skip:!process.env.CHROME_BIN}, async t=>{
  const {browser,origin}=await serveSite(t);
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(8000);
  await page.route('**/themes/standard-blue.css',route=>route.fulfill({contentType:'text/css',
    body:':root{--sn-stylekit-info-color:#ff5733;--navigation-column-background-color:#1c1d1e;--navigation-item-text-color:#f5f5f5}'}));
  await page.goto(origin+'/preview/standard-blue/');
  const frame=page.frameLocator('#canvas iframe');
  await page.locator('#canvas iframe').waitFor();
  const style=(s,k)=>frame.locator(s).evaluate((e,key)=>getComputedStyle(e)[key],k);
  assert.equal(await style('#navigation','backgroundColor'),'rgb(28, 29, 30)');
  assert.equal(await style('#navigation','color'),'rgb(245, 245, 245)');
  assert.equal(await style('#note-text-editor','color'),'rgb(25, 25, 28)');
  assert.equal(await style('.editor','backgroundColor'),'rgb(255, 255, 255)');
  await page.close();
});

test('linked descriptions fit live cards and expanded previews', {skip:!process.env.CHROME_BIN},async t=>{
  const {browser,origin}=await serveSite(t);
  const parts=require('../assets/description.js');
  const themes=require('../themes/catalogue.json').filter(item=>parts(item.description).some(p=>p.href));
  for (const width of [1440,360]) {
    const page=await browser.newPage({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500});
    page.setDefaultTimeout(8000);
    await page.goto(origin+'/directory/');
    await page.waitForSelector('#cards iframe.ready');
    async function verify(section,item) {
      const expected=parts(item.description);
      assert.equal(await section.textContent(),expected.map(p=>p.text).join(''));
      assert.ok(await section.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      const anchors=section.locator('a.description-link');
      assert.deepEqual(await anchors.evaluateAll(nodes=>nodes.map(a=>[a.textContent,a.href,a.target,a.rel])),
        expected.filter(p=>p.href).map(p=>[p.text,p.href,'_blank','noopener noreferrer']));
    }
    for(const item of themes) {
      const card=page.locator('#cards article').filter({has:page.locator('a.preview[href="preview/'+item.id+'/"]')});
      await verify(card.locator('p'),item);
    }
    for(const item of themes) {
      await page.goto(origin+'/preview/'+item.id+'/');
      await page.click('.theme-info summary');
      await verify(page.locator('.unfold section').first().locator('p').first(),item);
      console.log('Verified description',item.id,width);
    }
    await page.close();
  }
});

test('external descriptions require confirmation before opening a new tab', {skip:!process.env.CHROME_BIN},async t=>{
  const {browser,origin}=await serveSite(t);
  for (const width of [1440,390,320]) {
    const phone=width<500;
    const page=await browser.newPage({viewport:{width,height:phone?640:850},isMobile:phone,hasTouch:phone});
    page.setDefaultTimeout(7000);
    const external=[];
    await page.context().route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin===origin) return route.continue();
      external.push(url.href);
      return route.fulfill({contentType:'text/html',body:'<title>Test destination</title>'});
    });
    if(width===390) await page.addInitScript(()=>localStorage.setItem('sn-builder-mode','dark'));
    const press=locator=>phone?locator.tap():locator.click();
    const modal=page.locator('#external-warning');
    const parts=require('../assets/description.js');
    const verified=require('../assets/external-warning.js');
    const linked=require('../themes/catalogue.json').filter(item=>parts(item.description).some(p=>p.href && new URL(p.href).origin!==origin));
    if (!linked.length) { await page.close(); continue; }
    for(const path of ['directory',...linked.slice(-2).map(item=>'preview/'+item.id)]) {
      await page.goto(origin+'/'+path+'/');
      if(path==='directory') await page.waitForSelector('#cards iframe.ready');
      else await press(page.locator('.theme-info summary'));
      const links=page.locator('a.description-link');
      assert.ok(await links.count());
      for(const link of await links.all()) {
        const url=await link.evaluate(a=>a.href);
        if (verified(new URL(url))) {
          const [popup]=await Promise.all([page.waitForEvent('popup'),press(link)]);
          await popup.waitForLoadState();
          assert.equal(popup.url(),url);
          assert.ok(await modal.isHidden());
          await popup.close();
          external.length=0;
          continue;
        }
        await press(link);
        await modal.waitFor();
        assert.equal(await modal.locator('#external-address strong').textContent(),new URL(url).host);
        assert.equal(await modal.locator('#external-address span').textContent(),url);
        assert.match(await modal.locator('#external-install').textContent(),/Installing a theme elsewhere/);
        assert.ok(await modal.evaluate(d=>d.scrollWidth<=d.clientWidth+1 && d.getBoundingClientRect().right<=innerWidth+1));
        assert.ok(await modal.locator('button[autofocus]').evaluate(b=>b===document.activeElement));
        assert.deepEqual(external,[]);
        await press(modal.getByText('Cancel'));
        assert.ok(await modal.isHidden());
        if (!phone) {
          await link.press('Enter');
          await modal.waitFor();
          await page.keyboard.press('Escape');
          await modal.waitFor({state:'hidden'});
          await link.click({button:'middle'});
          await modal.waitFor();
          await modal.getByRole('button',{name:'Close'}).click();
        }
        await press(link);
        const proceed=modal.locator('a');
        assert.equal(await proceed.getAttribute('href'),url);
        assert.equal(await proceed.getAttribute('rel'),'noopener noreferrer');
        assert.deepEqual(external,[]);
        const [popup]=await Promise.all([page.waitForEvent('popup'),press(proceed)]);
        await popup.waitForLoadState();
        assert.equal(popup.url(),url);
        assert.ok(await popup.evaluate(()=>window.opener===null && !document.referrer));
        await popup.close();
        assert.ok(await modal.isHidden());
        assert.equal(external[0],url.split('#')[0]);
        external.length=0;
      }
    }
    console.log('External warning verified',width);
    await page.close();
  }
});

test('verified description links match only the approved HTTPS destinations',()=>{
  const verified=require('../assets/external-warning.js');
  for(const href of ['https://standardnotes.com','https://standardnotes.com/help',
    'https://github.com/standardnotes','https://github.com/StandardNotes/app',
    'https://github.com/PASSK3YS/standard-notes-theme-builder',
    'https://github.com/PASSK3YS/standard-notes-theme-builder/issues/9#top'])
    assert.ok(verified(new URL(href)),href);
  for(const href of ['http://standardnotes.com','https://standardnotes.com.example.org',
    'https://standardnotes.com:444','https://standardnotes.com@example.org',
    'https://github.com/standardnotes-other','https://github.com/PASSK3YS',
    'https://github.com/PASSK3YS/standard-notes-theme-builder-fork',
    'https://github.com/standardnotes/../other','https://github.com/other?next=/standardnotes',
    'https://discordapp.com/channels/123'])
    assert.equal(verified(new URL(href)),false,href);
});

test('exporting an inactive version includes enabled layers in preview order', async () => {
  const items = {custom:{on:true,syntax:"css",code:"p { color: red }"}};
  for (const [id,,,,,,value] of layers.presets) items[id] = {on:true,value};
  const css = await layers.exportCSS(items);
  let position = -1;
  for (const [,name] of layers.presets) {
    const next = css.indexOf("/* " + name + " */");
    assert.ok(next > position);
    position = next;
  }
  assert.ok(css.endsWith("p { color: red }\n"));
  items.custom.on = false;
  assert.ok(!(await layers.exportCSS(items)).includes("color: red"));
});

test('paired SCSS export uses compiled rules and rejects compilation failures', async () => {
  class Worker {
    postMessage(code) {
      queueMicrotask(() => this.onmessage({data: code === "bad" ? {error:"Invalid SCSS"} : {css:"p { color: blue; }"}}));
    }
    terminate() {}
  }
  const api = runInNewContext(fs.readFileSync(require.resolve('../assets/layers.js'),'utf8') + '\nbuilderLayers',
    {Worker, URL, document:{baseURI:"https://example.org/"}, setTimeout, clearTimeout});
  const item = {custom:{on:true,syntax:"scss",code:"$color: blue; p { color: $color; }"}};
  assert.match(await api.exportCSS(item), /color: blue/);
  item.custom.code = "bad";
  await assert.rejects(api.exportCSS(item), /Invalid SCSS/);
});

test('paired directory filters, preview, palette and install links stay in sync', {skip:!process.env.CHROME_BIN},async t=>{
  const {browser,origin}=await serveSite(t);
  for (const width of [1280,320]) {
    const page=await browser.newPage({viewport:{width,height:820}});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(origin+"/directory/");
    const previewHTML=fs.readFileSync(require.resolve('../_site/preview/flexoki/index.html'),'utf8');
    const colours=JSON.parse(previewHTML.match(/data-palettes="([^"]+)"/)[1].replaceAll('&quot;', '"'));
    const card=page.locator('article[data-kind="both"]').filter({hasText:'Flexoki'});
    await card.locator('iframe.ready').waitFor();
    for (const mode of ["dark","light","dark"]) {
      await page.click('[data-filter="'+mode+'"]');
      await card.locator('iframe.ready').waitFor();
      const colour=await card.frameLocator('iframe').locator('body').evaluate(n=>getComputedStyle(n).backgroundColor);
      const expected=await page.evaluate(hex=>{
        const sample=document.createElement('div');
        sample.style.backgroundColor=hex;
        return sample.style.backgroundColor;
      },colours[mode][0].value);
      assert.equal(colour,expected);
      await card.locator('.install').click();
      assert.ok((await page.inputValue('dialog input')).endsWith('ext.'+mode+'.json'));
      await page.click('dialog .install');
    }
    await card.locator('a.preview').click();
    await page.waitForSelector('[data-appearance="dark"][aria-pressed="true"]');
    assert.equal(await page.locator('.layer-bar').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('.theme-info summary');
    for (const mode of ["light","dark"]) {
      const selector='[data-appearance="'+mode+'"]';
      await page.click(selector);
      await page.waitForSelector(selector+'[aria-pressed="true"]');
      assert.equal(new URL(page.url()).searchParams.get('appearance'),mode==="dark"?"dark":null);
      assert.equal(await page.locator('.chips button').first().getAttribute("data-hex"),colours[mode][0].value);
      await page.click('header .install');
      assert.ok((await page.inputValue('dialog input')).endsWith('ext.'+mode+'.json'));
      await page.click('dialog .install');
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

test('homepage palettes and builder steps scroll in order on desktop and mobile', {skip:!process.env.CHROME_BIN}, async t => {
  const {browser, origin} = await serveSite(t);
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({
      viewport: {width, height: width === 320 ? 568 : 844},
      isMobile: width < 500, hasTouch: width < 500,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference'
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/');
    await page.waitForFunction(() => document.querySelectorAll('.hero-deck iframe[title*="preview ·"]').length === 4);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const jump = locator => locator.evaluate(el => el.scrollIntoView({block:'start', behavior:'instant'}));
    const names = ['Porcelain', 'Linen', 'Dusk', 'Lagoon'];
    for (const [i,name] of names.entries()) {
      await jump(page.locator('.hero-stop').nth(i));
      await page.waitForFunction(n => document.querySelector('#palette-name').textContent === n, name);
      const frame = page.locator('.hero-deck iframe').nth(i);
      assert.ok((await frame.getAttribute('title')).startsWith(name + ' preview'));
      assert.equal(await frame.evaluate(el => el.style.getPropertyValue('--depth')), '0');
      assert.ok(await frame.evaluate(el => el.inert && el.contentDocument.body.inert));
      const preview = await frame.evaluate(el => {
        const doc = el.contentDocument;
        const text = doc.querySelector('textarea');
        const root = doc.documentElement;
        return {
          bg: getComputedStyle(root).getPropertyValue('--sn-stylekit-editor-background-color').trim(),
          gutter: root.style.getPropertyValue('--gutter'),
          readOnly: text.readOnly
        };
      });
      assert.equal(preview.bg, await page.evaluate(n => builderPalettes.palette(n).bg, name));
      assert.equal(preview.gutter, width > 980 ? '92px' : '16px');
      assert.ok(preview.readOnly);
    }
    await jump(page.locator('#discover'));
    assert.equal(await page.locator('.cards a:visible').count(), 4);
    for (const i of [0, 1, 2, 1, 0]) {
      await jump(page.locator('.tool-stop').nth(i));
      await page.waitForFunction(index => document.querySelector('.tools-list [aria-current]').id === 'tool-' + index, i);
      assert.equal(await page.locator('.tool-demos .demo:visible').count(), 1);
      assert.equal(await page.locator('.tool-demos .demo:visible').getAttribute('aria-labelledby'), 'tool-' + i);
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
});
