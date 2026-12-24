import assert from 'node:assert/strict';
import {handle,addresses} from '../server/worker.mjs';
import {demoMatches} from '../commerce/address.js';
import {readFileSync} from 'node:fs';

const origin='https://encoredanse.com';
const url=origin+'/api/address';
const env={GEOAPIFY_API_KEY:'mock-only',ADDRESS_SEARCH:'enabled',ADDRESS_LIMIT:{limit:async()=>({success:true})}};
const input={query:'96 Euston Road',language:'en'};
function post(data=input,host=origin) {
  const body=JSON.stringify(data);
  return new Request(url,{method:'POST',headers:{Origin:host,'Content-Type':'application/json',
    'CF-Connecting-IP':'192.0.2.1','Content-Length':String(Buffer.byteLength(body))},body});
}
const row={country_code:'gb',city:'London',street:'Euston Road',housenumber:'96',postcode:'NW1 2DB'};
let calls=0;
const mock=async (target,init)=>{
  calls++;
  assert.equal(target.origin,'https://api-eu.geoapify.com');
  assert.equal(target.searchParams.get('filter'),'countrycode:fr,pt,es,de,be,it,nl,gb');
  assert.equal(target.searchParams.get('text'),input.query);
  assert.equal(init.redirect,'error');
  return Response.json({results:[row,row,{...row,housenumber:'97'},{...row,country_code:'us'},{...row,postcode:'bad'}]});
};
assert.equal((await handle(new Request(url),{},mock).then(r=>r.json())).enabled,false);
assert.equal((await handle(post(),{},mock)).status,503);
assert.equal((await handle(post(input,'https://example.com'),env,mock)).status,403);
for(const data of [{...input,email:'malformed'},{...input,query:'test@example.com'},{...input,query:'123456789'}, {...input,language:'other'}])
  assert.equal((await handle(post(data),env,mock)).status,400);
assert.equal((await handle(post(),{...env,ADDRESS_LIMIT:{limit:async()=>({success:false})}},mock)).status,429);
assert.equal(calls,0);
const success=await handle(post(),env,mock);
assert.equal(success.headers.get('Cache-Control'),'no-store');
assert.deepEqual(await success.json(),{addresses:[{street:'96 Euston Road',city:'London',postcode:'NW1 2DB',country:'GB'}]});
assert.equal(calls,1);
const failure=await handle(post(),env,async u=>{throw Error(u.href)});
assert.equal(failure.status,503);
assert.deepEqual(await failure.json(),{unavailable:true});
for (const country of ['FR','PT','ES','DE','BE','IT','NL','GB']) {
  const item=demoMatches(({FR:'Paris',PT:'Lisboa',ES:'Madrid',DE:'Berlin',BE:'Bruxelles',IT:'Roma',NL:'Amsterdam',GB:'London'})[country],[country])[0];
  const result=addresses([{...row,country_code:country,postcode:item.postcode,city:item.city}],input.query);
  assert.equal(result[0].country,country);
}
assert(!readFileSync('dist/commerce/address-lookup.js','utf8').includes('GEOAPIFY_API_KEY'));
console.log('Eight countries, filters, key isolation, origin, failure, throttling and no-store passed');
