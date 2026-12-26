const assert = require('node:assert/strict');
const {chromium}=require('playwright-core');
const entries=require('../themes/catalogue.json');
const base=process.env.SITE || 'http://127.0.0.1:8080/';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 try {
 const sitemap=await (await fetch(base+'sitemap.xml')).text();
 assert.equal(sitemap.match(/<loc>/g).length,entries.length+3);
 for(const width of [1440,390,320])for(const javaScriptEnabled of [false,true]){
 const page=await browser.newPage({viewport:{width,height:850},isMobile:width<500,javaScriptEnabled});
 page.setDefaultTimeout(10000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'spotlight/');
 if(javaScriptEnabled)await page.waitForSelector('iframe.ready');
 assert.equal(await page.locator('#cards h2 a').count(),entries.length);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 for(const item of entries){
  const path='preview/'+item.id+'/';
  await page.goto(base+path);
  if(javaScriptEnabled)await page.waitForSelector('iframe:not([hidden])');
  assert.equal(await page.locator('h1').innerText(),item.name);
  assert.ok((await page.title()).includes('Standard Notes'));
  await page.click('.theme-info summary');
  assert.ok((await page.innerText('.theme-info')).includes(item.description));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert.deepEqual(errors,[]);
 console.log('Verified',width,javaScriptEnabled,entries.length);
 await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
