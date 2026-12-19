/* mg/mg-stijl.js (M1-09 afwerkronde, bouw/STIJL.md §3, ontwerp 03 §2): de stijl van de overlay en de kleuren voor het doek.
 *
 *   MG.stijl()          zet de stijl van de minigame-overlay één keer in de pagina (bij het openen, nooit in de lus). De
 *                       bundel mg heeft geen eigen css-link; daarom een <style> met de nonce van de pagina (CSP), met als
 *                       terugval een constructable stylesheet. Alleen tokens uit css/02-tokens.css, geen eigen kleur.
 *   MG.kleur(naam)      de waarde van een token in het thema Nacht, ook als de speler Dag heeft: het doek is altijd een
 *                       nachtbeeld. Eén keer gelezen per spel (MG.kleur.lees() bij het openen); daarna uit een tabel.
 *   MG.kleuren()        alle gelezen waarden als object {bg, bgDiep, vlak, vlak2, vlak3, lijn, lijnSterk, tekst, tekst2, messing,
 *                       messingLicht, messingDiep, opMessing, geld, gezocht, letOp, energie, fKop, fTekst}
 *
 * Klassen (zie het overleg minigames): mg-overlay, mg-balk, mg-titel, mg-hud, mg-balkknop, mg-veld, mg-doek, mg-ring,
 * mg-flits, mg-melding, mg-scherm, mg-paneel, mg-knop, mg-knop--hoofd, mg-aftel, mg-eind…
 */
// tekst-check: uitzondering-bestand streepje css-eigenschappen en namen van tokens (--bg-diep, min-height), geen spelerstekst
// tekst-check: uitzondering-bestand minteken css-waarden (translate(-50%), -6px), geen spelerstekst
// tekst-check: uitzondering-bestand aanhalingsteken de stylesheet is css, geen spelerstekst
// tekst-check: uitzondering-bestand plaatshouder de stylesheet is css, geen spelerstekst
// tekst-check: uitzondering-bestand puntkomma de stylesheet is css, geen spelerstekst
// tekst-check: uitzondering-bestand spatie de stylesheet is css, geen spelerstekst

(function (w) {
  'use strict';
  const MG = w.MG = w.MG || {};
  const doc = w.document;

  const CSS = `
.mg-overlay{position:fixed;inset:0;z-index:var(--stapel-spel,90);display:flex;flex-direction:column;background:var(--bg);color:var(--tekst);
  font:var(--t-m)/var(--l-m) var(--f-tekst);-webkit-tap-highlight-color:transparent}
.mg-overlay:focus{outline:none}
.mg-balk{position:relative;display:flex;align-items:center;gap:var(--s-2);padding:var(--s-2) var(--s-4);min-height:var(--hud-h);
  box-sizing:border-box;background:var(--bg-diep);border-bottom:var(--rand) solid var(--lijn-sterk);box-shadow:var(--schaduw-1)}
.mg-titel{margin:0;flex:1 1 auto;min-width:0;font:var(--g-kop) var(--t-2xl)/1 var(--f-kop);text-transform:uppercase;letter-spacing:.02em;color:var(--tekst);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.01em}
.mg-hud{flex:0 0 auto;padding:2px var(--s-3);border-radius:var(--r-rond);background:var(--vlak-3);color:var(--tekst);
  font:var(--g-half) var(--t-s)/var(--l-s) var(--f-tekst);font-variant-numeric:tabular-nums;white-space:nowrap}
.mg-hud:empty{display:none}
.mg-hud__kort{display:none}
/* smal (slotblik S3): de titel blijft heel; rondeteller kort, titel kleiner en zo nodig over twee regels */
@media (max-width:479px){
  .mg-hud__kort{display:inline}
  .mg-hud__lang{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .mg-titel{font-size:var(--t-xl);line-height:1;white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:normal;hyphens:none;min-width:min-content}
  /* de titel gaat voor: een lange stand ("Meekijken", "Onthouden") wordt dan korter, de titel nooit */
  .mg-hud{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
}
@media (max-width:359px){.mg-titel{font-size:var(--t-l)}}
.mg-balkknop{flex:0 0 auto;min-width:var(--raak);min-height:var(--raak);padding:0 var(--s-3);border-radius:var(--r-s);
  border:var(--rand) solid var(--lijn-invoer);background:var(--vlak-2);color:var(--tekst);font:var(--g-half) var(--t-s)/1 var(--f-tekst);
  display:inline-flex;align-items:center;justify-content:center;gap:var(--s-1);cursor:pointer}
.mg-balkknop .ico{inline-size:var(--ico-m);block-size:var(--ico-m)}
.mg-balkknop[aria-pressed="false"]{color:var(--tekst-3)}
.mg-balkknop:focus-visible,.mg-knop:focus-visible{outline:none;box-shadow:var(--focus)}
.mg-veld{position:relative;flex:1 1 auto;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;
  -webkit-touch-callout:none;background:var(--bg-diep)}
.mg-ring{position:absolute;left:0;top:0;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;
  border:4px solid var(--messing-licht);box-shadow:0 0 0 2px var(--bg-diep);opacity:0;pointer-events:none;will-change:transform,opacity}
.mg-flits{position:absolute;inset:0;pointer-events:none;opacity:0;background:var(--geld);mix-blend-mode:screen;will-change:opacity}
.mg-flits[data-soort="mis"]{background:var(--gezocht);mix-blend-mode:normal}
.mg-melding{position:absolute;left:50%;bottom:14%;margin:0;padding:var(--s-2) var(--s-6);border-radius:var(--r-rond);
  transform:translateX(-50%);white-space:nowrap;pointer-events:none;will-change:transform,opacity;
  font:var(--g-kop) var(--t-2xl)/var(--l-2xl) var(--f-kop);text-transform:uppercase;letter-spacing:.02em;color:var(--bg-diep);background:var(--messing);
  box-shadow:var(--schaduw-2)}
.mg-melding:empty{display:none}
.mg-melding[data-soort="precies"],.mg-melding[data-soort="raak"]{background:var(--geld);color:var(--bg-diep)}
.mg-melding[data-soort="vroeg"],.mg-melding[data-soort="laat"],.mg-melding[data-soort="tijd"],.mg-melding[data-soort="fout"]{background:var(--gezocht);color:var(--bg-diep)}
.mg-melding[data-soort="wacht"]{background:var(--vlak-3);color:var(--tekst)}
.mg-scherm{position:absolute;inset:var(--hud-h) 0 0 0;display:flex;align-items:center;justify-content:center;padding:var(--s-4);pointer-events:none}
.mg-scherm[hidden]{display:none}
.mg-scherm--eind{background:var(--sluier)}
.mg-paneel{max-width:420px;width:100%;box-sizing:border-box;padding:var(--s-5);border-radius:var(--r-l);pointer-events:auto;
  background:var(--vlak);color:var(--tekst);border:var(--rand) solid var(--lijn-sterk);box-shadow:var(--schaduw-3),var(--rand-licht);
  display:flex;flex-direction:column;gap:var(--s-3)}
.mg-paneel h3{margin:0;font:var(--g-kop) var(--t-2xl)/1.1 var(--f-kop);text-transform:uppercase;letter-spacing:.02em;color:var(--tekst)}
.mg-paneel p{margin:0}
.mg-paneel ul{margin:0;padding-left:18px;color:var(--tekst-2)}
.mg-paneel strong{color:var(--tekst)}
.mg-paneel--leeg{background:transparent;border:0;box-shadow:none}
.mg-uitleg{font-size:var(--t-l);line-height:var(--l-l)}
.mg-zacht{color:var(--tekst-2)}
.mg-rij{display:flex;gap:var(--s-3);flex-wrap:wrap}
.mg-knop{min-height:var(--raak);min-width:var(--raak);padding:0 18px;border-radius:var(--r-m);font:var(--g-normaal) var(--t-m)/1 var(--f-tekst);
  cursor:pointer;border:var(--rand) solid var(--lijn-invoer);background:var(--vlak-2);color:var(--tekst)}
.mg-knop--hoofd{flex:1 1 auto;border-color:var(--messing);background:var(--messing);color:var(--op-messing);font-weight:var(--g-kop);font-family:var(--f-sub);text-transform:uppercase;letter-spacing:.06em;
  min-height:52px;font-size:var(--t-l)}
.mg-knop:disabled{opacity:.55;cursor:default}
.mg-aftel{margin:0;text-align:center;font:var(--g-kop) 96px/1 var(--f-kop);color:var(--messing-licht);
  text-shadow:0 4px 0 var(--bg-diep),0 0 24px var(--bg-diep)}
.mg-eind{gap:var(--s-4);text-align:center;overflow:hidden}
.mg-eind__kop{display:flex;align-items:center;gap:var(--s-4);text-align:left}
.mg-eind__wie{flex:0 0 auto;width:96px;height:132px;display:block;transform-origin:50% 100%}
.mg-eind__score{flex:1 1 auto;min-width:0}
.mg-eind__titel{font:var(--g-kop) var(--t-2xl)/1.1 var(--f-kop);text-transform:uppercase;letter-spacing:.02em;color:var(--tekst)}
.mg-eind__getal{font:var(--g-half) var(--t-4xl)/var(--l-4xl) var(--f-tekst);color:var(--messing);font-variant-numeric:tabular-nums}
.mg-eind__getal small{font:var(--g-normaal) var(--t-m)/1 var(--f-tekst);color:var(--tekst-2);margin-left:var(--s-1)}
.mg-eind--goed .mg-eind__getal{color:var(--geld)}
.mg-eind__pips{display:flex;gap:6px;flex-wrap:wrap}
.mg-eind__pip{width:22px;height:22px;border-radius:6px;background:var(--vlak-3);display:grid;place-items:center;
  font:var(--g-kop) 13px/1 var(--f-tekst);color:var(--bg-diep)}
.mg-eind__pip[data-soort="raak"]{background:var(--geld)}
.mg-eind__pip[data-soort="precies"]{background:radial-gradient(var(--bg-diep) 0 3px,var(--geld) 3.5px)}
.mg-eind__pip[data-soort="mis"]{background:var(--gezocht)}
.mg-eind__buit{min-height:var(--l-2xl);font:var(--g-half) var(--t-2xl)/var(--l-2xl) var(--f-tekst);color:var(--geld);font-variant-numeric:tabular-nums}
.mg-eind__buit:empty{display:none}
.mg-eind__buit[data-soort="mis"]{color:var(--gezocht)}
.mg-eind > p{color:var(--tekst-2);text-align:left}
@media (min-width:700px){.mg-titel{font-size:var(--t-2xl);line-height:var(--l-2xl)}}
`;

  let gezet = false;
  MG.stijl = function () {
    if (gezet || !doc) return;
    gezet = true;
    try {
      const bron = doc.querySelector('style[nonce],script[nonce]');
      const nonce = bron ? (bron.nonce || bron.getAttribute('nonce') || '') : '';
      const s = doc.createElement('style');
      if (nonce) s.nonce = nonce;
      s.id = 'mg-stijl';
      s.textContent = CSS;
      doc.head.append(s);
      // geweigerd door de CSP (geen nonce te vinden): dan een constructable stylesheet
      if (!s.sheet || !s.sheet.cssRules || !s.sheet.cssRules.length) {
        if (typeof w.CSSStyleSheet === 'function' && 'adoptedStyleSheets' in doc) {
          const blad = new w.CSSStyleSheet();
          blad.replaceSync(CSS);
          doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, blad];
        }
      }
    } catch (e) { /* zonder stijl blijft het spel speelbaar */ }
  };
  MG.stijl.css = CSS;

  // ---------------------------------------------------------------- tokens in Nacht, voor het doek
  const NAMEN = { bg: '--bg', bgDiep: '--bg-diep', vlak: '--vlak', vlak2: '--vlak-2', vlak3: '--vlak-3', lijn: '--lijn',
    lijnSterk: '--lijn-sterk', lijnInvoer: '--lijn-invoer', tekst: '--tekst', tekst2: '--tekst-2', tekst3: '--tekst-3', messing: '--messing',
    messingLicht: '--messing-licht', messingDiep: '--messing-diep', opMessing: '--op-messing', geld: '--geld', gezocht: '--gezocht',
    letOp: '--let-op', energie: '--energie', zwart: '--zwart', fKop: '--f-kop', fTekst: '--f-tekst',
    sluier: '--sluier', schaduw1: '--schaduw-1', schaduw2: '--schaduw-2', schaduw3: '--schaduw-3', randLicht: '--rand-licht',
    focusKleur: '--focus-kleur', messingTekst: '--messing-tekst', messingLijn: '--messing-lijn' };
  let tabel = null;
  function lees() {
    const uit = {};
    try {
      const root = doc.documentElement;
      const dag = root.getAttribute('data-thema');
      if (dag) root.removeAttribute('data-thema');       // synchroon: er wordt tussendoor niets geschilderd
      const cs = w.getComputedStyle(root);
      for (const k in NAMEN) uit[k] = (cs.getPropertyValue(NAMEN[k]) || '').trim();
      if (dag) root.setAttribute('data-thema', dag);
    } catch (e) { /* geen document: lege waarden */ }
    if (!uit.fTekst) uit.fTekst = 'system-ui, sans-serif';
    if (!uit.fKop) uit.fKop = 'Georgia, serif';
    tabel = uit;
    return uit;
  }
  MG.kleur = naam => (tabel || lees())[naam] || '';
  // De overlay is altijd een nachtbeeld, net als het doek: in thema Dag krijgt de overlay de nachtwaarden van dezelfde
  // tokens (uit 02-tokens.css gelezen, niet overgetikt). In Nacht verandert er niets.
  MG.kleur.nacht = function (el) {
    if (!el || doc.documentElement.getAttribute('data-thema') !== 'dag') return false;
    const t = tabel || lees();
    for (const k in NAMEN) if (t[k] && k !== 'fKop' && k !== 'fTekst') el.style.setProperty(NAMEN[k], t[k]);
    el.style.colorScheme = 'dark';
    return true;
  };
  MG.kleur.lees = lees;
  MG.kleuren = () => Object.assign({}, tabel || lees());
})(globalThis);
