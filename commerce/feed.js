// Reject an incomplete feed before the bag or editorial links can consume it.
const text = value => typeof value === 'string' && value.trim().length > 0;
const identifier = value => text(value) && /^[a-z0-9-]+$/i.test(value);
function unique(set, value) {
  if (!identifier(value) || set.has(value)) return false;
  set.add(value);
  return true;
}

export function validCatalogue(feed, chapters) {
  if (feed?.mode !== 'test' || feed.merchant_id !== 'encore-danse' || feed.schema_version !== '1.0' ||
      feed.currency !== 'EUR' || !Array.isArray(feed.products) || !feed.products.length) return false;
  const ids = new Set(), slugs = new Set(), variants = new Set(), skus = new Set();
  const remaining = new Set([...chapters].flatMap(([name,images]) => images.map((_,i)=>name+'/'+i)));
  for (const p of feed.products) {
    if (!p || !unique(ids,p.id) || !unique(slugs,p.slug) ||
        p.canonical_url !== 'https://encoredanse.com/?produit='+p.slug ||
        !Number.isFinite(p.price) || p.price <= 0 || p.currency !== feed.currency ||
        ![p.name,p.description,p.colour,p.materials,p.fit,p.care].every(text) ||
        !Array.isArray(p.scenes) || !p.scenes.length || !chapters.has(p.collection) ||
        !Array.isArray(p.variants) || !p.variants.length) return false;
    for (const role of ['editorial','product','model']) {
      const url = p.images?.[role];
      if (!text(url) || !/^https:\/\/encoredanse\.com\/[a-z0-9_/-]+\.(jpg|webp|png)$/i.test(url)) return false;
    }
    for (const index of p.scenes) {
      if (!Number.isInteger(index) || !remaining.delete(p.collection+'/'+index)) return false;
    }
    if (new URL(p.images.editorial).pathname !== chapters.get(p.collection)[p.scenes[0]]) return false;
    const sizes = new Set();
    for (const v of p.variants) {
      if (!v || !unique(variants,v.id) || !unique(skus,v.sku) || !text(v.size) || sizes.has(v.size) ||
          v.colour !== p.colour || !Number.isSafeInteger(v.inventory) || v.inventory < 0) return false;
      sizes.add(v.size);
    }
  }
  return !remaining.size;
}

export async function fetchCatalogue(chapters, timeoutMs = 8000) {
  const controller = new AbortController();
  let timer;
  const deadline = new Promise((_,reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Catalogue timeout'));
    },timeoutMs);
  });
  async function load() {
    const response = await fetch('/catalogue.json',{signal:controller.signal,cache:'no-store'});
    if (!response.ok) throw new Error('Catalogue unavailable');
    const data = await response.json();
    if (!validCatalogue(data,chapters)) throw new Error('Invalid catalogue');
    return data;
  }
  try { return await Promise.race([load(),deadline]); }
  finally { clearTimeout(timer); }
}
