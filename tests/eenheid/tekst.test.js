// Test van M1-21: tekstregels (gedeeld/teksten/regels.js) en de controle (scripts/tekst-check.js).
// Per regel: een goed voorbeeld slaagt, een fout voorbeeld faalt. Daarna het script zelf: bestanden lezen, melden met
// bestand, regel en regelnaam, uitzonderingen met reden, foutcode, en de siteteksten in docs/revamp/ontwerp/08-teksten/.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const R = require('../../gedeeld/teksten/regels.js');
const T = require('../../scripts/tekst-check.js');

const WORTEL = path.join(__dirname, '..', '..');
const SCRIPT = path.join(WORTEL, 'scripts', 'tekst-check.js');
const NB = R.NBSP;

const regelsVan = (tekst, ctx) => R.controleer(tekst, ctx).map(v => v.regel);

// Een tijdelijke map met bestanden; wordt na de test opgeruimd.
function map(bestanden) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'tekst-check-'));
  for (const [naam, inhoud] of Object.entries(bestanden)) {
    fs.mkdirSync(path.dirname(path.join(d, naam)), { recursive: true });
    fs.writeFileSync(path.join(d, naam), inhoud);
  }
  return d;
}
const weg = d => fs.rmSync(d, { recursive: true, force: true });

// Spelling werkt alleen met een woordenlijst; de test geeft een kleine mee.
function spellingVondsten(tekst) {
  const d = map({ 'woorden.txt': 'je\nhebt\ngeld\ncontant\n', 'a.txt': tekst });
  try {
    return T.draai(['--alleen', path.join(d, 'a.txt'), '--woorden', path.join(d, 'woorden.txt')]).waarsch.map(v => v.regel);
  } finally { weg(d); }
}

// Per regel: [goed, fout, ctx] of een eigen functie die de gevonden regels geeft.
const VOORBEELDEN = {
  streepje: ['Je bent gepakt. Je zit 4 minuten in de cel.', 'Je bent gepakt – 4 minuten cel.'],
  minteken: [`Verloren: ${R.MIN}€${NB}10`, `Verloren: -€${NB}10`],
  euro: [`Je hebt €${NB}250 contant.`, 'Je hebt €250 contant.'],
  procent: ['Je krijgt 20% meer buit.', 'Je krijgt 20 % meer buit.'],
  tijd: ['Over 4:05 kun je weer.', 'Nog 4m 05s in de cel.'],
  bereik: ['Je verdient 3 tot 20 per klus.', 'Je verdient 3-20 per klus.'],
  puntjes: ['Laden…', 'Even wachten...'],
  uitroepteken: ['Gepakt! Je zit 4 minuten in de cel.', 'Legendarische vondst: een Ferrucci!'],
  apostrof: ['Je hebt drie auto’s.', 'Je hebt drie auto\'s.'],
  aanhalingsteken: ['Kies “Beginnen” om te spelen.', 'Kies "Beginnen" om te spelen.'],
  emoji: ['Gezocht ★★', 'Geld opgehaald 💰'],
  spatie: ['Je hebt geld op zak.', 'Je hebt geld op zak .'],
  plaatshouder: ['Je hebt {bedrag} contant.', 'Je hebt undefined contant.'],
  'u-vorm': ['Je kunt je wachtwoord veranderen.', 'U kunt uw wachtwoord veranderen.'],
  schrijfwijze: ['Word High roller voor meer plekken.', 'Word High Roller voor meer plekken.'],
  hoofdletters: ['Word VIP en speel de Pixelstad.', 'Word VIP en speel de STAD.'],
  woord: ['Je zit in de bajes.', 'Je zit in de gevangenis.'],
  zinsdeel: ['Je speelt in een verzonnen stad.', 'Duik in de onderwereld.'],
  merk: ['Speel in je browser.', 'Speel via Facebook.'],
  wijk: ['Een klus in de Tunnelbuurt.', 'Een klus in de Bijlmer.'],
  afkomst: ['Hij is sterk in sloten openen.', 'Hij is een Marokkaanse dief.'],
  knop: ['Beginnen', 'OK', { knop: true }],
  kop: ['Zo begin je', 'Klaar om te beginnen', { kop: true }],
  titel: ['Onderwereld · Gratis maffiaspel in je browser', 'Onderwereld · Gratis maffiaspel in je browser op je telefoon en op je computer', { titel: true, soort: 'site' }],
  beschrijving: [
    'Een Nederlands misdaadspel: begin met weinig geld onder een brug en werk je met klussen op. Gratis op je telefoon en computer.',
    'Een misdaadspel in je browser.', { beschrijving: true, soort: 'site' }],
  'echte-naam': ['Je woont in Werfstad, bij De Wachter.', 'Je woont in Domstad, bij de Domtoren.'],
  puntkomma: ['Bewaar de code. Dan kun je altijd terug.', 'Bewaar de code; dan kun je altijd terug.'],
  wij: ['We lezen elk bericht.', 'Wij lezen elk bericht.'],
  'lange zin': [
    'Je begint met weinig geld en werkt je op.',
    'Je begint met weinig geld onder een brug en je werkt je met kleine klussen langzaam op tot je genoeg geld hebt om een eigen zaak in de stad te kopen en te houden.'],
  melding: [`€${NB}500 gestort op je bank`, `€${NB}500 gestort op je bank, en omdat je vandaag al drie keer hebt gestort krijg je morgen een betere rente op je spaarrekening`, { melding: true }],
  drieslag: ['Je kiest je inzet en je speelt.', 'Het is snel, hard en eerlijk.'],
  'dubbel woord': ['Je hebt geld.', 'Je hebt hebt geld.'],
  mal: (tekst) => R.controleerPagina(tekst).map(v => v.regel),
  spelling: spellingVondsten,
  uitzondering: (lijst) => R.controleerUitzonderingen(lijst).map(v => v.regel),
};
// Voor de regels met een eigen functie: [goed, fout].
const EIGEN = {
  mal: [['Van maandag tot vrijdag open.'], ['Van maandag tot vrijdag open.', 'Je speelt van Groentje tot Peetvader.']],
  spelling: ['Je hebt geld contant.', 'Je hebt geld kontant.'],
  uitzondering: [[{ stuk: 'Wij lezen', regel: 'wij', reden: 'nadruk' }], [{ stuk: 'Wij lezen', regel: 'wij' }]],
};

test('elke regel in REGELS heeft een goed en een fout voorbeeld in deze test', () => {
  assert.deepEqual(Object.keys(R.REGELS).filter(id => !(id in VOORBEELDEN)), []);
  for (const [id, r] of Object.entries(R.REGELS)) {
    assert.ok(['fout', 'let op'].includes(r.soort), id);
    assert.ok(r.zegt && r.zegt.length > 5, id);
  }
});

for (const id of Object.keys(R.REGELS)) {
  test(`regel ${id}: goed slaagt, fout faalt`, () => {
    const v = VOORBEELDEN[id];
    if (typeof v === 'function') {
      const [goed, fout] = EIGEN[id];
      assert.ok(!v(goed).includes(id), `goed voorbeeld geeft ${id}`);
      assert.ok(v(fout).includes(id), `fout voorbeeld geeft geen ${id}`);
      return;
    }
    const [goed, fout, ctx] = v;
    assert.deepEqual(R.controleer(goed, ctx), [], `goed voorbeeld: ${goed}`);
    const vond = R.controleer(fout, ctx).filter(x => x.regel === id);
    assert.ok(vond.length, `fout voorbeeld geeft geen ${id}: ${fout}`);
    assert.equal(vond[0].soort, R.REGELS[id].soort);
  });
}

test('woordenlijst: elk verboden woord uit FEITEN §10 faalt, het goede woord slaagt', () => {
  const paren = [
    ['crime', 'klus'], ['gevangenis', 'bajes'], ['jail', 'bajes'], ['cash', 'contant'], ['zwartgeld', 'zwart geld'],
    ['Dashboard', 'Start'], ['level', 'stap'], ['lvl', 'stap'], ['upgrade', 'verbouwing'], ['claimen', 'ophalen'],
    ['speldag', 'dag'], ['cashback', 'geld terug'], ['seed', 'rondecode'], ['avatar', 'personage'], ['karakter', 'personage'],
    ['accountnaam', 'gebruikersnaam'], ['proefweekend', 'proefweek'], ['trial', 'proefrit'], ['wanted', 'gezocht'],
    ['quest', 'missie'], ['familiemissie', 'familieklus'], ['highroller', 'High roller'],
  ];
  for (const [niet, wel] of paren) {
    assert.ok(regelsVan(`Dit is je ${niet} van vandaag.`).includes('woord'), niet);
    assert.ok(!regelsVan(`Dit is je ${wel} van vandaag.`).includes('woord'), wel);
  }
  // samenstellingen en het werkwoord "win" mogen
  assert.deepEqual(regelsVan('Onderwereld is een misdaadspel.'), []);
  assert.deepEqual(regelsVan('Wat je met zwart geld inzet, win je zwart terug.'), []);
  assert.ok(regelsVan('Win: 50 spelgeld').includes('woord'));
  // misdaad als iets wat je doet is een klus, als onderwerp en in een titel mag het
  assert.ok(regelsVan('Je pleegt een misdaad.').includes('woord'));
  assert.deepEqual(regelsVan('Het spel gaat over misdaad.'), []);
  assert.deepEqual(regelsVan('Misdaden en klussen', { titel: true, soort: 'site' }), []);
  // abonnement alleen bij afrekenen en in de voorwaarden
  assert.ok(regelsVan('Je abonnement loopt door.').includes('woord'));
  assert.deepEqual(regelsVan('Je abonnement loopt door.', { betalen: true }), []);
  // OK, Ja en Nee alleen niet op een knop die iets doet
  assert.deepEqual(regelsVan('Ja'), []);
  assert.ok(regelsVan('Ja', { knop: true }).includes('knop'));
  assert.ok(R.WOORDENLIJST.length >= 25 && R.WOORDENLIJST.every(w => w.begrip && w.zo));
});

test('site en spel: uitroepteken, bonus en "nog maar" verschillen', () => {
  assert.deepEqual(regelsVan('Gepakt!'), []);
  assert.ok(regelsVan('Gepakt!', { soort: 'site' }).includes('uitroepteken'));
  assert.ok(regelsVan('Gepakt!!').includes('uitroepteken'));
  assert.ok(regelsVan('Gepakt?!').includes('uitroepteken'));
  assert.deepEqual(regelsVan('Je hebt nog maar 3 energie.'), []);
  assert.ok(regelsVan('Nog maar 3 plekken vrij.', { soort: 'site' }).includes('zinsdeel'));
  assert.deepEqual(regelsVan('Bonus verder spelen'), []);
  assert.ok(regelsVan('Bonus verder spelen', { soort: 'site' }).includes('woord'));
});

test('bedragen: alleen € met vaste spatie, punt voor duizendtallen, minteken, geen ,00', () => {
  assert.deepEqual(regelsVan(`Kopen · €${NB}1.200`), []);
  assert.deepEqual(regelsVan(`+€${NB}45 erbij`), []);
  assert.deepEqual(regelsVan(`VIP kost €${NB}5,99 per maand.`), []);
  assert.deepEqual(regelsVan(`Je hebt €${NB}1,24 mln.`), []);
  assert.ok(regelsVan('Kopen · € 1.200').includes('euro'));              // gewone spatie
  assert.ok(regelsVan(`Kopen · €${NB}1200`).includes('euro'));            // geen punt
  assert.ok(regelsVan(`Kopen · €${NB}250,00`).includes('euro'));          // ,00
  assert.ok(regelsVan(`Kopen · €${NB}5k`).includes('euro'));              // k
  assert.ok(regelsVan('Je verliest -€1200').includes('minteken'));
  assert.deepEqual(regelsVan('Kopen · €{prijs}'.replace('€', '€' + NB)), []);
});

test('notatie: bedrag, aftelling, duur en klok geven tekst die de controle goedkeurt', () => {
  assert.equal(R.bedrag(250), `€${NB}250`);
  assert.equal(R.bedrag(1200), `€${NB}1.200`);
  assert.equal(R.bedrag(-1200), `${R.MIN}€${NB}1.200`);
  assert.equal(R.bedrag(45, { teken: true }), `+€${NB}45`);
  assert.equal(R.bedrag(5.99), `€${NB}5,99`);
  assert.equal(R.bedrag(5.5), `€${NB}5,50`);
  assert.equal(R.bedrag(0), `€${NB}0`);
  assert.equal(R.bedrag(1240000, { kort: true }), `€${NB}1,24 mln`);
  assert.equal(R.bedrag(3000000000, { kort: true }), `€${NB}3 mld`);
  assert.equal(R.bedrag(1240000), `€${NB}1.240.000`);
  assert.equal(R.aftelling(245), '4:05');
  assert.equal(R.aftelling(3845), '1:04:05');
  assert.equal(R.duur(245), '4:05');
  assert.equal(R.duur(3 * 3600 + 15 * 60), '3 uur 15 min');
  assert.equal(R.duur(2 * 86400 + 4 * 3600), '2 dagen 4 uur');
  assert.equal(R.duur(86400), '1 dag');
  assert.equal(R.klok(14, 32), '14:32');
  assert.equal(R.klok(5, 0), '5:00');
  for (const s of [R.bedrag(-1234567), R.bedrag(99, { teken: true }), R.bedrag(2e6, { kort: true }), R.duur(9999), R.duur(400000)]) {
    assert.deepEqual(regelsVan(`Stand: ${s}`), [], s);
  }
});

test('uitzonderingen: met reden telt de regel niet, zonder reden is de uitzondering zelf een fout', () => {
  const ctx = r => ({ uitzonderingen: [{ regel: 'u-vorm', reden: r }] });
  assert.deepEqual(regelsVan('Goedemiddag, kan ik u helpen?', ctx('personage speelt een bankmedewerker')), []);
  assert.ok(regelsVan('Goedemiddag, kan ik u helpen?', ctx('')).includes('uitzondering'));
  assert.ok(regelsVan('Goedemiddag, kan ik u helpen?', ctx('')).includes('u-vorm'));
  // de vaste lijst in regels.js is in orde
  assert.deepEqual(R.controleerUitzonderingen(), []);
  assert.ok(R.UITZONDERINGEN.every(u => u.reden && R.REGELS[u.regel]));
  // een vaste uitzondering op een stuk tekst
  assert.deepEqual(regelsVan('Je kunt geen echt geld inzetten, winnen of opnemen.'), []);
  assert.ok(regelsVan('Het is snel, hard en eerlijk.').includes('drieslag'));
});

test('lezer: tekenreeksen uit een tekstbestand in JavaScript, met regel en sleutel', () => {
  const src = [
    "// commentaar met 'aanhalingstekens' telt niet",
    'module.exports = {',
    "  bank: {",
    "    knop: { storten: 'Geld storten', ok: 'OK' },",
    "    'fout.zwart': 'De bank neemt geen zwart geld aan.',",
    '    tekst: `Je hebt ${geld} contant`,',
    "    pad: 'bank/storten.svg',",
    '    re: /["\']/g,',
    "    keuze: x ? 'Kopen' : 'Houden',",
    '  },',
    '};',
  ].join('\n');
  const uit = T.leesJs(src);
  const vind = t => uit.find(x => x.tekst === t);
  assert.equal(vind('Geld storten').regel, 4);
  assert.equal(vind('Geld storten').sleutel, 'bank.knop.storten');
  assert.equal(vind('OK').sleutel, 'bank.knop.ok');
  assert.equal(vind('De bank neemt geen zwart geld aan.').regel, 5);
  assert.equal(vind('Je hebt {x} contant').regel, 6);
  assert.ok(vind('Kopen') && vind('Houden'));
  assert.ok(!uit.some(x => x.tekst === 'fout.zwart' || x.tekst === 'knop'));
  assert.ok(!T.isSpelerstekst('bank/storten.svg'));
  assert.ok(T.isSpelerstekst('Ophalen'));
  const r = T.controleerBestand('public/klik/src/teksten/bank.js', src);
  assert.deepEqual(r.vondsten.map(v => `${v.waar} ${v.regel}`), ['public/klik/src/teksten/bank.js:4 knop']);
});

test('script: meldt bestand, regel en regelnaam en stopt met foutcode 1', () => {
  const d = map({
    'teksten/bank.js': "module.exports = {\n  a: 'Je hebt €250 contant',\n  b: 'Je zit in de bajes.',\n  c: 'U zit in de gevangenis.',\n};\n",
  });
  try {
    const p = spawnSync(process.execPath, [SCRIPT, '--alleen', d], { encoding: 'utf8' });
    assert.equal(p.status, 1, p.stdout + p.stderr);
    assert.match(p.stdout, /FOUT teksten\/bank\.js:2 \[euro\]|FOUT .*bank\.js:2 \[euro\]/);
    assert.match(p.stdout, /FOUT .*bank\.js:4 \[u-vorm\]/);
    assert.match(p.stdout, /FOUT .*bank\.js:4 \[woord\] gevangenis/);
    assert.doesNotMatch(p.stdout, /bank\.js:3 /);
    assert.match(p.stdout, /1 bestanden, 3 teksten, \d+ fouten/);
  } finally { weg(d); }
});

test('script: goede teksten geven foutcode 0; waarschuwingen alleen met --streng', () => {
  const d = map({
    'a.js': `module.exports = { a: 'Je hebt €${NB}250 contant', b: 'Wij lezen elk bericht.' };\n`,
    'b.json': JSON.stringify({ knop: { ophalen: 'Ophalen' } }),
    'c.txt': 'Je zit 4 minuten in de cel.\n',
  });
  try {
    const p = spawnSync(process.execPath, [SCRIPT, '--alleen', d], { encoding: 'utf8' });
    assert.equal(p.status, 0, p.stdout);
    assert.match(p.stdout, /let op .*a\.js:1 \[wij\]/);
    assert.match(p.stdout, /3 bestanden, 4 teksten, 0 fouten, 1 waarschuwingen/);
    const s = spawnSync(process.execPath, [SCRIPT, '--alleen', '--streng', d], { encoding: 'utf8' });
    assert.equal(s.status, 1);
  } finally { weg(d); }
});

test('script: uitzondering in een bestand werkt alleen met een reden', () => {
  const d = map({
    'goed.js': "module.exports = {\n  // tekst-check: uitzondering u-vorm personage speelt een bankmedewerker\n  a: 'Kan ik u helpen?',\n  b: 'Kan ik u nog helpen?',\n};\n",
    'heel.js': "// tekst-check: uitzondering-bestand u-vorm het hele gesprek is een rol van de oplichter\nmodule.exports = { a: 'Kan ik u helpen?', b: 'Wilt u tekenen?' };\n",
    'kaal.js': "module.exports = {\n  a: 'Kan ik u helpen?', // tekst-check: uitzondering u-vorm\n};\n",
  });
  try {
    const uit = T.draai(['--alleen', d]);
    const fouten = uit.fouten.map(v => `${path.basename(v.waar)} ${v.regel}`);
    assert.ok(fouten.includes('goed.js:4 u-vorm'), fouten.join(', '));     // de volgende regel heeft geen uitzondering
    assert.ok(!fouten.includes('goed.js:3 u-vorm'));
    assert.ok(!fouten.some(f => f.startsWith('heel.js')));
    assert.ok(fouten.includes('kaal.js:2 uitzondering'));
    assert.ok(fouten.includes('kaal.js:2 u-vorm'));
    assert.equal(uit.code, 1);
  } finally { weg(d); }
});

test('script: markdown leest de >-regels, koppen, titels, knoppen en tabellen', () => {
  const d = map({
    'site/01-test.md': [
      '# Kop voor de bouwer, geen spelerstekst - met streepje',
      '',
      '> titel: Onderwereld · Een titel die veel te lang is voor een zoekmachine om te tonen',
      '> **Klaar om te spelen?**',
      '> Je begint met {startgeld} onder een brug.',
      '> [OK]',
      '> | Prijs | € 0 | {prijs_vip} |',
      '> Een open punt: [[EIGENAAR: naam]].',
    ].join('\n'),
  });
  try {
    const uit = T.draai(['--alleen', d]);
    const r = uit.fouten.map(v => `${v.waar.split(':').pop()} ${v.regel}`);
    assert.deepEqual(r.sort(), ['3 titel', '4 kop', '4 zinsdeel', '6 knop'].sort());
    assert.equal(uit.open, 1);
  } finally { weg(d); }
});

test('script: zonder bestanden geen fout', () => {
  const d = map({});
  try {
    const uit = T.draai(['--alleen', d]);
    assert.equal(uit.code, 0);
    assert.match(uit.regels.join('\n'), /Geen tekstbestanden gevonden/);
  } finally { weg(d); }
});

test('de definitieve siteteksten in docs/revamp/ontwerp/08-teksten geven 0 fouten', () => {
  const p = spawnSync(process.execPath, [SCRIPT, '--alleen', path.join(WORTEL, 'docs/revamp/ontwerp/08-teksten')], { encoding: 'utf8' });
  assert.equal(p.status, 0, p.stdout);
  assert.match(p.stdout, /19 bestanden, \d+ teksten, 0 fouten/);
  assert.doesNotMatch(p.stdout, /^FOUT/m);
});

test('regels.js werkt ook zonder Node-module (browser): hangt aan OW.tekstregels', () => {
  const vm = require('vm');
  const ctx = { globalThis: {} };
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(WORTEL, 'gedeeld/teksten/regels.js'), 'utf8'), ctx);
  assert.equal(typeof ctx.OW.tekstregels.controleer, 'function');
  assert.deepEqual(ctx.OW.tekstregels.controleer('Je zit in de bajes.').length, 0);
});
