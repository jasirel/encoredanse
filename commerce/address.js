// Local-only parser for complete addresses pasted into the demo checkout.
const postalPatterns = {
  PT:/^\d{4}-\d{3}$/, NL:/^\d{4}\s?[A-Z]{2}$/i, BE:/^\d{4}$/,
  GB:/^(?:[A-Z]{1,2}\d[\dA-Z]?|GIR)\s?\d[A-Z]{2}$/i
};
export function validPostcode(value,country) {
  return (postalPatterns[country] || /^\d{5}$/).test(value.trim());
}
const normalise = text => text.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const names = new Map();
export function parseAddress(text,countries) {
  // Parse only unambiguous full addresses, with an explicit destination.
  const parts = text.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
  if (parts.length < 3) return;
  if (!names.size) {
    for (const code of countries) {
      names.set(code.toLowerCase(),code);
      for (const lang of ['fr','de','en','es','pt','it','nl']) {
        names.set(normalise(new Intl.DisplayNames(lang,{type:'region'}).of(code)),code);
      }
    }
  }
  const destination = normalise(parts.pop());
  const country = /^(uk|u\.k\.|great britain)$/i.test(destination) ? 'GB' : names.get(destination);
  if (!country || !countries.includes(country)) return;
  const pattern = postalPatterns[country] || /^\d{5}$/;
  const end = parts.pop();
  let city, postcode;
  if (pattern.test(end)) {
    postcode = end;
    city = parts.pop();
  } else if (pattern.test(parts.at(-1))) {
    city = end;
    postcode = parts.pop();
  } else {
    // Identify a one- or two-part postcode on either side of the town.
    const words = end.split(/\s+/);
    for (const n of [2,1]) {
      if (words.length <= n) continue;
      const start = words.slice(0,n).join(' ');
      const finish = words.slice(-n).join(' ');
      if (pattern.test(start)) { postcode = start; city = words.slice(n).join(' '); break; }
      if (pattern.test(finish)) { postcode = finish; city = words.slice(0,-n).join(' '); break; }
    }
  }
  const street = parts.join(', ');
  if (!street || !postcode || !city || city.length > 80 || street.length > 150) return;
  if (country === 'GB') postcode = postcode.toUpperCase().replace(/\s/g,'').replace(/(.{3})$/,' $1');
  return {street,postcode,city,country};
}

// Fictional examples only. Repeated streets allow a shopper to distinguish house numbers.
const examples = [
  ['FR','Paris','75001','17 rue de la Dernière Danse','19 rue de la Dernière Danse','24 passage du Minuit'],
  ['PT','Lisboa','1200-001','8 Rua da Última Dança','12 Rua da Última Dança','3 Travessa da Lua Dourada'],
  ['ES','Madrid','28010','21 Calle del Último Baile','23 Calle del Último Baile','8 Pasaje de la Noche Azul'],
  ['DE','Berlin','10115','4 Tanznachtstraße','6 Tanznachtstraße','12 Abendlichtweg'],
  ['BE','Bruxelles','1000','9 rue du Dernier Bal','11 rue du Dernier Bal','5 impasse du Soir'],
  ['IT','Roma','00184','Via dell’Ultimo Ballo 7','Via dell’Ultimo Ballo 9','Vicolo della Luna Blu 3'],
  ['NL','Amsterdam','1012 AB','Laatstedansstraat 12','Laatstedansstraat 14','Avondlichtkade 9'],
  ['GB','London','NW1 6XE','18 Example Way','20 Example Way','7 Last Dance Mews']
].flatMap(([country,city,postcode,...streets]) => streets.map(street=>({street,postcode,city,country})));
export const sampleAddress = examples[0];
const aliases = {PT:'Lisbon Lisbonne Lisabon Lissabon Lisboa',BE:'Brussels Brussel Bruxelles Brüssel Bruselas Bruxelas',
  IT:'Rome Rom Roma', GB:'Londres London Londra',DE:'Berlin Berlim',NL:'Amsterdam Amesterdão'};
const words = text => normalise(text).replace(/ß/g,'ss').split(/[^a-z0-9]+/).filter(Boolean);
export function demoMatches(query,countries) {
  const tokens = words(query);
  if (tokens.join('').length < 2 || query.includes('@')) return [];
  return examples.filter(row => {
    if (!countries.includes(row.country)) return false;
    const keys = words([row.street,row.city,aliases[row.country] || '',row.postcode].join(' '));
    keys.push(words(row.postcode).join(''));
    return tokens.every(token=>keys.some(key=>key.startsWith(token)));
  }).slice(0,5);
}
