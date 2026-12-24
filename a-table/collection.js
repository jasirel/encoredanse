const shop = document.querySelector('.shop');
const detail = document.querySelector('.detail');
const catalogue = shop.querySelector('.catalogue');
const collections = {
  femme: [
    { name:'Robe Les Bains', description:'Dos nu à nouer · Ivoire', price:245, photo:'/a-table/ivoire.jpg', scene:0 },
    { name:'Robe À Table', description:'Épaule drapée · Bordeaux', price:295, photo:'/a-table/robe.jpg', scene:2 },
    { name:'Robe En Route', description:'Dos drapé · Noir', price:225, photo:'/a-table/route.jpg', scene:1 },
    { name:'Robe L’Invitation', description:'Fines bretelles · Chocolat', price:265, photo:'/story/steps.jpg', scene:3 },
    { name:'Robe Dernière Danse', description:'Robe longue à fines bretelles · Noir', price:255, photo:'/story/dawn.jpg', scene:4 }
  ],
  homme: [
    { name:'Chemise Les Bains', description:'Chemise en lin · Ivoire', price:145, photo:'/a-table/lin.jpg', scene:0 },
    { name:'Costume À Table', description:'Costume deux pièces · Bleu nuit', price:495, photo:'/a-table/costume.jpg', scene:1 }
  ]
};

function renderShop(category, chapters) {
  const pieces = collections[category];
  document.querySelectorAll('.editorial').forEach(link => link.hash = category);
  document.querySelectorAll('.boutique').forEach(link => link.hash = 'collection-' + category);
  shop.querySelector('.edition').textContent = category + '　/　' + number(pieces.length) + ' pièces';
  catalogue.querySelectorAll('.piece').forEach(button => button.remove());
  for (const piece of pieces) {
    const scene = chapters[piece.scene];
    const still = scene.querySelector('.portrait img').getAttribute('src');
    const card = document.createElement('button');
    card.className = 'piece';
    card.setAttribute('aria-haspopup','dialog');
    card.innerHTML = '<span class="pictures"><img class="look" alt=""><img class="still" alt=""></span>' +
                     '<span class="piece-label"><span></span><span></span></span>';
    card.querySelector('.look').src = piece.photo;
    card.querySelector('.still').src = still;
    if (piece.photo === still) {
      // The stairway photograph already shows the entire dress. Show the drape up close.
      card.querySelector('.still').style.cssText = 'transform:scale(1.8); transform-origin:50% 33%';
    }
    const label = card.querySelector('.piece-label');
    label.firstChild.textContent = piece.name;
    label.lastChild.textContent = piece.price + ' €';
    card.onclick = () => {
      detail.querySelector('h2').textContent = piece.name;
      detail.querySelector('.description').textContent = piece.description;
      detail.querySelector('.price').textContent = label.lastChild.textContent;
      detail.querySelector('.look').src = piece.photo;
      detail.querySelector('.look').alt = piece.name + ' en pied';
      detail.querySelector('.still').src = still;
      detail.querySelector('.still').style.cssText = card.querySelector('.still').style.cssText;
      const chapter = detail.querySelector('.chapter');
      chapter.textContent = 'Voir le chapitre · ' + scene.querySelector('time').textContent;
      chapter.onclick = () => {
        detail.close();
        if (location.hash !== '#' + category) history.pushState(null,'','#' + category);
        position = null;
        const top = motion.matches
          ? (piece.scene * stride + zoomIn) / travel * (story.offsetHeight - frame.offsetHeight)
          : scene.getBoundingClientRect().top + scrollY;
        window.scrollTo(0,top);
        story.querySelector('.editorial').focus({preventScroll:true});
        schedule();
      };
      detail.showModal();
    };
    catalogue.append(card);
  }
}
detail.querySelector('.dismiss').onclick = () => detail.close();
