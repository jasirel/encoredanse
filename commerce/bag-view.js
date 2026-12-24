import {t,onLanguage} from './language.js';
import {bag} from './bag.js';
import {thumbnail, linkTo, money} from './catalogue.js';

export const drawer = document.querySelector('#bag');
const lines = drawer.querySelector('.bag-lines');
const message = drawer.querySelector('.bag-message');
const add = document.querySelector('.add');
const buttons = document.querySelectorAll('.bag-icon');
const selected = () => document.querySelector('.sizes [aria-pressed=true]');

function openBag(event) {
  message.textContent = '';
  drawer.showModal();
  const opener = event?.currentTarget;
  if (opener?.classList.contains('entrance-bag')) {
    // Removing the final item hides the shortcut before native focus restoration.
    drawer.addEventListener('close', () => {
      if (opener.hidden && !drawer.open &&
          (document.activeElement === document.body || drawer.contains(document.activeElement))) {
        document.querySelector('.cover:not([hidden]) .door')?.focus({preventScroll:true});
      }
    }, {once:true});
  }
}
for (const button of buttons) button.onclick = openBag;
drawer.querySelector('.dismiss').onclick = () => drawer.close();
drawer.querySelector('.continue').onclick = () => drawer.close();
drawer.onclick = e => { if (e.target === drawer && e.clientX < drawer.getBoundingClientRect().left) drawer.close(); };
add.onclick = () => {
  const size = selected();
  if (!size) {
    document.querySelector('.availability').textContent = t('requiredSize');
    document.querySelector('.sizes button:enabled')?.focus();
    return;
  }
  if (!bag.add(size.dataset.variant)) {
    document.querySelector('.availability').textContent = t('stockLimit');
    return;
  }
  openBag();
};
function render() {
  const {lines:items,count,subtotal} = bag.snapshot();
  for (const button of buttons) {
    if (button.classList.contains('entrance-bag')) button.hidden = !count;
    button.querySelector('span').textContent = count;
    button.setAttribute('aria-label',t('bag')+' · '+count);
  }
  drawer.querySelector('.bag-count').textContent = '(' + count + ')';
  drawer.querySelector('.bag-empty').hidden = !!count;
  drawer.querySelector('.bag-bill').hidden = !count;
  drawer.querySelector('.subtotal').textContent = money(subtotal);
  lines.replaceChildren();
  for (const {product,variant,quantity,amount} of items) {
    const row = document.querySelector('#bag-item').content.firstElementChild.cloneNode(true);
    const get = selector => row.querySelector(selector);
    row.dataset.id = variant.id;
    get('img').src = thumbnail(product,'product');
    get('a').href = linkTo(product);
    get('a').dataset.product = product.id;
    get('a').textContent = product.name;
    get('.colour').textContent = product.colour;
    get('.line-total').textContent = money(amount);
    const select = get('select');
    select.setAttribute('aria-label',t('size')+' · ' + product.name);
    for (const v of product.variants) {
      const other = items.find(l => l.variant.id === v.id && v.id !== variant.id);
      const unavailable = quantity + (other?.quantity || 0) > v.inventory;
      const option = new Option(v.size + (unavailable ? ' — '+t('unavailable') : ''),v.id,false,v.id === variant.id);
      option.disabled = unavailable;
      select.add(option);
    }
    select.onchange = () => {
      const to = select.value;
      if (!bag.resize(variant.id,to)) message.textContent = t('sizeLimit');
      lines.querySelector('[data-id="'+to+'"] select')?.focus({preventScroll:true});
    };
    get('output').textContent = quantity;
    get('.less').disabled = quantity === 1;
    get('.plus').disabled = quantity >= variant.inventory;
    for (const [action,delta] of [['.less',-1],['.plus',1]]) {
      get(action).onclick = () => {
        bag.update(variant.id,quantity+delta);
        const updated = lines.querySelector('[data-id="'+variant.id+'"]');
        (updated.querySelector(action+':enabled') || updated.querySelector('select')).focus({preventScroll:true});
      };
    }
    get('.remove').onclick = () => {
      bag.update(variant.id,0);
      (lines.querySelector('.remove') || drawer.querySelector('.continue')).focus({preventScroll:true});
    };
    lines.append(row);
  }
}
onLanguage(() => { message.textContent = ''; render(); });
bag.subscribe(render);
render();
