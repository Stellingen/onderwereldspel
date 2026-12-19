/* casino/spel-roulette.js (M4-S Roulette, ontwerp 07 v2 §2.8, advies 07-casino/05 §3): Europese roulette met la partage.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Tafel in de DOM met een vaste set knoppen (0, 36 getallen, 3 dozijnen, 3 kolommen, 6 kansvakken); fiches op de tafel
 * als kleine elementen in een laag over de getallen. Het wiel op één canvas (casino/bord.js): kom en rand één keer op de
 * basis, de draaischijf één keer als bitmap, per frame drie drawImage (basis, schijf, bal). Het beeld volgt de uitkomst:
 * de server trekt het getal, de bal landt in het midden van dat vak; de stuiters komen uit de ronde-id (na verversen
 * hetzelfde beeld). Duur 6,5 / 3,5 / 2,0 s (1× / 2× / 3×). Tik op het wiel of Draai tijdens het draaien = meteen naar het
 * eind. Minder beweging: geen draai, de uitslag verschijnt.
 *
 * Inzetten: tik = fiche erbij (meteen bij pointerdown). Lang drukken (400 ms), rechtsklik of de toets M op een getal opent
 * het keuzeblad met alle inzetten op dat getal (knoppen van 48 px): ook de weg voor toetsenbord en schermlezer.
 * "Vergroot": alleen de getallen, rijen van 96 px, elk raakvlak minstens 44 × 44 (midden = nummer, band op een rand =
 * split, kruispunt = hoek, rail links = rij of zes). Onderin: Ongedaan · Herhalen of Verdubbelen · Draai.
 * Elk vak op de tafel staat op de inzetladder (1, 2, 5, 10, 20, 25, 50, …): een fiche erbij gaat naar de eerstvolgende
 * trede die minstens zo hoog is. Grenzen: per draai de maximale inzet van je rang, per vak min(max / 10 × getallen, max).
 *
 * Toetsen: pijltjes lopen over de getallen, Enter of spatie op een vak = fiche, M = keuzeblad, Z = ongedaan,
 * spatie = draaien (op een vak: fiche), D = draaien vanaf de tafel, 1 tot 6 = fiche kiezen.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const { h } = OW;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  // tot op de cent als het geen hele euro's zijn: la partage geeft de helft van een fiche terug (€ 1 op rood, 0 valt: € 0,50)
  const geld = (c, o) => OW.geld.tekst(c, Object.assign({ soort: 'gewoon', centen: Math.round(c) % 100 !== 0 }, o || {}));
  const KANS = [['laag', '1 tot 18', '1-18'], ['even', 'Even', 'Even'], ['rood', 'Rood', ''], ['zwart', 'Zwart', ''], ['oneven', 'Oneven', 'Oneven'], ['hoog', '19 tot 36', '19-36']];
  const GROEPEN = [['buren', 'Buren van nul', 9], ['overkant', 'Overkant', 6], ['weesjes', 'Weesjes', 5], ['nulspel', 'Nulspel', 4]];
  const DUUR = { 1: 6500, 2: 3500, 3: 2000 };
  const LANG_MS = 400;

  C.spel('roulette', { maak });
  const BAK = new Map();               // gebakken wiel per maat en dpr, blijft tussen twee keer openen

  function maak(schil) {
    const R = C.data.v1.roulette;
    const M = C.motoren.motor('roulette', 1);
    const POS = M.posities(R);
    const WIEL = R.wiel;
    const ROOD = new Set(R.rood);
    const LADDER = C.data.LADDER;
    const kleur = n => (n === 0 ? 'groen' : ROOD.has(n) ? 'rood' : 'zwart');
    const kleurWoord = n => (n === 0 ? 'groen' : ROOD.has(n) ? 'rood' : 'zwart');
    const vk = schil.voorkeur();
    const breed = () => !!(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches);
    const grof = () => !!(w.matchMedia && w.matchMedia('(pointer: coarse)').matches);

    // ---------------------------------------------------------------- toestand
    let inzetten = new Map();                 // sleutel → bedrag (centen, op de ladder)
    const terugStapel = [];
    let vorige = Array.isArray(vk.vorige) ? new Map(vk.vorige) : null;
    let fiche = 0;                            // gekozen fiche (centen)
    let fiches = [];
    let groot = false;                        // Vergroot
    let fase = 'zetten';                      // zetten · draait · uitslag
    let uitslag = null;                       // laatste ronde (voor de markering op de tafel)
    const laatste = Array.isArray(vk.laatste) ? vk.laatste.slice(0, 12) : [];

    // ---------------------------------------------------------------- grenzen en fiches
    function limieten() {
      let l = schil.limieten();
      if (!l) {
        try {
          const x = (w.T && w.T.tegoed && w.T.tegoed.xp) || 0;
          const rang = OW.regels.rangen.stand(x).rang;
          l = C.data.limieten(Math.max(rang, 2), OW.regels.lid.tier((w.T && w.T.tier) || 0));
        } catch (e) { l = { minInzet: 100, maxInzet: { roulette: 2500 } }; }
      }
      const max = l.maxInzet.roulette;
      const maxNummer = Math.max(l.minInzet, C.data.omlaag(Math.floor(max / 1000)) * 100);
      return { min: l.minInzet, max, maxNummer };
    }
    function maakFiches() {
      const L = limieten();
      const uit = [];
      for (const e of LADDER) {
        const c = e * 100;
        if (c < L.min || c > L.max) continue;
        if (uit.length && /^20*$/.test(String(e)) && e !== 2 * (uit[0] / 100)) continue;   // 1 2 5 10 25 50 100 250 …
        uit.push(c);
        if (uit.length === 6) break;
      }
      fiches = uit.length ? uit : [L.min];
      if (!fiches.includes(fiche)) fiche = fiches.includes(vk.fiche) ? vk.fiche : fiches[0];
    }
    const trede = c => { for (const e of LADDER) if (e * 100 >= c) return e * 100; return c; };
    const maxVak = sleutel => {
      const L = limieten();
      if (sleutel.startsWith('groep:')) return L.maxNummer * 2;
      const n = POS[sleutel] ? POS[sleutel].getallen.length : 1;
      return Math.min(L.maxNummer * n, L.max);
    };
    const kost = (sleutel, bedrag) => (sleutel.startsWith('groep:') ? bedrag * GROEPEN.find(g => 'groep:' + g[0] === sleutel)[2] : bedrag);
    const totaal = (m = inzetten) => { let t = 0; for (const [k, b] of m) t += kost(k, b); return t; };

    // ---------------------------------------------------------------- namen voor schermlezer en keuzeblad
    function naam(sleutel) {
      if (sleutel.startsWith('groep:')) return GROEPEN.find(g => 'groep:' + g[0] === sleutel)[1];
      const [soort, rest] = sleutel.split(':');
      const g = rest ? rest.split('-').map(Number) : [];
      if (soort === 'nummer') return 'Nummer ' + g[0];
      if (soort === 'split') return `Split ${g[0]} en ${g[1]}`;
      if (soort === 'rij') return g[0] === 0 ? `Rij ${g.join(', ')}` : `Rij ${g[0]} tot ${g[2]}`;
      if (soort === 'hoek') return `Hoek ${g.join(', ')}`;
      if (soort === 'zes') return `Zes ${g[0]} tot ${g[5]}`;
      if (soort === 'kolom') return `Kolom ${g[0]}`;
      if (soort === 'dozijn') return `${['Eerste', 'Tweede', 'Derde'][g[0] - 1]} twaalf`;
      return (KANS.find(k => k[0] === sleutel) || [0, sleutel])[1];
    }
    const betaalt = sleutel => {
      if (sleutel.startsWith('groep:')) return 'per fiche';
      const n = POS[sleutel].getallen.length;
      return (36 / n - 1) + ' tegen 1';
    };

    // ---------------------------------------------------------------- plek van een fiche op de getallen (u, v)
    const kol = n => (n - 1) % 3, rij = n => Math.floor((n - 1) / 3);
    function plek(sleutel) {
      const [soort, rest] = sleutel.split(':');
      if (!rest) return null;
      const g = rest.split('-').map(Number);
      const a = g[0];
      if (soort === 'nummer') return a === 0 ? null : [kol(a) + 0.5, rij(a) + 0.5];
      if (soort === 'split') {
        if (a === 0) return [g[1] - 0.5, 0];
        return g[1] === a + 1 ? [kol(a) + 1, rij(a) + 0.5] : [kol(a) + 0.5, rij(a) + 1];
      }
      if (soort === 'rij') return a === 0 ? [g[1] === 1 ? 1 : 2, 0] : [0, rij(a) + 0.5];
      if (soort === 'hoek') return a === 0 ? [0, 0] : [kol(a) + 1, rij(a) + 1];
      if (soort === 'zes') return [0, rij(a) + 1];
      return null;
    }

    // ---------------------------------------------------------------- opbouw
    const knop = (sleutel, inhoud, klasse, a, b, extra) => h`<button type="button" class="rl__vak ${klasse}" data-zet="${sleutel}"
      style="--a:${a};--b:${b}" aria-label="${naam(sleutel)}"${extra || ''}>${inhoud}</button>`;
    function getalKnop(n) {
      // telefoon: kolom 3 + kolom(n), rij 2 + rij(n); computer: kolom 2 + rij(n), rij 3 − kolom(n)
      return h`<button type="button" class="rl__vak rl__getal rl__getal--${kleur(n)}" data-zet="nummer:${n}" data-n="${n}"
        style="--a:${rij(n) + 2} / ${kol(n) + 3};--b:${3 - kol(n)} / ${rij(n) + 2};--c:${rij(n) + 2} / ${kol(n) + 2}" aria-label="${n} ${kleurWoord(n)}" aria-describedby="rl-hint">${n}</button>`;
    }
    const ruit = k => OW.ruw(`<svg class="rl__ruit rl__ruit--${k}" viewBox="0 0 24 16" aria-hidden="true"><path d="M12 1 23 8 12 15 1 8Z"/></svg>`);
    function tafelHtml() {
      const kans = KANS.map((k, i) => knop(k[0], k[2] ? k[2] : ruit(k[0]), 'rl__kans', `${2 + i * 2} / 1 / span 2`, `5 / ${2 + i * 2} / auto / span 2`));
      const doz = [1, 2, 3].map(i => knop('dozijn:' + i, h`<span>${(i - 1) * 12 + 1}-${i * 12}</span>`, 'rl__doz', `${2 + (i - 1) * 4} / 2 / span 4`, `4 / ${2 + (i - 1) * 4} / auto / span 4`));
      const kolom = [1, 2, 3].map(i => knop('kolom:' + i, '2:1', 'rl__kolom', `14 / ${i + 2}`, `${4 - i} / 14`));
      const getallen = [];
      for (let n = 1; n <= 36; n++) getallen.push(getalKnop(n));
      return h`<div class="rl__tafel" data-tafel>
        ${knop('nummer:0', '0', 'rl__getal rl__getal--groen rl__nul', '1 / 3 / auto / span 3', '1 / 1 / span 3', OW.ruw(' data-n="0" aria-describedby="rl-hint"'))}
        ${getallen}${kolom}${doz}${kans}
        <div class="rl__rail" data-rail aria-hidden="true"></div>
        <div class="rl__laag" data-laag aria-hidden="true"></div>
      </div>`;
    }

    OW.morph(schil.veld, '');
    OW.morph(schil.veld, h`<div class="rl" data-fase="zetten">
      <div class="rl__boven">
        <div class="rl__wielplek" data-wielplek>
          <div class="rl__wiel" data-wiel><canvas class="rl__doek" data-doek></canvas>
            <div class="rl__bal" data-uit hidden></div></div>
        </div>
        <div class="rl__info">
          <ol class="rl__laatste" data-laatste aria-label="Laatste getallen"></ol>
          <p class="rl__zin" data-zin aria-hidden="true">Kies een fiche en tik op de tafel.</p>
        </div>
        <p class="rl__inzet"><span>Inzet</span> <b class="getal" data-totaal></b></p>
      </div>
      <div class="rl__sluier" data-sluier aria-hidden="true"></div>
      <div class="rl__fiches" role="radiogroup" aria-label="Fiche" data-fiches></div>
      <div class="rl__tafelknoppen">
        <button type="button" class="rl__tk" data-rl="wis">Wissen</button>
        <button type="button" class="rl__tk" data-rl="groepen" aria-haspopup="dialog">Groepen<span class="rl__aantal" data-groepen></span></button>
        <button type="button" class="rl__tk rl__vergroot" data-rl="groot" aria-pressed="false">${ico('zoek', 'ico ico--s')}<span>Vergroot</span></button>
      </div>
      <div class="rl__tafelwrap" data-wrap>${tafelHtml()}</div>
      <p class="vh" id="rl-hint">Enter: een fiche. M: alle inzetten op dit getal.</p>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="rl-balk">
      <button type="button" class="rl-balk__knop" data-rl="terug">${ico('draai')}<span>Ongedaan</span></button>
      <button type="button" class="rl-balk__knop" data-rl="herhaal"><span data-herhaal>Herhalen</span></button>
      <button type="button" class="knop knop--hoofd knop--groot rl-balk__draai" data-rl="draai"><span class="rl-balk__woord" data-draaiwoord>Draai</span><span class="rl-balk__bedrag getal" data-draaibedrag></span></button>
    </div>`.html);

    const q = s => schil.veld.querySelector(s);
    const el = { rl: q('.rl'), wiel: q('[data-wiel]'), doek: q('[data-doek]'), uit: q('[data-uit]'), laatste: q('[data-laatste]'), totaal: q('[data-totaal]'),
      fiches: q('[data-fiches]'), tafel: q('[data-tafel]'), wrap: q('[data-wrap]'), laag: q('[data-laag]'), rail: q('[data-rail]'), zin: q('[data-zin]'),
      sluier: q('[data-sluier]'), groepen: q('[data-groepen]'), draai: schil.balk.querySelector('[data-rl="draai"]'),
      draaiBedrag: schil.balk.querySelector('[data-draaibedrag]'), draaiWoord: schil.balk.querySelector('[data-draaiwoord]'),
      herhaal: schil.balk.querySelector('[data-herhaal]'), terug: schil.balk.querySelector('[data-rl="terug"]'),
      herhaalKnop: schil.balk.querySelector('[data-rl="herhaal"]'), groot: q('[data-rl="groot"]') };
    const vakVan = new Map();
    for (const b of el.tafel.querySelectorAll('[data-zet]')) vakVan.set(b.getAttribute('data-zet'), b);

    // ---------------------------------------------------------------- tekenen van de tafel
    function tekenFiches() {
      maakFiches();
      el.fiches.replaceChildren();
      for (const c of fiches) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'rl__fiche-keus rl__fk--' + fiches.indexOf(c);
        b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', c === fiche ? 'true' : 'false');
        b.setAttribute('data-fiche', String(c)); b.tabIndex = c === fiche ? 0 : -1;
        OW.morph(b, `<span>${kort(c)}</span><span class="vh"> euro</span>`);
        el.fiches.append(b);
      }
    }
    function kort(c) {
      const e = Math.floor(c / 100);
      if (e >= 1e6) return (e / 1e6) + 'M';
      if (e >= 1e4) return (e / 1e3) + 'K';
      return e.toLocaleString('nl-NL');
    }
    const markers = new Map();               // sleutel → element
    function fichePlek(sleutel, bedrag, i) {
      let m = markers.get(sleutel);
      const p = plek(sleutel);
      const doel = p ? el.laag : vakVan.get(sleutel);
      if (!doel) return;
      if (!m) {
        m = document.createElement('span');
        m.className = 'rl__f';
        markers.set(sleutel, m);
        if (p) m.style.cssText = `--u:${p[0]};--v:${p[1]}`;
        doel.append(m);
        m.classList.add('is-nieuw');
      }
      m.textContent = kort(bedrag);
      m.setAttribute('data-k', String(Math.min(5, i)));
    }
    function tekenTafel() {
      for (const [k, m] of markers) if (!inzetten.has(k)) { m.remove(); markers.delete(k); }
      for (const [k, b] of inzetten) {
        if (k.startsWith('groep:')) continue;
        const i = fiches.length ? Math.max(0, fiches.findIndex(c => c >= b)) : 0;
        fichePlek(k, b, i < 0 ? fiches.length - 1 : i);
      }
      for (const [k, b] of vakVan) b.setAttribute('aria-label', naam(k) + (inzetten.has(k) ? `, ${geld(inzetten.get(k))} ingezet` : ''));
      const g = Array.from(inzetten.keys()).filter(k => k.startsWith('groep:')).length;
      el.groepen.textContent = g ? ` · ${g}` : '';
      const t = totaal();
      el.totaal.textContent = geld(t);
      el.draaiBedrag.textContent = t ? geld(t) : '';
      el.terug.disabled = !terugStapel.length || fase === 'draait';
      const leeg = !inzetten.size;
      el.herhaal.textContent = leeg ? 'Herhalen' : 'Verdubbelen';
      el.herhaalKnop.disabled = fase === 'draait' || (leeg ? !(vorige && vorige.size) : false);
      el.draai.classList.toggle('is-leeg', leeg && fase !== 'draait');
      el.draaiWoord.textContent = fase === 'draait' ? 'Overslaan' : 'Draai';
    }
    function tekenLaatste() {
      el.laatste.replaceChildren();
      laatste.forEach((n, i) => {
        const li = document.createElement('li');
        li.className = 'rl__l rl__l--' + kleur(n) + (i === 0 ? ' is-nu' : '');
        li.textContent = String(n);
        el.laatste.append(li);
      });
    }

    // ---------------------------------------------------------------- inzetten zetten
    function snap() { terugStapel.push(new Map(inzetten)); if (terugStapel.length > 200) terugStapel.shift(); }
    // houd = true: de inzet van de uitslag blijft staan (Draai speelt hem opnieuw, Verdubbelen verdubbelt hem, zoals de balk
    // laat zien); een tik op de tafel begint een nieuwe inzet
    function wisUitslag(houd) {
      if (fase !== 'uitslag') return;
      const staat = houd ? new Map(inzetten) : null;
      fase = 'zetten';
      el.rl.setAttribute('data-fase', 'zetten');
      for (const b of el.tafel.querySelectorAll('.is-raak, .is-getal')) b.classList.remove('is-raak', 'is-getal');
      for (const m of markers.values()) m.classList.remove('is-win', 'is-weg');
      el.zin.textContent = 'Kies een fiche en tik op de tafel.';
      el.zin.className = 'rl__zin';
      el.uit.hidden = true;
      sluitWiel();
      // na een uitslag begint de tafel leeg; Herhalen zet de vorige inzet terug
      inzetten = staat || new Map(); terugStapel.length = 0;
      for (const m of markers.values()) m.remove();
      markers.clear();
      if (staat) tekenTafel();
    }
    function zet(sleutel, bron) {
      if (fase === 'draait' || schil.bezig()) return false;
      wisUitslag();
      const oud = inzetten.get(sleutel) || 0;
      const nieuw = trede(oud + fiche);
      const L = limieten();
      if (nieuw > maxVak(sleutel)) { schil.melding(`Op ${naam(sleutel).toLowerCase().replace(/^nummer /, '')} mag maximaal ${geld(maxVak(sleutel))}.`, 'fout'); schil.geluid.speel('fout'); return false; }
      if (totaal() - kost(sleutel, oud) + kost(sleutel, nieuw) > L.max) { schil.melding(`Je maximale inzet hier is ${geld(L.max)} per draai.`, 'fout'); schil.geluid.speel('fout'); return false; }
      if (totaal() - kost(sleutel, oud) + kost(sleutel, nieuw) > schil.saldo()) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); schil.geluid.speel('fout'); return false; }
      snap();
      inzetten.set(sleutel, nieuw);
      schil.melding('');
      schil.geluid.speel('fiche');
      tekenTafel();
      if (bron !== 'stil') schil.zeg(`${naam(sleutel)}: ${geld(nieuw)}. Totaal ${geld(totaal())}.`);
      return true;
    }
    function ongedaan() {
      if (fase === 'draait' || !terugStapel.length) return;
      inzetten = terugStapel.pop();
      schil.geluid.speel('weg');
      tekenTafel();
      schil.zeg(`Ongedaan. Totaal ${geld(totaal())}.`);
    }
    function herhaalOfDubbel() {
      if (fase === 'draait' || schil.bezig()) return;
      wisUitslag(true);
      const L = limieten();
      let nieuw;
      if (!inzetten.size) {
        if (!vorige || !vorige.size) return;
        nieuw = new Map(vorige);
      } else {
        nieuw = new Map();
        for (const [k, b] of inzetten) nieuw.set(k, trede(b * 2));
      }
      for (const [k, b] of nieuw) if (b > maxVak(k)) { schil.melding(`Dat kan niet: op ${naam(k).toLowerCase()} mag maximaal ${geld(maxVak(k))}.`, 'fout'); return; }
      if (totaal(nieuw) > L.max) { schil.melding(`Dat kan niet: je maximale inzet hier is ${geld(L.max)} per draai.`, 'fout'); return; }
      if (totaal(nieuw) > schil.saldo()) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); return; }
      snap();
      inzetten = nieuw;
      schil.melding('');
      schil.geluid.speel('fiche');
      tekenTafel();
      schil.zeg(`Totaal ${geld(totaal())}.`);
    }
    function wis() {
      if (fase === 'draait' || (!inzetten.size && fase !== 'uitslag')) return;
      wisUitslag();
      if (!inzetten.size) { tekenTafel(); return; }
      snap();
      inzetten = new Map();
      schil.geluid.speel('weg');
      tekenTafel();
      schil.zeg('Tafel leeg.');
    }

    // ---------------------------------------------------------------- raken: welke inzet ligt onder de vinger
    function logisch(x, y, r) {
      // x, y binnen de getallen (r = rechthoek van de laag); geeft u (kolom) en v (rij) en px per eenheid
      if (breed()) return { u: 3 - (y - r.top) / (r.height / 3), v: (x - r.left) / (r.width / 12), pu: r.height / 3, pv: r.width / 12 };
      return { u: (x - r.left) / (r.width / 3), v: (y - r.top) / (r.height / 12), pu: r.width / 3, pv: r.height / 12 };
    }
    function band(pu, pv) {
      if (groot) return [22, 22];
      if (grof()) return [0, 0];
      return [Math.min(22, pu * 0.2), Math.min(22, pv * 0.2)];
    }
    function nr(c, r) { return r * 3 + c + 1; }
    function raak(x, y) {
      const r = el.laag.getBoundingClientRect();
      const { u, v, pu, pv } = logisch(x, y, r);
      if (u < 0 || u > 3 || v < 0 || v > 12) return null;
      const [bu, bv] = band(pu, pv);
      const j = Math.round(u), k = Math.round(v);
      const bijU = j >= 1 && j <= 2 && Math.abs(u - j) * pu <= bu;
      const bijV = k >= 0 && k <= 11 && Math.abs(v - k) * pv <= bv;
      const c = Math.min(2, Math.floor(u)), rr = Math.min(11, Math.floor(v));
      if (bijU && bijV) {
        if (k === 0) return j === 1 ? 'rij:0-1-2' : 'rij:0-2-3';
        const a = nr(j - 1, k - 1);
        return `hoek:${a}-${a + 1}-${a + 3}-${a + 4}`;
      }
      if (bijV) {
        if (k === 0) return `split:0-${c + 1}`;
        const a = nr(c, k - 1);
        return `split:${a}-${a + 3}`;
      }
      if (bijU) { const a = nr(j - 1, rr); return `split:${a}-${a + 1}`; }
      return 'nummer:' + nr(c, rr);
    }
    function raakRail(y) {
      const r = el.laag.getBoundingClientRect();
      const pv = r.height / 12, v = (y - r.top) / pv;
      const k = Math.round(v);
      if (Math.abs(v - k) * pv <= 22 && k >= 0 && k <= 11) {
        if (k === 0) return 'hoek:0-1-2-3';
        const a = nr(0, k - 1);
        return `zes:${a}-${a + 1}-${a + 2}-${a + 3}-${a + 4}-${a + 5}`;
      }
      const a = nr(0, Math.max(0, Math.min(11, Math.floor(v))));
      return `rij:${a}-${a + 1}-${a + 2}`;
    }
    // voor de test en de controle: alle raakvlakken in de vergrote stand, met hun maat in css-px
    function raakvlakken() {
      const r = el.laag.getBoundingClientRect();
      const pu = r.width / 3, pv = r.height / 12, b = 22;
      const uit = [];
      uit.push({ soort: 'nummer (midden)', b: pu - 2 * b, h: pv - 2 * b }, { soort: 'nummer (rand)', b: pu - b, h: pv - 2 * b });
      uit.push({ soort: 'split naast', b: 2 * b, h: pv - 2 * b }, { soort: 'split onder', b: pu - 2 * b, h: 2 * b }, { soort: 'hoek', b: 2 * b, h: 2 * b });
      const rail = el.rail.getBoundingClientRect();
      uit.push({ soort: 'rij (rail)', b: rail.width, h: pv - 2 * b }, { soort: 'zes (rail)', b: rail.width, h: 2 * b });
      const nul = vakVan.get('nummer:0').getBoundingClientRect();
      uit.push({ soort: 'nul', b: nul.width, h: nul.height });
      return uit;
    }

    // ---------------------------------------------------------------- keuzeblad
    function blad(n, opener) {
      if (fase === 'draait') return;
      wisUitslag();
      const lijst = Object.keys(POS).filter(k => /^(nummer|split|rij|hoek|zes):/.test(k) && POS[k].getallen.includes(n))
        .sort((a, b) => POS[a].getallen.length - POS[b].getallen.length);
      const rijHtml = k => h`<li><button type="button" class="rl-blad__knop" data-blad="${k}"><span class="rl-blad__naam">${naam(k)}</span>
        <span class="rl-blad__bet">${betaalt(k)}</span><span class="rl-blad__ligt getal">${inzetten.has(k) ? geld(inzetten.get(k)) : ''}</span></button></li>`;
      const v = OW.venster({
        titel: `Inzetten op ${n}`, uitleg: `Elke tik legt een fiche van ${geld(fiche)}.`, opener, klasse: 'blad--casino blad--rl',
        inhoud: h`<ul class="rl-blad" role="list">${lijst.map(rijHtml)}</ul>`,
        knoppen: [{ tekst: 'Klaar', soort: 'hoofd' }]
      });
      v.el.addEventListener('click', e => {
        const b = e.target.closest('[data-blad]');
        if (!b) return;
        const k = b.getAttribute('data-blad');
        if (zet(k)) b.querySelector('.rl-blad__ligt').textContent = geld(inzetten.get(k));
      });
    }
    function groepenBlad(opener) {
      if (fase === 'draait') return;
      wisUitslag();
      const v = OW.venster({
        titel: 'Groepen op het wiel', uitleg: `Elke groep legt een aantal fiches van ${geld(fiche)} op getallen die naast elkaar op het wiel liggen.`,
        opener, klasse: 'blad--casino blad--rl',
        inhoud: h`<ul class="rl-blad" role="list">${GROEPEN.map(g => h`<li><button type="button" class="rl-blad__knop" data-blad="groep:${g[0]}">
          <span class="rl-blad__naam">${g[1]}</span><span class="rl-blad__bet">${g[2]} fiches</span><span class="rl-blad__ligt getal">${inzetten.has('groep:' + g[0]) ? geld(kost('groep:' + g[0], inzetten.get('groep:' + g[0]))) : ''}</span></button></li>`)}</ul>`,
        knoppen: [{ tekst: 'Klaar', soort: 'hoofd' }]
      });
      v.el.addEventListener('click', e => {
        const b = e.target.closest('[data-blad]');
        if (!b) return;
        const k = b.getAttribute('data-blad');
        if (zet(k)) b.querySelector('.rl-blad__ligt').textContent = geld(kost(k, inzetten.get(k)));
      });
    }

    // ---------------------------------------------------------------- het wiel
    const WIEL_CSS = () => (breed() ? 400 : 300);
    let wielMaat = WIEL_CSS();
    const brd = C.bord(el.doek, { breed: wielMaat, hoog: wielMaat, update, teken, stap, naarEind: () => naarEind(), opMaatWissel: () => bakNu() });
    let schijf = null, balSprite = null;
    function bak() {
      const S = wielMaat, Rr = S / 2, cx = S / 2, cy = S / 2;
      // basis: vilt, slagschaduw, rand (licht van linksboven), baan van de bal en de ruitjes
      const b = brd.doek(S, S), x = b.ctx;
      x.fillStyle = getComputedStyle(el.rl).getPropertyValue('--rl-vilt').trim() || '#0E3B2A';
      x.fillRect(0, 0, S, S);
      const ring = (r, kleur) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = kleur; x.fill(); };
      const hout = x.createLinearGradient(0, 0, S, S);
      hout.addColorStop(0, '#B07A47'); hout.addColorStop(0.5, '#7A4A2A'); hout.addColorStop(1, '#3E2414');
      ring(Rr * 0.995, '#2A170C');
      ring(Rr * 0.975, hout);
      ring(Rr * 0.87, '#2A170C');
      const baan = x.createLinearGradient(0, 0, S, S);
      baan.addColorStop(0, '#5B5148'); baan.addColorStop(1, '#1B1714');
      ring(Rr * 0.86, baan);
      ring(Rr * 0.75, '#120D0A');
      // ruitjes op de baan (de bal stuit erop)
      x.fillStyle = '#D9C9A0';
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + Math.PI / 8, rr = Rr * 0.8;
        x.save(); x.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); x.rotate(a);
        x.beginPath(); x.moveTo(-Rr * 0.03, 0); x.lineTo(0, -Rr * 0.012); x.lineTo(Rr * 0.03, 0); x.lineTo(0, Rr * 0.012); x.closePath(); x.fill(); x.restore();
      }
      // glimlicht linksboven op de rand
      x.strokeStyle = 'rgba(255,230,190,.35)'; x.lineWidth = Rr * 0.025; x.lineCap = 'round';
      x.beginPath(); x.arc(cx, cy, Rr * 0.93, Math.PI * 1.05, Math.PI * 1.45); x.stroke();
      const bctx = brd.basis.getContext('2d');
      bctx.setTransform(1, 0, 0, 1, 0, 0);
      bctx.drawImage(b.doek, 0, 0);

      // de draaischijf: getallenring, vakjes, kegel en kruis; 0 bovenaan, met de klok mee
      const s = brd.doek(S, S), y = s.ctx;
      y.translate(cx, cy);
      const seg = Math.PI * 2 / 37;
      const font = `700 ${Math.round(Rr * 0.075)}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`;
      for (let i = 0; i < 37; i++) {
        const n = WIEL[i], a0 = -Math.PI / 2 + (i - 0.5) * seg, a1 = a0 + seg;
        const k = n === 0 ? ['#16955D', '#0B5A37'] : ROOD.has(n) ? ['#C8323C', '#7E1621'] : ['#2A3038', '#14171B'];
        y.beginPath(); y.arc(0, 0, Rr * 0.745, a0, a1); y.arc(0, 0, Rr * 0.6, a1, a0, true); y.closePath(); y.fillStyle = k[0]; y.fill();
        y.beginPath(); y.arc(0, 0, Rr * 0.6, a0, a1); y.arc(0, 0, Rr * 0.5, a1, a0, true); y.closePath(); y.fillStyle = k[1]; y.fill();
        y.save(); y.rotate(a0 + seg / 2 + Math.PI / 2);
        y.fillStyle = '#F4EFE3'; y.font = font; y.textAlign = 'center'; y.textBaseline = 'middle';
        y.fillText(String(n), 0, -Rr * 0.675); y.restore();
      }
      y.strokeStyle = '#E9B949'; y.lineWidth = Math.max(1, Rr * 0.008);
      for (let i = 0; i < 37; i++) {
        const a = -Math.PI / 2 + (i - 0.5) * seg;
        y.beginPath(); y.moveTo(Math.cos(a) * Rr * 0.5, Math.sin(a) * Rr * 0.5); y.lineTo(Math.cos(a) * Rr * 0.745, Math.sin(a) * Rr * 0.745); y.stroke();
      }
      y.beginPath(); y.arc(0, 0, Rr * 0.745, 0, Math.PI * 2); y.stroke();
      y.beginPath(); y.arc(0, 0, Rr * 0.6, 0, Math.PI * 2); y.stroke();
      const kegel = y.createLinearGradient(-Rr * 0.5, -Rr * 0.5, Rr * 0.5, Rr * 0.5);
      kegel.addColorStop(0, '#B07A47'); kegel.addColorStop(1, '#4A2A17');
      y.beginPath(); y.arc(0, 0, Rr * 0.5, 0, Math.PI * 2); y.fillStyle = '#2A170C'; y.fill();
      y.beginPath(); y.arc(0, 0, Rr * 0.48, 0, Math.PI * 2); y.fillStyle = kegel; y.fill();
      y.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        y.strokeStyle = '#6E4C12'; y.lineWidth = Rr * 0.05;
        y.beginPath(); y.moveTo(0, 0); y.lineTo(Math.cos(a) * Rr * 0.32, Math.sin(a) * Rr * 0.32); y.stroke();
        y.strokeStyle = '#E9B949'; y.lineWidth = Rr * 0.03;
        y.beginPath(); y.moveTo(0, 0); y.lineTo(Math.cos(a) * Rr * 0.32, Math.sin(a) * Rr * 0.32); y.stroke();
        y.beginPath(); y.arc(Math.cos(a) * Rr * 0.33, Math.sin(a) * Rr * 0.33, Rr * 0.03, 0, Math.PI * 2); y.fillStyle = '#F6D27A'; y.fill();
      }
      y.beginPath(); y.arc(0, 0, Rr * 0.09, 0, Math.PI * 2); y.fillStyle = '#A97A22'; y.fill();
      y.beginPath(); y.arc(-Rr * 0.01, -Rr * 0.01, Rr * 0.065, 0, Math.PI * 2); y.fillStyle = '#F6D27A'; y.fill();
      schijf = s.doek;

      // de bal: wit met glimlicht en een harde schaduw
      const br = Math.max(4, Rr * 0.04), bs = brd.doek(br * 3, br * 3), z = bs.ctx;
      z.beginPath(); z.arc(br * 1.65, br * 1.75, br, 0, Math.PI * 2); z.fillStyle = 'rgba(0,0,0,.45)'; z.fill();
      z.beginPath(); z.arc(br * 1.4, br * 1.4, br, 0, Math.PI * 2); z.fillStyle = '#E8E2D4'; z.fill();
      z.beginPath(); z.arc(br * 1.3, br * 1.3, br * 0.75, 0, Math.PI * 2); z.fillStyle = '#FFFFFF'; z.fill();
      z.beginPath(); z.arc(br * 1.05, br * 1.05, br * 0.28, 0, Math.PI * 2); z.fillStyle = '#FFFFFF'; z.fill();
      balSprite = { doek: bs.doek, maat: br * 3, mid: br * 1.4 };
    }

    // beweging: alles uit de klok van bord.js (ms sinds start), nooit uit het aantal frames
    const TWEE_PI = Math.PI * 2;
    const vakHoek = n => WIEL.indexOf(n) / 37 * TWEE_PI;          // hoek van het vak op de schijf (0 = boven)
    const a = { schijf0: 0, w0: 0, T: 0, bal0: 0, wb: 0, start: 0, tA: null, phiA: 0, vA: 0, D2: 0, phiEind: 0, getal: null,
      stuit: [], eind: false, rust: true, balR: 0.8, lande: false, landT: 0 };
    let hoekSchijf = 0, hoekBal = -Math.PI / 2, straal = 0.8, balZichtbaar = false;
    function zaadVan(id) { let x = 2166136261; for (let i = 0; i < id.length; i++) { x ^= id.charCodeAt(i); x = Math.imul(x, 16777619); } return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
    function schijfOp(t) {
      // ω(t) = ω0 (1 − t/T)²: staat precies stil op T
      const u = Math.min(1, t / a.T);
      return a.schijf0 + a.w0 / 1000 * a.T / 3 * (1 - Math.pow(1 - u, 3));
    }
    function startDraai(klok) {
      a.start = klok; a.tA = null; a.getal = null; a.eind = false; a.lande = false; a.versneld = false;
      a.schijf0 = hoekSchijf; a.w0 = TWEE_PI * 0.55; a.T = DUUR[schil.snelheid()] + 3000;
      a.bal0 = hoekBal; a.wb = -TWEE_PI * (schil.snelheid() === 3 ? 2.6 : 2.1);
      balZichtbaar = true; straal = 0.8;
      brd.start();
    }
    // het antwoord is er: de baan van de bal naar het vak, glad vanaf waar hij nu is
    function richt(klok, getal, id) {
      const t = klok - a.start;
      const D = DUUR[schil.snelheid()];
      a.tA = t; a.getal = getal;
      const relNu = hoekBal - schijfOp(t);
      const vRel = a.wb - a.w0 * Math.pow(1 - Math.min(1, t / a.T), 2);        // rad/ms * 1000 hieronder
      a.D2 = Math.max(1200, D - t);
      a.vA = vRel / 1000;
      const rnd = zaadVan(id);
      // eindhoek: het midden van het vak, in de draairichting van de bal (negatief) met genoeg hele rondes
      const doel = vakHoek(getal);
      let delta = doel - relNu;
      delta = ((delta % TWEE_PI) + TWEE_PI) % TWEE_PI - TWEE_PI;                 // altijd achteruit (−2π, 0]
      const nodig = a.vA * a.D2 / 3;                                              // negatief
      while (delta > nodig) delta -= TWEE_PI;
      a.phiA = relNu; a.phiEind = relNu + delta;
      a.stuit = [0.5 + rnd(), -(0.3 + rnd() * 0.8), 0.25 + rnd() * 0.4].map(x => x * TWEE_PI / 37);
    }
    function update(klok) {
      const t = klok - a.start;
      if (a.rust) return false;
      hoekSchijf = schijfOp(t);
      if (a.tA == null) { hoekBal = a.bal0 + a.wb * t / 1000; straal = 0.8; return true; }
      const u = Math.min(1, (t - a.tA) / a.D2);
      // kubische Hermite van (φA, vA) naar (φEind, 0)
      const h00 = 2 * u * u * u - 3 * u * u + 1, h10 = u * u * u - 2 * u * u + u, h01 = -2 * u * u * u + 3 * u * u;
      let phi = h00 * a.phiA + h10 * a.D2 * a.vA + h01 * a.phiEind;
      // stuiteren tussen 70% en 90%, daarna precies in het vak
      if (u > 0.7 && u < 0.9) {
        const s = (u - 0.7) / 0.2, demp = (1 - s) * (1 - s);
        phi += demp * (s < 0.4 ? a.stuit[0] * Math.sin(s / 0.4 * Math.PI) : s < 0.75 ? a.stuit[1] * Math.sin((s - 0.4) / 0.35 * Math.PI) : a.stuit[2] * Math.sin((s - 0.75) / 0.25 * Math.PI));
      }
      hoekBal = hoekSchijf + phi;
      straal = u < 0.55 ? 0.8 : u < 0.7 ? 0.8 - (u - 0.55) / 0.15 * 0.25 : u < 0.9 ? 0.55 + Math.abs(Math.sin((u - 0.7) / 0.2 * Math.PI * 3)) * 0.06 * (1 - (u - 0.7) / 0.2) : 0.55;
      if (u >= 1 && !a.lande) { a.lande = true; a.landT = klok; geland(); }
      return t < a.T;
    }
    function stap() { /* gebeurtenissen gaan via update; geluid wordt gepland op de audioklok */ }
    function teken(x) {
      const S = wielMaat, cx = S / 2;
      brd.tekenBasis();
      if (!schijf) return;
      // draaiend: eenvoudiger schalen (in beweging niet te zien, veel minder rekenwerk); stil weer de hoogste kwaliteit
      x.save(); x.translate(cx, cx); if (!a.rust) x.imageSmoothingQuality = 'low'; x.rotate(hoekSchijf); x.drawImage(schijf, -cx, -cx, S, S); x.restore();
      if (balZichtbaar && balSprite) {
        const r = straal * S / 2, hx = cx + Math.cos(hoekBal - Math.PI / 2) * r, hy = cx + Math.sin(hoekBal - Math.PI / 2) * r;
        x.drawImage(balSprite.doek, Math.round((hx - balSprite.mid) * brd.dpr) / brd.dpr, Math.round((hy - balSprite.mid) * brd.dpr) / brd.dpr, balSprite.maat, balSprite.maat);
      }
    }
    function stilTekenen() { teken(brd.ctx); }

    // ---------------------------------------------------------------- een ronde
    let ronde = null, rondeKlaar = false, balPlan = 0, gestopt = false;
    async function draai() {
      if (fase === 'draait') { overslaan(); return; }
      if (schil.bezig()) return;
      if (fase === 'uitslag') wisUitslag(true);
      if (!inzetten.size) { tekenTafel(); schil.melding(vorige && vorige.size ? 'Zet eerst fiches op de tafel, of druk op Herhalen.' : 'Zet eerst fiches op de tafel.', 'fout'); return; }
      const lijst = Array.from(inzetten.entries());
      const t = totaal();
      // zichtbaar in dezelfde handler: fase, knop, saldo, wiel
      fase = 'draait';
      el.rl.setAttribute('data-fase', 'draait');
      schil.melding('');
      tekenTafel();
      schil.toonSaldo(schil.saldo() - t);
      openWiel();
      rondeKlaar = false; ronde = null;
      const bewegen = !schil.minderBeweging();
      if (bewegen) { a.rust = false; startDraai(brd.klok()); schil.geluid.speel('draai'); }
      const r = await schil.ronde({ inzet: t, keuze: { inzetten: lijst } });
      if (!r) {                                       // fout: niets afgeschreven, alles terug zoals het was
        fase = 'zetten'; el.rl.setAttribute('data-fase', 'zetten');
        a.rust = true; brd.stop(); balZichtbaar = false; stilTekenen(); sluitWiel();
        schil.toonSaldo(null); tekenTafel();
        return;
      }
      vorige = new Map(lijst);
      vk.vorige = lijst; vk.fiche = fiche; schil.bewaar();
      ronde = r;
      toon(r, { nieuw: true });
    }
    function toon(r, o) {
      o = o || {};
      ronde = r;
      const getal = r.zicht && r.zicht.getal;
      if (getal == null) return;
      if (!o.nieuw) {
        // hervat (verversen, ander tabblad): dezelfde uitslag meteen, zonder draai; de inzet staat weer op de tafel.
        // Was de speler intussen al bezig, dan komt alleen het getal in de strook en blijft zijn tafel staan.
        if (fase !== 'zetten' || inzetten.size || terugStapel.length) {
          if (vk.laatsteId !== r.ronde_id) { laatste.unshift(getal); laatste.length = Math.min(laatste.length, 12); vk.laatste = laatste.slice(); vk.laatsteId = r.ronde_id; tekenLaatste(); }
          schil.klaar(r);
          return;
        }
        inzetten = new Map((r.zicht.inzetten || []).map(x => [x[0], x[1]]));
        vorige = new Map(inzetten);
        fase = 'draait';
        tekenTafel();
        a.rust = true; rondeKlaar = false; hoekBal = hoekSchijf + vakHoek(getal); straal = 0.55; balZichtbaar = true;
        stilTekenen();
        geland(true);
        return;
      }
      if (schil.minderBeweging() || document.hidden) {
        a.rust = true; brd.stop(); hoekBal = hoekSchijf + vakHoek(getal); straal = 0.55; balZichtbaar = true; stilTekenen();
        geland();
        return;
      }
      richt(brd.klok(), getal, r.ronde_id);
      // geluid van het landen op de audioklok: het tijdstip ligt nu vast
      const nogMs = (a.tA + a.D2 - (brd.klok() - a.start)) / brd.tempo;
      balPlan = w.performance.now() + nogMs;
      schil.geluid.plan('klak', balPlan);
      for (const f of [0.74, 0.8, 0.86]) schil.geluid.plan('bal', w.performance.now() + nogMs * f + 0, { sterkte: 0.8 });
      if (!brd.loopt()) brd.start();
      if (a.versneld) { a.versneld = false; overslaan(); }
    }
    function naarEind() {
      if (a.rust || a.getal == null) return;
      const t = a.T + a.start;
      hoekSchijf = schijfOp(a.T);
      hoekBal = hoekSchijf + a.phiEind; straal = 0.55;
      a.rust = true;
      stilTekenen();
      if (!a.lande) { a.lande = true; geland(); }
      return t;
    }
    function overslaan() {
      if (fase !== 'draait') return;
      if (a.getal == null) { a.versneld = true; return; }          // nog geen antwoord: landt zodra het er is
      schil.geluid.stop();
      brd.stop();
      naarEind();
    }
    function geland(hervat) {
      if (rondeKlaar || !ronde) return;
      rondeKlaar = true;
      const r = ronde, n = r.zicht.getal;
      fase = 'uitslag';
      el.rl.setAttribute('data-fase', 'uitslag');
      if (vk.laatsteId !== r.ronde_id) {
        laatste.unshift(n); laatste.length = Math.min(laatste.length, 12);
        vk.laatste = laatste.slice(); vk.laatsteId = r.ronde_id; schil.bewaar();
      }
      tekenLaatste();
      // tafel: het getal en de vakken die raak zijn
      const vak = vakVan.get('nummer:' + n);
      if (vak) vak.classList.add('is-getal');
      const terugPer = r.zicht.terug || [];
      const fichesR = M.fiches(R, { inzetten: r.zicht.inzetten });
      const winst = new Set();
      fichesR.forEach((f, i) => { if (terugPer[i] > 0) winst.add(f.sleutel); });
      for (const [k, m] of markers) m.classList.add(winst.has(k) ? 'is-win' : 'is-weg');
      for (const k of winst) { const b = vakVan.get(k); if (b) b.classList.add('is-raak'); }
      // uitslag: feest alleen als je meer terugkrijgt dan je inzette
      const x = r.inzet > 0 ? r.uit / r.inzet : 0;
      const netto = r.uit - r.inzet;
      let kop, soort;
      // de kop noemt wat je wint (netto), het bedrag dat terugkomt staat eronder: "Je wint € 100" bij € 70 inzet en "Netto deze
      // sessie € 0" las als een fout (hertest; netto deze sessie liep wel goed, op het moment zelf)
      let sub = '';
      if (x > 1) { kop = `Je wint ${geld(netto)}`; sub = `${geld(r.uit)} terug`; soort = 'winst'; }
      else if (r.uit === r.inzet && r.uit > 0) { kop = 'Inzet terug'; soort = 'terug'; }
      else if (r.uit > 0) { kop = `${geld(r.uit)} terug`; soort = 'terug'; }
      else { kop = 'Niets terug'; soort = 'niets'; }
      OW.morph(el.uit, h`<span class="rl__uitgetal rl__uitgetal--${kleur(n)}">${n}</span><span class="rl__uitkop">${kop}</span>${sub ? h`<span class="rl__uitsub">${sub}</span>` : ''}`.html);
      el.uit.className = 'rl__bal rl__bal--' + soort;
      el.uit.hidden = false;
      el.zin.textContent = `${n} ${kleurWoord(n)} · ${kop}${sub ? ' · ' + sub : ''}`;
      el.zin.className = 'rl__zin rl__zin--' + soort;
      if (!hervat) schil.feest(r, balPlan && balPlan > w.performance.now() ? balPlan + 120 : null);
      const zin = `${n} ${kleurWoord(n)}. ` + (r.uit > 0 ? `Je krijgt ${geld(r.uit)} terug, netto ${netto >= 0 ? 'plus' : 'min'} ${geld(Math.abs(netto))}.` : `Je krijgt niets terug, netto min ${geld(r.inzet)}.`);
      schil.klaar(r, zin);
      brd.rondeKlaar();
      tekenTafel();
      // telefoon: het grote wiel blijft even staan en gaat dan terug; een tik sluit het meteen
      clearTimeout(sluitTimer);
      if (!breed()) sluitTimer = setTimeout(sluitWiel, hervat ? 1200 : 2200);
    }
    let sluitTimer = 0;
    function openWiel() { clearTimeout(sluitTimer); if (groot && !breed()) w.scrollTo(0, 0); el.rl.classList.add('is-wielgroot'); el.uit.hidden = true; }
    function sluitWiel() { clearTimeout(sluitTimer); el.rl.classList.remove('is-wielgroot'); }

    // ---------------------------------------------------------------- invoer: pointerdown doet het meteen
    let druk = null;            // {sleutel, n, t, x, y, timer, geplaatst, groot}
    function opDown(e) {
      if (e.button !== 0) return;
      let t = e.target;
      // na de uitslag ligt het grote wiel nog even over de tafel. Een tik gaat dan nooit verloren: het wiel gaat meteen weg en
      // de tik telt voor wat eronder ligt (fiche, getal, knop) (hertest punt 9). Alleen een tik op het kleine wiel zelf doet niets.
      // Ook terwijl het wiel nog krimpt (de overgang duurt even) ligt het over fiches en tafel: dan geldt hetzelfde.
      if (fase !== 'draait' && (t.closest('[data-wiel]') || t.closest('[data-sluier]'))) {
        sluitWiel();
        // het wiel krimpt met een overgang en ligt op dit moment nog groot op zijn plek: kijk er even doorheen
        const pe = el.wiel.style.pointerEvents;
        el.wiel.style.pointerEvents = 'none';
        const onder = document.elementFromPoint(e.clientX, e.clientY);
        el.wiel.style.pointerEvents = pe;
        if (!onder || onder.closest('[data-wiel]') || onder.closest('[data-sluier]') || onder.closest('[data-wielplek]')) return;
        t = onder;
      }
      const fk = t.closest('[data-fiche]');
      if (fk) { kiesFiche(+fk.getAttribute('data-fiche'), true); return; }
      const k = t.closest('[data-rl]');
      if (k && !k.disabled) {
        k.classList.add('is-druk');
        if (k.getAttribute('data-rl') === 'groepen') return;          // een venster opent bij click, anders sluit de tik het weer
        e.preventDefault(); bedien(k.getAttribute('data-rl'), k); return;
      }
      if (t.closest('[data-wiel]') || t.closest('[data-sluier]')) { if (fase === 'draait') overslaan(); else if (fase === 'uitslag') sluitWiel(); return; }
      if (fase === 'draait') return;
      let sleutel = null, n = null;
      if (t.closest('[data-rail]')) sleutel = raakRail(e.clientY);
      else {
        if (!t.closest('[data-tafel]')) return;
        const vak = t.closest('[data-zet]');
        const buiten = vak && !vak.classList.contains('rl__getal');
        if (vak && (buiten || vak.getAttribute('data-zet') === 'nummer:0')) sleutel = vak.getAttribute('data-zet');
        else sleutel = raak(e.clientX, e.clientY) || (vak && vak.getAttribute('data-zet'));   // ook op een lijntje tussen twee vakken
        if (!sleutel) return;
        const m = /^nummer:(\d+)$/.exec(sleutel);
        n = vak && vak.hasAttribute('data-n') ? +vak.getAttribute('data-n') : m ? +m[1] : null;
        if (vak) vak.classList.add('is-druk');
      }
      // vergroot: de tafel schuift; een tik is pas een tik bij loslaten (< 10 px en < 300 ms)
      druk = { sleutel, n, t: w.performance.now(), x: e.clientX, y: e.clientY, geplaatst: false, groot };
      if (!groot) druk.geplaatst = zet(sleutel);
      if (n != null) druk.timer = setTimeout(() => {
        if (!druk) return;
        if (druk.geplaatst) ongedaan();
        const d = druk; druk = null;
        blad(d.n, t.closest('[data-zet]') || vakVan.get('nummer:' + d.n));
      }, LANG_MS);
    }
    function opMove(e) {
      if (!druk) return;
      if (Math.abs(e.clientX - druk.x) > 10 || Math.abs(e.clientY - druk.y) > 10) { clearTimeout(druk.timer); if (druk.groot) druk = null; }
    }
    function opUp() {
      for (const b of document.querySelectorAll('.rl .is-druk, .rl-balk .is-druk')) b.classList.remove('is-druk');
      if (!druk) return;
      clearTimeout(druk.timer);
      if (druk.groot && w.performance.now() - druk.t < 300) zet(druk.sleutel);
      druk = null;
    }
    function opCancel() {
      for (const b of document.querySelectorAll('.rl .is-druk')) b.classList.remove('is-druk');
      if (druk) { clearTimeout(druk.timer); if (druk.geplaatst && !druk.groot) ongedaan(); druk = null; }
    }
    // toetsenbord (en schermlezer): click met detail 0
    function opKlik(e) {
      const t = e.target;
      const gk = t.closest('[data-rl="groepen"]');
      if (gk) { bedien('groepen', gk); return; }
      if (e.detail !== 0) return;
      const fk = t.closest('[data-fiche]');
      if (fk) { kiesFiche(+fk.getAttribute('data-fiche'), true); return; }
      const k = t.closest('[data-rl]');
      if (k) { bedien(k.getAttribute('data-rl'), k); return; }
      const vak = t.closest('[data-zet]');
      if (vak) zet(vak.getAttribute('data-zet'));
    }
    function bedien(wat, knop) {
      if (wat === 'draai') draai();
      else if (wat === 'terug') ongedaan();
      else if (wat === 'herhaal') herhaalOfDubbel();
      else if (wat === 'wis') wis();
      else if (wat === 'groepen') groepenBlad(knop);
      else if (wat === 'groot') zetGroot(!groot);
    }
    function kiesFiche(c, geluid) {
      fiche = c; vk.fiche = c; schil.bewaar();
      for (const b of el.fiches.children) { const aan = +b.getAttribute('data-fiche') === c; b.setAttribute('aria-checked', aan ? 'true' : 'false'); b.tabIndex = aan ? 0 : -1; }
      if (geluid) schil.geluid.speel('fiche');
    }
    function zetGroot(aan) {
      groot = aan;
      el.rl.classList.toggle('is-groot', aan);
      el.groot.setAttribute('aria-pressed', aan ? 'true' : 'false');
      el.groot.querySelector('span').textContent = aan ? 'Hele tafel' : 'Vergroot';
      if (aan) wisUitslag();
    }
    function toets(e) {
      const t = e.target;
      const inTafel = t.closest && t.closest('.rl, .rl-balk');
      if (e.code === 'Escape' && fase === 'draait') { overslaan(); return true; }
      if (!inTafel && !(t === document.body || (t.closest && t.closest('.cspel')))) return false;
      const vak = t.closest && t.closest('[data-n]');
      if (vak && /^Arrow/.test(e.code)) {
        const n = +vak.getAttribute('data-n');
        let m = n;
        const d = breed() ? { ArrowRight: 3, ArrowLeft: -3, ArrowUp: 1, ArrowDown: -1 } : { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -3, ArrowDown: 3 };
        m = n === 0 ? (e.code === (breed() ? 'ArrowRight' : 'ArrowDown') ? 2 : 0) : n + d[e.code];
        if (m < 1 || m > 36) m = (m <= 0 && n <= 3) ? 0 : n;
        const doel = vakVan.get('nummer:' + m);
        if (doel) { e.preventDefault(); doel.focus(); }
        return true;
      }
      // cijfers kiezen een fiche, net als bij baccarat
      const cijfer = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
      if (cijfer && fiches[+cijfer[1] - 1] != null && !e.ctrlKey && !e.metaKey) { e.preventDefault(); kiesFiche(fiches[+cijfer[1] - 1], true); return true; }
      const fk = t.closest && t.closest('[data-fiche]');
      if (fk && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) {
        e.preventDefault();
        const i = fiches.indexOf(fiche) + (e.code === 'ArrowRight' ? 1 : -1);
        if (i >= 0 && i < fiches.length) { kiesFiche(fiches[i], true); el.fiches.children[i].focus(); }
        return true;
      }
      if (vak && (e.code === 'KeyM' || e.code === 'ContextMenu' || (e.code === 'F10' && e.shiftKey))) { e.preventDefault(); blad(+vak.getAttribute('data-n'), vak); return true; }
      if (e.code === 'KeyZ' && !e.altKey) { e.preventDefault(); ongedaan(); return true; }
      if (e.code === 'KeyD' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); draai(); return true; }
      if (e.code === 'Space' && !(t.closest && t.closest('button, a, input, select, textarea'))) { e.preventDefault(); draai(); return true; }
      return false;
    }
    function contextMenu(e) {
      const vak = e.target.closest('[data-n]');
      if (!vak) return;
      e.preventDefault();
      if (druk) { clearTimeout(druk.timer); if (druk.geplaatst) ongedaan(); druk = null; }
      blad(+vak.getAttribute('data-n'), vak);
    }

    schil.veld.addEventListener('pointerdown', opDown);
    schil.balk.addEventListener('pointerdown', opDown);
    w.addEventListener('pointerup', opUp);
    w.addEventListener('pointercancel', opCancel);
    schil.veld.addEventListener('pointermove', opMove, { passive: true });
    schil.veld.addEventListener('click', opKlik);
    schil.balk.addEventListener('click', opKlik);
    schil.veld.addEventListener('contextmenu', contextMenu);

    // ---------------------------------------------------------------- eerste beeld
    tekenFiches();
    tekenTafel();
    tekenLaatste();
    // het wiel bakken kost op een trage telefoon tientallen ms: na het eerste beeld, en één keer per maat (bewaard)
    // het laken hoort bij de sleutel: High roller heeft een eigen kleur (data-lid op de schil, kan pas na het eerste beeld komen)
    const vilt = () => getComputedStyle(el.rl).getPropertyValue('--rl-vilt').trim();
    const bakSleutel = () => wielMaat + '@' + brd.dpr + '@' + vilt();
    let gebakken = null;
    function bakNu() {
      const c = BAK.get(bakSleutel());
      if (c) { schijf = c.schijf; balSprite = c.bal; const bc = brd.basis.getContext('2d'); bc.setTransform(1, 0, 0, 1, 0, 0); bc.drawImage(c.basis, 0, 0); }
      else { bak(); const kopie = C.bord.nieuwDoek(brd.basis.width, brd.basis.height); kopie.getContext('2d').drawImage(brd.basis, 0, 0); BAK.set(bakSleutel(), { schijf, bal: balSprite, basis: kopie }); }
      gebakken = bakSleutel();
      if (a.rust) stilTekenen();
    }
    if (BAK.has(bakSleutel())) bakNu();
    else w.requestAnimationFrame(() => setTimeout(() => { if (!gestopt) bakNu(); }, 0));
    // het lettertype van de getallen kan nog onderweg zijn: daarna één keer opnieuw bakken
    if (document.fonts && document.fonts.load) {
      if (!document.fonts.check('800 20px "Big Shoulders Text"')) document.fonts.load('800 20px "Big Shoulders Text"').then(() => { if (!a.rust || gestopt) return; BAK.clear(); bakNu(); }).catch(() => {});
    }
    const mq = w.matchMedia ? w.matchMedia('(min-width: 1024px)') : null;
    const opMaat = () => { const m = WIEL_CSS(); if (m !== wielMaat) { wielMaat = m; brd.maat(m, m); bakNu(); } };
    if (mq) mq.addEventListener('change', opMaat);

    const uitleg = {
      tabel() {
        const regels = [['Nummer', 1, '35 tegen 1', 'nummer'], ['Split', 2, '17 tegen 1', 'split'], ['Rij', 3, '11 tegen 1', 'rij'], ['Hoek', 4, '8 tegen 1', 'hoek'],
          ['Zes', 6, '5 tegen 1', 'zes'], ['Kolom of twaalf', 12, '2 tegen 1', 'kolom'], ['Rood, zwart, even, oneven, 1 tot 18, 19 tot 36', 18, '1 tegen 1', 'kans']];
        const raakSoorten = new Set();
        if (ronde && ronde.zicht && ronde.zicht.terug) M.fiches(R, { inzetten: ronde.zicht.inzetten }).forEach((f, i) => {
          if (ronde.zicht.terug[i] > 0) raakSoorten.add(f.kans ? 'kans' : f.sleutel.split(':')[0] === 'dozijn' ? 'kolom' : f.sleutel.split(':')[0]);
        });
        return h`<div class="tabel-wrap"><table class="tabel rl-tabel"><thead><tr><th scope="col">Inzet</th><th scope="col" class="r">Getallen</th><th scope="col" class="r">Betaalt</th><th scope="col" class="r">Fiche van ${geld(fiche)}</th></tr></thead>
          <tbody>${regels.map(r => h`<tr${raakSoorten.has(r[3]) ? OW.ruw(' class="is-raak"') : ''}><th scope="row">${r[0]}</th><td class="r">${r[1]}</td><td class="r">${r[2]}</td><td class="r">${geld(fiche * 36 / r[1])} terug</td></tr>`)}</tbody></table></div>
          <p class="kleur-2">La partage: valt de 0, dan krijg je op rood, zwart, even, oneven, 1 tot 18 en 19 tot 36 de helft van je inzet terug. Daardoor is de terugbetaling op die vakken 98,65%; op alle andere 97,3%.</p>`;
      }
    };

    return {
      toon(r, o) { toon(r, Object.assign({}, o, { nieuw: false })); },
      toets,
      uitleg,
      limieten() { const voor = fiche; tekenFiches(); if (fiche !== voor) kiesFiche(fiche); tekenTafel(); if (gebakken && gebakken !== bakSleutel()) bakNu(); },
      stop() {
        gestopt = true;
        brd.weg(); clearTimeout(sluitTimer);
        w.removeEventListener('pointerup', opUp); w.removeEventListener('pointercancel', opCancel);
        if (mq) mq.removeEventListener('change', opMaat);
      },
      // voor tests en de controle van de raakvlakken
      // het vak onder de bal, teruggerekend uit het beeld (de test vergelijkt het met het getal van de server)
      _: { vakOnderBal: () => WIEL[((Math.round((hoekBal - hoekSchijf) / (TWEE_PI / 37)) % 37) + 37) % 37], raakvlakken, raak, inzetten: () => new Map(inzetten), fase: () => fase, bord: brd, zetGroot, zet, kiesFiche }
    };
  }
})(globalThis);
