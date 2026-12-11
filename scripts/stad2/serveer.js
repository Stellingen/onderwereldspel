// Kleine statische server voor het testen van de stad zonder de spelserver: serveert public/ op 127.0.0.1, met gzip voor
// tekst (zoals compression() op de echte server) en `immutable` voor chunks/<bouwhash>/.
//   node scripts/stad2/serveer.js [poort]        (standaard 3211; gebruik een vrije poort boven 3200)
// Dan: http://127.0.0.1:3211/stad2/stad.html?debug=1
// Ook te gebruiken als module: const { start } = require('./serveer.js'); const s = await start(0); ... s.close()
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const GZ = new Map();

const WORTEL = path.join(__dirname, '..', '..', 'public');
const GEDEELD = path.join(__dirname, '..', '..', 'gedeeld');
const SOORT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };

function start(poort = 3211, wortel = WORTEL) {
  const teller = { bytes: 0, verzoeken: 0 };
  const server = http.createServer((req, res) => {
    teller.verzoeken++;
    const url = new URL(req.url, 'http://x');
    let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    // /gedeeld/persoon/ (het personagemodel dat wezens/ los laadt) komt uit de map gedeeld/ naast public/
    const gedeeld = /^gedeeld[/\\]persoon[/\\]/.test(p), basis = gedeeld ? GEDEELD : wortel;
    const vol = path.join(basis, gedeeld ? p.replace(/^gedeeld[/\\]/, '') : p);
    if (!vol.startsWith(basis)) { res.writeHead(403); return res.end(); }
    fs.stat(vol, (fout, st) => {
      if (fout || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('niet gevonden'); }
      const ext = path.extname(vol), soort = SOORT[ext] || 'application/octet-stream';
      // tekst gzip zoals de echte server (compression); .bin is al gzip en gaat als gewone bytes (04 §3.5)
      const kopIn = { 'Content-Type': soort, 'Cache-Control': /\/chunks\/[0-9a-f]{12}\//.test(url.pathname) ? 'public, max-age=31536000, immutable' : 'no-cache' };
      if (/^(text|application\/json)/.test(soort) && /gzip/.test(req.headers['accept-encoding'] || '')) {
        const sleutel = vol + ':' + st.mtimeMs; let z = GZ.get(sleutel);
        if (!z) { z = zlib.gzipSync(fs.readFileSync(vol), { level: 6 }); GZ.set(sleutel, z); }
        teller.bytes += z.length;
        res.writeHead(200, { ...kopIn, 'Content-Encoding': 'gzip', 'Content-Length': z.length, Vary: 'Accept-Encoding' }); return res.end(z);
      }
      teller.bytes += st.size;
      res.writeHead(200, { ...kopIn, 'Content-Length': st.size });
      fs.createReadStream(vol).pipe(res);
    });
  });
  return new Promise((ok, mis) => {
    server.once('error', mis);
    server.listen(poort, '127.0.0.1', () => ok({ server, teller, poort: server.address().port, close: () => new Promise(r => { server.closeAllConnections?.(); server.close(r); }) }));
  });
}

module.exports = { start };
if (require.main === module) {
  const poort = +process.argv[2] || 3211;
  start(poort).then(s => console.log(`stad2 op http://127.0.0.1:${s.poort}/stad2/stad.html`));
}
