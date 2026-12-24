// Static assets are served directly. Only the address endpoint has a server secret.
import {validPostcode} from '../commerce/address.js';

const countries = ['fr','pt','es','de','be','it','nl','gb'];
const languages = ['fr','pt','es','de','en'];
const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex'};
const json = (body,status=200)=>Response.json(body,{status,headers});
const error = status=>json({unavailable:true},status);
const clean = value=>typeof value==='string' ? value.trim() : '';

export function addresses(results,query) {
  const number = query.match(/(?:^|[\s,])(\d{1,4}[a-z]?)(?=\s|,|$)/i)?.[1];
  const rows = new Map();
  for (const item of results) {
    const code = clean(item?.country_code).toLowerCase();
    if (!countries.includes(code)) continue;
    const country = code.toUpperCase();
    const house = clean(String(item.housenumber ?? ''));
    const street = clean(item.street);
    const city = clean(item.city) || clean(item.town) || clean(item.village);
    const postcode = clean(String(item.postcode ?? ''));
    if (!street || !city || !validPostcode(postcode,country)) continue;
    if (number && !postcode.split(/[ -]/).includes(number) && number.toLowerCase()!==house.toLowerCase()) continue;
    const line = (['FR','GB'].includes(country) ? [house,street] : [street,house]).filter(Boolean).join(' ');
    if (line.length>150 || city.length>80 || postcode.length>12) continue;
    const row = {street:line,city,postcode,country};
    rows.set(JSON.stringify(row).normalize('NFC').toLowerCase(),row);
    if (rows.size===5) break;
  }
  return [...rows.values()];
}

export async function handle(request,env,transport=fetch) {
  const url = new URL(request.url);
  if (url.pathname!=='/api/address' || url.search) return error(404);
  const enabled = !!(env.GEOAPIFY_API_KEY && env.ADDRESS_LIMIT && env.ADDRESS_SEARCH==='enabled');
  if (request.method==='GET') return json({enabled});
  if (request.method!=='POST') return error(405);
  if (!enabled) return error(503);
  if (request.headers.get('Origin')!==url.origin ||
      request.headers.get('Content-Type')!=='application/json') return error(403);
  const size = Number(request.headers.get('Content-Length'));
  if (!Number.isInteger(size) || size<1 || size>768) return error(400);
  let body;
  try { body = await request.json(); } catch { return error(400); }
  const query = clean(body?.query);
  if (query.length<4 || query.length>120 || /[@\p{Cc}]|https?:|\d{8,}/iu.test(query) ||
      !languages.includes(body?.language) || Object.keys(body).length!==2) return error(400);
  try {
    const key = request.headers.get('CF-Connecting-IP');
    if (!key || !(await env.ADDRESS_LIMIT.limit({key})).success) return error(429);
    const upstream = new URL('https://api-eu.geoapify.com/v1/geocode/autocomplete');
    upstream.search = new URLSearchParams({text:query,lang:body.language,format:'json',limit:'10',
      filter:'countrycode:'+countries.join(','),apiKey:env.GEOAPIFY_API_KEY});
    const result = await transport(upstream,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5500)});
    if (!result.ok) return error(result.status===429 ? 429 : 503);
    return json({addresses:addresses((await result.json()).results,query)});
  } catch {
    // Never echo provider URLs, query text or credentials in failures.
    return error(503);
  }
}
export default {fetch(request,env) { return handle(request,env); }};
