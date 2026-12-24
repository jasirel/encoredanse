const languages = {fr:'Français', en:'English', de:'Deutsch', es:'Español', pt:'Português'};
const regions = {fr:'fr-FR',en:'en-GB',de:'de-DE',es:'es-ES',pt:'pt-PT'};
const key = 'encore.language';
const dictionaries = new Map();
const listeners = new Set();
const controls = [];
export let language = 'fr';
export const locale = () => regions[language];
export const regionName = code => new Intl.DisplayNames(locale(),{type:'region'}).of(code);
export const t = id => dictionaries.get(language)[id] ?? dictionaries.get('fr')[id];
export const onLanguage = callback => listeners.add(callback);

async function load(code) {
  if (dictionaries.has(code)) return;
  const response = await fetch('/commerce/locales/'+code+'.json');
  if (!response.ok) throw new Error('Language unavailable');
  dictionaries.set(code,await response.json());
}
let preference;
try { preference = localStorage.getItem(key); } catch { /* Storage is optional. */ }
await load('fr');
if (Object.hasOwn(languages,preference)) {
  try { await load(preference); language = preference; } catch { /* Keep French. */ }
}

function translate(root) {
  // Update only the leading text, retaining nested form controls and their values.
  for (const element of root.querySelectorAll('[data-i18n]')) {
    const node = element.firstChild;
    node.nodeValue = t(element.dataset.i18n) + (element.children.length ? ' ' : '');
  }
  for (const element of root.querySelectorAll('[data-label]')) {
    element.setAttribute('aria-label', t(element.dataset.label));
  }
}
function refresh() {
  document.documentElement.lang = locale();
  translate(document);
  translate(document.querySelector('#bag-item').content);
  for (const img of document.querySelectorAll('.scene img')) img.alt = t('alt')[img.dataset.src];
  for (const control of controls) {
    control.querySelector('span').textContent = language.toUpperCase();
    const select = control.querySelector('select');
    select.value = language;
    select.setAttribute('aria-label',t('language'));
    select.title = t('language')+' · '+languages[language];
  }
  for (const render of listeners) render();
}

let pending;
async function switchLanguage(code) {
  const request = pending = code;
  try { await load(code); }
  catch {
    if (pending === request) {
      for (const control of controls) control.querySelector('select').value = language;
      const select = document.activeElement;
      if (select?.matches('.language select')) {
        select.setCustomValidity(t('languageError'));
        select.reportValidity();
        select.setCustomValidity('');
      }
    }
    return;
  }
  if (pending !== request) return;
  language = code;
  try { localStorage.setItem(key,code); } catch { /* Still works for this visit. */ }
  refresh();
}
function picker() {
  const control = document.createElement('label');
  control.className = 'language';
  control.innerHTML = '<span aria-hidden="true"></span><select></select>';
  const select = control.querySelector('select');
  for (const [code,name] of Object.entries(languages)) {
    const option = new Option(name,code);
    option.lang = regions[code];
    select.add(option);
  }
  select.onchange = () => switchLanguage(select.value);
  controls.push(control);
  return control;
}
document.querySelector('.cover').after(picker());
for (const el of document.querySelectorAll('.gender .bag-icon, .detail .bag-icon, #bag .dismiss')) el.before(picker());
for (const el of document.querySelectorAll('.footer-tools, .checkout-tools, #recovery')) el.append(picker());
refresh();
