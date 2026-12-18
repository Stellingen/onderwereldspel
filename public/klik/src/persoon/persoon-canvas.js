/* Persoon: de oude ingangen van de tekenaar, nu op de man (PC5, 18 december).
 *
 * Sinds het nieuwe personage tekent alles met OW.Man (public/klik/src/persoon/man/). Pagina's die nog de oude ingangen
 * gebruiken, blijven werken zonder iets te veranderen:
 *   Persoon.lijst(spec, opties)                 → een "lijst" (alleen spec en opties; het tekenen gebeurt pas in naarCanvas)
 *   Persoon.naarCanvas(ctx, lijst, {x, y, breedte, hoogte, dpr})   tekent de man in dat vak
 *   Persoon.teken(ctx, spec, opties)            = naarCanvas(ctx, lijst(spec, opties), opties)
 *   Persoon.basisKleding(spec)                  → {boven, bovenKleur, onder, onderKleur, schoen, schoenKleur, jas?, jasMat?}
 *                                                 (de oude vorm, uit de stukken die de man draagt)
 *   Persoon.tonenHuid(huid), Persoon.tonenStof(hex)   → {b, s, d, h, l} (voor eenvoudige tekeningen, zoals de handen van lock)
 * opties.kast: de kast in de vorm van de catalogus ({plek: {id, variant}}); die gaat voor `aan`.
 */
(function (wortel) {
  'use strict';
  const P = (wortel.OW || {}).Persoon;
  if (!P || !P.manSpec) throw new Error('persoon-canvas: laad eerst persoon-beeld.js');
  const Man = () => wortel.OW.Man;
  const VB = { heel: [0, 0, 220, 430], buste: [0, 0, 248, 248], hoofd: [0, 0, 96, 96] };

  function lijst(x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const spec = x && x.soort === 'spec' ? x : P.spec(x);
    const vb = VB[o.beeld] || VB.heel;
    const maat = o.maat || vb[3];
    return { man: true, spec, o, vb: vb.slice(), maat, items: [], anker: null };
  }
  function naarCanvas(ctx, l, opties) {
    const o = opties || {};
    const M = Man();
    if (!M || !l || !l.man) return;
    const dpr = o.dpr || 1, h = o.hoogte || l.maat, b = o.breedte || Math.round(h * l.vb[2] / l.vb[3]);
    const lo = Object.assign({}, l.o);
    if (lo.kast) lo.aan = lo.kast;
    ctx.save();
    if (dpr !== 1) ctx.scale(dpr, dpr);
    M.teken(ctx, P.manSpec(l.spec, lo), { beeld: lo.beeld || 'heel', kant: lo.kant || 'voor', houding: lo.houding || null, fase: lo.fase || 0,
      x: o.x || 0, y: o.y || 0, breedte: b, hoogte: h });
    ctx.restore();
  }
  function teken(ctx, spec, opties) { const l = lijst(spec, opties); naarCanvas(ctx, l, opties); return l; }

  // de oude vorm van de basiskleding, uit de stukken die de man aan heeft
  const naamVan = (st) => (st && st.c ? st.c.id : null);
  function basisKleding(spec) {
    const st = P.stukkenVoor(spec && spec.soort === 'spec' ? spec : P.spec(spec), {});
    const plek = (p) => st.find((x) => x.plek === p) || null;
    const b = plek('bovenlijf'), j = plek('jas') || plek('overjas'), o = plek('broek'), s = plek('schoenen');
    const aan = {
      boven: b && ['tee', 'hemd', 'polo'].includes(b.snit) ? 'tee' : 'lang', bovenKleur: naamVan(b) || 'zwart',
      onder: o && ['jeans', 'cargo', 'skinny'].includes(o.snit) ? 'jeans' : 'pantalon', onderKleur: naamVan(o) || 'marine',
      schoen: s && ['sneaker', 'sneaker-grof'].includes(s.snit) ? 'sneaker' : 'net', schoenKleur: naamVan(s) || 'zwart',
    };
    if (j) { aan.jas = naamVan(j); aan.jasMat = j.mat === 'leer' || j.snit === 'leer' ? 'leer' : 'bomber'; }
    return aan;
  }
  function tonenStof(c) {
    const t = Man().k.tonen(typeof c === 'string' && c[0] === '#' ? c : (P.STOF && P.STOF[c] ? P.STOF[c].c : '#3a3d42'));
    return Object.assign({ h: t.l, w: t.l }, t);
  }
  function tonenHuid(h) {
    const M = Man();
    const id = typeof h === 'string' ? h : h && h.id && M.HUID[h.id] ? h.id : null;
    const H = M.HUID[id] || M.HUID.h05;
    return Object.assign({ h: H.l }, H);
  }

  Object.assign(P, { lijst, naarCanvas, teken, basisKleding, tonenStof, tonenHuid });
}(typeof globalThis !== 'undefined' ? globalThis : this));
