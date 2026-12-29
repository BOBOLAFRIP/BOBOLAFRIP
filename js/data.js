// Contenu du jeu : voitures, circuits, rivaux. C'est ici qu'on règle l'équilibrage.
(function (HO) {
  // vmax en m/s (×3,6 = km/h), acc en m/s², grip = adhérence, turn = agilité, nitro = réserve
  HO.CARS = [
    { id: 'comete', name: 'Comète', price: 0, color: '#ff3b5c', wing: 0, wide: 1, low: 0,
      desc: 'Équilibrée, elle pardonne les erreurs.', vmax: 76, acc: 27, grip: 7.2, turn: 1.0, nitro: 1.0 },
    { id: 'quasar', name: 'Quasar', price: 2500, color: '#12d6c5', wing: 1, wide: 1.04, low: 0.03,
      desc: 'Reine du drift, elle avale les épingles.', vmax: 78, acc: 30, grip: 7.8, turn: 1.12, nitro: 1.1 },
    { id: 'supernova', name: 'Supernova', price: 6000, color: '#ffc21a', wing: 2, wide: 1.08, low: 0.06,
      desc: 'Une fusée en ligne droite, nerveuse en virage.', vmax: 85, acc: 32, grip: 7.0, turn: 1.0, nitro: 1.25 },
  ];
  HO.PAINTS = ['#ff3b5c', '#ff7a1a', '#ffc21a', '#b6f22e', '#12d6c5', '#2f8bff', '#f04bd8', '#e9eef5'];

  HO.UPGRADES = [
    { id: 'engine', name: 'Moteur', desc: 'vitesse et accélération' },
    { id: 'tyres', name: 'Pneus', desc: 'adhérence et agilité' },
    { id: 'nitro', name: 'Nitro', desc: 'réserve plus longue' },
  ];
  HO.UPGRADE_COST = [600, 1400, 2800];

  // Fiche réelle d'une voiture une fois ses améliorations posées
  HO.specOf = function (car, up) {
    up = up || {};
    const e = up.engine || 0, t = up.tyres || 0, n = up.nitro || 0;
    return {
      vmax: car.vmax * (1 + 0.025 * e), acc: car.acc * (1 + 0.07 * e),
      grip: car.grip * (1 + 0.06 * t), turn: car.turn * (1 + 0.035 * t),
      nitro: car.nitro * (1 + 0.14 * n),
    };
  };

  HO.LEVELS = [
    { id: 'easy', name: 'Facile', pace: 0.88, pay: 0.7 },
    { id: 'normal', name: 'Normal', pace: 0.95, pay: 1 },
    { id: 'hard', name: 'Expert', pace: 1.02, pay: 1.6 },
  ];
  HO.PRIZES = [1200, 800, 500, 300, 200, 100];
  HO.LAPS = 3;

  HO.RIVALS = [
    { name: 'Vega', color: '#2f8bff', car: 1, skill: 1.0 },
    { name: 'Kessler', color: '#ffc21a', car: 2, skill: 0.985 },
    { name: 'Nox', color: '#b6f22e', car: 0, skill: 0.97 },
    { name: 'Mira', color: '#f04bd8', car: 1, skill: 0.955 },
    { name: 'Orion', color: '#ff7a1a', car: 0, skill: 0.94 },
  ];

  // pts : points de passage [x, hauteur, z]. La route les relie en boucle.
  HO.TRACKS = [
    { id: 'helios', name: "Boucle d'Hélios", desc: 'Large et rapide, idéale pour débuter.', sky: 'planet',
      a: '#19e3ff', b: '#ff6a2b', ground: '#0b2233', deep: '#041019', cloud: '#0f6f86', cloud2: '#e2562a', planet: ['#ff9a4d', '#c2361f', '#ffe0b0'],
      pts: [[0, 0, 0], [0, 0, -280], [70, 10, -500], [270, 30, -620], [490, 42, -520], [540, 30, -290], [430, 10, -110], [450, 0, 90], [600, -10, 270], [550, -20, 490], [310, -22, 560], [110, -10, 440], [10, 0, 230]] },
    { id: 'ceinture', name: 'Ceinture d\u2019Io', desc: 'Chicanes serrées entre les astéroïdes.', sky: 'belt',
      a: '#c8ff2e', b: '#ff2f86', ground: '#24101f', deep: '#0d050c', cloud: '#8c1c55', cloud2: '#c98a1a', planet: ['#e9d84a', '#8a6a12', '#fff3a0'],
      pts: [[0, 0, 0], [0, 4, -240], [-90, 14, -400], [-60, 26, -570], [110, 36, -640], [250, 38, -540], [240, 34, -370], [340, 28, -240], [500, 22, -290], [640, 12, -200], [620, 0, -20], [470, -12, 60], [400, -22, 210], [470, -28, 380], [360, -30, 520], [180, -24, 470], [130, -14, 320], [20, -4, 210]] },
    { id: 'gouffre', name: 'Bord du gouffre', desc: 'Un pont, des épingles et un trou noir.', sky: 'hole',
      a: '#ffb02e', b: '#3d7bff', ground: '#0c1026', deep: '#03040c', cloud: '#1b3fa8', cloud2: '#b35312', planet: ['#ffd27a', '#ff7a1a', '#ffffff'],
      pts: [[0, 0, 0], [0, 0, -320], [40, 6, -560], [200, 16, -700], [370, 26, -620], [380, 34, -430], [260, 40, -290], [60, 44, -190], [-170, 46, -200], [-320, 44, -330], [-480, 36, -300], [-540, 22, -110], [-420, 10, 30], [-260, 0, 110], [-280, -10, 290], [-170, -14, 430], [-20, -8, 350], [0, -2, 180]] },
  ];
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
