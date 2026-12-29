const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const hosted = require('../themes/catalogue.json');
const themes = require('../scripts/listings.cjs').gallery(hosted,require('../themes/listings.json'));
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome'});
  try {
    for (const width of [1440,1024,768,681,680,430,390,360,320]) {
      const mobile = width <= 768;
      const page = await browser.newPage({viewport:{width,height:900},isMobile:mobile,hasTouch:mobile});
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      const press = selector => mobile ? page.locator(selector).tap() : page.locator(selector).click();
      const sort = order => width<=850 ? page.selectOption('#mobile-order',order) : press('[data-order='+order+']');
      await page.goto((process.env.DIRECTORY_URL || process.env.SPOTLIGHT_URL || 'http://127.0.0.1:8080/directory/')+'?check='+Date.now());
      const root = new URL('../',page.url());
      for (const old of ['spotlight/', 'spotlight.html', 'spotlight/index.html']) {
        const suffix = '?from=test#listing-aqua-light';
        await page.goto(new URL(old+suffix,root).href,{waitUntil:'commit'});
        await page.waitForURL(new URL('directory/'+suffix,root).href);
        assert.equal(await page.locator('h1').innerText(),'Theme Directory');
      }
      await page.waitForSelector('#cards iframe.ready');
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.locator('#cards h2').first().textContent(),themes.at(-1).name);
      for (const kind of ['dark','light','all']) {
        await press('[data-filter="'+kind+'"]');
        for(const order of ['alpha','latest']) {
          await sort(order);
          const list=themes.filter(t=>kind==='all'||t.appearance===kind||t.layers?.some(l=>l.appearance===kind));
          if(order==='latest') list.reverse();
          else list.sort((a,b)=>a.name.localeCompare(b.name,'en-GB',{numeric:true,sensitivity:'base'}));
          assert.deepEqual(await page.locator('#cards article:visible h2').allTextContents(),list.map(t=>t.name));
          assert.equal(await page.locator('#count').innerText(),list.length+' theme'+(list.length===1?'':'s'));
          assert.equal(await page.locator('[data-order][aria-pressed=true]').getAttribute('data-order'),order);
          assert.equal(await page.locator('[data-filter][aria-pressed=true]').getAttribute('data-filter'),kind);
          const first=list.find(t=>!t.listingOnly);
          const query=first.layers?.some(l=>l.appearance===kind)?'?appearance='+kind:'';
          assert.equal(await page.locator('#cards article:visible a.preview').first().getAttribute('href'),'preview/'+first.id+'/'+query);
          const issues=await page.evaluate(()=>{
            const problems=[];
            if(document.documentElement.scrollWidth>innerWidth) problems.push('page overflow');
            const controls=[...document.querySelectorAll('.toolbar button,.mobile-sort select,#count,#theme-search')].map(e=>e.getBoundingClientRect());
            controls.forEach((a,i)=>{
              if(a.left<0 || a.right>innerWidth) problems.push('control clipped');
              for(const b of controls.slice(i+1)) if(a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom) problems.push('controls overlap');
            });
            for(const el of document.querySelectorAll('.toolbar button, #cards article:not([hidden]), .card-actions')) if(el.scrollWidth>el.clientWidth+1) problems.push(el.className+' overflow');
            return problems;
          });
          assert.deepEqual(issues,[],width+'px '+issues);
        }
      }
      await page.waitForFunction(n=>document.querySelectorAll('#cards iframe.ready').length===n,hosted.length);
      const search = page.getByRole('searchbox');
      const results = () => page.locator('#cards article:visible h2').allTextContents();
      await search.fill('  sAnDr  ');
      assert.deepEqual(await results(), ['Aqua Light']);
      await press('[data-filter=dark]');
      assert.equal(await page.innerText('#count'), 'No matches');
      assert.deepEqual(await results(), []);
      await search.fill('standard bl');
      assert.deepEqual(await results(), ['Standard Blue Dark']);
      await press('[data-filter=all]');
      await sort('alpha');
      assert.deepEqual(await results(), ['Standard Blue', 'Standard Blue Dark']);
      await search.clear();
      assert.equal((await results()).length, themes.length);
      await press('.submit');
      assert.ok(await page.locator('#submit-options[open]').isVisible());
      await press('#submit-options button');
      await press('.mode');
      await sort('alpha');
      await page.locator('#cards .install:enabled').first().click();
      assert.ok(await page.locator('dialog[open]').isVisible());
      await page.keyboard.press('Escape');
      await search.fill('coff');
      await page.locator("#cards article:visible a.preview").first().click();
      await press("a.back");
      await page.waitForURL(new URL("directory/",root).href);
      await page.waitForSelector('#cards iframe.ready');
      assert.equal(await search.inputValue(), 'coff');
      assert.deepEqual(await results(), ['Coffee']);
      if (width === 390) {
        await page.route('**/themes/catalogue.json*', route => route.abort());
        await page.reload();
        await page.waitForSelector('#feedback:not(:empty)');
        await search.fill('coffee');
        assert.deepEqual(await results(), ['Coffee']);
        await search.fill('sandra');
        assert.deepEqual(await results(), ['Aqua Light']);
      }
      assert.deepEqual(errors,[]);
      console.log(width+'px passed');
      await page.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
