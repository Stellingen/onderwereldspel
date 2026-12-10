// Rekent elke RTP van het casino na en controleert de economieregels uit 07-casino.md §5.
// Gebruik: node alles.js [--snel] [--groot]   (volledig ±4 minuten op 2 kernen; --snel ±25 s, grotere foutmarge; --groot ±40 min)
// Schrijft uit-alles.json en stopt met code 1 als een regel niet klopt.
const P=require('./params');
const snel=process.argv.includes('--snel');
const S=require('./slots'),T=require('./tafels'),N=require('./snel');
const rijen=[];const fout=[];
const pct=x=>(x*100).toFixed(2)+'%';
function rij(spel,rtp,se,bron){rijen.push({spel,rtp,se:se||0,bron});
 // grens met marge voor de simulatiefout (2 × se)
 if(rtp+2*(se||0)<P.grenzen.rtpMin||rtp-2*(se||0)>P.grenzen.rtpMax)fout.push(spel+' buiten '+pct(P.grenzen.rtpMin)+'–'+pct(P.grenzen.rtpMax)+': '+pct(rtp))}
const t0=Date.now();
const zb=S.suikerbaron(),vd=S.visdief(),dr=S.draak();
rij('Suikerbaron',zb.rtp,zb.se,'sim');rij('Suikerbaron bonus kopen ('+P.slots.suikerbaron.koopPrijs+'×)',zb.koop,zb.koopSe,'sim');
rij('Visdief',vd.rtp,vd.se,'sim');rij('Visdief bonus kopen ('+vd.koopPrijs+'×)',vd.koop,vd.koopSe,'sim');
rij('Gouden Draak',dr.rtp,dr.se,'sim');rij('Gouden Draak gratis spins kopen ('+dr.koopFs+'×)',dr.koopFsRtp,dr.koopFsSe,'sim');
rij('Gouden Draak muntenbonus kopen ('+dr.koopMunten+'×)',dr.koopMuntenRtp,dr.koopMuntenSe,'sim');
for(const [n,x] of [['Suikerbaron',zb],['Visdief',vd],['Gouden Draak',dr]]){
 if(Math.abs(x.rtp-P.slots.doel)>Math.max(.006,3*x.se))fout.push(n+': RTP '+pct(x.rtp)+' te ver van het doel '+pct(P.slots.doel));const koop=[x.koop,x.koopFsRtp,x.koopMuntenRtp].filter(v=>v!=null);
 for(const k of koop)if(k-2*.005>x.rtp)fout.push(n+': bonus kopen betaalt beter dan draaien')}
const mi=N.mines();let mMin=1,mMax=0;for(const m of P.mines.bommen){mMin=Math.min(mMin,mi[m].rtpMin);mMax=Math.max(mMax,mi[m].rtpMax)}
rij('Mines (laagste stap)',mMin,0,'exact');rij('Mines (hoogste stap)',mMax,0,'exact');rij('Mines simulatie',mi.simulatie.rtp,mi.simulatie.se,'sim');
const hv=N.hoogvlieger();rij('Hoogvlieger (elk doel)',P.hoogvlieger.rtp,0,'exact');rij('Hoogvlieger sim, uitstappen op 2×',hv.rtpPerDoel['2'].sim,Math.sqrt(.97*1.03/hv.rondes)*2,'sim');
const kr=N.kraslot();rij('Krasloten',kr.rtp,0,'exact');
const bj=T.blackjack(snel?2e6:2e7);rij('Blackjack (basisstrategie)',bj.rtp,bj.se,'sim');
const sb=T.sideBets();rij('Perfect Pairs',sb.perfectPairs,0,'exact');rij('21+3',sb.eenentwintigPlus3,0,'exact');
rij('Roulette (elke inzet)',36/37,0,'exact');
const ba=T.baccarat();rij('Baccarat Speler',ba.speler,0,'exact');rij('Baccarat Bank (5% commissie)',ba.bank,0,'exact');rij('Baccarat Gelijk (9:1)',ba.gelijk,0,'exact');
const vp=T.videopoker();rij('Videopoker 9/6 (optimaal)',vp.rtp,0,'exact');
// cashback: hoogste kaartfactor × huisvoordeel moet onder het huisvoordeel blijven (regel: ≤ 50%)
const kaartMax=.5;if(kaartMax>P.grenzen.cashbackDeelMax)fout.push('cashbackfactor te hoog');
for(const r of rijen){const he=1-r.rtp;if(r.rtp+kaartMax*he>=1)fout.push(r.spel+': met cashback boven 100%')}
const uit={duurSec:(Date.now()-t0)/1000,rijen,details:{suikerbaron:zb,visdief:vd,draak:dr,mines:mi,hoogvlieger:hv,kraslot:kr,blackjack:bj,sideBets:sb,baccarat:ba,videopoker:vp,rad:N.rad()},fouten:fout};
require('fs').writeFileSync(__dirname+'/uit-alles.json',JSON.stringify(uit,null,1));
console.log('Spel'.padEnd(46)+'RTP'.padStart(9)+'   ±2se   bron');
for(const r of rijen)console.log(r.spel.padEnd(46)+pct(r.rtp).padStart(9)+'  '+(r.se?('±'+(2*r.se*100).toFixed(2)):'  -  ').padStart(6)+'  '+r.bron);
console.log('rad: verwachte waarde '+N.rad().verwachtU.toFixed(3)+' U per draai');
console.log(fout.length?'FOUTEN:\n'+fout.join('\n'):'Alle regels kloppen.');
process.exit(fout.length?1:0);
