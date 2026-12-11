/* kern/geld.js (M1-20, ontwerp 03 §2.3, advies 03-ui/03 §3): de enige plek die een bedrag tot tekst maakt.
 *
 * Spelgeld staat overal in hele centen (FEITEN §1); op het scherm in hele euro's, echt geld met centen. De notatie komt
 * uit gedeeld/teksten/regels.js (bedrag, vaste spatie, minteken); hier staat alleen wat erbij komt: de richting van het
 * afronden en het afkorten.
 *
 *   OW.geld.tekst(centen, o)   '€ 12.450'
 *       o.soort   'bezit' (saldo, wat je hebt: naar beneden), 'kosten' (wat iets kost: naar boven), 'gewoon' (afronden)
 *       o.teken   true: '+€ 45' bij een positief bedrag (een negatief bedrag krijgt altijd '−€')
 *       o.centen  true: echt geld met centen ('€ 4,99'); ronde bedragen zonder ',00'
 *       o.ruimte  'krap': afkorten vanaf € 1 mln met drie cijfers ('€ 1,24 mln', '€ 404 mln', '€ 1,25 mld').
 *                 Nooit bij betalen, in een bevestiging of in een melding van winst of verlies: dan weglaten.
 *   OW.geld.euro(centen, soort)  het hele aantal euro's na afronden (zonder teken: altijd ≥ 0)
 *   OW.geld.html(centen, o)    <data class="getal" value="12450">€ 12.450</data>; afgekort met het volle bedrag in
 *                              title en voor de schermlezer
 *   OW.geld.procent(x, o)      '70%', '+3,4%' (o.teken, o.decimalen = 0 tot 2); x als breuk (0,034) of o.al: x in procent
 *
 * Afronden gaat over de grootte van het bedrag (een schuld van € 1.200,50 als bezit is −€ 1.200). Alles met gehele
 * getallen, zodat 1,15 mln geen 1,14 wordt.
 *
 * Draait in Node (tests) en in de browser (bundel kern, na gedeeld/teksten/regels.js). Geen DOM.
 */
(function (wortel) {
  'use strict';
  function maak(R) {
  'use strict';
  const NB = R.NBSP, MIN = R.MIN;

  const punten = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const getal = x => (typeof x === 'number' && isFinite(x) ? x : (typeof x === 'string' && x.trim() !== '' && isFinite(+x) ? +x : 0));

  // hele euro's uit centen, met de richting van de soort; gehele deling, geen breuken
  function euro(centen, soort) {
    const a = Math.abs(Math.round(getal(centen)));
    const heel = Math.floor(a / 100), rest = a % 100;
    if (!rest) return heel;
    if (soort === 'bezit') return heel;
    if (soort === 'kosten') return heel + 1;
    return rest >= 50 ? heel + 1 : heel;
  }

  // a ≥ 1e6 hele euro's → '1,24 mln'; drie cijfers, richting van de soort. Boven 999 mld blijft het mld met punten.
  function kort(a, soort) {
    let deler = a >= 1e9 ? 1e9 : 1e6;
    for (let poging = 0; poging < 2; poging++) {
      const voor = Math.floor(a / deler);
      const dec = Math.max(0, 3 - String(voor).length);
      const stap = deler / Math.pow(10, dec);
      const heel = Math.floor(a / stap), over = a - heel * stap;
      let n = heel;
      if (over) n = soort === 'bezit' ? heel : soort === 'kosten' ? heel + 1 : (over * 2 >= stap ? heel + 1 : heel);
      // 999,5 mln naar boven is 1 mld: opnieuw met de grotere eenheid
      if (deler === 1e6 && n >= 1000 * Math.pow(10, dec)) { deler = 1e9; continue; }
      const macht = Math.pow(10, dec);
      const voorKomma = Math.floor(n / macht), naKomma = n % macht;
      let s = punten(voorKomma);
      if (dec && naKomma) s += ',' + String(naKomma).padStart(dec, '0').replace(/0+$/, '');
      return s + NB + (deler === 1e9 ? 'mld' : 'mln');
    }
    return punten(Math.floor(a / 1e9)) + NB + 'mld';
  }

  function vorm(centen, o) {
    o = o || {};
    const c = Math.round(getal(centen));
    const neg = c < 0;
    if (o.centen) {
      const t = R.bedrag(Math.abs(c) / 100, { teken: false });
      return { tekst: (neg ? MIN : o.teken && c > 0 ? '+' : '') + t, kort: false, euro: Math.abs(c) / 100 };
    }
    const e = euro(c, o.soort || 'gewoon');
    const voor = neg && e ? MIN : o.teken && !neg && e ? '+' : '';
    if (o.ruimte === 'krap' && e >= 1e6) {
      return { tekst: voor + '€' + NB + kort(e, o.soort || 'gewoon'), kort: true, euro: e, vol: voor + R.bedrag(e) };
    }
    return { tekst: voor + R.bedrag(e), kort: false, euro: e };
  }

  function tekst(centen, o) { return vorm(centen, o).tekst; }

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s).replace(/[&<>"']/g, x => ESC[x]);

  function html(centen, o) {
    const v = vorm(centen, o);
    const waarde = (Math.round(getal(centen)) < 0 ? '-' : '') + v.euro;
    const klas = 'getal' + (o && o.klasse ? ' ' + o.klasse : '');
    if (!v.kort) return `<data class="${esc(klas)}" value="${waarde}">${esc(v.tekst)}</data>`;
    return `<data class="${esc(klas)}" value="${waarde}" title="${esc(v.vol)}">${esc(v.tekst)}<span class="vh"> (${esc(v.vol)})</span></data>`;
  }

  function procent(x, o) {
    o = o || {};
    let p = getal(x) * (o.al ? 1 : 100);
    const d = Math.max(0, Math.min(2, o.decimalen == null ? (Math.abs(p) < 10 && p % 1 ? 1 : 0) : o.decimalen));
    const m = Math.pow(10, d);
    const n = Math.round(Math.abs(p) * m);
    const heel = Math.floor(n / m), na = n % m;
    let s = punten(heel) + (d && na ? ',' + String(na).padStart(d, '0').replace(/0+$/, '') : '');
    const voor = p < 0 && n ? MIN : o.teken && p > 0 && n ? '+' : '';
    return voor + s + '%';
  }

  // koers van een product in euro's (geen centen): twee decimalen, onder € 1 vier ("€ 0,0123"); voor de beurs
  function koers(p) {
    p = +p || 0;
    const d = p < 1 ? 4 : 2;
    const m = Math.pow(10, d);
    const n = Math.round(p * m);
    return '€' + NB + punten(Math.floor(n / m)) + ',' + String(n % m).padStart(d, '0');
  }

  return { tekst, html, euro, procent, koers, kort: (e, soort) => kort(Math.abs(Math.round(getal(e))), soort || 'gewoon') };
  }

  const regels = (typeof module === 'object' && module && module.exports)
    ? require('../../../../gedeeld/teksten/regels.js')
    : (wortel.OW && wortel.OW.tekstregels);
  if (!regels || typeof regels.bedrag !== 'function') throw new Error('geld.js: laad eerst gedeeld/teksten/regels.js');
  const mod = maak(regels);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else { wortel.OW = wortel.OW || {}; wortel.OW.geld = mod; }
})(globalThis);
