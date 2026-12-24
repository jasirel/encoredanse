// Run with Playwright and Chrome against a loopback-only release preview.
// Usage: node tests/check_checkout.cjs http://127.0.0.1:8193
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8193');
assert.equal(base.hostname,'127.0.0.1');
const cases = [
  ['FR','Paris','fr',390], ['PT','Lisboa','pt',320], ['ES','Madrid','es',430],
  ['DE','Berlin','de',768], ['BE','Bruxelles','fr',1440], ['IT','Roma','en',375],
  ['NL','Amsterdam','de',1280], ['GB','London','en',390]
];
async function run(browser,[country,city,lang,width],express) {
  const page = await browser.newPage({viewport:{width,height:844},isMobile:width<600,
    hasTouch:width<600,reducedMotion:'reduce',serviceWorkers:'block'});
  const issues = [];
  const at = selector => page.locator(selector).first();
  const field = name => at('#checkout [name='+name+']');
  const click = selector => at(selector).click();
  page.setDefaultTimeout(5500);
  page.on('pageerror',error=>issues.push(error.message));
  page.on('response',response=>{if (response.status()===404 && response.url()===base.origin+'/api/address') return; // Static-only preview.
    if (response.status()>=400) issues.push(response.status());});
  await page.route('**/*',route=>{
    const req = route.request();
    if (new URL(req.url()).origin!==base.origin || req.method()!=='GET' || /example.com|camille|testguest/i.test(req.url())) {
      issues.push('Unexpected request');
      return route.abort();
    }
    if (req.url()===base.origin+'/api/address') return route.fulfill({json:{enabled:false}});
    return route.continue();
  });
  await page.addInitScript(lang=>localStorage.setItem('encore.language',lang),lang);
  try {
    await page.goto(base.origin+'/?produit=robe-les-bains');
    await click('.sizes button:nth-child(2)');
    await click('.add');
    await click('.checkout-link');
    await page.waitForURL(/commande/);
    await page.reload();
    await click('.sample-details');
    const street = field('street');
    await street.fill(city);
    const rows = page.locator('#addresses [role=option]');
    await rows.first().waitFor();
    assert.equal(await rows.count(),3);
    for (const key of ['postcode','city','country']) assert.equal(await field(key).inputValue(),'');
    const index = express ? 2 : 1;
    const label = await rows.nth(index).innerText();
    if (width<600 && !express) await rows.nth(index).tap();
    else {
      for (let i=0;i<=index;i++) await street.press('ArrowDown');
      await street.press('Enter');
    }
    const selected = await street.inputValue();
    assert(selected && label.includes(selected) && selected!==city);
    assert.equal(await field('country').inputValue(),country);
    assert.equal(await field('city').inputValue(),city);
    const zip = await field('postcode').inputValue();
    assert(zip && label.includes(zip));
    assert.equal(await page.locator('.shipping small').count(),2);
    if (express) await click('[value=express]');
    const total = express ? 263 : 253;
    assert.equal((await at('.total').innerText()).replace(/\D/g,''),String(total));
    await field('postcode').fill('bad');
    await click('[type=submit]');
    assert(await field('postcode').evaluate(e=>!e.validity.valid && !!e.validationMessage));
    assert.equal(await street.inputValue(),selected);
    await field('postcode').fill(zip);
    if (express) {
      await street.fill('99 Testguest Lane');
      assert(await at('#addresses').isHidden());
      await street.press('Tab');
      await field('city').fill(city);
      await field('postcode').fill(zip);
      await field('country').selectOption(country);
    }
    await click('.edit-bag');
    await click('#bag .dismiss');
    assert.equal(await field('city').inputValue(),city);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await click('[type=submit]');
    await page.waitForURL(/confirmation=ED-/);
    const reference = await at('.reference').innerText();
    await page.reload();
    await at('.confirmation').waitFor();
    assert.equal(await at('.confirmation h1').innerText(),'Voilà!');
    assert(await at('.confirmation [data-i18n=receipt]').isVisible());
    assert(await at('.confirmation [data-i18n=receiptDemo]').isVisible());
    if (width < 800) {
      const blocks = ['.confirmation h1','.reference','.confirmation .notice','.summary','.confirmation .primary'];
      const positions = await Promise.all(blocks.map(async s=>(await at(s).boundingBox()).y));
      assert.deepEqual(positions,[...positions].sort((a,b)=>a-b));
    }
    assert(reference.includes('ED-'));
    assert.equal(await at('.reference').innerText(),reference);
    assert.equal((await at('.total').innerText()).replace(/\D/g,''),String(total));
    const [bag,receipts,storage] = await page.evaluate(()=>[localStorage.getItem('encore.bag.v1'),
      Object.keys(sessionStorage).filter(key=>key.startsWith('encore.test.')),JSON.stringify([localStorage,sessionStorage])]);
    assert.deepEqual(JSON.parse(bag),[]);
    assert.equal(receipts.length,1);
    assert.doesNotMatch(storage,/camille|testguest|example.com|firstName|postcode|street/i);
    assert(!storage.includes(selected));
    assert.deepEqual(issues,[]);
    console.log(country,lang,width,express?'express':'standard',total,'passed');
  } finally { await page.close(); }
}
(async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const express of [false,true]) {
      for (let i=0;i<cases.length;i+=4) await Promise.all(cases.slice(i,i+4).map(row=>run(browser,row,express)));
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
