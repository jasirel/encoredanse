import {t,onLanguage} from './language.js';
import {linkTo} from './catalogue.js';
import {watches,setWatch,nextRestock} from './restock.js';

const panel = document.querySelector('.selection');
const add = panel.querySelector('.add');
const notify = panel.querySelector('.notify');
const status = panel.querySelector('.availability');
const notice = document.querySelector('#restocked');
const link = notice.querySelector('a');
const dismiss = notice.querySelector('button');
let selected;

function displayWatch() {
  const saved = watches().has(selected.id);
  status.textContent = selected.size+' · '+t(saved ? 'watchSaved' : 'sold');
  notify.textContent = t(saved ? 'unwatch' : 'watch');
  notify.classList.toggle('saved',saved);
}

export function selectSize(variant) {
  selected = variant;
  add.hidden = !!variant && !variant.inventory;
  notify.hidden = !add.hidden;
  if (add.hidden) displayWatch();
}

notify.onclick = () => {
  if (!selected || selected.inventory) return;
  if (!setWatch(selected.id,!watches().has(selected.id))) {
    status.textContent = t('watchError');
    return;
  }
  displayWatch();
};

function announce() {
  const item = nextRestock();
  notice.hidden = !item;
  if (!item) return;
  const {product,variant} = item;
  notice.querySelector('span').textContent = t('backInStock');
  link.textContent = product.name+' · '+variant.size;
  link.href = linkTo(product);
  link.dataset.product = product.id;
  link.dataset.variant = variant.id;
  dismiss.setAttribute('aria-label',t('close'));
  dismiss.onclick = link.onclick = () => {
    setWatch(variant.id,false);
    notice.hidden = true;
    // Keep this link's destination intact until the router has handled its click.
    setTimeout(announce,0);
  };
}
onLanguage(announce);
window.addEventListener('storage',() => {
  if (selected && !selected.inventory) displayWatch();
  announce();
});
announce();
