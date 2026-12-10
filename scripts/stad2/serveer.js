// Kleine statische server voor het testen van de stad zonder de spelserver: serveert public/ op 127.0.0.1.
//   node scripts/stad2/serveer.js [poort]        (standaard 3211; gebruik een vrije poort boven 3200)
// Dan: http://127.0.0.1:3211/stad2/stad.html?debug=1
// Ook te gebruiken als module: const { start } = require('./serveer.js'); const s = await start(0); ... s.close()
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const WORTEL = path.join(__dirname, '..', '..', 'public');
const SOORT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };

function start(poort = 3211, wortel = WORTEL) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    const vol = path.join(wortel, p);
    if (!vol.startsWith(wortel)) { res.writeHead(403); return res.end(); }
    fs.stat(vol, (fout, st) => {
      if (fout || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('niet gevonden'); }
      res.writeHead(200, { 'Content-Type': SOORT[path.extname(vol)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Length': st.size });
      fs.createReadStream(vol).pipe(res);
    });
  });
  return new Promise((ok, mis) => {
    server.once('error', mis);
    server.listen(poort, '127.0.0.1', () => ok({ server, poort: server.address().port, close: () => new Promise(r => server.close(r)) }));
  });
}

module.exports = { start };
if (require.main === module) {
  const poort = +process.argv[2] || 3211;
  start(poort).then(s => console.log(`stad2 op http://127.0.0.1:${s.poort}/stad2/stad.html`));
}
