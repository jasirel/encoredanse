import {t,onLanguage,regionName} from './language.js';
import {parseAddress} from './address.js';
import {suggestions} from './address-search.js';

function locationLine({city,postcode,country}) {
  const place = country === 'GB' ? city+' '+postcode : postcode+' '+city;
  return place+' · '+regionName(country);
}

export function setupAddress(form,countries) {
  const {street,postcode,city,country} = form.elements;
  const fields = [postcode,city,country];
  const manual = form.querySelector('.lookup-manual');
  const retry = form.querySelector('.lookup-retry');
  const list = form.querySelector('#addresses');
  const note = form.querySelector('#lookup-note');
  const status = form.querySelector('#lookup-status');
  let mode, timer, request, matches = [], active = -1, message = '';

  function report(key) {
    message = key;
    status.textContent = key ? t(key) : '';
  }
  function close() {
    clearTimeout(timer);
    request?.abort();
    request = null;
    matches = [];
    active = -1;
    note.hidden = list.hidden = true;
    list.replaceChildren();
    street.removeAttribute('aria-activedescendant');
    if (mode === 'search') street.setAttribute('aria-expanded','false');
  }
  function localise() {
    street.placeholder = t(mode === 'search' ? 'lookupExample' : 'streetHint');
    street.setCustomValidity(mode === 'search' && street.value.trim() ? t('chooseAddress') : '');
    if (mode === 'filled') status.textContent = locationLine({postcode:postcode.value,city:city.value,country:country.value});
    else report(message);
    matches.forEach((row,i) => {
      list.children[i].lastChild.textContent = locationLine(row);
    });
  }
  function configure(next) {
    close();
    mode = next;
    const search = mode === 'search';
    report('');
    retry.hidden = search;
    manual.hidden = true;
    for (const field of fields) {
      field.closest('label').hidden = mode !== 'manual';
      field.disabled = search;
      if (search) field.value = '';
    }
    street.readOnly = mode === 'filled';
    street.autocomplete = mode === 'manual' ? 'shipping address-line1' : 'off';
    const attrs = {role:'combobox','aria-autocomplete':'list','aria-controls':list.id,'aria-expanded':'false'};
    for (const [key,value] of Object.entries(attrs)) {
      if (search) street.setAttribute(key,value);
      else street.removeAttribute(key);
    }
    localise();
  }
  function fill(address) {
    street.value = address.street;
    postcode.value = address.postcode;
    city.value = address.city;
    country.value = address.country;
    configure('filled');
  }
  function render(rows) {
    manual.hidden = false;
    matches = rows;
    if (!rows.length) {
      report('noAddress');
      return;
    }
    for (const [i,row] of rows.entries()) {
      const item = document.createElement('div');
      item.setAttribute('role','option');
      item.id = 'address-'+i;
      item.textContent = row.street;
      item.append(document.createElement('span'));
      item.onmousedown = e => e.preventDefault();
      item.onclick = () => fill(row);
      list.append(item);
    }
    note.hidden = list.hidden = false;
    street.setAttribute('aria-expanded','true');
    report('');
    localise();
  }
  async function search(query) {
    const pending = request = new AbortController();
    const timeout = setTimeout(()=>pending.abort(),6500);
    report('lookingUp');
    try {
      const rows = await suggestions(query,countries,pending.signal);
      if (request === pending) render(rows);
    } catch {
      if (request === pending) {
        report('lookupError');
        manual.hidden = false;
      }
    } finally { clearTimeout(timeout); }
  }
  function update() {
    if (mode !== 'search') return;
    close();
    report('');
    manual.hidden = true;
    const query = street.value.trim();
    localise();
    if (!query) return;
    if (query.length < 4 || query.includes('@')) {
      manual.hidden = !query.includes('@');
      return;
    }
    if (parseAddress(query,countries)) return;
    timer = setTimeout(()=>search(query),550);
  }
  manual.onmousedown = e => e.preventDefault();
  manual.onclick = () => {
    configure('manual');
    street.focus();
  };
  retry.onclick = () => {
    configure('search');
    street.focus();
    street.select();
  };
  street.addEventListener('input',event => {
    if (!event.isComposing) update();
  });
  street.addEventListener('paste',event => {
    const value = event.clipboardData?.getData('text/plain');
    if (!value || mode !== 'search') return;
    const address = parseAddress(value,countries);
    if (address) {
      event.preventDefault();
      fill(address);
    }
  });
  street.addEventListener('invalid',() => {
    if (mode === 'search' && street.value) manual.hidden = false;
  });
  // Keep the credit visible while a shopper follows it by pointer or keyboard.
  note.onmousedown = e => e.preventDefault();
  note.addEventListener('focusout',event => {
    if (event.relatedTarget !== street) close();
  });
  street.addEventListener('blur',event => {
    if (note.contains(event.relatedTarget)) return;
    if (mode !== 'search') return;
    const parsed = parseAddress(street.value,countries);
    if (parsed) return fill(parsed);
    close();
    if (message === 'lookingUp') report('');
    manual.hidden = !street.value;
  });
  street.addEventListener('focus',event => {
    if (note.contains(event.relatedTarget)) return;
    if (mode === 'search' && street.value && !manual.hidden) update();
  });
  street.addEventListener('keydown',event => {
    if (mode !== 'search' || event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      report('');
      manual.hidden = !street.value;
    } else if (matches.length && ['ArrowDown','ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const last = matches.length - 1;
      active = event.key === 'ArrowDown' ? (active+1)%matches.length : active <= 0 ? last : active-1;
      for (const [index,item] of [...list.children].entries()) item.setAttribute('aria-selected',String(index === active));
      street.setAttribute('aria-activedescendant',list.children[active].id);
      list.children[active].scrollIntoView({block:'nearest'});
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const address = parseAddress(street.value,countries) || matches[Math.max(0,active)];
      if (address) fill(address);
      else if (!timer && !request) manual.hidden = false;
    }
  });
  form.addEventListener('reset',()=>queueMicrotask(()=>configure('search')));
  onLanguage(localise);
  configure('search');
}
