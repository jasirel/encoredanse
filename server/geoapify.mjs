// Private trial only. This module has no public HTTP route or storefront import.
// The only possible upstream inputs are fixed public landmarks, never user text.
import {validPostcode} from '../commerce/address.js';

const landmarks = new Map([
  ['FR','5 Avenue Anatole France, Paris'],
  ['PT','Rua das Janelas Verdes 59, Lisboa'],
  ['ES','Calle de Alcalá 42, Madrid'],
  ['DE','Platz der Republik 1, Berlin'],
  ['BE','Rue de la Régence 3, Bruxelles'],
  ['IT','Piazza del Colosseo 1, Roma'],
  ['NL','Museumstraat 1, Amsterdam'],
  ['GB','96 Euston Road, London']
]);
export const trialCountries = [...landmarks.keys()];

export function createTrial({apiKey,transport=fetch}={}) {
  if (!apiKey?.trim()) throw new Error('Geoapify trial requires a private key');
  const used = new Set();
  return async country => {
    if (!landmarks.has(country) || used.has(country)) throw new Error('Unsupported or repeated trial');
    used.add(country);
    const expectedNumber = landmarks.get(country).match(/\d+/)[0];
    const url = new URL('https://api-eu.geoapify.com/v1/geocode/autocomplete');
    url.search = new URLSearchParams({text:landmarks.get(country),format:'json',limit:'5',
      filter:'countrycode:'+country.toLowerCase(),apiKey});
    let status;
    try {
      const response = await transport(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
      status = response.status;
      if (!response.ok) throw new Error();
      const {results} = await response.json();
      const rows = new Map();
      for (const result of results) {
        if (result.country_code?.toUpperCase() !== country) continue;
        const {street,housenumber,city,postcode} = result;
        if (!street || String(housenumber) !== expectedNumber || !city || !postcode || !validPostcode(String(postcode),country)) continue;
        const line = ['FR','GB'].includes(country) ? [housenumber,street] : [street,housenumber];
        const address = {street:line.join(' '),city,postcode:String(postcode),country};
        const identity = JSON.stringify(address).normalize('NFC').toLowerCase();
        if (!rows.has(identity)) rows.set(identity,address);
      }
      return {suggestions:results.length,addresses:[...rows.values()].slice(0,5)};
    } catch (error) {
      // Upstream errors can include the full URL and key.
      const reason = error.name === 'TimeoutError' ? ' (timeout)' :
        Number.isInteger(status) ? ' (HTTP '+status+')' : '';
      throw new Error('Geoapify lookup unavailable'+reason);
    }
  };
}
