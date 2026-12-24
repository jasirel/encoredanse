// Local-only parser for complete addresses pasted into the demo checkout.
const postalPatterns = {
  PT:/^\d{4}-\d{3}$/, NL:/^\d{4}\s?[A-Z]{2}$/i, BE:/^\d{4}$/,
  GB:/^(?:[A-Z]{1,2}\d[\dA-Z]?|GIR)\s?\d[A-Z]{2}$/i
};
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
