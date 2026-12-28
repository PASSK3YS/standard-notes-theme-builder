// Exercise the built directory without modifying public vote totals.
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const ids = require('../_site/themes/vote-ids.json');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome'});
  try {
    for (const width of [1440, 1024, 768, 430, 390, 360, 320]) {
      const touch = width <= 768;
      const page = await browser.newPage({viewport:{width,height:850},isMobile:touch,hasTouch:touch});
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on('pageerror', e=>errors.push(e.message));
      const click = loc => touch ? loc.tap() : loc.click();
      const sort = order => width<=850 ? page.selectOption('#mobile-order',order) : click(page.locator('[data-order='+order+']'));
      const states = Object.fromEntries(ids.map(id=>[id,{total:0,voted:false}]));
      let limited = false;
      await page.route('http://127.0.0.1:8787/**',async route=>{
        const req=route.request();
        const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,PUT,DELETE","Access-Control-Allow-Headers":"X-Voter"};
        if (req.method()==="OPTIONS") return route.fulfill({status:204,headers});
        const id=new URL(req.url()).pathname.split('/').pop();
        if (req.method() !== 'GET') {
          if (limited) return route.fulfill({status:429,headers});
          assert.ok(req.headers()['x-voter']);
          const voted=req.method()==='PUT';
          states[id]={total:Number(voted),voted};
        }
        await route.fulfill({json:states,headers});
      });
      await page.goto('http://127.0.0.1:8080/directory/');
      const coffee=page.getByRole('button',{name:/Upvote Coffee/});
      await coffee.waitFor();
      assert.equal(await page.locator('.upvote:visible').count(),ids.length);
      await click(coffee);
      await page.locator('.upvote[aria-pressed=true]').waitFor();
      await page.reload();
      await page.locator('.upvote[aria-pressed=true]').waitFor();
      await sort('votes');
      if(width===390) {
        await page.setViewportSize({width:960,height:600});
        assert.ok(await page.locator('[data-order=votes][aria-pressed=true]').isVisible());
        await page.setViewportSize({width,height:850});
        assert.equal(await page.inputValue('#mobile-order'),'votes');
      }
      assert.equal(await page.locator('#cards h2').first().innerText(),'Coffee');
      await click(coffee);
      await page.locator('.upvote[aria-pressed=true]').waitFor({state:'hidden'});
      await sort('alpha');
      await click(page.locator('[data-filter=light]'));
      assert.equal(await coffee.isVisible(),false);
      await click(page.locator('[data-filter=all]'));
      await sort('latest');
      assert.equal(await page.locator('.upvote:visible').count(),ids.length);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
        [...document.querySelectorAll('.toolbar button,.upvote')].every(el=>el.getBoundingClientRect().right<=innerWidth && el.scrollWidth<=el.clientWidth+1)));
      limited=true;
      await click(coffee);
      await page.getByText(/Too many votes/).waitFor();
      assert.equal(await coffee.getAttribute('aria-pressed'),'false');
      await page.goto('http://127.0.0.1:8080/privacy/');
      await page.getByText('How do upvotes work?').waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);
      console.log(width+'px passed');
      await page.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
