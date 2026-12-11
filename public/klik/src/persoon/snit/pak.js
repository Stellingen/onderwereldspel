/* Persoon: snitfamilie pak (M3-K deel A). Snit: colbert, met de stukken colbert (krijtstreep), clubjas (fluweel), blazer
 * (getailleerd), tweed (elleboogstukken) en smoking (satijnen revers). Voor, zij en achter, op de gedeelde jasvorm uit jas.js.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  if (NODE) require('./jas.js');
  const K = Snit.kleding;
  const { op, mouw, tonen, mat, add, knoop } = K;

  const P_PAK = {
    colbert: { ruim: 3, zoom: 17, sluiting: 'v', vT: 5.15, kraag: 'revers', zakken: 'klep', taille: 1, cutaway: 6, split: true, knopen: 2 },
  };
  const PER_ID = {
    blazer: { taille: 1.25, ruim: 2.6, zoom: 14, knopen: 1, vT: 5.4 },
    smoking: { knopen: 1, satijn: true, vT: 5.5, pochet: true },
    clubjas: { knopen: 1, vT: 5.3, pochet: true },
    tweed: { elleboog: true, knopen: 3, vT: 4.6 },
  };

  function pak(V, A, stuk, c) {
    const h = K.hulp(c), lod = V.lod, mid = lod >= 1, hoog = lod >= 2, kant = A.kant;
    const P = Object.assign({}, P_PAK.colbert, PER_ID[stuk.id] || {});
    const m = mat(stuk), T = tonen(h, stuk.c.c, m);
    const r = K.jasLijf(V, A, stuk, c, P, T, m);
    const satijn = P.satijn ? tonen(h, h.mix(stuk.c.c, '#000000', stuk.c.id === 'wit' ? 0.85 : 0.15), 'zijde') : null;
    K.jasKraag(V, A, h, T, 'revers', lod, { vPunt: r.vPunt, satijn, knoopsgat: true, breed: P.satijn ? 1.12 : 1 });
    const kt = tonen(h, satijn ? '#1c1c1f' : h.mix(stuk.c.c, '#000000', 0.45), satijn ? 'zijde' : 'leer');
    const klein = [];
    if (kant === 'voor') {
      // knopen onder de V, borstzak met pochet, kleppen staan al in de jasvorm
      for (let i = 0; i < P.knopen; i++) klein.push(...knoop(h, op(A, P.vT + 0.45 + i * 1.05, 0.04), 1.3, kt, lod));
      if (mid) {
        const p = op(A, 3.6, -0.52);
        klein.push(h.S(h.glad([add(p, -4, 0.6), add(p, 4, -0.6)]), T.d, 1, 0.7));
        if (P.pochet || stuk.id === 'colbert') klein.push(h.F(h.glad([add(p, -2.6, 0.4), add(p, -1, -2.6), add(p, 0.6, -1.4), add(p, 2.2, -2.8), add(p, 3, -0.4)], true), stuk.id === 'smoking' ? '#f2f0ea' : '#d9c7a3', 0.95));
      }
    } else if (kant === 'zij' && mid) {
      for (let i = 0; i < P.knopen; i++) klein.push(...knoop(h, op(A, P.vT + 0.45 + i * 1.05, 0.93), 1.1, kt, lod));
    }
    for (const it of klein) V.zet('jas', it);
    const elleboog = P.elleboog ? tonen(h, '#5a3e2b', 'suede') : null;
    for (const sg of [-1, 1]) {
      mouw(V, A, A.arm[sg], { tot: 2.03, ruim: 2.2, T, laag: 'jasmouwen', soort: 'jas', mat: m, stuk, elleboog, manchet: hoog, knoop: kt.d }, h);
    }
  }

  Snit.zet('pak', { snitten: Object.keys(P_PAK), teken: pak, P: P_PAK });
  if (NODE) module.exports = { teken: pak, P: P_PAK };
}(typeof globalThis !== 'undefined' ? globalThis : this));
