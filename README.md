# Hors Orbite

Jeu d'aventure en 3D dans le navigateur, sur PC et sur téléphone. Un pilote échoué sur une île suspendue doit retrouver trois cœurs d'étoile, affronter le Gardien et rallumer le Phare pour rentrer chez lui.

Pour jouer : ouvrir `index.html` (rien à installer).

## Commandes

| | PC | Téléphone | Manette |
|---|---|---|---|
| Marcher, courir | ZQSD ou flèches, Maj | joystick à gauche, poussé à fond pour courir | stick gauche |
| Regarder | souris | glisser à droite | stick droit |
| Sauter (deux fois : jetpack) | Espace | Sauter | A |
| Frapper, renvoyer un tir | clic gauche ou J | Frapper | X |
| Agir, parler | E | Agir | B ou Y |
| Pause, son | Échap, M | boutons en haut | Start |

La partie se sauvegarde toute seule dans le navigateur.

## Rendu

- **Ray tracing** (`js/rt.js`) : reflets sur les dalles et les cristaux, lumière indirecte et ombrage de contact. Les rayons sont calculés dans un shader à travers un arbre de volumes (BVH) ; les navigateurs ne donnent pas accès aux unités RTX.
- **Textures 4K** (`js/tex4k.js`) : sol, roche et pierre peints en 4096 × 4096 par la carte graphique au chargement, donc rien à télécharger.
- PBR, normal et alpha mapping, ombres portées, éclairage par image, vernis, émissif, miroir plan du lac, lumière volumétrique, particules sur carte graphique.

| Niveau | Textures | Ray tracing |
|---|---|---|
| Léger | 1K | non |
| Moyen (Auto sur téléphone) | 2K | allégé |
| Maximum (Auto sur PC) | 4K, relief en 2K sur téléphone | complet |

En Auto, le jeu baisse la définition puis le niveau si l'image ralentit.

## Fichiers

- `js/adv-core.js` : île, règles, ennemis, énigme, sauvegarde (aucun affichage)
- `js/island.js` : décor, modélisé en code
- `js/cast.js` : corps, vêtements et textures des personnages (7 Mo, produit par `tools/build-cast.py`)
- `js/hero.js` : matières et animation des personnages, sentinelles
- `js/postfx.js`, `js/mirror.js`, `js/particles.js`, `js/textures.js`, `js/geo.js` : outils de rendu
- `js/audio.js` : musique et bruitages synthétisés
- `js/main.js` : commandes, caméra, interface, boucle

## Personnages

Les corps, vêtements et textures de peau partent des données de base de [MakeHuman](https://github.com/makehumancommunity/makehuman) (Data Collection AB, Joel Palmius, Jonas Hauquier), placées dans le domaine public (CC0). `tools/build-cast.py` les ajuste, les recolore, ajoute protections, barbe, cape et armure, puis écrit `js/cast.js` :

`python3 tools/build-cast.py <dossier assets du paquet ara3d-data>` (numpy, scipy, pillow, trimesh, embreex)

La marche et la course suivent des courbes d'angles d'articulations, calculées en direct.

## Test

`node tests/adv.js` : un robot joue l'aventure du début à la fin sur trois parties.

L'ancienne version, un jeu de course, reste dans l'historique git (commit `d5dd425`).
