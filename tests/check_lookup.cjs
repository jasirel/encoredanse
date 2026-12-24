const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin='http://127.0.0.1:18368';
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
  await Promise.all([['en',390],['fr',1440],['pt',320],['de',820],['es',430]].map(async([lang,width])=>{
    const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<600,isMobile:width<600,reducedMotion:'reduce'});
    p.setDefaultTimeout(5000);
    const l=s=>p.locator(s).first(), click=s=>l(s).click(), queries=[],bad=[];
    p.on('pageerror',e=>bad.push(e.message));
    await p.route('**/*',route=>{
      const r=route.request();
      if (new URL(r.url()).origin!==origin || (r.method()!=='GET' && r.url()!==origin+'/api/address')) {
        bad.push('unexpected request');return route.abort();
      }
      if (r.method()==='POST') queries.push(r.postDataJSON());
      return route.continue();
    });
    await p.addInitScript(lang=>localStorage.setItem('encore.language',lang),lang);
    await p.goto(origin+'/?produit=robe-les-bains');
    await click('.sizes button:nth-child(2)');await click('.add');await click('.checkout-link');await click('.sample-details');
    await click('.places summary');
    const input=l('#places-query');
    await input.fill('test@example.com');await p.waitForTimeout(500);assert.equal(queries.length,0);
    await input.fill('delayed');await p.waitForRequest(r=>r.method()==='POST');
    await input.fill('Euston');await input.fill('Euston Road');
    await l('#places-results [role=option]').waitFor();await p.waitForTimeout(1000);
    assert.equal(await p.locator('#places-results [role=option]').count(),3);
    assert(!(await l('#places-results').innerText()).includes('Old Street'));
    if (process.env.PREVIEW_DIR) {
      await input.evaluate(e=>e.scrollIntoView({block:'center'}));
      await p.screenshot({path:process.env.PREVIEW_DIR+'/lookup'+width+'.jpg',quality:90});
    }
    if (width<600) await p.locator('#places-results [role=option]').nth(1).tap();
    else {await input.press('ArrowDown');await input.press('ArrowDown');await input.press('Enter');}
    for(const [name,value] of Object.entries({street:'96 Euston Road',city:'London',country:'GB',postcode:'NW1 2DB'}))
      assert.equal(await l('[name='+name+']').inputValue(),value);
    assert(await l('#street').evaluate(e=>e===document.activeElement));
    await click('.places summary');
    for(const query of ['nothing','unavailable']) {
      await input.fill(query);await p.waitForResponse(r=>r.url()===origin+'/api/address'&&r.request().method()==='POST');
      await l('#places-status:not(:empty)').waitFor();
      assert(await l('#places-results').isHidden());
    }
    await click('[type=submit]');
    assert(await input.evaluate(e=>e.validity.customError));
    assert(!p.url().includes('confirmation='));
    await l('#street').fill('18 Example Way');await l('[name=city]').fill('London');
    await l('[name=country]').selectOption('GB');await l('[name=postcode]').fill('NW1 6XE');
    await click('[type=submit]');await p.waitForURL(/confirmation=ED-/);
    assert.deepEqual(queries,['delayed','Euston Road','nothing','unavailable'].map(query=>({query,language:lang})));
    assert.deepEqual(bad,[]);
    assert(!/Euston|Example Way/.test(await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))));
    console.log(lang,width,'passed');
  }));
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
