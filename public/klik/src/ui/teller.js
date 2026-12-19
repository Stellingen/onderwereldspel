/* ui/teller.js (M1-20, ontwerp 03 §2.7 regel 5, advies 03-ui/06 §3.4): een getal dat naar zijn nieuwe waarde loopt.
 *
 *   OW.teller(el, naar, {opmaak, van, licht})
 *       el     element met alleen een tekstknoop (die knoop wordt bijgewerkt, niets anders)
 *       naar   de nieuwe waarde (een getal; voor geld in centen)
 *       opmaak functie getal → tekst (standaard OW.geld.tekst)
 *       van    begin als er nog niets in beeld stond; zonder: springt meteen naar `naar`
 *       schaal 100 (standaard: centen, de duur hangt af van het aantal euro's) of 1 voor gewone getallen
 *       licht  false: niet groen of rood oplichten
 *   OW.teller.zet(el, waarde, opmaak)   zonder lopen (eerste keer tekenen)
 *   OW.teller.af()                      alle lopende tellers meteen naar hun eindwaarde (een nieuwe actie)
 *   OW.teller.stats                     {gestart, gesprongen, stappen}
 *   OW.teller.duur(van, naar, schaal)   hoe lang een telling duurt (ms), voor tests
 *
 * Feest bij buit (eenvoudronde E5, herontwerp "Feest"): de gedeelde vorm van een uitslag is de klasse `feest` met
 * `feest--goed`, `feest--perfect` (goed gespeeld), `feest--mis` of `feest--gepakt` (css feest.css): korte inkomende
 * beweging, de kop in kapitalen, kleur per soort. De banner op de kluskaart (E1) en de losse uitslag hieronder gebruiken hem.
 *
 *   OW.uitslagLos({ soort, tekst, regel, klus, ms })
 *       Een kleine banner bovenaan de pagina, onder de HUD, voor een uitslag zonder kaart in beeld (de vlucht van een klus
 *       waarvan de kaart niet op deze pagina staat). Geen blad: hij gaat na ms (standaard 3800) vanzelf weg, je tikt erdoor
 *       heen (hij houdt geen knop bezet) en een nieuwe vervangt de vorige. Niet voorgelezen: dat doet OW.meld({groep:
 *       'klus'}). klus: het id van de klus; staat zijn kaart (.kk[data-k=id]) op de pagina, dan verschijnt er niets.
 *       → true als hij verscheen.
 *
 * Loopt vanaf wat nu in beeld staat; een nieuwe wijziging tijdens het lopen gaat van de tussenwaarde verder. Omhoog
 * 300 tot 600 ms naar grootte, omlaag in 300 ms (feest bij buit, eenvoudronde E5: kort, nooit langer dan 600 ms). Erbij
 * licht het getal groen op (.telt-erbij), eraf rood (.telt-eraf), tot 350 ms na de telling (css teller.css).
 * Bij minder beweging, een verborgen tabblad of zonder verschil springt hij (bij minder beweging wel met de kleur). Niets
 * wacht op de teller: een tik op de volgende klus werkt terwijl hij loopt. Tijdens het lopen: tabelcijfers (.is-telt), de zichtbare knoop is voor de schermlezer verborgen en een tweelingknoop
 * (.vh) draagt meteen de eindwaarde; de uitslag zelf wordt nergens voorgelezen. Een stap leest geen layout.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const stats = { gestart: 0, gesprongen: 0, stappen: 0 };
  const lopend = new Set();

  const standaard = n => (OW.geld ? OW.geld.tekst(n, { soort: 'bezit' }) : String(Math.round(n)));

  function minderBeweging() {
    const html = document.documentElement;
    const b = html.getAttribute('data-beweging');
    if (b === 'weinig') return true;
    if (b === 'vol') return false;
    return !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function tekstKnoop(el) {
    const k = el.firstChild;
    if (k && k.nodeType === 3 && !k.nextSibling) return k;
    const t = document.createTextNode('');
    el.replaceChildren(t);
    return t;
  }

  function schrijf(el, v, opmaak) {
    el.__toon = v;
    const t = (opmaak || el.__opmaak || standaard)(v);
    const k = tekstKnoop(el);
    if (k.nodeValue !== t) k.nodeValue = t;
  }

  function tweeling(el) {
    let t = el.__tweeling;
    if (!t || !t.isConnected) {
      t = document.createElement('span');
      t.className = 'vh';
      el.after(t);
      el.__tweeling = t;
    }
    return t;
  }

  function stop(el, eind) {
    if (el.__raf) { w.cancelAnimationFrame(el.__raf); el.__raf = 0; }
    lopend.delete(el);
    if (eind) {
      schrijf(el, el.__naar);
      el.classList.remove('is-telt');
      el.removeAttribute('aria-hidden');
      if (el.__tweeling) el.__tweeling.textContent = '';
    }
  }

  // de kleur van de wijziging: meteen aan, na de telling (plus een korte nagloei) weer uit; geen layout lezen
  const LICHT_NA = 350;
  function licht(el, erbij, ms) {
    el.classList.toggle('telt-erbij', erbij);
    el.classList.toggle('telt-eraf', !erbij);
    if (el.__licht) w.clearTimeout(el.__licht);
    el.__licht = w.setTimeout(() => { el.__licht = 0; el.classList.remove('telt-erbij', 'telt-eraf'); }, ms + LICHT_NA);
  }

  function zet(el, waarde, opmaak) {
    if (opmaak) el.__opmaak = opmaak;
    el.__naar = waarde;
    stop(el, false);
    schrijf(el, waarde);
    el.classList.remove('is-telt');
    el.removeAttribute('aria-hidden');
    if (el.__tweeling) el.__tweeling.textContent = '';
  }

  // omhoog 300 ms voor een paar euro tot 600 ms vanaf ± € 10.000; omlaag altijd 300 ms
  const MAX_MS = 600;
  function duur(van, naar, schaal) {
    const d = Math.abs(naar - van);
    return naar < van ? 300 : Math.round(Math.min(MAX_MS, 300 + 75 * Math.log10(1 + d / (schaal || 100))));
  }

  function teller(el, naar, opties) {
    if (!el) return;
    const o = opties || {};
    if (o.opmaak) el.__opmaak = o.opmaak;
    naar = +naar || 0;
    const van = typeof el.__toon === 'number' ? el.__toon : (typeof o.van === 'number' ? o.van : naar);
    el.__naar = naar;
    const d = Math.abs(naar - van);
    if (!d || minderBeweging() || document.hidden) {
      stats.gesprongen++;
      zet(el, naar);
      if (d && !document.hidden && o.licht !== false) licht(el, naar > van, 300);
      return;
    }
    stats.gestart++;
    if (el.__raf) w.cancelAnimationFrame(el.__raf);
    // geld in centen: de duur hangt af van het aantal euro's (o.schaal: 1 voor gewone getallen)
    if (o.schaal) el.__schaal = o.schaal;
    const schaal = el.__schaal || 100;
    const ms = duur(van, naar, schaal);
    if (o.licht !== false) licht(el, naar > van, ms);
    const t0 = w.performance.now();
    el.classList.add('is-telt');
    el.setAttribute('aria-hidden', 'true');
    tweeling(el).textContent = (el.__opmaak || standaard)(naar);
    lopend.add(el);
    const stap = t => {
      const p = Math.min(1, Math.max(0, (t - t0) / ms));
      const e = 1 - Math.pow(1 - p, 3);
      stats.stappen++;
      if (p >= 1) { el.__raf = 0; stop(el, true); return; }
      schrijf(el, Math.round(van + (naar - van) * e));
      el.__raf = w.requestAnimationFrame(stap);
    };
    el.__raf = w.requestAnimationFrame(stap);
  }

  teller.zet = zet;
  teller.af = () => { for (const el of Array.from(lopend)) stop(el, true); };
  teller.stats = stats;
  teller.minderBeweging = minderBeweging;
  teller.duur = duur;
  teller.MAX_MS = MAX_MS;
  OW.teller = teller;

  // ---------------------------------------------------------------- losse uitslag (bovenaan, verdwijnt vanzelf)
  const LOS_MS = 3800;
  const LOS_ICO = { goed: 'zak', perfect: 'ster-vol', mis: 'kruis', gepakt: 'boeien' };
  let los = null;
  function weg(el, meteen) {
    if (!el || !el.isConnected) return;
    if (meteen || minderBeweging()) { el.remove(); return; }
    el.classList.add('is-weg');
    w.setTimeout(() => el.remove(), 260);
  }
  function uitslagLos(o) {
    o = o || {};
    if (!o.tekst) return false;
    const pagina = document.getElementById('pagina') || document.body;
    if (o.klus && Array.from(pagina.querySelectorAll('.kk[data-k]')).some(k => k.getAttribute('data-k') === String(o.klus))) return false;
    // de stijl staat in de bundel feest (rust, en vóór de bundel klussen); is hij er nog niet, dan na het laden
    if (OW.laad && OW.laad.klaar && !OW.laad.klaar('feest') && !o.__wacht) {
      OW.laad('feest').then(() => uitslagLos(Object.assign({}, o, { __wacht: true })));
      return true;
    }
    const soort = LOS_ICO[o.soort] ? o.soort : 'goed';
    if (los) { w.clearTimeout(los.t); weg(los.el, true); }
    const el = document.createElement('div');
    el.className = `los-uitslag feest feest--${soort}`;
    el.setAttribute('aria-hidden', 'true');
    const h = OW.h;
    const html = h`<svg class="ico ico--s" aria-hidden="true" focusable="false"><use href="#i-${LOS_ICO[soort]}"/></svg><span><b>${o.tekst}</b>${o.regel ? h`<small>${o.regel}</small>` : ''}</span>`;
    OW.morph(el, html.html);
    document.body.append(el);
    const ms = +o.ms > 0 ? +o.ms : LOS_MS;
    los = { el, t: w.setTimeout(() => { weg(el); if (los && los.el === el) los = null; }, ms) };
    return true;
  }
  uitslagLos.weg = () => { if (los) { w.clearTimeout(los.t); weg(los.el, true); los = null; } };
  OW.uitslagLos = uitslagLos;
})(globalThis);
