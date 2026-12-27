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
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  t.after(()=>browser.close());
  for(const width of [1440,390,320]) {
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
    page.setDefaultTimeout(12000);
    console.log('Testing width',width);
    const errors=[];
    page.on('pageerror',error=>{console.error(error.message); errors.push(error.message)});
    await page.goto('http://127.0.0.1:'+server.address().port+'/builder/');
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
});
