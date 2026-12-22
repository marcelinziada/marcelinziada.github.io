// La scène 3D de l'accueil : un capteur à ultrasons mesure, la carte filtre le signal, le robot agit.
// Unités libres : x va vers la droite, y vers le haut, z vers le visiteur. Le sol est à y = 0.
import * as T from './lib/three.js';

const BLEU = 0x1b63f0;

// Un cylindre aux bords arrondis, comme une pièce usinée. Il est posé le long de l'axe y, centré.
function piece(rayon, hauteur, matiere, arrondi = 0.05) {
  const h = hauteur / 2, a = Math.min(arrondi, rayon / 2, h);
  const profil = [new T.Vector2(0, -h)];
  for (let i = 0; i <= 5; i++) {
    const t = (i / 5) * Math.PI / 2;
    profil.push(new T.Vector2(rayon - a + a * Math.sin(t), -h + a - a * Math.cos(t)));
  }
  for (let i = 0; i <= 5; i++) {
    const t = (i / 5) * Math.PI / 2;
    profil.push(new T.Vector2(rayon - a + a * Math.cos(t), h - a + a * Math.sin(t)));
  }
  profil.push(new T.Vector2(0, h));
  return ombrer(new T.Mesh(new T.LatheGeometry(profil, 48), matiere));
}
function bloc(l, h, p, matiere, arrondi = 0.03) {
  return ombrer(new T.Mesh(new T.RoundedBoxGeometry(l, h, p, 4, Math.min(arrondi, l / 2, h / 2, p / 2)), matiere));
}
function ombrer(objet) { objet.castShadow = true; objet.receiveShadow = true; return objet; }
function placer(parent, objet, x, y, z) { objet.position.set(x, y, z); parent.add(objet); return objet; }

function creerMatieres() {
  const std = (color, roughness, metalness = 0, plus = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...plus });
  return {
    coque: new T.MeshPhysicalMaterial({ color: 0xf1f3f6, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    sombre: std(0x23262c, 0.5, 0.35),
    bleu: new T.MeshPhysicalMaterial({ color: BLEU, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    alu: std(0xc9ced6, 0.28, 1),
    or: std(0xe2b04a, 0.3, 1),
    epoxy: std(0x15171b, 0.55),
    noir: std(0x0c0d10, 0.7),
    grille: std(0x3a3e46, 0.6, 0.7),
    voyant: std(0x9fd0ff, 0.3, 0, { emissive: 0x2f86ff, emissiveIntensity: 1 }),
  };
}

// Le dessus du circuit imprimé : pistes, vias et sérigraphie, dessinés dans une image.
function textureCarte(lissage) {
  const c = document.createElement('canvas');
  c.width = 1536; c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#07205c'; x.fillRect(0, 0, 1536, 1024);
  x.lineCap = x.lineJoin = 'round';
  const piste = (points, largeur = 9) => {
    x.strokeStyle = '#2f6be0'; x.lineWidth = largeur;
    x.beginPath(); points.forEach(([a, b]) => x.lineTo(a, b)); x.stroke();
    for (const [a, b] of [points[0], points.at(-1)]) {
      x.fillStyle = '#e2b858'; x.beginPath(); x.arc(a, b, 13, 0, 7); x.fill();
      x.fillStyle = '#0a1c44'; x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill();
    }
  };
  for (let i = 0; i < 8; i++) {
    const y = 400 + i * 32, e = (i - 3.5) * 74;
    piste([[70, 512 + e], [250 + Math.abs(e) * 0.4, 512 + e], [250 + Math.abs(e) * 0.4 + Math.abs(e - (y - 512)), y], [590, y]]);
    piste([[946, y], [1280 - Math.abs(e) * 0.4 - Math.abs(e - (y - 512)), y], [1280 - Math.abs(e) * 0.4, 512 + e], [1466, 512 + e]]);
  }
  for (let i = 0; i < 6; i++) {
    const a = 668 + i * 40, e = (i - 2.5) * 96;
    piste([[a, 334], [a, 250 - Math.abs(e) * 0.1], [a + e * 0.8, 130]], 7);
    piste([[a, 690], [a, 780 + Math.abs(e) * 0.1], [a + e * 0.8, 900]], 7);
  }
  x.strokeStyle = x.fillStyle = '#eef3ff';
  x.lineWidth = 4; x.strokeRect(562, 306, 412, 412);
  x.font = '600 64px system-ui, sans-serif'; x.fillText('MZ', 100, 130);
  x.font = '500 30px system-ui, sans-serif'; x.fillText('SIGNAL', 100, 176); x.fillText('CAPTEUR', 60, 975); x.fillText('ROBOT', 1330, 975);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = lissage;
  return t;
}
function textureTexte(lignes) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#15171b'; x.fillRect(0, 0, 512, 512);
  x.fillStyle = '#a9afba'; x.textAlign = 'center';
  lignes.forEach(([texte, taille, y]) => { x.font = `600 ${taille}px system-ui, sans-serif`; x.fillText(texte, 256, y); });
  x.beginPath(); x.arc(70, 442, 18, 0, 7); x.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return t;
}

// Une puce noire avec ses pattes métalliques sur les quatre côtés.
function creerPuce(m, cote, pattes, textes) {
  const g = new T.Group(), e = cote * 0.13, pas = cote * 0.86 / pattes;
  placer(g, bloc(cote, e, cote, m.epoxy, 0.02), 0, e * 0.75, 0);
  if (textes) {
    const face = new T.Mesh(new T.PlaneGeometry(cote * 0.92, cote * 0.92), new T.MeshStandardMaterial({ map: textureTexte(textes), roughness: 0.6 }));
    face.rotation.x = -Math.PI / 2;
    placer(g, face, 0, e * 1.25 + 0.002, 0);
  }
  const serie = new T.InstancedMesh(new T.BoxGeometry(cote * 0.14, e * 0.28, pas * 0.5), m.alu, pattes * 4);
  const o = new T.Object3D();
  for (let c = 0; c < 4; c++) for (let i = 0; i < pattes; i++) {
    const a = c * Math.PI / 2, d = (i - (pattes - 1) / 2) * pas, r = cote * 0.55;
    o.position.set(Math.cos(a) * r - Math.sin(a) * d, e * 0.22, Math.sin(a) * r + Math.cos(a) * d);
    o.rotation.y = -a; o.updateMatrix();
    serie.setMatrixAt(c * pattes + i, o.matrix);
  }
  serie.castShadow = true;
  g.add(serie);
  return g;
}

function creerCarte(m, lissage) {
  const g = new T.Group();
  const flanc = new T.MeshStandardMaterial({ color: 0x0a2866, roughness: 0.45 });
  placer(g, bloc(3.6, 0.1, 2.4, flanc, 0.04), 0, 0.3, 0);
  const dessus = new T.Mesh(new T.PlaneGeometry(3.54, 2.34), new T.MeshPhysicalMaterial({ map: textureCarte(lissage), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 0.45 }));
  dessus.rotation.x = -Math.PI / 2; dessus.receiveShadow = true;
  placer(g, dessus, 0, 0.352, 0);
  const y = 0.352;
  for (const a of [-1.62, 1.62]) for (const b of [-1.02, 1.02]) {
    placer(g, piece(0.09, 0.25, m.alu, 0.01), a, 0.125, b);
    placer(g, piece(0.1, 0.06, m.alu, 0.02), a, y + 0.03, b);
  }
  placer(g, creerPuce(m, 0.9, 12, [['MZ', 150, 250], ['FILTRE 01', 58, 340]]), 0, y, 0);
  // Condensateurs, quartz, résistances et connecteurs.
  for (const [a, b, r] of [[-0.95, -0.8, 0.15], [-0.6, -0.86, 0.12], [0.98, 0.82, 0.15]]) {
    placer(g, piece(r, r * 2.3, m.sombre, 0.03), a, y + r * 1.15, b);
    placer(g, piece(r * 0.9, 0.012, m.alu, 0.004), a, y + r * 2.3 + 0.004, b);
  }
  placer(g, bloc(0.42, 0.13, 0.18, m.alu, 0.06), 0.72, y + 0.065, -0.78);
  for (let i = 0; i < 7; i++) {
    const r = new T.Group();
    r.add(bloc(0.09, 0.05, 0.09, m.epoxy, 0.01));
    placer(r, bloc(0.035, 0.054, 0.094, m.alu, 0.005), -0.06, 0, 0);
    placer(r, bloc(0.035, 0.054, 0.094, m.alu, 0.005), 0.06, 0, 0);
    placer(g, r, -0.62 + i * 0.2, y + 0.027, i % 2 ? 0.72 : 0.84);
  }
  for (const cote of [-1, 1]) {
    placer(g, bloc(0.17, 0.2, 1.3, m.noir, 0.015), cote * 1.55, y + 0.1, 0);
    for (let i = 0; i < 8; i++) placer(g, bloc(0.045, 0.22, 0.045, m.or, 0.01), cote * 1.55, y + 0.28, (i - 3.5) * 0.155);
  }
  const voyant = placer(g, bloc(0.13, 0.07, 0.09, m.voyant, 0.02), 1.12, y + 0.035, -0.45);
  voyant.castShadow = false;
  return g;
}

// Le HC-SR04 : le capteur du radar de Marcelin.
function creerCapteur(m) {
  const g = new T.Group();
  const plaque = new T.MeshPhysicalMaterial({ color: 0x0b3fae, roughness: 0.4, clearcoat: 0.5 });
  placer(g, bloc(2, 0.95, 0.07, plaque, 0.03), 0, 0.98, 0);
  for (const x of [-0.56, 0.56]) {
    const oeil = new T.Group();
    oeil.rotation.x = Math.PI / 2;
    oeil.add(piece(0.37, 0.46, m.alu, 0.03));
    placer(oeil, piece(0.31, 0.02, m.noir, 0.005), 0, 0.226, 0);
    for (let r = 0.06; r < 0.3; r += 0.06) {
      const anneau = new T.Mesh(new T.TorusGeometry(r, 0.011, 8, 40), m.grille);
      anneau.rotation.x = Math.PI / 2;
      placer(oeil, anneau, 0, 0.24, 0);
    }
    placer(g, oeil, x, 0.98, 0.25);
  }
  placer(g, bloc(0.36, 0.1, 0.1, m.alu, 0.05), 0, 1.3, 0.07);
  placer(g, bloc(1, 0.3, 0.42, m.noir, 0.03), 0, 0.15, 0);
  for (let i = 0; i < 4; i++) placer(g, bloc(0.045, 0.34, 0.045, m.or, 0.01), (i - 1.5) * 0.17, 0.42, 0);
  return g;
}

const BRAS = 1.62, AVANT_BRAS = 1.42, PINCE = 0.98;

function creerRobot(m) {
  const g = new T.Group();
  placer(g, piece(0.78, 0.12, m.sombre, 0.03), 0, 0.06, 0);
  placer(g, piece(0.56, 0.5, m.coque, 0.08), 0, 0.36, 0);
  placer(g, piece(0.565, 0.05, m.bleu, 0.01), 0, 0.2, 0);
  for (let i = 0; i < 6; i++) placer(g, piece(0.05, 0.04, m.alu, 0.01), Math.cos(i * 1.047) * 0.67, 0.135, Math.sin(i * 1.047) * 0.67);

  // Une articulation : un tambour couché, avec un capot bleu de chaque côté.
  const articulation = (parent, r, l) => {
    const t = new T.Group();
    t.rotation.x = Math.PI / 2;
    t.add(piece(r, l, m.coque, 0.06));
    for (const s of [-1, 1]) {
      placer(t, piece(r * 0.86, 0.05, m.sombre, 0.01), 0, s * (l / 2 + 0.012), 0);
      placer(t, piece(r * 0.74, 0.07, m.bleu, 0.03), 0, s * (l / 2 + 0.04), 0);
    }
    parent.add(t);
  };
  const segment = (parent, l, r) => {
    placer(parent, piece(r, l, m.coque, 0.04), 0, l / 2, 0);
    placer(parent, piece(r * 1.13, 0.1, m.sombre, 0.02), 0, l * 0.27, 0);
    placer(parent, piece(r * 1.13, 0.1, m.sombre, 0.02), 0, l * 0.76, 0);
  };
  const tourelle = placer(g, new T.Group(), 0, 0.98, 0);
  placer(tourelle, piece(0.4, 0.4, m.coque, 0.05), 0, -0.24, 0);
  const epaule = new T.Group(), coude = new T.Group(), poignet = new T.Group();
  tourelle.add(epaule);
  articulation(epaule, 0.4, 0.78); segment(epaule, BRAS, 0.235);
  placer(epaule, coude, 0, BRAS, 0);
  articulation(coude, 0.32, 0.64); segment(coude, AVANT_BRAS, 0.185);
  placer(coude, poignet, 0, AVANT_BRAS, 0);
  articulation(poignet, 0.235, 0.48);
  placer(poignet, piece(0.17, 0.3, m.coque, 0.03), 0, 0.27, 0);
  placer(poignet, piece(0.19, 0.06, m.bleu, 0.01), 0, 0.43, 0);
  placer(poignet, bloc(0.56, 0.18, 0.3, m.sombre, 0.04), 0, 0.54, 0);
  const doigts = [-1, 1].map((s) => {
    const d = new T.Group();
    placer(d, bloc(0.09, 0.4, 0.2, m.alu, 0.025), s * 0.05, 0.78, 0);
    placer(d, bloc(0.04, 0.2, 0.18, m.noir, 0.015), -s * 0.005, 0.88, 0);
    poignet.add(d);
    return d;
  });
  const tenue = creerPuce(m, 0.3, 5);
  tenue.rotation.x = Math.PI;
  placer(poignet, tenue, 0, 0.98, 0);
  doigts[0].position.x = -0.2; doigts[1].position.x = 0.2;

  // Cinématique inverse : on donne la position voulue de la pince, on calcule les angles.
  g.viser = (cible) => {
    const dx = cible.x - g.position.x, dz = cible.z - g.position.z;
    tourelle.rotation.y = Math.atan2(-dz, dx);
    const r = Math.hypot(dx, dz), h = cible.y + PINCE - 0.98;
    const d = Math.min(Math.hypot(r, h), BRAS + AVANT_BRAS - 0.02);
    const angle = Math.atan2(h, r) + Math.acos((BRAS ** 2 + d ** 2 - AVANT_BRAS ** 2) / (2 * BRAS * d));
    const pli = Math.PI - Math.acos((BRAS ** 2 + AVANT_BRAS ** 2 - d ** 2) / (2 * BRAS * AVANT_BRAS));
    epaule.rotation.z = angle - Math.PI / 2;
    coude.rotation.z = -pli;
    poignet.rotation.z = -Math.PI / 2 - (angle - pli); // la pince reste verticale
  };
  return g;
}

// Au-dessus de la carte, les signaux prennent de la hauteur pour passer par-dessus les composants.
function pente(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function survol(x) {
  return x < -0.75 ? pente(-3, -2.6, x) * pente(-1.15, -1.5, x) : pente(-0.35, 0, x) * pente(2, 1.2, x);
}

// Un signal en relief : un tube dont on recalcule la forme à chaque image.
function creerSignal(matiere, rayon, debut, fin) {
  const N = 260, C = 8;
  const positions = new Float32Array((N + 1) * C * 3), normales = new Float32Array((N + 1) * C * 3), faces = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < C; j++) {
    const a = i * C + j, b = i * C + (j + 1) % C;
    faces.push(a, b, a + C, b, b + C, a + C);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('normal', new T.BufferAttribute(normales, 3).setUsage(T.DynamicDrawUsage));
  geo.setIndex(faces);
  const tube = new T.Mesh(geo, matiere);
  tube.castShadow = true; tube.frustumCulled = false;
  const xs = new Float32Array(N + 1), ys = new Float32Array(N + 1);
  tube.tracer = (valeur) => {
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      xs[i] = debut.x + (fin.x - debut.x) * u;
      const enveloppe = Math.min(1, u * 7, (1 - u) * 7); // le signal naît et meurt sur les composants
      const haut = survol(xs[i]), base = debut.y + (fin.y - debut.y) * u;
      ys[i] = base + (1.28 - base) * haut + valeur(xs[i]) * enveloppe * (1 - 0.4 * haut);
    }
    for (let i = 0; i <= N; i++) {
      const a = Math.max(0, i - 1), b = Math.min(N, i + 1);
      const dx = xs[b] - xs[a], dy = ys[b] - ys[a], l = Math.hypot(dx, dy), z = debut.z + (fin.z - debut.z) * (i / N);
      for (let j = 0; j < C; j++) {
        const t = (j / C) * Math.PI * 2, k = (i * C + j) * 3;
        normales[k] = -dy / l * Math.cos(t); normales[k + 1] = dx / l * Math.cos(t); normales[k + 2] = Math.sin(t);
        positions[k] = xs[i] + normales[k] * rayon; positions[k + 1] = ys[i] + normales[k + 1] * rayon; positions[k + 2] = z + normales[k + 2] * rayon;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
  };
  return tube;
}

export function creerScene(toile) {
  const rendu = new T.WebGLRenderer({ canvas: toile, alpha: true, antialias: true });
  rendu.toneMapping = T.NeutralToneMapping;
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = T.PCFShadowMap;

  const scene = new T.Scene();
  const studio = new T.PMREMGenerator(rendu);
  scene.environment = studio.fromScene(new T.RoomEnvironment(), 0.04).texture; // les reflets d'un studio photo
  scene.environmentIntensity = 0.62;
  studio.dispose();
  const soleil = new T.DirectionalLight(0xfff6ea, 1.9);
  soleil.position.set(-4, 8, 4.5);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -8, right: 8, top: 5, bottom: -4, near: 1, far: 18 });
  soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.02; soleil.shadow.radius = 9;
  scene.add(soleil);
  const contre = new T.DirectionalLight(0x8fb4ff, 1.1); // un contre-jour bleuté détache les volumes
  contre.position.set(5, 4, -6);
  scene.add(contre);
  const sol = new T.Mesh(new T.PlaneGeometry(40, 14), new T.ShadowMaterial({ opacity: 0.16 }));
  sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true;
  scene.add(sol);

  const m = creerMatieres();
  const capteur = placer(scene, creerCapteur(m), -5, 0, 0);
  capteur.rotation.y = 0.42;
  const carte = placer(scene, creerCarte(m, rendu.capabilities.getMaxAnisotropy()), -0.75, 0, 0.1);
  carte.rotation.y = -0.12;
  const robot = placer(scene, creerRobot(m), 4.3, 0, -0.35);

  const gris = new T.MeshStandardMaterial({ color: 0x9aa1ad, roughness: 0.35, metalness: 0.5 });
  const lumineux = new T.MeshStandardMaterial({ color: BLEU, roughness: 0.25, emissive: BLEU, emissiveIntensity: 0.55 });
  const brut = creerSignal(gris, 0.026, new T.Vector3(-3.95, 1.15, 0.2), new T.Vector3(-1.15, 0.72, 0.1));
  const filtre = creerSignal(lumineux, 0.05, new T.Vector3(-0.35, 0.72, 0.1), new T.Vector3(3.78, 0.5, 0.1));
  scene.add(brut, filtre);

  const camera = new T.PerspectiveCamera(22, 1, 1, 80);
  const regard = new T.Vector3(), cible = new T.Vector3(), souris = new T.Vector2(), douce = new T.Vector2();
  let temps = 1.4, distance = 20, cote = 0, hauteurVue = 0.24;
  const propre = (x) => Math.sin(x * 2.6 - temps * 2.1) * 0.3 + Math.sin(x * 1.1 - temps * 1.1) * 0.12;
  const bruit = (x) => (Math.sin(x * 31 + temps * 8) + Math.sin(x * 47 - temps * 11) + Math.sin(x * 19 + temps * 5)) * 0.075;

  function dessiner(ecart) {
    temps += ecart;
    douce.lerp(souris, ecart ? Math.min(1, ecart * 4) : 1);
    brut.tracer((x) => propre(x) + bruit(x));
    filtre.tracer(propre);
    const mesure = propre(3.2); // la dernière valeur du signal : c'est elle qui commande le robot
    m.voyant.emissiveIntensity = 0.6 + Math.max(0, mesure) * 9;
    cible.set(1.95 + douce.x * 0.45 + Math.sin(temps * 0.55) * 0.2, 1.3 + mesure * 1.2 - douce.y * 0.3, 0.65 + Math.sin(temps * 0.4) * 0.2);
    robot.viser(cible);
    camera.position.set(regard.x + Math.sin(cote) * distance * 0.97 + douce.x * 0.9, 1.35 + distance * hauteurVue - douce.y * 0.35, Math.cos(cote) * distance * 0.97);
    camera.lookAt(regard);
    rendu.render(scene, camera);
  }

  function ajuster() {
    const { width: l, height: h } = toile.getBoundingClientRect();
    if (!l || !h) return;
    rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    rendu.setSize(l, h, false);
    camera.aspect = l / h;
    camera.updateProjectionMatrix();
    // Écran large : la chaîne vue de face. Téléphone : vue de trois quarts, pour que tout tienne en largeur.
    const large = camera.aspect > 2, demi = Math.tan(camera.fov * Math.PI / 360);
    cote = large ? 0 : 0.72;
    hauteurVue = large ? 0.24 : 0.5;
    distance = Math.max((large ? 11.9 : 10.2) / (2 * demi * camera.aspect), (large ? 3.95 : 7) / (2 * demi));
    regard.set(large ? -0.45 : 0.05, large ? 1.42 : 1.1, 0);
    dessiner(0);
  }
  new ResizeObserver(ajuster).observe(toile);
  addEventListener('pointermove', (e) => {
    souris.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });
  ajuster();
  return dessiner;
}
