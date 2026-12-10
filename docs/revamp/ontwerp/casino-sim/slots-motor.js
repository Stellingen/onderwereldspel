// Referentiemotoren van de drie slots, rechtstreeks uit de tabellen in params.js. Alles in hele getallen: gewichten als
// hele getallen, kansen per 1.000, uitbetalingen in honderdsten van de totale inzet (h). Geen lidmaatschap, geen `tune`.
// Bij de bouw wordt dit `gedeeld/casino/<spel>/v1.js`; de volgorde van trekken staat in 07-casino.md §4.5.
// In de simulaties is rng() een kommagetal in [0, 1) (sfc32); kies() en kans() maken er hele getallen van, net als
// r.int() op de server.
const kies=(rng,w,tot)=>{let t=Math.floor(rng()*tot);for(let i=0;i<w.length;i++){if(t<w[i])return i;t-=w[i]}return w.length-1};
const kans=(rng,p)=>Math.floor(rng()*1000)<p;          // p per 1.000
const som=a=>a.reduce((x,y)=>x+y,0);
function schud(rng,a,k){for(let i=0;i<k;i++){const j=i+Math.floor(rng()*(a.length-i));const t=a[i];a[i]=a[j];a[j]=t}return a}

// ---------------------------------------------------------------- Suikerbaron (6 × 5, overal betalen, tumbles)
function suikerbaron(Z){
 const S=Z.symbolen,ns=S.length,LOL=ns,BAL=ns+1,N=Z.kolommen*Z.rijen,R=Z.rijen;
 const wB=[...S.map(s=>s.w),Z.lolly.w],tB=som(wB);
 const wF=[...S.map(s=>s.w),Z.lolly.wBonus,Z.bal.w],tF=som(wF);
 const wS=S.map(s=>s.w),tS=som(wS);
 const bw=Z.bal.waarden.map(v=>v[1]),bt=som(bw);
 const band=n=>n>=15?3:n>=12?2:n>=10?1:0;
 const balGem=Z.bal.waarden.reduce((a,[v,w])=>a+v*w,0)/bt;
 function cel(rng,fs){const i=kies(rng,fs?wF:wB,fs?tF:tB);return i===BAL?{s:i,m:Z.bal.waarden[kies(rng,bw,bt)][0]}:{s:i}}
 // opt.lollys: precies zoveel lolly's in de eerste val (voor de gelaagde simulatie); opt.koop: minstens 4 lolly's
 function spin(rng,fs,opt){opt=opt||{};let g=new Array(N);
  if(opt.lollys!=null){const pos=schud(rng,[...Array(N).keys()],opt.lollys);const z=new Set(pos.slice(0,opt.lollys));
   for(let i=0;i<N;i++)g[i]=z.has(i)?{s:LOL}:{s:kies(rng,wS,tS)}}
  else for(let i=0;i<N;i++)g[i]=cel(rng,fs);
  if(opt.koop){let have=0;const vrij=[];for(let i=0;i<N;i++){if(g[i].s===LOL)have++;else vrij.push(i)}
   const k=Math.max(0,Z.gratis.trigger-have);schud(rng,vrij,k);for(let i=0;i<k;i++)g[vrij[i]]={s:LOL}}
  let win=0,tumbles=0;const tab=fs?'hb':'h';
  for(let guard=0;guard<60;guard++){const tel=new Array(ns).fill(0);for(let i=0;i<N;i++)if(g[i].s<ns)tel[g[i].s]++;
   let raak=false;const weg=new Array(ns).fill(false);
   for(let s=0;s<ns;s++)if(tel[s]>=Z.min){raak=true;weg[s]=true;win+=S[s][tab][band(tel[s])]}
   if(!raak)break;tumbles++;
   const ng=new Array(N);
   for(let c=0;c<Z.kolommen;c++){const keep=[];for(let r=0;r<R;r++){const x=g[c*R+r];if(!(x.s<ns&&weg[x.s]))keep.push(x)}
    const add=R-keep.length;for(let r=0;r<add;r++)ng[c*R+r]=cel(rng,fs);for(let j=0;j<keep.length;j++)ng[c*R+add+j]=keep[j]}
   g=ng}
  let sc=0,mult=0,nb=0;for(let i=0;i<N;i++){if(g[i].s===LOL)sc++;else if(g[i].s===BAL){mult+=g[i].m;nb++}}
  return {tumble:win,sc,mult,nb,tumbles}}
 const lollyH=sc=>sc>=Z.gratis.trigger?Z.lolly.betaalt[Math.min(6,sc)]:0;
 function gratis(rng,cap){let left=Z.gratis.start,tot=0,n=0;cap=cap==null?Z.maxWin*100:cap;
  while(left>0&&n<Z.maxSpins){left--;n++;const s=spin(rng,true);if(s.sc>=Z.gratis.erbijBij)left+=Z.gratis.erbij;
   tot+=s.tumble>0&&s.mult>0?s.tumble*s.mult:s.tumble;if(tot>=cap){tot=cap;break}}
  return {tot,n}}
 // hele ronde in h (honderdsten van de inzet), max win als één grens over basis en bonus samen
 function ronde(rng,koop){const cap=Z.maxWin*100;const s=spin(rng,false,koop?{koop:1}:null);let tot=s.tumble+lollyH(s.sc),bon=false;
  if(s.sc>=Z.gratis.trigger){bon=true;tot+=gratis(rng,Math.max(0,cap-tot)).tot}
  return {tot:Math.min(cap,tot),bon,basis:s.tumble+lollyH(s.sc)}}
 return {spin,gratis,ronde,lollyH,balGem,tS,wS,tB,N,LOL}}

// ---------------------------------------------------------------- Visdief (5 × 4, 20 lijnen, vissen vangen)
function visdief(V){
 const S=V.symbolen,ns=S.length,VIS=S.findIndex(s=>s.id==='vis'),R=V.rijen,L=V.lijnen,WILDSYM=V.wildBetaaltAls;
 const wB=S.map(s=>s.w),tB=som(wB);
 const wF=V.bonus.wild.map(ww=>[...S.map((s,i)=>i===VIS?V.bonus.visW:s.w),ww]);const tF=wF.map(som);
 const visW=rd=>V.bonus.vissen.map(([,w,groot])=>groot?groot[rd]:w),visWT=[0,1,2,3].map(rd=>visW(rd)),visT=visWT.map(som);
 const lijn=(g,tab)=>{let tot=0;for(const Ln of L){let sym=-1,n=0;
   for(let c=0;c<5;c++){const x=g[c*R+Ln[c]];if(x.b)break;if(x.w){n++;continue}if(sym<0){sym=x.s;n++;continue}if(x.s===sym){n++;continue}break}
   if(sym<0&&n>=3)sym=WILDSYM;if(sym>=0&&n>=3)tot+=S[sym][tab][n-3]}return tot};
 function spin(rng,koop){const g=new Array(5*R);for(let i=0;i<5*R;i++)g[i]={s:kies(rng,wB,tB)};
  let rollen=[];if(koop){rollen=schud(rng,[0,1,2,3,4],3).slice(0,3);for(let c=0;c<5;c++)if(!rollen.includes(c)&&kans(rng,V.koop.p))rollen.push(c)}
  else for(let c=0;c<5;c++)if(kans(rng,V.boei))rollen.push(c);
  rollen.sort((a,b)=>a-b);for(const c of rollen)g[c*R+Math.floor(rng()*R)]={b:1};
  return {win:koop?0:lijn(g,'h'),sc:rollen.length}}
 function gratis(rng,start,cap){cap=cap==null?V.maxWin*100:cap;let left=start,tot=0,caught=0,lvl=0,n=0;
  while(n<V.maxSpins){if(left<=0){if(lvl<3&&caught>=(lvl+1)*V.bonus.perRonde){lvl++;left=V.bonus.nieuweRonde}else break}
   left--;n++;const wl=Math.min(3,Math.floor(caught/V.bonus.perRonde)),x=V.bonus.rondeX[lvl];
   const g=new Array(5*R);let nw=0,vs=0;
   for(let i=0;i<5*R;i++){const k=kies(rng,wF[wl],tF[wl]);if(k===ns){g[i]={w:1};nw++}else{g[i]={s:k};if(k===VIS)vs+=V.bonus.vissen[kies(rng,visWT[lvl],visT[lvl])][0]}}
   tot+=(lijn(g,'hb')+nw*vs)*x;caught+=nw;if(tot>=cap){tot=cap;break}}
  return {tot,lvl,n}}
 function ronde(rng,koop){const cap=V.maxWin*100;const s=spin(rng,koop);let tot=s.win,bon=false;
  if(s.sc>=3){bon=true;tot+=gratis(rng,V.bonus.start[Math.min(5,s.sc)],Math.max(0,cap-tot)).tot}
  return {tot:Math.min(cap,tot),bon,basis:s.win}}
 return {spin,gratis,ronde,lijn,VIS}}

// ---------------------------------------------------------------- Gouden Draak (5 × 3, 20 lijnen, reuzensymbool, muntenbonus)
function draak(D){
 const S=D.symbolen,ns=S.length,R=D.rijen,L=D.lijnen,WILD=ns;
 const wR=c=>c>=1&&c<=3?[...S.map(s=>s.w),D.parel.w]:S.map(s=>s.w);const wRol=[0,1,2,3,4].map(wR),tRol=wRol.map(som);
 const cw=[...S.map(s=>s.cw),D.parel.cw,D.gong.cw],ct=som(cw);
 const mw=D.munten.map(m=>m[1]),mt=som(mw),mv=i=>D.munten[i][0];
 const lijn=(g,tab)=>{let tot=0;for(const Ln of L){let sym=-1,n=0;
   for(let c=0;c<5;c++){const x=g[c*R+Ln[c]];if(x.g||x.m!=null)break;if(x.w){n++;continue}if(sym<0){sym=x.s;n++;continue}if(x.s===sym){n++;continue}break}
   if(sym<0&&n>=3)sym=ns-1;if(sym>=0&&n>=3)tot+=S[sym][tab][n-3]}return tot};
 function vul(rng,force){const g=new Array(5*R);
  for(let c=0;c<5;c++)for(let r=0;r<R;r++){if(kans(rng,D.munt.q))g[c*R+r]={m:mv(kies(rng,mw,mt))};else{const k=kies(rng,wRol[c],tRol[c]);g[c*R+r]=k===WILD?{w:1}:{s:k}}}
  for(const c of [0,2,4])if(force==='fs'||kans(rng,D.gong.p))g[c*R+Math.floor(rng()*R)]={g:1};
  if(force==='hs'){let n=g.filter(x=>x.m!=null).length;const vrij=[];g.forEach((x,i)=>{if(x.m==null&&!x.g)vrij.push(i)});
   const k=Math.max(0,D.munt.trigger-n);schud(rng,vrij,k);for(let i=0;i<k;i++)g[vrij[i]]={m:mv(kies(rng,mw,mt))}}
  return g}
 function spin(rng,force){const g=vul(rng,force);let sc=0,mu=0;g.forEach(x=>{if(x.g)sc++;if(x.m!=null)mu++});
  return {g,win:force?0:lijn(g,'h'),fs:sc>=3,hs:mu>=D.munt.trigger}}
 function gratis(rng,cap){cap=cap==null?D.maxWin*100:cap;let left=D.gratis.start,tot=0,n=0;
  while(left>0&&n<D.maxSpins){left--;n++;const k=kies(rng,cw,ct);const g=new Array(5*R);
   for(const c of [0,4])for(let r=0;r<R;r++)g[c*R+r]={s:kies(rng,wRol[0],tRol[0])};
   for(let c=1;c<=3;c++)for(let r=0;r<R;r++)g[c*R+r]=k<ns?{s:k}:k===ns?{w:1}:{g:1};
   let gong0=false,gong4=false;for(const c of [0,4])if(kans(rng,D.gratis.gongBuiten)){g[c*R+Math.floor(rng()*R)]={g:1};if(c===0)gong0=true;else gong4=true}
   if(k===ns+1&&gong0&&gong4)left+=D.gratis.erbij;
   tot+=lijn(g,'hb');if(tot>=cap){tot=cap;break}}
  return {tot,n}}
 // muntenbonus: start = lijst met waarden per vakje (null = leeg). pk per 1.000, afhankelijk van hoeveel vakjes vol zijn.
 function munten(rng,cells,cap){cap=cap==null?D.maxWin*100:cap;let left=D.munt.spins,n=0;
  while(left>0&&cells.some(x=>x==null)&&n<300){n++;let nieuw=false;
   for(let i=0;i<cells.length;i++){if(cells[i]!=null)continue;const vol=cells.filter(x=>x!=null).length;if(kans(rng,D.munt.pk[vol])){cells[i]=mv(kies(rng,mw,mt));nieuw=true}}
   left=nieuw?D.munt.spins:left-1}
  const vol=cells.every(x=>x!=null);const s=cells.reduce((a,v)=>a+(v==null?0:v),0);
  return {tot:Math.min(cap,vol?D.mega*100:s),vol}}
 const start=g=>g.map(x=>x.m!=null?x.m:null);
 function ronde(rng,koop){const cap=D.maxWin*100;
  if(koop==='fs'){spin(rng,'fs');return {tot:gratis(rng).tot,bon:true}}
  if(koop==='hs'){const s=spin(rng,'hs');return {tot:munten(rng,start(s.g)).tot,bon:true}}
  const s=spin(rng);let tot=s.win,bon=false;
  if(s.fs){bon=true;tot+=gratis(rng,Math.max(0,cap-tot)).tot}
  if(s.hs&&tot<cap){bon=true;tot+=munten(rng,start(s.g),cap-tot).tot}
  return {tot:Math.min(cap,tot),bon,basis:s.win}}
 return {spin,gratis,munten,start,ronde,lijn}}

module.exports={suikerbaron,visdief,draak,kies,kans,schud,som};
