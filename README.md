# Hors Orbite

Course arcade en 3D sur des circuits néon suspendus dans l'espace. Cinq rivaux, trois tours, du drift, de la nitro et un garage. Jouable au clavier, à la manette ou au doigt.

## Jouer

Ouvre `index.html` dans un navigateur récent. Rien à installer.

| Action | Clavier | Manette |
| --- | --- | --- |
| Accélérer, freiner | ↑ ↓ ou Z S | RT, LT |
| Tourner | ← → ou Q D | stick gauche |
| Drift (recharge la nitro) | Espace en tournant | A ou RB |
| Nitro | Maj ou N | B ou X |
| Caméra, son, pause | C, M, Échap | |

Sur téléphone, la voiture accélère toute seule et des boutons apparaissent à l'écran.

## Graphismes

Le menu Course propose quatre réglages. **Auto** choisit selon l'appareil et baisse la qualité si l'image saccade.

| Niveau | Ombres | Reflets au sol | Lumière volumétrique | Particules |
| --- | --- | --- | --- | --- |
| Léger | non | ciel seulement | non | 1 000 |
| Moyen | 1024 px | 35 % | 10 pas | 2 500 |
| Maximum | 2048 px | 50 % | 22 pas | 6 000 |

Les valeurs se règlent dans `GFX`, en haut de `js/main.js`.

## Modifier le jeu

- `js/data.js` : voitures, prix, rivaux, difficulté et circuits. Pour créer un circuit, il suffit d'ajouter une liste de points.
- `js/track.js` et `js/physics.js` : tracé de la route et conduite.
- `js/world.js`, `js/carmesh.js` : décor et voitures.
- `js/textures.js` : textures PBR générées en code (relief, rugosité, métal, transparence).
- `js/mirror.js` : réflexion planaire de la route mouillée.
- `js/particles.js` : particules calculées par la carte graphique.
- `js/postfx.js` : lumière volumétrique, halo, flou de vitesse.
- `js/audio.js` : moteur et musique, entièrement synthétisés.
- `js/main.js` : menus, caméra, commandes, sauvegarde (dans le navigateur).

Après un réglage, `node tests/sim.js` fait courir des voitures virtuelles sur chaque circuit et vérifie que tout reste jouable.

Three.js (licence MIT) est inclus dans `vendor/`.
