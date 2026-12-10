#!/usr/bin/env node
// Voorstel voor scripts/site-check.js (ontwerp 08 versie 2, §12). Controleert spelersteksten op verboden tekens en woorden.
// Nu leest het de `>`-regels uit de tekstbestanden in docs/revamp/ontwerp/08-teksten/; in de bouw leest dezelfde functie
// `controleer(tekst, waar)` de gerenderde pagina's uit de sitemap. Geen externe pakketten.
//
// Gebruik: node site-check.voorstel.js [map] [--woorden pad/naar/opentaal-wordlist.txt] [--stil]
//   fout          = de bouw stopt (exitcode 1)
//   waarschuwing  = moet ook naar nul; een uitzondering mag alleen met een reden in UITZONDERINGEN
// De woordenlijst van OpenTaal (https://github.com/OpenTaal/opentaal-wordlist, BSD/CC-BY) is optioneel; zonder lijst
// slaat het script de spellingcontrole over en zegt dat.

'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const map = args.find(a => !a.startsWith('--') && !/\.txt$/.test(a)) || __dirname;
const woordenPad = (() => { const i = args.indexOf('--woorden'); return i >= 0 ? args[i + 1] : null; })();
const stil = args.includes('--stil');

// ---------- regels ----------

// Woorden die niet mogen (hele woorden, hoofdletters maken niet uit), met wat het wel wordt.
const VERBODEN_WOORDEN = {
  // Engels waar Nederlands gewoon is (08 §5.4, 03-ui/10 §3)
  cash: 'contant', jail: 'bajes', level: 'niveau of stap', levels: 'niveaus', upgrade: 'verbeteren, overstappen',
  upgraden: 'overstappen', cashback: 'geld terug', seed: 'rondecode', skin: 'uiterlijk', skins: 'uiterlijk', scam: 'oplichterij',
  claim: 'ophalen', claimen: 'ophalen', cred: 'straatcredit', boost: 'extra', boosts: 'extra', unlock: 'vrijspelen',
  perk: 'voordeel', perks: 'voordelen', nerf: 'nadeel', nerfs: 'nadelen', buff: 'voordeel', buffs: 'voordelen', loot: 'buit',
  avatar: 'personage', dashboard: 'Start', stamina: 'energie', crime: 'klus', crimes: 'klussen', quest: 'missie',
  grinden: 'oefenen', jackpot: 'hoofdprijs', win: 'winst', update: 'verandering', updates: 'veranderingen', nobody: 'niemand',
  membership: 'lidmaatschap', free: 'gratis', bonus: 'iets extra', gokkast: 'kast', slot: null,
  // woordenlijst: één woord per ding
  gevangenis: 'bajes', zwartgeld: 'zwart geld', highroller: 'High roller', accountnaam: 'gebruikersnaam',
  pizzakoerier: 'pizzabezorger', speldag: 'dag', speldagen: 'dagen', misdaden: 'klussen (misdaad alleen in misdaadspel)',
  rookie: 'Groentje', karakter: 'personage', dagkist: null,
  // reclame en holle woorden (08 §5.4)
  beleef: 'zeg wat je doet', beleving: 'zeg wat je doet', ontdek: 'zeg wat je doet', ontdekken: 'zeg wat je doet',
  episch: 'weglaten', epische: 'weglaten', ultiem: 'weglaten', ultieme: 'weglaten', uniek: 'weglaten', unieke: 'weglaten',
  naadloos: 'weglaten', moeiteloos: 'weglaten', avontuur: 'zeg wat het is', spannend: 'laat zien waarom',
  spannende: 'laat zien waarom', meeslepend: 'weglaten', verslavend: 'nooit als compliment', optimaal: 'weglaten',
  // nooit op de site (10-merk §2)
  duizenden: 'geen verzonnen aantallen', populairst: 'geen nep-populariteit', populairste: 'geen nep-populariteit',
  recensie: 'geen recensies', recensies: 'geen recensies', review: 'geen recensies', reviews: 'geen recensies',
  verdien: null,
};
// `slot` mag (een slot openen); `verdien` mag over spelgeld. Ze staan hier met null zodat niemand ze er later bij zet.
for (const k of Object.keys(VERBODEN_WOORDEN)) if (VERBODEN_WOORDEN[k] === null) delete VERBODEN_WOORDEN[k];

const VERBODEN_ZINSDELEN = [
  ['niet alleen', 'twee gewone zinnen'], ['en nog veel meer', 'noem het of laat het weg'], ['en zoveel meer', 'weglaten'],
  ['klaar om', 'slotblok is een feit en een knop'], ['klaar voor', 'slotblok is een feit en een knop'],
  ['de wereld van', 'zeg wat het is'], ['duik in', 'zeg wat je doet'], ['kortom', 'weglaten'], ['klik hier', 'linktekst die zegt waarheen'],
  ['beste keuze', 'Alles erin'], ['meest gekozen', 'geen nep-populariteit'], ['nog maar', 'geen schaarste'],
  ['alleen vandaag', 'geen schaarste'], ['op = op', 'geen schaarste'], ['next level', 'weglaten'], ['pay-to-win', 'betalen om te winnen'],
  ['pay to win', 'betalen om te winnen'], ['game over', 'voorbij'], ['free spins', 'gratis draaien'], ['level up', 'stijgen'],
  ['echte getallen', 'woorden voor de makers'], ['uit de code', 'woorden voor de makers'], ['koop nu', 'geen druk op 16-jarigen'],
  ['word nu', 'geen druk op 16-jarigen'], ['nu betalen', 'geen druk'], ['high roller-zaal', 'besluit 2: alleen limieten en uiterlijk'],
  ['meer buit', 'besluit 2: leden kopen nooit buit'], ['meer kans', 'besluit 2: leden kopen nooit kans'],
];
// "meer buit" en "meer kans" mogen alleen ontkennend; zie UITZONDERINGEN.

// Echte merken, concurrenten, keurmerken die we niet hebben (10-merk §2). Browsernamen mogen: dat is uitleg.
const MERKEN = ['google', 'facebook', 'instagram', 'tiktok', 'omerta', 'marktplaats', 'pegi', 'mollie', 'railway', 'stripe', 'paypal'];
// Echte wijken: nooit als plek van misdaad (besluit 9). De stadsdelen van de Pixelstad staan in ontwerp 05.
const ECHTE_WIJKEN = ['bijlmer', 'bijlmermeer', 'zuidoost', 'bos en lommer', 'amsterdam-west', 'nieuw-west', 'slotervaart',
  'osdorp', 'geuzenveld', 'delfshaven', 'katendrecht', 'feijenoord', 'charlois', 'tarwewijk', 'afrikaanderwijk', 'carnisse',
  'kanaleneiland', 'overvecht', 'ondiep', 'lombok', 'zuilen', 'schilderswijk', 'transvaal', 'kolenkit', 'poelenburg'];
const AFKOMST = ['marokkaans', 'marokkaanse', 'turks', 'turkse', 'antilliaans', 'antilliaanse', 'surinaams', 'surinaamse',
  'italiaans', 'italiaanse', 'russisch', 'russische', 'albanees', 'albanese', 'oost-europees', 'oost-europese', 'japans',
  'japanse', 'colombiaans', 'colombiaanse', 'mocro', 'allochtoon', 'allochtone', 'buitenlands', 'buitenlandse'];

const HOOFDLETTERS_OK = new Set(['VIP', 'XP', 'FIOD', 'WCAG', 'HTTPS']);

// Uitzonderingen: [stuk tekst dat mag, regel, reden]. Zonder reden telt een uitzondering als fout.
const UITZONDERINGEN = [
  ['inzetten, winnen of opnemen', 'drieslag', 'vaste zin over spelgeld: de drie dingen zijn alle drie nodig (08 §5)'],
  ['je verlies, je inzet en je speeltijd', 'drieslag', 'de drie grenzen die je in het casino kunt zetten'],
  ['Amsterdam, Utrecht en Rotterdam', 'drieslag', 'de drie steden van de stad: informatie'],
  ['je personage, je geld en je rang', 'drieslag', 'wat er meegaat naar de Pixelstad: informatie'],
  ['Je personage, je geld en je rang', 'drieslag', 'wat in klikspel en stad hetzelfde is: informatie'],
  ['je vlucht, je probeert je eruit te praten of je gaat mee', 'drieslag', 'de drie keuzes als je wordt betrapt'],
  ['Je vlucht, je probeert je eruit te praten of je gaat mee', 'drieslag', 'de drie keuzes als je wordt betrapt'],
  ['niet kopen, niet laten uitbetalen en niet aan iemand anders geven', 'drieslag', 'wat spelgeld niet is (07-casino/07 tekst B)'],
  ['verkopen, ruilen of uitlenen', 'drieslag', 'wat je met een account niet mag (spelregel 8)'],
  ['verkopen, ruilen of aan iemand anders geven', 'drieslag', 'wat je met een account niet mag (voorwaarden 4.2)'],
  ['verkopen, kopen of ruilen', 'drieslag', 'wat je met spelgeld niet mag (voorwaarden 5.2)'],
  ['Schelden, bedreigen en discrimineren', 'drieslag', 'spelregel 1: alle drie verboden'],
  ['schelden, bedreigen of discrimineren', 'drieslag', 'spelregel 1 in het kort'],
  ['beter, eerlijker of veiliger', 'drieslag', 'voorwaarden 3.3: de gronden om te wijzigen (art. 7:50al BW)'],
  ['je geld, je rang, je zaken en je kleding', 'drieslag', 'wat blijft als je opzegt: vier dingen, informatie'],
  ['een adres, een telefoonnummer of een school', 'drieslag', 'spelregel 2: voorbeelden'],
  ['Chrome, Safari, Firefox of Edge', 'drieslag', 'browsernamen'],
  ['geld, je energie en je volgende doel', 'drieslag', 'wat bovenin Start staat (03-ui §3.4)'],
  ['je bijnaam, je personage, je rang', 'drieslag', 'wat anderen zien: privacy-informatie'],
  ['Je gebruikersnaam, je bijnaam, je personage, je rang', 'drieslag', 'wat anderen zien: privacy-informatie'],
  ['naam, wachtwoord, geboortemaand', 'drieslag', 'de velden van het formulier'],
  ['de versie van het spel, je browser, je systeem', 'drieslag', 'wat het contactformulier meestuurt'],
  ['een uur, een dag, een week of een maand', 'drieslag', 'de vier pauzes van het casino'],
  ['Je wachtwoord, je IP-adres of je hele spelstand', 'drieslag', 'wat we nooit meesturen'],
  ['je wachtwoord, je IP-adres of je hele spelstand', 'drieslag', 'wat we nooit meesturen'],
  ['Kasten · Snel · Tafels', 'drieslag', 'groepsnamen'],
  ['De stad, de personen en de families', 'drieslag', 'vaste zin over wat verzonnen is (00, vast.verzonnen)'],
  ['Gratis, VIP of High roller', 'drieslag', 'de drie maten van het lidmaatschap'],
  ['Gratis, VIP en High roller', 'drieslag', 'de drie maten van het lidmaatschap'],
  ['klussen, X rangen en X families', 'drieslag', 'wat Gratis krijgt, met aantallen'],
  ['Klussen, rangen en families', 'drieslag', 'tabelrij: wat iedereen krijgt'],
  ['Jacht, helikopter en een eigen kledinglijn', 'drieslag', 'drie dingen die alleen High roller heeft, met getal op de kaart erboven'],
  ['Penthouse, jacht en privéjet', 'drieslag', 'tabelrij: plekken die alleen High roller heeft'],
  ['Jij, Profiel en instellingen', 'drieslag', 'menupad in het spel, geen opsomming'],
  ['een gebruikersnaam, een wachtwoord, je geboortemaand', 'drieslag', 'de vier velden van het formulier'],
  ['Gebruikersnaam, wachtwoord en herstelcode', 'drieslag', 'privacytabel: wat bij je account hoort'],
  ['zonder naam, cookie of IP-adres', 'drieslag', 'privacytabel: wat we niet bewaren'],
  ['betalen, opzeggen, herroepen en spelgeld', 'drieslag', 'onderwerpen van de voorwaarden'],
  ['waarschuwen, je stand terugzetten', 'drieslag', 'de maatregelen uit de spelregels'],
  ['Alleen letters, cijfers en _', 'drieslag', 'welke tekens mogen in een naam'],
  ['Streepjes, spaties en kleine letters', 'drieslag', 'wat niet uitmaakt bij de herstelcode'],
  ['met een schermlezer, alleen het toetsenbord of grote letters', 'drieslag', 'drie manieren om te spelen: informatie'],
  ['ook wij', 'wij', 'nadruk: zelfs wij niet'],
  ['geen meer buit', 'zinsdeel', 'ontkenning'],
  ['nooit meer kans', 'zinsdeel', 'ontkenning (voorwaarden 6.3)'],
  ['meer buit of meer terug', 'zinsdeel', 'ontkenning (voorwaarden 6.3)'],
  ['nooit meer kans bij een klus, meer buit', 'zinsdeel', 'ontkenning (voorwaarden 6.3)'],
  ['Wij vragen nooit', 'wij', 'nadruk: wij, niet iemand anders'],
  ['Wij kunnen deze code niet terugzien', 'wij', 'nadruk'],
  ['Wij kunnen hem niet terugzien', 'wij', 'nadruk'],
  ['Wij verkopen geen spelgeld', 'wij', 'nadruk'],
  ['Wij horen alleen', 'wij', 'nadruk: tegenover de betaalprovider'],
  ['veranderen wij', 'wij', 'nadruk: tegenover de speler zelf'],
  ['zijn wij “we”', 'wij', 'voorwaarden 1: uitleg van de woorden'],
];

// Woorden die niet in OpenTaal staan maar goed zijn: namen, rangen, spelnamen, plaatshouders.
const EIGEN_WOORDEN = `Onderwereld Pixelstad Bezorger Luca Rafiq Sahara Noordhaven Westbuurt Groentje Peetvader Sjacheraar Loopjongen
Straatschoffie Domstad Maashaven Grachtengordel Kroonklus Kroonklussen Ome Joop Gat Bella Napoli Royaal Centraal VIP XP FIOD
WCAG HTTPS KvK btw btw-id openovergokken openovergokken.nl Mines blackjack roulette Chrome Safari Firefox Edge Domtoren Maas
High roller rollers Jij Uitrusting Toegang Profiel Geldstromen klikspel minigame minigames Lounge herstelcode herstelcodes
e-mailadres e-mailadressen wachtwoordbeheerder H-nr ow_in ow_lft ow_apparaat ow_lpname ow_klad ow_instellingen mg_corr
ow_pwa_hide __Host-ow onderwereld-herstelcode.txt https AA S M L Café Kroonjuwelen kroonjuwelen ’s Eén`.split(/\s+/);

// Voorbeeldwaarden om titels en beschrijvingen te meten (zo lang als ze echt worden).
const VOORBEELD = {
  startgeld: '€ 250', rang_eerste: 'Groentje', rang_laatste: 'Peetvader', aantal_rangen: '20', aantal_klussen: '60',
  aantal_families: '12', aantal_casinospellen: '10', prijs_vip: '€ 5,99', prijs_hr: '€ 7,99', reactietijd: 'twee werkdagen',
  spel: 'Blackjack', korte_uitleg: 'hoe je delen en verdubbelen gebruikt', rtp: '99,4', famrang_laatste: 'Baas',
  verhaal_hoofdstukken: '15', familie: 'De Nieuwe Garde',
};

// ---------- hulpjes ----------

const fouten = [], waarsch = [];
const meld = (soort, waar, regel, tekst, hint) => (soort === 'fout' ? fouten : waarsch).push({ waar, regel, tekst, hint });
const uitgezonderd = (zin, regel) => UITZONDERINGEN.some(([stuk, r, reden]) => r === regel && reden && zin.includes(stuk));
const kort = s => (s.length > 90 ? s.slice(0, 87) + '…' : s);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function schoon(regel) {
  return regel
    .replace(/\[\[[^\]]*\]\]/g, 'X')                 // open punten voor eigenaar en jurist (tellen als plaatshouder)
    .replace(/`[^`]*`/g, 'X')                         // code: sleutels, bestandsnamen
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')          // [tekst](pad)
    .replace(/\[([^\]]+)\]/g, '$1')                   // [Knop]
    .replace(/\*\*|\*/g, '')                          // vet en schuin
    .replace(/^\s*(\d+\.|-)\s+/, '')                  // lijsttekens
    .trim();
}
const metVoorbeeld = s => s.replace(/\{([a-z_]+)\}/g, (m, k) => VOORBEELD[k] || '12');
const zonderPlaats = s => s.replace(/\{[a-z_]+\}/g, 'X');

function zinnen(tekst) {
  return tekst.split(/(?<=[.?:])\s+(?=[A-Z“‘(0-9])/).map(s => s.trim()).filter(Boolean);
}

function drieslag(zin) {
  const delen = zin.split(/(,\s)/);           // tekst en komma's om en om
  for (let i = 0; i < delen.length; i += 2) {
    const m = delen[i].match(/^(.*?)\s(en|of)\s(.+)$/);
    if (!m || i < 2) continue;
    const a = delen[i - 2], b = m[1], c = m[3];
    if (/^(dan|maar|want|en|of)\b/i.test(b.trim())) continue;   // bijzin met inversie: "Ben je lid, dan ..."

    const n = s => s.trim().split(/\s+/).filter(Boolean).length;
    if (i >= 4 && n(delen[i - 4]) <= 4) continue;   // vier of meer korte leden: een lijst, geen ritme
    if (n(a) <= 3 && n(b) <= 4 && n(c) <= 5 && n(a) > 0) return true;
  }
  return false;
}

// ---------- spelling ----------

let woorden = null;
if (woordenPad && fs.existsSync(woordenPad)) {
  woorden = new Set();
  for (const w of fs.readFileSync(woordenPad, 'utf8').split('\n')) { if (w) { woorden.add(w); woorden.add(w.toLowerCase()); } }
  for (const w of EIGEN_WOORDEN) { woorden.add(w); woorden.add(w.toLowerCase()); }
}
const kent = w => woorden.has(w) || woorden.has(w.toLowerCase());
function samengesteld(w, diepte = 0) {
  if (diepte > 2) return false;
  const l = w.toLowerCase();
  for (let i = 3; i <= l.length - 3; i++) {
    const links = l.slice(0, i), rechts = l.slice(i);
    const linksOk = kent(links) || (/s$/.test(links) && kent(links.slice(0, -1))) || (/en$/.test(links) && kent(links.slice(0, -2)))
      || (/e$/.test(links) && kent(links.slice(0, -1)));
    if (linksOk && (kent(rechts) || samengesteld(rechts, diepte + 1))) return true;
  }
  return false;
}
function spelling(zin, waar) {
  if (!woorden) return;
  for (const ruw of zin.match(/[A-Za-zÀ-ÿ’'][A-Za-zÀ-ÿ’'.\-_]*[A-Za-zÀ-ÿ]|[A-Za-zÀ-ÿ]/g) || []) {
    const w = ruw.replace(/’/g, "'").replace(/\.$/, '');
    if (w.length < 3 || /^X$/.test(w) || /\d/.test(w)) continue;
    if (kent(w) || EIGEN_WOORDEN.includes(ruw)) continue;
    if (w.includes('-') && w.split('-').every(d => !d || kent(d) || samengesteld(d))) continue;
    if (/'s$/.test(w) && kent(w.slice(0, -2))) continue;
    if (samengesteld(w)) continue;
    meld('waarsch', waar, 'spelling', w, 'niet in OpenTaal en niet in EIGEN_WOORDEN');
  }
}

// ---------- de controle zelf ----------

function controleer(origineel, waar, ctx) {
  const tekst = schoon(origineel);
  if (!tekst) return;
  const t = zonderPlaats(tekst);

  // tekens
  if (/[–—]/.test(t)) meld('fout', waar, 'streepje', kort(t), 'punt, komma, dubbele punt of "tot"');
  if (/\s-\s/.test(t) || /--/.test(t)) meld('fout', waar, 'streepje', kort(t), 'een koppelteken is geen gedachtestreepje');
  if (/\.\.\.|…/.test(t)) meld('fout', waar, 'puntjes', kort(t), 'zin afmaken');
  if (/!/.test(t)) meld('fout', waar, 'uitroepteken', kort(t), 'geen uitroeptekens op de site');
  if (/'/.test(t)) meld('fout', waar, 'apostrof', kort(t), 'gebruik ’ (pizza’s, auto’s)');
  if (/"/.test(t)) meld('fout', waar, 'aanhalingsteken', kort(t), 'gebruik “ ”');
  if (/\p{Extended_Pictographic}/u.test(t.replace(/[©›·×]/g, ''))) meld('fout', waar, 'emoji', kort(t), 'iconen zijn SVG');
  if (/€(?! |X)/.test(t)) meld('fout', waar, 'euro', kort(t), '€ met een harde spatie (U+00A0) ervoor het bedrag');
  if (/ [.,;:?]/.test(t)) meld('fout', waar, 'spatie', kort(t), 'geen spatie voor een leesteken');
  if (/ {2,}/.test(t)) meld('fout', waar, 'spatie', kort(t), 'dubbele spatie');
  if (/\bundefined\b|\bNaN\b|\{|\}/.test(tekst.replace(/\{[a-z_]+\}/g, ''))) meld('fout', waar, 'plaatshouder', kort(tekst), 'kapotte plaatshouder');
  if (/\b(u|uw)\b/i.test(t) && !/\bu\b(?=-)/.test(t)) meld('fout', waar, 'u-vorm', kort(t), 'je en jij');

  // schrijfwijze
  if (/\bHigh Roller\b|\bHigh-roller\b/.test(t)) meld('fout', waar, 'schrijfwijze', kort(t), 'High roller');
  if (/\bVip\b|\bV\.I\.P\./.test(t)) meld('fout', waar, 'schrijfwijze', kort(t), 'VIP');
  if (/\bOnderWereld\b|\bONDERWERELD\b/.test(t)) meld('fout', waar, 'schrijfwijze', kort(t), 'Onderwereld');
  if (/(?<!\/)\bpixelstad\b/.test(t)) meld('fout', waar, 'schrijfwijze', kort(t), 'Pixelstad met hoofdletter');
  for (const w of t.match(/\b[A-Z]{4,}\b/g) || []) if (!HOOFDLETTERS_OK.has(w)) meld('fout', waar, 'hoofdletters', w, 'hoofdletters regelt de css');

  // woorden en zinsdelen
  const klein = t.toLowerCase();
  for (const w of klein.match(/[a-zà-ÿ’-]+/g) || []) {
    if (w === 'misdaden' && (ctx.titel || ctx.beschrijving)) continue;   // zoekwoord in titel en beschrijving (besluit 4)
    if (Object.prototype.hasOwnProperty.call(VERBODEN_WOORDEN, w)) meld('fout', waar, 'woord', w, VERBODEN_WOORDEN[w]);
  }
  for (const [stuk, hint] of VERBODEN_ZINSDELEN) {
    if (new RegExp('\\b' + esc(stuk) + '\\b', 'i').test(t) && !uitgezonderd(t, 'zinsdeel')) meld('fout', waar, 'zinsdeel', stuk, hint);
  }
  for (const m of MERKEN) if (new RegExp('\\b' + esc(m) + '\\b', 'i').test(t) && !/openovergokken/.test(klein)) meld('fout', waar, 'merk', m, 'geen echte merken');
  for (const m of ECHTE_WIJKEN) if (new RegExp('\\b' + esc(m) + '\\b', 'i').test(t)) meld('fout', waar, 'wijk', m, 'besluit 9: geen echte wijken');
  for (const m of AFKOMST) if (new RegExp('\\b' + esc(m) + '\\b', 'i').test(t)) meld('fout', waar, 'afkomst', m, 'besluit 9: nooit naar afkomst');
  if (/\bwij\b/i.test(t) && !uitgezonderd(t, 'wij')) meld('waarsch', waar, 'wij', kort(t), 'wij zijn "we", "wij" alleen met nadruk');

  // koppen en slotblokken
  if (ctx.kop) {
    const kop = t.replace(/\s*\(.*\)$/, '');
    if (/^klaar\b/i.test(kop)) meld('fout', waar, 'kop', kop, 'geen "Klaar ..."');
    const delen = kop.split(/(?<=\.)\s+/);
    if (delen.length === 2 && delen.every(d => /\.$/.test(d) && d.split(/\s+/).length <= 4)) meld('fout', waar, 'formulekop', kop, 'gewone kop of gewone zin');
  }

  // titels en beschrijvingen
  if (ctx.titel) {
    const n = metVoorbeeld(tekst).length;
    if (n > 60) meld('fout', waar, 'titel', `${n} tekens: ${kort(tekst)}`, 'hooguit 60 tekens');
  }
  if (ctx.beschrijving) {
    const n = metVoorbeeld(tekst).length;
    if (n > 160 || (n < 120 && !ctx.kortMag)) meld('fout', waar, 'beschrijving', `${n} tekens: ${kort(tekst)}`, '120 tot 160 tekens');
  }

  // waarschuwingen per zin
  for (const zin of zinnen(t)) {
    const n = zin.split(/\s+/).filter(w => /[A-Za-zÀ-ÿ0-9X]/.test(w)).length;
    if (n > 25) meld('waarsch', waar, 'lange zin', `${n} woorden: ${kort(zin)}`, 'splitsen');
    // drieslag: "a, b en c" met korte leden (a hooguit 3 woorden, b 4, c 5), niet in een langere opsomming
    if (drieslag(zin) && !uitgezonderd(zin, 'drieslag')) meld('waarsch', waar, 'drieslag', kort(zin), 'schrap er één, of zet hem met een reden in UITZONDERINGEN');
    const dub = zin.match(/\b(\w+) \1\b/i);
    if (dub && !/^(je|die|dat|er|X)$/i.test(dub[1])) meld('waarsch', waar, 'dubbel woord', kort(zin), 'tikfout?');
    spelling(zin, waar);
  }
}

// ---------- bestanden lezen ----------

const bestanden = fs.readdirSync(map).filter(f => /\.md$/.test(f)).sort();
let regels = 0;
for (const f of bestanden) {
  const inhoud = fs.readFileSync(path.join(map, f), 'utf8').split('\n');
  const kortMag = /1[1-4]-|17-|15-/.test(f);   // juridisch, foutpagina's en account: korte beschrijving mag
  let vanTot = 0;
  inhoud.forEach((r, i) => {
    if (!/^>/.test(r)) return;
    let s = r.replace(/^>\s?/, '');
    if (/^\|\s*-/.test(s) || !s.trim()) return;
    regels++;
    const waar = `${f}:${i + 1}`;
    const ctx = { kortMag };
    let m;
    if ((m = s.match(/^titel:\s*(.*)$/))) { ctx.titel = true; s = m[1]; }
    else if ((m = s.match(/^beschrijving:\s*(.*)$/))) { ctx.beschrijving = true; s = m[1]; }
    else if ((m = s.match(/^Alt deelbeeld:\s*(.*)$/))) { s = m[1]; }
    else if (/^\*\*[^*]+\*\*\s*(\(`[^`]*`\))?\s*$/.test(s) || /^\*\*[^*]+\*\*\s*·/.test(s)) ctx.kop = true;
    // "van X tot Y" hooguit één keer per pagina (alleen in lopende tekst, niet in tabellen)
    if (!/^\|/.test(s)) vanTot += (schoon(s).match(/\bvan [^.,;:]{1,30}? tot\b/gi) || []).length;
    if (/^\|/.test(s)) s.split('|').map(c => c.trim()).filter(Boolean).forEach(c => controleer(c, waar, ctx));
    else controleer(s, waar, ctx);
  });
  if (vanTot > 1) meld('waarsch', f, 'van ... tot', `${vanTot} keer op deze pagina`, 'hooguit één keer per pagina');
}

for (const [stuk, regel, reden] of UITZONDERINGEN) if (!reden) meld('fout', 'UITZONDERINGEN', 'uitzondering', stuk, 'een uitzondering heeft een reden nodig');

// ---------- verslag ----------

const toon = (lijst, soort) => {
  for (const x of lijst) console.log(`${soort} ${x.waar} [${x.regel}] ${x.tekst}${x.hint ? '  → ' + x.hint : ''}`);
};
if (!stil) { toon(fouten, 'FOUT'); toon(waarsch, 'let op'); }
console.log(`${bestanden.length} bestanden, ${regels} regels spelerstekst, ${fouten.length} fouten, ${waarsch.length} waarschuwingen` +
  (woorden ? '' : ' (spelling overgeslagen: geef --woorden met de lijst van OpenTaal)'));
process.exit(fouten.length ? 1 : 0);
