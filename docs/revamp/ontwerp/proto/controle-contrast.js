// Contrast (WCAG) van de tokenparen in Nacht en Dag. Gebruik: node controle-contrast.js tokens.css
const fs=require('fs');const css=fs.readFileSync(process.argv[2],'utf8');
function block(sel){const i=css.indexOf(sel);const s=css.indexOf('{',i);let d=0,j=s;for(;j<css.length;j++){if(css[j]=='{')d++;if(css[j]=='}'){d--;if(!d)break}}return css.slice(s+1,j)}
function vars(b){const o={};for(const m of b.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g))o[m[1]]=m[2];return o}
const nacht=vars(block(':root{'));const dag=Object.assign({},nacht,vars(block(':root[data-thema="dag"]')));
const L=h=>{const c=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const R=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const pairs=[['tekst','bg'],['tekst','vlak'],['tekst-2','vlak'],['tekst-2','vlak-2'],['tekst-3','vlak'],['tekst-3','bg'],['op-messing','messing'],['messing','vlak'],['geld','vlak'],['zwart','vlak'],['bank','vlak'],['energie','vlak'],['gezocht','vlak'],['let-op','vlak'],['vip','vlak'],['hr','hr-vlak'],['hr','vlak'],['z-episch','vlak'],['z-legendarisch','vlak'],['z-zeldzaam','vlak'],['lijn-invoer','vlak'],['lijn-invoer','vlak-2'],['messing-tekst','vlak'],['messing-tekst','bg'],['tekst-3','vlak-2']];
for(const [n,t] of [['Nacht',nacht],['Dag',dag]]){console.log('## '+n);for(const [a,b] of pairs)console.log(`${a} op ${b}: ${t[a]} / ${t[b]} = ${R(t[a],t[b]).toFixed(2)}`)}
