import assert from 'node:assert/strict';
import {createSearch} from '../server/google-places.mjs';

assert.throws(()=>createSearch(),/disabled/);
const calls = [];
const apiKey = 'test-only';
const predictions = ['a','b','c'].map(placeId=>({placePrediction:{placeId,text:{text:'Test '+placeId}}}));
const postalAddress = {regionCode:'GB',addressLines:['18 Example Way'],postalCode:'NW1 6XE'};
const config = {apiKey,language:'en',transport:async(url,init)=>{
  calls.push({url,init});
  return {ok:true,json:async()=>init.body ? {suggestions:predictions} :
    {postalAddress,addressComponents:[{types:['postal_town'],longText:'London'}]}};
}};
const search = createSearch(config);
for (const value of ['abc','user@example.com','line\nbreak']) assert.deepEqual(await search.suggest(value),[]);
assert.equal(calls.length,0);
assert.equal((await search.suggest('Example')).length,3);
await assert.rejects(search.select('unknown'),/current/);
assert.deepEqual(await search.select('b'),{street:'18 Example Way',country:'GB',city:'London',postcode:'NW1 6XE'});
await assert.rejects(search.select('b'),/current/);
assert.equal(calls.length,2);
const query = JSON.parse(calls[0].init.body);
assert.deepEqual(query.includedRegionCodes,['fr','pt','es','de','be','it','nl','gb']);
assert.equal(new URL(calls[1].url).searchParams.get('sessionToken'),query.sessionToken);
assert.equal(calls[1].init.headers['X-Goog-FieldMask'],'postalAddress,addressComponents');
assert(calls.every(c=>!c.url.includes(apiKey)&&c.init.cache==='no-store'));
const another = createSearch(config);
for (let i=0;i<9;i++) await another.suggest('Example');
assert.equal(calls.length,10);
assert.notEqual(JSON.parse(calls[2].init.body).sessionToken,query.sessionToken);
postalAddress.regionCode='US';
assert.equal(await another.select('a'),null);
const fail = createSearch({apiKey,transport:async()=>{throw Error('private data')}});
await assert.rejects(fail.suggest('Test street'),{message:'Address search unavailable'});
console.log('Offline Places trial passed. No external requests.');
