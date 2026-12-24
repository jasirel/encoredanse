// The checkout only consumes {street, postcode, city, country}. Keep the
// occasional-use Photon demo endpoint replaceable by a merchant provider.
const endpoint = 'https://photon.komoot.io/api/';

export async function suggestions(query, countries, signal) {
  const url = new URL(endpoint);
  url.searchParams.set('q',query);
  url.searchParams.set('limit','12');
  for (const country of countries) url.searchParams.append('countrycode',country);
  const response = await fetch(url,{signal, credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'});
  if (!response.ok) throw new Error('lookupError');
  const results = new Map();
  for (const {properties:p} of (await response.json()).features) {
    const {countrycode:country, postcode, city, housenumber:number} = p;
    const street = p.street || (p.type === 'street' && p.name);
    if (!countries.includes(country) || !postcode || !city || !street) continue;
    // A street match without a house number must never silently discard one.
    if (!number && /\d/.test(query)) continue;
    const line = (['FR','GB'].includes(country) ? [number,street] : [street,number]).filter(Boolean).join(' ');
    const address = {street:line,postcode,city,country};
    results.set(JSON.stringify(address),address);
    if (results.size === 5) break;
  }
  return [...results.values()];
}
