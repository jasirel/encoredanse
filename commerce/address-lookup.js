import {t,onLanguage,language,regionName} from './language.js';

const endpoint = '/api/address';
const options = {credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};

export function setupLookup(form,fillFields) {
  const panel = form.querySelector('.places');
  const input = panel.querySelector('input');
  const list = panel.querySelector('[role=listbox]');
  const status = panel.querySelector('[role=status]');
  let timer, pending, selected = -1;
  function clear() {
    clearTimeout(timer);
    pending?.abort();
    pending = null;
    selected = -1;
    list.replaceChildren();
    list.hidden = true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    status.textContent = '';
  }
  function reset() {
    clear();
    input.value = '';
    input.setCustomValidity('');
    panel.open = false;
  }
  function choose({street,postcode,city,country}) {
    reset();
    fillFields({street,postcode,city,country});
    form.elements.street.focus();
    form.querySelector('#lookup-status').textContent = t('checkAddress');
  }
  function render(rows) {
    if (!rows.length) { status.textContent = t('placesEmpty'); return; }
    for (const row of rows) {
      const item = document.createElement('div');
      item.setAttribute('role','option');
      item.setAttribute('aria-selected','false');
      item.id = 'place-'+list.children.length;
      item.textContent = row.street;
      const label = document.createElement('span');
      label.textContent = [row.postcode,row.city,regionName(row.country)].join(' · ');
      item.append(label);
      item.onpointerdown = event=>event.preventDefault();
      item.onclick = ()=>choose(row);
      list.append(item);
    }
    list.hidden = false;
    input.setAttribute('aria-expanded','true');
    status.textContent = t('findAddress')+' · '+rows.length;
  }
  async function search(query) {
    const controller = pending = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),7000);
    status.textContent = t('lookingUp');
    try {
      const response = await fetch(endpoint,{...options,method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({query,language}),signal:controller.signal});
      if (!response.ok) throw Error();
      const {addresses} = await response.json();
      if (pending===controller) render(addresses);
    } catch {
      if (pending===controller) status.textContent = t('lookupError')+' '+t('manualAddress');
    } finally { clearTimeout(timeout); }
  }
  function schedule(event) {
    clear();
    const query = input.value.trim();
    input.setCustomValidity(query ? t('chooseAddress') : '');
    if (event.isComposing || !panel.open || query.length<4 || input.matches(':autofill')) return;
    if (/[@\p{Cc}]|https?:|\d{8,}/iu.test(query)) { status.textContent=t('manualAddress'); return; }
    timer = setTimeout(()=>search(query),400);
  }
  input.addEventListener('input',schedule);
  input.addEventListener('blur',clear);
  input.addEventListener('keydown',event=>{
    if (event.isComposing) return;
    if (event.key==='Enter') {
      event.preventDefault();
      if (selected>=0) list.children[selected].click();
    } else if (event.key==='Escape') {
      event.preventDefault();
      reset();
      panel.querySelector('summary').focus();
    } else if (!list.hidden && ['ArrowDown','ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const n = list.children.length;
      const down = event.key==='ArrowDown';
      selected = selected<0 ? (down ? 0 : n-1) : (selected+n+(down ? 1 : -1))%n;
      const active = list.children[selected];
      for (const item of list.children) item.setAttribute('aria-selected',String(item===active));
      input.setAttribute('aria-activedescendant',active.id);
      active.scrollIntoView({block:'nearest'});
    }
  });
  panel.ontoggle = ()=>{ if (!panel.open) reset(); };
  for (const field of [form.elements.street,form.elements.city,form.elements.postcode,form.elements.country]) {
    field.addEventListener('input',reset);
  }
  form.querySelector('.sample-details').addEventListener('click',reset);
  form.elements.street.addEventListener('paste',reset);
  form.addEventListener('reset',reset);
  onLanguage(reset);
  return async ()=>{
    try {
      const response = await fetch(endpoint,{...options,signal:AbortSignal.timeout(3500)});
      panel.hidden = !response.ok || (await response.json()).enabled!==true;
      const hint = form.querySelector('#lookup-hint');
      hint.dataset.i18n = panel.hidden ? 'lookupExample' : 'localEntry';
      hint.textContent = t(hint.dataset.i18n);
    } catch { panel.hidden = true; }
  };
}
