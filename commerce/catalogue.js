import {locale,t,onLanguage} from './language.js';
// Feed URLs describe the public merchant. Serve matching assets from the current host in previews.
const response = await fetch('/catalogue.json');
if (!response.ok) throw new Error('Catalogue indisponible');
export const feed = await response.json();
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
