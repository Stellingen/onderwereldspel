#!/usr/bin/env node
'use strict';
// Rekent elke RTP van het casino na met de motoren uit gedeeld/casino/ en controleert de regels uit ontwerp 07 §5 en
// "Hoe we testen" punt 1 (pakket M4-01; was ontwerp/casino-sim/alles.js). Het casino speelt alleen met spelgeld.
//
// Gebruik: node scripts/casino-sim/alles.js [--snel|--groot]     (npm run casino:sim)
//   gewoon  ±2 minuten op 2 kernen: de gewone controle
//   --snel  ±15 s, grotere foutmarges (voor het proberen)
//   --groot ±15 minuten, voor de lanceringsrun (M8-04): Suikerbaron moet dan binnen 96,00 ± 0,1 liggen
// Slots draaien in een eigen proces naast de tafels en de snelle spellen (2 kernen).
// Schrijft uit-<modus>.json en uit-<modus>.txt naast dit script en stopt met code 1 als een regel niet klopt.
//
// Elke rij vergelijkt het gemeten percentage met het ontwerp: "exact" moet op de laatste getoonde decimaal kloppen,
// "sim" binnen vier standaardfouten (vast zaad, dus elke run geeft hetzelfde).
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const H = require('./hulp');
const P = H.DATA, L = P.LIMIETEN, G = P.GRENZEN;
const S = H.schaal(process.argv);
const vlag = S.naam === 'gewoon' ? [] : ['--' + S.naam];

function draai(script) {
  return new Promise((ok, nee) => {
    const p = spawn(process.execPath, [path.join(__dirname, script), '--json', ...vlag], { stdio: ['ignore', 'pipe', 'inherit'] });
    let uit = '';
    p.stdout.on('data', d => { uit += d; });
    p.on('error', nee);
    p.on('close', code => { if (code) nee(new Error(script + ' stopte met code ' + code)); else { try { ok(JSON.parse(uit)); } catch (e) { nee(e); } } });
  });
}

const pct = (x, d = 2) => (x * 100).toFixed(d).replace('.', ',') + '%';

async function main() {
  const t0 = Date.now();
  const [sl, rest] = await Promise.all([draai('slots.js'), draai('tafels.js').then(async t => ({ t, s: await draai('snel.js') }))]);
  const tf = rest.t, sn = rest.s;
  const rijen = [], fout = [], motor = [];

  // ontwerp: exact = op de getoonde decimalen gelijk; sim = binnen 4 standaardfouten
  function rij(spel, rtp, o) {
    const r = Object.assign({ spel, rtp, se: 0, ontwerp: null, soort: 'exact', info: false, decimalen: 2 }, o);
    if (r.ontwerp != null) {
      if (r.soort === 'exact') {
        const marge = 0.5 * 10 ** -(r.decimalen + 2) + 1e-12;
        r.ok = Math.abs(rtp - r.ontwerp) <= marge + 4 * r.se;
      } else {
        r.z = r.se > 0 ? Math.abs(rtp - r.ontwerp) / r.se : Infinity;
        r.ok = r.z <= 4;
      }
      if (!r.ok) fout.push(spel + ': gemeten ' + pct(rtp, r.decimalen + 1) + ', ontwerp ' + pct(r.ontwerp, r.decimalen) + (r.soort === 'sim' ? ' (meer dan 4 standaardfouten)' : ''));
    }
    if (!r.info && (rtp + 4 * r.se < G.rtpMin / 10000 || rtp - 4 * r.se > G.rtpMax / 10000)) fout.push(spel + ' buiten ' + pct(G.rtpMin / 10000) + ' tot ' + pct(G.rtpMax / 10000) + ': ' + pct(rtp));
    rijen.push(r);
    return r;
  }
  // motor tegen rekenmodel
  function tegen(naam, sim, se, verwacht) {
    const z = se > 0 ? Math.abs(sim - verwacht) / se : (Math.abs(sim - verwacht) < 1e-12 ? 0 : Infinity);
    motor.push({ naam, sim, se, verwacht, z });
    if (!(z <= 4)) fout.push('motor wijkt af van het rekenmodel: ' + naam + ' ' + sim.toFixed(5) + ' tegen ' + verwacht.toFixed(5) + ' (z = ' + z.toFixed(2) + ')');
  }

  // ---------- slots
  const zb = sl.suikerbaron, vd = sl.visdief, dr = sl.draak;
  rij('Suikerbaron', zb.rtp, { se: zb.se, ontwerp: 0.96, soort: 'sim' });
  rij('Suikerbaron bonus kopen (' + zb.koopPrijs + '×)', zb.koop, { se: zb.koopSe, ontwerp: 0.95, soort: 'sim' });
  rij('Suikerbaron ante (' + zb.antePrijs + '% inzet, bonus 1 op ' + Math.round(zb.anteEen_op) + ')', zb.ante, { se: zb.anteSe, ontwerp: 0.9455, soort: 'sim' });
  rij('Visdief', vd.rtp, { se: vd.se, ontwerp: 0.96, decimalen: 1, bron: 'exact − afkap' });
  rij('Visdief zonder de grens van 10.000×', vd.rtpZonderGrens, { ontwerp: 0.9602, info: true });
  rij('Visdief bonus kopen (' + vd.koopPrijs + '×)', vd.koop, { se: vd.se, ontwerp: 0.9575, bron: 'exact − afkap' });
  rij('Visdief ante (' + vd.antePrijs + '% inzet, bonus 1 op ' + Math.round(vd.anteEen_op) + ')', vd.ante, { se: vd.se, ontwerp: 0.9594, bron: 'exact − afkap' });
  rij('Gouden Draak', dr.rtp, { se: dr.se, ontwerp: 0.96, bron: 'exact − afkap' });
  rij('Gouden Draak gratis spins kopen (' + dr.koopPrijzen.fs + '×)', dr.koopFs, { ontwerp: 0.957 });
  rij('Gouden Draak muntenbonus kopen (' + dr.koopPrijzen.munten + '×)', dr.koopMunten, { ontwerp: 0.9585 });
  for (const [n, x, se] of [['Visdief', vd, vd.se], ['Gouden Draak', dr, dr.se]]) {
    if (Math.abs(x.rtp - G.slotDoel / 10000) > 0.0005 + 4 * se) fout.push(n + ': RTP ' + pct(x.rtp, 3) + ' verder dan 0,05 van 96%');
  }
  if (zb.koop - 4 * zb.koopSe > zb.rtp) fout.push('Suikerbaron: bonus kopen betaalt beter dan draaien');
  if (vd.koop > vd.rtp) fout.push('Visdief: bonus kopen betaalt beter dan draaien');
  if (zb.ante - 4 * zb.anteSe > zb.rtp) fout.push('Suikerbaron: ante betaalt beter dan draaien');
  if (vd.ante > vd.rtp) fout.push('Visdief: ante betaalt beter dan draaien');
  if (dr.koopFs > dr.rtp || dr.koopMunten > dr.rtp) fout.push('Gouden Draak: bonus kopen betaalt beter dan draaien');
  for (const [naam, c] of Object.entries(sl.controle.uit)) motor.push({ naam, sim: c.sim, se: c.se, verwacht: c.exact, z: c.z });
  for (const f of sl.controle.fout) fout.push('motor wijkt af van het rekenmodel: ' + f);

  // ---------- snel
  const mi = sn.mijnenveld;
  rij('Mijnenveld (elke stap, vóór afronding)', mi.exactFout === 0 ? 0.97 : 0, { ontwerp: 0.97 });
  rij('Mijnenveld, laagste stap bij € 1 inzet', mi.laagsteRtp['€1'], { ontwerp: 0.9625 });
  rij('Mijnenveld, laagste stap bij € 10 inzet', mi.laagsteRtp['€10'], { ontwerp: 0.9694 });
  for (const f of mi.fout) fout.push('Mijnenveld: ' + f);
  tegen('Mijnenveld hele rondes (€ 10)', mi.motor.rtp, mi.motor.se, mi.motor.verwacht);
  const hv = sn.hoogvlieger;
  rij('Hoogvlieger (elk doel)', hv.exactAfwijking < 1e-9 ? 0.97 : 0, { ontwerp: 0.97 });
  if (hv.exactAfwijking > 1e-9) fout.push('Hoogvlieger: P(c ≥ x) is niet 0,97/x');
  for (const x of ['1.01', '2', '10']) tegen('Hoogvlieger automatisch op ' + x.replace('.', ',') + '×', hv.motor[x].rtp, hv.motor[x].se, 0.97);
  for (const k in hv.venster) {
    const v = hv.venster[k];
    if (v.script > 0) fout.push('Hoogvlieger: een script dat het knalbericht afwacht wint bij ' + k);
    if (k.endsWith('venster') && v.rtp + 4 * v.se < 0.96) fout.push('Hoogvlieger: eerlijke speler krijgt te weinig bij ' + k + ': ' + pct(v.rtp));
  }
  const kr = sn.kraslot;
  rij('Krasloten', kr.rtp, { ontwerp: 0.95 });
  tegen('Krasloten hele kaarten', kr.motor.rtp, kr.motor.se, kr.rtp);
  if (kr.fouteKaarten || kr.hoogBedragTweeKeer) fout.push('Krasloten: kaartmaker maakt foute kaarten of bijna-prijzen');

  // ---------- tafels
  const bj = tf.blackjack;
  rij('Blackjack (Spiekbriefje)', bj.rtp, { se: bj.se, ontwerp: 0.9958, soort: 'sim' });
  rij('Perfect Pairs', tf.bijzetten.perfectPairs, { ontwerp: 0.9711 });
  rij('21+3', tf.bijzetten.eenentwintigPlus3, { ontwerp: 0.9538 });
  const ro = tf.roulette;
  rij('Roulette (nummers tot dozijnen, groepen)', ro.binnen.min, { ontwerp: 0.973 });
  rij('Roulette kansvakken met la partage', ro.kansen.min, { ontwerp: 0.9865 });
  if (ro.posities !== 157 || ro.binnen.min !== ro.binnen.max || ro.kansen.min !== ro.kansen.max) fout.push('Roulette: niet alle 157 posities hebben dezelfde RTP');
  tegen('Roulette nummer', tf.rouletteMotor.nummer.m, tf.rouletteMotor.nummer.se, 36 / 37);
  tegen('Roulette rood', tf.rouletteMotor.rood.m, tf.rouletteMotor.rood.se, 73 / 74);
  const ba = tf.baccarat;
  rij('Baccarat Speler', ba.speler, { ontwerp: 0.9876 });
  rij('Baccarat Bank (95 cent per euro)', ba.bank, { ontwerp: 0.9894 });
  rij('Baccarat Gelijk (9:1)', ba.gelijk, { ontwerp: 0.9516 });
  for (const k of ['speler', 'bank', 'gelijk']) tegen('Baccarat ' + k, tf.baccaratMotor[k].m, tf.baccaratMotor[k].se, ba[k]);
  const vp = tf.videopoker;
  rij('Videopoker 9/6 (beste keuze)', vp.rtp, { ontwerp: 0.9954 });
  if (vp.motorAnders) fout.push('Videopoker: besteVast() van de motor kiest anders dan het rekenmodel bij ' + vp.motorAnders + ' handen');
  const he = tf.holdem, ref = 0.0216;
  rij("Hold'em per ante (beste keuze, referentie)", 1 - ref, { ontwerp: 0.9784 });
  rij("Hold'em per ante (vuistregel, ter info)", 1 - he.vuistregel.huisvoordeel, { info: true, soort: 'sim' });
  rij("Hold'em per ante (altijd meespelen, ter info)", 1 - he.altijdMeespelen.huisvoordeel, { se: he.altijdMeespelen.se, info: true, soort: 'sim' });
  if (ref < he.besteKeuze.huisvoordeelOnder - 0.004 || ref > he.besteKeuze.huisvoordeelBoven + 0.004) fout.push("Hold'em: referentie 2,16% valt buiten de geneste grenzen");
  tegen("Hold'em hele rondes met de vuistregel", 1 - he.motorVuistregel.huisvoordeel, Math.sqrt(he.motorVuistregel.se ** 2 + he.altijdMeespelen.se ** 2), 1 - he.vuistregel.huisvoordeel);
  const OK_HANDEN = [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 36, 4];
  if (!OK_HANDEN.every((x, i) => tf.handen[i] === x)) fout.push('Handwaardering telt verkeerd over de 2.598.960 handen');
  // lanceringsrun: ook alle 133.784.560 handen van 7 kaarten (A04 §5)
  const OK_7 = [23294460, 58627800, 31433400, 6461620, 6180020, 4047644, 3473184, 224848, 37260, 4324];
  if (tf.handen7 && !OK_7.every((x, i) => tf.handen7[i] === x)) fout.push('Handwaardering telt verkeerd over de 133.784.560 handen van 7 kaarten');

  // ---------- rad
  const rad = sn.rad;
  tegen('Rad (U per draai)', rad.motor.U, rad.motor.se, rad.verwachtU);
  if (Math.abs(rad.verwachtU - 0.1794) > 1e-9) fout.push('Rad: verwachte waarde ' + rad.verwachtU + ' U, ontwerp 0,179 U');
  if (rad.alsDeelVanDaginkomen > 0.03) fout.push('Rad: meer dan 3% van het daginkomen');

  // ---------- verlies per uur op de hoogste inzet van je rang (geen kaart, Gratis), op elke rang
  // Tot 19 december: ≤ 0,75 × eigen uurinkomen bij g × U. Sinds slotblik S6 (besluit groepsleiding) volgt de hoogste inzet
  // een vaste rij in euro's (€ 50 tot € 5.000, casino-data RANG_DRAAI): op vol tempo verlies je dan hooguit ±12 U per uur.
  // Wat blijft: de huisgrens per dag houdt het verlies tegen, en die mag op vol tempo niet binnen twee uur vol zijn.
  const E = require('../../gedeeld/regels/eenheden');
  const huis = { suikerbaron: 1 - zb.rtp, visdief: 1 - vd.rtp, draak: 1 - dr.rtp, hoogvlieger: 0.03, mijnenveld: 0.03, kraslot: 1 - kr.rtp, roulette: 1 / 37,
    blackjack: 1 - bj.rtp, baccarat: 1 - ba.bank, videopoker: 1 - vp.rtp, holdem: he.vuistregel.huisvoordeel };
  const perUur = {};
  for (const s in L.rondesPerUur) {
    for (let r = 0; r < P.RANG_DRAAI.length; r++) {
      const lim = P.limieten(r, 'gratis'), U = E.U(r);
      const v = L.rondesPerUur[s] * lim.maxInzet[s] * huis[s];          // centen per uur
      if (!perUur[s] || v / U > perUur[s].verliesU) perUur[s] = { rang: r, maxInzetU: lim.maxInzet[s] / U, verliesU: v / U };
      if (v * 2 > lim.dagVerlies) fout.push(s + ' rang ' + r + ': de huisgrens per dag is op vol tempo binnen twee uur vol');
    }
  }

  // ---------- uitvoer
  const duur = (Date.now() - t0) / 1000;
  const uit = { modus: S.naam, duurSec: duur, rijen, motor, details: { slots: sl, tafels: tf, snel: sn, perUur }, fouten: fout };
  fs.writeFileSync(path.join(__dirname, 'uit-' + S.naam + '.json'), JSON.stringify(uit, null, 1) + '\n');
  const regels = []; const w = s => { regels.push(s); console.log(s); };
  w('Casino: alleen spelgeld. Modus ' + S.naam + '.');
  w('Spel'.padEnd(52) + 'gemeten'.padStart(9) + '   ±2se ' + 'ontwerp'.padStart(9) + '  toets');
  for (const r of rijen) {
    const toets = r.ontwerp == null ? (r.info ? 'ter info' : '') : r.soort === 'sim' ? 'sim, z = ' + r.z.toFixed(2).replace('.', ',') : (r.bron || 'exact');
    w(r.spel.padEnd(52) + pct(r.rtp, 2).padStart(9) + '  ' + (r.se ? ('±' + (2 * r.se * 100).toFixed(2).replace('.', ',')) : '  -  ').padStart(6) + ' ' +
      (r.ontwerp == null ? '' : pct(r.ontwerp, r.decimalen)).padStart(9) + '  ' + toets + (r.ok === false ? '  FOUT' : ''));
  }
  w('');
  w('Motor tegen rekenmodel (z = afstand in standaardfouten, grens 4):');
  for (const m of motor) w('  ' + m.naam.padEnd(44) + ' z = ' + m.z.toFixed(2).replace('.', ','));
  w('');
  w('Slots, gevoel (' + sl.gevoel.suikerbaron.rondes + ' rondes per slot): σ / raak / meer dan inzet / bonus 1 op / mediaan / p99');
  for (const n of ['suikerbaron', 'visdief', 'draak']) { const g = sl.gevoel[n]; w('  ' + n.padEnd(12) + g.sigma.toFixed(1).replace('.', ',') + ' / ' + pct(g.raak, 1) + ' / ' + pct(g.meerDanInzet, 1) + ' / ' + g.bonusEen_op.toFixed(0) + ' / ' + g.bonusMediaan.toFixed(0) + '× / ' + g.bonusP99.toFixed(0) + '×'); }
  w("Hold'em beste keuze: geneste grenzen " + pct(he.besteKeuze.huisvoordeelOnder) + ' tot ' + pct(he.besteKeuze.huisvoordeelBoven) + ' huisvoordeel, referentie ' + pct(ref));
  w('Hoogvlieger met de hand op 2× (venster): ' + Object.entries(hv.venster).filter(([k]) => k.endsWith('venster')).map(([k, v]) => k.split(' ')[0] + ' ' + pct(v.rtp)).join(', ') +
    '; zonder venster: ' + Object.entries(hv.venster).filter(([k]) => k.endsWith('geen')).map(([k, v]) => k.split(' ')[0] + ' ' + pct(v.rtp)).join(', ') + '; script: 0');
  w('Handwaardering: alle 2.598.960 handen van 5 kaarten ' + (OK_HANDEN.every((x, i) => tf.handen[i] === x) ? 'kloppen per soort' : 'KLOPPEN NIET') +
    (tf.handen7 ? '; alle 133.784.560 van 7 kaarten ' + (OK_7.every((x, i) => tf.handen7[i] === x) ? 'kloppen per soort' : 'KLOPPEN NIET') : ''));
  w('Rad: verwachte waarde ' + rad.verwachtU.toFixed(3).replace('.', ',') + ' U per draai (' + pct(rad.alsDeelVanDaginkomen) + ' van het daginkomen)');
  w('Verlies per uur op maximale inzet (U): ' + Object.entries(perUur).map(([k, v]) => k + ' ' + v.verliesU.toFixed(2).replace('.', ',')).join(', '));
  w('Duur ' + Math.round(duur) + ' s');
  w(fout.length ? 'FOUTEN:\n' + fout.join('\n') : 'Alle regels kloppen.');
  fs.writeFileSync(path.join(__dirname, 'uit-' + S.naam + '.txt'), regels.join('\n') + '\n');
  process.exit(fout.length ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(2); });
