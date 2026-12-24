// Server-only trial adapter. No public route, credentials, or live transport by default.
// One instance represents one search. Never share it between shoppers.
const endpoint = 'https://places.googleapis.com/v1/places';
const countries = ['FR','PT','ES','DE','BE','IT','NL','GB'];
const languages = ['fr','en','de','es','pt'];

export function createSearch({apiKey,transport,language='fr'} = {}) {
  if (!apiKey || typeof transport !== 'function' || !languages.includes(language)) {
    throw new Error('Places search is disabled');
  }
  const sessionToken = crypto.randomUUID();
  let requests = 0, closed = false, choices = new Set();
  async function request(url,mask,body) {
    try {
      const response = await transport(url,{
        method:body ? 'POST' : 'GET', redirect:'error', cache:'no-store',
        signal:AbortSignal.timeout(4500),
        headers:{'X-Goog-Api-Key':apiKey,'X-Goog-FieldMask':mask,'Content-Type':'application/json'},
        body:body ? JSON.stringify(body) : undefined
      });
      if (response.ok) return await response.json();
    } catch { /* Do not propagate provider error bodies or request data. */ }
    throw new Error('Address search unavailable');
  }
  return {
    async suggest(text) {
      if (closed || requests >= 8) return [];
      choices.clear();
      const input = typeof text === 'string' ? text.trim() : '';
      if (input.length < 4 || input.length > 120 || /[@\r\n]/.test(input)) return [];
      const current = ++requests;
      const result = await request(endpoint+':autocomplete',
        'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text',
        {input,sessionToken,languageCode:language,includedRegionCodes:countries.map(c=>c.toLowerCase())});
      if (current !== requests || closed) return [];
      const rows = [];
      for (const {placePrediction:p} of result.suggestions || []) {
        if (!p?.placeId || !p.text?.text || choices.has(p.placeId)) continue;
        choices.add(p.placeId);
        rows.push({id:p.placeId,label:p.text.text});
        if (rows.length === 5) break;
      }
      return rows;
    },
    async select(id) {
      if (closed || !choices.has(id)) throw new Error('Select a current suggestion');
      closed = true;
      choices.clear();
      const params = new URLSearchParams({sessionToken,languageCode:language});
      const data = await request(endpoint+'/'+encodeURIComponent(id)+'?'+params,'postalAddress,addressComponents');
      const address = data.postalAddress || {};
      const component = type => data.addressComponents?.find(c=>c.types?.includes(type))?.longText;
      const country = address.regionCode;
      if (!countries.includes(country)) return null;
      const street = address.addressLines?.filter(Boolean).join(', ');
      const city = component('postal_town') || address.locality || component('locality');
      const postcode = address.postalCode || component('postal_code');
      // Keep the manual fields intact when the selected prediction is incomplete.
      return street && city && postcode ? {street,city,postcode,country} : null;
    }
  };
}
