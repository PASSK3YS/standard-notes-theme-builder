const engine=process.env.ENGINE || 'chromium'
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
  const browser=await require('playwright-core')[engine].launch(engine==='webkit'?{}:{executablePath:'/usr/bin/google-chrome'})
  const page=await browser.newPage({viewport:{width:1500,height:970},hasTouch:true})
  page.setDefaultTimeout(18000)
  const requests=[]
  page.on('request',r=>{if(/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:8080/'))requests.push(r.url())})
  // Compare with an empty sandbox to distinguish WebKit policy diagnostics
  // emitted at frame creation from errors introduced by the app.
  const baseline=new Set()
  if(engine==='webkit'){
    const control=await browser.newPage()
    control.on('pageerror',e=>baseline.add(e.message))
    await control.goto('http://127.0.0.1:8080/builder-experimental/LICENSE.txt')
    await control.setContent('<iframe sandbox="allow-scripts"></iframe>')
    await control.evaluate(()=>document.querySelector('iframe').srcdoc='<p>Empty sandbox</p>')
    await control.waitForTimeout(750)
    await control.close()
    console.log('Empty sandbox:',[...baseline])
  }
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')console.log('Console:',m.text().slice(0,230))})
  fs.mkdirSync('evidence',{recursive:true})
  try{
    await page.goto('http://127.0.0.1:8080/builder/')
    await page.getByLabel('Accent hex value').fill('#123456')
    await page.waitForFunction(()=>localStorage.getItem('sn-builder-v3:draft')?.includes('#123456'))
    const saved=await page.evaluate(()=>localStorage.getItem('sn-builder-v3:draft'))
    await page.goto('http://127.0.0.1:8080/builder-experimental/')
    await page.locator('[data-preset=Bramble]').click()
    const f=page.frameLocator('#snKC')
    await page.locator('#preview-state:text-is("Ready")').waitFor()
    const row=f.locator('.content-list-item').filter({hasText:'Weekend in Cork'}).first()
    await row.click()
    const stripe=f.locator('.content-list-item.selected').first()
    const colour=()=>stripe.evaluate(e=>getComputedStyle(e).borderLeftColor)
    assert.equal(await colour(),'rgb(255, 155, 199)')
    assert.equal(await f.locator('html').evaluate(()=>self.origin),'null')
    await page.screenshot({path:'evidence/desktop.png'})
    assert.ok((await page.locator('#snKC').boundingBox()).width>1030)
    await page.locator('.trial summary').click()
    assert.equal(await page.locator('.sources a:visible').count(),5)
    for(const width of [1140,1024,981,768,390,320,1140]){
      await page.setViewportSize({width,height:844})
      await page.waitForTimeout(250)
      assert.ok(await page.locator('.trial').evaluate(el=>el.scrollWidth<=el.clientWidth+1), 'Banner overflow at '+width)
      if(width>980){
        assert.ok(await f.locator('html').evaluate(()=>innerWidth>=959))
        assert.ok(await row.isVisible())
      }
    }
    await page.screenshot({path:'evidence/laptop.png'})
    await page.locator('.trial summary').click()
    await page.getByLabel('Accent hex value').fill('#123457')
    await page.waitForTimeout(450)
    assert.equal(await colour(),'rgb(18, 52, 87)')
    await page.click('#compact')
    await page.waitForTimeout(700)
    assert.ok((await page.locator('#snKC').boundingBox()).width<=390)
    await page.screenshot({path:'evidence/phone.png'})
    assert.equal(await page.evaluate(()=>localStorage.getItem('sn-builder-v3:draft')),saved)
    await page.setViewportSize({width:390,height:844})
    await page.reload()
    await page.locator('#preview-state:text-is("Ready")').waitFor()
    const preview=page.locator('#snKC')
    await preview.waitFor()
    const small=await preview.boundingBox()
    assert.ok(small.height>200 && small.width<=390)
    assert.ok(!await page.locator('#mini').isVisible())
    await page.getByLabel('Accent hex value').fill('#13579a')
    await page.waitForTimeout(500)
    assert.equal(await colour(),'rgb(19, 87, 154)')
    await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'))
    await page.locator('.trial summary').tap()
    await page.screenshot({path:'evidence/banner-mobile.png'})
    await page.locator('.trial summary').tap()
    await page.locator('#expand-preview').tap()
    await page.waitForFunction(()=>document.querySelector('#snKC').offsetHeight>400)
    await page.locator('#snKC').waitFor()
    assert.equal(await f.locator('.content-list-item').filter({hasText:'Weekend in Cork'}).count(),1)
    await page.screenshot({path:'evidence/narrow.png'})
    const checkAccounts = async () => {
      assert.equal(await f.getByLabel("Go to account menu").count(),0)
      assert.equal(await f.locator('input[type=email],input[type=password]').count(),0)
      assert.equal(await f.getByText(/^(Sign in|Sign up|Sign up to sync|Create account|Open account menu|Register)$/i).count(),0)
    }
    await checkAccounts()
    await f.getByLabel('Go to preferences').first().press('Enter')
    const blocked = f.getByText('Accounts and sync are disabled in this sample preview.').first()
    await blocked.waitFor()
    await checkAccounts()
    await page.screenshot({path:'evidence/account.png'})
    await page.locator('#expand-preview').tap()
    await page.waitForFunction(()=>document.querySelector('#snKC').offsetHeight<320)
    assert.deepEqual(requests,[])
    const policy=["Permission policy 'Camera' check failed for document with origin ''.",
      "Permission policy 'Microphone' check failed for document with origin ''.",
      'Not allowed to call enumerateDevices.']
    assert.deepEqual(errors.filter(message=>!baseline.has(message)||!policy.includes(message)),[])
  } catch(e) {
    for(const frame of page.frames())console.log(frame.url(),(await frame.locator('body').innerText({timeout:1300}).catch(()=>'' )).slice(0,420))
    await page.screenshot({path:'evidence/error.png'})
    throw e
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
