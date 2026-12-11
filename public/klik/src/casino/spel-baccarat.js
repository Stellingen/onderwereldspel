/* casino/spel-baccarat.js (M4-S Baccarat, ontwerp 07 v2 §2.11, advies 07-casino/02 §4.4): punto banco.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * 8 kaartspellen, elke hand geschud, vaste trekregels. Zet op Speler (1 tegen 1), Bank (0,95 tegen 1) of Gelijk (9 tegen 1);
 * Speler en Bank tegelijk kan niet. Bij gelijkspel krijg je Speler en Bank terug. Eén klik: de server speelt de hele hand,
 * hier wordt hij in de volgorde van de tafel gedeeld (speler, bank, speler, bank, dan zo nodig de derde kaarten).
 * Knijpen (alleen op 1×, niet bij minder beweging): de laatste kaart van jouw kant blijft dicht tot je hem omhoog sleept
 * of aantikt, hooguit 4 s.
 *
 * Toetsen: S = fiche op Speler, B = Bank, G = Gelijk, Z = ongedaan, H = herhalen, 1 tot 6 = fiche kiezen,
 * spatie of Enter = Delen (of knijpen), Escape = overslaan.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const K = C.kaarten;
  const { h } = OW;
  const geld = K.geld;
  const VAKKEN = [['speler', 'Speler', '1 tegen 1'], ['gelijk', 'Gelijk', '9 tegen 1'], ['bank', 'Bank', '0,95 tegen 1']];
  const KNIJP_MS = 4000;

  C.spel('baccarat', { maak });

  function maak(schil) {
    const M = C.motoren.motor('baccarat', 1);
    const punten = M._.punten;
    const vk = schil.voorkeur();
    const reg = K.regie(schil);
    const FIG = K.FIGUREN.vera;

    let fase = 'inzet';            // inzet · delen · uitslag
    let inzetten = { speler: 0, bank: 0, gelijk: 0 };
    let vorige = vk.vorige && typeof vk.vorige === 'object' ? vk.vorige : null;
    const terug = [];
    let fiche = 0, fiches = [], ronde = null, gestopt = false, knijp = null;
    const weg = Array.isArray(vk.weg) ? vk.weg.slice(0, 16) : [];

    OW.morph(schil.veld, h`<div class="kspel bc" data-fase="inzet">
      <div class="ktafel" data-tafel>
        <div class="kbank">
          <canvas class="kport kport--bank" data-bankport aria-hidden="true"></canvas>
          <p class="kbank__naam">${FIG.naam}<span>croupier</span></p>
        </div>
        <div class="kschoen" data-schoen aria-hidden="true"></div>
        <div class="bc__kanten">
          <div class="bc__kant bc__kant--speler"><p class="bc__kop">Speler <span class="ktotaal" data-tot="speler" hidden></span></p>
            <div class="khand bc__hand" data-hand="speler" role="group" aria-label="Kaarten van de speler"></div></div>
          <div class="bc__kant bc__kant--bank"><p class="bc__kop">Bank <span class="ktotaal" data-tot="bank" hidden></span></p>
            <div class="khand bc__hand" data-hand="bank" role="group" aria-label="Kaarten van de bank"></div></div>
        </div>
        <p class="bc__knijp" data-knijptekst hidden>Sleep je kaart omhoog of tik erop</p>
        <svg class="klaken" viewBox="0 0 360 84" aria-hidden="true"><path id="bc-boog" d="M14 12 Q180 90 346 12" fill="none"/>
          <text><textPath href="#bc-boog" startOffset="50%" text-anchor="middle">BANK BETAALT 0,95 TEGEN 1</textPath></text>
          <text class="klaken__klein" y="78" x="180" text-anchor="middle">8 kaartspellen · elke hand geschud · gelijk 9 tegen 1</text></svg>
        <div class="bc__vakken" role="group" aria-label="Inzetten">
          ${VAKKEN.map(v => h`<button type="button" class="bc__vak bc__vak--${v[0]}" data-bc="vak" data-vak="${v[0]}"><span class="bc__vaknaam">${v[1]}</span><span class="bc__betaalt">${v[2]}</span><span class="bc__ligt" data-ligt="${v[0]}"></span></button>`)}
        </div>
        <ol class="bc__weg" data-weg aria-label="Laatste uitslagen"></ol>
        <div class="kuit" data-uit hidden aria-hidden="true"></div>
        <div class="kjij"><canvas class="kport" data-jijport aria-hidden="true"></canvas><span class="kjij__naam">Jij</span></div>
        <div class="kpillen"><button type="button" class="kpil" data-bc="snel" aria-pressed="false">Snel delen</button></div>
      </div>
      <div class="bc__fiches" role="radiogroup" aria-label="Fiche" data-fiches></div>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="bc-balk">
      <button type="button" class="kkeus bc-balk__k" data-bc="terug"><b>Ongedaan</b></button>
      <button type="button" class="kkeus bc-balk__k" data-bc="herhaal"><b data-herhaal>Herhalen</b></button>
      <button type="button" class="knop knop--hoofd kbalk__hoofd" data-bc="delen"><span class="kbalk__woord">Delen</span><span class="kbalk__bedrag getal" data-totaal></span></button>
    </div>`.html);

    const q = s => schil.veld.querySelector(s);
    const qb = s => schil.balk.querySelector(s);
    const el = {
      spel: q('.bc'), tafel: q('[data-tafel]'), schoen: q('[data-schoen]'), uit: q('[data-uit]'), weg: q('[data-weg]'), fiches: q('[data-fiches]'),
      hand: { speler: q('[data-hand="speler"]'), bank: q('[data-hand="bank"]') }, tot: { speler: q('[data-tot="speler"]'), bank: q('[data-tot="bank"]') },
      knijp: q('[data-knijptekst]'), snel: q('[data-bc="snel"]'),
      delen: qb('[data-bc="delen"]'), totaal: qb('[data-totaal]'), terug: qb('[data-bc="terug"]'), herhaal: qb('[data-bc="herhaal"]'), herhaalW: qb('[data-herhaal]')
    };
    K.persoon(q('[data-bankport]'), FIG, { maat: 64 });
    K.persoon(q('[data-jijport]'), 'jij', { maat: 64, wacht: 60 });

    // ---------------------------------------------------------------- fiches en grenzen
    function grenzen() { const l = K.limieten(schil); return { min: l.minInzet, max: l.maxInzet.baccarat, gelijk: l.maxInzet.baccaratGelijk }; }
    const maxVak = v => (v === 'gelijk' ? grenzen().gelijk : grenzen().max);
    const som = (x = inzetten) => x.speler + x.bank + x.gelijk;
    function maakFiches() {
      const g = grenzen();
      const lijst = K.ladder(g.min, g.max).filter(c => /^(1|2|5|25)0*$/.test(String(c / 100)) || c === g.min);
      fiches = lijst.slice(0, 6);
      if (!fiches.includes(fiche)) fiche = fiches.includes(vk.fiche) ? vk.fiche : fiches[0];
      el.fiches.innerHTML = fiches.map(c => `<button type="button" role="radio" class="bc__fk" data-fiche="${c}" aria-checked="${c === fiche}" tabindex="${c === fiche ? 0 : -1}">${K.fiche(c)}<span class="vh"> euro</span></button>`).join('');
    }
    function kiesFiche(c) {
      if (!fiches.includes(c)) return;
      fiche = c; vk.fiche = c; schil.bewaar();
      for (const b of el.fiches.children) { const aan = +b.getAttribute('data-fiche') === c; b.setAttribute('aria-checked', aan ? 'true' : 'false'); b.tabIndex = aan ? 0 : -1; }
      schil.geluid.speel('fiche');
    }
    const trede = c => { for (const e of C.data.LADDER) if (e * 100 >= c) return e * 100; return c; };
    function tekenInzet() {
      for (const v of ['speler', 'bank', 'gelijk']) {
        const l = q(`[data-ligt="${v}"]`);
        l.innerHTML = inzetten[v] ? K.fiche(inzetten[v]) : '';
        q(`[data-vak="${v}"]`).setAttribute('aria-label', VAKKEN.find(x => x[0] === v)[1] + ', betaalt ' + VAKKEN.find(x => x[0] === v)[2] + (inzetten[v] ? ', ' + geld(inzetten[v]) + ' ingezet' : ''));
      }
      el.totaal.textContent = som() ? geld(som()) : '';
      const leeg = !som();
      el.herhaalW.textContent = leeg ? 'Herhalen' : 'Verdubbelen';
      el.herhaal.disabled = fase === 'delen' || (leeg && !(vorige && som(vorige)));
      el.terug.disabled = fase === 'delen' || !terug.length;
      el.delen.disabled = fase === 'delen' && !knijp;
    }
    function zet(v) {
      if (fase === 'delen' || schil.bezig()) return false;
      if (fase === 'uitslag') wisUitslag();
      const ander = v === 'speler' ? 'bank' : v === 'bank' ? 'speler' : null;
      if (ander && inzetten[ander]) { schil.melding('Speler en Bank tegelijk kan niet. Kies één kant.', 'fout'); schil.geluid.speel('fout'); return false; }
      const nieuw = trede(inzetten[v] + fiche);
      if (nieuw > maxVak(v)) { schil.melding(`Op ${v === 'gelijk' ? 'Gelijk' : v === 'bank' ? 'Bank' : 'Speler'} mag maximaal ${geld(maxVak(v))}.`, 'fout'); schil.geluid.speel('fout'); return false; }
      if (som() - inzetten[v] + nieuw > schil.saldo()) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); schil.geluid.speel('fout'); return false; }
      terug.push(Object.assign({}, inzetten));
      inzetten[v] = nieuw;
      schil.melding('');
      schil.geluid.speel('fiche');
      tekenInzet();
      const f = q(`[data-ligt="${v}"] .kfiche`);
      if (f) reg.op(f, { dy: -18, duur: 160 });
      schil.zeg(`${v}: ${geld(nieuw)}. Totaal ${geld(som())}.`);
      return true;
    }
    function ongedaan() {
      if (fase === 'delen' || !terug.length) return;
      inzetten = terug.pop();
      schil.geluid.speel('weg');
      tekenInzet();
    }
    function herhaal() {
      if (fase === 'delen' || schil.bezig()) return;
      if (fase === 'uitslag') wisUitslag();
      let nieuw;
      if (!som()) { if (!vorige || !som(vorige)) return; nieuw = Object.assign({}, vorige); }
      else nieuw = { speler: inzetten.speler ? trede(inzetten.speler * 2) : 0, bank: inzetten.bank ? trede(inzetten.bank * 2) : 0, gelijk: inzetten.gelijk ? trede(inzetten.gelijk * 2) : 0 };
      for (const v of ['speler', 'bank', 'gelijk']) if (nieuw[v] > maxVak(v)) { schil.melding(`Dat kan niet: op ${v} mag maximaal ${geld(maxVak(v))}.`, 'fout'); return; }
      if (som(nieuw) > schil.saldo()) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); return; }
      terug.push(Object.assign({}, inzetten));
      inzetten = nieuw;
      schil.melding('');
      schil.geluid.speel('fiche');
      tekenInzet();
    }

    // ---------------------------------------------------------------- tafel
    let beeld = { speler: [], bank: [] };
    function tekenWeg() {
      el.weg.innerHTML = weg.map((x, i) => `<li class="bc__w bc__w--${x}${i === 0 ? ' is-nu' : ''}" aria-label="${x === 'S' ? 'speler' : x === 'B' ? 'bank' : 'gelijk'}">${x}</li>`).join('');
    }
    function wisUitslag() {
      if (fase !== 'uitslag') return;
      fase = 'inzet';
      el.spel.setAttribute('data-fase', 'inzet');
      el.uit.hidden = true;
      for (const b of schil.veld.querySelectorAll('.bc__vak.is-win')) b.classList.remove('is-win');
      // na een uitslag begint de tafel leeg; Herhalen zet de vorige inzet terug
      inzetten = { speler: 0, bank: 0, gelijk: 0 };
      terug.length = 0;
    }
    function zetTot(kant, kaarten) {
      const t = el.tot[kant];
      if (!kaarten.length) { t.hidden = true; return; }
      t.hidden = false;
      t.textContent = String(kaarten.reduce((s, id) => s + punten(id), 0) % 10);
    }
    function tekst(t) { schil.zeg(t); }

    async function delen() {
      if (knijp) { knijp(); return; }
      if (fase === 'delen') { reg.klaar(); return; }
      if (schil.bezig()) return;
      if (fase === 'uitslag') wisUitslag();
      if (!som()) { schil.melding(vorige && som(vorige) ? 'Tik op Speler, Bank of Gelijk, of druk op Herhalen.' : 'Tik op Speler, Bank of Gelijk om in te zetten.', 'fout'); return; }
      const keuze = Object.assign({}, inzetten), totaal = som();
      schil.melding('');
      fase = 'delen';
      el.spel.setAttribute('data-fase', 'delen');
      reg.klaar();
      reg.veeg(el.tafel, Array.from(el.tafel.querySelectorAll('.kt')));
      beeld = { speler: [], bank: [] };
      zetTot('speler', []); zetTot('bank', []);
      el.uit.hidden = true;
      tekenInzet();
      schil.toonSaldo(schil.saldo() - totaal);
      schil.geluid.speel('fiche');
      // in dezelfde tik: vier ruggen
      ['speler', 'bank', 'speler', 'bank'].forEach((k, i) => {
        const kt = K.kaart(null, 'b');
        el.hand[k].append(kt); beeld[k].push(kt);
        reg.deel(kt, el.schoen, { na: i * 170, dicht: true, draai: 10 });
      });
      const r = await schil.ronde({ inzet: totaal, keuze });
      if (gestopt) return;
      if (!r) {
        for (const kt of el.tafel.querySelectorAll('.kt')) kt.remove();
        beeld = { speler: [], bank: [] };
        fase = 'inzet'; el.spel.setAttribute('data-fase', 'inzet'); schil.toonSaldo(null); tekenInzet(); return;
      }
      vorige = keuze; vk.vorige = keuze; vk.fiche = fiche; schil.bewaar();
      speel(r, keuze);
    }

    // de hand in tafelvolgorde laten zien, met knijpen op de laatste kaart van jouw kant
    async function speel(r, keuze) {
      ronde = r;
      const z = r.zicht;
      schil.toonSaldo(schil.saldo());
      const kant = keuze.speler ? 'speler' : keuze.bank ? 'bank' : null;
      const magKnijpen = kant && schil.snelheid() === 1 && !reg.geen();
      const doel = kant ? z[kant].length - 1 : -1;
      const stappen = [['speler', 0], ['bank', 0], ['speler', 1], ['bank', 1]];
      if (z.speler.length > 2) stappen.push(['speler', 2]);
      if (z.bank.length > 2) stappen.push(['bank', 2]);
      // de knijpkaart als laatste van de eerste vier: eerst de andere kant open
      let t = 520;
      const uitgesteld = [];
      for (const [k, i] of stappen) {
        if (gestopt || ronde !== r) return;
        const id = z[k][i];
        let kt = beeld[k][i];
        if (i === 2) {
          await reg.stil();
          zetTot('speler', z.speler.slice(0, beeld.speler.filter(x => x.hasAttribute('data-id')).length));
          zetTot('bank', z.bank.slice(0, beeld.bank.filter(x => x.hasAttribute('data-id')).length));
          kt = K.kaart(null, 'b');
          el.hand[k].append(kt); beeld[k].push(kt);
          reg.deel(kt, el.schoen, { na: 260, dicht: true, draai: 10 });
          t = 520;
        }
        if (magKnijpen && k === kant && i === doel) {
          if (i < 2) { uitgesteld.push([k, i]); continue; }
          await reg.stil();
          await knijpen(kt, id);
          continue;
        }
        reg.draai(kt, id, { na: t });
        t += 170;
        if (i < 2 && uitgesteld.length && stappen.indexOf(stappen.find(s => s[0] === k && s[1] === i)) === 3) { /* doorgaan */ }
        if (k === 'bank' && i === 1 && uitgesteld.length) {
          const [uk, ui] = uitgesteld.pop();
          await reg.stil();
          zetTot(uk === 'speler' ? 'bank' : 'speler', z[uk === 'speler' ? 'bank' : 'speler'].slice(0, 2));
          await knijpen(beeld[uk][ui], z[uk][ui]);
        }
      }
      await reg.stil();
      if (gestopt || ronde !== r) return;
      uitslag(r, false);
    }
    function knijpen(kt, id) {
      return new Promise(klaar => {
        let klok = 0, y0 = null, p = 0;
        el.knijp.hidden = false;
        kt.classList.add('is-knijp');
        el.delen.disabled = false;
        el.delen.querySelector('.kbalk__woord').textContent = 'Omdraaien';
        const sluit = () => {
          if (!knijp) return;
          knijp = null;
          clearTimeout(klok);
          kt.classList.remove('is-knijp');
          kt.style.transform = '';
          kt.removeEventListener('pointerdown', neer);
          w.removeEventListener('pointermove', beweeg);
          w.removeEventListener('pointerup', op);
          el.knijp.hidden = true;
          el.delen.querySelector('.kbalk__woord').textContent = 'Delen';
          el.delen.disabled = true;
          reg.draai(kt, id, { duur: 200 });
          schil.geluid.speel('klak');
          reg.stil().then(klaar);
        };
        const neer = e => { y0 = e.clientY; e.preventDefault(); };
        const beweeg = e => {
          if (y0 == null) return;
          p = Math.max(0, Math.min(1, (y0 - e.clientY) / 70));
          kt.style.transform = `perspective(700px) rotateY(180deg) rotateX(${-p * 38}deg) translateY(${-p * 8}px)`;
          if (p >= 1) sluit();
        };
        const op = () => { if (y0 == null) return; y0 = null; sluit(); };
        knijp = sluit;
        kt.addEventListener('pointerdown', neer);
        w.addEventListener('pointermove', beweeg, { passive: true });
        w.addEventListener('pointerup', op);
        klok = setTimeout(sluit, KNIJP_MS);
      });
    }
    function uitslag(r, hervat) {
      const z = r.zicht;
      fase = 'uitslag';
      el.spel.setAttribute('data-fase', 'uitslag');
      zetTot('speler', z.speler); zetTot('bank', z.bank);
      const wie = z.winnaar === 'speler' ? 'Speler' : z.winnaar === 'bank' ? 'Bank' : 'Gelijkspel';
      const sub = z.winnaar === 'gelijk' ? `Gelijkspel, ${z.punten.speler} tegen ${z.punten.bank}` : `${wie} wint met ${Math.max(z.punten.speler, z.punten.bank)} tegen ${Math.min(z.punten.speler, z.punten.bank)}`;
      const vak = q(`[data-vak="${z.winnaar}"]`);
      if (vak && r.uit > r.inzet) vak.classList.add('is-win');
      inzetten = { speler: z.keuze.speler, bank: z.keuze.bank, gelijk: z.keuze.gelijk };
      tekenInzet();
      K.uitslag(el.uit, r, { sub });
      reg.op(el.uit, { dy: 12 });
      if (vk.laatsteId !== r.ronde_id) {
        weg.unshift(z.winnaar === 'speler' ? 'S' : z.winnaar === 'bank' ? 'B' : 'G');
        weg.length = Math.min(weg.length, 16);
        vk.weg = weg.slice(); vk.laatsteId = r.ronde_id; schil.bewaar();
      }
      tekenWeg();
      if (!hervat) schil.feest(r, null);
      schil.klaar(r, sub + '. ' + K.zinVan(r));
      terug.length = 0;
      tekenInzet();
    }
    function toon(r) {
      reg.klaar();
      if (knijp) knijp();
      for (const kt of el.tafel.querySelectorAll('.kt')) kt.remove();
      beeld = { speler: [], bank: [] };
      ronde = r;
      const z = r.zicht;
      if (!z || !z.speler) return;
      for (const k of ['speler', 'bank']) for (const id of z[k]) { const kt = K.kaart(id, 'b'); el.hand[k].append(kt); beeld[k].push(kt); }
      vorige = Object.assign({}, z.keuze);
      uitslag(r, true);
    }

    // ---------------------------------------------------------------- invoer
    function bedien(wat, knop) {
      if (wat === 'delen') delen();
      else if (wat === 'vak') zet(knop.getAttribute('data-vak'));
      else if (wat === 'terug') ongedaan();
      else if (wat === 'herhaal') herhaal();
      else if (wat === 'snel') { const v = C.voorkeur(); v.snel = v.snel >= 2 ? 1 : 2; OW.na(); knop.setAttribute('aria-pressed', v.snel >= 2 ? 'true' : 'false'); }
    }
    function opDown(e) {
      if (e.button !== 0) return;
      const fk = e.target.closest('[data-fiche]');
      if (fk) { kiesFiche(+fk.getAttribute('data-fiche')); return; }
      const k = e.target.closest('[data-bc]');
      if (k && !k.disabled) {
        K.knop(k);
        if (k.hasAttribute('aria-pressed')) return;
        e.preventDefault();
        bedien(k.getAttribute('data-bc'), k);
        return;
      }
      if (!knijp && reg.loopt() && e.target.closest('[data-tafel]')) reg.klaar();
    }
    function opKlik(e) {
      const fk = e.target.closest('[data-fiche]');
      if (fk && e.detail === 0) { kiesFiche(+fk.getAttribute('data-fiche')); return; }
      const k = e.target.closest('[data-bc]');
      if (!k || k.disabled) return;
      if (k.hasAttribute('aria-pressed') || e.detail === 0) bedien(k.getAttribute('data-bc'), k);
    }
    function toets(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const t = e.target, knop = t && t.closest && t.closest('button'), code = e.code;
      if (code === 'Escape' && (reg.loopt() || knijp)) { if (knijp) knijp(); else reg.klaar(); return true; }
      const fk = t && t.closest && t.closest('[data-fiche]');
      if (fk && (code === 'ArrowRight' || code === 'ArrowLeft')) {
        e.preventDefault();
        const i = fiches.indexOf(fiche) + (code === 'ArrowRight' ? 1 : -1);
        if (i >= 0 && i < fiches.length) { kiesFiche(fiches[i]); el.fiches.children[i].focus(); }
        return true;
      }
      const d = /^(?:Digit|Numpad)([1-6])$/.exec(code);
      if (d && fiches[+d[1] - 1]) { e.preventDefault(); kiesFiche(fiches[+d[1] - 1]); return true; }
      const vak = { KeyS: 'speler', KeyB: 'bank', KeyG: 'gelijk' }[code];
      if (vak) { e.preventDefault(); zet(vak); return true; }
      if (code === 'KeyZ') { e.preventDefault(); ongedaan(); return true; }
      if (code === 'KeyH') { e.preventDefault(); herhaal(); return true; }
      if ((code === 'Space' || code === 'Enter') && knop && !knijp) return false;
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); if (knijp) knijp(); else if (reg.loopt()) reg.klaar(); else delen(); return true; }
      return false;
    }
    schil.veld.addEventListener('pointerdown', opDown);
    schil.balk.addEventListener('pointerdown', opDown);
    schil.veld.addEventListener('click', opKlik);
    schil.balk.addEventListener('click', opKlik);

    maakFiches();
    tekenInzet();
    tekenWeg();
    el.snel.setAttribute('aria-pressed', schil.snelheid() >= 2 ? 'true' : 'false');

    const uitleg = {
      tabel() {
        const f = fiche || 100;
        const rij = (a, b, c) => h`<tr><th scope="row">${a}</th><td class="r">${b}</td><td class="r">${c}</td></tr>`;
        return h`<div class="tabel-wrap"><table class="tabel"><thead><tr><th scope="col">Inzet</th><th scope="col" class="r">Betaalt</th><th scope="col" class="r">Fiche van ${geld(f)}</th></tr></thead><tbody>
          ${rij('Speler', '1 tegen 1', geld(f * 2) + ' terug')}${rij('Bank', '0,95 tegen 1', geld(f + Math.floor(f * 95 / 100)) + ' terug')}${rij('Gelijk', '9 tegen 1', geld(f * 10) + ' terug')}
          </tbody></table></div>
          <p class="kleur-2">Speler en Bank krijgen elk twee kaarten; wie het dichtst bij 9 komt, wint. Tien, boer, vrouw en heer tellen 0, de aas 1; van een totaal boven de 9 telt alleen het laatste cijfer (7 + 8 = 5). Of er een derde kaart komt, staat vast in de regels: de speler trekt bij 0 tot 5, de bank volgt een vaste tabel. Bij gelijkspel krijg je je inzet op Speler en Bank terug. Speler en Bank tegelijk kan niet. Terugbetaling: Speler 98,76%, Bank 98,94%, Gelijk 95,16%.</p>`;
      }
    };

    return {
      toon(r) { toon(r); }, toets, uitleg,
      limieten() { maakFiches(); tekenInzet(); },
      stop() { gestopt = true; if (knijp) knijp(); reg.klaar(); },
      _: { fase: () => fase, ronde: () => ronde, inzetten: () => Object.assign({}, inzetten), zet, kiesFiche, knijpt: () => !!knijp, regie: reg }
    };
  }
})(globalThis);
