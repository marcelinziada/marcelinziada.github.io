# Site personnel de Marcelin Gaus Tagne Ziada

Une page, en français et en anglais, qui présente mon parcours et mes projets d'électronique et de robotique.

## Technologies

HTML, CSS et JavaScript simples, sans étape de build. Une seule bibliothèque : Three.js, pour la 3D.

| Fichier | Rôle |
|---|---|
| `index.html` | La structure et les textes français |
| `textes/en.js` | Les textes anglais, avec les mêmes clés que `index.html` |
| `style.css` | Les couleurs, la mise en page et les animations simples |
| `scene.js` | La scène 3D de l'accueil : capteur, carte électronique et bras robotisé |
| `lib/three.js` | La bibliothèque 3D Three.js (licence MIT), réduite aux parties utilisées |
| `script.js` | Le chargement de la 3D, les vidéos, l'apparition des blocs et le changement de langue |
| `images/`, `videos/` | Mes photos et mes vidéos de projets |
| `favicon.svg` | Le logo MZ, en icône d'onglet |

## Voir le site en local

```
python -m http.server 8000
```

Puis ouvrir `http://localhost:8000`. La version anglaise a son propre lien : `?lang=en`.

## Méthode

Site réalisé avec Claude Code. J'ai choisi la direction visuelle, la structure et le contenu.
