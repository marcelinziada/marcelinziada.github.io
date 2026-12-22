// Ce fichier contient les animations et le changement de langue. Les textes sont dans index.html et textes/en.js.
const reduit = matchMedia('(prefers-reduced-motion: reduce)');
const racine = document.documentElement;

// Lance une animation seulement quand son dessin est à l'écran : c'est ce qui préserve la batterie.
function animer(toile, dessiner) {
  let boucle = 0, precedent = 0, visible = false;
  const image = (maintenant) => {
    const ecart = Math.min((maintenant - precedent) / 1000, 0.05);
    precedent = maintenant;
    dessiner(ecart);
    boucle = requestAnimationFrame(image);
  };
  const actualiser = () => {
    cancelAnimationFrame(boucle);
    if (reduit.matches) { dessiner(0); return; } // image fixe
    if (!visible || document.hidden || racine.classList.contains('fige')) return;
    precedent = performance.now();
    boucle = requestAnimationFrame(image);
  };
  new IntersectionObserver(([entree]) => { visible = entree.isIntersecting; actualiser(); }).observe(toile);
  document.addEventListener('visibilitychange', actualiser);
  reduit.addEventListener('change', actualiser);
  racine.addEventListener('figer', actualiser);
}

// 1. APPARITION AU DÉFILEMENT
const guetteur = new IntersectionObserver((entrees) => {
  for (const entree of entrees) {
    if (!entree.isIntersecting) continue;
    entree.target.classList.add('visible');
    guetteur.unobserve(entree.target); // une seule fois par bloc
  }
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.apparait').forEach((bloc) => guetteur.observe(bloc));

// 2. LE NOM DANS LA BARRE : visible lorsque le grand nom de l'accueil est sorti de l'écran.
new IntersectionObserver(([entree]) => {
  document.body.classList.toggle('en-haut', entree.isIntersecting);
}, { rootMargin: '-52px 0px 0px 0px' }).observe(document.querySelector('h1'));

// 3. LA SCÈNE 3D DE L'ACCUEIL (scene.js)
// Une image fixe s'affiche tout de suite. La 3D se charge après la page et la remplace.
// Sans WebGL, ou en mode économie de données, l'image fixe reste.
addEventListener('load', async () => {
  if (navigator.connection?.saveData) return;
  const toile = document.getElementById('scene');
  try {
    const { creerScene } = await import('./scene.js');
    animer(toile, creerScene(toile));
    toile.classList.add('prete');
  } catch (erreur) {
    console.info('Scène 3D indisponible, image fixe conservée.', erreur);
  }
});

// Le bouton sous la scène arrête ou relance la scène 3D et les vidéos (chaque vidéo a aussi son bouton).
document.getElementById('figer').addEventListener('click', () => {
  racine.classList.toggle('fige');
  racine.dispatchEvent(new Event('figer'));
});

// 4. LES VIDÉOS : elles jouent seulement à l'écran, et un bouton permet d'arrêter chacune.
// Avec « réduire les animations », elles attendent un clic. Sans JavaScript, le lecteur du navigateur reste affiché.
document.querySelectorAll('.film').forEach((cadre) => {
  const film = cadre.querySelector('video');
  const bouton = cadre.querySelector('.pause');
  const texte = bouton.querySelector('span');
  let voulue = !reduit.matches; // ce que le visiteur souhaite
  let visible = false;
  const etat = () => {
    bouton.classList.toggle('en-pause', film.paused);
    const anglais = racine.lang === 'en';
    texte.textContent = film.paused ? (anglais ? 'Play the video' : 'Lire la vidéo') : (anglais ? 'Pause the video' : 'Mettre la vidéo en pause');
  };
  const jouer = () => film.play().catch(etat); // refus possible (économie d'énergie) : le bouton reste sur « lire »
  const actualiser = () => { if (visible && voulue) jouer(); else film.pause(); };
  film.controls = false;
  bouton.hidden = false;
  film.addEventListener('play', etat);
  film.addEventListener('pause', etat);
  bouton.addEventListener('click', () => { voulue = film.paused; actualiser(); });
  racine.addEventListener('figer', () => { voulue = !racine.classList.contains('fige'); actualiser(); });
  new IntersectionObserver(([entree]) => { visible = entree.isIntersecting; actualiser(); }, { threshold: 0.3 }).observe(film);
  new MutationObserver(etat).observe(racine, { attributeFilter: ['lang'] });
  etat();
});

// 5. LA LANGUE
// Le français est lu dans la page au départ ; l'anglais n'est téléchargé que si le visiteur le demande.
{
  const bouton = document.getElementById('langue');
  // Pour chaque type de repère : comment lire et écrire le texte.
  const reperes = [
    ['data-t', (e) => e.innerHTML, (e, v) => { e.innerHTML = v; }],
    ['data-t-alt', (e) => e.alt, (e, v) => { e.alt = v; }],
    ['data-t-label', (e) => e.getAttribute('aria-label'), (e, v) => e.setAttribute('aria-label', v)],
    ['data-t-content', (e) => e.content, (e, v) => { e.content = v; }],
  ];
  const francais = {};
  for (const [attribut, lire] of reperes) {
    document.querySelectorAll(`[${attribut}]`).forEach((e) => { francais[e.getAttribute(attribut)] = lire(e); });
  }

  function appliquer(langue) {
    const textes = langue === 'en' ? window.TEXTES_EN : francais;
    for (const [attribut, , ecrire] of reperes) {
      document.querySelectorAll(`[${attribut}]`).forEach((e) => {
        const texte = textes[e.getAttribute(attribut)];
        if (texte !== undefined) ecrire(e, texte);
      });
    }
    racine.lang = langue;
    bouton.textContent = langue === 'en' ? 'FR' : 'EN';
    bouton.lang = langue === 'en' ? 'fr' : 'en';
    bouton.setAttribute('aria-label', langue === 'en' ? 'Lire cette page en français' : 'Read this page in English');
    // L'adresse garde la langue : on peut envoyer le lien ?lang=en à un recruteur.
    const adresse = new URL(location.href);
    if (langue === 'en') adresse.searchParams.set('lang', 'en'); else adresse.searchParams.delete('lang');
    try { history.replaceState(null, '', adresse); } catch { /* fichier ouvert sans serveur */ }
  }

  function choisir(langue) {
    if (langue === 'fr' || window.TEXTES_EN) { appliquer(langue); return; }
    const fichier = document.createElement('script');
    fichier.src = 'textes/en.js';
    fichier.onload = () => appliquer('en');
    fichier.onerror = () => fichier.remove(); // la page reste en français, un nouveau clic réessaie
    document.head.append(fichier);
  }

  bouton.addEventListener('click', () => choisir(racine.lang === 'en' ? 'fr' : 'en'));
  if (new URLSearchParams(location.search).get('lang') === 'en') choisir('en');
}
