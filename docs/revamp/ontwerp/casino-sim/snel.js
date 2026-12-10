// Snelle spellen narekenen: Mijnenveld (exact, in centen), Hoogvlieger (exact met BigInt, simulatie, en de vensterregel
// met vertraging), krasloten (exact, plus de kaartmaker zonder bijna-prijs) en het dagelijkse rad (verwachte waarde in U).
// Gebruik: node snel.js [--snel]
const {maak}=require('./rng');
const P=require('./params');
const snel=process.argv.includes('--snel');

// ---------- Mijnenveld: 5×5, m bommen (1 tot 24). Na k veilige vakjes: x(k) = 0,97 / P(k), P(k) = C(25−m,k) / C(25,k).
// Uitbetaling in centen: floor(inzet_cent × 97 × C(25,k) / (100 × C(25−m,k))). Stap k wordt alleen aangeboden als x(k) ≤ 5.000.
const C=(n,k)=>{if(k<0||k>n)return 0n;let r=1n;for(let i=0;i<k;i++)r=r*BigInt(n-i)/BigInt(i+1);return r};
function mijnTabel(m){const M=P.mijnenveld,rij=[];
 for(let k=1;k<=25-m;k++){const teller=BigInt(M.rtp)*C(25,k),noemer=100n*C(25-m,k);
  const x=Number(teller*1000000n/noemer)/1e6;if(x>M.maxMult)break;
  const getoond=Number(teller*100n/noemer)/100;         // naar beneden op 2 decimalen
  const kans=Number(C(25-m,k)*1000000000000n/C(25,k))/1e12;rij.push({k,teller,noemer,x,getoond,kans})}
 return rij}
function mijnenveld(){const uit={perBommen:{},laagsteRtp:{}};const inzetten=[1,10,100];
 for(const e of inzetten)uit.laagsteRtp['€'+e]=1;
 for(let m=P.mijnenveld.bommen[0];m<=P.mijnenveld.bommen[1];m++){const rij=mijnTabel(m);
  for(const e of inzetten){const ic=BigInt(e*100);for(const s of rij){const uitC=ic*s.teller/s.noemer;  // floor
    const rtp=Number(uitC)/(e*100)*s.kans;if(rtp<uit.laagsteRtp['€'+e])uit.laagsteRtp['€'+e]=rtp}}
  uit.perBommen[m]={stappen:rij.length,eerste:rij[0].getoond,tweede:rij[1]?rij[1].getoond:null,derde:rij[2]?rij[2].getoond:null,
   laatste:rij[rij.length-1].getoond,kansLaatste:rij[rij.length-1].kans}}
 // controle: met exacte breuk is de RTP vóór afronding 0,97 op elke stap
 let maxAfw=0;for(let m=1;m<=24;m++)for(const s of mijnTabel(m))maxAfw=Math.max(maxAfw,Math.abs(s.x*s.kans-.97));
 uit.exactAfwijking=maxAfw;
 // simulatie: bommen echt leggen, willekeurig aantal bommen en doel, uitbetaling in centen bij €10
 const rng=maak('mijn'),N=snel?2e5:2e6;let inz=0,terug=0,terug2=0;
 for(let i=0;i<N;i++){const m=1+Math.floor(rng()*24),tab=mijnTabel(m),doel=1+Math.floor(rng()*tab.length);
  const vak=[...Array(25).keys()];for(let j=0;j<m;j++){const q=j+Math.floor(rng()*(25-j));[vak[j],vak[q]]=[vak[q],vak[j]]}
  const bom=new Set(vak.slice(0,m));let ok=true,open=0;const volg=[...Array(25).keys()];
  for(let j=0;j<doel;j++){const q=j+Math.floor(rng()*(25-j));[volg[j],volg[q]]=[volg[q],volg[j]];if(bom.has(volg[j])){ok=false;break}open++}
  inz+=1000;const t=ok?Number(1000n*tab[doel-1].teller/tab[doel-1].noemer):0;terug+=t;terug2+=(t/1000)**2}
 const g=terug/inz;uit.simulatie={rondes:N,rtp:g,se:Math.sqrt((terug2/N-g*g)/N)};
 return uit}

// ---------- Hoogvlieger: knalpunt in honderdsten c = min(100.000, max(100, floor(97 · 2⁵² / (2⁵² − n)))), n = 52 bits.
// Uitstappen op x (honderdsten, ≥ 101) wint als c ≥ x. Exact: P(c ≥ x) = floor(97 · 2⁵² / x) / 2⁵², dus RTP = 0,97 op 2⁻⁵² na.
const T52=1n<<52n;
const knal=n=>{let c=97n*T52/(T52-n);return c<100n?100n:c>100000n?100000n:c};
function hoogvlieger(){const H=P.hoogvlieger,uit={exact:{}};
 const doelen=[101,110,150,200,300,500,1000,2000,5000,10000,50000,100000];let maxAfw=0;
 for(const x of doelen){const tel=97n*T52/BigInt(x);const p=Number(tel)/2**52;const rtp=p*x/100;uit.exact[x/100]={kans:p,rtp};maxAfw=Math.max(maxAfw,Math.abs(rtp-.97))}
 uit.exactAfwijking=maxAfw;uit.directKnal=1-Number(97n*T52/101n)/2**52;uit.mediaanKnal=1.94;
 // knalpunt telt gelijk met de formule op randen (tegen een gewone kommagetalberekening)
 let rand=0;const rr=maak('rand');for(let i=0;i<2e5;i++){const n=BigInt(Math.floor(rr()*2**26))*(1n<<26n)+BigInt(Math.floor(rr()*2**26));
  const f=Math.floor(100*.97/(1-Number(n)/2**52));const b=Number(knal(n));if(Math.min(100000,Math.max(100,f))!==b)rand++}
 uit.verschilMetKommagetallenPer2e5=rand;
 // simulatie: automatisch uitstappen op 1,01 / 2 / 10
 const rng=maak('crash'),N=snel?5e5:4e6,win={101:0,200:0,1000:0};
 for(let i=0;i<N;i++){const n=BigInt(Math.floor(rng()*2**26))*(1n<<26n)+BigInt(Math.floor(rng()*2**26));const c=knal(n);for(const x in win)if(c>=BigInt(x))win[x]++}
 uit.simulatie={vluchten:N};for(const x in win)uit.simulatie[x/100]=win[x]/N*x/100;
 uit.tijd={'2x':Math.log(2)/H.groei,'10x':Math.log(10)/H.groei,'100x':Math.log(100)/H.groei,'1000x':Math.log(1000)/H.groei};
 uit.venster=venster(snel?2e5:1e6);
 return uit}
// Vensterregel: speler stapt met de hand uit op 2,00× (reactie 150 ± 40 ms), vertraging d per kant. Server: x = min(x_gezien,
// m(t_a)); gewonnen als t_a ≤ tKnal + W en x ≤ c. Het knalbericht komt bij de speler op tKnal + W + d. Daarnaast een script
// dat het knalbericht afwacht en dan c − 0,01 claimt.
function venster(N){const g=P.hoogvlieger.groei,rng=maak('venster'),uit={};const doel=Math.log(2)/g;
 const gauss=()=>{let u=0;for(let i=0;i<6;i++)u+=rng();return u-3};
 const Wvan=(d,soort)=>soort==='geen'?0:soort==='vast250'?.25:Math.min(.5,Math.max(.15,(2*d)/2+.08));
 for(const d of [.03,.1,.2,.4])for(const soort of ['geen','vast250','venster']){const W=Wvan(d,soort);let tot=0,script=0;
  for(let i=0;i<N;i++){const n=BigInt(Math.floor(rng()*2**26))*(1n<<26n)+BigInt(Math.floor(rng()*2**26));const c=Number(knal(n))/100;const tk=Math.log(c)/g;
   const tTik=doel+.15+.04*gauss();const bericht=tk+W+d;
   if(tTik<bericht){const xg=Math.floor(100*Math.exp(g*tTik))/100,ta=tTik+d;const x=Math.min(xg,Math.floor(100*Math.exp(g*ta))/100);
    if(ta<=tk+W&&x<=c)tot+=x}
   // script: wacht op het knalbericht en claimt c − 0,01; aankomst op bericht + d
   const ta2=bericht+d;if(ta2<=tk+W&&c-.01>=1.01)script+=c-.01}
  uit[(d*1000)+'ms '+soort]={W,rtp:tot/N,script:script/N}}
 return uit}

// ---------- Krasloten: de server trekt eerst de prijs (tabel op 60.000), daarna de kaart. Kaartmaker (advies 05): de prijs
// drie keer; overige vakjes uit een pot met de lage bedragen elk 2× en de hoge (20, 100, 1.000) elk 1×, zonder de prijs.
function kraslot(){const K=P.kraslot,tab=K.prijzen,N0=K.noemer;
 const rtp=tab.reduce((a,[m,w])=>a+m*w,0)/N0,raak=tab.reduce((a,[,w])=>a+w,0)/N0,meer=tab.filter(([m])=>m>1).reduce((a,[,w])=>a+w,0)/N0;
 const bedragen=tab.map(t=>t[0]),hoog=new Set(K.hoog);
 function kaart(rng){let t=Math.floor(rng()*N0),prijs=0;for(const [m,w] of tab){if(t<w){prijs=m;break}t-=w}
  const pot=[];for(const b of bedragen){if(b===prijs)continue;const n=hoog.has(b)?1:2;for(let i=0;i<n;i++)pot.push(b)}
  const vak=new Array(9);
  if(prijs){const pos=[...Array(9).keys()];for(let i=0;i<3;i++){const j=i+Math.floor(rng()*(9-i));[pos[i],pos[j]]=[pos[j],pos[i]]}
   const rest=pos.slice(3).sort((a,b)=>a-b);for(let i=0;i<3;i++)vak[pos[i]]=prijs;
   for(let i=0;i<6;i++){const j=i+Math.floor(rng()*(pot.length-i));[pot[i],pot[j]]=[pot[j],pot[i]];vak[rest[i]]=pot[i]}}
  else{for(let i=0;i<9;i++){const j=i+Math.floor(rng()*(pot.length-i));[pot[i],pot[j]]=[pot[j],pot[i]];vak[i]=pot[i]}}
  return {prijs,vak}}
 const rng=maak('kras'),N=snel?2e5:1e6;let fout=0,hoogTwee=0,s=0;const tel={};
 for(let i=0;i<N;i++){const k=kaart(rng);s+=k.prijs;tel[k.prijs]=(tel[k.prijs]||0)+1;const c={};k.vak.forEach(v=>c[v]=(c[v]||0)+1);
  const drie=Object.keys(c).filter(v=>c[v]>=3).map(Number);
  if(k.prijs?(drie.length!==1||drie[0]!==k.prijs):drie.length!==0)fout++;
  for(const h of hoog)if(h!==k.prijs&&(c[h]||0)>=2)hoogTwee++}
 return {rtp,raak,meerDanInzet:meer,sd:Math.sqrt(tab.reduce((a,[m,w])=>a+m*m*w,0)/N0-rtp*rtp),kaarten:N,simRtp:s/N,fouteKaarten:fout,hoogBedragTweeKeer:hoogTwee}}

// ---------- Dagelijks rad: 20 gelijke vakken, Gouden vak geeft het bonusrad (10 gelijke vakken). Waarde in U.
function rad(){const R=P.rad,kr=kraslot().rtp;const nv=R.vakken.reduce((a,[,n])=>a+n,0),nb=R.bonus.reduce((a,[,n])=>a+n,0);
 const bonusEV=R.bonus.reduce((a,[v,n])=>a+v*n,0)/nb;let ev=0;
 for(const [v,n] of R.vakken)ev+=n/nv*(v==='kraslot'?R.kraslotInzet*kr:v==='goud'?bonusEV:v);
 return {vakken:nv,verwachtU:ev,bonusEV,hoogste:10,kansHoogste:1/nv/nb,alsDeelVanDaginkomen:ev*60/1000}}

if(require.main===module){const uit={mijnenveld:mijnenveld(),hoogvlieger:hoogvlieger(),kraslot:kraslot(),rad:rad()};
 console.log(JSON.stringify(uit,(k,v)=>typeof v==='bigint'?String(v):typeof v==='number'?+v.toPrecision(6):v,1));}
module.exports={mijnenveld,mijnTabel,hoogvlieger,knal,venster,kraslot,rad};
