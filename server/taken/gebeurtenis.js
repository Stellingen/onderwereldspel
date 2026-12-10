'use strict';
// Taak gebeurtenis (M2-07, ontwerp 01 §2.1 en §9.7, FEITEN §9): elke 10 minuten.
//
// Plant de kleine gebeurtenissen van vandaag en morgen (2 per speldag, elk 4 uur, 6 uur vooraf in de nieuwsbalk) in de
// tabel `gebeurtenis`. Welke, waar en hoe laat volgt uit gedeeld/data/doelen.js kleinVanDag(dag): elke server plant
// dezelfde, en `ref` is uniek, dus twee keer draaien (of twee servers) zet niets dubbel. Morgen staat er altijd ruim
// voor de aankondiging (6 uur vooraf) al in.
//
// actief(q, nu) geeft wat nu geldt (kleine gebeurtenissen uit de tabel plus het weekritme, dat vast is) met het effect.
// De routes van klus, dealen en markt lezen dat zelf en passen het effect toe (voorstel aan de eigenaars, zie M2-07);
// aangekondigd(q, nu) is wat de nieuwsbalk toont.

const D = require('../../gedeeld/data/doelen');
const TIJD = require('../../gedeeld/tijd');

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const rijen = (q, sql, p) => (typeof q.q === 'function' ? q.q(sql, p) : q.query(sql, p).then(r => r[0]));

async function plan(q, nu) {
  const vandaag = TIJD.dag(nu);
  let nieuw = 0;
  for (const dag of [vandaag, D.plusDagen(vandaag, 1)]) {
    for (const g of D.kleinVanDag(dag)) {
      const r = await rijen(q, `INSERT IGNORE INTO gebeurtenis (ref, soort, deel, aangekondigd_op, start_op, eind_op, effect, gepland_op)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [g.ref, g.soort, g.deel, new Date(g.aangekondigd), new Date(g.start), new Date(g.eind),
        JSON.stringify(g.effect), new Date(nu)]);
      nieuw += r.affectedRows || 0;
    }
  }
  return nieuw;
}

function vorm(r) {
  const k = D.KLEIN.find(x => x.id === r.soort);
  const naam = { ams: 'Amsterdam', utr: 'Utrecht', rdam: 'Rotterdam' };
  return {
    ref: r.ref, soort: r.soort, naam: k ? k.naam : r.soort, deel: r.deel || null,
    tekst: k ? k.tekst.replace('{deel}', r.deel ? naam[r.deel] : '') : '',
    effect: typeof r.effect === 'string' ? JSON.parse(r.effect) : r.effect,
    aangekondigd: ms(r.aangekondigd_op), start: ms(r.start_op), eind: ms(r.eind_op), klein: true
  };
}

// weekritme rond nu (gisteren tot en met morgen, voor de uitgaansavond die na middernacht doorloopt)
function ritme(nu) {
  const d = TIJD.dag(nu);
  return [-1, 0, 1].flatMap(i => D.weekritmeVanDag(D.plusDagen(d, i)).map(x => Object.assign(x, { klein: false })));
}

// wat nu geldt: start <= nu < eind
async function actief(q, nu) {
  const r = await rijen(q, 'SELECT * FROM gebeurtenis WHERE start_op <= ? AND eind_op > ? ORDER BY start_op', [new Date(nu), new Date(nu)]);
  return r.map(vorm).concat(ritme(nu).filter(x => x.start <= nu && x.eind > nu));
}

// wat de nieuwsbalk toont: aangekondigd en nog niet voorbij
async function aangekondigd(q, nu) {
  const r = await rijen(q, 'SELECT * FROM gebeurtenis WHERE aangekondigd_op <= ? AND eind_op > ? ORDER BY start_op', [new Date(nu), new Date(nu)]);
  return r.map(vorm).concat(ritme(nu).filter(x => x.aangekondigd <= nu && x.eind > nu)).sort((a, b) => a.start - b.start);
}

async function doe(ctx, nu) {
  return { nieuw: await plan(ctx.db, nu) };
}

module.exports = { naam: 'gebeurtenis', elkeMs: 10 * 60 * 1000, doe, plan, actief, aangekondigd };
