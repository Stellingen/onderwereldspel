// Snelle spellen narekenen: Mines (exact + simulatie), Hoogvlieger als crashspel (exact + simulatie), krasloten (exact),
// dagelijks rad (verwachte waarde in U). Gebruik: node snel.js [--snel]
const {maak}=require('./rng');
const P=require('./params');
const snel=process.argv.includes('--snel');

// ---------- Mines: 5×5, m bommen. Vermenigvuldiger na k veilige vakjes = floor(RTP / kans × 100) / 100.
// Een stap wordt alleen aangeboden zolang de vermenigvuldiger ≤ maxMult; daarna wordt automatisch uitbetaald.
function minesTabel(m){const M=P.mines;const rij=[];let kans=1;
 for(let k=1;k<=25-m;k++){kans*=(25-m-(k-1))/(25-(k-1));const mult=Math.floor(M.rtp/kans*100+1e-9)/100;if(mult>M.maxMult)break;rij.push({k,kans,mult,rtp:mult*kans})}
 return rij}
function mines(){const uit={};for(const m of P.mines.bommen){const r=minesTabel(m);
  uit[m]={stappen:r.length,eersteMult:r[0].mult,hoogsteMult:r[r.length-1].mult,rtpMin:Math.min(...r.map(x=>x.rtp)),rtpMax:Math.max(...r.map(x=>x.rtp))}}
 // simulatie: bommen echt leggen, speler kiest een willekeurig doel en willekeurige vakjes
 const rng=maak('mines'),N=snel?3e5:3e6;let inz=0,terug=0,terug2=0,theorie=0;
 for(let i=0;i<N;i++){const m=P.mines.bommen[i%P.mines.bommen.length],tab=minesTabel(m),doel=1+Math.floor(rng()*tab.length);
  const vak=[...Array(25).keys()];for(let j=24;j>0;j--){const q=Math.floor(rng()*(j+1));[vak[j],vak[q]]=[vak[q],vak[j]]}
  const bom=new Set(vak.slice(0,m));const volg=[...Array(25).keys()];for(let j=24;j>0;j--){const q=Math.floor(rng()*(j+1));[volg[j],volg[q]]=[volg[q],volg[j]]}
  let ok=true;for(let j=0;j<doel;j++)if(bom.has(volg[j])){ok=false;break}
  inz++;if(ok){terug+=tab[doel-1].mult;terug2+=tab[doel-1].mult**2}theorie+=tab[doel-1].rtp}
 const gm=terug/inz;uit.simulatie={rondes:N,rtp:gm,se:Math.sqrt((terug2/inz-gm*gm)/inz),verwacht:theorie/inz};return uit}

// ---------- Hoogvlieger (crash). Knalpunt c = floor(100 × RTP / (1 − U)) / 100, minimaal 1,00, maximaal P.max.
// U = 52 bits uit de servertrekking. Uitstappen op x (≥ 1,01) wint als c ≥ x. Dan is P(c ≥ x) = RTP / x, dus RTP voor elk doel gelijk.
function knalpunt(U){const H=P.hoogvlieger;const c=Math.floor(100*H.rtp/(1-U))/100;return Math.min(H.max,Math.max(1,c))}
function hoogvlieger(){const H=P.hoogvlieger,rng=maak('crash'),N=snel?2e6:2e7;const doelen=[1.01,1.5,2,3,10,100,1000];
 const win=doelen.map(()=>0);let duur2=0,direct=0,mediaan=[];
 for(let i=0;i<N;i++){const U=(Math.floor(rng()*2**26)*2**26+Math.floor(rng()*2**26))/2**52;const c=knalpunt(U);
  if(c<1.01)direct++;doelen.forEach((x,j)=>{if(c>=x)win[j]++});
  duur2+=Math.log(Math.min(c,2))/H.groei;if(i<2e5)mediaan.push(c)}
 mediaan.sort((a,b)=>a-b);
 return {rondes:N,rtpPerDoel:Object.fromEntries(doelen.map((x,j)=>[x,{sim:win[j]/N*x,exact:x>=1.01?H.rtp:null}])),
  directKnal:direct/N,directKnalExact:1-H.rtp/1.01,mediaanKnal:mediaan[mediaan.length>>1],
  secondenTot:{'2x':Math.log(2)/H.groei,'10x':Math.log(10)/H.groei,'100x':Math.log(100)/H.groei,'1000x':Math.log(1000)/H.groei},
  gemDuurBijDoel2x:duur2/N}}

// ---------- Krasloten: de server trekt de prijs uit de tabel en maakt daarna een kaart die precies die prijs toont.
function kraslot(){const t=P.kraslot.prijzen;const rtp=t.reduce((a,[m,p])=>a+m*p,0),raak=t.reduce((a,[,p])=>a+p,0);
 const rng=maak('kras'),N=snel?1e6:1e7;let s=0;for(let i=0;i<N;i++){let r=rng();for(const [m,p] of t){r-=p;if(r<0){s+=m;break}}}
 return {rtp,raak,winstBovenInzet:t.filter(([m])=>m>1).reduce((a,[,p])=>a+p,0),sim:s/N,rondes:N}}

// ---------- Dagelijks rad: geen inzet, dus geen RTP; wel de verwachte waarde in U (uurinkomen van je rang).
function rad(){const R=P.rad;let ev=0,som=0;for(const [v,p] of R.vakken){som+=p;ev+=p*(v==='kraslot'?R.kraslotInzet*kraslot().rtp:v)}return {kansSom:som,verwachtU:ev}}

if(require.main===module){const uit={mines:mines(),hoogvlieger:hoogvlieger(),kraslot:kraslot(),rad:rad()};
 console.log(JSON.stringify(uit,null,1));require('fs').writeFileSync(__dirname+'/uit-snel.json',JSON.stringify(uit,null,1))}
module.exports={mines,minesTabel,hoogvlieger,knalpunt,kraslot,rad};
