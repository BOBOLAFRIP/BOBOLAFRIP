#!/usr/bin/env python3
# Fabrique js/sons.js et js/musique.js à partir de sons libres enregistrés (aucun son n'est calculé par le jeu).
# Usage : python3 -I tools/build-sons.py DOSSIER_DES_PAQUETS [clé ...]   (avec des clés : ne refait que celles-ci dans le cache)
# Il faut ffmpeg (avec libmp3lame), numpy et scipy. DOSSIER_DES_PAQUETS contient les paquets extraits, voir SOURCES.
# Chaque son : une famille, puis ses variantes. Une variante = une ou plusieurs couches L(fichier, réglages) mélangées.
import base64, hashlib, json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 44100  # fréquence de travail

# ---------------------------------------------------------------- Sources et licences : préfixe -> dossier, titre, auteurs, licence, adresse
SOURCES = {
    'Z': ('0ad-data/a/audio/', '0 A.D.', 'Wildfire Games', 'CC BY-SA 3.0', 'http://www.wildfiregames.com/'),
    'X': ('megaglest-data/usr/share/games/megaglest/', 'MegaGlest', 'The Glest Team, The MegaGlest Team', 'CC BY-SA 3.0', 'https://megaglest.org/'),
    'U': ('unknown-horizons/usr/share/unknown-horizons/content/audio/', 'Unknown Horizons', 'The Unknown Horizons Team', 'CC BY-SA 3.0', 'http://www.unknown-horizons.org/'),
    'M': ('minetest-data/usr/share/games/minetest/games/minetest_game/mods/', 'Minetest Game', '', '', 'https://www.minetest.net/'),
    'G': ('gse/package/public/sounds/', 'game-sound-effects', 'Kenney (kenney.nl), auteurs OpenGameArt, clips Freesound (FSD50K)', 'CC0 1.0', 'https://kenney.nl/'),
    'F': ('fast/package/sounds/', 'SFX Kit', 'Wyzowl', 'CC0 1.0', 'https://github.com/wyzowl/sfx-kit'),
    'P': ('sonic-pi-samples/usr/share/sonic-pi/samples/', 'Échantillons de Sonic Pi (freesound.org)', '', '', 'https://freesound.org/'),
}
# Dans ces deux paquets, l'auteur change d'un fichier à l'autre : début du nom -> (auteurs, licence)
DETAIL = {
    'M:default/sounds/default_break_glass': ('cmusounddesign, Tomlija, lsprice', 'CC BY 3.0'),
    'M:default/sounds/default_dirt_footstep': ('Mito551', 'CC BY-SA 3.0'),
    'M:default/sounds/default_grass_footstep': ('Mito551', 'CC BY-SA 3.0'),
    'M:default/sounds/default_gravel_footstep': ('Mito551', 'CC BY-SA 3.0'),
    'M:default/sounds/default_wood_footstep': ('Mito551', 'CC BY-SA 3.0'),
    'M:default/sounds/default_metal_footstep': ('mypantsfelldown', 'CC0 1.0'),
    'M:default/sounds/default_dug_metal': ('Iwan Gabovitch (qubodup)', 'CC0 1.0'),
    'M:default/sounds/default_tool_breaks': ('HerbertBoland', 'CC BY 3.0'),
    'M:default/sounds/default_water_footstep': ('AGFX', 'CC BY 3.0'),
    'M:default/sounds/default_snow_footstep': ('Ryding', 'CC0 1.0'),
    'M:default/sounds/default_sand_footstep': ('worthahep88', 'CC0 1.0'),
    'M:default/sounds/default_hard_footstep': ('Erdie', 'CC BY 3.0'),
    'M:default/sounds/default_ice_dig': ('dheming', 'CC BY 3.0'),
    'M:default/sounds/default_ice_footstep': ('InspectorJ', 'CC BY 3.0'),
    'M:default/sounds/default_ice_dug': ('Angel_Perez_Grandi', 'CC BY 3.0'),
    'M:default/sounds/default_gravel_du': ('lolamadeus', 'CC0 1.0'),
    'M:env_sounds/sounds/env_sounds_water': ('Yuval', 'CC0 1.0'),
    'M:env_sounds/sounds/env_sounds_lava': ('Halion', 'CC0 1.0'),
    'M:fire/sounds/fire_small': ('dobroide', 'CC BY 3.0'),
    'M:fire/sounds/fire_large': ('Dynamicell', 'CC BY 3.0'),
    'M:fire/sounds/fire_fire': ('Dynamicell', 'CC BY 3.0'),
    'M:tnt/sounds/tnt_explode': ('steveygos93', 'CC0 1.0'),
    'M:tnt/sounds/tnt_gunpowder_burning': ('frankelmedico', 'CC0 1.0'),
    'M:doors/sounds/doors_steel_door': ('HazMatt', 'CC BY 3.0'),
    'P:ambi_glass_hum': ('kaligari', 'CC0 1.0'), 'P:ambi_haunted_hum': ('kaligari', 'CC0 1.0'),
    'P:ambi_dark_woosh': ('EcoDTR', 'CC0 1.0'), 'P:ambi_swoosh': ('Halgrimm', 'CC0 1.0'),
    'P:ambi_glass_rub': ('ani_music', 'CC0 1.0'),
}

SONS, LITS, INFO = {}, {}, {}
EXT = {}  # chemin sans extension -> avec


class L:  # une couche : fichier, gain (dB), départ, extrait t=(début, fin), passe-haut, passe-bas, vitesse, fondus, à l'envers, en boucle sur rep secondes
    def __init__(s, src, g=0, at=0, t=None, hp=70, lp=0, v=1, fi=0.002, fo=0.03, inv=False, rep=0):
        s.src, s.g, s.at, s.t, s.hp, s.lp, s.v, s.fi, s.fo, s.inv, s.rep = src, g, at, t, hp, lp, v, fi, fo, inv, rep

    def __repr__(s):
        return repr(sorted(s.__dict__.items()))


def son(cle, *variantes, dur=0, kb=48, hz=32000, cible=-17):  # coup bref ; cible = force sur les 100 ms les plus fortes
    SONS[cle] = [v if isinstance(v, list) else [v if isinstance(v, L) else L(v)] for v in variantes]; INFO[cle] = (dur, kb, hz, cible)


def lit(cle, T, *couches, x=1.0, kb=40, hz=32000, cible=-23, plat=0):  # boucle de T secondes, raccord fondu sur x secondes ; plat : houle plus lente que ces secondes, aplanie
    son(cle, [c if isinstance(c, L) else L(c) for c in couches], kb=kb, hz=hz, cible=cible); LITS[cle] = (T, x, plat)


def suite(motif, *n):  # noms numérotés
    return [motif % k for k in n]


exec(compile(open(os.path.join(HERE, 'sons-liste.py'), encoding='utf-8').read(), 'sons-liste.py', 'exec'))

# ---------------------------------------------------------------- Traitement
MEM = {}


def fichier(src):
    p, r = src.split(':', 1); d = os.path.join(BASE, SOURCES[p][0], r)
    for e in ('', '.ogg', '.mp3', '.wav', '.flac'):
        if os.path.isfile(d + e): return d + e
    return None


def lire(src):
    if src not in MEM:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', fichier(src), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
        MEM[src] = np.frombuffer(r.stdout, np.float32).astype(np.float64)
        if len(MEM[src]) < 50: raise SystemExit('illisible : ' + src)
    return MEM[src]


def filtre(x, f, genre, ordre=2):
    return signal.sosfilt(signal.butter(ordre, f, genre, fs=SR, output='sos'), x)


def fondu(x, fi, fo):
    x = x.copy(); a, b = min(len(x), int(fi * SR)), min(len(x), int(fo * SR))
    if a: x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b: x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


def boucler(x, T, X):  # raccord à puissance constante : la fin se fond dans le début
    n, k = int(T * SR), int(X * SR); x = np.pad(x, (0, max(0, n + k - len(x)))); a = np.linspace(0, np.pi / 2, k); y = x[:n].copy(); y[:k] = x[:k] * np.sin(a) + x[n:n + k] * np.cos(a); return y


def force(x, lit=False):  # sonie : oreille moins sensible aux graves, moyenne ou 100 ms les plus fortes
    y = filtre(x, 90, 'highpass'); y = y + 0.6 * filtre(y, 1800, 'highpass', 1); w = int(0.1 * SR)
    if lit: return 10 * np.log10((y ** 2).mean() + 1e-12)
    c = np.cumsum(np.pad(y ** 2, (w, w))); return 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-12)


def couche(c):
    x = lire(c.src)
    if c.t: x = x[int(c.t[0] * SR):int(c.t[1] * SR)]
    if c.hp: x = filtre(x, c.hp, 'highpass')
    if c.lp: x = filtre(x, c.lp, 'lowpass')
    if c.v != 1: x = np.interp(np.arange(0, len(x) - 1, c.v), np.arange(len(x)), x)
    if c.inv: x = x[::-1]
    x = fondu(x, c.fi, c.fo)
    if c.rep:
        n = int(c.rep * SR); X = min(0.7, len(x) / SR * 0.2); u = boucler(x, len(x) / SR - X, X); x = np.tile(u, -(-n // len(u)))[:n]
    return x * 10 ** ((c.g - force(x, bool(c.rep))) / 20)


def aplanir(x, s):  # ramène presque partout la même force : la boucle n'a plus de passage qui se reconnaisse
    w = int(s * SR); e = np.sqrt(signal.fftconvolve(np.pad(x ** 2, (w, w), 'reflect'), np.hanning(w) / np.hanning(w).sum(), 'same')[w:-w].clip(1e-12)); return x * np.clip((np.median(e) / e) ** 0.85, 0.25, 4)


VIF = ('pas-', 'imp-', 'parade', 'atterrit', 'attrape', 'refus', 'page', 'encaisse', 'blesse', 'plouf', 'armure-grain', 'armure-verrou', 'e-goutte', 'e-branche', 'decroche', 'klaxon')  # doivent tomber juste avec le geste


def talonner(y):  # coupe le frôlement qui précède le choc : le coup arrive au plus 12 ms après le début
    n = SR // 200; e = np.sqrt((y[:len(y) // n * n].reshape(-1, n) ** 2).mean(1)); a = int(np.argmax(e >= 0.5 * e.max())) * n - int(0.012 * SR)
    return fondu(y[a:], 0.006, 0) if a > 0 else y


def limiter(x, m=0.89):  # arrondit les crêtes au lieu de les couper
    k = m * 0.72; a = np.abs(x); return np.where(a <= k, x, np.sign(x) * (k + (m - k) * np.tanh((a - k) / (m - k))))


def rendre(cle, couches):
    dur, kb, hz, cible = INFO[cle]; L_ = LITS.get(cle); t = [couche(c) for c in couches]
    n = max(len(x) + int(c.at * SR) for x, c in zip(t, couches)); y = np.zeros(n)
    for x, c in zip(t, couches): i = int(c.at * SR); y[i:i + len(x)] += x
    if L_:
        T, X, plat = L_
        if n < int((T + X) * SR) - 2: raise SystemExit('%s : %.2f s pour une boucle de %.2f' % (cle, n / SR, T + X))
        if plat: y = aplanir(y[:int((T + X) * SR)], plat)
        y = boucler(y, T, X); y *= 10 ** ((cible - force(y, True)) / 20); y = limiter(y); k = int(0.12 * SR); y = np.concatenate([y[-k:], y, y[:k]])  # la boucle déborde des deux côtés : le retard du codeur ne s'entend pas
    else:
        e = np.abs(y); m = e.max(); on = np.where(e > m * 0.012)[0]; y = y[max(0, on[0] - 60):on[-1] + 200]
        if dur: y = y[:int(dur * SR)]
        y = fondu(y, 0.0015, min(0.25, len(y) / SR * 0.3)); g = 10 ** ((cible - force(y)) / 20); y = limiter(y * min(g, 1.35 / np.abs(y).max()))
        if cle.startswith(VIF): y = talonner(y)
    return y


def coder(y, kb, hz):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', str(hz), '-c:a', 'libmp3lame', '-b:a', '%dk' % kb, '-compression_level', '0', '-write_xing', '0', '-id3v2_version', '0', '-write_id3v1', '0', '-f', 'mp3', '-'], input=y.astype(np.float32).tobytes(), capture_output=True)
    if r.returncode: raise SystemExit(r.stderr.decode())
    return r.stdout


def faire(cle):
    out = []
    for v in SONS[cle]:
        h = hashlib.sha1((repr(v) + repr(INFO[cle]) + repr(LITS.get(cle)) + open(__file__, encoding='utf-8').read().split('# ---------------------------------------------------------------- Traitement')[1]).encode()).hexdigest(); f = os.path.join(CACHE, h + '.mp3')
        if not os.path.exists(f):
            b = coder(rendre(cle, v), INFO[cle][1], INFO[cle][2]); open(f, 'wb').write(b)
        out.append(open(f, 'rb').read())
    return cle, out


def auteur(src):
    p = src.split(':', 1)[0]
    if p in 'MP':
        for d, (a, l) in DETAIL.items():
            if src.startswith(d): return (SOURCES[p][1], a, l, SOURCES[p][4])
        raise SystemExit('pas de licence notée pour ' + src)
    return (SOURCES[p][1], SOURCES[p][2], SOURCES[p][3], SOURCES[p][4])


def ecrire(nom, objet, cles, res, tete, infos=''):
    with open(os.path.join(HERE, '..', 'js', nom), 'w', encoding='utf-8') as f:
        f.write(tete + '(function (HO) { const S = HO.%s = HO.%s || {}; HO.SONS_BOUCLES = HO.SONS_BOUCLES || {};\n' % (objet, objet))
        for k in cles: f.write("S['%s'] = [%s];\n" % (k, ', '.join("'" + base64.b64encode(b).decode() + "'" for b in res[k])))
        f.write('Object.assign(HO.SONS_BOUCLES, %s);\n' % json.dumps({k: [0.12, round(0.12 + int(LITS[k][0] * SR) / SR, 6)] for k in cles if k in LITS}))
        f.write(infos + '})(typeof window === \'undefined\' ? global.HO : window.HO);\n')


if __name__ == '__main__':
    BASE = sys.argv[1]; CACHE = os.environ.get('SONS_CACHE') or os.path.join(tempfile.gettempdir(), 'cache-sons'); os.makedirs(CACHE, exist_ok=True)
    perdus = []
    for k in SONS:
        for v in SONS[k]:
            for c in v:
                auteur(c.src)
                if not fichier(c.src): perdus.append(k + ' ' + c.src)
    if perdus: raise SystemExit('introuvables : ' + ', '.join(perdus))
    cles = [k for k in SONS if not sys.argv[2:] or k in sys.argv[2:]]
    with ThreadPoolExecutor(3) as ex: res = dict(ex.map(faire, cles))
    if sys.argv[2:]: sys.exit()
    credits = {}
    for k in SONS:
        for v in SONS[k]:
            for c in v: t, a, l, u = auteur(c.src); credits.setdefault((t, l, u), set()).add(a)
    lignes = [[t, ', '.join(sorted(a)), l, u] for (t, l, u), a in sorted(credits.items())]
    tete = '// Fichier fabriqué par tools/build-sons.py : sons enregistrés, libres, coupés, mélangés et compressés. Auteurs et licences : HO.SONS_CREDITS et README.\n'
    zik = [k for k in SONS if k.startswith('zik-')]; bruits = [k for k in SONS if k not in zik]
    ecrire('sons.js', 'SONS', bruits, res, tete, 'HO.SONS_CREDITS = %s;\n' % json.dumps(lignes, ensure_ascii=False)); ecrire('musique.js', 'SONS', zik, res, tete)
    par = sorted(((sum(map(len, res[k])), k, len(res[k])) for k in SONS), reverse=True)
    print('sons.js %.2f Mo, musique.js %.2f Mo, %d clés, %d fichiers' % tuple([os.path.getsize(os.path.join(HERE, '..', 'js', f)) / 1e6 for f in ('sons.js', 'musique.js')] + [len(SONS), sum(len(v) for v in SONS.values())]))
    print(' '.join('%s:%dK/%d' % (k, n // 1024, c) for n, k, c in par[:40]))
    for l in lignes: print(' | '.join(l))
