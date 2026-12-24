import {t,onLanguage,regionName} from './language.js';
import {variants,money,thumbnail} from './catalogue.js';
import {setupLookup} from './address-lookup.js';
import {bag} from './bag.js';
import {checkout,quote,shipping,destinations,deliveryWindow} from './checkout.js';
import {parseAddress,demoMatches,sampleAddress,validPostcode} from './address.js';

export const transaction = document.querySelector('#transaction');
const find = selector => transaction.querySelector(selector);
const form = find('form');
const confirmation = find('.confirmation');
const submit = find('[type=submit]');
const edit = find('.edit-bag');
const summary = find('.summary');
for (const country of destinations) form.elements.country.add(new Option(regionName(country),country));
const street = form.elements.street;
const list = find('#addresses');
const status = find('#lookup-status');
let active = -1;
function closeSuggestions() {
  lookup.cancel();
  active = -1;
  list.hidden = true;
  list.replaceChildren();
  status.textContent = '';
  street.setAttribute('aria-expanded','false');
  street.removeAttribute('aria-activedescendant');
}
function suggest() {
  closeSuggestions();
  const query = street.value.trim();
  if (query.length < 2) return;
  if (!lookup.schedule(query)) renderSuggestions(demoMatches(query,destinations),false);
}
function renderSuggestions(rows,live) {
  if (!rows.length) {
    status.textContent = t(live ? 'placesEmpty' : 'noAddress');
    return;
  }
  for (const [i,row] of rows.entries()) {
    const option = document.createElement('div');
    option.id = 'address-'+i;
    option.setAttribute('role','option');
    option.setAttribute('aria-selected','false');
    option.textContent = row.street;
    const location = document.createElement('span');
    location.textContent = [row.postcode,row.city,regionName(row.country)].join(' · ');
    option.append(location);
    // Keep focus on the combobox through a tap. A scrolling gesture must not commit a row.
    option.onpointerdown = event => event.preventDefault();
    option.onclick = () => {
      fillFields(row);
      street.focus();
      if (live) status.textContent = t('checkAddress');
    };
    list.append(option);
  }
  list.hidden = false;
  street.setAttribute('aria-expanded','true');
  status.textContent = t(live ? 'findAddress' : 'suggestions')+' · '+rows.length;
}
// Do not carry the previous suggested destination into a new street search.
// A manually edited destination belongs to the shopper and stays intact.
let suggestedStreet = '';
const destinationFields = [form.elements.postcode,form.elements.city,form.elements.country];
for (const field of destinationFields) field.addEventListener('input',()=>{ suggestedStreet = ''; });
form.addEventListener('reset',()=>{ suggestedStreet = ''; });
street.addEventListener('input',event=>{
  if (suggestedStreet && !street.value.startsWith(suggestedStreet) && !street.matches(':autofill')) {
    for (const field of destinationFields) field.value = '';
    checkPostcode();
    suggestedStreet = '';
  }
  if (street.matches(':autofill')) {
    suggestedStreet = '';
    closeSuggestions();
  } else if (event.isComposing) closeSuggestions();
  else suggest();
});
street.addEventListener('blur',closeSuggestions);
street.addEventListener('keydown',event => {
  if (event.isComposing) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeSuggestions();
  } else if (event.key === 'Enter' && !list.hidden) {
    event.preventDefault();
    if (active >= 0) list.children[active].click();
    else closeSuggestions();
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (list.hidden) suggest();
    if (list.hidden) return;
    event.preventDefault();
    const count = list.children.length;
    const down = event.key === 'ArrowDown';
    active = active < 0 ? (down ? 0 : count-1) : (active + (down ? 1 : -1) + count) % count;
    for (const option of list.children) option.setAttribute('aria-selected',String(option === list.children[active]));
    street.setAttribute('aria-activedescendant',list.children[active].id);
    list.children[active].scrollIntoView({block:'nearest'});
  }
});
form.addEventListener('reset',closeSuggestions);
onLanguage(closeSuggestions);

function fillFields(values) {
  closeSuggestions();
  suggestedStreet = values.street;
  for (const [field,value] of Object.entries(values)) form.elements[field].value = value;
  checkPostcode();
}
find('.sample-details').onclick = () => {
  fillFields({email:'camille@example.com',firstName:'Camille',lastName:'Exemple',
    ...sampleAddress});
  form.elements.email.focus();
};
form.elements.street.addEventListener('paste',event => {
  const address = parseAddress(event.clipboardData?.getData('text/plain') || '',destinations);
  if (!address) return;
  event.preventDefault();
  fillFields(address);
});
const lookup = setupLookup(form,closeSuggestions,renderSuggestions);
const postcode = form.elements.postcode;
function checkPostcode() {
  const country = form.elements.country.value;
  const examples = {FR:'75001',PT:'1200-001',ES:'28010',DE:'10115',BE:'1000',IT:'00184',NL:'1012 AB',GB:'NW1 6XE'};
  const invalid = country && postcode.value && !validPostcode(postcode.value,country);
  postcode.setCustomValidity(invalid ? t('invalidPostcode')+' '+examples[country] : '');
}
postcode.addEventListener('input',checkPostcode);
form.elements.country.addEventListener('change',checkPostcode);
form.addEventListener('reset',()=>postcode.setCustomValidity(''));
onLanguage(checkPostcode);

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
    const dates = new Intl.DateTimeFormat(document.documentElement.lang,{day:'numeric',month:'short'});
    const windowLabel = document.createElement('small');
    windowLabel.textContent = t('estimatedArrival')+' '+dates.formatRange(...deliveryWindow(option));
    label.children[1].append(windowLabel);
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
  const heading = confirmation.querySelector('h1');
  heading.lang = receipt ? 'fr' : document.documentElement.lang;
  heading.textContent = title;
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
  localiseOptions();
  display(receiptId);
  if (receiptId === null) lookup.start();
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
