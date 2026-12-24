import {t,onLanguage} from './language.js';
import {service,footer,pages,showPage} from './pages.js';
import {transaction,showCheckout} from './checkout-view.js?v=demo2';
import {drawer} from './bag-view.js';
import {products} from './catalogue.js';
import {renderShop, showPiece, detail, shop, loadCard} from './collection.js';

const cover = document.querySelector('.cover');
const recovery = document.querySelector('#recovery');
const missing = recovery.querySelector('#missing-piece');
const story = document.querySelector('.story');
const paths = [...story.querySelectorAll('[data-path]')];
const links = [...document.querySelectorAll('.gender a')];
const motion = matchMedia('(min-width: 801px) and (prefers-reduced-motion: no-preference)');
const toggles = [...document.querySelectorAll('.nav-toggle')];
function closeMenus() {
  for (const button of toggles) button.setAttribute('aria-expanded','false');
}
for (const button of toggles) {
  button.onclick = () => {
    const open = button.getAttribute('aria-expanded') === 'true';
    closeMenus();
    button.setAttribute('aria-expanded',String(!open));
  };
}
document.addEventListener('keydown',event => {
  if (event.key !== 'Escape') return;
  const open = toggles.find(b=>b.getAttribute('aria-expanded')==='true');
  if (open) { closeMenus(); open.focus({preventScroll:true}); }
});
document.addEventListener('click',event => {
  if (!event.target.closest('.nav-toggle')) closeMenus();
});
document.addEventListener('focusin',event => {
  for (const button of toggles) {
    if (!button.parentElement.contains(event.target)) button.setAttribute('aria-expanded','false');
  }
});
const frame = story.querySelector('.frame');
const zoomIn = .8, hold = .25, zoomOut = 2.16;
const portraitEnd = zoomIn + hold + zoomOut;
const stride = portraitEnd + .8;
const number = n => String(n).padStart(2,'0');
for (const path of paths) {
  [...path.children].forEach((scene,i) => {
    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = number(i+1) + ' / ' + number(path.childElementCount);
    scene.append(count);
  });
}

let current, position, lastTime, pending, travel, entrance;
let scenes = [];

function loadPhoto(img, priority) {
  if (img.hasAttribute('src')) return;
  img.fetchPriority = priority;
  img.src = img.dataset.src;
}
function loadScene(scene, priority) {
  if (!scene) return;
  loadPhoto(scene.querySelector('.portrait img'),priority);
  for (const img of scene.querySelectorAll(':scope > img')) loadPhoto(img,'low');
}
// Native lazy loading alone also fetches photos behind a modal and sticky frame.
const visiblePhotos = new IntersectionObserver(entries => {
  if (detail.open || !current) return;
  for (const {target,intersectionRatio} of entries) {
    // Fractional scroll rounding can leave a sliver of the last scene above the shop.
    if (intersectionRatio < .01 || !target.isConnected) continue;
    if (target.matches('.piece')) {
      loadCard(target);
      visiblePhotos.unobserve(target);
    } else if (target.parentElement === current) {
      loadScene(target,'high');
      loadScene(target.nextElementSibling,'low');
    }
  }
},{threshold:.01});
function observePhotos() {
  visiblePhotos.disconnect();
  if (detail.open || !current) return;
  for (const scene of scenes) visiblePhotos.observe(scene);
  for (const card of shop.querySelectorAll('.piece')) visiblePhotos.observe(card);
}

// Dissolve inside the selected half of the cover, then frame the first look.
function revealPortrait(start, portrait) {
  const end = portrait.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'entrance';
  layer.dataset.path = current.dataset.path;
  layer.inert = true;
  layer.setAttribute('aria-hidden','true');
  const backdrop = cover.cloneNode(true);
  backdrop.hidden = false;
  const photo = portrait.cloneNode();
  photo.style.objectPosition = getComputedStyle(portrait).objectPosition;
  layer.append(backdrop, photo);
  document.body.append(layer);
  entrance = layer;
  const box = rect => ({
    left: rect.left + 'px', top: rect.top + 'px',
    width: rect.width + 'px', height: rect.height + 'px'
  });
  const timing = {duration:2200,fill:'both'};
  const glide = 'cubic-bezier(.58,0,.24,1)';
  const stacked = matchMedia('(max-aspect-ratio: 3/4)').matches;
  if (current.dataset.path === 'femme') {
    // Let the first face fall into shadow before her profile appears.
    backdrop.querySelector('[href="#femme"]').animate([
      {opacity:1,easing:'ease-in-out'},
      {opacity:0,offset:.21}, {opacity:0}
    ],timing);
    // Let the amber light from the dance floor linger on the silk.
    photo.animate([
      {filter:'sepia(.85) saturate(1.45) brightness(.68)'},
      {filter:'sepia(.45) saturate(1.2) brightness(.93)',offset:.35},
      {filter:'none',offset:.74}, {filter:'none'}
    ],timing);
  }
  // The cover first dissolves to a single portrait. Reveal the real scene
  // only once the traveling image and the underlying portrait coincide.
  backdrop.animate([
    {opacity:1}, {opacity:1,offset:.22,easing:glide},
    {opacity:0,offset:.69}, {opacity:0}
  ],timing);
  const move = photo.animate([
    {...box(start),opacity:0,easing:'ease-in-out'},
    {...box(start),opacity:1,offset:.38,easing:glide},
    ...(stacked ? [{left:'0px',top:'0px',width:'100%',height:'100%',opacity:1,offset:.68,easing:glide}] : []),
    {...box(end),opacity:1,offset:.94},
    {...box(end),opacity:1}
  ],timing);
  layer.animate([
    {opacity:1},{opacity:1,offset:.73,easing:'ease-in-out'}, {opacity:0}
  ],timing);
  move.onfinish = () => { if (entrance === layer) endEntrance(); };
}
function endEntrance() {
  entrance?.remove();
  entrance = null;
}
function ease(x) {
  const t = Math.max(0, Math.min(1,x));
  return t*t*(3-2*t);
}
function schedule() {
  if (motion.matches && current && !pending) pending = requestAnimationFrame(update);
}
function update(now) {
  pending = null;
  if (!current || !motion.matches) return;
  const distance = Math.max(1,story.offsetHeight - frame.offsetHeight);
  frame.style.setProperty('--morning',ease((scrollY-distance)/frame.offsetHeight));
  const fraction = Math.max(0,Math.min(1,scrollY / distance));
  if (entrance && scrollY > 0) endEntrance();
  // Share the slow pullback and glide across both collections.
  const target = fraction * travel;
  if (position == null || Math.abs(target-position) > stride) position = target;
  const dt = lastTime == null ? 16 : now-lastTime;
  position += (target-position)*(1-Math.exp(-dt/95));
  if (Math.abs(target-position) > .0001) {
    lastTime = now;
    schedule();
  } else {
    lastTime = null;
    position = target;
  }
  let offset = 0;
  scenes.forEach((scene,i) => {
    const local = position - i*stride;
    const zoom = ease(local/zoomIn) * ease((portraitEnd-local)/zoomOut);
    scene.style.setProperty('--open',zoom);
    if (i < scenes.length-1) offset += ease((local-portraitEnd+.4)/(stride+.25-portraitEnd+.4));
  });
  current.style.transform = 'translate3d(0,' + (-100*offset) + '%,0)';
  scenes.forEach((scene,i) => { scene.inert = i !== Math.round(offset); });
}
function storyRoute(hash, restore) {
  cancelAnimationFrame(pending);
  pending = position = lastTime = null;
  endEntrance();
  const inShop = hash.startsWith('#collection-');
  const [category, chapter] = hash.replace(/^#(collection-)?/,'').split('/');
  current = paths.find(path => path.dataset.path === category);
  const portrait = current?.querySelector('.portrait img');
  const fromCover = !location.search && !chapter && !inShop && !cover.hidden && motion.matches && portrait?.complete && portrait.naturalWidth;
  const start = fromCover ? cover.querySelector('[href="#' + category + '"]').getBoundingClientRect() : null;
  scenes = current ? [...current.children] : [];
  travel = Math.max(0,scenes.length - 1) * stride + portraitEnd;
  story.style.setProperty('--travel', travel * 100 + 'svh');
  frame.style.removeProperty('--morning');
  cover.hidden = !!current;
  document.documentElement.classList.toggle('show-cover',!current);
  if (!current) {
    // Warm only the two portraits used by the cover dissolves.
    for (const path of paths) loadPhoto(path.querySelector('.portrait img'),'low');
  }
  story.hidden = !current;
  shop.hidden = !current;
  if (current && shop.dataset.category !== category) {
    renderShop(category, scenes);
    shop.dataset.category = category;
  }
  story.dataset.collection = current?.dataset.path || '';
  for (const path of paths) {
    path.hidden = path !== current;
    path.style.removeProperty('transform');
  }
  for (const scene of scenes) {
    scene.style.removeProperty('--open');
    scene.inert = false;
  }
  for (const link of links) {
    if (link.hash === '#' + category || link.hash === '#collection-' + category) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  let top = inShop && current ? shop.offsetTop : 0;
  const index = chapter ? scenes.findIndex(scene => scene.dataset.chapter === chapter) : -1;
  if (index >= 0 && !inShop) {
    top = motion.matches
      ? (index * stride + zoomIn) / travel * (story.offsetHeight - frame.offsetHeight)
      : scenes[index].getBoundingClientRect().top + scrollY;
  }
  window.scrollTo(0,restore ?? top);
  document.title = 'Encore Danse — '+t(current?.dataset.path ?? 'homeTitle');
  if (start) revealPortrait(start, portrait);
  schedule();
}
history.scrollRestoration = 'manual';
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',() => { endEntrance(); schedule(); });
motion.addEventListener('change',route);
window.addEventListener('popstate',route);

function navigate(url, state = {}, replace = false) {
  if (!detail.open) history.replaceState({...history.state, y:scrollY},'');
  if (replace) history.replaceState(state,'',url);
  else history.pushState(state,'',url);
  route();
}
function route() {
  closeMenus();
  visiblePhotos.disconnect();
  drawer.close();
  endEntrance();
  const state = history.state || {};
  const query = new URLSearchParams(location.search);
  const slug = query.get('produit');
  const atCheckout = query.has('commande') || query.has('confirmation');
  const page = query.get('page');
  const atService = !atCheckout && Object.hasOwn(pages,page);
  const piece = products.find(p => p.slug === slug);
  const unknown = !atCheckout && !atService && slug !== null && !piece;
  recovery.hidden = missing.hidden = !unknown;
  document.querySelector('main').hidden = atCheckout || atService || unknown;
  service.hidden = !atService;
  footer.hidden = true;
  document.querySelector('.guide').close();
  document.querySelector('.help-panel').close();
  document.querySelector('link[rel=canonical]').href = 'https://encoredanse.com/';
  if (!transaction.hidden && !atCheckout) transaction.querySelector('form').reset();
  transaction.hidden = !atCheckout;
  if (atService || atCheckout || unknown) {
    cancelAnimationFrame(pending);
    pending = current = null;
  }
  if (unknown) {
    detail.close();
    document.title = t('missingPiece')+' — Encore Danse';
    window.scrollTo(0,0);
    missing.querySelector('h1').focus({preventScroll:true});
    return;
  }
  if (atService) {
    detail.close();
    footer.hidden = false;
    showPage(page,state.y);
    return;
  }
  if (atCheckout) {
    detail.close();
    showCheckout(query.get('confirmation'),navigate);
    return;
  }
  document.querySelector('link[rel=canonical]').href = piece?.canonical_url || 'https://encoredanse.com/';
  if (piece) {
    footer.hidden = false;
    if (current?.dataset.path !== piece.collection) storyRoute('#collection-' + piece.collection);
    document.title = piece.name + ' — Encore Danse';
    showPiece(piece, scenes, state.scene ?? piece.scenes[0], state.fromShop ?? true);
    return;
  }
  if (detail.open) detail.close();
  footer.hidden = false;
  storyRoute(location.hash,state.y);
  footer.hidden = !current;
  observePhotos();
}
function closePiece() {
  if (history.state?.depth) return history.go(-history.state.depth);
  history.replaceState(null,'','/#collection-' + current.dataset.path);
  route();
}
detail.querySelector('.dismiss').onclick = closePiece;
detail.oncancel = event => {
  event.preventDefault();
  const zoom = detail.querySelector('.product-image[aria-pressed=true]');
  if (zoom) zoom.click();
  else closePiece();
};
detail.querySelector('.chapter').onclick = event => {
  const scene = Number(event.currentTarget.dataset.index);
  const y = motion.matches ? (scene*stride + zoomIn)/travel * (story.offsetHeight-frame.offsetHeight)
    : scenes[scene].getBoundingClientRect().top + scrollY;
  navigate('/#'+current.dataset.path,{y});
};
document.addEventListener('click',event => {
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target || link.origin !== location.origin) return;
  if (link.classList.contains('checkout-link') || link.search.startsWith('?page=')) {
    event.preventDefault();
    if (location.href === link.href) drawer.close();
    else navigate(link.href);
  } else if (link.dataset.product) {
    event.preventDefault();
    const fromShop = detail.open ? history.state?.fromShop ?? true : !link.classList.contains('portrait');
    const depth = detail.open ? (history.state?.depth || 0) + 1 : 1;
    navigate(link.href,{depth, fromShop, variant:link.dataset.variant, scene:link.dataset.index ? Number(link.dataset.index) : undefined});
  } else if (link.hash) {
    event.preventDefault();
    navigate('/'+link.hash);
    if (current && event.detail === 0) {
      const nav = link.hash.startsWith('#collection-') ? shop : story;
      const toggle = nav.querySelector('.nav-toggle');
      (toggle.offsetWidth ? toggle : nav.querySelector('[aria-current]')).focus({preventScroll:true});
    }
  }
});
onLanguage(() => {
  endEntrance();
  // Refresh the existing view in place, without navigating or moving the story.
  delete shop.dataset.category;
  if (!missing.hidden) {
    document.title = t('missingPiece')+' — Encore Danse';
    return;
  }
  if (!service.hidden || !transaction.hidden) return;
  document.title = 'Encore Danse — '+t(current?.dataset.path ?? 'homeTitle');
  if (current) {
    renderShop(current.dataset.path,scenes);
    shop.dataset.category = current.dataset.path;
    observePhotos();
  }
  if (detail.open) {
    const slug = new URLSearchParams(location.search).get('produit');
    const piece = products.find(p => p.slug === slug);
    const state = history.state || {};
    document.title = piece.name+' — Encore Danse';
    showPiece(piece,scenes,state.scene ?? piece.scenes[0],state.fromShop ?? true,true);
  }
});
route();
