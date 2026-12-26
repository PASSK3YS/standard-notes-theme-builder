const engine=process.argv[2], pw=require('playwright-core'), assert=require('node:assert/strict'),fs=require('fs');
const {unzipSync}=require('../assets/fflate.js');
(async()=>{
const browser=await pw[engine].launch(engine==='chromium'?{executablePath:'/usr/bin/google-chrome'}:{});
let fails=0;
async function check(width,height){
const mobile=width<=980;
const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
const errors=[],results=[];
page.setDefaultTimeout(12000);
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+r.url())});
const press=s=>page.locator(s)[mobile?'tap':'click']();
const info=(...args)=>console.log(width+'x'+height,...args);
async function inspect(label){
 const problems=await page.evaluate(()=>{
 const issues=[];
 if(document.documentElement.scrollWidth>innerWidth+1)issues.push('page overflow '+document.documentElement.scrollWidth);
 for(const el of document.querySelectorAll('button, .workbar, .settings, .stage-bar, .builder-support, dialog[open],.actions,.audit-row,.swatch, .site-header')){
 const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
 const name=el.id||el.className||el.textContent.trim().slice(0,22);
 if(el.scrollWidth>el.clientWidth+2 && getComputedStyle(el).overflowX!=='auto')issues.push(name+' clipped '+el.scrollWidth+'/'+el.clientWidth);
 if(el.closest("#presets"))continue; if(r.left < -1 || r.right>innerWidth+1)issues.push(name+' outside viewport');
 }
 return [...new Set(issues)]
 });if(problems.length)info(label,problems.join(', '));
}
async function step(name,fn){
 try{await fn();results.push(name)}catch(e){fails++;info('FAIL',name,e.message.slice(0,550));await page.keyboard.press('Escape').catch(()=>{})}
}
try{
 await page.goto('https://snthemes.colfer.net/builder/?qa='+Date.now(),{timeout:20000});assert.equal(await page.locator('script[src="assets/builder.js?v=9"]').count(),1);await page.evaluate(()=>document.fonts.ready);
 await page.getByLabel('Accent hex value').waitFor();
 await inspect('initial');
 await step('edit',async()=>{
 const input=page.getByLabel('Accent hex value'),old=await input.inputValue();
 await input.fill('#123456');await press('#compare');assert.equal(await page.getAttribute('#compare','aria-pressed'),'true');await press('#compare');await press('#undo');
 assert.equal(await input.inputValue(),old);await press('#redo');assert.equal((await input.inputValue()).toLowerCase(),'#123456');
 });
 await step('preview',async()=>{
 if(mobile){await press('#expand-preview');await inspect('expanded');await page.locator('#snKC').waitFor();await press('#expand-preview')}
 else {await press('#compact');await press('#desktop')}
 });
 await step('tabs',async()=>{for(const panel of ['type','access','custom','project','colours']){
 await press('[data-panel='+panel+']');await page.locator('#'+panel).waitFor();await inspect(panel)
 }});
 await step('import',async()=>{await press('#quick-import');await inspect('import');await page.fill('#import-code','not css');await press('#apply-css');assert.ok(await page.innerText('#import-error'));await page.fill('#import-code',':root { --sn-stylekit-info-color: #123abc; }');await press('#apply-css');assert.match(await page.inputValue('#custom-css'),/123abc/)});
 await step('support',async()=>{const sel='button[aria-controls="support-description"]';await press(sel);assert.equal(await page.getAttribute(sel,'aria-expanded'),'false');await press(sel);assert.equal(await page.getAttribute(sel,'aria-expanded'),'true')});
 await step('publish dialog',async()=>{await press('#publish');await inspect('publish');await page.locator('#publish-description').fill('Sample');await press('#close-publish')});
 await step('export',async()=>{
 await press('#export');await page.fill('#theme-name','QA Sample');await press('#increase-version');await page.fill('#host-url','https://example.org/demo/');
 const [zip]=await Promise.all([page.waitForEvent('download'),press('#package')]);
 const files=unzipSync(fs.readFileSync(await zip.path()));assert.ok(Object.keys(files).some(k=>k.endsWith('ext.json')));
 const [json]=await Promise.all([page.waitForEvent('download'),press('#save-project')]);const data=fs.readFileSync(await json.path(),'utf8');JSON.parse(data);assert.match(data,/QA Sample/);
 await page.fill('#theme-name','Changed');await press('#load-project');await page.setInputFiles('#project-file',{name:'project.json',mimeType:'application/json',buffer:Buffer.from(data)});await page.waitForFunction(()=>document.querySelector('#theme-name').value==='QA Sample');
 });
 await step('mode',async()=>{await press('.mode');await inspect('mode')});
 await step('presets',async()=>{await press('#presets button:last-child');assert.equal(await page.getAttribute('#presets button:last-child','aria-pressed'),'true')});
 if([1440,390,320].includes(width))await step('warning',async()=>{
 let requests=0;
 await page.route('https://example.org/**',r=>{requests++;return r.abort()});
 await press('#quick-import');
 await page.fill('#import-code','body { background-image: url(https://example.org/never.png); } #note-title-editor { color: rgb(11,22,33) }');
 await press('#apply-css');
 async function state(label,visible=true){
 await page.waitForTimeout(350);
 const color=await page.frameLocator('#snKC').locator('#note-title-editor').evaluate(n=>getComputedStyle(n).color);
 assert.equal(await page.locator('#blocked-preview').isVisible(),visible,label);
 assert.equal(requests,0);
 info(label,'warning visible',await page.locator('#blocked-preview').isVisible(),'requests',requests,'preview',color);
 }
 await state('imported');await press('#undo');await state('undo',false);await press('#redo');await state('redo');
 await page.fill('#custom-css','body { background-image: url(https://example.org/another.png); } #note-title-editor { color: rgb(11,22,33) }');await state('new URL');
 await page.fill('#custom-css','body { background-image: url(https://example.org/another.png); } #note-title-editor { color: rgb(11,22,34) }');await state('colour edit');
 await press('#compare');await state('original',false);await press('#compare');await state('custom');
 await page.fill('#custom-css','/* url(remote.png) */ body{background:url(data:image/png;base64,AA==);filter:url(#local)} p::after{content:"url(example.png)"}');await state('local',false);
 await page.fill('#custom-css','body{background:url("relative.png")}');await state('relative');
 await page.fill('#custom-css','');await state('clear',false);
 });
 info('PASS',results.join(', '),'errors',JSON.stringify(errors));
} catch(e){fails++;info('FAIL setup',e.message)}finally{await page.close()}
}
const sizes=[[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568]];
while(sizes.length)await Promise.all(sizes.splice(0,1).map(s=>check(...s)));
await browser.close();if(fails)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1})
