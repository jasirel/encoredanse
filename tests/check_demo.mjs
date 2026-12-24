// Run with Node 24+. No browser, network or packages needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {validCatalogue,fetchCatalogue} from '../commerce/feed.js';
import {parseAddress,demoMatches} from '../commerce/address.js';

const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const feed = JSON.parse(read('catalogue.json'));
const chapters = new Map(['femme','homme'].map(name => {
  const section = read('index.html').split('data-path="'+name+'" hidden>')[1].split('</section>')[0].split('<div class="strip"')[0];
  return [name,[...section.matchAll(/<a class="portrait"[^>]*><img [^>]*data-src="([^"]+)"/g)].map(m=>m[1])];
}));
assert.ok(validCatalogue(feed,chapters));
for (const mutate of [
  f => f.mode = 'live', f => f.currency = 'USD', f => f.products.pop(),
  f => f.products[0].images.model = 'bad', f => f.products[0].price = '245',
  f => f.products[0].scenes = [99], f => f.products[0].variants[0].inventory = -1,
  f => f.products[0].variants[0].sku = f.products[1].variants[0].sku,
  f => f.products[1].id = f.products[0].id, f => f.products[1].variants = []
]) {
  const invalid = structuredClone(feed);
  mutate(invalid);
  assert.equal(validCatalogue(invalid,chapters),false);
}
for (const response of [
  () => Promise.reject(new Error('offline')), () => new Response('',{status:503}),
  () => new Response('{'), () => Response.json({products:[{}]}),
  () => new Promise(()=>{}), () => ({ok:true,json:()=>new Promise(()=>{})})
]) {
  globalThis.fetch = response;
  await assert.rejects(fetchCatalogue(chapters,25));
}
globalThis.fetch = () => Response.json(feed);
assert.deepEqual(await fetchCatalogue(chapters),feed);

// The DOM-specific catalogue module is the only dependency replaced for the adapter test.
const catalogue = new URL('../commerce/catalogue.js',import.meta.url).href;
registerHooks({load(url,context,next) {
  if (url !== catalogue) return next(url,context);
  return {format:'module',shortCircuit:true,source:`
    export const feed = ${JSON.stringify(feed)};
    export const variants = new Map(feed.products.flatMap(product =>
      product.variants.map(variant => [variant.id,{product,variant}])));
  `};
}});
const requests = [];
globalThis.fetch = (...args) => { requests.push(args); throw Error('Unexpected request'); };
const saved = new Map();
globalThis.sessionStorage = {getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
const {checkout,destinations} = await import('../commerce/checkout.js');
const {feed:active} = await import('../commerce/catalogue.js');
for (const [query,country] of Object.entries({mad:'ES',nw16:'GB','ultima d':'PT',derniere:'FR',tanz:'DE',brux:'BE',roma:'IT',amster:'NL'})) {
  assert.deepEqual(demoMatches(query,destinations).map(row=>row.country),[country]);
}
assert.deepEqual(demoMatches('Paris',['GB']),[]);
assert.deepEqual(demoMatches('test@example.com',destinations),[]);
assert.deepEqual(demoMatches('not a match',destinations),[]);
const address = parseAddress('18 Example Way, London nw16xe, UK',destinations);
assert.deepEqual(address,{street:'18 Example Way',postcode:'NW1 6XE',city:'London',country:'GB'});
const args = {lines:[{variant:feed.products[0].variants[0],quantity:1}],contact:{email:'test@example.com'},
  address:{...address,firstName:'Test',lastName:'Example'},method:'express'};
const receipt = await checkout.submit(args);
assert.equal(receipt.total,263);
assert.equal(receipt.mode,'test');
assert.match(receipt.id,/^ED-[A-F0-9]{8}$/);
assert.deepEqual(checkout.receipt(receipt.id),receipt);
assert.equal(saved.size,1);
assert.doesNotMatch([...saved.values()][0],/Example|London|NW1|email|address|firstName|lastName/i);
active.mode = 'live';
await assert.rejects(checkout.submit(args),/testOnly/);
assert.equal(saved.size,1);
assert.deepEqual(requests,[]);
assert.doesNotMatch(read('commerce/checkout-view.js'),/setupAddress|suggestions\(|fetch\(|sendBeacon|XMLHttpRequest/);
console.log('Feed validation, failure/timeout recovery, UK paste, test-only payment, private receipt and zero order requests passed.');
