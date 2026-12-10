// Slots narekenen met de echte motoren uit public/js (zoet.js, vis.js, draak.js), voor iedereen dezelfde instelling (geen
// lidmaatschapsverschil meer). RTP wordt opgebouwd uit delen: basisspel + kans op bonus × gemiddelde bonus. Dat geeft een
// veel kleinere foutmarge dan hele rondes tellen. Elke bonus wordt echt uitgespeeld met de motor.
// Gebruik: node slots.js [--snel] [--groot] [--ijk]   (--groot = 10× zoveel spins en bonussen)
//   --ijk  rekent de factoren uit die de RTP op het doel zetten (P.slots.doel) en drukt ze af; zonder --ijk wordt
//          gecontroleerd met de getallen uit params.js.
const {maak}=require('./rng');
const P=require('./params');
const JS=__dirname+'/../../../../public/js/';
const snel=process.argv.includes('--snel'),ijk=process.argv.includes('--ijk'),groot=process.argv.includes('--groot');
const F=snel?.1:groot?10:1;
function stat(){return {n:0,s:0,s2:0,add(x){this.n++;this.s+=x;this.s2+=x*x},get m(){return this.s/this.n},get se(){const m=this.m;return Math.sqrt(Math.max(0,this.s2/this.n-m*m)/this.n)}}}
const doel=P.slots.doel;

function suikerbaron(){const Z=require(JS+'zoet.js');const rng=maak('zoet'+(ijk?'-ijk':'-controle'));const p=P.slots.suikerbaron;
 Z.tune({vipKT:[1,1,1],scT:[1,1,1],buyKT:[1,1,1]});
 const N=1e7*F,M=4e5*F,NB=3e5*F;
 const T=stat(),S=stat();let trig=0,hit=0;
 for(let i=0;i<N;i++){const s=Z.spin(rng,{vip:0,k:1});T.add(s.tumbleWin);S.add(s.scPay);if(s.trigger)trig++;if(s.win>0)hit++}
 const B=stat();let maxHit=0;for(let i=0;i<M;i++){const f=Z.freeSpins(rng,Z.FS_START,Z.FS_K);B.add(f.total);if(f.maxHit)maxHit++}
 const pt=trig/N;
 const Tb=stat(),Sb=stat();for(let i=0;i<NB;i++){const s=Z.spin(rng,{vip:0,k:1,forceSc:Z.TRIG});Tb.add(s.tumbleWin);Sb.add(s.scPay)}
 const k=ijk?(doel-S.m-pt*B.m)/T.m:p.basisK;
 const kk=ijk?((doel-.0005)*p.koopPrijs-k*Tb.m-Sb.m)/B.m:p.koopK;
 const rtp=k*T.m+S.m+pt*B.m,se=Math.sqrt((k*T.se)**2+S.se**2+(pt*B.se)**2+(B.m*Math.sqrt(pt*(1-pt)/N))**2);
 const koop=(k*Tb.m+Sb.m+kk*B.m)/p.koopPrijs,koopSe=kk*B.se/p.koopPrijs;
 return {basisK:k,koopK:kk,rtp,se,koop,koopSe,bonusEen_op:1/pt,bonusGem:B.m,raak:hit/N,maxWinPerBonus:maxHit/M,spins:N,bonussen:M}}

function visdief(){const V=require(JS+'vis.js');const rng=maak('vis'+(ijk?'-ijk':'-controle'));const p=P.slots.visdief;
 V.tune({vipKT:[1,1,1],scT:[V.SC.p,V.SC.p,V.SC.p],wildT:[1,1,1],buyT:[V.SC.buy,V.SC.buy,V.SC.buy]});
 const N=1e7*F,M=2e5*F,NB=1e6*F;
 const T=stat();const tr={3:0,4:0,5:0};let hit=0;
 for(let i=0;i<N;i++){const s=V.spin(rng,{vip:0});T.add(s.win);if(s.trigger)tr[Math.min(5,s.sc)]++;if(s.win>0||s.trigger)hit++}
 const B={},mh={};for(const n of [10,12,15]){B[n]=stat();mh[n]=0;for(let i=0;i<M;i++){const f=V.freeSpins(rng,n,0);B[n].add(f.total);if(f.maxHit)mh[n]++}}
 const per={3:10,4:12,5:15};let Fb=0,Fse2=0,pt=0;for(const c of [3,4,5]){const q=tr[c]/N;pt+=q;Fb+=q*B[per[c]].m;Fse2+=(q*B[per[c]].se)**2+(B[per[c]].m*Math.sqrt(q*(1-q)/N))**2}
 const kb={3:0,4:0,5:0};for(let i=0;i<NB;i++){const s=V.spin(rng,{forceSc:3,vip:0});kb[Math.min(5,s.sc)]++}
 let koopW=0;for(const c of [3,4,5])koopW+=kb[c]/NB*B[per[c]].m;
 const k=ijk?(doel-Fb)/T.m:p.basisK;
 const prijs=ijk?Math.ceil(koopW/doel):p.koopPrijs;
 return {basisK:k,koopPrijs:prijs,rtp:k*T.m+Fb,se:Math.sqrt((k*T.se)**2+Fse2),koop:koopW/prijs,koopSe:B[10].se/prijs,
  bonusEen_op:1/pt,bonusGem10:B[10].m,raak:hit/N,maxWinPerBonus10:mh[10]/M,spins:N,bonussenPerSoort:M}}

function draak(){const D=require(JS+'draak.js');const rng=maak('draak'+(ijk?'-ijk':'-controle'));const p=P.slots.draak;
 D.tune({vipKT:[1,1,1],scT:[D.SC.p,D.SC.p,D.SC.p],q:[D.COIN.q,D.COIN.q,D.COIN.q],jpt:[1,1,1],megt:[1,1,1]});
 const N=1e7*F,M=4e5*F,HERH=10,NB=1e5*F;
 const T=stat(),H=stat();let fs=0,hs=0,hit=0;
 for(let i=0;i<N;i++){const s=D.spin(rng,{vip:0});T.add(s.win);if(s.fs)fs++;if(s.win>0||s.fs||s.hs)hit++;
  if(s.hs){hs++;const st=D.hsStart(s);let t=0;for(let j=0;j<HERH;j++)t+=D.holdSpin(rng,st,0).total;H.add(t/HERH)}else H.add(0)}
 const B=stat();for(let i=0;i<M;i++)B.add(D.freeSpins(rng).total);
 const Hb=stat();let vol=0;for(let i=0;i<NB;i++){const s=D.spin(rng,{force:'hs',vip:0});for(let j=0;j<5;j++){const h=D.holdSpin(rng,D.hsStart(s),0);Hb.add(h.total);if(h.full)vol++}}
 const pf=fs/N;const k=ijk?(doel-pf*B.m-H.m)/T.m:p.basisK;
 const pFs=ijk?Math.ceil(B.m/doel):p.koopFs,pHs=ijk?Math.ceil(Hb.m/doel):p.koopMunten;
 return {basisK:k,koopFs:pFs,koopMunten:pHs,rtp:k*T.m+pf*B.m+H.m,se:Math.sqrt((k*T.se)**2+(pf*B.se)**2+(B.m*Math.sqrt(pf*(1-pf)/N))**2+H.se**2),
  koopFsRtp:B.m/pFs,koopFsSe:B.se/pFs,koopMuntenRtp:Hb.m/pHs,koopMuntenSe:Hb.se/pHs,
  freeSpinsEen_op:1/pf,muntenbonusEen_op:N/hs,fsGem:B.m,muntenGem:Hb.m,bordVolPerMuntenbonus:vol/(NB*5),raak:hit/N,spins:N}}

if(require.main===module){const uit={};
 for(const [n,f] of [['suikerbaron',suikerbaron],['visdief',visdief],['draak',draak]]){const t=Date.now();uit[n]=f();uit[n].sec=(Date.now()-t)/1000;console.log(n,JSON.stringify(uit[n]))}
 if(!ijk)require('fs').writeFileSync(__dirname+'/uit-slots.json',JSON.stringify(uit,null,1))}
module.exports={suikerbaron,visdief,draak};
