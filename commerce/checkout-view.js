import {t,onLanguage,regionName} from './language.js';
import {variants,money,thumbnail} from './catalogue.js';
import {bag} from './bag.js';
import {checkout,quote,shipping,destinations} from './checkout.js';
import {parseAddress} from './address.js';

export const transaction = document.querySelector('#transaction');
const find = selector => transaction.querySelector(selector);
const form = find('form');
const confirmation = find('.confirmation');
const submit = find('[type=submit]');
const edit = find('.edit-bag');
const summary = find('.summary');
for (const country of destinations) form.elements.country.add(new Option(regionName(country),country));
// The demo only parses complete pasted addresses locally. Never start the search adapter.
function fillFields(values) {
  for (const [field,value] of Object.entries(values)) form.elements[field].value = value;
}
find('.sample-details').onclick = () => {
  fillFields({email:'camille@example.com',firstName:'Camille',lastName:'Exemple',
    street:'17 rue de la Dernière Danse',postcode:'75001',city:'Paris',country:'FR'});
  form.elements.email.focus();
};
form.elements.street.addEventListener('paste',event => {
  const address = parseAddress(event.clipboardData?.getData('text/plain') || '',destinations);
  if (!address) return;
  event.preventDefault();
  fillFields(address);
});
for (const option of shipping) {
  const label = document.createElement('label');
  label.innerHTML = '<input type="radio" name="delivery" required><span></span><strong></strong>';
  const input = label.firstChild;
  input.value = option.id;
  input.defaultChecked = option === shipping[0];

  find('.shipping').append(label);
}
function localiseOptions() {
  for (const option of form.elements.country.options) {
    if (option.value) option.textContent = regionName(option.value);
  }
  for (const option of shipping) {
    const label = [...form.elements.delivery].find(input => input.value === option.id).parentElement;
    label.children[1].textContent = t(option.id) + ' · ' + t(option.id+'Delay');
    label.lastChild.textContent = money(option.cost);
  }
}
localiseOptions();
function showSummary(order) {
  const list = find('.summary-lines');
  list.replaceChildren();
  for (const {variantId,quantity,amount} of order.items) {
    const {product,variant} = variants.get(variantId);
    const line = document.createElement('div');
    line.className = 'summary-line';
    line.innerHTML = '<img alt=""><div><h3 lang="fr"></h3><span></span></div><strong></strong>';
    line.querySelector('img').src = thumbnail(product,'product');
    line.querySelector('h3').textContent = product.name;
    line.querySelector('span').textContent = [product.colour,variant.size,t('qty')+' '+quantity].join(' · ');
    line.querySelector('strong').textContent = money(amount);
    list.append(line);
  }
  find('.summary-subtotal').textContent = money(order.subtotal);
  find('.delivery-label').textContent = t(order.delivery.id+'Label');
  find('.shipping-cost').textContent = money(order.delivery.cost);
  find('.total').textContent = money(order.total);
  submit.textContent = t('pay')+' · ' + money(order.total);
}
function review() {
  const {lines} = bag.snapshot();
  if (!lines.length) return showResult(null, t('empty'));
  showSummary(quote(lines,form.elements.delivery.value));
}
function showResult(receipt,title) {
  form.reset();
  edit.hidden = form.hidden = true;
  confirmation.hidden = false;
  summary.hidden = !receipt;
  confirmation.querySelector('h1').textContent = title;
  find('.reference').textContent = receipt ? t('reference')+' ' + receipt.id : '';
  confirmation.querySelector('.notice').hidden = !receipt;
  if (receipt) showSummary(receipt);
}
function display(receiptId) {
  transaction.hidden = false;
  if (receiptId !== null) {
    const receipt = checkout.receipt(receiptId);
    document.title = 'Encore Danse — '+t('confirmation');
    showResult(receipt,receipt ? t('thanks') : t('expired'));
  } else {
    document.title = 'Encore Danse — '+t('testOrder');
    edit.hidden = form.hidden = summary.hidden = false;
    confirmation.hidden = true;
    review();
  }
}
onLanguage(() => {
  localiseOptions();
  if (!transaction.hidden) {
    display(new URLSearchParams(location.search).get('confirmation'));
    const alert = find('[role=alert]');
    if (alert.textContent) alert.textContent = t(alert.dataset.error);
  }
});
export function showCheckout(receiptId,navigate) {
  display(receiptId);
  find('[role=alert]').textContent = '';
  edit.onclick = () => document.querySelector('#bag').showModal();
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    find('[role=alert]').textContent = '';
    try {
      const {email,delivery,...address} = Object.fromEntries(new FormData(form));
      const receipt = await checkout.submit({lines:bag.snapshot().lines,method:delivery,contact:{email},address});
      form.reset();
      navigate('/?confirmation='+receipt.id,{},true);
      bag.clear();
    } catch (error) {
      const alert = find('[role=alert]');
      alert.dataset.error = t(error.message) ? error.message : 'checkBag';
      alert.textContent = t(alert.dataset.error);
    }
    finally { submit.disabled = false; }
  };
  window.scrollTo(0,0);
  const title = find(form.hidden ? '.confirmation h1' : 'form h1');
  title.tabIndex = -1;
  title.focus({preventScroll:true});
}
// Clear abandoned guest details even when the browser keeps this page in history.
window.addEventListener('pagehide', () => form.reset());
find('.shipping').onchange = review;
bag.subscribe(() => { if (!transaction.hidden && !form.hidden) review(); });
