import {shipping,destinations} from './checkout.js';
import {money} from './catalogue.js';
import {t,onLanguage,regionName} from './language.js';

export const service = document.querySelector('#service');
export const footer = document.querySelector('footer');
const contact = () => '<p><a href="/?page=contact">'+t('write')+'</a></p>';
const paragraph = key => '<p>'+t(key)+'</p>';
const section = (title,copy) => '<h2>'+t(title)+'</h2>'+paragraph(copy);
const storyLink = category => '<a href="/#'+category+'">'+
  t('storyLink').replace('{name}', '<span lang="fr">'+t(category)+'</span>')+'</a>';
export const pages = {
  maison: {
    title:'maison', photo:'/story/dawn.jpg',
    copy:() => paragraph('story1')+paragraph('story2')+paragraph('story3')+
      '<p>'+storyLink('femme')+'　'+storyLink('homme')+'</p>'
  },
  contact: {
    title:'contact', photo:'/story/whisper.jpg',
    copy:() => paragraph('contact1')+
      '<p><a href="https://www.instagram.com/encoredanse/" target="_blank" rel="noopener noreferrer">@encoredanse</a></p>'+
      paragraph('contact2')
  },
  livraison: {
    title:'shipping', photo:'/story/road.jpg',
    copy:() => paragraph('ship1')+
      shipping.map(s=>'<h2>'+t(s.id)+' · '+money(s.cost)+'</h2><p>'+t(s.id+'Delay')+' '+t('after')+'</p>').join('')+
      '<h2>'+t('destinations')+'</h2><p>'+destinations.map(regionName).join(', ')+'.</p>'+paragraph('ship2')
  },
  retours: {
    title:'retours', photo:'/story/street.jpg',
    copy:() => paragraph('returns1')+section('returnTitle','returns2')+section('exchange','returns3')+contact()
  },
  confidentialite: {
    title:'confidentialite', photo:'/story/sea.jpg',
    copy:() => paragraph('privacy1')+section('device','privacy2')+section('personal','privacy3')+contact()
  },
  conditions: {
    title:'conditions', photo:'/sail.jpg',
    copy:() => paragraph('terms1')+section('termsCollection','terms2')+section('orderTitle','terms3')+contact()
  }
};
// Reuse the service pages inside a modal so size, product scroll and focus survive.
const help = document.querySelector('.help-panel');
function openHelp(slug) {
  const page = pages[slug];
  help.querySelector('#help-title').textContent = t(page.title);
  help.querySelector('.help-copy').innerHTML = page.copy();
  if (!help.open) help.showModal();
  help.scrollTop = 0;
  help.querySelector('.dismiss').focus({preventScroll:true});
}
for (const button of document.querySelectorAll('[data-help]')) {
  button.onclick = () => openHelp(button.dataset.help);
}
help.querySelector('.dismiss').onclick = () => help.close();
help.addEventListener('click', event => {
  if (event.target.closest('a[href="/?page=contact"]')) {
    event.preventDefault();
    openHelp('contact');
  }
});
const nav = footer.querySelector('nav');
for (const [slug,page] of Object.entries(pages)) {
  const link = document.createElement('a');
  link.href = '/?page='+slug;
  link.dataset.i18n = page.title;
  if (slug === 'maison') link.lang = 'fr';
  link.textContent = t(page.title);
  nav.append(link);
}
function display(slug) {
  const page = pages[slug];
  document.title = t(page.title)+' — Encore Danse';
  const heading = service.querySelector('h1');
  if (slug === 'maison') heading.lang = 'fr';
  else heading.removeAttribute('lang');
  heading.textContent = t(page.title);
  service.querySelector('.page-body').innerHTML = page.copy();
}
onLanguage(() => {
  if (!service.hidden) display(service.dataset.page);
});
export function showPage(slug,top=0) {
  service.dataset.page = slug;
  display(slug);
  document.querySelector('link[rel=canonical]').href = 'https://encoredanse.com/?page='+slug;
  service.querySelector('img').src = pages[slug].photo;
  for (const link of nav.children) {
    if (link.search === '?page='+slug) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  window.scrollTo(0,top);
  service.querySelector('h1').focus({preventScroll:true});
}
