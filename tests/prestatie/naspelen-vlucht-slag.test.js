'use strict';
// A2-6: in een echte browser (echte tijd, processor 4 × vertraagd, toets en tik, mens en snel drukken) krijgt een gespeeld
// spel op de server dezelfde uitslag als op het scherm. Uitleg en bots: tests/speel/mg/naspelen-browser-hulp.js.
const test = require('node:test');
const N = require('../speel/mg/naspelen-browser-hulp');
N.voorbereid(test);
N.toets(test, ['rennen', 'plankgas']);
N.toetsSlag(test);
