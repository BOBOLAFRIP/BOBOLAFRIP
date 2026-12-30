// Réglages lus en direct par tout le jeu : foule, sons, commandes. Le panneau d'options écrit ici, les autres fichiers lisent à chaque image.
(function (HO) {
  HO.OPT = {
    foule: 1, // quantité de passants et de voyageurs : 0 (peu) à 2 (énormément)
    son: { general: 1, effets: 1, ambiance: 1, musique: 0.6 },
    verrou: true, // Sauter peut se bloquer
  };
})(typeof window === 'undefined' ? (globalThis.HO = globalThis.HO || {}) : (window.HO = window.HO || {}));
