const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const origin='https://preview.invalid';
const headers=Object.fromEntries(fs.readFileSync('dist/_headers','utf8').trim().split('\n').slice(1).map(s=>s.trim().split(': ')));
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
 await Promise.all([[390,696,'fr'],[320,568,'de'],[430,932,'en'],[375,812,'es'],[360,740,'pt']].map(async([width,height,lang])=>{
 const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:lang==='pt'?'reduce':'no-preference'});
 p.setDefaultTimeout(4500);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin) return route.abort();
   const path='dist'+(url.pathname==='/'?'/index.html':url.pathname);
   if(!fs.existsSync(path)) return route.fulfill({status:404});
   return route.fulfill({path,headers});
 });
 await p.addInitScript(lang=>{localStorage.setItem('encore.language',lang);sessionStorage.setItem('encore.opening.v1','panther')},lang);
 const l=s=>p.locator(s).first(),tap=s=>l(s).tap(),shot=async name=>{
 if(process.env.PREVIEW_DIR)await p.screenshot({path:process.env.PREVIEW_DIR+'/'+lang+'-'+name+'.jpg',quality:94});
 };
 await p.goto(origin);
 await tap('.door');
 await l('.story:not([hidden])').waitFor();
 await p.waitForFunction(()=>document.querySelector('.strip:not([hidden]) .portrait img').naturalWidth>0);
 await p.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{}))));
 await shot('story');
 assert.equal(await p.locator('.bar .line:visible').count(),0);
 assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
 assert.equal(await l('.story').evaluate(el=>el.offsetHeight),height*6);
 await tap('.bar .nav-toggle');await shot('menu');
 assert.equal(await p.locator('.bar .line:visible').count(),4);
 await p.keyboard.press('Escape');
 await tap('.portrait');
 await l('.detail[open]').waitFor();
 await p.goBack();await l('.detail[open]').waitFor({state:'hidden'});
 await p.evaluate(h=>window.scrollTo(0,h*4),height);
 await l('.scene:nth-child(5) .portrait img').evaluate(img=>img.decode()).catch(()=>{});
 await shot('chapter');
 await tap('.strip:not([hidden]) .scene:nth-child(5) .portrait');
 await l('.detail[open]').waitFor();
 await p.goBack();await l('.detail[open]').waitFor({state:'hidden'});
 await p.waitForFunction(h=>Math.abs(window.scrollY-h*4)<2,height);
 await tap('.bar .bag-icon');await l('#bag[open]').waitFor();
 await p.keyboard.press('Escape');
 await l('#bag[open]').waitFor({state:'hidden'});
 await tap('.bar .nav-toggle');await tap('.bar .boutique');
 await p.waitForURL(/#collection-femme/);
 await tap('.shop-bar .nav-toggle');await tap('.shop-bar .gender a[href="#collection-homme"]');
 await p.waitForURL(/#collection-homme/);
 await tap('.shop-bar .nav-toggle');await tap('.shop-bar .editorial');
 await p.waitForURL(/#homme/);
 assert.equal(await l('.story').evaluate(el=>el.offsetHeight),height*2);
 assert.deepEqual(errors,[]);console.log(lang,'passed');
 }));
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
