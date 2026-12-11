'use strict';
// Een eigen serverproces starten voor één test (M0-01), naast de vaste testserver op 3199.
// Gebruik een vrije poort boven 3200. Alleen het eigen proces wordt gestopt.

const { spawn } = require('child_process');
const path = require('path');

const INDEX = path.join(__dirname, '..', '..', 'server', 'index.js');

// env van de test zelf, zonder database- of geheiminstellingen die van buiten meekomen
function schoneEnv(extra) {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (/^(OW_|MYSQL_|JWT_|NODE_ENV$|PORT$)/.test(k)) continue;
    env[k] = v;
  }
  return Object.assign(env, { OW_HOST: '127.0.0.1' }, extra);
}

const slaap = ms => new Promise(r => setTimeout(r, ms));

// start server/index.js; wacht tot hij luistert (of tot hij stopt). Geeft {url, stop(), uitvoer(), klaar}.
async function startServer({ poort, env = {}, wachtMs = 60000 } = {}) {   // luistert pas na de database (server/index.js)
  if (!poort || poort <= 3200) throw new Error('kies een eigen poort boven 3200');
  const kind = spawn(process.execPath, [INDEX], { env: schoneEnv(Object.assign({ PORT: String(poort) }, env)), stdio: ['ignore', 'pipe', 'pipe'] });
  let uit = '';
  kind.stdout.on('data', d => { uit += d; });
  kind.stderr.on('data', d => { uit += d; });
  let gestopt = null;
  const einde = new Promise(r => kind.on('exit', (code, sig) => { gestopt = { code, sig }; r(gestopt); }));
  const url = `http://127.0.0.1:${poort}`;
  const tot = Date.now() + wachtMs;
  while (Date.now() < tot && !gestopt) {
    if (/"server luistert"/.test(uit)) break;
    await slaap(50);
  }
  return {
    url, kind, einde,
    gestopt: () => gestopt,
    uitvoer: () => uit,
    async stop() {
      if (gestopt) return gestopt;
      kind.kill('SIGTERM');
      const t = setTimeout(() => { if (!gestopt) kind.kill('SIGKILL'); }, 12000);
      const r = await einde;
      clearTimeout(t);
      return r;
    }
  };
}

// wachten tot een voorwaarde waar is (geen vaste pauzes in tests)
async function wachtOp(fn, { ms = 10000, stap = 50 } = {}) {
  const tot = Date.now() + ms;
  let laatste;
  while (Date.now() < tot) {
    try { laatste = await fn(); if (laatste) return laatste; } catch (e) { laatste = e; }
    await slaap(stap);
  }
  throw new Error(`wachtOp: voorwaarde niet gehaald binnen ${ms} ms`);
}

module.exports = { startServer, wachtOp, schoneEnv };
