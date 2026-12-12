/* ui/bedragblad.js (M2-14, ontwerp 03 §4.4 "Bedragblad" en §5): één blad voor elk bedrag dat je kiest: sparen, opnemen,
 * vastzetten, kluis, lenen, aflossen, kopen en verkopen.
 *
 *   OW.bedragblad({
 *     titel, uitleg, opener,
 *     max        het echte maximum in centen (of een functie die het geeft); de snelknoppen rekenen hiermee
 *     min        minimum in centen (optioneel)
 *     maxTekst   regel onder het veld in plaats van "Hooguit € x" (optioneel, functie van max)
 *     boven(doos, blad)   vult een extra keuze boven het veld (looptijd, schakelaar); roep blad.ververs() na een keuze
 *     knop(c)    tekst van de hoofdknop bij bedrag c ("Zet € 25.000 vast")
 *     uitkomst(c)  Ruw of tekst onder het veld: wat je krijgt, kosten, wanneer
 *     fout(c)    eigen controle; geeft een tekst als het niet kan
 *     bevestig(c)  null, of { vraag, tekst, knop } voor een tweede stap in hetzelfde blad
 *     doe(c, alles)  na de laatste stap; het blad is dan al dicht (de pagina toont meteen het voorlopige beeld)
 *     start      bedrag waarmee het veld begint (optioneel)
 *     label      tekst boven het veld in plaats van "Bedrag" (optioneel); klasse: extra klasse op het blad (optioneel)
 *     onder      Ruw of tekst onder de uitkomst die altijd staat, zoals een risico (optioneel)
 *     nulMag     true: niets invullen (0) is ook een keuze, zoals "geen zwart deel" bij een pand; de uitkomst staat er dan ook
 *   }) → { el, zet(c), ververs(), sluit() }
 *
 *   OW.bedragblad.lees(tekst)   '2,5k' → 250000 (centen); '1.250' → 125000; '1,2 mln' → 120000000; onleesbaar → NaN
 *
 * Toetsenbord: het veld heeft de focus; Enter = de hoofdknop, pijl omhoog en omlaag = een stap van ongeveer 5% van het
 * maximum, PageUp en PageDown = 25%, Escape sluit. De snelknoppen zijn gewone knoppen in de tabvolgorde. Elke toets en
 * tik werkt het bedrag, de uitkomst en de knop bij in dezelfde handler.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten.bank.bedrag;
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'gewoon' });
  let volg = 0;

  // ---------------------------------------------------------------- een bedrag lezen
  const FACTOR = { '': 1, k: 1e3, duizend: 1e3, m: 1e6, mln: 1e6, miljoen: 1e6, mld: 1e9, miljard: 1e9 };
  function lees(tekst) {
    let s = String(tekst == null ? '' : tekst).toLowerCase().replace(/€|eur(o)?|\s| /g, '');
    if (!s) return NaN;
    const m = /^(\d[\d.,]*)([a-z]*)$/.exec(s);
    if (!m || !(m[2] in FACTOR)) return NaN;
    let getal = m[1];
    if (getal.includes(',')) {
      // Nederlands: punt voor duizendtallen, komma voor decimalen
      if ((getal.match(/,/g) || []).length > 1) return NaN;
      getal = getal.replace(/\./g, '').replace(',', '.');
    } else if (getal.includes('.')) {
      // 1.250 of 1.250.000 is duizendtallen; 2.5 (met een factor) is een decimaal
      if (/^\d{1,3}(\.\d{3})+$/.test(getal)) getal = getal.replace(/\./g, '');
      else if ((getal.match(/\./g) || []).length !== 1) return NaN;
    }
    const n = Number(getal);
    if (!isFinite(n)) return NaN;
    const centen = Math.round(n * FACTOR[m[2]] * 100);
    return centen >= 0 && centen <= 1e17 ? centen : NaN;
  }

  // een rond stapje voor de pijltjes: 1, 2 of 5 maal een macht van tien, in hele euro's
  function rondeStap(centen) {
    const e = Math.max(1, centen / 100);
    const p = Math.pow(10, Math.floor(Math.log10(e)));
    const f = e / p;
    return (f >= 5 ? 5 : f >= 2 ? 2 : 1) * p * 100;
  }

  // Na versturen gaat de focus terug naar de knop die het blad opende. Een tweede Enter (dubbel drukken, of de toets die
  // nog herhaalt) zou het blad dan meteen opnieuw openen; die slikt de knop een halve seconde in.
  function slikEnter(knop) {
    if (!knop || !knop.addEventListener) return;
    const tot = performance.now() + 500;
    const slik = e => {
      if (performance.now() > tot) { knop.removeEventListener('keydown', slik, true); return; }
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); }
    };
    knop.addEventListener('keydown', slik, true);
    setTimeout(() => knop.removeEventListener('keydown', slik, true), 600);
  }

  // Het blad gaat dicht op de eerste tik van een dubbeltik; de tweede tik zou dan landen op wat eronder ligt (de tabbalk,
  // een knop van de pagina). Een onzichtbaar schild vangt tikken een korte tijd op. Ook voor andere geldvensters.
  function schild(ms) {
    const el = document.createElement('div');
    el.className = 'tik-schild';
    el.setAttribute('aria-hidden', 'true');
    document.body.append(el);
    setTimeout(() => el.remove(), ms || 450);
  }

  function bedragblad(o) {
    o = o || {};
    const t = TX();
    const id = 'bb' + (++volg);
    const maxVan = () => Math.max(0, Math.floor(typeof o.max === 'function' ? o.max() : (+o.max || 0)));
    const min = Math.max(0, +o.min || 0);
    const st = { c: o.start > 0 ? Math.min(o.start, maxVan()) : 0, tekst: '', stap: 'kies', alles: false, verzonden: false };
    let blad = null, veld = null, knop = null, terugKnop = null;

    function controle() {
      const max = maxVan();
      if (st.tekst.trim() && isNaN(st.c)) return t.onleesbaar;
      if (!st.c) return max <= 0 && !o.nulMag ? t.niets : '';
      if (st.c > max) return t.teVeel(euro(max, 'bezit'));
      if (min && st.c < min) return t.teWeinig(euro(min, 'kosten'));
      return (o.fout && o.fout(st.c)) || '';
    }
    const klaar = () => (st.c > 0 || (o.nulMag && st.c === 0)) && !controle();

    function tekenStaat() {
      if (!blad) return;
      const fout = controle();
      const doos = blad.doos;
      const veldVak = doos.querySelector('.bedragblad__veld');
      const foutEl = doos.querySelector('.bedragblad__fout');
      const is = doos.querySelector('.bedragblad__is');
      const uit = doos.querySelector('.bedragblad__uitkomst');
      const toonFout = fout && (st.tekst.trim() !== '' || st.c > 0) ? fout : '';
      veldVak.classList.toggle('is-fout', !!toonFout);
      if (toonFout) veld.setAttribute('aria-invalid', 'true'); else veld.removeAttribute('aria-invalid');
      if (foutEl.textContent !== toonFout) foutEl.textContent = toonFout;
      foutEl.hidden = !toonFout;
      // "Dat is € 2.500" alleen als je een afkorting typte
      const getypt = st.tekst.trim();
      const toon = st.c > 0 && getypt && !/^[\d.]+$/.test(getypt.replace(/€|\s/g, '')) ? t.is(euro(st.c)) : '';
      if (is.textContent !== toon) is.textContent = toon;
      if (o.uitkomst) {
        const u = (st.c > 0 || (o.nulMag && st.c === 0)) && !fout ? o.uitkomst(st.c || 0, st.alles) : '';
        OW.morph(uit, u instanceof OW.Ruw ? u.html : OW.esc(u || ''));
        uit.hidden = !u;
      }
      for (const b of doos.querySelectorAll('[data-snel]')) {
        const f = +b.getAttribute('data-snel');
        const c = snelBedrag(f);
        b.setAttribute('aria-pressed', String(st.c > 0 && st.c === c && !st.tekst.startsWith('~')));
        if (c <= 0) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
      }
      if (knop) {
        const tekst = o.knop ? o.knop(st.c > 0 ? st.c : 0, st.alles) : '';
        if (knop.textContent !== tekst) knop.textContent = tekst;
        if (klaar()) knop.removeAttribute('aria-disabled'); else knop.setAttribute('aria-disabled', 'true');
      }
    }

    function snelBedrag(f) {
      const max = maxVan();
      if (f >= 1) return max;
      // 25%, de helft en 75% op een rond bedrag (hele euro's, naar beneden)
      return Math.floor(max * f / 100) * 100;
    }

    function zet(c, uitVeld, alles) {
      st.c = Math.max(0, Math.round(c || 0));
      st.alles = !!alles;
      if (!uitVeld) {
        st.tekst = st.c ? String(OW.geld.euro(st.c, alles ? 'bezit' : 'gewoon')).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
        if (veld && veld.value !== st.tekst) veld.value = st.tekst;
      }
      tekenStaat();
    }

    function verstuur() {
      if (st.verzonden) return;
      if (!klaar()) {
        // laat zien waarom het niet kan
        if (!st.c) { st.tekst = st.tekst || ' '; tekenStaat(); }
        if (veld) veld.focus();
        return;
      }
      const vraag = st.stap === 'kies' && o.bevestig ? o.bevestig(st.c, st.alles) : null;
      if (vraag) { naarVraag(vraag); return; }
      st.verzonden = true;
      const c = st.c, alles = st.alles;
      blad.sluit();
      schild();
      slikEnter(o.opener);
      if (o.doe) Promise.resolve().then(() => o.doe(c, alles)).catch(e => OW.fout(e, 'bedragblad'));
    }

    // tweede stap in hetzelfde blad: de vraag met wat je kwijtraakt, twee knoppen die hun uitkomst noemen
    function naarVraag(v) {
      st.stap = 'vraag';
      const doos = blad.doos;
      doos.querySelector('.bedragblad__kies').hidden = true;
      const vr = doos.querySelector('.bedragblad__vraag');
      OW.morph(vr, h`<div class="bedragblad__vraagkop">${OW.ruw('<svg class="ico" aria-hidden="true" focusable="false"><use href="#i-let-op"/></svg>')}<h3 tabindex="-1">${v.vraag}</h3></div>
        <p>${v.tekst instanceof OW.Ruw ? v.tekst : v.tekst || ''}</p>`.html);
      vr.hidden = false;
      knop.textContent = v.knop || knop.textContent;
      knop.classList.toggle('knop--gevaar', !!v.gevaar);
      knop.classList.toggle('knop--hoofd', !v.gevaar);
      terugKnop.textContent = t.terug;
      vr.querySelector('h3').focus({ preventScroll: true });
    }
    function naarKies() {
      st.stap = 'kies';
      const doos = blad.doos;
      doos.querySelector('.bedragblad__vraag').hidden = true;
      doos.querySelector('.bedragblad__kies').hidden = false;
      knop.classList.add('knop--hoofd'); knop.classList.remove('knop--gevaar');
      terugKnop.textContent = t.annuleren;
      tekenStaat();
      veld.focus();
    }

    blad = OW.venster({
      titel: o.titel, uitleg: o.uitleg, opener: o.opener, klasse: 'blad--bedrag' + (o.klasse ? ' ' + o.klasse : ''),
      inhoud: doos => {
        const max = maxVan();
        OW.morph(doos, h`<div class="bedragblad">
          <div class="bedragblad__kies">
            <div class="bedragblad__boven" ${o.boven ? '' : 'hidden'}></div>
            <div class="veld bedragblad__veld">
              <label class="veld__label" for="${id}-v">${o.label || t.label}</label>
              <div class="invoer-groep bedragblad__groep"><span class="invoer-groep__voor" aria-hidden="true">€</span>
                <input class="invoer" id="${id}-v" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" spellcheck="false"
                  aria-describedby="${id}-m ${id}-f ${id}-u" placeholder="0"></div>
              <p class="bedragblad__regel"><span class="bedragblad__max" id="${id}-m">${o.maxTekst ? o.maxTekst(max) : t.max(euro(max, 'bezit'))}</span><span class="bedragblad__is" aria-live="polite"></span></p>
              <p class="veld__fout bedragblad__fout" id="${id}-f" hidden></p>
            </div>
            <div class="snelbedrag bedragblad__snel" role="group" aria-label="${t.snelLabel}">
              ${[0.25, 0.5, 0.75, 1].map((f, i) => h`<button type="button" data-snel="${f}" aria-pressed="false">${t.snel[i]}<small>${OW.geld.tekst(snelBedrag(f), { soort: 'bezit', ruimte: 'krap' })}</small></button>`)}
            </div>
            <div class="bedragblad__uitkomst" id="${id}-u" aria-live="polite" hidden></div>
            ${o.onder ? h`<div class="bedragblad__onder">${o.onder}</div>` : ''}
          </div>
          <div class="bedragblad__vraag" hidden></div>
        </div>`.html);
        veld = doos.querySelector('input');
      },
      knoppen: [
        { tekst: '', soort: 'hoofd', blijf: true, doe: () => verstuur() },
        { tekst: t.annuleren, soort: 'stil', blijf: true, doe: () => (st.stap === 'vraag' ? naarKies() : blad.sluit()) }
      ],
      bijSluiten: o.bijSluiten
    });
    knop = blad.el.querySelector('[data-knop="0"]');
    terugKnop = blad.el.querySelector('[data-knop="1"]');
    knop.classList.add('bedragblad__knop');
    // eerst annuleren, dan de hoofdknop rechts (telefoon: hoofdknop onder de duim)
    knop.parentNode.append(knop);

    // invoer: elk teken werkt meteen bedrag, uitkomst en knop bij
    veld.addEventListener('input', () => {
      st.tekst = veld.value;
      st.alles = false;
      st.c = o.nulMag && !veld.value.trim() ? 0 : lees(veld.value);
      tekenStaat();
    });
    veld.addEventListener('keydown', e => {
      const max = maxVan();
      const c = isNaN(st.c) ? 0 : st.c;
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); verstuur(); return; }
      let n = null;
      if (e.code === 'ArrowUp') n = Math.floor((c + rondeStap(max / 20)) / rondeStap(max / 20)) * rondeStap(max / 20);
      else if (e.code === 'ArrowDown') n = Math.ceil((c - rondeStap(max / 20)) / rondeStap(max / 20)) * rondeStap(max / 20);
      else if (e.code === 'PageUp') n = c + snelBedrag(0.25);
      else if (e.code === 'PageDown') n = c - snelBedrag(0.25);
      if (n === null) return;
      e.preventDefault();
      n = Math.max(0, Math.min(max, n));
      zet(n, false, n === max && max > 0);
      veld.setSelectionRange(veld.value.length, veld.value.length);
    });
    blad.doos.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-snel]');
      if (!b) return;
      e.preventDefault();                 // de focus blijft in het veld: Enter verstuurt meteen
      if (b.getAttribute('aria-disabled') === 'true') return;
      kiesSnel(b);
    });
    blad.doos.addEventListener('click', e => {
      const b = e.target.closest('[data-snel]');
      // muis en aanraken kozen al bij pointerdown; dit is Enter of spatie op het toetsenbord
      if (!b || e.detail > 0 || b.getAttribute('aria-disabled') === 'true') return;
      kiesSnel(b);
    });
    function kiesSnel(b) {
      const f = +b.getAttribute('data-snel');
      zet(snelBedrag(f), false, f >= 1);
    }

    const api = {
      el: blad.el, doos: blad.doos,
      zet: c => zet(c),
      // na een keuze boven het veld: maximum, snelknoppen en uitkomst opnieuw
      ververs() {
        const max = maxVan();
        const m = blad.doos.querySelector('.bedragblad__max');
        m.textContent = o.maxTekst ? o.maxTekst(max) : t.max(euro(max, 'bezit'));
        for (const b of blad.doos.querySelectorAll('[data-snel]')) {
          const s = b.querySelector('small');
          const tk = OW.geld.tekst(snelBedrag(+b.getAttribute('data-snel')), { soort: 'bezit', ruimte: 'krap' });
          if (s.textContent !== tk) s.textContent = tk;
        }
        if (st.alles) zet(max, false, true); else tekenStaat();
      },
      sluit: () => blad.sluit()
    };
    if (o.boven) o.boven(blad.doos.querySelector('.bedragblad__boven'), api);
    if (st.c) zet(st.c); else tekenStaat();
    veld.focus({ preventScroll: true });
    return api;
  }

  bedragblad.lees = lees;
  bedragblad.schild = schild;
  OW.bedragblad = bedragblad;
})(globalThis);
