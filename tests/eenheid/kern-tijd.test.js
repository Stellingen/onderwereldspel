'use strict';
// M1-02: gedeeld/tijd.js (dagwissel 05:00 Europe/Amsterdam, FEITEN §1) en gedeeld/stand-schema.js (ontwerp 02 §3.1, §8.6).
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../../gedeeld/tijd');
const SCHEMA = require('../../gedeeld/stand-schema');

const iso = ms => new Date(ms).toISOString();

test('speldag wisselt om 05:00 Amsterdam, in de winter en in de zomer', () => {
  // winter (UTC+1): 05:00 Amsterdam = 04:00 UTC
  assert.equal(T.dag(Date.UTC(2026, 11, 10, 3, 59, 59)), '2026-12-09');
  assert.equal(T.dag(Date.UTC(2026, 11, 10, 4, 0, 0)), '2026-12-10');
  assert.equal(iso(T.dagBegin(Date.UTC(2026, 11, 10, 3, 0))), '2026-12-09T04:00:00.000Z');
  assert.equal(iso(T.volgendeWissel(Date.UTC(2026, 11, 10, 3, 0))), '2026-12-10T04:00:00.000Z');
  assert.equal(iso(T.volgendeWissel(Date.UTC(2026, 11, 10, 4, 0))), '2026-12-11T04:00:00.000Z', 'precies op de wissel: de volgende');
  // zomer (UTC+2): 05:00 = 03:00 UTC
  assert.equal(T.dag(Date.UTC(2026, 6, 1, 2, 59)), '2026-06-30');
  assert.equal(iso(T.volgendeWissel(Date.UTC(2026, 6, 1, 12))), '2026-07-02T03:00:00.000Z');
  // jaarwissel
  assert.equal(T.dag(Date.UTC(2027, 0, 1, 3, 0)), '2026-12-31');
});

test('nachten van de klokwissel: de dag duurt 23 of 25 uur', () => {
  // zomertijd in: zondag 29 maart 2026 om 02:00 → 03:00
  const voor = T.dagBegin(Date.UTC(2026, 2, 28, 12));
  const na = T.volgendeWissel(Date.UTC(2026, 2, 28, 12));
  assert.equal(iso(voor), '2026-03-28T04:00:00.000Z');
  assert.equal(iso(na), '2026-03-29T03:00:00.000Z');
  assert.equal(na - voor, 23 * 3600e3);
  // wintertijd in: zondag 25 oktober 2026
  const b = T.dagBegin(Date.UTC(2026, 9, 24, 12)), e = T.volgendeWissel(Date.UTC(2026, 9, 24, 12));
  assert.equal(e - b, 25 * 3600e3);
});

test('week begint maandag 05:00', () => {
  assert.equal(iso(T.weekBegin(Date.UTC(2026, 11, 10, 12))), '2026-12-07T04:00:00.000Z');   // donderdag
  assert.equal(iso(T.weekBegin(Date.UTC(2026, 11, 7, 3, 0))), '2026-11-30T04:00:00.000Z');  // maandag vóór 05:00
  assert.equal(iso(T.weekBegin(Date.UTC(2026, 11, 13, 22))), '2026-12-07T04:00:00.000Z');   // zondagavond
});

test('weergave volgens FEITEN §10: 4:05, 3 uur 15 min, 2 dagen 4 uur, klok 14:32', () => {
  assert.equal(T.duur(245000), '4:05');
  assert.equal(T.duur(244001), '4:05', 'naar boven afgerond');
  assert.equal(T.duur(0), '0:00');
  assert.equal(T.duur(-5000), '0:00');
  assert.equal(T.duur(59 * 60e3 + 59e3), '59:59');
  assert.equal(T.duur(3600e3), '1 uur');
  assert.equal(T.duur(3 * 3600e3 + 15 * 60e3), '3 uur 15 min');
  assert.equal(T.duur(86400e3), '1 dag');
  assert.equal(T.duur(2 * 86400e3 + 4 * 3600e3), '2 dagen 4 uur');
  assert.equal(T.klok(Date.UTC(2026, 11, 10, 13, 32)), '14:32');
  assert.equal(T.klok(Date.UTC(2026, 6, 10, 12, 5)), '14:05');
});

test('stand: leeg is geldig en klein; elke fout geeft het pad', () => {
  const s = SCHEMA.leeg();
  const c = SCHEMA.controleer(s);
  assert.equal(c.ok, true);
  assert.ok(c.bytes < SCHEMA.STREEF_BYTES);
  const fout = (wijzig, pad) => {
    const x = SCHEMA.leeg(); wijzig(x);
    const r = SCHEMA.controleer(x);
    assert.equal(r.ok, false, pad);
    assert.equal(r.pad, pad);
  };
  fout(x => { x.cash = 5; }, 'cash');                              // niets met waarde, geen onbekende velden
  fout(x => { x.profiel.bijnaam = 'x'.repeat(25); }, 'profiel.bijnaam');
  fout(x => { x.inst.thema = 'roze'; }, 'inst.thema');
  fout(x => { x.inst.geluid = [1, 2, 0]; }, 'inst.geluid.1');
  fout(x => { x.inst.geluid = [1, 1]; }, 'inst.geluid');
  fout(x => { x.ui.laatste = 'https://elders.nl'; }, 'ui.laatste');
  fout(x => { x.log = Array.from({ length: 31 }, () => ({ m: 'a', c: '', t: 1 })); }, 'log');
  fout(x => { x.profiel.char = JSON.parse('{"__proto__": {"x": 1}}'); }, 'profiel.char.__proto__');
  fout(x => { x.profiel.char = { constructor: 1 }; }, 'profiel.char.constructor');
  fout(x => { x.profiel.char = { a: Infinity }; }, 'profiel.char.a');
  fout(x => { x.profiel.char = { a: { b: { c: { d: { e: { f: { g: { h: 1 } } } } } } } }; }, 'profiel.char.a.b.c.d.e.f.g');
  fout(x => { delete x.inst; }, 'inst');
  const groot = SCHEMA.leeg();
  groot.profiel.char = { a: 'x'.repeat(70000) };
  assert.deepEqual(SCHEMA.controleer(groot), { ok: false, pad: '(stand)', reden: 'te groot' });
  assert.equal(SCHEMA.utf8Lengte('€é'), 5);
});

test('stand: migreren vult aan, gooit niets weg wat past en geeft altijd een geldige stand', () => {
  for (const x of [null, 5, 'tekst', [], {}, { v: 99 }, { profiel: 'kapot' }]) assert.equal(SCHEMA.controleer(SCHEMA.migreer(x)).ok, true);
  const m = SCHEMA.migreer({ profiel: { bijnaam: 'Mo', gids: 'kapot' }, inst: { thema: 'dag' }, cash: 999 });
  assert.equal(m.profiel.bijnaam, 'Mo');
  assert.equal(m.profiel.gids, 0, 'kapot veld wordt de standaard');
  assert.equal(m.inst.thema, 'dag');
  assert.equal(m.cash, undefined, 'oude velden met waarde verdwijnen');
  assert.equal(m.v, SCHEMA.VERSIE);
  // een geldige stand blijft precies gelijk (zelfde JSON: anders slaat de schil na elke start op)
  const s = SCHEMA.leeg(); s.inst.zuinig = true; s.log.push({ m: 'x', c: 'goed', t: 5 });
  assert.equal(JSON.stringify(SCHEMA.migreer(JSON.parse(JSON.stringify(s)))), JSON.stringify(s));
});
