// Slots narekenen met de referentiemotoren (slots-motor.js) en de tabellen uit params.js. Geen lidmaatschapsverschil.
// - Visdief en Gouden Draak: RTP exact (slots-exact.js); hier alleen de controle van motor tegen rekenmodel en de afkap
//   door de max win.
// - Suikerbaron: tumbles zijn niet op te tellen. Gelaagde simulatie (advies 07-casino/01 §3.2): exacte kans op het aantal
//   lolly's in de eerste val, per laag apart gesimuleerd; in de bonus de kauwgomballen vervangen door hun verwachting
//   (Rao-Blackwell) en het aantal spins met Wald; de afkap door de max win apart.
// - Gevoel per slot: σ per ronde, raak, meer dan de inzet terug, bonus 1 op, mediaan en staart van de bonus.
// Gebruik: node slots.js [--snel] [--groot]
const {maak}=require('./rng');
const P=require('./params');
const M=require('./slots-motor');
const E=require('./slots-exact');
const snel=process.argv.includes('--snel'),groot=process.argv.includes('--groot');
const F=snel?.1:groot?10:1;
const st=()=>({n:0,s:0,s2:0,add(x){this.n++;this.s+=x;this.s2+=x*x},get m(){return this.s/this.n},get v(){return Math.max(0,this.s2/this.n-this.m**2)},get se(){return Math.sqrt(this.v/this.n)}});
const binom=(n,p)=>{const o=[];let c=1;for(let k=0;k<=n;k++){o.push(c*p**k*(1-p)**(n-k));c=c*(n-k)/(k+1)}return o};

function suikerbaron(zaad){const T=P.slots.suikerbaron,Z=M.suikerbaron(T),r=maak('zoet-laag'+(zaad||process.env.ZAAD||'')),cap=T.maxWin*100;
 const ps=T.lolly.w/Z.tB,P0=binom(Z.N,ps);
 const NS=[3e6,2.5e6,8e5,4e5,1e5,5e4,2e4,1e4].map(x=>Math.round(x*F));let Tm=0,Sm=0,PT=0,Tv=0,PTv=0,Sv=0;
 for(let s=0;s<NS.length;s++){const t=st(),sp=st(),tr=st();
  for(let i=0;i<NS[s];i++){const o=Z.spin(r,false,{lollys:s});t.add(o.tumble/100);sp.add(Z.lollyH(o.sc)/100);tr.add(o.sc>=T.gratis.trigger?1:0)}
  Tm+=P0[s]*t.m;Sm+=P0[s]*sp.m;PT+=P0[s]*tr.m;Tv+=P0[s]**2*t.se**2;Sv+=P0[s]**2*sp.se**2;PTv+=P0[s]**2*tr.se**2}
 // bonus per gratis spin, met de verwachte kauwgombal
 const X=st(),rho=st(),NF=Math.round(2e6*F);
 for(let i=0;i<NF;i++){const s=Z.spin(r,true);X.add(s.tumble>0?s.tumble/100*(s.nb>0?s.nb*Z.balGem:1):0);rho.add(s.sc>=T.gratis.erbijBij?1:0)}
 const EN=T.gratis.start/(1-T.gratis.erbij*rho.m),Bu=EN*X.m;
 // afkap door de max win: hele bonussen zonder grens
 const A=st(),NB=Math.round(1.5e5*F);for(let i=0;i<NB;i++){const t=Z.gratis(r,1e15).tot;A.add(Math.max(0,t-cap)/100)}
 const B=Bu-A.m,rtp=Tm+Sm+PT*B;
 const seB=Math.sqrt((EN*X.se)**2+A.se**2),se=Math.sqrt(Tv+Sv+(B*Math.sqrt(PTv))**2+(PT*seB)**2);
 // bonus kopen: basisdeel met 4 lolly's gegarandeerd
 const kb=st();for(let i=0;i<Math.round(2e5*F);i++){const s=Z.spin(r,false,{koop:1});kb.add((s.tumble+Z.lollyH(s.sc))/100)}
 const koop=(kb.m+B)/T.koopPrijs,koopSe=Math.sqrt(kb.se**2+seB**2)/T.koopPrijs;
 return {rtp,se,basis:Tm,lollys:Sm,bonusDeel:PT*B,bonusEen_op:1/PT,bonusGem:B,spinsGem:EN,balGem:Z.balGem,afkapPerBonus:A.m,koop,koopSe,koopPrijs:T.koopPrijs}}

// motor tegen rekenmodel: elk deel binnen 4 standaardfouten
function controle(){const r=maak('controle'),uit={},fout=[];
 const chk=(naam,s,ex)=>{const z=Math.abs(s.m-ex)/s.se;uit[naam]={sim:s.m,se:s.se,exact:ex,z};if(z>4)fout.push(naam+': motor '+s.m.toFixed(4)+' tegen exact '+ex.toFixed(4))};
 const tv=P.slots.visdief,V=M.visdief(tv),ev=E.visdief(tv);
 let b=st();for(let i=0;i<Math.round(2e6*F);i++)b.add(V.spin(r).win/100);chk('Visdief basisspel',b,ev.basis);
 const t1=JSON.parse(JSON.stringify(tv));t1.bonus.perRonde=99;const V1=M.visdief(t1),e1=E.visdief(t1);
 let f=st();for(let i=0;i<Math.round(3e5*F);i++)f.add(V1.gratis(r,10,1e15).tot/100);chk('Visdief bonus, alleen ronde 1',f,e1.B[3]);
 const td=P.slots.draak,D=M.draak(td),ed=E.draak(td);
 let d=st();for(let i=0;i<Math.round(2e6*F);i++)d.add(D.spin(r).win/100);chk('Draak basisspel',d,ed.basis);
 let g=st();for(let i=0;i<Math.round(3e5*F);i++)g.add(D.gratis(r,1e15).tot/100);chk('Draak gratis spins',g,ed.fsGem);
 let h=st();for(let i=0;i<Math.round(3e5*F);i++){const s=D.spin(r,'hs');h.add(D.munten(r,D.start(s.g),1e15).tot/100)}chk('Draak muntenbonus (koop)',h,ed.koopMuntenGem);
 return {uit,fout}}

// afkap door de max win bij Visdief en Draak (exact deel min E[(T − max)+])
function afkap(){const r=maak('afkap'),uit={};
 // Visdief: start met 10, 12 of 15 spins volgens de echte verdeling (3, 4 of 5 boeien)
 const tv=P.slots.visdief,V=M.visdief(tv),ev=E.visdief(tv),cap=tv.maxWin*100,pb=tv.boei/1000;
 const b5=binom(5,pb),pt=b5[3]+b5[4]+b5[5],q3=b5[3]/pt,q4=b5[4]/pt;let a=st();const NB=Math.round(5e5*F);
 for(let i=0;i<NB;i++){const u=r(),n=u<q3?tv.bonus.start[3]:u<q3+q4?tv.bonus.start[4]:tv.bonus.start[5];const t=V.gratis(r,n,1e15).tot;a.add(Math.max(0,t-cap)/100)}
 uit.visdief={perBonus:a.m,se:a.se,rtp:-a.m/ev.bonusEen_op,rtpSe:a.se/ev.bonusEen_op};
 const td=P.slots.draak,D=M.draak(td),ed=E.draak(td),cd=td.maxWin*100;let b=st();
 for(let i=0;i<Math.round(2e5*F);i++){const t=D.gratis(r,1e15).tot;b.add(Math.max(0,t-cd)/100)}
 uit.draak={perBonus:b.m,se:b.se,rtp:-b.m/ed.fsEen_op,rtpSe:b.se/ed.fsEen_op};return uit}

// gevoel: hele rondes met de motor
function gevoel(naam,mot,N,maxWin){const r=maak('gevoel-'+naam);let s=0,s2=0,raak=0,meer=0,max=0;const bon=[];
 for(let i=0;i<N;i++){const x=mot.ronde(r);const t=x.tot/100;s+=t;s2+=t*t;if(t>0)raak++;if(t>1)meer++;if(x.bon)bon.push(t);if(t>=maxWin)max++}
 bon.sort((a,b)=>a-b);const q=f=>bon[Math.min(bon.length-1,Math.floor(f*bon.length))];const m=s/N;
 return {rondes:N,rtpSim:m,sigma:Math.sqrt(s2/N-m*m),raak:raak/N,meerDanInzet:meer/N,bonusEen_op:N/bon.length,bonusMediaan:q(.5),bonusP90:q(.9),bonusP99:q(.99),maxWin:max}}

function alles(){const t0=Date.now();
 // Suikerbaron twee keer met een eigen zaad en gemiddeld (de staart van de bonus maakt één run onrustig)
 const z1=suikerbaron('1'),z2=suikerbaron('2'),zb=Object.assign({},z1);
 for(const k of ['rtp','basis','lollys','bonusDeel','bonusEen_op','bonusGem','spinsGem','afkapPerBonus','koop'])zb[k]=(z1[k]+z2[k])/2;
 zb.se=Math.sqrt(z1.se**2+z2.se**2)/2;zb.koopSe=Math.sqrt(z1.koopSe**2+z2.koopSe**2)/2;zb.runs=[z1.rtp,z2.rtp];
 const ev=E.visdief(P.slots.visdief),ed=E.draak(P.slots.draak),af=afkap(),ctl=controle();
 const vd={rtp:ev.rtp+af.visdief.rtp,se:af.visdief.rtpSe,rtpZonderGrens:ev.rtp,afkap:af.visdief.rtp,koop:ev.koop*(1+af.visdief.rtp/ev.rtp),koopPrijs:P.slots.visdief.koop.prijs,
  basis:ev.basis,bonusDeel:ev.bonusDeel,bonusEen_op:ev.bonusEen_op,bonusGem:ev.bonusGem,B:ev.B,ronde2:ev.ronde2,ronde3:ev.ronde3,ronde4:ev.ronde4};
 const dr={rtp:ed.rtp+af.draak.rtp,se:af.draak.rtpSe,rtpZonderGrens:ed.rtp,afkap:af.draak.rtp,koopFs:ed.koopFs,koopMunten:ed.koopMunten,koopPrijzen:P.slots.draak.koop,
  basis:ed.basis,fsDeel:ed.fsDeel,muntDeel:ed.muntDeel,fsEen_op:ed.fsEen_op,fsGem:ed.fsGem,muntEen_op:ed.muntEen_op,muntGem:ed.muntGem,megaEen_opSpins:ed.megaEen_opSpins};
 const G=Math.round(2e6*F);
 const gv={suikerbaron:gevoel('zoet',M.suikerbaron(P.slots.suikerbaron),G,5000),visdief:gevoel('vis',M.visdief(P.slots.visdief),G,10000),draak:gevoel('draak',M.draak(P.slots.draak),G,2000)};
 return {suikerbaron:zb,visdief:vd,draak:dr,gevoel:gv,controle:ctl,sec:(Date.now()-t0)/1000}}

if(require.main===module){const u=alles();console.log(JSON.stringify(u,(k,v)=>typeof v==='number'?+v.toPrecision(6):v,1));
 require('fs').writeFileSync(__dirname+'/uit-slots.json',JSON.stringify(u,null,1))}
module.exports={suikerbaron,controle,afkap,gevoel,alles};
