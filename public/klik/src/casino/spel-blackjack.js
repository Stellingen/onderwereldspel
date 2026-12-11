/* casino/spel-blackjack.js (M4-S Blackjack, ontwerp 07 v2 §2.7, advies 07-casino/02 §4.2): blackjack tegen de bank.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Regels (motor blackjack@1, de server beslist elke kaart): 6 kaartspellen, elke hand geschud; de bank staat op 17;
 * blackjack 3 tegen 2; dubbel op je eerste twee kaarten (ook na splitsen, niet op gesplitste azen); één keer splitsen;
 * laat opgeven als eerste keuze; bijzetten Perfect Pairs en 21+3. De dichte kaart van de bank komt pas mee als de hand
 * klaar is; tot dan ligt hier alleen een rug.
 *
 * Tafel in de DOM met een vaste set elementen; een kaart is één element (casino/kaarten.js) dat met el.animate() wordt
 * gedeeld en omgedraaid. Delen begint in dezelfde tik (dichte kaarten vliegen al), het antwoord draait ze om.
 * Knoppen: boven Dubbel · Splits · Opgeven (grijs met reden als het niet mag), onder Kaart en Pas. Spiekbriefje (standaard
 * uit) geeft de beste knop een gouden rand; het hangt alleen af van wat je ziet (motor.advies).
 *
 * Toetsen: spatie of Enter = Delen, K = kaart, P = pas, D = dubbel, S = splits, O = opgeven, pijl omhoog en omlaag of
 * + en − = inzet, B = bijzetten, Escape of een tik op het vilt = animatie overslaan.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const K = C.kaarten;
  const { h } = OW;
  const geld = K.geld;

  C.spel('blackjack', { maak });

  function maak(schil) {
    const M = C.motoren.motor('blackjack', 1);
    const B = C.data.v1.blackjack;
    const vk = schil.voorkeur();
    const reg = K.regie(schil);
    const act = K.actie(schil);
    const FIG = K.FIGUREN.mirella;

    let fase = 'inzet';            // inzet · delen · keuze · bank · uitslag
    let ronde = null;              // laatste Ronde van de server
    let inzet = 0, pp = 0, t213 = 0;
    let gestopt = false;
    let bijOpen = false;

    // ---------------------------------------------------------------- opbouw
    OW.morph(schil.veld, h`<div class="kspel bj" data-fase="inzet">
      <div class="ktafel" data-tafel>
        <div class="kbank">
          <canvas class="kport kport--bank" data-bankport aria-hidden="true"></canvas>
          <p class="kbank__naam">${FIG.naam}<span>bank</span></p>
          <span class="ktotaal" data-banktot hidden></span>
        </div>
        <div class="kschoen" data-schoen aria-hidden="true"></div>
        <div class="khand khand--bank" data-bank role="group" aria-label="Kaarten van de bank"></div>
        <svg class="klaken" viewBox="0 0 360 74" aria-hidden="true"><path id="bj-boog" d="M18 18 Q180 92 342 18" fill="none"/>
          <text><textPath href="#bj-boog" startOffset="50%" text-anchor="middle">BLACKJACK BETAALT 3 TEGEN 2</textPath></text>
          <text class="klaken__klein" y="62" x="180" text-anchor="middle">6 kaartspellen · elke hand geschud · bank staat op 17</text></svg>
        <div class="bj__handen" data-handen></div>
        <div class="kuit" data-uit hidden aria-hidden="true"></div>
        <div class="kjij">
          <canvas class="kport" data-jijport aria-hidden="true"></canvas>
          <div class="kjij__inzet" data-stapel></div>
        </div>
        <div class="kpillen">
          <button type="button" class="kpil" data-bj="bij" aria-expanded="false" aria-controls="bj-bij">Bijzetten<span data-bijsom></span></button>
          <button type="button" class="kpil" data-bj="tip" aria-pressed="false">Spiekbriefje</button>
          <button type="button" class="kpil" data-bj="snel" aria-pressed="false">Snel delen</button>
        </div>
      </div>
      <p class="kspel__zin" data-zin>Kies je inzet en druk op Delen.</p>
      <div class="bj__bij" id="bj-bij" data-bijpaneel hidden>
        <div class="bj__bijrij"><span class="bj__bijnaam">Perfect Pairs<small>paar in je eerste twee kaarten: 6, 12 of 27 tegen 1</small></span>
          <div class="kstap"><button type="button" class="kstap__k" data-bj="pp-" aria-label="Perfect Pairs lager">−</button><b class="getal" data-pp></b><button type="button" class="kstap__k" data-bj="pp+" aria-label="Perfect Pairs hoger">+</button></div></div>
        <div class="bj__bijrij"><span class="bj__bijnaam">21+3<small>jouw twee kaarten en de open kaart van de bank: 5 tot 100 tegen 1</small></span>
          <div class="kstap"><button type="button" class="kstap__k" data-bj="t-" aria-label="21+3 lager">−</button><b class="getal" data-t213></b><button type="button" class="kstap__k" data-bj="t+" aria-label="21+3 hoger">+</button></div></div>
      </div>
      <div class="bj__keuzes" data-keuzes>
        <button type="button" class="kkeus" data-bj="dubbel"><b>Dubbel</b><small data-r="dubbel"></small></button>
        <button type="button" class="kkeus" data-bj="splits"><b>Splits</b><small data-r="splits"></small></button>
        <button type="button" class="kkeus" data-bj="opgeven"><b>Opgeven</b><small data-r="opgeven"></small></button>
      </div>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="kbalk bj-balk" data-fase="inzet">
      <div class="kbalk__inzet">
        <div class="kstap kstap--groot"><button type="button" class="kstap__k" data-bj="min" aria-label="Inzet lager">−</button>
          <span class="kstap__w"><small>Inzet</small><b class="getal" data-inzet></b></span>
          <button type="button" class="kstap__k" data-bj="plus" aria-label="Inzet hoger">+</button></div>
        <button type="button" class="knop knop--hoofd kbalk__hoofd" data-bj="delen"><span class="kbalk__woord">Delen</span><span class="kbalk__bedrag getal" data-delenbedrag></span></button>
      </div>
      <div class="kbalk__keuze">
        <button type="button" class="kknop" data-bj="kaart">Kaart</button>
        <button type="button" class="kknop" data-bj="pas">Pas</button>
      </div>
    </div>`.html);

    const q = s => schil.veld.querySelector(s);
    const qb = s => schil.balk.querySelector(s);
    const el = {
      spel: q('.bj'), tafel: q('[data-tafel]'), bank: q('[data-bank]'), banktot: q('[data-banktot]'), schoen: q('[data-schoen]'),
      handen: q('[data-handen]'), uit: q('[data-uit]'), zin: q('[data-zin]'), stapel: q('[data-stapel]'), keuzes: q('[data-keuzes]'),
      bij: q('[data-bijpaneel]'), pp: q('[data-pp]'), t213: q('[data-t213]'), bijsom: q('[data-bijsom]'),
      balk: qb('.bj-balk'), inzet: qb('[data-inzet]'), delen: qb('[data-bj="delen"]'), delenBedrag: qb('[data-delenbedrag]'),
      kaart: qb('[data-bj="kaart"]'), pas: qb('[data-bj="pas"]'),
      tip: q('[data-bj="tip"]'), snel: q('[data-bj="snel"]'), bijKnop: q('[data-bj="bij"]')
    };
    K.persoon(q('[data-bankport]'), FIG, { maat: 64 });
    K.persoon(q('[data-jijport]'), 'jij', { maat: 64, wacht: 60 });

    // ---------------------------------------------------------------- inzet en grenzen
    function grenzen() {
      const l = K.limieten(schil);
      return { min: l.minInzet, max: l.maxInzet.blackjack, bij: l.maxInzet.bijzet };
    }
    function zetInzet(c) {
      const g = grenzen();
      const lijst = K.ladder(g.min, g.max);
      inzet = lijst.includes(c) ? c : K.stap(lijst, c || g.min, 0);
      const bl = [0].concat(K.ladder(g.min, g.bij));
      if (!bl.includes(pp)) pp = 0;
      if (!bl.includes(t213)) t213 = 0;
      tekenInzet();
    }
    function tekenInzet() {
      el.inzet.textContent = geld(inzet);
      el.pp.textContent = pp ? geld(pp) : 'uit';
      el.t213.textContent = t213 ? geld(t213) : 'uit';
      el.bijsom.textContent = pp + t213 ? ' · ' + geld(pp + t213) : '';
      el.delenBedrag.textContent = geld(inzet + pp + t213);
      const g = grenzen();
      qb('[data-bj="min"]').disabled = inzet <= g.min;
      qb('[data-bj="plus"]').disabled = inzet >= g.max;
      if (fase === 'inzet' || fase === 'uitslag') el.stapel.innerHTML = K.fiche(inzet);
    }
    function veranderInzet(r) {
      if (fase !== 'inzet' && fase !== 'uitslag') return;
      const g = grenzen();
      const nieuw = K.stap(K.ladder(g.min, g.max), inzet, r);
      if (nieuw === inzet) return;
      inzet = nieuw; vk.inzet = inzet; schil.bewaar();
      schil.geluid.speel('fiche');
      tekenInzet();
      schil.zeg('Inzet ' + geld(inzet));
    }
    function veranderBij(wat, r) {
      if (fase !== 'inzet' && fase !== 'uitslag') return;
      const g = grenzen();
      const bl = [0].concat(K.ladder(g.min, g.bij));
      const oud = wat === 'pp' ? pp : t213;
      const nieuw = K.stap(bl, oud, r);
      if (wat === 'pp') pp = nieuw; else t213 = nieuw;
      vk.pp = pp; vk.t213 = t213; schil.bewaar();
      schil.geluid.speel(nieuw > oud ? 'fiche' : 'weg');
      tekenInzet();
    }
    function zetBij(open) {
      bijOpen = open;
      el.bij.hidden = !open;
      el.bijKnop.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    // ---------------------------------------------------------------- de kaarten op tafel
    // beeld = {bank: [kt], handen: [{el, rij, tot, label, kaarten: [kt]}]}
    let beeld = { bank: [], handen: [] };
    function nieuweHand(i) {
      const d = document.createElement('div');
      d.className = 'bj__hand';
      d.setAttribute('role', 'group');
      d.innerHTML = '<div class="khand"></div><span class="ktotaal" hidden></span><span class="bj__label" hidden></span><span class="bj__fiche"></span>';
      d.setAttribute('aria-label', 'Jouw hand' + (i ? ' 2' : ''));
      el.handen.append(d);
      return { el: d, rij: d.firstChild, tot: d.children[1], label: d.children[2], fiche: d.children[3], kaarten: [] };
    }
    function leeg() {
      for (const kt of el.tafel.querySelectorAll('.kt')) kt.remove();
      el.handen.replaceChildren();
      el.bank.replaceChildren();
      beeld = { bank: [], handen: [] };
      el.banktot.hidden = true;
      el.uit.hidden = true;
    }
    function veegWeg() {
      reg.klaar();
      reg.veeg(el.tafel, Array.from(el.tafel.querySelectorAll('.kt')));
      el.handen.replaceChildren();
      el.bank.replaceChildren();
      beeld = { bank: [], handen: [] };
      el.banktot.hidden = true;
      el.uit.hidden = true;
    }
    function tekst(t) { el.zin.textContent = t; }
    const totTekst = (t, zacht) => (zacht && t <= 21 && t !== 21 ? `${t - 10} of ${t}` : String(t));

    // zet het beeld gelijk aan het zicht. anim: nieuwe kaarten delen, dichte omdraaien; geeft de vertraging (ms) van het eind
    function teken(z, anim, start) {
      let t = start || 0;
      const STAP = 180, DRAAI = 250, BANK = 350;
      // handen: bij splitsen opnieuw opbouwen (de eerste kaart blijft liggen, de tweede komt erbij)
      if (beeld.handen.length !== z.handen.length) {
        const oud = beeld.handen.map(x => x.kaarten.map(kt => kt));
        el.handen.replaceChildren();
        beeld.handen = [];
        z.handen.forEach((hd, i) => {
          const hb = nieuweHand(i);
          beeld.handen.push(hb);
          hd.k.forEach((id, j) => {
            // de kaarten die al op tafel lagen (eerste van elke hand na splitsen) zonder vlucht
            const was = oud.length && j === 0 ? (i === 0 ? oud[0][0] : oud[0][1]) : null;
            const kt = was && was.getAttribute('data-id') ? was : K.kaart(id, 'm');
            if (kt !== was) { hb.rij.append(kt); if (anim) reg.deel(kt, el.schoen, { na: t }); t += anim ? STAP : 0; }
            else hb.rij.append(kt);
            hb.kaarten.push(kt);
          });
        });
      }
      z.handen.forEach((hd, i) => {
        const hb = beeld.handen[i];
        for (let j = 0; j < hd.k.length; j++) {
          const kt = hb.kaarten[j];
          if (!kt) {
            const n = K.kaart(anim ? null : hd.k[j], 'm');
            hb.rij.append(n); hb.kaarten.push(n);
            if (anim) { reg.deel(n, el.schoen, { na: t, dicht: true }); reg.draai(n, hd.k[j], { na: t + 160 }); t += STAP; }
          } else if (!kt.hasAttribute('data-id')) {
            if (anim) { reg.draai(kt, hd.k[j], { na: t }); t += 120; } else K.zet(kt, hd.k[j]);
          }
        }
        // weg met dichte kaarten die er niet meer horen (fout of herstel)
        while (hb.kaarten.length > hd.k.length) hb.kaarten.pop().remove();
      });
      // de bank: open de eerste, dicht de tweede zolang de hand loopt
      const bank = z.status === 'open' ? [z.dealer[0], null] : z.dealer;
      let tb = start || 0;
      bank.forEach((id, j) => {
        let kt = beeld.bank[j];
        if (!kt) {
          kt = K.kaart(id == null || anim ? null : id, 'm');
          el.bank.append(kt); beeld.bank.push(kt);
          if (anim) {
            const extra = j >= 2;
            if (extra) tb = Math.max(tb, t) + BANK;
            reg.deel(kt, el.schoen, { na: extra ? tb : t, dicht: true, draai: 10 });
            if (id != null) reg.draai(kt, id, { na: (extra ? tb : t) + 160 });
            if (!extra) t += STAP;
          }
        } else if (id != null && !kt.hasAttribute('data-id')) {
          if (anim) { tb = Math.max(tb, t) + (j === 1 ? 300 : 0); reg.draai(kt, id, { na: tb, duur: DRAAI }); } else K.zet(kt, id);
        }
      });
      while (beeld.bank.length > bank.length) beeld.bank.pop().remove();
      return Math.max(t, tb) + (anim ? DRAAI : 0);
    }

    // totalen, inzetten en labels (na de animatie)
    function tekenStand(z) {
      z.handen.forEach((hd, i) => {
        const hb = beeld.handen[i];
        if (!hb) return;
        hb.tot.hidden = false;
        hb.tot.textContent = totTekst(hd.totaal, hd.zacht);
        hb.tot.classList.toggle('is-over', hd.totaal > 21);
        hb.el.classList.toggle('is-actief', z.status === 'open' && z.actief === i && z.handen.length > 1);
        hb.fiche.innerHTML = (K.fiche(hd.inzet));
        let label = '';
        if (hd.opgegeven) label = 'Opgegeven';
        else if (hd.totaal > 21) label = 'Over 21';
        else if (z.status === 'klaar' && hd.terug != null) {
          if (z.blackjack && z.handen.length === 1 && hd.terug > hd.inzet) label = 'Blackjack';
          else label = hd.terug > hd.inzet ? 'Gewonnen' : hd.terug === hd.inzet ? 'Gelijk' : 'Verloren';
        } else if (hd.dubbel) label = 'Verdubbeld';
        hb.label.hidden = !label;
        hb.label.textContent = label;
        hb.label.className = 'bj__label' + (label === 'Gewonnen' || label === 'Blackjack' ? ' is-win' : '');
      });
      el.banktot.hidden = !z.dealer.length;
      el.banktot.textContent = z.status === 'open' ? String(z.dealerTotaal) : totTekst(z.dealerTotaal, false);
      el.banktot.classList.toggle('is-over', z.dealerTotaal > 21);
      el.stapel.innerHTML = z.status === 'open' ? '' : (K.fiche(inzet));
    }

    // ---------------------------------------------------------------- knoppen en hints
    function tekenKeuzes() {
      const z = ronde && ronde.zicht;
      const open = !!(z && z.status === 'open' && fase === 'keuze');
      const kan = open ? z.kan : [];
      const hd = open ? z.handen[z.actief] : null;
      const genoeg = hd ? schil.saldo() >= hd.inzet : false;
      const reden = {
        dubbel: !open ? '' : !kan.includes('dubbel') ? (hd.azen ? 'niet na azen' : 'alleen op 2 kaarten') : !genoeg ? 'te weinig geld' : geld(hd.inzet) + ' erbij',
        splits: !open ? '' : !kan.includes('splits') ? (z.handen.length > 1 ? 'één keer' : 'geen paar') : !genoeg ? 'te weinig geld' : geld(hd.inzet) + ' erbij',
        opgeven: !open ? '' : !kan.includes('opgeven') ? 'alleen eerst' : 'helft terug'
      };
      for (const k of ['dubbel', 'splits', 'opgeven']) {
        const b = q(`[data-bj="${k}"]`);
        b.disabled = !open || !kan.includes(k) || (k !== 'opgeven' && !genoeg) || act.bezig();
        b.querySelector('small').textContent = reden[k];
      }
      el.kaart.disabled = el.pas.disabled = !open || act.bezig();
      // Spiekbriefje: alleen uit wat je ziet
      for (const b of schil.veld.querySelectorAll('.is-tip')) b.classList.remove('is-tip');
      for (const b of schil.balk.querySelectorAll('.is-tip')) b.classList.remove('is-tip');
      if (open && vk.tip) {
        let a = M.advies(z);
        if ((a === 'dubbel' || a === 'splits') && !genoeg) a = M.advies(Object.assign({}, z, { kan: z.kan.filter(x => x !== a) }));
        const b = a === 'kaart' ? el.kaart : a === 'pas' ? el.pas : q(`[data-bj="${a}"]`);
        if (b) b.classList.add('is-tip');
        tekst('Spiekbriefje: ' + { kaart: 'neem een kaart', pas: 'pas', dubbel: 'verdubbel', splits: 'splits', opgeven: 'geef op' }[a] + '.');
      } else if (open) tekst(z.handen.length > 1 ? `Hand ${z.actief + 1} van 2: kaart of pas?` : 'Kaart of pas?');
    }
    function zetFase(f) {
      fase = f;
      el.spel.setAttribute('data-fase', f);
      el.balk.setAttribute('data-fase', f === 'uitslag' ? 'inzet' : f);
      el.delen.disabled = f === 'delen' || f === 'bank';
      tekenKeuzes();
    }

    // ---------------------------------------------------------------- een hand spelen
    async function delen() {
      if (fase === 'delen' || fase === 'bank') { reg.klaar(); return; }
      if (fase === 'keuze' || schil.bezig()) return;
      const totaal = inzet + pp + t213;
      if (totaal > schil.saldo()) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); schil.geluid.speel('fout'); return; }
      // zichtbaar in dezelfde tik: oude kaarten weg, vier dichte kaarten vliegen, saldo zonder de inzet
      schil.melding('');
      if (bijOpen) zetBij(false);
      veegWeg();
      zetFase('delen');
      tekst('De kaarten worden gedeeld.');
      el.stapel.innerHTML = '';
      schil.toonSaldo(schil.saldo() - totaal);
      schil.geluid.speel('fiche');
      const hb = nieuweHand(0);
      beeld.handen.push(hb);
      const volg = [hb.rij, el.bank, hb.rij, el.bank];
      volg.forEach((rij, i) => {
        const kt = K.kaart(null, 'm');
        rij.append(kt);
        (rij === el.bank ? beeld.bank : hb.kaarten).push(kt);
        reg.deel(kt, el.schoen, { na: i * 180, dicht: true, draai: rij === el.bank ? 10 : -14 });
      });
      hb.fiche.innerHTML = (K.fiche(inzet));
      const r = await schil.ronde({ inzet, keuze: pp || t213 ? { pp, t213 } : {} });
      if (gestopt) return;
      if (!r) { leeg(); schil.toonSaldo(null); zetFase('inzet'); tekenInzet(); tekst('Kies je inzet en druk op Delen.'); return; }
      vk.inzet = inzet; vk.pp = pp; vk.t213 = t213; schil.bewaar();
      verder(r, true);
    }

    // een nieuwe Ronde van de server laten zien (na delen of een keuze)
    function verder(r, anim) {
      ronde = r;
      const z = r.zicht;
      schil.toonSaldo(schil.saldo());
      // eerste vier kaarten na het delen: in de volgorde van tafel omdraaien
      if (anim && beeld.handen.length === 1 && beeld.handen[0].kaarten.length === 2 && !beeld.handen[0].kaarten[0].hasAttribute('data-id')) {
        const hb = beeld.handen[0];
        const t0 = 560;
        reg.draai(hb.kaarten[0], z.handen[0].k[0], { na: t0 });
        reg.draai(beeld.bank[0], z.dealer[0], { na: t0 + 110 });
        reg.draai(hb.kaarten[1], z.handen[0].k[1], { na: t0 + 220 });
        if (z.status === 'klaar') reg.draai(beeld.bank[1], z.dealer[1], { na: t0 + 640 });
        teken(z, true, t0 + 640);
      } else teken(z, anim);
      zetFase(z.status === 'open' ? 'keuze' : 'bank');
      if (z.status !== 'open') { el.kaart.disabled = el.pas.disabled = true; tekst(z.dealer.length > 2 ? 'De bank speelt.' : ''); }
      reg.stil().then(() => {
        if (gestopt || ronde !== r) return;
        tekenStand(z);
        if (z.status === 'open') { zetFase('keuze'); schil.zeg(zegHand(z)); return; }
        uitslag(r, !anim);
      });
    }
    function zegHand(z) {
      const hd = z.handen[z.actief];
      return `Jouw kaarten: ${hd.k.map(K.naam).join(', ')}. Totaal ${totTekst(hd.totaal, hd.zacht)}. De bank toont ${K.naam(z.dealer[0])}.`;
    }

    async function keuze(soort) {
      if (fase !== 'keuze' || act.bezig() || !ronde || ronde.zicht.status !== 'open') return;
      const z = ronde.zicht;
      if (!z.kan.includes(soort)) return;
      const hd = z.handen[z.actief];
      if ((soort === 'dubbel' || soort === 'splits') && schil.saldo() < hd.inzet) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); return; }
      // zichtbaar in dezelfde tik: knoppen dicht, een dichte kaart schuift alvast aan
      schil.melding('');
      el.kaart.disabled = el.pas.disabled = true;
      for (const b of el.keuzes.querySelectorAll('button')) b.disabled = true;
      let wacht = null;
      const hb = beeld.handen[z.actief];
      if (soort === 'kaart' || soort === 'dubbel') {
        wacht = K.kaart(null, 'm');
        if (soort === 'dubbel') wacht.classList.add('kt--dubbel');
        hb.rij.append(wacht); hb.kaarten.push(wacht);
        reg.deel(wacht, el.schoen, { dicht: true });
        schil.geluid.speel('fiche');
      }
      if (soort === 'dubbel' || soort === 'splits') { schil.toonSaldo(schil.saldo() - hd.inzet); hb.fiche.innerHTML = (K.fiche(hd.inzet * 2)); }
      if (soort === 'pas') schil.geluid.speel('klak');
      const r = await act.stuur(ronde, soort);
      if (gestopt) return;
      if (!r) {
        if (wacht) { wacht.remove(); hb.kaarten.pop(); }
        schil.toonSaldo(null);
        tekenStand(ronde.zicht);
        zetFase('keuze');
        return;
      }
      verder(r, true);
    }

    function uitslag(r, hervat) {
      const z = r.zicht;
      zetFase('uitslag');
      tekenStand(z);
      const ik = z.handen.map(hd => (hd.opgegeven ? 'opgegeven' : hd.totaal > 21 ? 'over 21' : String(hd.totaal))).join(' en ');
      const bank = z.dealerBlackjack ? 'blackjack' : z.dealerTotaal > 21 ? 'over 21' : String(z.dealerTotaal);
      const bij = [];
      if (z.bijzet && z.bijzet.pp) bij.push('Perfect Pairs ' + (z.bijzetUit.pp ? geld(z.bijzetUit.pp) : 'niets'));
      if (z.bijzet && z.bijzet.t213) bij.push('21+3 ' + (z.bijzetUit.t213 ? geld(z.bijzetUit.t213) : 'niets'));
      const sub = (z.blackjack && !z.dealerBlackjack ? 'Blackjack! ' : '') + `Jij ${ik}, bank ${bank}` + (bij.length ? ' · ' + bij.join(' · ') : '');
      K.uitslag(el.uit, r, { sub });
      reg.op(el.uit, { dy: 12 });
      tekst(K.kopVan(r) + '. Kies je inzet en druk op Delen.');
      if (!hervat) schil.feest(r, null);
      schil.klaar(r, `Jij ${ik}, bank ${bank}. ` + K.zinVan(r));
      el.stapel.innerHTML = (K.fiche(inzet));
      tekenInzet();
    }

    // na verversen of in een ander tabblad: dezelfde hand, zonder animatie
    function toon(r) {
      reg.klaar();
      leeg();
      ronde = r;
      const z = r.zicht;
      if (!z || !z.handen) return;
      if (z.handen[0]) inzet = z.handen[0].inzet / (z.handen[0].dubbel ? 2 : 1);
      if (z.bijzet) { pp = z.bijzet.pp || 0; t213 = z.bijzet.t213 || 0; }
      tekenInzet();
      teken(z, false);
      tekenStand(z);
      if (z.status === 'open') { zetFase('keuze'); schil.toonSaldo(schil.saldo()); schil.zeg(zegHand(z)); }
      else uitslag(r, true);
    }

    // ---------------------------------------------------------------- invoer
    function bedien(wat, knop) {
      if (wat === 'delen') delen();
      else if (wat === 'min') veranderInzet(-1);
      else if (wat === 'plus') veranderInzet(1);
      else if (wat === 'pp-') veranderBij('pp', -1);
      else if (wat === 'pp+') veranderBij('pp', 1);
      else if (wat === 't-') veranderBij('t213', -1);
      else if (wat === 't+') veranderBij('t213', 1);
      else if (wat === 'bij') { if (fase === 'inzet' || fase === 'uitslag') zetBij(!bijOpen); }
      else if (wat === 'tip') { vk.tip = !vk.tip; schil.bewaar(); knop.setAttribute('aria-pressed', vk.tip ? 'true' : 'false'); tekenKeuzes(); }
      else if (wat === 'snel') { const v = C.voorkeur(); v.snel = v.snel >= 2 ? 1 : 2; OW.na(); tekenSnel(); }
      else keuze(wat);
    }
    function tekenSnel() { el.snel.setAttribute('aria-pressed', schil.snelheid() >= 2 ? 'true' : 'false'); }
    function opDown(e) {
      if (e.button !== 0) return;
      const k = e.target.closest('[data-bj]');
      if (k && !k.disabled) {
        K.knop(k);
        if (k.getAttribute('aria-controls') || k.hasAttribute('aria-pressed')) return;      // schakelaars bij click
        e.preventDefault();
        bedien(k.getAttribute('data-bj'), k);
        return;
      }
      if (reg.loopt() && e.target.closest('[data-tafel]')) reg.klaar();            // tik op het vilt: meteen naar het eind
    }
    function opKlik(e) {
      const k = e.target.closest('[data-bj]');
      if (!k || k.disabled) return;
      if (k.getAttribute('aria-controls') || k.hasAttribute('aria-pressed')) { bedien(k.getAttribute('data-bj'), k); return; }
      if (e.detail !== 0) return;                     // muis en aanraken gingen al bij pointerdown
      bedien(k.getAttribute('data-bj'), k);
    }
    function toets(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select')) return false;
      const knop = t && t.closest && t.closest('button');
      const code = e.code;
      if (code === 'Escape' && reg.loopt()) { reg.klaar(); return true; }
      if ((code === 'Space' || code === 'Enter') && knop) return false;      // de knop zelf
      const kies = { KeyK: 'kaart', KeyP: 'pas', KeyD: 'dubbel', KeyS: 'splits', KeyO: 'opgeven' }[code];
      if (kies && fase === 'keuze') { e.preventDefault(); keuze(kies); return true; }
      if ((code === 'Space' || code === 'Enter' || code === 'NumpadEnter') && (fase === 'inzet' || fase === 'uitslag')) { e.preventDefault(); delen(); return true; }
      if ((code === 'Space' || code === 'Enter') && reg.loopt()) { e.preventDefault(); reg.klaar(); return true; }
      if (code === 'ArrowUp' || code === 'Equal' || code === 'NumpadAdd') { e.preventDefault(); veranderInzet(1); return true; }
      if (code === 'ArrowDown' || code === 'Minus' || code === 'NumpadSubtract') { e.preventDefault(); veranderInzet(-1); return true; }
      if (code === 'KeyB' && (fase === 'inzet' || fase === 'uitslag')) { e.preventDefault(); zetBij(!bijOpen); return true; }
      return false;
    }
    schil.veld.addEventListener('pointerdown', opDown);
    schil.balk.addEventListener('pointerdown', opDown);
    schil.veld.addEventListener('click', opKlik);
    schil.balk.addEventListener('click', opKlik);

    // ---------------------------------------------------------------- eerste beeld
    pp = vk.pp || 0; t213 = vk.t213 || 0;
    zetInzet(vk.inzet || 0);
    el.tip.setAttribute('aria-pressed', vk.tip ? 'true' : 'false');
    tekenSnel();
    zetFase('inzet');

    const uitleg = {
      tabel() {
        const pr = B.perfectPairs, t = B.eenentwintigPlus3;
        const rij = (a, b, c) => h`<tr><th scope="row">${a}</th><td class="r">${b}</td><td class="r">${c}</td></tr>`;
        return h`<div class="tabel-wrap"><table class="tabel"><thead><tr><th scope="col">Hand</th><th scope="col" class="r">Betaalt</th><th scope="col" class="r">Bij ${geld(inzet)}</th></tr></thead><tbody>
          ${rij('Je wint', '1 tegen 1', geld(inzet * 2) + ' terug')}
          ${rij('Blackjack (aas en 10, H, V of B)', '3 tegen 2', geld(inzet * 2.5) + ' terug')}
          ${rij('Gelijk', 'inzet terug', geld(inzet) + ' terug')}
          ${rij('Opgeven', 'helft terug', geld(Math.floor(inzet / 2)) + ' terug')}
          </tbody></table></div>
          <h3 class="uitleg__kop">Bijzetten</h3>
          <div class="tabel-wrap"><table class="tabel"><thead><tr><th scope="col">Perfect Pairs</th><th scope="col" class="r">Betaalt</th></tr></thead><tbody>
          ${rij('Zelfde kaart, zelfde kleur', pr.perfect + ' tegen 1', '')}${rij('Paar in dezelfde kleur (rood of zwart)', pr.kleur + ' tegen 1', '')}${rij('Paar, rood en zwart', pr.gemengd + ' tegen 1', '')}
          </tbody></table></div>
          <div class="tabel-wrap"><table class="tabel"><thead><tr><th scope="col">21+3</th><th scope="col" class="r">Betaalt</th></tr></thead><tbody>
          ${rij('Drie gelijk in dezelfde kleur', t.drieGelijkKleur + ' tegen 1', '')}${rij('Straat in kleur', t.straatKleur + ' tegen 1', '')}${rij('Drie gelijk', t.drieGelijk + ' tegen 1', '')}${rij('Straat', t.straat + ' tegen 1', '')}${rij('Kleur', t.kleur + ' tegen 1', '')}
          </tbody></table></div>
          <p class="kleur-2">De bank staat op 17, ook met een aas. Heeft de bank een aas of een 10 open, dan kijkt hij meteen of hij blackjack heeft. Dubbel kan op je eerste twee kaarten, ook na splitsen (niet op gesplitste azen). Splitsen kan één keer; azen krijgen dan elk één kaart. Opgeven kan alleen als eerste keuze en geeft de helft van je inzet terug. Verzekering is er niet. Het Spiekbriefje (op de tafel) laat de beste keuze zien bij wat jij ziet. Laat je een hand 24 uur liggen, dan maakt de bank hem af met kaart en pas volgens het Spiekbriefje.</p>`;
      }
    };

    return {
      toon(r) { toon(r); },
      toets,
      uitleg,
      limieten() { zetInzet(inzet); },
      stop() { gestopt = true; act.stop(); reg.klaar(); },
      _: { fase: () => fase, ronde: () => ronde, inzet: () => inzet, zetInzet, zetBij: (a, b) => { pp = a; t213 = b; tekenInzet(); }, regie: reg }
    };
  }
})(globalThis);
