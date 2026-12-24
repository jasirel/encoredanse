import {locale,t,onLanguage} from './language.js';
import {fetchCatalogue} from './feed.js';

async function loadFeed() {
  const chapters = new Map([...document.querySelectorAll('.strip[data-path]')].map(strip =>
    [strip.dataset.path,[...strip.querySelectorAll('.portrait img')].map(img => img.dataset.src)]));
  const main = document.querySelector('main');
  const recovery = document.querySelector('#recovery');
  const panel = recovery.querySelector('#catalogue-status');
  const heading = panel.querySelector('h1');
  const button = panel.querySelector('button');
  function display(key) {
    main.hidden = true;
    recovery.hidden = panel.hidden = false;
    button.hidden = key === 'loadingCatalogue';
    heading.dataset.i18n = key;
    heading.textContent = t(key);
    document.title = t(key)+' — Encore Danse';
    heading.focus({preventScroll:true});
  }
  onLanguage(() => {
    if (!panel.hidden) document.title = t(heading.dataset.i18n)+' — Encore Danse';
  });
  // Suspend dependent modules, including bag hydration, until a complete feed arrives.
  const loading = setTimeout(()=>display('loadingCatalogue'),500);
  while (true) {
    try {
      const data = await fetchCatalogue(chapters);
      clearTimeout(loading);
      recovery.hidden = panel.hidden = true;
      main.hidden = false;
      return data;
    } catch {
      clearTimeout(loading);
      display('catalogueError');
      await new Promise(resolve => button.addEventListener('click',resolve,{once:true}));
      display('loadingCatalogue');
    }
  }
}
export const feed = await loadFeed();
// Keep the French import feed intact and retain stable references for the bag.
export const products = feed.products.map(product => ({...product}));
let formatPrice;
function localise() {
  // Names and commerce data always come from the French catalogue.
  const translations = t('products');
  products.forEach((product,i) => {
    const original = feed.products[i];
    const copy = translations?.[original.id];
    for (const field of ['colour','description','materials','fit','care']) {
      product[field] = copy?.[field] ?? original[field];
    }
  });
  formatPrice = new Intl.NumberFormat(locale(),{style:'currency',currency:feed.currency,minimumFractionDigits:0});
}
localise();
onLanguage(localise);
export const variants = new Map(products.flatMap(product =>
  product.variants.map(variant => [variant.id, {product, variant}])));
export const asset = url => new URL(url).pathname;
export const linkTo = product => '/' + new URL(product.canonical_url).search;
export const money = value => formatPrice.format(value);
export const thumbnail = (product,role) => '/commerce/thumbs/'+product.id+'-'+role+'.jpg';
