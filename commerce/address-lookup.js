import {t,language} from './language.js';

const endpoint = '/api/address';
const options = {credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};

export function setupLookup(form,clear,render) {
  const input = form.elements.street;
  const toggle = form.querySelector('#live-search');
  const status = form.querySelector('#lookup-status');
  const hint = form.querySelector('#lookup-hint');
  const credit = form.querySelector('.places');
  let timer, pending, available = false, initialised = false;

  function cancel() {
    clearTimeout(timer);
    pending?.abort();
    pending = null;
  }
  function update() {
    clear();
    toggle.parentElement.hidden = !available;
    credit.hidden = !available || !toggle.checked;
    hint.hidden = available;
    input.setAttribute('aria-describedby',available ? 'search-note' : 'lookup-hint');
    const list = form.querySelector('#addresses');
    list.dataset.label = available ? 'findAddress' : 'suggestions';
    list.setAttribute('aria-label',t(list.dataset.label));
  }
  toggle.addEventListener('change',()=>{
    update();
    input.focus();
    if (toggle.checked) schedule(input.value.trim());
  });
  async function search(query) {
    const controller = pending = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),7000);
    status.textContent = t('lookingUp');
    try {
      const response = await fetch(endpoint,{...options,method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({query,language}),signal:controller.signal});
      if (!response.ok) throw Error();
      const {addresses} = await response.json();
      if (pending===controller) render(addresses,true);
    } catch {
      if (pending===controller) status.textContent = t('lookupError')+' '+t('manualAddress');
    } finally { clearTimeout(timeout); }
  }
  function schedule(query) {
    if (!available) return false;
    if (toggle.checked && query.length>=4 && query.length<=120 && !input.matches(':autofill')) {
      if (/[@\p{Cc}]|https?:|\d{8,}/iu.test(query)) status.textContent=t('manualAddress');
      else timer = setTimeout(()=>search(query),400);
    }
    return true;
  }
  async function start() {
    if (available) return;
    try {
      const response = await fetch(endpoint,{...options,signal:AbortSignal.timeout(3500)});
      if (!response.ok || (await response.json()).enabled!==true || initialised) return;
      initialised = available = true;
      // Never send text entered before the disclosure was visible.
      toggle.checked = !input.value && document.activeElement!==input;
      update();
    } catch { /* Offline checkout keeps its local examples. */ }
  }
  return {start,cancel,schedule};
}
