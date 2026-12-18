#!/usr/bin/env node
'use strict';
// De pre-deploystap van Railway (railway.json preDeployCommand) in één opdracht: eerst de database aanmaken als hij er
// nog niet is (scripts/db-maak.js), dan de migraties (server/db/migreer.js). Eén node-proces in plaats van twee opdrachten
// met &&: Railway voert een preDeployCommand niet altijd via een shell uit, en dan valt alles na && stil weg.
// Stopt met de foutcode van de eerste stap die mislukt; dan gaat de uitrol niet door. Drukt nooit een URL of wachtwoord af.

const { spawnSync } = require('child_process');
const path = require('path');

for (const stap of ['scripts/db-maak.js', 'server/db/migreer.js']) {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', stap)], { stdio: 'inherit', env: process.env });
  if (r.status !== 0) {
    console.error(`Voor de uitrol: ${stap} mislukt (code ${r.status === null ? r.signal : r.status}).`);
    process.exit(r.status || 1);
  }
}
