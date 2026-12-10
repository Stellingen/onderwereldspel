// Rekent elke RTP van het casino na en controleert de regels uit 07-casino.md §5 (versie 2).
// Gebruik: node alles.js [--snel] [--groot]   (gewoon ±2 minuten op 2 kernen; --snel ±20 s, grotere foutmarge; --groot ±20 min,
// alleen voor de lanceringsrun). Schrijft uit-alles.json en uit-alles.txt en stopt met code 1 als een regel niet klopt.
const P=require('./params');
const snel=process.argv.includes('--snel'),groot=process.argv.includes('--groot');
const S=require('./slots'),T=require('./tafels'),N=require('./snel');
const rijen=[],fout=[],G=P.grenzen,L=P.limieten;
const pct=(x,d=2)=>(x*100).toFixed(d).replace('.',',')+'%';
function rij(spel,rtp,se,bron,huis,info){rijen.push({spel,rtp,se:se||0,bron,huis:huis==null?1-rtp:huis,info:!!info});
 if(!info&&rtp+2*(se||0)<G.rtpMin||rtp-2*(se||0)>G.rtpMax)fout.push(spel+' buiten '+pct(G.rtpMin)+' tot '+pct(G.rtpMax)+': '+pct(rtp))}
const t0=Date.now();

// ---------- slots
const sl=S.alles(),zb=sl.suikerbaron,vd=sl.visdief,dr=sl.draak;
rij('Suikerbaron',zb.rtp,zb.se,'gelaagde sim');rij('Suikerbaron bonus kopen ('+zb.koopPrijs+'×)',zb.koop,zb.koopSe,'gelaagde sim');
rij('Visdief',vd.rtp,vd.se,'exact − afkap');rij('Visdief bonus kopen ('+vd.koopPrijs+'×)',vd.koop,vd.se,'exact − afkap');
rij('Gouden Draak',dr.rtp,dr.se,'exact');rij('Gouden Draak gratis spins kopen ('+dr.koopPrijzen.fs+'×)',dr.koopFs,0,'exact');
rij('Gouden Draak muntenbonus kopen ('+dr.koopPrijzen.munten+'×)',dr.koopMunten,0,'exact');
for(const [n,x,band] of [['Visdief',vd,G.slotBand+2*vd.se],['Gouden Draak',dr,G.slotBand+2*dr.se],['Suikerbaron',zb,G.slotBand+2*zb.se]])
 if(Math.abs(x.rtp-G.slotDoel)>band)fout.push(n+': RTP '+pct(x.rtp,3)+' te ver van '+pct(G.slotDoel)+' (marge '+pct(band,3)+')');
if(zb.koop-2*zb.koopSe>zb.rtp)fout.push('Suikerbaron: bonus kopen betaalt beter dan draaien');
if(vd.koop>vd.rtp)fout.push('Visdief: bonus kopen betaalt beter dan draaien');
if(dr.koopFs>dr.rtp||dr.koopMunten>dr.rtp)fout.push('Gouden Draak: bonus kopen betaalt beter dan draaien');
for(const f of sl.controle.fout)fout.push('motor wijkt af van het rekenmodel: '+f);

// ---------- snel
const mi=N.mijnenveld();rij('Mijnenveld (elke stap, vóór afronding)',.97,0,'exact',.03);
rij('Mijnenveld, laagste stap bij €1 inzet',mi.laagsteRtp['€1'],0,'exact');rij('Mijnenveld, laagste stap bij €10 inzet',mi.laagsteRtp['€10'],0,'exact');
if(mi.exactAfwijking>1e-6)fout.push('Mijnenveld: vermenigvuldiger niet exact');
const hv=N.hoogvlieger();rij('Hoogvlieger (elk doel)',.97,0,'exact',.03);
if(hv.exactAfwijking>1e-9)fout.push('Hoogvlieger: P(c ≥ x) is niet 0,97/x');
for(const k in hv.venster){const v=hv.venster[k];if(v.script>0)fout.push('Hoogvlieger: script wint bij '+k);
 if(k.endsWith('venster')&&v.rtp<.96)fout.push('Hoogvlieger: eerlijke speler krijgt te weinig bij '+k+': '+pct(v.rtp))}
const kr=N.kraslot();rij('Krasloten',kr.rtp,0,'exact');
if(kr.fouteKaarten||kr.hoogBedragTweeKeer)fout.push('Krasloten: kaartmaker maakt foute kaarten of bijna-prijzen');

// ---------- tafels
const bj=T.blackjack(snel?2e6:groot?2e8:2e7);rij('Blackjack (basisstrategie)',bj.rtp,bj.se,'sim');
const sb=T.sideBets();rij('Perfect Pairs',sb.perfectPairs,0,'exact');rij('21+3',sb.eenentwintigPlus3,0,'exact');
const ro=T.roulette();rij('Roulette (nummers, rijen, dozijnen)',ro.binnenEnDozijn,0,'exact');rij('Roulette kansen met la partage',ro.kansen,0,'exact');
const ba=T.baccarat();rij('Baccarat Speler',ba.speler,0,'exact');rij('Baccarat Bank (5% commissie)',ba.bank,0,'exact');rij('Baccarat Gelijk (9:1)',ba.gelijk,0,'exact');
const vp=T.videopoker();rij('Videopoker 9/6 (beste keuze)',vp.rtp,0,'exact');
const he=T.holdem(snel?4e5:groot?4e7:4e6,snel?4000:groot?2e5:20000,snel?400:600);
rij("Hold'em per ante (beste keuze)",he.rtpBeste,0,'referentie');rij("Hold'em per ante (vuistregel, ter info)",1-he.vuistregel.huisvoordeel,0,'sim',null,true);
rij("Hold'em per ante (altijd meespelen, ter info)",1-he.altijdMeespelen.huisvoordeel,he.altijdMeespelen.se,'sim',null,true);
const ref=P.holdem.referentieHuisvoordeel;
if(!he.telOk)fout.push("Hold'em: handwaardering telt verkeerd");
if(ref<he.besteKeuze.huisvoordeelOnder-.004||ref>he.besteKeuze.huisvoordeelBoven+.004)fout.push("Hold'em: referentie 2,16% valt buiten de geneste grenzen");

// ---------- limieten en tempo: verwacht verlies per uur op maximale inzet ≤ 0,75 × eigen uurinkomen (advies 10)
const he_={suikerbaron:1-zb.rtp,visdief:1-vd.rtp,draak:1-dr.rtp,hoogvlieger:.03,mijnenveld:.03,kraslot:.05,roulette:1/37,blackjack:1-bj.rtp,
 baccarat:1-ba.bank,videopoker:1-vp.rtp,holdem:he.vuistregel.huisvoordeel};   // Hold'em: wie de vuistregel volgt
const perUur={};for(const s in L.rondesPerUur){const g=Math.min(L.g[s],L.maxUitU/L.maxMult[s]);const v=L.rondesPerUur[s]*g*he_[s];perUur[s]={maxInzetU:g,verliesU:v};
 if(v>.75)fout.push(s+': verwacht verlies per uur '+v.toFixed(2)+' U, meer dan 0,75 × uurinkomen')}
// limieten in euro per rang (gratis; VIP × 1,25, High roller × 1,5)
const ladder=[];for(let n=0;n<9;n++)for(const b of [1,2,2.5,5]){const v=b*10**n;if(Number.isInteger(v))ladder.push(v)}
const omlaag=x=>ladder.filter(v=>v<=x).pop()||0;
const limietTabel=[2,6,10,14,16,19].map(r=>{const W=10*1.3**r,U=60*W,I=1000*W;const m=s=>omlaag(Math.min(L.g[s],L.maxUitU/L.maxMult[s])*U);
 return {rang:r,U:Math.round(U),I:Math.round(I),min:Math.max(1,omlaag(L.minInzetU*U)),slots:m('suikerbaron'),visdief:m('visdief'),hoogvlieger:m('hoogvlieger'),mijnenveld:m('mijnenveld'),
  kraslot:m('kraslot'),roulette:m('roulette'),blackjack:m('blackjack'),videopoker:m('videopoker'),holdem:m('holdem'),maxUit:Math.round(L.maxUitU*U),dagWinst:Math.round(L.dagWinstI*I)}});
const rad=N.rad();if(rad.alsDeelVanDaginkomen>.03)fout.push('Rad: meer dan 3% van het daginkomen');

// ---------- uitvoer
const uit={duurSec:(Date.now()-t0)/1000,rijen,details:{slots:sl,mijnenveld:mi,hoogvlieger:hv,kraslot:kr,blackjack:bj,sideBets:sb,roulette:ro,baccarat:ba,videopoker:vp,holdem:he,rad,perUur,limietTabel},fouten:fout};
require('fs').writeFileSync(__dirname+'/uit-alles.json',JSON.stringify(uit,(k,v)=>typeof v==='bigint'?String(v):v,1));
const regels=[];const w=s=>{regels.push(s);console.log(s)};
w('Spel'.padEnd(48)+'RTP'.padStart(9)+'   ±2se   bron');
for(const r of rijen)w(r.spel.padEnd(48)+pct(r.rtp).padStart(9)+'  '+(r.se?('±'+(2*r.se*100).toFixed(2).replace('.',',')):'  -  ').padStart(6)+'  '+r.bron);
w('');w('Slots, gevoel ('+sl.gevoel.suikerbaron.rondes+' rondes per slot): σ / raak / meer dan inzet / bonus 1 op / mediaan / p99');
for(const n of ['suikerbaron','visdief','draak']){const g=sl.gevoel[n];w('  '+n.padEnd(12)+g.sigma.toFixed(1).replace('.',',')+' / '+pct(g.raak,1)+' / '+pct(g.meerDanInzet,1)+' / '+g.bonusEen_op.toFixed(0)+' / '+g.bonusMediaan.toFixed(0)+'× / '+g.bonusP99.toFixed(0)+'×')}
w("Hold'em beste keuze: geneste grenzen "+pct(he.besteKeuze.huisvoordeelOnder)+' tot '+pct(he.besteKeuze.huisvoordeelBoven)+' huisvoordeel, referentie '+pct(ref));
w('Hoogvlieger met de hand op 2× (venster): '+Object.entries(hv.venster).filter(([k])=>k.endsWith('venster')).map(([k,v])=>k.split(' ')[0]+' '+pct(v.rtp)).join(', ')+'; zonder venster: '+Object.entries(hv.venster).filter(([k])=>k.endsWith('geen')).map(([k,v])=>k.split(' ')[0]+' '+pct(v.rtp)).join(', '));
w('Rad: verwachte waarde '+rad.verwachtU.toFixed(3).replace('.',',')+' U per draai ('+pct(rad.alsDeelVanDaginkomen)+' van het daginkomen)');
w('Verlies per uur op maximale inzet (U): '+Object.entries(perUur).map(([k,v])=>k+' '+v.verliesU.toFixed(2).replace('.',',')).join(', '));
w('Duur '+Math.round(uit.duurSec)+' s');
w(fout.length?'FOUTEN:\n'+fout.join('\n'):'Alle regels kloppen.');
require('fs').writeFileSync(__dirname+'/uit-alles.txt',regels.join('\n')+'\n');
process.exit(fout.length?1:0);
