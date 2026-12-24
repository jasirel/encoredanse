const shop = document.querySelector('.shop');
const detail = document.querySelector('.detail');
const catalogue = shop.querySelector('.catalogue');
const collections = {
  femme: [
    { id:'bains', name:'Robe Les Bains', description:'Dos nu à nouer · Ivoire', price:245, photo:'/a-table/ivoire.jpg', scenes:[0] },
    { id:'table', name:'Robe À Table', description:'Épaule drapée · Bordeaux', price:295, photo:'/a-table/robe.jpg', scenes:[2] },
    { id:'route', name:'Robe En Route', description:'Dos drapé · Noir', price:225, photo:'/a-table/route.jpg', scenes:[1] },
    { id:'invitation', name:'Robe L’Invitation', description:'Fines bretelles · Chocolat', price:265, photo:'/story/steps.jpg', scenes:[3] },
    { id:'danse', name:'Robe Dernière Danse', description:'Robe longue à fines bretelles · Noir', price:255, photo:'/story/dawn.jpg', scenes:[4,5] }
  ],
  homme: [
    { id:'lin', name:'Chemise Les Bains', description:'Chemise en lin · Ivoire', price:145, photo:'/a-table/lin.jpg', scenes:[0] },
    { id:'costume', name:'Costume À Table', description:'Costume deux pièces · Bleu nuit', price:495, photo:'/a-table/costume.jpg', scenes:[1] }
  ]
};

const productImage = detail.querySelector('.product-image');
const campaign = detail.querySelector('.campaign-image');
const alternate = detail.querySelector('.alternate');
const miniatures = detail.querySelector('.miniatures');
const chapter = detail.querySelector('.chapter');

function setZoom(zoomed) {
  detail.querySelector('.campaign').inert = zoomed;
  detail.querySelector('.product-copy').inert = zoomed;
  miniatures.inert = zoomed;
  productImage.setAttribute('aria-pressed',String(zoomed));
  productImage.setAttribute('aria-label',zoomed ? 'Réduire la pièce' : 'Agrandir la pièce');
}
productImage.onclick = () => setZoom(productImage.getAttribute('aria-pressed') !== 'true');
detail.querySelector('.dismiss').onclick = () => detail.close();

function renderShop(category, chapters) {
  const pieces = collections[category];
  document.querySelectorAll('.editorial').forEach(link => link.hash = category);
  document.querySelectorAll('.boutique').forEach(link => link.hash = 'collection-' + category);
  shop.querySelector('.edition').textContent = category + '　/　' + number(pieces.length) + ' pièces';
  catalogue.querySelectorAll('.piece').forEach(button => button.remove());
  miniatures.replaceChildren();

  function openPiece(piece, index, fromShop) {
    endEntrance();
    const scene = chapters[index];
    const time = scene.querySelector('time').textContent;
    detail.querySelector('#piece-name').textContent = piece.name;
    detail.querySelector('#piece-description').textContent = piece.description;
    detail.querySelector('#piece-price').textContent = piece.price + ' €';
    detail.querySelector('.campaign-caption span').textContent = scene.querySelector('h2').textContent;
    detail.querySelector('time').textContent = time;
    setZoom(false);
    productImage.querySelector('img').src = '/a-table/pieces/' + piece.id + '.jpg';
    productImage.querySelector('img').alt = piece.name + ' · ' + piece.description;

    // Keep the original chapter in place even when browsing other looks.
    const primary = chapters[piece.scenes[0]].querySelector('.portrait img');
    const samePhoto = new URL(piece.photo,document.baseURI).href === primary.src;
    let fullLength = fromShop || samePhoto || index !== piece.scenes[0];
    function showView() {
      campaign.src = fullLength ? piece.photo : primary.src;
      campaign.alt = fullLength ? piece.name + ' en pied' : primary.alt;
      campaign.classList.toggle('close-up',samePhoto && !fullLength);
      campaign.classList.toggle('full-length',fullLength);
      alternate.textContent = fullLength ? (samePhoto ? 'Voir le détail' : 'Éditorial') : 'En pied';
    }
    showView();
    alternate.onclick = () => { fullLength = !fullLength; showView(); };
    for (const thumb of miniatures.children) {
      thumb.setAttribute('aria-pressed',String(thumb.dataset.id === piece.id));
    }
    chapter.hidden = !fromShop;
    chapter.textContent = 'Voir le chapitre · ' + time;
    chapter.onclick = () => {
      detail.close();
      if (location.hash !== '#' + category) history.pushState(null,'','#' + category);
      position = null;
      const top = motion.matches
        ? (index * stride + zoomIn) / travel * (story.offsetHeight - frame.offsetHeight)
        : scene.getBoundingClientRect().top + scrollY;
      window.scrollTo(0,top);
      story.querySelector('.editorial').focus({preventScroll:true});
      schedule();
    };
    if (!detail.open) {
      // If the visitor returns to the last dress, retain the scene they opened it from.
      [...miniatures.children].forEach((thumb,i) => {
        const other = pieces[i];
        thumb.onclick = () => openPiece(other, other === piece ? index : other.scenes[0], fromShop);
      });
      detail.showModal();
    }
  }

  for (const piece of pieces) {
    for (const index of piece.scenes) {
      const portrait = chapters[index].querySelector('.portrait');
      portrait.setAttribute('aria-label','Voir la pièce · ' + piece.name);
      portrait.onclick = () => openPiece(piece,index,false);
    }
    const still = chapters[piece.scenes[0]].querySelector('.portrait img').src;
    const card = document.createElement('button');
    card.className = 'piece';
    card.setAttribute('aria-haspopup','dialog');
    card.innerHTML = '<span class="pictures"><img class="look" alt=""><img class="still" alt=""></span>' +
                     '<span class="piece-label"><span></span><span></span></span>';
    card.querySelector('.look').src = piece.photo;
    card.querySelector('.still').src = still;
    if (card.querySelector('.look').src === still) {
      card.querySelector('.still').classList.add('close-up');
    }
    const label = card.querySelector('.piece-label');
    label.firstChild.textContent = piece.name;
    label.lastChild.textContent = piece.price + ' €';
    card.onclick = () => openPiece(piece,piece.scenes[0],true);
    catalogue.append(card);

    const thumb = document.createElement('button');
    thumb.dataset.id = piece.id;
    thumb.setAttribute('aria-label',piece.name);
    const image = new Image();
    image.src = piece.photo;
    image.alt = '';
    thumb.append(image);
    miniatures.append(thumb);
  }
}
