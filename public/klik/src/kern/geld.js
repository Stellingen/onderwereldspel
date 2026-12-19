/* kern/geld.js (M1-20, ontwerp 03 §2.3, advies 03-ui/03 §3): de enige plek die een bedrag tot tekst maakt.
 *
 * Spelgeld staat overal in hele centen (FEITEN §1); op het scherm in hele euro's, echt geld met centen. De notatie komt
 * uit gedeeld/teksten/regels.js (bedrag, vaste spatie, minteken); hier staat alleen wat erbij komt: de richting van het
 * afronden (altijd naar beneden) en het afkorten.
 *
 *   OW.geld.tekst(centen, o)   '€ 12.450'
 *       o.soort   'bezit', 'kosten' of 'gewoon': alleen voor de lezer. Op het scherm gaat elk bedrag naar beneden op hele
 *                 euro's (besluit naronde, 13 dec); het grootboek blijft op de cent. Centen alleen met o.centen.
 *       o.teken   true: '+€ 45' bij een positief bedrag (een negatief bedrag krijgt altijd '−€')
 *       o.centen  true: echt geld met centen ('€ 4,99'); ronde bedragen zonder ',00'
 *       o.ruimte  'krap': afkorten vanaf € 1 mln met drie cijfers ('€ 1,24 mln', '€ 404 mln', '€ 1,25 mld').
 *                 Naar beneden, net als het volle bedrag. Nooit bij betalen, in een bevestiging of in een melding van
 *                 winst of verlies: dan weglaten.
 *   OW.geld.euro(centen)       het hele aantal euro's, naar beneden (zonder teken: altijd ≥ 0)
 *   OW.geld.html(centen, o)    <data class="getal" value="12450">€ 12.450</data>; afgekort met het volle bedrag in
 *                              title en voor de schermlezer
 *   OW.geld.procent(x, o)      '70%', '+3,4%' (o.teken, o.decimalen = 0 tot 2); x als breuk (0,034) of o.al: x in procent
 *   OW.geld.telling(T)         de enige telling van je geld (eenvoudronde, hertest punt 8), voor HUD, Start en Bank:
 *                              { contant, kluis, zwart, betaal, spaar, deposito, belegd, wit, totaal } in centen.
 *                              zwart = contant + kluis; wit = betaal + spaar + deposito + belegd; totaal = zwart + wit.
 *                              T = { tegoed: {zwart, kluis, bank}, wit: {spaar, deposito, beleggen} } (het T van de server);
 *                              Bank geeft zijn eigen, net bijgewerkte beeld in dezelfde vorm. Bezit (zaken, panden) telt
 *                              niet mee: dat is geen geld.
 *
 * Afronden gaat over de grootte van het bedrag (een schuld van € 1.200,50 is −€ 1.200). Alles met gehele getallen,
 * zodat 1,15 mln geen 1,14 wordt.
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

  // hele euro's uit centen: altijd naar beneden (besluit naronde, 13 dec): elk scherm toont voor hetzelfde bedrag
  // hetzelfde getal, wat de soort ook is. Gehele deling, geen breuken.
  function euro(centen) {
    return Math.floor(Math.abs(Math.round(getal(centen))) / 100);
  }

  // a ≥ 1e6 hele euro's → '1,24 mln': drie cijfers, naar beneden zoals euro(). Boven 999 mld blijft het mld met punten.
  function kort(a) {
    const deler = a >= 1e9 ? 1e9 : 1e6;
    const voor = Math.floor(a / deler);
    const dec = Math.max(0, 3 - String(voor).length);
    const macht = Math.pow(10, dec);
    const n = Math.floor(a / (deler / macht));
    const voorKomma = Math.floor(n / macht), naKomma = n % macht;
    let s = punten(voorKomma);
    if (dec && naKomma) s += ',' + String(naKomma).padStart(dec, '0').replace(/0+$/, '');
    return s + NB + (deler === 1e9 ? 'mld' : 'mln');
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
      return { tekst: voor + '€' + NB + kort(e), kort: true, euro: e, vol: voor + R.bedrag(e) };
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

  function telling(t) {
    const tg = (t && t.tegoed) || {}, x = (t && t.wit) || {};
    const n = v => Math.max(0, Math.round(getal(v)));
    const u = { contant: n(tg.zwart), kluis: n(tg.kluis), betaal: n(tg.bank), spaar: n(x.spaar), deposito: n(x.deposito), belegd: n(x.beleggen) };
    u.zwart = u.contant + u.kluis;
    u.wit = u.betaal + u.spaar + u.deposito + u.belegd;
    u.totaal = u.zwart + u.wit;
    return u;
  }

  return { tekst, html, euro, procent, koers, telling, kort: e => kort(Math.abs(Math.round(getal(e)))) };
  }

  const regels = (typeof module === 'object' && module && module.exports)
    ? require('../../../../gedeeld/teksten/regels.js')
    : (wortel.OW && wortel.OW.tekstregels);
  if (!regels || typeof regels.bedrag !== 'function') throw new Error('geld.js: laad eerst gedeeld/teksten/regels.js');
  const mod = maak(regels);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else { wortel.OW = wortel.OW || {}; wortel.OW.geld = mod; }
})(globalThis);
