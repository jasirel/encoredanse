import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {createTrial,trialCountries} from '../server/geoapify.mjs';

const codes = {FR:'75001',PT:'1200-001',ES:'28010',DE:'10115',BE:'1000',IT:'00184',NL:'1012 AB',GB:'NW1 6XE'};
assert.deepEqual(trialCountries,Object.keys(codes));
assert.throws(()=>createTrial({}),/private key/);
let calls=0;
const trial=createTrial({apiKey:'mock',transport:async(url,init)=>{
  calls++;
  assert.equal(url.origin,'https://api-eu.geoapify.com');
  assert.equal(url.pathname,'/v1/geocode/autocomplete');
  assert.equal(init.redirect,'error');
  assert.equal(init.cache,'no-store');
  const country_code=url.searchParams.get('filter').split(':')[1];
  const housenumber = url.searchParams.get('text').match(/\d+/)[0];
  const row={street:'Example',housenumber,country_code,city:'Test',postcode:codes[country_code.toUpperCase()]};
  return {ok:true,json:async()=>({results:[row,{...row,street:'EXAMPLE'},{...row,postcode:'bad'},{...row,country_code:'us'},
    {...row,housenumber:'9999'},{...row,housenumber:undefined},{...row,street:'Other'},
    ...(country_code==='de'?[{...row,postcode:'10557'}]:[])]})};
}});
await assert.rejects(trial('private address'),/Unsupported/);
for (const country of trialCountries) {
  const {addresses}=await trial(country);
  assert.equal(addresses.length,country==='DE' ? 3 : 2);
  assert.equal(addresses[0].country,country);
  const number = {GB:96,FR:5,PT:59,ES:42,DE:1,BE:3,IT:1,NL:1}[country];
  assert.equal(addresses[0].street,['GB','FR'].includes(country)?number+' Example':'Example '+number);
  await assert.rejects(trial(country),/repeated/);
}
assert.equal(calls,8);
const failure=createTrial({apiKey:'mock',transport:async url=>{throw Error(String(url))}});
await assert.rejects(failure('PT'),{message:'Geoapify lookup unavailable'});
console.log('Offline checks passed for all eight destinations.');
if (process.argv.includes('--live')) {
  const live=createTrial({apiKey:process.env.GEOAPIFY_API_KEY});
  const subset=process.env.TRIAL_COUNTRIES?.split(',') || trialCountries;
  for (const country of trialCountries.filter(c=>subset.includes(c))) {
    try {
      const {suggestions,addresses}=await live(country);
      console.log(country,suggestions,'suggestions,',addresses.length,'complete addresses');
    } catch (error) {
      console.log(country,error.message);
      process.exitCode=1;
    }
    await delay(500);
  }
  console.log('Powered by Geoapify https://www.geoapify.com/ · © OpenStreetMap contributors https://www.openstreetmap.org/copyright');
}
