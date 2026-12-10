#!/usr/bin/env node
// Controleert de teksten van de site (BOUWPLAN M5-01, ontwerp 08 §12, uit 08-teksten/site-check.voorstel.js).
// Dezelfde regels als het spel: gedeeld/teksten/regels.js (scripts/tekst-check.js gebruikt ze ook).
//
// Wat het leest
//   standaard        gedeeld/site/: elke tekst uit teksten/*.js (via teksten.js), elke vraag uit hulp-data.js en elke
//                    waarde uit feiten.js. Plaatshouders mogen; ze moeten wel bestaan (feit, open punt of vrije waarde).
//   --html <bestand> een gerenderde pagina (zichtbare tekst, <title>, beschrijving, og:title, alt, aria-label): elke
//                    plaatshouder of [[...]] is dan een fout. Mag vaker.
//   --url <adres>    idem, maar haalt de pagina op (alleen lokaal, bijvoorbeeld http://127.0.0.1:3101/). Mag vaker.
//
// Opties: --streng (ook waarschuwingen geven foutcode 1), --stil (alleen de telling), --tekst (alle teksten als platte
//         tekst met de feiten ingevuld, om hardop te lezen; geen controle), --woorden <OpenTaal-lijst> (spelling).
//
// Fout = de bouw stopt. Waarschuwing ('let op') moet ook naar nul. Uitzonderingen alleen met reden, in
// gedeeld/teksten/regels.js (UITZONDERINGEN).
//
// Als module: { controleerBron(), controleerHtml(html, waar), tekstUitHtml(html), draai(argv) }.

'use strict';
const fs = require('fs');
const path = require('path');
const R = require('../gedeeld/teksten/regels.js');
const T = require('../gedeeld/site/teksten.js');
const F = require('../gedeeld/site/feiten.js');
const H = require('../gedeeld/site/hulp-data.js');

// pagina’s waar de juridische vorm geldt (puntkomma in lijsten, “abonnement”) en waar een korte beschrijving mag
const JURIDISCH = new Set(['spelregels', 'privacy', 'voorwaarden', 'cookies']);
const KORT_MAG = new Set(['spelregels', 'privacy', 'voorwaarden', 'cookies', 'account', 'fouten']);
// vrije waarden meten we met een voorbeeld zo lang als het echt wordt (uit het voorstel)
const VOORBEELD = { spel: 'Blackjack', korte_uitleg: 'hoe je delen en verdubbelen gebruikt', rtp: '99,4', familie: 'De Nieuwe Garde', naam: 'Sjaak_de_Vos' };

let FEITEN = null;
const feitenNu = () => (FEITEN = FEITEN || F.feiten());
// meet: plaatshouders vervangen door hun echte waarde (feit) of een voorbeeld (vrij, open)
const meet = s => String(s).replace(/\{([a-z_][a-z0-9_]*)\}/g, (m, k) => feitenNu()[k] || VOORBEELD[k] || '12');

// ---------- spelling (optioneel, zelfde werkwijze als tekst-check) ----------

function maakSpelling(pad) {
  if (!pad || !fs.existsSync(pad)) return null;
  const woorden = new Set();
  const voeg = w => { if (w) { woorden.add(w); woorden.add(w.toLowerCase()); } };
  for (const w of fs.readFileSync(pad, 'utf8').split('\n')) voeg(w.trim());
  for (const w of R.EIGEN_WOORDEN) voeg(w);
  const kent = w => woorden.has(w) || woorden.has(w.toLowerCase());
  const samen = (w, d = 0) => {
    if (d > 2) return false;
    const l = w.toLowerCase();
    for (let i = 3; i <= l.length - 3; i++) {
      const a = l.slice(0, i), b = l.slice(i);
      const ok = kent(a) || (/s$/.test(a) && kent(a.slice(0, -1))) || (/en$/.test(a) && kent(a.slice(0, -2))) || (/e$/.test(a) && kent(a.slice(0, -1)));
      if (ok && (kent(b) || samen(b, d + 1))) return true;
    }
    return false;
  };
  return tekst => {
    const vond = [];
    for (const ruw of tekst.match(/[A-Za-zÀ-ÿ’'][A-Za-zÀ-ÿ’'.\-_]*[A-Za-zÀ-ÿ]|[A-Za-zÀ-ÿ]/g) || []) {
      const w = ruw.replace(/’/g, '\'').replace(/\.$/, '');
      if (w.length < 3 || w === 'X' || /\d/.test(w) || kent(w) || R.EIGEN_WOORDEN.includes(ruw)) continue;
      if (w.includes('-') && w.split('-').every(d => !d || kent(d) || samen(d))) continue;
      if (/'s$/.test(w) && kent(w.slice(0, -2))) continue;
      if (samen(w)) continue;
      vond.push({ regel: 'spelling', soort: 'let op', stuk: w, hint: 'niet in OpenTaal en niet in EIGEN_WOORDEN' });
    }
    return vond;
  };
}

// ---------- de bronteksten in gedeeld/site ----------

function ctxVoor(item) {
  const ctx = { soort: 'site', meet };
  if (item.soort === 'titel') ctx.titel = true;
  if (item.soort === 'beschrijving') ctx.beschrijving = true;
  if (item.soort === 'kop') ctx.kop = true;
  if (item.soort === 'knop') ctx.knop = true;
  if (item.soort === 'lijst' || /^\s*(\d+\.|-)\s/.test(item.tekst)) ctx.lijst = true;
  if (JURIDISCH.has(item.pagina)) ctx.juridisch = true;
  if (KORT_MAG.has(item.pagina)) ctx.kortMag = true;
  if (/afrekenen|betaal/.test(item.pad)) ctx.betalen = true;
  return ctx;
}

function controleerBron(opt) {
  opt = opt || {};
  const vondsten = [];
  const voeg = (waar, lijst) => { for (const v of lijst) vondsten.push(Object.assign({ waar }, v)); };
  const fout = (waar, regel, stuk, hint) => vondsten.push({ waar, regel, soort: 'fout', stuk, hint });
  const items = T.alle();
  let teksten = 0;
  const perPagina = {};

  // de teksten naast een knop (zelfde blok): de vraag boven [Ja] [Nee] mag een uitzondering dragen
  const ouder = pad => pad.replace(/\.[^.]+(\.\d+)?$/, '');
  const naast = {};
  for (const item of items) (naast[ouder(item.pad)] = naast[ouder(item.pad)] || []).push(item.tekst);

  const een = (item, waar) => {
    teksten++;
    const ruw = item.tekst;
    const omgeving = (naast[ouder(item.pad)] || []).join('\n');
    // plaatshouders moeten bestaan
    for (const k of F.plaatshouders(ruw)) if (!F.soortVan(k)) fout(waar, 'plaatshouder', `{${k}}`, 'onbekende plaatshouder: niet in feiten.js (feit, OPEN of VRIJ)');
    // Twee keer: met plaatshouders (zo staat het in de bron, en zo kennen de uitzonderingen het) en met de feiten ingevuld
    // (zo leest de speler het). Een fout uit een van beide telt; een drieslag alleen als hij in beide vormen staat, want
    // een plaatshouder telt als één woord en een ingevuld feit kan langer zijn.
    const bronVlak = T.alsTekst(ruw);
    const vlak = T.alsTekst(ruw.replace(/\{([a-z_][a-z0-9_]*)\}/g, (m, k) => feitenNu()[k] || m));
    const ctx = ctxVoor(item);
    // een knop in een regel ([Ophalen]) alleen op de knopregel
    for (const k of ruw.matchAll(/\[([^\]\[]+)\](?!\()/g)) voeg(waar, R.controleer(k[1], { soort: 'site', knop: true, omgeving }).filter(v => v.regel === 'knop'));
    const a = R.controleer(bronVlak, ctx), b = R.controleer(vlak, ctx);
    const inA = new Set(a.map(v => v.regel)), inB = new Set(b.map(v => v.regel));
    voeg(waar, a.filter(v => v.regel !== 'drieslag' || inB.has('drieslag')));
    voeg(waar, b.filter(v => !inA.has(v.regel) && v.regel !== 'drieslag'));
    if (opt.spelling && item.soort !== 'knop') voeg(waar, opt.spelling(vlak.replace(/\{[a-z_][a-z0-9_]*\}/g, 'X')));
    if (!T.isTabelCel(item.pad)) (perPagina[item.pagina] = perPagina[item.pagina] || []).push(vlak);
  };

  for (const item of items) een(item, `${item.bestand} ${item.pad}`);

  // hulpvragen: vraag eindigt op een vraagteken, 57 vragen in acht groepen, ids uniek
  const ids = new Set();
  for (const v of H.VRAGEN) {
    const waar = `gedeeld/site/hulp-data.js ${v.id}`;
    if (ids.has(v.id)) fout(waar, 'plaatshouder', v.id, 'id dubbel');
    ids.add(v.id);
    if (!/\?$/.test(v.vraag)) fout(waar, 'kop', v.vraag, 'een vraag eindigt op een vraagteken (08 §5.2)');
    if (!H.GROEPEN.some(g => g.id === v.groep)) fout(waar, 'plaatshouder', v.groep, 'onbekende groep');
    een({ pagina: 'hulp', pad: `hulp.${v.id}.vraag`, tekst: v.vraag, soort: 'kop' }, waar);
    een({ pagina: 'hulp', pad: `hulp.${v.id}.antwoord`, tekst: v.antwoord, soort: 'tekst' }, waar);
    for (const o of v.ook) if (typeof o !== 'string' || !o.trim()) fout(waar, 'plaatshouder', String(o), 'ook: lege term');
  }
  if (H.VRAGEN.length !== 57) fout('gedeeld/site/hulp-data.js', 'plaatshouder', `${H.VRAGEN.length} vragen`, 'FEITEN §9: 57 hulpvragen');
  if (H.GROEPEN.length !== 8) fout('gedeeld/site/hulp-data.js', 'plaatshouder', `${H.GROEPEN.length} groepen`, 'FEITEN §9: acht groepen');
  for (const id of H.VOORPAGINA) if (!ids.has(id)) fout('gedeeld/site/hulp-data.js VOORPAGINA', 'plaatshouder', id, 'vraag bestaat niet');

  // feiten: elke waarde is zelf een tekst voor de speler
  let f;
  try { f = F.feiten(); } catch (e) { fout('gedeeld/site/feiten.js', 'plaatshouder', e.message, 'feit zonder waarde'); f = {}; }
  for (const [k, w] of Object.entries(f)) { teksten++; voeg(`gedeeld/site/feiten.js ${k}`, R.controleer(w, { soort: 'site', gerenderd: true })); }

  for (const [naam, lijst] of Object.entries(perPagina)) voeg(`gedeeld/site/teksten ${naam}`, R.controleerPagina(lijst, { soort: 'site' }));
  voeg('gedeeld/teksten/regels.js UITZONDERINGEN', R.controleerUitzonderingen());
  return { teksten, vondsten };
}

// ---------- gerenderde html ----------

const ent = s => s.replace(/&nbsp;/g, R.NBSP).replace(/&#39;/g, '’').replace(/&quot;/g, '“').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// Haalt uit html: losse tekststukken (per blokelement), titel, beschrijving, og:title, alt, aria-label.
function tekstUitHtml(html) {
  const uit = [];
  const titel = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1];
  if (titel) uit.push({ tekst: ent(titel), soort: 'titel' });
  for (const m of html.matchAll(/<meta\s+(?:name|property)="(description|og:title|og:description|og:image:alt)"\s+content="([^"]*)"/g)) {
    uit.push({ tekst: ent(m[2]), soort: m[1] === 'description' ? 'beschrijving' : m[1] === 'og:title' ? 'titel' : 'tekst' });
  }
  const lijf = (html.match(/<body[^>]*>([\s\S]*)<\/body>/) || [, html])[1]
    .replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<svg[\s\S]*?<\/svg>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  for (const m of lijf.matchAll(/\b(alt|aria-label|title|placeholder)="([^"]+)"/g)) uit.push({ tekst: ent(m[2]), soort: 'tekst' });
  for (const m of lijf.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/g)) uit.push({ tekst: ent(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(), soort: 'kop' });
  // blokken: elke tekst tussen blokelementen
  const vlak = lijf.replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/g, '\n')
    .replace(/<\/?(p|div|li|ul|ol|nav|header|footer|main|section|article|aside|details|summary|table|tr|td|th|br|form|label|button|a|figure|figcaption|dl|dt|dd)\b[^>]*>/g, '\n')
    .replace(/<[^>]+>/g, '');
  for (const r of ent(vlak).split('\n')) { const t = r.replace(/[ \t]+/g, ' ').trim(); if (t) uit.push({ tekst: t, soort: 'tekst' }); }
  return uit;
}

function controleerHtml(html, waar, opt) {
  opt = opt || {};
  const vondsten = [];
  const stukken = tekstUitHtml(html);
  const lopend = [];
  for (const s of stukken) {
    const ctx = { soort: 'site', gerenderd: true, kortMag: !!opt.kortMag, juridisch: !!opt.juridisch };
    if (s.soort === 'titel') ctx.titel = true;
    if (s.soort === 'beschrijving') ctx.beschrijving = true;
    if (s.soort === 'kop') ctx.kop = true;
    for (const v of R.controleer(s.tekst, ctx)) vondsten.push(Object.assign({ waar }, v));
    if (/\{[a-z_][a-z0-9_]*\}/.test(s.tekst)) vondsten.push({ waar, regel: 'plaatshouder', soort: 'fout', stuk: s.tekst.slice(0, 90), hint: 'plaatshouder niet ingevuld' });
    if (opt.spelling) for (const v of opt.spelling(s.tekst)) vondsten.push(Object.assign({ waar }, v));
    if (s.soort === 'tekst') lopend.push(s.tekst);
  }
  for (const v of R.controleerPagina(lopend, { soort: 'site' })) vondsten.push(Object.assign({ waar }, v));
  return { teksten: stukken.length, vondsten };
}

// ---------- platte tekst om hardop te lezen ----------

function alsPlatteTekst() {
  // vrije waarden blijven zichtbaar als {naam}; open punten krijgen een merkteken
  const f = Object.assign(Object.fromEntries([...F.VRIJ].map(k => [k, `{${k}}`])), F.feiten());
  const regels = [];
  for (const item of T.alle()) {
    let s;
    try { s = F.vul(item.tekst, f); } catch (e) { s = item.tekst; }   // vrije waarden blijven staan als {naam}
    if (s === null) s = item.tekst + '   (open punt)';
    regels.push(`${item.pad}: ${T.alsTekst(s)}`);
  }
  for (const v of H.VRAGEN) {
    const vul = x => { try { return F.vul(x, f) || x + '   (open punt)'; } catch (e) { return x; } };
    regels.push(`hulp.${v.id}: ${vul(v.vraag)} ${T.alsTekst(vul(v.antwoord))}`);
  }
  return regels.join('\n');
}

// ---------- draaien ----------

async function draai(argv) {
  const args = argv.slice();
  const lijst = naam => { const uit = []; let i; while ((i = args.indexOf(naam)) >= 0) { uit.push(args[i + 1]); args.splice(i, 2); } return uit; };
  const vlag = naam => { const i = args.indexOf(naam); if (i < 0) return false; args.splice(i, 1); return true; };
  const htmls = lijst('--html'), urls = lijst('--url'), woorden = lijst('--woorden')[0];
  const streng = vlag('--streng'), stil = vlag('--stil'), tekst = vlag('--tekst');
  const regels = [];
  if (tekst) return { code: 0, regels: [alsPlatteTekst()], fouten: [], waarsch: [] };

  const spelling = maakSpelling(woorden);
  const alle = [];
  let teksten = 0, bronnen = 0;
  if (!htmls.length && !urls.length) {
    const b = controleerBron({ spelling });
    teksten += b.teksten; alle.push(...b.vondsten); bronnen++;
  }
  for (const h of htmls) {
    const c = controleerHtml(fs.readFileSync(h, 'utf8'), path.relative(process.cwd(), h) || h, { spelling });
    teksten += c.teksten; alle.push(...c.vondsten); bronnen++;
  }
  for (const u of urls) {
    if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(u)) { regels.push(`Alleen lokale adressen: ${u}`); return { code: 1, regels, fouten: [], waarsch: [] }; }
    const r = await fetch(u);
    const c = controleerHtml(await r.text(), u, { spelling });
    teksten += c.teksten; alle.push(...c.vondsten); bronnen++;
  }
  const fouten = alle.filter(v => v.soort === 'fout');
  const waarsch = alle.filter(v => v.soort !== 'fout');
  if (!stil) {
    for (const v of fouten) regels.push(`FOUT ${v.waar} [${v.regel}] ${v.stuk}  → ${v.hint}`);
    for (const v of waarsch) regels.push(`let op ${v.waar} [${v.regel}] ${v.stuk}  → ${v.hint}`);
  }
  regels.push(`${bronnen} ${htmls.length || urls.length ? 'pagina’s' : 'bron (gedeeld/site)'}, ${teksten} teksten, ${fouten.length} fouten, ` +
    `${waarsch.length} waarschuwingen` + (spelling ? '' : ' (spelling overgeslagen: geef --woorden met de lijst van OpenTaal)'));
  return { code: fouten.length || (streng && waarsch.length) ? 1 : 0, regels, fouten, waarsch, teksten };
}

module.exports = { controleerBron, controleerHtml, tekstUitHtml, alsPlatteTekst, draai };

if (require.main === module) {
  draai(process.argv.slice(2)).then(uit => { console.log(uit.regels.join('\n')); process.exit(uit.code); },
    e => { console.error(e); process.exit(1); });
}
