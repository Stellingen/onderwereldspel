/* casino/spel-videopoker.js (M4-S Videopoker, ontwerp 07 v2 §2.9, advies 07-casino/02 §4.3): Jacks or Better 9/6.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Vijf kaarten uit 52; tik op een kaart om hem vast te houden, ruil de rest één keer. De server trekt bij de start tien
 * kaarten maar stuurt alleen je hand; de vervangers komen pas na Ruilen. Tabel in twee kolommen (de rij van je hand licht
 * op), vijf kaarten van 66 × 92, één knop Delen of Ruilen (64 px).
 *
 * Spiekbriefje (standaard uit): de beste keuze, exact over alle trekkingen (zelfde uitkomst als motor.besteVast). Een snelle
 * eigen telling in stukjes van een paar ms na het delen, zodat de tafel nooit hapert.
 *
 * Toetsen: 1 tot 5 = kaart vasthouden, spatie of Enter = Delen of Ruilen, pijl omhoog en omlaag of + en − = inzet.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const K = C.kaarten;
  const { h } = OW;
  const geld = K.geld;
  const RIJEN = [['royal', 'Royal flush'], ['straatKleur', 'Straat in kleur'], ['carre', 'Carré'], ['fullHouse', 'Full house'], ['kleur', 'Kleur'],
    ['straat', 'Straat'], ['drieGelijk', 'Drie gelijk'], ['tweePaar', 'Twee paar'], ['boerenOfBeter', 'Paar boeren of hoger']];

  C.spel('videopoker', { maak });

  // ---------------------------------------------------------------- beste keuze, exact (Jacks or Better)
  function maakTeller(T) {
    const tel = new Int8Array(13);
    // uitbetaling (× inzet) van vijf kaarten 0..51
    function x5(a, b, c, d, e) {
      const ra = a % 13, rb = b % 13, rc = c % 13, rd = d % 13, re = e % 13;
      const s = (a / 13) | 0;
      const kleur = ((b / 13) | 0) === s && ((c / 13) | 0) === s && ((d / 13) | 0) === s && ((e / 13) | 0) === s;
      const m = (1 << ra) | (1 << rb) | (1 << rc) | (1 << rd) | (1 << re);
      let n = 0, x = m;
      while (x) { x &= x - 1; n++; }
      if (n === 5) {
        let straat = m === 0x100F;
        if (!straat) { let lo = 0; while (!((m >> lo) & 1)) lo++; straat = (m >> lo) === 31; }
        if (straat && kleur) return m === 0x1F00 ? T.royal : T.straatKleur;
        if (kleur) return T.kleur;
        if (straat) return T.straat;
        return 0;
      }
      tel[ra]++; tel[rb]++; tel[rc]++; tel[rd]++; tel[re]++;
      let hoog = 0, paarW = -1;
      for (const r of [ra, rb, rc, rd, re]) { if (tel[r] > hoog) hoog = tel[r]; if (tel[r] === 2) paarW = r; }
      tel[ra] = 0; tel[rb] = 0; tel[rc] = 0; tel[rd] = 0; tel[re] = 0;
      if (n === 4) return paarW >= 9 ? T.boerenOfBeter : 0;
      if (n === 3) return hoog === 3 ? T.drieGelijk : T.tweePaar;
      return hoog === 4 ? T.carre : T.fullHouse;
    }
    return x5;
  }
  const BINOM = [1, 47, 1081, 16215, 178365, 1533939];
  // async: geeft het beste masker (bit i = kaart i blijft), in stukjes van ±6 ms; weg() breekt af
  function besteKeuze(hand, T, weg) {
    const x5 = maakTeller(T);
    const rest = [];
    for (let id = 0; id < 52; id++) if (hand.indexOf(id) < 0) rest.push(id);
    let best = -1, bestSom = 0, bestN = 1, m = 0;
    return new Promise(klaar => {
      function stuk() {
        if (weg()) return klaar(null);
        const t0 = performance.now();
        while (m < 32 && performance.now() - t0 < 6) {
          const vast = [];
          for (let i = 0; i < 5; i++) if ((m >> i) & 1) vast.push(hand[i]);
          const k = 5 - vast.length, kaart = vast.concat([0, 0, 0, 0, 0]).slice(0, 5);
          let som = 0;
          const L = rest.length;
          if (k === 0) som = x5(kaart[0], kaart[1], kaart[2], kaart[3], kaart[4]);
          else if (k === 1) for (let a = 0; a < L; a++) { kaart[4] = rest[a]; som += x5(kaart[0], kaart[1], kaart[2], kaart[3], kaart[4]); }
          else if (k === 2) for (let a = 0; a < L; a++) for (let b = a + 1; b < L; b++) som += x5(kaart[0], kaart[1], kaart[2], rest[a], rest[b]);
          else if (k === 3) for (let a = 0; a < L; a++) for (let b = a + 1; b < L; b++) for (let c = b + 1; c < L; c++) som += x5(kaart[0], kaart[1], rest[a], rest[b], rest[c]);
          else if (k === 4) for (let a = 0; a < L; a++) for (let b = a + 1; b < L; b++) for (let c = b + 1; c < L; c++) for (let d = c + 1; d < L; d++) som += x5(kaart[0], rest[a], rest[b], rest[c], rest[d]);
          else for (let a = 0; a < L; a++) for (let b = a + 1; b < L; b++) for (let c = b + 1; c < L; c++) for (let d = c + 1; d < L; d++) for (let e = d + 1; e < L; e++) som += x5(rest[a], rest[b], rest[c], rest[d], rest[e]);
          const n = BINOM[k];
          if (best < 0 || som * bestN > bestSom * n) { best = m; bestSom = som; bestN = n; }
          m++;
        }
        if (m < 32) setTimeout(stuk, 0); else klaar(best);
      }
      setTimeout(stuk, 0);
    });
  }
  C.videopokerBeste = besteKeuze;          // voor de test: zelfde uitkomst als motor.besteVast

  function maak(schil) {
    const T = C.data.v1.videopoker.tabel;
    const poker = C.poker;
    const vk = schil.voorkeur();
    const reg = K.regie(schil);
    const act = K.actie(schil);

    let fase = 'inzet';            // inzet · delen · keuze · ruilen · uitslag
    let ronde = null, inzet = 0, vast = 0, gestopt = false, tip = null, tipVoor = null;

    OW.morph(schil.veld, h`<div class="kspel vp" data-fase="inzet">
      <div class="vp__kast" data-tafel>
        <table class="vp__tabel" aria-label="Uitbetaling bij je inzet"><tbody>
          ${RIJEN.map(r => h`<tr data-rij="${r[0]}"><th scope="row">${r[1]}</th><td class="getal">${T[r[0]]}×</td><td class="getal" data-bedrag></td></tr>`)}
        </tbody></table>
        <div class="vp__scherm">
          <p class="vp__naam" data-naam>Jacks or Better</p>
          <div class="vp__kaarten" data-kaarten role="group" aria-label="Jouw kaarten"></div>
          <p class="vp__hint" data-hint aria-live="off"></p>
        </div>
        <div class="kuit" data-uit hidden aria-hidden="true"></div>
        <div class="vp__onder">
          <div class="vp__jij"><canvas class="kport" data-jijport aria-hidden="true"></canvas><span class="kjij__naam">Jij</span></div>
          <div class="vp__pillen">
            <button type="button" class="kpil" data-vp="tip" aria-pressed="false">Spiekbriefje</button>
            <button type="button" class="kpil" data-vp="snel" aria-pressed="false">Snel delen</button>
          </div>
        </div>
      </div>
      <p class="kspel__zin" data-zin>Kies je inzet en druk op Delen.</p>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="kbalk vp-balk" data-fase="inzet">
      <div class="kbalk__inzet">
        <div class="kstap kstap--groot"><button type="button" class="kstap__k" data-vp="min" aria-label="Inzet lager">−</button>
          <span class="kstap__w"><small>Inzet</small><b class="getal" data-inzet></b></span>
          <button type="button" class="kstap__k" data-vp="plus" aria-label="Inzet hoger">+</button></div>
        <button type="button" class="knop knop--hoofd kbalk__hoofd" data-vp="hoofd"><span class="kbalk__woord" data-woord>Delen</span><span class="kbalk__bedrag getal" data-bedrag></span></button>
      </div>
    </div>`.html);

    const q = s => schil.veld.querySelector(s);
    const qb = s => schil.balk.querySelector(s);
    const el = {
      spel: q('.vp'), tafel: q('[data-tafel]'), kaarten: q('[data-kaarten]'), naam: q('[data-naam]'), hint: q('[data-hint]'), uit: q('[data-uit]'),
      zin: q('[data-zin]'), tip: q('[data-vp="tip"]'), snel: q('[data-vp="snel"]'),
      balk: qb('.vp-balk'), inzet: qb('[data-inzet]'), hoofd: qb('[data-vp="hoofd"]'), woord: qb('[data-woord]'), bedrag: qb('[data-bedrag]'),
      min: qb('[data-vp="min"]'), plus: qb('[data-vp="plus"]')
    };
    const rij = new Map(Array.from(schil.veld.querySelectorAll('[data-rij]')).map(r => [r.getAttribute('data-rij'), r]));
    K.persoon(q('[data-jijport]'), 'jij', { maat: 64, wacht: 60 });

    // vijf vaste plekken: een knop met een kaart erin en het woord VAST
    const plekken = [];
    for (let i = 0; i < 5; i++) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'vp__plek'; b.setAttribute('data-vp', 'vast'); b.setAttribute('data-i', String(i));
      b.setAttribute('aria-pressed', 'false'); b.disabled = true;
      const kt = K.kaart(null, 'g');
      const v = document.createElement('span'); v.className = 'vp__vast'; v.textContent = 'Vast';
      b.append(kt, v);
      el.kaarten.append(b);
      plekken.push({ b, kt });
    }

    function grenzen() { const l = K.limieten(schil); return { min: l.minInzet, max: l.maxInzet.videopoker }; }
    function zetInzet(c) {
      const g = grenzen(), lijst = K.ladder(g.min, g.max);
      inzet = lijst.includes(c) ? c : K.stap(lijst, c || g.min, 0);
      tekenInzet();
    }
    function tekenInzet() {
      const g = grenzen();
      el.inzet.textContent = geld(inzet);
      for (const [k, r] of rij) r.lastChild.textContent = geld(inzet * T[k]);
      el.min.disabled = inzet <= g.min || (fase !== 'inzet' && fase !== 'uitslag');
      el.plus.disabled = inzet >= g.max || (fase !== 'inzet' && fase !== 'uitslag');
      el.woord.textContent = fase === 'keuze' || fase === 'ruilen' ? 'Ruilen' : 'Delen';
      el.bedrag.textContent = fase === 'keuze' || fase === 'ruilen' ? (vast === 31 ? 'alles vast' : aantalRuil() + ' kaart' + (aantalRuil() === 1 ? '' : 'en')) : geld(inzet);
    }
    const aantalRuil = () => { let n = 0; for (let i = 0; i < 5; i++) if (!((vast >> i) & 1)) n++; return n; };
    function veranderInzet(r) {
      if (fase !== 'inzet' && fase !== 'uitslag') return;
      const g = grenzen(), nieuw = K.stap(K.ladder(g.min, g.max), inzet, r);
      if (nieuw === inzet) return;
      inzet = nieuw; vk.inzet = inzet; schil.bewaar();
      schil.geluid.speel('fiche');
      tekenInzet();
      schil.zeg('Inzet ' + geld(inzet));
    }
    function tekst(t) { el.zin.textContent = t; }
    function zetFase(f) {
      fase = f;
      el.spel.setAttribute('data-fase', f);
      el.hoofd.disabled = f === 'delen' || f === 'ruilen';
      for (const p of plekken) p.b.disabled = f !== 'keuze';
      tekenInzet();
    }
    function markeer(naam) {
      for (const [k, r] of rij) r.classList.toggle('is-raak', k === naam);
    }
    function tekenVast() {
      plekken.forEach((p, i) => {
        const aan = !!((vast >> i) & 1);
        p.b.classList.toggle('is-vast', aan);
        p.b.setAttribute('aria-pressed', aan ? 'true' : 'false');
        p.b.setAttribute('aria-label', (p.kt.getAttribute('aria-label') || 'kaart') + (aan ? ', vast' : ''));
        p.b.classList.toggle('is-tip', tip != null && fase === 'keuze' && !!vk.tip && !!((tip >> i) & 1));
      });
      tekenInzet();
    }
    function zetTip(z) {
      tip = null;
      el.hint.textContent = '';
      tekenVast();
      if (!vk.tip || !z || z.status !== 'open') return;
      const voor = ronde;
      tipVoor = voor;
      besteKeuze(z.hand, T, () => gestopt || ronde !== voor || fase !== 'keuze').then(m => {
        if (m == null || ronde !== voor || tipVoor !== voor) return;
        tip = m;
        const namen = []; for (let i = 0; i < 5; i++) if ((m >> i) & 1) namen.push(K.KORT[z.hand[i] % 13]);
        el.hint.textContent = 'Spiekbriefje: ' + (namen.length ? 'houd ' + namen.join(', ') + ' vast' : 'ruil alle vijf');
        tekenVast();
      });
    }
    const naamVan = n => (RIJEN.find(r => r[0] === n) || [0, ''])[1];

    // ---------------------------------------------------------------- een ronde
    async function hoofd() {
      if (fase === 'keuze') return ruil();
      if (fase === 'delen' || fase === 'ruilen') { reg.klaar(); return; }
      if (schil.bezig()) return;
      if (inzet > schil.saldo()) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); schil.geluid.speel('fout'); return; }
      schil.melding('');
      reg.klaar();
      el.uit.hidden = true; markeer(null); vast = 0; tip = null; el.hint.textContent = '';
      zetFase('delen');
      tekst('De kaarten worden gedeeld.');
      el.naam.textContent = 'Jacks or Better';
      schil.toonSaldo(schil.saldo() - inzet);
      schil.geluid.speel('fiche');
      // in dezelfde tik: vijf ruggen vliegen in
      plekken.forEach((p, i) => { K.dicht(p.kt); p.kt.classList.remove('is-hoog', 'is-mat'); reg.deel(p.kt, el.hoofd, { na: i * 90, dicht: true, duur: 220 }); });
      tekenVast();
      const r = await schil.ronde({ inzet, keuze: {} });
      if (gestopt) return;
      if (!r) { schil.toonSaldo(null); plekken.forEach(p => K.dicht(p.kt)); zetFase('inzet'); tekst('Kies je inzet en druk op Delen.'); return; }
      vk.inzet = inzet; schil.bewaar();
      verder(r, true);
    }
    async function ruil() {
      if (fase !== 'keuze' || act.bezig() || !ronde) return;
      schil.melding('');
      zetFase('ruilen');
      tekst('Je kaarten worden geruild.');
      // in dezelfde tik: de kaarten die weg gaan draaien om
      plekken.forEach((p, i) => { if (!((vast >> i) & 1)) K.dicht(p.kt); });
      if (vast !== 31) schil.geluid.speel('kaart');
      const r = await act.stuur(ronde, 'ruil', vast);
      if (gestopt) return;
      if (!r) { teken(ronde.zicht, false); zetFase('keuze'); tekenVast(); return; }
      verder(r, true);
    }
    function teken(z, anim, begin) {
      let t = begin || 0;
      z.hand.forEach((id, i) => {
        const kt = plekken[i].kt;
        if (kt.getAttribute('data-id') === String(id)) return;
        if (anim) { reg.draai(kt, id, { na: t }); t += 110; } else K.zet(kt, id);
      });
    }
    function verder(r, anim) {
      ronde = r;
      const z = r.zicht;
      schil.toonSaldo(schil.saldo());
      teken(z, anim, z.status === 'open' ? 480 : 0);
      reg.stil().then(() => {
        if (gestopt || ronde !== r) return;
        if (z.status === 'open') {
          zetFase('keuze');
          vast = 0;
          el.naam.textContent = z.naam ? 'Je hebt nu: ' + naamVan(z.naam).toLowerCase() : 'Tik op de kaarten die je houdt';
          markeer(z.naam);
          tekst('Tik op de kaarten die je wilt houden en druk op Ruilen.');
          zetTip(z);
          schil.zeg('Jouw kaarten: ' + z.hand.map(K.naam).join(', ') + '.');
          return;
        }
        uitslag(r, !anim);
      });
    }
    function uitslag(r, hervat) {
      const z = r.zicht;
      vast = z.vast || 0;
      zetFase('uitslag');
      tekenVast();
      markeer(z.naam);
      el.hint.textContent = '';
      el.naam.textContent = z.naam ? naamVan(z.naam) : 'Geen prijs';
      if (z.naam) {
        const s = poker.waardeer(z.hand);
        const vijf = (s >> 20) >= 4 ? z.hand : z.hand.filter(id => z.hand.filter(x => x % 13 === id % 13).length > 1);
        plekken.forEach((p, i) => p.kt.classList.toggle('is-hoog', vijf.includes(z.hand[i])));
      }
      K.uitslag(el.uit, r, { sub: z.naam ? naamVan(z.naam) + ' betaalt ' + T[z.naam] + '× je inzet' : 'Geen prijs deze keer' });
      reg.op(el.uit, { dy: 12 });
      tekst(K.kopVan(r) + '. Kies je inzet en druk op Delen.');
      if (!hervat) schil.feest(r, null);
      schil.klaar(r, (z.naam ? naamVan(z.naam) + '. ' : 'Geen prijs. ') + K.zinVan(r));
    }
    function toon(r) {
      reg.klaar();
      ronde = r;
      const z = r.zicht;
      if (!z || !z.hand) return;
      inzet = r.inzet;
      el.uit.hidden = true;
      teken(z, false);
      if (z.status === 'open') {
        vast = 0; zetFase('keuze'); tekenVast(); markeer(z.naam);
        el.naam.textContent = z.naam ? 'Je hebt nu: ' + naamVan(z.naam).toLowerCase() : 'Tik op de kaarten die je houdt';
        tekst('Tik op de kaarten die je wilt houden en druk op Ruilen.');
        schil.toonSaldo(schil.saldo()); zetTip(z);
      } else uitslag(r, true);
    }
    function wissel(i) {
      if (fase !== 'keuze' || i < 0 || i > 4) return;
      vast ^= 1 << i;
      schil.geluid.speel((vast >> i) & 1 ? 'fiche' : 'weg');
      tekenVast();
    }

    // ---------------------------------------------------------------- invoer
    function bedien(wat, knop) {
      if (wat === 'hoofd') hoofd();
      else if (wat === 'min') veranderInzet(-1);
      else if (wat === 'plus') veranderInzet(1);
      else if (wat === 'vast') wissel(+knop.getAttribute('data-i'));
      else if (wat === 'tip') { vk.tip = !vk.tip; schil.bewaar(); knop.setAttribute('aria-pressed', vk.tip ? 'true' : 'false'); zetTip(fase === 'keuze' && ronde ? ronde.zicht : null); }
      else if (wat === 'snel') { const v = C.voorkeur(); v.snel = v.snel >= 2 ? 1 : 2; OW.na(); knop.setAttribute('aria-pressed', v.snel >= 2 ? 'true' : 'false'); }
    }
    function opDown(e) {
      if (e.button !== 0) return;
      const k = e.target.closest('[data-vp]');
      if (k && !k.disabled) {
        K.knop(k);
        if (k.hasAttribute('aria-pressed') && k.getAttribute('data-vp') !== 'vast') return;
        e.preventDefault();
        bedien(k.getAttribute('data-vp'), k);
        return;
      }
      if (reg.loopt() && e.target.closest('[data-tafel]')) reg.klaar();
    }
    function opKlik(e) {
      const k = e.target.closest('[data-vp]');
      if (!k || k.disabled) return;
      const schakel = k.hasAttribute('aria-pressed') && k.getAttribute('data-vp') !== 'vast';
      if (schakel || e.detail === 0) bedien(k.getAttribute('data-vp'), k);
    }
    function toets(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const t = e.target, knop = t && t.closest && t.closest('button'), code = e.code;
      if (code === 'Escape' && reg.loopt()) { reg.klaar(); return true; }
      const m = /^(?:Digit|Numpad)([1-5])$/.exec(code);
      if (m) { e.preventDefault(); wissel(+m[1] - 1); return true; }
      if ((code === 'Space' || code === 'Enter') && knop) return false;
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); if (fase === 'delen' || fase === 'ruilen') reg.klaar(); else { reg.klaar(); hoofd(); } return true; }
      if (code === 'ArrowUp' || code === 'Equal' || code === 'NumpadAdd') { e.preventDefault(); veranderInzet(1); return true; }
      if (code === 'ArrowDown' || code === 'Minus' || code === 'NumpadSubtract') { e.preventDefault(); veranderInzet(-1); return true; }
      return false;
    }
    schil.veld.addEventListener('pointerdown', opDown);
    schil.balk.addEventListener('pointerdown', opDown);
    schil.veld.addEventListener('click', opKlik);
    schil.balk.addEventListener('click', opKlik);

    zetInzet(vk.inzet || 0);
    el.tip.setAttribute('aria-pressed', vk.tip ? 'true' : 'false');
    el.snel.setAttribute('aria-pressed', schil.snelheid() >= 2 ? 'true' : 'false');
    zetFase('inzet');

    const uitleg = {
      tabel() {
        const laatste = ronde && ronde.status === 'klaar' && ronde.zicht ? ronde.zicht.naam : null;
        return h`<div class="tabel-wrap"><table class="tabel"><thead><tr><th scope="col">Hand</th><th scope="col" class="r">Betaalt</th><th scope="col" class="r">Bij ${geld(inzet)}</th></tr></thead><tbody>
          ${RIJEN.map(r => h`<tr${r[0] === laatste ? OW.ruw(' class="is-raak"') : ''}><th scope="row">${r[1]}</th><td class="r">${T[r[0]]}× je inzet</td><td class="r">${geld(inzet * T[r[0]])}</td></tr>`)}
          </tbody></table></div>
          <p class="kleur-2">Je krijgt vijf kaarten uit één spel van 52. Tik op de kaarten die je wilt houden; de rest ruil je één keer. Een paar boeren, vrouwen, heren of azen geeft je inzet terug; lager betaalt niet. Met de beste keuze is de terugbetaling 99,54%. Het Spiekbriefje (op de kast) laat precies die keuze zien. Laat je een hand 24 uur liggen, dan ruilt de bank met de beste keuze.</p>`;
      }
    };

    return {
      toon(r) { toon(r); }, toets, uitleg,
      limieten() { zetInzet(inzet); },
      stop() { gestopt = true; act.stop(); reg.klaar(); },
      _: { fase: () => fase, ronde: () => ronde, vast: () => vast, tip: () => tip, regie: reg }
    };
  }
})(globalThis);
