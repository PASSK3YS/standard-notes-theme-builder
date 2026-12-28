const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome'});
 try {
 for(const width of [1440,390,320]){
  const mobile=width<500;
  const page=await b.newPage({viewport:{width,height:800},isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(7000);
  const click=sel=>mobile?page.locator(sel).tap():page.locator(sel).click();
  const base=process.env.DIRECTORY_URL || 'http://127.0.0.1:8080/directory/';
  const states=Object.fromEntries(require('../_site/themes/vote-ids.json').map((id,i)=>[id,{total:i%4,voted:false}]));
  await page.route('http://127.0.0.1:8787/**',r=>r.fulfill({json:states}));
  await page.goto(base);
  await page.waitForSelector('.upvote:visible');
  await click('[data-filter=dark]');
  for(const order of ['alpha','votes']){
   if(width<=850) await page.selectOption('#mobile-order',order);
   else await click('[data-order='+order+']');
   await page.reload();
   const ready=async()=>{
    await page.waitForSelector('[data-filter=dark][aria-pressed=true]');
    await page.waitForSelector('[data-order='+order+'][aria-pressed=true]',{state:'attached'});
    assert.equal(await page.inputValue('#mobile-order'),order);
    await page.waitForSelector('.upvote:visible');
    await page.evaluate(()=>document.fonts.ready);
   };
   await ready();
   for(const back of ['link','browser']){
    const sel='a.preview[href="preview/coffee/"]';
    await page.locator(sel).evaluate(a=>a.scrollIntoView({block:'center'}));
    const y=async()=>Math.round((await page.locator(sel).boundingBox()).y);
    const before=await y();
    await click(sel);
    await page.waitForSelector('a.back');
    if(back==='link') await click('a.back'); else await page.goBack();
    await ready();
    const after=await y();
    console.log(width,order,back,before,after);
    assert.ok(Math.abs(before-after)<5);
   }
  }
  await page.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
