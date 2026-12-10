# 02-techniek · 04 · Toestand en tekenen zonder framework

Specialist: toestand, acties, hertekenen, delegatie, aftellers en opslaan in gewone JavaScript. Gelezen: BRIEF, koers,
inventaris 01 §6, concept 02-techniek §3, `state.js`, `ui.js`, `main.js`, `pages/skills.js` en `pages/misdaden.js`.
Kern van mijn advies: het concept (§3.3 vakken) klopt in de basis, maar mist vier dingen die bij 1,2 MB bestaande
paginacode het verschil maken: **morphen in plaats van innerHTML**, **aftellers los van vakken**, **een brug voor inline
handlers** en **een overzetpad in niveaus** waarmee elke pagina op dag één al goed werkt.

## 1. Beste praktijk

1. **Eén stand, acties, selectors die na elke actie opnieuw lopen.** Redux doet precies dit: `useSelector` draait na elke
   actie opnieuw en tekent alleen als de uitkomst anders is (vergelijking op waarde of verwijzing). Dat is het "sleutel"-model
   van het concept, en het werkt met code die `S.x` gewoon leest. [React Redux, Hooks](https://react-redux.js.org/api/hooks);
   [Redux, Computing derived data](https://redux.js.org/recipes/computingderiveddata) (afgeleide waarden één keer rekenen).
2. **Signals** (fijnmazig, automatisch afhankelijkheden volgen) zijn sneller, maar werken alleen als álle lezingen via
   signals gaan. Met 2 MB code die `S.cash` direct leest is dat een herschrijving. Afgewezen voor nu.
   [Preact, Introducing Signals](https://preactjs.com/blog/introducing-signals/)
3. **Strangler fig**: oud en nieuw draaien naast elkaar achter één ingang; je vervangt stuk voor stuk en elk tussenstadium
   is leverbaar. [Fowler, Strangler Fig](https://www.martinfowler.com/bliki/StranglerFigApplication.html);
   [Microsoft, Strangler Fig pattern](https://learn.microsoft.com/azure/architecture/patterns/strangler-fig)
4. **HTML-string morphen in plaats van vervangen**: de nieuwe string wordt geparset en tegen de bestaande DOM gelegd;
   knopen die passen blijven staan, dus focus, selectie, scroll en een half ingedrukte knop overleven. Zo werkt htmx sinds
   versie 2 met idiomorph. [idiomorph README](https://unpkg.com/idiomorph@0.7.4/README.md);
   [htmx, Morphing](https://four.htmx.org/docs/morphing-swaps-guide)
5. **Templates met vaste delen**: lit-html parset een template één keer en werkt daarna alleen de ingevulde waarden bij.
   Wij nemen het idee over (escapen in de tag, ruwe HTML alleen expliciet), niet de bibliotheek.
   [Lit, Templates overview](https://lit.dev/docs/templates/overview/)
6. **Gebeurtenis-delegatie**: één luisteraar hoog in de boom, `closest('[data-…]')`, gedrag beschreven in attributen.
   Stimulus (Hotwire) bouwt er een heel raamwerk op met `data-action`. [javascript.info, Event delegation](https://javascript.info/event-delegation);
   [Stimulus, Actions](https://stimulus.hotwired.dev/reference/actions)
7. **`click` is op telefoons niet traag meer** bij `width=device-width`; `touch-action: manipulation` doet de rest.
   `pointerdown` vuurt ook als iemand begint te scrollen. [Chrome, 300ms tap delay, gone away](https://developer.chrome.com/blog/300ms-tap-delay-gone-away)
8. **Geen lezen-schrijven-lezen in één frame** (layout thrashing): eerst alles meten, dan alles schrijven.
   `fitText` doet nu het omgekeerde, elke seconde. [web.dev, Avoid layout thrashing](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing)
9. **Kleine DOM, weinig DOM-wijzigingen per interactie** voor een goede INP; Lighthouse waarschuwt vanaf 800 knopen.
   [web.dev, DOM size and interactivity](https://web.dev/articles/dom-size-and-interactivity)
10. **Klok op hele seconden uitlijnen** tegen een vast beginpunt (geen opgestapelde drift), tik via `setTimeout` en dan
    `requestAnimationFrame`. [Jake Archibald, animationInterval](https://gist.github.com/jakearchibald/cb03f15670817001b1157e62a076fe95)
11. **Voortgangsbalken in CSS**: een animatie met negatieve `animation-delay` start halverwege, zonder JavaScript per seconde.
    [MDN, animation-delay](https://developer.mozilla.org/en-US/docs/Web/CSS/animation-delay). Passende tekst met
    container-eenheden (`cqi`) in plaats van meten. [MDN, Container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries)
12. **Opslaan bij `visibilitychange` naar verborgen**, dat is het laatste betrouwbare moment; `unload` nooit,
    `beforeunload` alleen als er echt iets openstaat. [Chrome, Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)

## 2. Toets

### 2.1 Huidige code

| Plek | Wat | Gevolg |
|---|---|---|
| `main.js:64-76` | elke seconde `tick()`, `renderTop`, `renderNav` (met het hele Meer-menu), `renderRail` (sorteert ranglijst), en op 13 pagina's `V[page]()` als string | 10 tot 50 ms per seconde; de hele paginastring (Training ±12 KB) wordt gebouwd om één aftelling te veranderen |
| `ui.js:87` `setHTML` | vergelijkt strings, daarna `innerHTML` en `fitText` | elke wijziging vervangt álle knopen: focus, hover, half ingedrukte knop weg ("klikken gaan verloren") |
| `ui.js:95-111` `fitText` + MutationObserver | per element `getComputedStyle`, `getBoundingClientRect` en schrijven, door elkaar | geforceerde layout per seconde, per nieuwe knoop nog eens |
| `ui.js:113-120` `userBusy`, `_mouse` | hertekenen uitstellen tijdens aanraken of scrollen | lapmiddel voor het vorige punt; verdwijnt vanzelf met morphen |
| `state.js:78-84` `save()` | `JSON.stringify(S)` naar localStorage, elke seconde vanuit `tick()` | ook als er niets veranderde; plus een POST per ±15 s |
| `skills.js:6-7` | `trs.fx=id; render(); trs.fx=null` voor een oplichteffect | hele pagina opnieuw voor een CSS-animatie |
| `skills.js:15,53,62` | `onclick="${trGo(id)}"` met code in een string, tabs via `location.hash` | breekt onder de geplande CSP (`script-src-attr 'none'`, concept §8.3) |
| `skills.js:35,54` | breedte van de aftelbalk per seconde in `style` | balk springt per seconde; kan in CSS |
| overal | 435 `onclick="…"`, waarvan 310 de vorm `f(letterlijke waarden)`; 12 `oninput/onchange/onkeydown/onsubmit`; 57 keer `fmtClock(` in pagina's; 22 `setInterval` in 16 bestanden | zie §3.5 en §3.7 |

Goed en te houden: de templates zelf (leesbaar, volledig, met `esc`), `svg()`-iconen, de `cdLeft`/`fmtClock`-helpers en
het idee in `setHTML` om alleen bij een andere uitkomst te tekenen.

### 2.2 Concept 02-techniek §3

- **Goed**: één `S` plus `T`; acties met naam en `OW.actie` dat dubbel tikken tegenhoudt; vakken met een sleutelfunctie;
  bundelen in `requestAnimationFrame`; `OW.h` dat escapet; `innerHTML` alleen in `vak.js`; één klok die pauzeert; opslaan
  2 s na de laatste wijziging; geen `fitText` meer.
- **Zwak 1** (§3.3 `ververs`): een string gaat met `innerHTML` erin. Dat herhaalt het huidige probleem op vakniveau: elke
  getekende knop is een nieuwe knop. Moet morphen worden (§3.3 hieronder).
- **Zwak 2** (§3.3 aftellers): een aftelling als `{klok:true}`-vak met de resterende seconden in de sleutel tekent het hele
  vak elke seconde. Een rij van 12 trainingstegels is dan weer 12 KB per seconde. Aftellers horen los (§3.4).
- **Zwak 3**: geneste vakken. Tekent een buitenvak opnieuw, dan staan binnenvakken los van de DOM maar nog in de `Set`.
  Nodig: vakken die niet meer `isConnected` zijn opruimen, en buitenvakken laten binnenvakken met rust (`data-vak`).
- **Zwak 4**: wie roept `OW.vernieuw()` aan als oude code `S` direct wijzigt? Het concept rekent op acties, maar 2 MB code
  doet `S.cash-=x; render()`. Nodig: een automatische vernieuwing na elke gebeurtenis (§3.5) en `render()` als brug.
- **Zwak 5** (§3.2): `pointerdown` voor spelacties buiten minigames. Op een telefoon start een veeg om te scrollen dan een
  klus. Alleen in minigames `pointerdown`; op pagina's `click`.
- **Zwak 6**: geen pad voor de overgang. De test "sectie oud is leeg" is het doel, maar er staat niet hoe een pagina er
  tussentijds uitziet. §3.7 geeft vijf niveaus; niveau 0 kost niets en haalt al de grootste winst.
- **Zwak 7** (§3.7): "alleen als er iets veranderd is (`OW.rev`)" leunt op tellen. Vergeten tellen betekent niet opslaan.
  Veiliger: bij het opslaan de JSON vergelijken met de vorige verzonden JSON.

## 3. Aanbevelingen

### 3.1 Het model

`actie of gebeurtenis → S wijzigt → OW.na() → rev++ → (volgend frame) alle sleutels langs → alleen vakken met een andere
sleutel morphen → aftellers en wekkers bijwerken → bewaar.later()`. De klok doet per seconde alleen: aftelteksten zetten
en kijken of een wekker afgaat. Er draait niets dat de pagina opnieuw bouwt zonder dat er iets veranderde.

### 3.2 API (`klik/src/kern/vak.js`, `klok.js`, `actie.js`)

```js
OW.vak(el|naam, sleutel, teken)   // teken geeft string (wordt gemorpht) of Node; geeft opruimfunctie terug
OW.tekst(el|naam, f)              // textContent = f(); de tekst is zelf de sleutel
OW.lijst(el|naam, items, idVan, sleutel, teken) // één knoop per id (Map), volgorde met insertBefore
OW.na()                           // rev++, vernieuw in het volgende frame, bewaar.later(); idempotent per frame
OW.rev                            // telt wijzigingen (niet de kloktik)
OW.eens(fn)                       // afgeleide waarde, hooguit één keer per rev gerekend (ranglijst, kansen per klus)
OW.h`…${x}…` / OW.ruw(html)       // escapen; ruwe HTML alleen met ruw()
OW.tot(eind, vorm = 'klok')       // '<span data-tot="eind" data-vorm="klok">4:59</span>' en zet een wekker op eind
OW.cdBalk(begin, eind)            // 'style="animation-duration:…ms;animation-delay:-…ms"' voor <i class="cd">
OW.wekker(t)                      // OW.na() zodra OW.nu() >= t
OW.naTekenen(fn)                  // één keer na het volgende tekenen (flits, focus, scrollIntoView)
OW.actie(naam, fn)                // knop: data-actie="naam" data-arg="…"; één tegelijk per naam; daarna OW.na()
OW.pagina(id, { pad, titel, ui, bouw(root, p) })  // p.vak/p.tekst/p.lijst/p.actie/p.ui, alles weg bij verlaten
OW.oud(id, () => V.id(), { klok }) // brug: een oude stringpagina als één gemorpht vak (niveau 0)
```

Regels die een test afdwingt: sleuteldelen zijn getallen, strings of booleans (geen objecten: `[object Object]` als sleutel
is een stille fout); geld komt als `S.cash >= kosten` in een sleutel, nooit als bedrag als alleen de knop ervan afhangt;
een tekenfunctie leest geen layout; fouten in één vak worden gevangen en gemeld, de andere vakken tekenen door.
Budget: alle sleutels langs ≤ 1 ms (telefoon, CPU 4× trager), tekenen na een actie ≤ 8 ms voor een nieuwe pagina en
≤ 16 ms voor een `OW.oud`-pagina.

**Sleutelwacht** (alleen bij `OW_DEV=1`): elke 5 s per stringvak `teken()` opnieuw draaien en vergelijken met de laatst
getekende string. Anders bij gelijke sleutel: `console.warn('vak tegels: sleutel mist een afhankelijkheid')`. Dat vangt
de enige echte valkuil van dit model.

### 3.3 Morph (`klik/src/kern/morph.js`, ±100 regels, eigen code)

Eigen code in plaats van idiomorph: onze HTML is stabiel van vorm, lijsten krijgen `data-k`, en zo weten we precies wat er
gebeurt. Idiomorph (BSD, 3,3 KB gz) is de terugvaloptie als onze versie tekortschiet.

```js
function morph(el, html) { const t = document.createElement('template'); t.innerHTML = html; kinderen(el, t.content); }
function kinderen(a, b) {
  let x = a.firstChild;
  for (let y = b.firstChild, volg; y; y = volg) { volg = y.nextSibling;
    if (x && past(x, y)) { werkBij(x, y); x = x.nextSibling; continue; }
    const k = y.nodeType === 1 && y.getAttribute('data-k'), m = k && a.querySelector(`:scope > [data-k="${CSS.escape(k)}"]`);
    if (m) { a.insertBefore(m, x); werkBij(m, y); } else a.insertBefore(y, x);   // nieuw: uit de template verplaatst
  }
  while (x) { const v = x.nextSibling; a.removeChild(x); x = v; }
}
const past = (x, y) => x.nodeType === y.nodeType && x.nodeName === y.nodeName &&
  (x.nodeType !== 1 || x.getAttribute('data-k') === y.getAttribute('data-k'));
function werkBij(x, y) {
  if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
  attributen(x, y);                                  // gelijkzetten; value/checked niet op document.activeElement
  if (x.hasAttribute('data-vak') || x.hasAttribute('data-eigen')) return;  // binnenvak of zelf beheerd (canvas, invoer)
  kinderen(x, y);
}
```

### 3.4 Aftellers en balken zonder werk per seconde

- In templates: `OW.tot(S.cd['tr_'+id])` in plaats van `fmtClock(left)`. Na elk tekenen zoekt `vak.js` binnen dat vak
  `[data-tot]` en zet ze in één `Set`. De kloktik loopt die set langs: `textContent` alleen als de tekst anders is,
  losgekoppelde knopen eruit. 100 aftellers kosten ±0,2 ms.
- Resterende tijd met `Math.ceil`, en de klok tikt op hele seconden van `OW.nu()` (servertijd, niet de toestelklok). Dan
  staat de teller op 0:00 op het moment dat de wekker afgaat en het vak naar "klaar" wisselt; geen seconde "0:00 maar
  knop nog grijs".
- Balken: `<i class="cd" ${OW.cdBalk(begin, eind)}>` met `@keyframes cd { from { transform: scaleX(1) } to { transform:
  scaleX(0) } }`, `animation-timing-function: linear`, `transform-origin: left`. De browser animeert op de compositor.
- `{klok:true}`-vakken blijven alleen voor wat echt elke seconde anders getekend moet worden (verdenking in het casino).

### 3.5 Gebeurtenis-delegatie en de brug voor inline handlers

```js
for (const soort of ['click', 'input', 'change', 'submit', 'keydown'])
  document.addEventListener(soort, e => {
    const el = e.target.closest(soort === 'click' ? '[data-actie],[data-doe],[data-nav]' : `[data-doe-${soort}]`);
    if (el && !el.matches(':disabled,[aria-disabled="true"]')) voerUit(el, e, soort);
    if (soort !== 'keydown' || el) OW.na();          // ook na oude code die S zelf wijzigt
  });
```

- **Nieuw**: `data-actie="train" data-arg="${t.id}"` roept een geregistreerde actie aan.
- **Brug `data-doe`**: de 310 eenvoudige handlers krijgen alleen een andere attribuutnaam:
  `onclick="act.crime('${c.id}')"` wordt `data-doe="act.crime('${c.id}')"`. `voerUit` ontleedt dat met een kleine parser
  (`/^([\w$.]+)\((.*)\)$/`, argumenten alleen letterlijke strings, getallen, `true/false/null`), zoekt de functie op onder
  een vaste lijst namen (`act`, `trs`, `mSheet` …) en roept hem aan. Geen `eval`, dus het past onder `script-src-attr 'none'`.
  Codemod (Node-script, één keer): vervang `/onclick="([A-Za-z_$][\w$.]*\((?:[^"();]|\$\{[^}]*\})*\))"/g` door
  `data-doe="$1"`; de parser weigert bij het draaien alles wat geen letterlijke waarde is en meldt het aan `/api/fout`.
  Daarna een test die elke resterende `on[a-z]+="` noemt. De ±125 overige handlers (`location.hash=…`, meerdere
  statements, `this`, `event`) gaan met de hand: links worden `<a href data-nav>`, de rest een `p.actie`.
- `pointerdown` alleen in `MG`. Een knop die al bezig is, krijgt `aria-busy` en telt niet nog eens.
- `render()` uit oude code wordt `OW.na()`; `setHTML(el, html)` wordt `morph` als `el._h !== html`. De 22 losse
  `setInterval`s gaan naar `OW.klok.op(fn)` (stopt bij verborgen tabblad en tijdens een minigame).

### 3.6 Opslaan na wijziging

`OW.na()` roept `bewaar.later()` aan (2 s na de laatste, uiterlijk 10 s na de eerste, zoals het concept). Op het moment van
versturen: `const j = JSON.stringify(S); if (j === laatstVerstuurd && !journaal.length) return;`. Eén stringify per twee
seconden (±0,3 ms bij 48 KB) in plaats van elke seconde, en vergeten tellen kan niet. `localStorage` (`ow_klad`) alleen
op datzelfde moment en bij `visibilitychange` naar verborgen. Nooit tijdens `MG.bezig`.

### 3.7 Overzetten in vijf niveaus (strangler fig per pagina)

| Niveau | Wat | Werk per pagina | Effect |
|---|---|---|---|
| 0 ingepakt | `OW.oud('skills', V.skills, {klok:true})`: hele pagina is één gemorpht vak, sleutel `[rev, seconde]` | 1 regel, alle 40 pagina's op één dag | geen verloren klikken, focus blijft, menu/balk/zijbalk tekenen niet meer per seconde |
| 1 aftellers | `fmtClock(x-now())` → `OW.tot(x)`, balkbreedte → `OW.cdBalk`, dan `klok:false` | 15 tot 30 min (grep `fmtClock(`, `fmtTime(`, `-now()`) | pagina tekent alleen na een actie of wekker |
| 2 handlers | codemod `data-doe`, rest met de hand | 10 tot 60 min | strenge CSP mogelijk |
| 3 vakken | pagina in vakken met eigen sleutels, `OW.h`, `p.actie`, `p.ui` in plaats van globals als `trs` | 2 tot 8 uur | tekent alleen wat verandert; telt niet meer als "oud" |
| 4 nieuw ontwerp | volgens het UI-ontwerp | apart | |

Regels: elke pagina is na week 1 van de schil minstens niveau 0; nieuwe code alleen op niveau 3; niveau 1 en 2 vóór de
lancering voor alle pagina's die blijven (CSP); `bundels.json` sectie `oud` telt pagina's onder niveau 3.

### 3.8 Uitgewerkt voorbeeld: Training op niveau 3

Niveau 0 is één regel: `OW.oud('skills', () => V.skills(), { klok: true });`. Niveau 3 (alleen het trainingsdeel; de
ontspanningstegels gaan op dezelfde manier met `RELAX` en `rx_`):

```js
(function () { 'use strict';
const { h, ruw, tot, cdBalk } = OW;
function staat(t) {                                  // alles wat een tegel nodig heeft, zonder resterende seconden
  const l = S.skills[t.id] || 0, eind = S.cd['tr_' + t.id] || 0, wacht = eind > OW.nu(), kosten = trainCost(t, l);
  const slot = rankIdx(S.xp) < (t.r || 0), max = l >= TRAIN_MAX, cel = inJail(), genoeg = S.cash >= kosten;
  return { l, eind: wacht ? eind : 0, kosten, slot, max, cel, genoeg, klaar: !slot && !max && !wacht && !cel && genoeg };
}
const sleutel = t => { const s = staat(t); return [s.l, s.eind, s.slot, s.max, s.cel, s.genoeg]; };
function tegel(t) {
  const s = staat(t), duur = t.cd * 60000 * waitK();
  const cls = s.slot ? 's-lock' : s.max ? 's-max' : s.cel ? 's-wait' : s.eind ? 's-cd' : s.genoeg ? 's-ready' : 's-poor';
  const prijs = s.slot ? h`Vanaf ${RANKS[t.r][0]}` : s.max ? 'Max level' : s.cel ? 'Je zit vast' : s.eind ? tot(s.eind) : fmt(s.kosten);
  return h`<div class="tq ${cls}" data-k="${t.id}" style="--c:${t.col}">
    <button class="tq-go" data-actie="train" data-arg="${t.id}" ${s.klaar ? '' : 'disabled'}>
      <span class="tq-r">${ruw(trRing(s.l, t.col))}<b>${s.l}</b></span><span class="tq-n">${t.n}</span>
      <span class="tq-p">${prijs}</span></button>
    <button class="tq-i" data-actie="uitleg" data-arg="${t.id}" aria-label="Uitleg ${t.n}">${ruw(TQ_I)}</button>
    ${s.eind ? ruw(`<i class="cd" ${cdBalk(s.eind - duur, s.eind)}></i>`) : ''}</div>`;
}
OW.pagina('training', {
  pad: ['/game/training', '/game/ontspannen'], titel: 'Training en ontspannen',
  ui: pad => ({ tab: pad.endsWith('ontspannen') ? 'relax' : 'train' }),
  bouw(root, p) {
    p.vak(root, () => p.ui.tab, () => h`<div class="tr-page m-${p.ui.tab}"><h1>Training en ontspannen</h1>
      <div class="tr-modes" data-vak="modes"></div>
      <section class="card hud tr-hero"><div class="tr-h-l"><span class="label">Jouw skills</span>
        <div class="tr-h-big"><b data-vak="totaal"></b><span>/ ${TRAININGS.length * TRAIN_MAX} levels</span></div>
        <p data-vak="klaar"></p></div><div class="tr-tiles" data-vak="tegels"></div></section>
      <div class="tr-grid" data-vak="kaarten"></div></div>`);
    p.vak('modes', () => [p.ui.tab, OW.eens(aantalKlaar)], () => modesHtml(p.ui.tab, OW.eens(aantalKlaar)));
    p.tekst('totaal', () => TRAININGS.reduce((a, t) => a + (S.skills[t.id] || 0), 0));
    p.tekst('klaar', () => { const n = OW.eens(aantalKlaar); return n ? `${n} klaar om te trainen` : 'Geen training klaar'; });
    p.lijst('tegels', () => TRAININGS, t => t.id, sleutel, tegel);
    p.lijst('kaarten', () => TRAININGS, t => t.id, sleutel, kaart);  // kaart() is trainCard() met OW.h, tot en cdBalk
    p.actie('train', async id => {
      const voor = S.skills[id] || 0; await act.trainSession(id);   // spelregel blijft voorlopig in actions.js
      if ((S.skills[id] || 0) > voor) OW.naTekenen(() => p.el(`[data-k="${id}"]`)?.animate(
        [{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 450, easing: 'ease-out' }));
    });
    p.actie('uitleg', id => p.el(`.tr-card[data-k="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    p.actie('tab', tab => OW.ga(tab === 'relax' ? '/game/ontspannen' : '/game/training'));
  }
});
const aantalKlaar = () => TRAININGS.filter(t => staat(t).klaar).length;
})();
```

Wat er nu gebeurt: na een training verandert de sleutel van één tegel en één kaart, en de twee tellers. Die vier morphen,
de rest blijft staan. Per seconde zet de klok alleen de tekst van de lopende aftellers; de balken lopen in CSS. Loopt een
wachttijd af, dan gaat de wekker, verandert `s.eind` naar 0 en wordt die ene tegel "klaar". Geld erbij uit een andere bron
(zaak betaalt uit) raakt alleen tegels waarvan `genoeg` omslaat. Het oplichten is een Web Animation: morph raakt het
niet en er is geen tweede tekenbeurt voor nodig. Tabwissel is een echte route, geen `location.hash`.

### 3.9 Testen

In `tests/speel/` (Playwright, want morph en focus hebben een echte DOM nodig; geen nieuwe afhankelijkheid): morph houdt
een knop met focus vast; een klik tussen `pointerdown` en `click` komt aan terwijl hetzelfde vak hertekent; sleutelwacht
meldt een opzettelijk vergeten afhankelijkheid; 60 s stil scherm op Training geeft 0 `innerHTML`-schrijfacties
(teller in `vak.js`) en ≤ 60 tekstwijzigingen; de JSON-vergelijking slaat niets op als er niets veranderde.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: het interval in `main.js:64-76` en de lijst van 13 pagina's; `setHTML` met `el._h` en `vw._h=null`;
`fitText`, `FIT_AUTO`, de MutationObserver en de resize-luisteraar (CSS `clamp()` met `cqi`; waar dat niet lukt één meting
per vak, eerst lezen en dan schrijven); `userBusy`, `_touching`, `_mouse`; `save()` per tik; `trs.fx`-flitsen via `render()`;
tabs via `location.hash`; de 22 losse `setInterval`s; alle `typeof x==='function'`-controles zodra de bundel vastligt.

**Blijven**: de templatefuncties zelf (dat is de 1,2 MB inhoud en die wordt hergebruikt, niet herschreven); `esc` (wordt
`OW.h`); `svg()` en de iconen; CSS-klassen; `cdLeft` en `fmtClock` als helpers voor `OW.tot`; het principe "alleen tekenen
als de uitkomst anders is".

## 5. Vijf beslispunten

1. **Morphen als standaard voor stringvakken** (eigen `morph.js`, idiomorph als terugval). Advies: ja.
   Risico als we het niet doen: `innerHTML` per vak houdt verloren klikken, focusverlies en springende scroll in stand, en
   de lapmiddelen (`userBusy`) komen terug.
2. **Aftellers via `data-tot` plus wekkers, balken in CSS**, `klok:true` alleen als uitzondering. Advies: ja.
   Risico: per-seconde-hertekenen komt via de achterdeur terug; het budget "kloktik ≤ 2 ms" haalt Training dan niet.
3. **Brug `data-doe` met codemod voor de 310 eenvoudige handlers**, in de eerste week van de schil. Advies: ja.
   Risico: met `script-src-attr 'none'` werkt geen enkele oude knop meer; dan moet óf de CSP open (XSS-risico) óf alles
   in één keer met de hand om (weken werk vóór er iets speelbaar is).
4. **`click` op pagina's, `pointerdown` alleen in minigames**, en `OW.na()` automatisch na elke gebeurtenis. Advies: ja.
   Risico: klussen die starten bij het begin van een veeg; en schermen die niet bijwerken omdat oude code `S` wijzigde
   zonder actie.
5. **Overzetten in niveaus 0 tot 3**, alle pagina's op niveau 0 op dag één, niveau 3 alleen voor pagina's die het
   UI-ontwerp houdt, nieuwe code alleen op niveau 3. Advies: ja.
   Risico: een herschrijving in één keer die de lancering weken ophoudt, of een overgang die nooit af komt omdat
   er geen meetbaar tussendoel is.
