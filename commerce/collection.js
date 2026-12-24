import {t} from './language.js';
import {products, money, asset, linkTo, thumbnail} from './catalogue.js';
import {selectSize} from './restock-view.js';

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

function showModel(image,piece,slot) {
  const original = asset(piece.images.model);
  image.sizes = slot;
  image.srcset = [480,768].map(w => thumbnail(piece,'model-'+w)+' '+w+'w').concat(original+' 1024w').join(', ');
  image.src = original;
}

export function loadCard(card) {
  const piece = products.find(p => p.id === card.dataset.product);
  const image = card.querySelector('.look');
  if (image.hasAttribute('src')) return;
  const mobile = card.matches(':nth-child(6)') ? '94vw' : '46vw';
  showModel(image,piece,'(max-width:800px) '+mobile+', 31vw');
}

// Keep a single alternate-view control in the same visual and keyboard order.
const portraitLayout = matchMedia('(max-aspect-ratio:1/1)');
function arrangeGallery() {
  const focused = document.activeElement === alternate;
  if (portraitLayout.matches) productImage.before(alternate);
  else find('.campaign-frame').append(alternate);
  // The alternate button moves between the inert campaign and the details grid on rotation.
  alternate.inert = portraitLayout.matches && productImage.getAttribute('aria-pressed') === 'true';
  if (focused) alternate.focus({preventScroll:true});
  labelGarment();
}
function labelGarment() {
  const zoomed = productImage.getAttribute('aria-pressed') === 'true';
  const label = portraitLayout.matches ? t('garmentOnly') + ' · ' + t('zoom') : t('zoom');
  productImage.setAttribute('aria-label',zoomed ? t('reduce') : label);
}
portraitLayout.addEventListener('change',arrangeGallery);
arrangeGallery();

function setZoom(zoomed) {
  for (const section of [find('.campaign'), ...find('.details').children]) {
    if (section !== productImage) section.inert = zoomed;
  }
  productImage.setAttribute('aria-pressed',String(zoomed));
  labelGarment();
  if (zoomed) productImage.querySelector('img').removeAttribute('srcset');
}
productImage.onclick = () => {
  setZoom(productImage.getAttribute('aria-pressed') !== 'true');
  productImage.focus({preventScroll:true});
};
// The router handles Escape by clicking the pressed image. Give the close
// button the same first action in zoom and leave normal dismissal to the router.
find('.dismiss').addEventListener('click', event => {
  if (productImage.getAttribute('aria-pressed') !== 'true') return;
  event.stopImmediatePropagation();
  productImage.click();
}, {capture:true});
find('.guide-link').onclick = () => guide.showModal();
guide.querySelector('.dismiss').onclick = () => guide.close();

function renderSizes(piece) {
  const body = guide.querySelector('tbody');
  body.replaceChildren();
  guide.querySelector('.fit').textContent = piece.fit;
  sizes.replaceChildren();
  selectSize(null);
  availability.textContent = piece.variants.some(v => v.inventory) ? t('select') : t('sold');
  piece.variants.forEach((v,i) => {
    const row = body.insertRow();
    const measurements = piece.collection === 'femme' ? [82,64,90] : [92,76,92];
    for (const value of [v.size,...measurements.map(n => n + i*4)]) row.insertCell().textContent = value;
    const button = document.createElement('button');
    button.textContent = v.size;
    button.dataset.variant = v.id;
    if (!v.inventory) {
      button.className = 'sold-out';
      button.title = t('watch');
      button.setAttribute('aria-label',[v.size,t('sold'),t('watch')].join(' · '));
      button.insertAdjacentHTML('beforeend','<svg aria-hidden="true" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1v1m-5.8 9.5h11.6C12 10 12 8.6 12 6a4 4 0 0 0-8 0c0 2.6 0 4-1.8 5.5ZM6.5 14q1.5 1.5 3 0"/></svg>');
    }
    button.setAttribute('aria-pressed','false');
    button.onclick = () => {
      for (const option of sizes.children) option.setAttribute('aria-pressed',String(option === button));
      selectSize(v);
      if (v.inventory) availability.textContent = v.size+' · '+t('stock');
    };
    sizes.append(button);
  });
}

function cutFor(piece) {
  if (piece.id === 'ed-route') return t('routeCut');
  if (piece.id === 'ed-danse') return t('danseCut');
  if (piece.id === 'ed-costume') return t('suitSizing');
  return '';
}

function productLink(piece) {
  const link = document.createElement('a');
  link.href = linkTo(piece);
  link.dataset.product = piece.id;
  link.setAttribute('aria-haspopup','dialog');
  return link;
}

export function showPiece(piece, scenes, index, fromShop, translating=false) {
  const selected = translating ? sizes.querySelector('[aria-pressed=true]')?.dataset.variant : history.state?.variant;
  const fullView = campaign.classList.contains('full-length');
  const top = find('.details').scrollTop;
  const scroll = detail.scrollTop;
  const scene = scenes[index];
  const time = scene.querySelector('time').textContent;
  find('#piece-name').textContent = piece.name;
  find('#piece-colour').textContent = [piece.colour,cutFor(piece)].filter(Boolean).join(' · ');
  find('#piece-price').textContent = money(piece.price);
  for (const field of ['description','fit','materials','care']) find('.'+field).textContent = piece[field];
  find('.campaign-caption span').textContent = scene.querySelector('h2').textContent;
  find('time').textContent = time;
  setZoom(false);
  const flat = productImage.querySelector('img');
  flat.sizes = '(max-aspect-ratio:1/1) 1px, 35vw';
  flat.srcset = thumbnail(piece,'product')+' 268w, '+asset(piece.images.product)+' 1024w';
  flat.src = asset(piece.images.product);
  flat.alt = piece.name + ' · ' + piece.colour;
  const primary = scenes[piece.scenes[0]].querySelector('.portrait img');
  const samePhoto = piece.images.model === piece.images.editorial;
  let fullLength = translating ? fullView : fromShop || samePhoto || index !== piece.scenes[0];
  function showView() {
    if (fullLength) {
      showModel(campaign,piece,'(max-aspect-ratio:1/1) min(100vw, clamp(160px, 28.67dvh, 394px)), min(55vw, 66.67dvh)');
    } else {
      campaign.src = asset(piece.images.editorial);
      campaign.removeAttribute('srcset');
    }
    campaign.alt = fullLength ? piece.name + ' · ' + t('length') : primary.alt;
    campaign.classList.toggle('close-up',samePhoto && !fullLength);
    campaign.classList.toggle('full-length',fullLength);
    alternate.textContent = fullLength ? (samePhoto ? t('detail') : t('editorial')) : t('length');
  }
  showView();
  alternate.onclick = () => { fullLength = !fullLength; showView(); };
  renderSizes(piece);
  if (selected) [...sizes.children].find(button => button.dataset.variant === selected)?.click();
  else if (piece.variants.every(v => !v.inventory)) sizes.firstElementChild?.click();
  miniatures.replaceChildren();
  // Chapter order carries across midnight, unlike sorting by clock time.
  const related = products.filter(p => p.collection === piece.collection && p !== piece)
    .sort((a,b) => a.scenes[0] - b.scenes[0]);
  find('.more h3').textContent = index === 0 ? t('laterEvening') : t('more');
  for (const other of related) {
    const link = productLink(other);
    link.title = other.name + ' · ' + money(other.price);
    const image = new Image();
    image.fetchPriority = 'low';
    image.loading = 'lazy';
    showModel(image,other,'(max-aspect-ratio:1/1) 44vw, 19vw');
    image.alt = '';
    const name = document.createElement('span');
    name.lang = 'fr';
    name.textContent = other.name;
    const price = document.createElement('span');
    price.textContent = money(other.price);
    const when = document.createElement('time');
    when.textContent = scenes[other.scenes[0]].querySelector('time').textContent;
    const caption = document.createElement('span');
    caption.className = 'recommendation-meta';
    caption.append(price,when);
    link.append(image,name,caption);
    miniatures.append(link);
  }
  chapter.textContent = t('chapter')+' · ' + time;
  chapter.dataset.index = index;
  chapter.hidden = !fromShop;
  if (translating) {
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
    // Alternate campaign images are only needed on hover-capable devices.
    const still = card.querySelector('.still');
    card.addEventListener('pointerenter',event => {
      if (event.pointerType === 'touch' || still.hasAttribute('src')) return;
      still.onload = () => still.classList.add('ready');
      still.src = asset(piece.images.editorial);
    });
    if (piece.images.model === piece.images.editorial) card.querySelector('.still').classList.add('close-up');
    const label = card.querySelector('.piece-label');
    label.firstChild.textContent = piece.name;
    label.lastChild.textContent = money(piece.price);
    const cut = cutFor(piece);
    if (cut) {
      const summary = document.createElement('span');
      summary.className = 'piece-cut';
      summary.textContent = cut;
      card.append(summary);
    }
    shop.querySelector('.catalogue').append(card);
  }
}
