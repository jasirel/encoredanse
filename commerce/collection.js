import {t} from './language.js';
import {products, money, asset, linkTo, thumbnail} from './catalogue.js';

export const shop = document.querySelector('.shop');
export const detail = document.querySelector('.detail');
const guide = document.querySelector('.guide');
const find = selector => detail.querySelector(selector);
const productImage = find('.product-image');
const campaign = find('.campaign-image');
const alternate = find('.alternate');
const miniatures = find('.miniatures');
const chapter = find('.chapter');
const sizes = find('.sizes');
const availability = find('.availability');

function setZoom(zoomed) {
  for (const section of [find('.campaign'), ...find('.details').children]) {
    if (section !== productImage) section.inert = zoomed;
  }
  productImage.setAttribute('aria-pressed',String(zoomed));
  productImage.setAttribute('aria-label',zoomed ? t('reduce') : t('zoom'));
}
productImage.onclick = () => setZoom(productImage.getAttribute('aria-pressed') !== 'true');
find('.guide-link').onclick = () => guide.showModal();
guide.querySelector('.dismiss').onclick = () => guide.close();

function renderSizes(piece) {
  const body = guide.querySelector('tbody');
  body.replaceChildren();
  guide.querySelector('.fit').textContent = piece.fit;
  sizes.replaceChildren();
  availability.textContent = piece.variants.some(v => v.inventory) ? t('select') : t('sold');
  piece.variants.forEach((v,i) => {
    const row = body.insertRow();
    const measurements = piece.collection === 'femme' ? [82,64,90] : [92,76,92];
    for (const value of [v.size,...measurements.map(n => n + i*4)]) row.insertCell().textContent = value;
    const button = document.createElement('button');
    button.textContent = v.size;
    button.dataset.variant = v.id;
    button.disabled = !v.inventory;
    if (button.disabled) button.setAttribute('aria-label',v.size + ' · '+t('sold'));
    button.setAttribute('aria-pressed','false');
    button.onclick = () => {
      for (const option of sizes.children) option.setAttribute('aria-pressed',String(option === button));
      availability.textContent = v.inventory === 1 ? t('last') : t('stock').replace('{n}',v.inventory);
    };
    sizes.append(button);
  });
}

function productLink(piece) {
  const link = document.createElement('a');
  link.href = linkTo(piece);
  link.dataset.product = piece.id;
  link.setAttribute('aria-haspopup','dialog');
  return link;
}

export function showPiece(piece, scenes, index, fromShop, translating=false) {
  const selected = translating && sizes.querySelector('[aria-pressed=true]')?.dataset.variant;
  const fullView = campaign.classList.contains('full-length');
  const top = find('.details').scrollTop;
  const scroll = detail.scrollTop;
  const scene = scenes[index];
  const time = scene.querySelector('time').textContent;
  find('#piece-name').textContent = piece.name;
  find('#piece-description').textContent = piece.colour;
  find('#piece-price').textContent = money(piece.price);
  for (const field of ['description','fit','materials','care']) find('.'+field).textContent = piece[field];
  find('.campaign-caption span').textContent = scene.querySelector('h2').textContent;
  find('time').textContent = time;
  setZoom(false);
  productImage.querySelector('img').src = asset(piece.images.product);
  productImage.querySelector('img').alt = piece.name + ' · ' + piece.colour;
  const primary = scenes[piece.scenes[0]].querySelector('.portrait img');
  const samePhoto = piece.images.model === piece.images.editorial;
  let fullLength = translating ? fullView : fromShop || samePhoto || index !== piece.scenes[0];
  function showView() {
    campaign.src = asset(fullLength ? piece.images.model : piece.images.editorial);
    campaign.alt = fullLength ? piece.name + ' · ' + t('length') : primary.alt;
    campaign.classList.toggle('close-up',samePhoto && !fullLength);
    campaign.classList.toggle('full-length',fullLength);
    alternate.textContent = fullLength ? (samePhoto ? t('detail') : t('editorial')) : t('length');
  }
  showView();
  alternate.onclick = () => { fullLength = !fullLength; showView(); };
  renderSizes(piece);
  miniatures.replaceChildren();
  for (const other of products.filter(p => p.collection === piece.collection && p !== piece)) {
    const link = productLink(other);
    link.title = other.name + ' · ' + money(other.price);
    const image = new Image();
    image.src = thumbnail(other,'model');
    image.alt = other.name;
    image.lang = 'fr';
    image.loading = 'lazy';
    link.append(image);
    miniatures.append(link);
  }
  chapter.textContent = t('chapter')+' · ' + time;
  chapter.dataset.index = index;
  chapter.hidden = !fromShop;
  if (translating) {
    if (selected) [...sizes.children].find(button => button.dataset.variant === selected)?.click();
    find('.details').scrollTop = top;
    detail.scrollTop = scroll;
    return;
  }
  detail.querySelectorAll('details').forEach(section => section.open = false);
  if (!detail.open) detail.showModal();
  else find('.dismiss').focus({preventScroll:true});
  find('.details').scrollTop = detail.scrollTop = 0;
}

export function renderShop(category, chapters) {
  const pieces = products.filter(p => p.collection === category);
  document.querySelectorAll('.editorial').forEach(link => link.href = '/#'+category);
  document.querySelectorAll('.boutique').forEach(link => link.href = '/#collection-'+category);
  const name = document.createElement('span');
  name.lang = 'fr';
  name.textContent = t(category);
  shop.querySelector('.edition').replaceChildren(name, '　/　' + String(pieces.length).padStart(2,'0') + ' '+t('pieces'));
  shop.querySelectorAll('.piece').forEach(card => card.remove());
  for (const piece of pieces) {
    for (const index of piece.scenes) {
      const portrait = chapters[index].querySelector('.portrait');
      portrait.setAttribute('aria-label',t('view')+' · ' + piece.name);
      portrait.href = linkTo(piece);
      portrait.dataset.product = piece.id;
      portrait.dataset.index = index;
    }
    const card = productLink(piece);
    card.className = 'piece';
    card.innerHTML = '<span class="pictures"><img class="look" loading="lazy" alt=""><img class="still" loading="lazy" alt=""></span>' +
                     '<span class="piece-label"><span lang="fr"></span><span></span></span>';
    card.querySelector('.look').src = asset(piece.images.model);
    card.querySelector('.still').src = asset(piece.images.editorial);
    if (piece.images.model === piece.images.editorial) card.querySelector('.still').classList.add('close-up');
    const label = card.querySelector('.piece-label');
    label.firstChild.textContent = piece.name;
    label.lastChild.textContent = money(piece.price);
    shop.querySelector('.catalogue').append(card);
  }
}
