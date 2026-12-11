/* casino/spel-holdem.js (M4-S Hold'em, ontwerp 07 v2 §2.10, advies 07-casino/04 §4): Casino Hold'em tegen de bank.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Je zet een ante (je hebt 3× de ante nodig: de server zet 2× opzij). Jij krijgt 2 kaarten open, de bank 2 dicht, de flop
 * (3) ligt open. Meespelen (2× de ante erbij) of Passen (ante weg; de rest gaat toch open). Turn, river en de kaarten van
 * de bank komen pas van de server als de hand klaar is: tot dan liggen hier ruggen. Beste 5 uit 7; de bank speelt vanaf
 * een paar vieren. Bank speelt niet: ante volgens de tabel, meespelen terug. Jij wint: ante volgens de tabel, meespelen
 * 1 tegen 1. Gelijk: alles terug.
 *
 * Toetsen: spatie of Enter = Delen, M = meespelen, P = passen, pijl omhoog en omlaag of + en − = ante,
 * Escape of een tik op het vilt = animatie overslaan.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const K = C.kaarten;
  const { h } = OW;
  const geld = K.geld;
  const MV = ['tweeën', 'drieën', 'vieren', 'vijven', 'zessen', 'zevens', 'achten', 'negens', 'tienen', 'boeren', 'vrouwen', 'heren', 'azen'];

  C.spel('holdem', { maak });

  // "heer hoog", "paar vrouwen", "twee paar, azen en vijven", …
  function handNaam(score) {
    const W = K.WAARDE_NAAM, s = score >> 20, a = (score >> 16) & 15, b = (score >> 12) & 15;
    return [
      () => `${W[a]} hoog`, () => `paar ${MV[a]}`, () => `twee paar, ${MV[a]} en ${MV[b]}`, () => `drie ${MV[a]}`,
      () => `straat tot de ${W[a]}`, () => `kleur, ${W[a]} hoog`, () => `full house, ${MV[a]} en ${MV[b]}`, () => `carré ${MV[a]}`,
      () => `straat in kleur tot de ${W[a]}`, () => 'royal flush'
    ][s]();
  }
  const groot = t => t.charAt(0).toUpperCase() + t.slice(1);

  function maak(schil) {
    const P = C.data.v1.holdem;
    const poker = C.poker;
    const vk = schil.voorkeur();
    const reg = K.regie(schil);
    const act = K.actie(schil);
    const FIG = K.FIGUREN.dex;

    let fase = 'inzet';            // inzet · delen · keuze · open · uitslag
    let ronde = null, ante = 0, gestopt = false;

    OW.morph(schil.veld, h`<div class="kspel he" data-fase="inzet">
      <div class="ktafel" data-tafel>
        <div class="kbank">
          <canvas class="kport kport--bank" data-bankport aria-hidden="true"></canvas>
          <p class="kbank__naam">${FIG.naam}<span>bank</span></p>
        </div>
        <div class="kschoen" data-schoen aria-hidden="true"></div>
        <div class="khand khand--bank" data-bank role="group" aria-label="Kaarten van de bank"></div>
        <p class="he__naam he__naam--bank" data-banknaam></p>
        <svg class="klaken" viewBox="0 0 360 84" aria-hidden="true"><path id="he-boog" d="M14 12 Q180 90 346 12" fill="none"/>
          <text><textPath href="#he-boog" startOffset="50%" text-anchor="middle">BANK SPEELT VANAF EEN PAAR VIEREN</textPath></text>
          <text class="klaken__klein" y="78" x="180" text-anchor="middle">ante betaalt 1 tot 100 tegen 1 · meespelen 1 tegen 1</text></svg>
        <div class="he__bord" data-bord role="group" aria-label="Kaarten op tafel"></div>
        <p class="he__naam" data-jouwnaam aria-live="off"></p>
        <div class="he__jij">
          <div class="khand" data-jij role="group" aria-label="Jouw kaarten"></div>
          <div class="he__vakken">
            <div class="kvak kvak--klein"><span class="kvak__t">Ante</span><span data-ante></span></div>
            <div class="kvak kvak--klein"><span class="kvak__t">Mee</span><span data-mee></span></div>
          </div>
        </div>
        <div class="kuit" data-uit hidden aria-hidden="true"></div>
        <div class="kjij"><canvas class="kport" data-jijport aria-hidden="true"></canvas><span class="kjij__naam">Jij</span></div>
        <div class="kpillen"><button type="button" class="kpil" data-he="snel" aria-pressed="false">Snel delen</button></div>
        <table class="he__tabel" aria-label="Ante betaalt"><tbody>
          <tr><th>Royal flush</th><td>100</td></tr><tr><th>Straat in kleur</th><td>20</td></tr><tr><th>Carré</th><td>10</td></tr>
          <tr><th>Full house</th><td>3</td></tr><tr><th>Kleur</th><td>2</td></tr><tr><th>Straat of lager</th><td>1</td></tr></tbody></table>
      </div>
      <p class="kspel__zin" data-zin>Kies je ante en druk op Delen.</p>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="kbalk he-balk" data-fase="inzet">
      <div class="kbalk__inzet">
        <div class="kstap kstap--groot"><button type="button" class="kstap__k" data-he="min" aria-label="Ante lager">−</button>
          <span class="kstap__w"><small>Ante</small><b class="getal" data-inzet></b></span>
          <button type="button" class="kstap__k" data-he="plus" aria-label="Ante hoger">+</button></div>
        <button type="button" class="knop knop--hoofd kbalk__hoofd" data-he="delen"><span class="kbalk__woord">Delen</span><span class="kbalk__bedrag getal" data-nodig></span></button>
      </div>
      <div class="kbalk__keuze">
        <button type="button" class="kknop" data-he="pas">Passen</button>
        <button type="button" class="kknop kknop--goud kknop--twee" data-he="mee"><span>Meespelen</span><small class="getal" data-meebedrag></small></button>
      </div>
    </div>`.html);

    const q = s => schil.veld.querySelector(s);
    const qb = s => schil.balk.querySelector(s);
    const el = {
      spel: q('.he'), tafel: q('[data-tafel]'), bank: q('[data-bank]'), schoen: q('[data-schoen]'), bord: q('[data-bord]'), jij: q('[data-jij]'),
      banknaam: q('[data-banknaam]'), jouwnaam: q('[data-jouwnaam]'), uit: q('[data-uit]'), zin: q('[data-zin]'), ante: q('[data-ante]'), mee: q('[data-mee]'),
      balk: qb('.he-balk'), inzet: qb('[data-inzet]'), nodig: qb('[data-nodig]'), delen: qb('[data-he="delen"]'), pas: qb('[data-he="pas"]'),
      meeKnop: qb('[data-he="mee"]'), meeBedrag: qb('[data-meebedrag]'), snel: q('[data-he="snel"]')
    };
    K.persoon(q('[data-bankport]'), FIG, { maat: 64 });
    K.persoon(q('[data-jijport]'), 'jij', { maat: 64, wacht: 60 });

    // ---------------------------------------------------------------- ante
    function grenzen() { const l = K.limieten(schil); return { min: l.minInzet, max: l.maxInzet.holdem }; }
    function zetAnte(c) {
      const g = grenzen(), lijst = K.ladder(g.min, g.max);
      ante = lijst.includes(c) ? c : K.stap(lijst, c || g.min, 0);
      tekenAnte();
    }
    function tekenAnte() {
      const g = grenzen();
      el.inzet.textContent = geld(ante);
      el.nodig.textContent = geld(ante) + ' · je hebt ' + geld(3 * ante) + ' nodig';
      el.meeBedrag.textContent = geld(2 * ante);
      qb('[data-he="min"]').disabled = ante <= g.min;
      qb('[data-he="plus"]').disabled = ante >= g.max;
      if (fase === 'inzet' || fase === 'uitslag') { el.ante.innerHTML = K.fiche(ante); el.mee.innerHTML = ''; }
    }
    function veranderAnte(r) {
      if (fase !== 'inzet' && fase !== 'uitslag') return;
      const g = grenzen(), nieuw = K.stap(K.ladder(g.min, g.max), ante, r);
      if (nieuw === ante) return;
      ante = nieuw; vk.inzet = ante; schil.bewaar();
      schil.geluid.speel('fiche');
      tekenAnte();
      schil.zeg('Ante ' + geld(ante));
    }

    // ---------------------------------------------------------------- tafel
    let beeld = { jij: [], bank: [], bord: [] };
    function tekst(t) { el.zin.textContent = t; }
    function zetFase(f) {
      fase = f;
      el.spel.setAttribute('data-fase', f);
      el.balk.setAttribute('data-fase', f === 'keuze' ? 'keuze' : 'inzet');
      el.delen.disabled = f === 'delen' || f === 'open';
      el.pas.disabled = el.meeKnop.disabled = f !== 'keuze' || act.bezig();
    }
    function leeg() {
      for (const kt of el.tafel.querySelectorAll('.kt')) kt.remove();
      beeld = { jij: [], bank: [], bord: [] };
      el.uit.hidden = true;
      el.banknaam.textContent = ''; el.jouwnaam.textContent = '';
    }
    // alle negen plekken met een rug, in de volgorde van de tafel
    function legDicht(anim) {
      const volg = [[el.jij, 'jij', 'm'], [el.bank, 'bank', 'm'], [el.jij, 'jij', 'm'], [el.bank, 'bank', 'm'],
        [el.bord, 'bord', 'b'], [el.bord, 'bord', 'b'], [el.bord, 'bord', 'b'], [el.bord, 'bord', 'b'], [el.bord, 'bord', 'b']];
      volg.forEach(([rij, sl, m], i) => {
        const kt = K.kaart(null, m);
        rij.append(kt); beeld[sl].push(kt);
        if (anim) reg.deel(kt, el.schoen, { na: i * (i < 4 ? 150 : 110), dicht: true, draai: sl === 'bank' ? 10 : -12 });
      });
    }
    // het zicht op tafel leggen; anim: open draaien in tafelvolgorde. Geeft niets; reg.stil() wacht.
    function teken(z, anim, begin) {
      let t = begin || 0;
      const zet = (kt, id, stap) => {
        if (id == null || kt.getAttribute('data-id') === String(id)) return;
        if (anim) { reg.draai(kt, id, { na: t }); t += stap; } else K.zet(kt, id);
      };
      z.speler.forEach((id, i) => zet(beeld.jij[i], id, 110));
      z.flop.forEach((id, i) => zet(beeld.bord[i], id, 120));
      if (z.tafel) { t += anim ? 200 : 0; zet(beeld.bord[3], z.tafel[3], 380); zet(beeld.bord[4], z.tafel[4], 380); }
      if (z.dealer) { t += anim ? 150 : 0; zet(beeld.bank[0], z.dealer[0], 140); zet(beeld.bank[1], z.dealer[1], 200); }
      return t;
    }
    function tekenNamen(z) {
      const zeven = z.tafel ? z.speler.concat(z.tafel) : z.speler.concat(z.flop);
      el.jouwnaam.textContent = 'Jouw hand: ' + handNaam(poker.waardeer(zeven));
      if (z.dealer) {
        const ds = poker.waardeer(z.dealer.concat(z.tafel));
        el.banknaam.textContent = groot(handNaam(ds)) + (z.dealerSpeelt ? '' : ' · speelt niet');
      } else el.banknaam.textContent = '';
    }
    // beste vijf van de winnaar oplichten
    function licht(z) {
      if (!z.tafel || !z.dealer) return;
      const ps = poker.waardeer(z.speler.concat(z.tafel)), ds = poker.waardeer(z.dealer.concat(z.tafel));
      const wie = z.keuze === 'pas' ? 'bank' : ps >= ds || !z.dealerSpeelt ? 'jij' : 'bank';
      const vijf = new Set(poker.besteVijf((wie === 'jij' ? z.speler : z.dealer).concat(z.tafel)));
      const rijen = wie === 'jij' ? [[beeld.jij, z.speler], [beeld.bord, z.tafel]] : [[beeld.bank, z.dealer], [beeld.bord, z.tafel]];
      for (const [kts, ids] of rijen) kts.forEach((kt, i) => kt.classList.toggle('is-hoog', vijf.has(ids[i])));
      if (z.keuze === 'pas') for (const kt of beeld.jij) kt.classList.add('is-mat');
    }

    // ---------------------------------------------------------------- een hand
    async function delen() {
      if (fase === 'delen' || fase === 'open') { reg.klaar(); return; }
      if (fase === 'keuze' || schil.bezig()) return;
      if (3 * ante > schil.saldo()) { schil.melding(`Voor een ante van ${geld(ante)} heb je ${geld(3 * ante)} nodig.`, 'fout'); schil.geluid.speel('fout'); return; }
      schil.melding('');
      reg.klaar();
      reg.veeg(el.tafel, Array.from(el.tafel.querySelectorAll('.kt')));
      beeld = { jij: [], bank: [], bord: [] };
      el.uit.hidden = true; el.banknaam.textContent = ''; el.jouwnaam.textContent = '';
      zetFase('delen');
      tekst('De kaarten worden gedeeld.');
      schil.toonSaldo(schil.saldo() - ante);
      el.ante.innerHTML = K.fiche(ante); el.mee.innerHTML = '';
      schil.geluid.speel('fiche');
      legDicht(true);
      const r = await schil.ronde({ inzet: ante, keuze: {} });
      if (gestopt) return;
      if (!r) { leeg(); schil.toonSaldo(null); zetFase('inzet'); tekenAnte(); tekst('Kies je ante en druk op Delen.'); return; }
      vk.inzet = ante; schil.bewaar();
      verder(r, true, 1000);
    }
    function verder(r, anim, begin) {
      ronde = r;
      const z = r.zicht;
      schil.toonSaldo(schil.saldo());
      teken(z, anim, begin);
      zetFase(z.status === 'open' ? 'delen' : 'open');
      reg.stil().then(() => {
        if (gestopt || ronde !== r) return;
        tekenNamen(z);
        if (z.status === 'open') {
          zetFase('keuze');
          tekst(`Meespelen kost ${geld(2 * ante)} erbij. Passen kost je ante.`);
          schil.zeg(`Jouw kaarten: ${z.speler.map(K.naam).join(' en ')}. Flop: ${z.flop.map(K.naam).join(', ')}. ${el.jouwnaam.textContent}.`);
          return;
        }
        uitslag(r, !anim);
      });
    }
    async function keuze(soort) {
      if (fase !== 'keuze' || act.bezig() || !ronde) return;
      if (soort === 'mee' && 2 * ante > schil.saldo()) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); return; }
      schil.melding('');
      el.pas.disabled = el.meeKnop.disabled = true;
      if (soort === 'mee') { el.mee.innerHTML = K.fiche(2 * ante); reg.op(el.mee.firstChild, { dy: -16 }); schil.toonSaldo(schil.saldo() - 2 * ante); schil.geluid.speel('fiche'); }
      else { for (const kt of beeld.jij) kt.classList.add('is-mat'); schil.geluid.speel('weg'); }
      tekst(soort === 'mee' ? 'Je speelt mee. Turn, river en de bank gaan open.' : 'Je past. De rest gaat toch open.');
      const r = await act.stuur(ronde, soort);
      if (gestopt) return;
      if (!r) { el.mee.innerHTML = ''; for (const kt of beeld.jij) kt.classList.remove('is-mat'); schil.toonSaldo(null); zetFase('keuze'); return; }
      verder(r, true, 0);
    }
    function uitslag(r, hervat) {
      const z = r.zicht;
      zetFase('uitslag');
      tekenNamen(z);
      licht(z);
      if (z.keuze === 'mee') el.mee.innerHTML = K.fiche(2 * z.ante);
      const jij = handNaam(poker.waardeer(z.speler.concat(z.tafel))), bank = handNaam(poker.waardeer(z.dealer.concat(z.tafel)));
      let sub;
      if (z.keuze === 'pas') sub = `Je paste. Jij: ${jij}, bank: ${bank}`;
      else if (!z.dealerSpeelt) sub = 'Bank speelt niet: ante volgens de tabel, meespelen terug';
      else sub = `Jij: ${jij} · Bank: ${bank}`;
      K.uitslag(el.uit, r, { sub });
      reg.op(el.uit, { dy: 12 });
      tekst(K.kopVan(r) + '. Kies je ante en druk op Delen.');
      if (!hervat) schil.feest(r, null);
      schil.klaar(r, `Jij ${jij}, bank ${bank}${z.dealerSpeelt || z.keuze === 'pas' ? '' : ', de bank speelt niet'}. ` + K.zinVan(r));
      tekenAnte();
      if (z.keuze === 'mee') el.mee.innerHTML = K.fiche(2 * z.ante);
      el.ante.innerHTML = K.fiche(z.ante);
    }
    function toon(r) {
      reg.klaar();
      leeg();
      ronde = r;
      const z = r.zicht;
      if (!z || !z.speler) return;
      ante = z.ante;
      tekenAnte();
      legDicht(false);
      teken(z, false);
      tekenNamen(z);
      if (z.status === 'open') { zetFase('keuze'); schil.toonSaldo(schil.saldo()); tekst(`Meespelen kost ${geld(2 * ante)} erbij. Passen kost je ante.`); }
      else uitslag(r, true);
    }

    // ---------------------------------------------------------------- invoer
    function bedien(wat, knop) {
      if (wat === 'delen') delen();
      else if (wat === 'min') veranderAnte(-1);
      else if (wat === 'plus') veranderAnte(1);
      else if (wat === 'mee' || wat === 'pas') keuze(wat);
      else if (wat === 'snel') { const v = C.voorkeur(); v.snel = v.snel >= 2 ? 1 : 2; OW.na(); knop.setAttribute('aria-pressed', v.snel >= 2 ? 'true' : 'false'); }
    }
    function opDown(e) {
      if (e.button !== 0) return;
      const k = e.target.closest('[data-he]');
      if (k && !k.disabled) {
        K.knop(k);
        if (k.hasAttribute('aria-pressed')) return;
        e.preventDefault();
        bedien(k.getAttribute('data-he'), k);
        return;
      }
      if (reg.loopt() && e.target.closest('[data-tafel]')) reg.klaar();
    }
    function opKlik(e) {
      const k = e.target.closest('[data-he]');
      if (!k || k.disabled) return;
      if (k.hasAttribute('aria-pressed') || e.detail === 0) bedien(k.getAttribute('data-he'), k);
    }
    function toets(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const t = e.target, knop = t && t.closest && t.closest('button'), code = e.code;
      if (code === 'Escape' && reg.loopt()) { reg.klaar(); return true; }
      if ((code === 'Space' || code === 'Enter') && knop) return false;
      if (code === 'KeyM' && fase === 'keuze') { e.preventDefault(); keuze('mee'); return true; }
      if (code === 'KeyP' && fase === 'keuze') { e.preventDefault(); keuze('pas'); return true; }
      if ((code === 'Space' || code === 'Enter' || code === 'NumpadEnter') && (fase === 'inzet' || fase === 'uitslag')) { e.preventDefault(); delen(); return true; }
      if ((code === 'Space' || code === 'Enter') && reg.loopt()) { e.preventDefault(); reg.klaar(); return true; }
      if (code === 'ArrowUp' || code === 'Equal' || code === 'NumpadAdd') { e.preventDefault(); veranderAnte(1); return true; }
      if (code === 'ArrowDown' || code === 'Minus' || code === 'NumpadSubtract') { e.preventDefault(); veranderAnte(-1); return true; }
      return false;
    }
    schil.veld.addEventListener('pointerdown', opDown);
    schil.balk.addEventListener('pointerdown', opDown);
    schil.veld.addEventListener('click', opKlik);
    schil.balk.addEventListener('click', opKlik);

    zetAnte(vk.inzet || 0);
    el.snel.setAttribute('aria-pressed', schil.snelheid() >= 2 ? 'true' : 'false');
    zetFase('inzet');

    const uitleg = {
      tabel() {
        const A = P.ante;
        const rij = (a, b) => h`<tr><th scope="row">${a}</th><td class="r">${b} tegen 1</td><td class="r">${geld(ante * (b + 1))}</td></tr>`;
        return h`<div class="tabel-wrap"><table class="tabel"><thead><tr><th scope="col">Jouw hand</th><th scope="col" class="r">Ante betaalt</th><th scope="col" class="r">Bij ${geld(ante)} terug</th></tr></thead><tbody>
          ${rij('Royal flush', A.royal)}${rij('Straat in kleur', A.straatKleur)}${rij('Carré', A.carre)}${rij('Full house', A.fullHouse)}${rij('Kleur', A.kleur)}${rij('Straat of lager', A.rest)}
          </tbody></table></div>
          <p class="kleur-2">Meespelen kost 2× je ante en betaalt 1 tegen 1 als je de bank verslaat. De bank speelt vanaf een paar vieren; speelt de bank niet, dan krijg je je ante volgens de tabel en je meespeel-inzet terug. Gelijk: alles terug. De grootste uitbetaling is 105× je ante.</p>
          <h3 class="uitleg__kop">Vuistregel</h3>
          <p>Speel mee met een paar of beter waar een eigen kaart in zit, een paar in je hand, vier van een kleur of vier op een rij met een eigen kaart, een boer of hoger, een kaart hoger dan alles op tafel, of twee kaarten van 7 of hoger. Ligt het paar alleen op tafel: speel mee met een vrouw of hoger. Anders passen. Met de beste keuze is de terugbetaling 97,84% van je ante; met deze vuistregel ongeveer 95,7%.</p>
          <p class="kleur-2">Laat je een hand 24 uur liggen, dan kiest de bank volgens de vuistregel; het geld voor meespelen staat al opzij.</p>`;
      }
    };

    return {
      toon(r) { toon(r); },
      toets, uitleg,
      limieten() { zetAnte(ante); },
      stop() { gestopt = true; act.stop(); reg.klaar(); },
      _: { fase: () => fase, ronde: () => ronde, handNaam, regie: reg }
    };
  }
})(globalThis);
