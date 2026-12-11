// Wat een 3D-persoon draagt, als vormen en paletkleuren (04 §6.1 "kleur en patroon altijd in de kleur, een vorm alleen bij
// een ander silhouet"). Twee bronnen, in deze volgorde:
//   1. `spec.stukken` uit de catalogus (M3-01): per plek een snit en kleuren uit het palet;
//   2. anders de basiskleding van het klikspel zelf (`Persoon.basisKleding` uit public/klik/src/persoon/persoon-lijst.js,
//      geladen door bron.js), zodat je in de stad precies dezelfde kleren aanhebt als in het klikspel. Ontbreekt die (los
//      getest), dan een effen shirt in je startkleur, een spijkerbroek en sneakers.
// Religieuze hoofdbedekking tekenen we nergens (stijlbesluit 11 december §1).
// Draait zonder THREE en zonder DOM.
//   kleding(spec, Persoon) → { boven, jas, broek, schoen, hoofd, ketting, horloge }   elk { snit, c (hex), c2?, mat? } of null
export const RELIGIEUS = ['hoofddoek', 'hoofddoek-los', 'wikkel', 'tulband'];

export function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; }

export function basisKleding(spec, Persoon) {
  if (typeof Persoon.basisKleding === 'function') return Persoon.basisKleding(spec);
  const i = Persoon.VOORBEELDEN.findIndex(p => Persoon.sleutel(p) === spec.persoon);
  const h = hash(spec.persoon);
  return { boven: 'tee', bovenKleur: i >= 0 ? Persoon.START_KLEUR[i] : Persoon.START_KLEUR[h % 8], onder: 'jeans', onderKleur: 'blauw', schoen: 'sneaker', schoenKleur: 'wit' };
}

// snit uit de catalogus → vormfamilie in 3D
const BOVEN = { tee: 'tee', hemd: 'hemd', croptop: 'tee', polo: 'tee', hoodie: 'hoodie', sweater: 'lang', col: 'lang', tracktop: 'lang',
  overhemd: 'lang', blouse: 'lang', tacshirt: 'lang', 'jurk-a': 'jurk', 'jurk-koker': 'jurk' };
const JAS = { jack: 'jack', bomber: 'bomber', leer: 'leer', donsjas: 'bomber', parka: 'lang', trench: 'lang', bontjas: 'lang',
  colbert: 'colbert', regenpak: 'jack', overall: 'jack', bodywarmer: 'vest', hesje: 'vest', tacvest: 'vest' };
const BROEK = { jeans: 'jeans', skinny: 'jeans', cargo: 'jeans', jogging: 'jogging', pantalon: 'pantalon', wijd: 'pantalon',
  legging: 'jeans', kort: 'kort', 'rok-plooi': 'rok', 'rok-koker': 'rok' };
const SCHOEN = { sneaker: 'sneaker', 'sneaker-grof': 'sneaker', slipper: 'net', net: 'net', hak: 'net', kist: 'kist',
  regenlaars: 'kist', 'laars-hak': 'kist', 'laars-hoog': 'kist' };
const HOOFD = { pet: 'pet', flatcap: 'pet', kepie: 'pet', baret: 'muts', beanie: 'muts', bontmuts: 'muts', zweetband: null,
  bucket: 'muts', helm: 'muts', bouwhelm: 'muts', gleufhoed: 'hoed', bandana: 'muts', skimasker: 'muts' };

export function kleding(spec, Persoon) {
  const stof = id => (Persoon.STOF[id] ? Persoon.STOF[id].c : id);
  const uit = { boven: null, jas: null, broek: null, schoen: null, hoofd: null, ketting: null, horloge: null, bron: 'basis' };
  if (spec.stukken && spec.stukken.length) {
    uit.bron = 'catalogus';
    for (const st of spec.stukken) {
      if (st.bedekt) continue;
      const c = st.c ? st.c.c : '#777777', c2 = st.c2 ? st.c2.c : null;
      if (st.plek === 'bovenlijf' && BOVEN[st.snit]) uit.boven = { snit: BOVEN[st.snit], c, c2 };
      else if (st.plek === 'jas' && JAS[st.snit]) uit.jas = { snit: JAS[st.snit], c, c2, mat: st.mat || (st.snit === 'leer' ? 'leer' : null) };
      else if (st.plek === 'broek' && BROEK[st.snit]) uit.broek = { snit: BROEK[st.snit], c, c2 };
      else if (st.plek === 'schoenen' && SCHOEN[st.snit]) uit.schoen = { snit: SCHOEN[st.snit], c, zool: c2 || (SCHOEN[st.snit] === 'sneaker' ? '#ecebe6' : '#2a2522') };
      else if (st.plek === 'hoofd' && HOOFD[st.snit]) uit.hoofd = { snit: HOOFD[st.snit], c, c2 };
      else if (st.plek === 'nek' && st.snit === 'ketting') uit.ketting = { c: st.c ? st.c.c : '#c9a54a' };
      else if (st.plek === 'pols' && st.snit === 'horloge') uit.horloge = { c: st.c ? st.c.c : '#c0c4c8' };
    }
  }
  if (!uit.boven || !uit.broek || !uit.schoen) {
    const b = basisKleding(spec, Persoon);
    if (!uit.boven) uit.boven = { snit: b.boven, c: stof(b.bovenKleur) };
    if (!uit.broek) uit.broek = { snit: b.onder, c: stof(b.onderKleur) };
    if (!uit.schoen) uit.schoen = { snit: b.schoen, c: stof(b.schoenKleur), zool: b.schoen === 'sneaker' ? '#ecebe6' : '#2a2522' };
    if (!uit.jas && b.jas) uit.jas = { snit: b.jasMat === 'leer' ? 'leer' : 'bomber', c: stof(b.jas), mat: b.jasMat === 'leer' ? 'leer' : null };
  }
  // een hoofdbedekking uit het model alleen als die niet religieus is (durag is een haarnet: als muts)
  const hb = spec.haar.hoofdbedekking;
  if (!uit.hoofd && hb && !RELIGIEUS.includes(hb.soort)) uit.hoofd = { snit: 'muts', c: hb.kleur.c, laag: true };
  return uit;
}

// zes vormen: figuur, bouw, kapsel, bovenlijf, jas, broek, schoen, hoofddeksel (kleuren komen per instance)
export const MENIGTE_VORMEN = [
  { figuur: 'm', bouw: 'gemiddeld', kapsel: 'kort-klassiek', textuur: 'golvend', kl: { boven: 'tee', jas: 'bomber', broek: 'jeans', schoen: 'sneaker' } },
  { figuur: 'v', bouw: 'gemiddeld', kapsel: 'lang-los', textuur: 'steil', kl: { boven: 'lang', broek: 'jeans', schoen: 'sneaker' } },
  { figuur: 'm', bouw: 'breed', kapsel: 'fade', textuur: 'kroes', kl: { boven: 'hoodie', broek: 'jogging', schoen: 'sneaker' } },
  { figuur: 'v', bouw: 'smal', kapsel: 'paardenstaart', textuur: 'golvend', kl: { boven: 'lang', jas: 'lang', broek: 'pantalon', schoen: 'net' } },
  { figuur: 'm', bouw: 'smal', kapsel: 'krullen-kort', textuur: 'krullend', kl: { boven: 'tee', broek: 'jeans', schoen: 'kist', hoofd: 'pet' } },
  { figuur: 'v', bouw: 'stevig', kapsel: 'afro', textuur: 'kroes', kl: { boven: 'tee', jas: 'leer', broek: 'jeans', schoen: 'sneaker' } },
];
