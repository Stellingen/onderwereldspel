// Overgenomen uit ontwerp 06 (proef-persoon/persoon-proef.html), regels 45-459, zonder wijzigingen.
// In het spel wordt dit public/js/persoon.js. Het prototype gebruikt het om overal hetzelfde personage te tonen.
const Persoon=(()=>{
/* ---------- kleur ---------- */
const hx=h=>{const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255]};
const toHex=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>{const A=hx(a),B=hx(b);return toHex(A.map((v,i)=>v+(B[i]-v)*t))};
const mul=(a,k)=>toHex(hx(a).map(v=>v*k));
const hel=a=>{const [r,g,b]=hx(a);return (r*.3+g*.59+b*.11)/255};
// tonen: huid krijgt warme schaduw, stof een koele. Randlicht is koel (avondstad), hoofdlicht warm.
function tonen(c,warm){const L=hel(c);
  if(warm)return {b:c,s:mix(mul(c,.8),'#7d2f27',.17),d:mix(mul(c,.62),'#4a1418',.22),r:mix(c,'#ffe2c8',.38),l:mix(mul(c,.42),'#24100e',.4),h:mix(c,'#fff3e6',.35)};
  return {b:c,s:mix(mul(c,L<.12?.78:.72),'#1c2440',.2),d:mix(mul(c,.5),'#0c0f1c',.3),r:mix(c,'#bcd4ff',L<.15?.3:.4),l:mix(mul(c,.34),'#0b0a10',.5),h:mix(c,'#ffffff',L>.7?.5:.28)}}

/* ---------- paletten ---------- */
const HUID={h01:'#f7dcc6',h02:'#efc8a6',h03:'#e6b68c',h04:'#d8a87c',h05:'#c89366',h06:'#b48157',h07:'#9c6a45',h08:'#87583a',h09:'#704631',h10:'#5b3727',h11:'#46291d',h12:'#331e16'};
const HAAR={zwart:'#1a161b',donkerbruin:'#30221a',bruin:'#563924',kastanje:'#6e3a22',lichtbruin:'#8b613b',donkerblond:'#a9824f',blond:'#d3b06c',platina:'#e8dab4',rood:'#a4461f',koper:'#c4652b',grijs:'#8f8c88',wit:'#e3dfd7'};
const OOG={bruin:'#5b3a22',donker:'#2a1a10',hazel:'#8a6a2a',groen:'#3f7a46',blauw:'#4373b8',grijs:'#7f8d99',amber:'#a8742a',lichtblauw:'#7fa9d6'};

/* ---------- vormen ---------- */
const f1=v=>Math.round(v*10)/10;
const pt=p=>f1(p[0])+' '+f1(p[1]);
// vloeiende lijn door punten (Catmull-Rom → Bezier). Punt [x,y,1] = harde hoek.
function glad(P,dicht,t){t=t==null?1:t;const n=P.length,g=i=>dicht?P[(i+n)%n]:P[Math.max(0,Math.min(n-1,i))];let d='M'+pt(P[0]);
  const N=dicht?n:n-1;for(let i=0;i<N;i++){const p0=g(i-1),p1=g(i),p2=g(i+1),p3=g(i+2);
    const c1=p1[2]?p1:[p1[0]+(p2[0]-p0[0])/6*t,p1[1]+(p2[1]-p0[1])/6*t],c2=p2[2]?p2:[p2[0]-(p3[0]-p1[0])/6*t,p2[1]-(p3[1]-p1[1])/6*t];
    d+=' C'+pt(c1)+' '+pt(c2)+' '+pt(p2)}return d+(dicht?'Z':'')}
const spiegel=(P,cx)=>P.map(p=>[2*cx-p[0],p[1],p[2]]);
// helft van iets symmetrisch: links van boven naar onder, rechts gespiegeld terug omhoog
const symm=(L,cx)=>L.concat(spiegel(L,cx).reverse());
// ledemaat of mouw: punten [x,y], breedtes w; y0..y1 (afkappen), kap boven/onder rond (true) of recht (false)
function opY(P,W,y){for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];if(y>=a[1]&&y<=b[1]){const t=(y-a[1])/(b[1]-a[1]||1);return [a[0]+(b[0]-a[0])*t,W[i]+(W[i+1]-W[i])*t]}}
  return y<P[0][1]?[P[0][0],W[0]]:[P[P.length-1][0],W[W.length-1]]}
function buis(P,W,y0,y1,o){o=o||{};const ys=[y0].concat(P.map(p=>p[1]).filter(y=>y>y0+2&&y<y1-2),[y1]);const L=[],R=[];
  ys.forEach((y,i)=>{const [x,w]=opY(P,W,y),k=(i===0||i===ys.length-1)&&!(i===0?o.rondBoven:o.rondOnder)?1:0;L.push([x-w/2,y,k]);R.push([x+w/2,y,k])});
  const B=[],T=[];if(o.rondOnder){const [x,w]=opY(P,W,y1);B.push([x,y1+w*.42])}if(o.rondBoven){const [x,w]=opY(P,W,y0);T.push([x+(o.kapX||0),y0-w*.36])}
  return glad(L.concat(B,R.reverse(),T),true)}
const cirkel=(x,y,r)=>`M${f1(x-r)} ${f1(y)}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const ellips=(x,y,rx,ry)=>`M${f1(x-rx)} ${f1(y)}a${rx} ${ry} 0 1 0 ${2*rx} 0a${rx} ${ry} 0 1 0 ${-2*rx} 0Z`;

/* ---------- tekencontext ---------- */
function Ctx(pre){let n=0;const defs=[];const R={pre,defs,id:()=>pre+(n++).toString(36),pats:{}};
  // vorm: één vlak met schaduw in twee tinten plus randlicht. o: warm, pat (patroon-id), mat ('mat'|'glans'|'fluweel'|'metaal'),
  // sx/sy (breedte schaduwband), r (randlicht), lw (lijndikte), in (details binnen het vlak), op (details erboven)
  R.vorm=(d,c,o)=>{o=o||{};const id=R.id(),T=tonen(c,o.warm),sx=o.sx!=null?o.sx:4.5,sy=o.sy!=null?o.sy:2.5,r=o.r!=null?o.r:1.3;
    defs.push(`<path id="${id}" d="${d}"/><clipPath id="${id}k"><use href="#${id}"/></clipPath>`);
    let s=`<g clip-path="url(#${id}k)"><use href="#${id}" fill="${T.r}"/><use href="#${id}" fill="${T.s}" transform="translate(${-r} ${-r*.2})"/>`
      +`<use href="#${id}" fill="${c}" transform="translate(${-sx-r} ${-sy})"/>`;
    if(o.pat)s+=`<use href="#${id}" fill="url(#${o.pat})"/>`;
    if(o.mat==='glans')s+=`<use href="#${id}" fill="url(#${pre}gg)"/>`;else if(o.mat==='fluweel')s+=`<use href="#${id}" fill="url(#${pre}gf)"/>`;else if(o.mat==='metaal')s+=`<use href="#${id}" fill="url(#${pre}gm)"/>`;
    s+=`<use href="#${id}" fill="url(#${pre}gl)"/>`;
    if(o.in)s+=typeof o.in==='function'?o.in(T):o.in;
    s+='</g>';if(o.lw!==0)s+=`<use href="#${id}" fill="none" stroke="${o.lc||T.l}" stroke-width="${o.lw||1.15}" stroke-linejoin="round"/>`;
    if(o.op)s+=typeof o.op==='function'?o.op(T):o.op;return s};
  R.lijn=(d,c,w,op,extra)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op!=null?` opacity="${op}"`:''}${extra||''}/>`;
  R.vlak=(d,c,op)=>`<path d="${d}" fill="${c}"${op!=null?` opacity="${op}"`:''}/>`;
  // patronen (stofuitdrukking): één keer per tekening en kleur
  R.pat=(soort,c,c2)=>{const k=soort+c+(c2||'');if(R.pats[k])return R.pats[k];const id=R.id();R.pats[k]=id;let p='';
    if(soort==='denim')p=`<pattern id="${id}" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 1.5h3" stroke="${mix(c,'#ffffff',.25)}" stroke-width=".7" opacity=".45"/></pattern>`;
    else if(soort==='krijt')p=`<pattern id="${id}" width="5.5" height="10" patternUnits="userSpaceOnUse"><path d="M2.7 0v10" stroke="${c2||mix(c,'#ffffff',.5)}" stroke-width=".45" opacity=".55"/></pattern>`;
    else if(soort==='rib')p=`<pattern id="${id}" width="2.4" height="10" patternUnits="userSpaceOnUse"><path d="M1.2 0v10" stroke="${mul(c,.55)}" stroke-width=".8" opacity=".5"/></pattern>`;
    else if(soort==='ruit')p=`<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 3h12M0 9h12" stroke="${c2}" stroke-width="1.6" opacity=".35"/><path d="M3 0v12M9 0v12" stroke="${c2}" stroke-width="1.6" opacity=".35"/><path d="M0 6h12M6 0v12" stroke="${mix(c,'#ffffff',.5)}" stroke-width=".4" opacity=".5"/></pattern>`;
    else if(soort==='camo')p=`<pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M2 4q6-4 10 1t-2 7-8-8zM15 14q7-3 9 3t-7 6-2-9zM3 18q4 0 5 4t-5 2z" fill="${c2}" opacity=".7"/><path d="M14 2q5 0 6 3t-5 3zM6 12q3-1 4 2t-4 2z" fill="${mul(c,.6)}" opacity=".6"/></pattern>`;
    else if(soort==='slang')p=`<pattern id="${id}" width="5" height="4" patternUnits="userSpaceOnUse"><path d="M0 4q2.5-4 5 0" stroke="${mul(c,.6)}" stroke-width=".7" fill="none" opacity=".7"/></pattern>`;
    else if(soort==='gebreid')p=`<pattern id="${id}" width="3.2" height="3.2" patternUnits="userSpaceOnUse"><path d="M0 0l1.6 3.2L3.2 0" stroke="${mul(c,.62)}" stroke-width=".55" fill="none" opacity=".55"/></pattern>`;
    else if(soort==='quilt')p=`<pattern id="${id}" width="20" height="9" patternUnits="userSpaceOnUse"><path d="M0 8.5h20" stroke="${mul(c,.55)}" stroke-width="1.1" opacity=".8"/><path d="M0 1.6h20" stroke="${mix(c,'#ffffff',.4)}" stroke-width="1" opacity=".35"/></pattern>`;
    defs.push(p);return id};
  return R}

/* ---------- het skelet (vooraanzicht, staand) ---------- */
// Alle maten van een volwassene van 1,80 m; lengte schaalt het geheel. Bouw en figuur bepalen de breedtes.
function skelet(p){const fig=p.lijf.figuur,b=['smal','gemiddeld','stevig','breed'].indexOf(p.lijf.bouw),bi=b<0?1:b;
  const kies=(m,v)=>fig==='v'?v[bi]:fig==='n'?(m[bi]+v[bi])/2:m[bi];
  const J={cx:110,vloer:386,fig,bouw:bi,
    SW:kies([38.5,40.5,43.5,46.5],[34,36,39,42.5]),       // schouder (half)
    CW:kies([32,34,37.5,41.5],[29.5,31.5,35,39]),          // borst
    WW:kies([25.5,27.5,31.5,37],[21.5,23.5,28,33.5]),      // taille
    HW:kies([27.5,29.5,32.5,37],[31,33,36.5,40.5]),        // heup
    NW:kies([6.2,6.8,7.8,8.8],[5.2,5.6,6.3,7.2]),          // nek
    LW:kies([.9,1,1.12,1.26],[.8,.88,.98,1.1]),            // dikte armen en benen
    hoofdB:fig==='v'?15.8:fig==='n'?16.3:16.8,borst:fig==='v'?[2.5,3.2,4.2,5][bi]:0,
    s:[.95,.975,1,1.025,1.05][p.lijf.lengte|0]};
  const c=J.cx,SW=J.SW,LW=J.LW;
  // armen (links in beeld = rechterarm van het personage)
  J.arm=sg=>({P:[[c+sg*(SW-6.5),103],[c+sg*(SW-4.5),134],[c+sg*(SW-2.5),166],[c+sg*(SW-2),192],[c+sg*(SW-2.2),224]],
    W:[18,15.2,11.6,12.6,8.6].map(w=>w*LW)});
  J.been=sg=>{const H=J.HW;return {P:[[c+sg*(H/2+.5),206],[c+sg*(H/2-1.5),252],[c+sg*13,298],[c+sg*13.4,322],[c+sg*12,368]],
    W:[H+2,H*.84,17.5*LW,19.5*LW,9.8*LW]}};
  return J}

/* ---------- lichaam ---------- */
function romp(J){const c=J.cx,{SW,CW,WW,HW,NW}=J;
  return glad(symm([[c-NW-1,84],[c-SW+9,90.5],[c-SW+1,97],[c-CW,119],[c-CW+1.5,141],[c-WW,172],[c-HW,199],[c-HW+1,216],[c,229,1]],c).concat([[c+NW+1,84,1],[c,87]]),true)}
function hand(R,J,sg,kleur,warm,ring){const A=J.arm(sg),[x,y]=A.P[4],k=J.LW,s=(px,py)=>[x+sg*px*k,y+py*k];
  const P=[s(-4.6,-1),s(-5.4,7),s(-5.6,15),s(-4.4,22),s(-1.4,26),s(1.8,25.6),s(4,21),s(4.8,15),s(6.6,11.5),s(8.2,7.6),s(6.2,4.5),s(4.6,1),s(4,-1)];
  let o=R.vorm(glad(P,true),kleur,{warm,sx:2.2,sy:1.5,r:1,lw:1,in:T=>R.lijn(`M${pt(s(-3.4,15))} Q${pt(s(-2.6,20))} ${pt(s(-1.6,25))}M${pt(s(-.6,15.4))} Q${pt(s(.2,20))} ${pt(s(1,24.6))}M${pt(s(2.2,15))} Q${pt(s(2.8,18.6))} ${pt(s(3.6,21.6))}`,T.l,.7,.7)+R.vlak(ellips(x+sg*-1*k,y+8*k,3.4*k,4*k),T.s,.35)+R.lijn(`M${pt(s(4.6,4))} Q${pt(s(3,9))} ${pt(s(4.4,13))}`,T.s,.9,.8)});
  if(ring)o+=R.vorm(`M${pt(s(-1.9,17.4))} l${sg*3.4*k} -.6 l${sg*.3} 1.7 l${-sg*3.4*k} .6z`,ring,{sx:.6,sy:.4,r:.3,lw:.5,mat:'metaal'});
  return o}

/* ---------- gezicht ---------- */
function gezichtVorm(J,p){const c=J.cx,B=J.hoofdB,v=p.gezicht.vorm,kaak=p.gezicht.kaak;
  const kb={rond:B-.3,ovaal:B-2,hoekig:B-.6,smal:B-3,hart:B-4.2}[v]||B-2,
        cb={rond:B+.5,ovaal:B,hoekig:B,smal:B-1.4,hart:B+.6}[v]||B,
        kin={rond:7.5,ovaal:6,hoekig:7.5,smal:5,hart:4}[v]||6,ky=kaak==='breed'?1:kaak==='spits'?-1.2:0;
  const sharp=v==='hoekig'||kaak==='breed'?1:0;
  return glad(symm([[c,23.5],[c-B*.72,26.5],[c-B+.3,36],[c-cb,50],[c-kb-ky,64.5,sharp],[c-kin-ky*.6,75],[c,78.2,0]],c).slice(0,-1),true)}
function hoofd(R,J,p,o){const c=J.cx,sk=HUID[p.huid]||HUID.h05,T=tonen(sk,1),g=p.gezicht,B=J.hoofdB,v=J.fig==='v';o=o||{};
  let s='';
  // nek met schaduw onder de kin
  const nek=`M${c-J.NW} 62 L${c-J.NW-.6} 88 Q${c} 92 ${c+J.NW+.6} 88 L${c+J.NW} 62Z`;
  s+=R.vorm(nek,sk,{warm:1,sx:3,sy:0,in:R.vlak(ellips(c+1,77.5,J.NW+3,7),T.d,.75)+R.lijn(`M${c-J.NW+1.5} 80 Q${c-J.NW+3} 86 ${c-J.NW+2} 90`,T.s,1.2,.5)});
  if(p.kenmerken.some(k=>k.soort==='tattoo'&&k.plek==='nek'))s+=R.lijn(`M${c+J.NW-4.5} 79 q2 -3 4 0 q-2 2 0 4 M${c+J.NW-4} 84 l3 -1`,'#1f2f4a',1,.8);
  // oren
  const oor=sg=>{const x=c+sg*(B-.6),P=[[x,47.5],[x+sg*3.4,46.5],[x+sg*4.6,51],[x+sg*3.6,57],[x+sg*1.4,61],[x,59.5]];
    return R.vorm(glad(P,true),sk,{warm:1,sx:1.4,sy:1,r:.8,lw:1,in:R.lijn(`M${x+sg*1} 49.5 Q${x+sg*3.2} 50.5 ${x+sg*2.6} 55 Q${x+sg*2} 57.5 ${x+sg*.8} 57`,T.s,1,.9)})};
  if(!o.gedekt)s+=oor(-1)+oor(1);
  // gezicht: wangschaduw rechts, oogkassen, licht op voorhoofd en jukbeen
  const ld=p.lijf.leeftijd|0;
  s+=R.vorm(gezichtVorm(J,p),sk,{warm:1,sx:5,sy:1.2,r:1.4,in:T2=>{let q='';
    q+=R.vlak(ellips(c-7.6,50.5,6.4,4.2),T2.s,.32)+R.vlak(ellips(c+7.6,50.5,6.4,4.2),T2.s,.4);           // oogkassen
    q+=R.vlak(ellips(c-9,58.5,4.6,2.6),'#d9624f',v?.16:.08)+R.vlak(ellips(c+9.4,58.5,4.6,2.6),'#d9624f',v?.14:.06); // blos
    q+=R.vlak(ellips(c-6,32,8,3.4),T2.h,.35)+R.vlak(ellips(c-11,55,2.6,3.6),T2.h,.3);                    // licht
    q+=R.vlak(`M${c-6} 76 Q${c} 81 ${c+8} 75 L${c+8} 80 L${c-6} 80Z`,T2.s,.6);                            // onder de kin
    if(ld>=1)q+=R.lijn(`M${c-6.2} 60 Q${c-8} 64.5 ${c-6.5} 68.5M${c+6.2} 60 Q${c+8} 64.5 ${c+6.5} 68.5`,T2.s,.9,.75);
    if(ld>=2)q+=R.lijn(`M${c-9} 31.5 Q${c} 29.6 ${c+9} 31.5M${c-7} 35 Q${c} 33.6 ${c+7} 35M${c-15} 50 l-2.4 -1M${c-15} 52.4 l-2.4 .6M${c+15} 50 l2.4 -1M${c+15} 52.4 l2.4 .6`,T2.s,.75,.7);
    if(ld>=3)q+=R.lijn(`M${c-11} 55.5 Q${c-8} 57.6 ${c-4} 56.4M${c+11} 55.5 Q${c+8} 57.6 ${c+4} 56.4M${c-4} 72 Q${c} 73.4 ${c+4} 72`,T2.s,.75,.6);
    return q}});
  if(o.gedekt)return s;
  // kenmerken op de huid
  p.kenmerken.forEach(k=>{if(k.soort==='sproeten')for(let i=0;i<18;i++){const a=i*2.4,r=3+((i*7)%5);s+=R.vlak(cirkel(c+(i%2?1:-1)*(5+r*.9),55.5+Math.sin(a)*2.2,.45),mul(sk,.72),.7)}
    if(k.soort==='moedervlek')s+=R.vlak(cirkel(c+8.5,66,.8),mul(sk,.45));
    if(k.soort==='litteken'&&k.plek==='wang')s+=R.lijn(`M${c+12} 53 L${c+7.5} 63`,mix(sk,'#f3c9be',.55),1.6,.9)+R.lijn(`M${c+11} 55 l1.5 .8M${c+9.6} 58 l1.5 .8M${c+8.4} 61 l1.5 .8`,mul(sk,.75),.6,.8);
    if(k.soort==='litteken'&&k.plek==='wenkbrauw')s+=R.lijn(`M${c-10} 42 l2.2 5`,mix(sk,'#f3c9be',.6),1.4,.95)});
  // ogen
  const ou=p.gezicht.ogenVorm||'amandel',oy=51,ok=OOG[p.gezicht.oogKleur]||OOG.bruin,st=p.gezicht.uitstraling||'rustig';
  const oog=sg=>{const x=c+sg*7.4,w=ou==='rond'?3.9:ou==='smal'?4.4:4.2,hT=ou==='rond'?2.9:ou==='smal'?1.6:2.3,hB=ou==='rond'?2.3:ou==='smal'?1.3:1.8,tilt=ou==='hangend'?-0.8:0.5;
    const a=[x-sg*w,oy+(sg>0?0:0)],b=[x+sg*w,oy-tilt],wit=`M${pt(a)} Q${pt([x,oy-hT*2+(st==='koel'?1.2:0)])} ${pt(b)} Q${pt([x,oy+hB*2])} ${pt(a)}Z`,id=R.id();
    R.defs.push(`<clipPath id="${id}"><path d="${wit}"/></clipPath>`);
    let e=R.vlak(wit,'#efe9e2');
    e+=`<g clip-path="url(#${id})"><path d="${cirkel(x+sg*.2,oy+.15,2.35)}" fill="${ok}"/><path d="${cirkel(x+sg*.2,oy+.15,2.35)}" fill="none" stroke="${mul(ok,.45)}" stroke-width=".7"/>`
      +`<path d="${cirkel(x+sg*.2,oy+.15,1.05)}" fill="#0c0b0d"/><path d="${cirkel(x+sg*.2-.8,oy-.7,.55)}" fill="#fff"/><path d="M${pt(a)} Q${pt([x,oy-hT*2])} ${pt(b)}" fill="none" stroke="${T.d}" stroke-width="2.2" opacity=".35"/></g>`;
    e+=R.lijn(`M${pt(a)} Q${pt([x,oy-hT*2+(st==='koel'?1.2:0)])} ${pt(b)}`,mix(T.l,'#140c0c',.5),v?1.5:1.25);                // bovenooglid
    if(v)e+=R.lijn(`M${pt(b)} l${sg*1.6} -1.2M${pt([x+sg*w*.55,oy-hT*1.7])} l${sg*.9} -1.3`,mix(T.l,'#140c0c',.5),.8);   // wimpers
    e+=R.lijn(`M${pt([x-sg*w*.7,oy-hT*2-1.3])} Q${pt([x,oy-hT*2-2.6])} ${pt([x+sg*w*.9,oy-hT*2-1])}`,T.s,.8,.8);          // ooglidplooi
    e+=R.lijn(`M${pt([x-sg*w*.6,oy+hB*1.5])} Q${pt([x,oy+hB*2+.4])} ${pt([x+sg*w*.7,oy+hB*1.4])}`,T.s,.7,ld>=2?.9:.5);     // onderooglid
    return e};
  s+=oog(-1)+oog(1);
  // wenkbrauwen
  const wb=p.gezicht.wenkbrauw||'recht',hc=HAAR[p.haar.kleur]||HAAR.donkerbruin,bc=hel(hc)>.55?mul(hc,.62):hc,bw={dik:2.8,dun:1.3,recht:2.1,boog:1.9,gebroken:2.1}[wb]||2;
  const brauw=sg=>{const x=c+sg*7.4,y=oy-6.2,lift=st==='boos'?(sg>0?2.2:2.2):st==='vrolijk'?-1:0,arc=wb==='boog'?2.6:wb==='recht'?.8:1.6;
    const P=`M${pt([x-sg*4.8,y+1.4+lift])} Q${pt([x-sg*.5,y-arc+(st==='boos'?1.4:0)])} ${pt([x+sg*5.2,y+.8+(st==='koel'?.6:0)])}`;
    return R.lijn(P,bc,bw)+(wb==='gebroken'?R.lijn(`M${pt([x+sg*.4,y-2])} l${sg*.6} 3`,sk,1.1):'')};
  s+=brauw(-1)+brauw(1);
  // neus: licht op de rug, schaduw rechts, neusvleugels
  const nv=p.gezicht.neus||'recht',nb={recht:3.4,breed:4.6,smal:2.6,haak:3.4,stomp:3.8}[nv]||3.4,ny=62.2;
  s+=R.vlak(`M${c+.6} 48 Q${c+2.2} 56 ${c+nb+.4} ${ny-1} Q${c+2} ${ny+.6} ${c+.6} ${ny-0.2}Z`,T.s,.55);
  s+=R.lijn(`M${c-.6} 47.5 L${c-1} ${ny-4}`,T.h,1.1,.55);
  s+=R.lijn(`M${c-nb} ${ny-1.8} Q${c-nb-.6} ${ny+.6} ${c-nb+1.6} ${ny+.6} Q${c} ${ny+1.8} ${c+nb-1.6} ${ny+.6} Q${c+nb+.6} ${ny+.6} ${c+nb} ${ny-1.8}`,T.l,1,.9);
  if(nv==='haak')s+=R.lijn(`M${c+.6} 52 q1.4 3 .3 6`,T.l,.8,.6);
  // mond
  const mv=p.gezicht.mond||'gewoon',mw={gewoon:5.2,breed:6.6,smal:3.9,vol:5.4,dun:5}[mv]||5,my=68.6,lip=p.gezicht.lip||mix(mul(sk,.82),'#b2554e',v?.45:.25),lipD=mul(lip,.78);
  const vol=mv==='vol'?1.5:mv==='dun'?.6:1,lach=st==='vrolijk'?1.4:st==='boos'?-.9:0;
  s+=R.vlak(`M${c-mw} ${my} Q${c-mw/2} ${my-2.2*vol} ${c} ${my-1.3*vol} Q${c+mw/2} ${my-2.2*vol} ${c+mw} ${my} Q${c} ${my+.4} ${c-mw} ${my}Z`,lipD,.92);
  s+=R.vlak(`M${c-mw+.8} ${my+.2} Q${c} ${my+3.6*vol} ${c+mw-.8} ${my+.2}Z`,lip,.92);
  s+=R.vlak(ellips(c-1.2,my+1.6*vol,1.8,.55),'#ffffff',.25);
  s+=R.lijn(`M${c-mw-.4} ${my-lach*.6} Q${c} ${my+lach+.4} ${c+mw+.4} ${my-lach*.6+(st==='koel'?-.8:0)}`,mix(T.l,'#1c0c0c',.4),1.05);
  if(st==='vrolijk')s+=R.lijn(`M${c-mw-1.2} ${my-1.4} q-.6 .8 0 1.8M${c+mw+1.2} ${my-1.4} q.6 .8 0 1.8`,T.s,.8,.8);
  // gezichtshaar
  s+=baard(R,J,p,hc);
  p.kenmerken.forEach(k=>{if(k.soort==='piercing'&&k.plek==='oor')s+=R.vorm(cirkel(c-B-2.4,59.6,1.3),'#e2b53c',{sx:.5,sy:.4,r:.3,lw:.4,mat:'metaal'})+R.vorm(cirkel(c+B+2.4,59.6,1.3),'#e2b53c',{sx:.5,sy:.4,r:.3,lw:.4,mat:'metaal'});
    if(k.soort==='piercing'&&k.plek==='neus')s+=R.vlak(cirkel(c-2.6,60.4,.7),'#d9dde3')});
  return s}
function baard(R,J,p,hc){const c=J.cx,B=J.hoofdB,t=p.haar.baard,col=HAAR[p.haar.baardKleur]||hc,sk=HUID[p.huid];if(!t||t==='geen')return '';
  const snor=R.vorm(`M${c-6.4} 66.8 Q${c-4} 63.2 ${c} 64.6 Q${c+4} 63.2 ${c+6.4} 66.8 Q${c+6.8} 68.4 ${c+5} 67.4 Q${c+2.4} 66.4 ${c} 66.9 Q${c-2.4} 66.4 ${c-5} 67.4 Q${c-6.8} 68.4 ${c-6.4} 66.8Z`,col,{sx:1.2,sy:.8,r:.6,lw:.7});
  const sik=R.vorm(`M${c-3.6} 72.5 Q${c} 71 ${c+3.6} 72.5 L${c+2.8} 79 Q${c} 81 ${c-2.8} 79Z`,col,{sx:1.2,sy:.8,r:.6,lw:.7});
  if(t==='stoppels')return R.vlak(`M${c-B+1} 55 Q${c-B+1.5} 70 ${c-6} 76.5 Q${c} 79.6 ${c+6} 76.5 Q${c+B-1.5} 70 ${c+B-1} 55 Q${c+B-3} 63 ${c+9} 66 Q${c+5} 63.4 ${c} 64 Q${c-5} 63.4 ${c-9} 66 Q${c-B+3} 63 ${c-B+1} 55Z`,mix(col,sk,.25),.32);
  if(t==='snor')return snor;
  if(t==='sik')return snor+sik;
  if(t==='ringbaard')return R.vorm(`M${c-6.6} 67 Q${c-7.4} 76 ${c} 80.4 Q${c+7.4} 76 ${c+6.6} 67 L${c+5.3} 67.6 Q${c+5.4} 74 ${c} 75.6 Q${c-5.4} 74 ${c-5.3} 67.6Z`,col,{sx:1.4,sy:1,r:.7,lw:.7})+snor;
  // volle of korte baard: kaaklijn van oor tot oor, mond vrij
  const kort=t==='kortebaard';
  return R.vorm(`M${c-B+.4} 52 Q${c-B-.2} 70 ${c-8} 79.5 Q${c} ${kort?83:87} ${c+8} 79.5 Q${c+B+.2} 70 ${c+B-.4} 52 L${c+B-2.6} 52 Q${c+B-3} 62 ${c+8} 66.5 Q${c+4.5} 72.6 ${c} 72.4 Q${c-4.5} 72.6 ${c-8} 66.5 Q${c-B+3} 62 ${c-B+2.6} 52Z`,col,
    {sx:3,sy:1.4,r:1,lw:.8,in:T=>R.lijn(`M${c-10} 70 q1 4 3 6M${c-6} 74 q1 4 2.6 5.4M${c+10} 70 q-1 4 -3 6M${c+6} 74 q-1 4 -2.6 5.4`,T.h,.7,.45)})+snor}

/* ---------- haar ---------- */
function haarAchter(R,J,p,pet){const c=J.cx,h=HAAR[p.haar.kleur]||HAAR.donkerbruin,k=p.haar.kapsel;
  if(k==='lang')return R.vorm(glad([[c-20,40],[c-22,70],[c-24,104],[c-14,110,1],[c+14,110,1],[c+24,104],[c+22,70],[c+20,40],[c,20]],true),h,{sx:4,sy:2,in:T=>R.lijn(`M${c-18} 80 q-1 14 -3 24M${c+18} 80 q1 14 3 24`,T.s,1.2,.7)});
  if(k==='bob')return R.vorm(glad([[c-20,38],[c-22,60],[c-21,77,1],[c+21,77,1],[c+22,60],[c+20,38],[c,20]],true),h,{sx:4,sy:2});
  if(k==='afro'&&!pet)return R.vorm(glad([[c-25,48],[c-27,30],[c-17,14],[c,9.5],[c+17,14],[c+27,30],[c+25,48],[c+19.5,57],[c-19.5,57]],true),h,{sx:6,sy:3,r:2,in:T=>{let q='';for(let i=0;i<46;i++){const a=i*2.39,r=4+((i*11)%21);q+=R.lijn(`M${f1(c+Math.cos(a)*r-1.6)} ${f1(34+Math.sin(a)*r*.85)} q1.6 -1.8 3.2 0`,i%3?T.s:T.h,.9,.55)}return q}});
  if(k==='paardenstaart')return R.vorm(glad([[c+12,34],[c+20,44],[c+23,68],[c+21,96],[c+17,104],[c+15,92],[c+15,66],[c+10,44]],true),h,{sx:3,sy:2,in:T=>R.lijn(`M${c+17} 50 q3 20 2 46`,T.h,.8,.5)});
  if(k==='krullen'&&!pet)return R.vorm(glad([[c-21,52],[c-22,30],[c-12,16],[c+12,16],[c+22,30],[c+21,52]],true),h,{sx:4,sy:2});
  return ''}
function haarVoor(R,J,p,pet){const c=J.cx,h=HAAR[p.haar.kleur]||HAAR.donkerbruin,k=p.haar.kapsel,sk=HUID[p.huid];
  const strand=(d,T,op)=>R.lijn(d,T.h,.9,op==null?.55:op);
  if(pet){ // onder een pet of muts alleen wat er onderuit komt
    if(k==='lang'||k==='bob')return R.vorm(glad([[c-17.5,38],[c-19,60],[c-18,74,1],[c-15.5,74,1],[c-15.6,44]],true),h,{sx:1.5,sy:1})+R.vorm(glad([[c+17.5,38],[c+19,60],[c+18,74,1],[c+15.5,74,1],[c+15.6,44]],true),h,{sx:1.5,sy:1});
    if(k==='kaal'||k==='buzz')return '';
    return R.vorm(`M${c-17} 40 L${c-17.2} 52 L${c-15.2} 52 L${c-15} 40Z`,h,{sx:.6,sy:0,lw:.6})+R.vorm(`M${c+17} 40 L${c+17.2} 52 L${c+15.2} 52 L${c+15} 40Z`,h,{sx:.6,sy:0,lw:.6})}
  if(k==='kaal')return R.vlak(ellips(c-6,29,6,2.6),'#ffffff',.18);
  if(k==='buzz')return R.vorm(glad([[c-17.6,48,1],[c-18.4,34],[c-11,24],[c,21.8],[c+11,24],[c+18.4,34],[c+17.6,48,1],[c+16.2,40],[c+12,34.5],[c,33.4],[c-12,34.5],[c-16.2,40]],true),mix(sk,h,.68),{sx:3,sy:1.2,lw:.6});
  if(k==='fade')return R.vlak(glad([[c-17.8,50,1],[c-18.4,36],[c-16,30],[c+16,30],[c+18.4,36],[c+17.8,50,1],[c+16.4,42],[c-16.4,42]],true),mix(sk,h,.5),.9)
    +R.vorm(glad([[c-15.6,36,1],[c-16,25],[c-8,17],[c+4,16.4],[c+14,20],[c+16.4,30],[c+15.6,36,1],[c+8,34],[c,35.4],[c-8,34.4]],true),h,{sx:3,sy:1.5,in:T=>strand(`M${c-9} 22 q6 -4 14 -2M${c-6} 27 q6 -3 12 -1`,T)});
  if(k==='kort'||k==='zijscheiding'){const z=k==='zijscheiding';
    return R.vorm(glad([[c-18.6,53,1],[c-19.4,38],[c-15,25.5],[c-5,20],[c+8,20.6],[c+16.6,27],[c+19.4,39],[c+18.6,53,1],[c+16.8,46],[c+15.4,38],[c+8,34.4],[c+(z?-2:0),z?36.5:33.2],[c-8,34.6],[c-15.2,38.4],[c-16.8,46]],true),h,
      {sx:4,sy:1.6,in:T=>strand(z?`M${c-6} 24 Q${c+4} 21 ${c+15} 29M${c-9} 28 Q${c+2} 25 ${c+13} 33M${c-6} 21.6 l-1.6 8`:`M${c-11} 26 Q${c-2} 21 ${c+9} 23M${c-8} 30 Q${c+2} 26 ${c+12} 28`,T)})}
  if(k==='krullen'){let d='';[[c-15,36,5.4],[c-10.5,27,6],[c-3,22.5,6.2],[c+5,22.5,6.2],[c+12,27,6],[c+16,36,5.4],[c-17.6,45,3.8],[c+17.6,45,3.8],[c,30,5.5],[c-7,32.5,4.8],[c+7.5,32.5,4.8]].forEach(([x,y,r])=>{d+=cirkel(x,y,r)});
    return R.vorm(d,h,{sx:3,sy:2,lw:.9,in:T=>{let q='';[[c-15,36],[c-10.5,27],[c-3,22.5],[c+5,22.5],[c+12,27],[c+16,36],[c,30],[c-7,32.5],[c+7.5,32.5]].forEach(([x,y])=>{q+=R.lijn(`M${x-2.4} ${y-.6} q2 -2.6 4 -.6`,T.h,.9,.55)});return q}})}
  if(k==='afro')return R.vorm(glad([[c-18.4,50,1],[c-21,30],[c-10,17],[c,15],[c+10,17],[c+21,30],[c+18.4,50,1],[c+16,41],[c+9,35.4],[c,34.4],[c-9,35.4],[c-16,41]],true),h,{sx:2,sy:1.5,lw:0,in:T=>{let q='';for(let i=0;i<16;i++){const x=c-15+((i*7)%30),y=21+((i*5)%14);q+=R.lijn(`M${x} ${y} q1.6 -1.8 3.2 0`,i%2?T.s:T.h,.9,.5)}return q+R.lijn(`M${c-16} 41 Q${c-9} 35.4 ${c} 34.4 Q${c+9} 35.4 ${c+16} 41`,T.d,1,.6)}});
  if(k==='bob')return R.vorm(glad([[c-17.6,56,1],[c-19,36],[c-12,23],[c+2,19.6],[c+14,23],[c+19,36],[c+17.6,56,1],[c+15.4,44],[c+11,36],[c+2,33,1],[c-6,38],[c-14,40.4],[c-15.8,48]],true),h,{sx:3.5,sy:1.5,in:T=>strand(`M${c-12} 27 Q${c-4} 22 ${c+6} 24M${c+2} 33 Q${c+8} 26 ${c+14} 27`,T)});
  if(k==='lang')return R.vorm(glad([[c-17.4,80,1],[c-19.4,50],[c-18.6,32],[c-10,22],[c+4,20],[c+15,25],[c+19.2,38],[c+19.4,60],[c+17.4,80,1],[c+15.2,78,1],[c+15.2,50],[c+12,38],[c+1,32.6,1],[c-8,36],[c-14,40],[c-15.4,52],[c-15.2,78,1]],true),h,
    {sx:4,sy:1.5,in:T=>strand(`M${c-13} 30 Q${c-4} 22 ${c+8} 24M${c-16.4} 52 q-.6 12 .2 24M${c+16.4} 52 q.6 12 -.2 24`,T)});
  if(k==='paardenstaart'||k==='knot'){let s=R.vorm(glad([[c-17.8,50,1],[c-18.8,34],[c-11,23],[c,20.6],[c+11,23],[c+18.8,34],[c+17.8,50,1],[c+16,41],[c+10,35],[c,33.8],[c-10,35],[c-16,41]],true),h,{sx:3.5,sy:1.4,in:T=>strand(`M${c-12} 33 Q${c-8} 24 ${c} 22M${c+12} 33 Q${c+8} 24 ${c} 22M${c-5} 34 Q${c-2} 26 ${c} 22`,T,.45)});
    if(k==='knot')s+=R.vorm(cirkel(c,16.5,6.8),h,{sx:2.4,sy:1.6,in:T=>R.lijn(`M${c-4} 14 q4 -3 8 0`,T.h,.9,.6)});
    return s}
  if(k==='cornrows'){let s=R.vorm(glad([[c-17.8,50,1],[c-18.8,34],[c-11,23],[c,20.6],[c+11,23],[c+18.8,34],[c+17.8,50,1],[c+16,41],[c+10,35],[c,33.8],[c-10,35],[c-16,41]],true),h,{sx:3,sy:1.2,in:T=>{let q='';for(let i=-3;i<=3;i++)q+=R.lijn(`M${c+i*4.6} 34.5 Q${c+i*4} 26 ${c+i*2.4} 19`,T.h,1.2,.5)+R.lijn(`M${c+i*4.6+2.2} 34.5 Q${c+i*4+1.6} 26 ${c+i*2.4+1.2} 19`,T.d,.8,.6);return q}});return s}
  return ''}

/* ---------- kleding: snitten ---------- */
// elk stuk: {plek, snit, c, c2, c3, pat, mat, slijt}. Varianten = andere kleuren/patroon/afwerking op dezelfde snit.
function broek(R,J,g){const c=J.cx,l=g.snit==='jogging'?3:g.snit==='cargo'?3.5:g.snit==='pantalon'?2.4:g.snit==='skinny'?.8:2,
  hem=g.snit==='jogging'?362:g.snit==='kort'?262:368,A=J.been(-1),B=J.been(1),W=A.W.map((w,i)=>w+l*(i>1?1.6:1));
  if(g.snit==='jogging'){W[4]+=1}
  const ys=[206,230,252,275,298,322,345,368].filter(y=>y<hem).concat([hem]);
  const side=(L,sg,off)=>ys.map(y=>{const [x,w]=opY(L.P,W,y);return [x+sg*off*w/2,y]});
  const Lo=side(A,-1,1),Li=side(A,-1,-1),Ro=side(B,1,1),Ri=side(B,1,-1);
  const P=[[c-J.HW-l,196,1]].concat(Lo.slice(0,-1),[[Lo[Lo.length-1][0],hem,1],[Li[Li.length-1][0],hem,1]],Li.slice(1,-1).reverse().filter(p=>p[1]>236),[[c,228,1]],
    Ri.slice(1,-1).filter(p=>p[1]>236),[[Ri[Ri.length-1][0],hem,1],[Ro[Ro.length-1][0],hem,1]],Ro.slice(0,-1).reverse(),[[c+J.HW+l,196,1],[c,197.5]]);
  const d=glad(P,true),col=g.c,s2=g.c2||mul(col,.8);
  let pat=null;if(g.pat)pat=R.pat(g.pat,col,s2);else if(g.snit==='jeans'||g.snit==='skinny')pat=R.pat('denim',col);
  const inn=T=>{let q='';
    q+=R.vlak(`M${c-4} 228 Q${c} 236 ${c+4} 228 L${c+3} 250 Q${c} 246 ${c-3} 250Z`,T.d,.55);  // kruis
    q+=R.lijn(`M${Lo[2][0]+5} 250 q2 22 -1 40M${Ro[2][0]-6} 250 q-1 22 1 40`,T.s,1,.5);       // plooien dij
    q+=R.lijn(`M${c-16} 296 q4 3 9 1M${c+7} 297 q5 2 9 -1M${c-15} 305 q4 2 7 0`,T.s,1,.6);       // knie
    if(g.slijt)q+=R.vlak(ellips(c-14,298,5,8),T.h,.3)+R.vlak(ellips(c+14,298,5,8),T.h,.25)+R.vlak(ellips(c-18,250,4,10),T.h,.22);
    if(g.snit==='jeans'||g.snit==='skinny')q+=R.lijn(`M${c-J.HW-l+3} 204 Q${c-14} 212 ${c-8} 203M${c+J.HW+l-3} 204 Q${c+14} 212 ${c+8} 203`,g.c3||'#c9873a',.7,.85)
      +R.lijn(`M${c+1.5} 200 L${c+1.5} 222 Q${c} 226 ${c-3} 226`,T.s,1,.8)+R.lijn(`M${Lo[1][0]+1} 214 L${Lo[6][0]+1} 360M${Ro[1][0]-1} 214 L${Ro[6][0]-1} 360`,g.c3||'#c9873a',.6,.55);
    if(g.snit==='pantalon')q+=R.lijn(`M${c-15} 204 L${c-13} ${hem-1}M${c+15} 204 L${c+13} ${hem-1}`,T.h,.9,.6)+R.lijn(`M${c-14} 204 L${c-12} ${hem-1}M${c+16} 204 L${c+14} ${hem-1}`,T.s,.8,.5);
    if(g.snit==='jogging')q+=R.lijn(`M${Lo[0][0]+1.2} 204 L${Lo[Lo.length-1][0]+1.2} ${hem-4}M${Ro[0][0]-1.2} 204 L${Ro[Ro.length-1][0]-1.2} ${hem-4}`,g.c2||'#e8e4da',2.2,.95)
      +R.vlak(`M${Lo[Lo.length-1][0]} ${hem-6} L${Li[Li.length-1][0]} ${hem-6} L${Li[Li.length-1][0]} ${hem} L${Lo[Lo.length-1][0]} ${hem}Z`,T.s,.6)+R.vlak(`M${Ro[Ro.length-1][0]} ${hem-6} L${Ri[Ri.length-1][0]} ${hem-6} L${Ri[Ri.length-1][0]} ${hem} L${Ro[Ro.length-1][0]} ${hem}Z`,T.s,.6)
      +R.lijn(`M${c-16} 346 q3 6 0 12M${c+16} 346 q-3 6 0 12`,T.d,.8,.5);
    if(g.snit==='cargo')q+=[-1,1].map(sg=>{const x=c+sg*(J.HW+l-6);return R.vlak(`M${x-6} 248 h12 v20 q-6 2 -12 0z`,T.s,.5)+R.lijn(`M${x-6.5} 247 h13 v6 h-13z`,T.d,.9,.8)+R.lijn(`M${x-5} 268 h10`,T.h,.6,.4)}).join('')
      +R.lijn(`M${c-20} 300 q6 2 12 0M${c+8} 300 q6 2 12 0`,T.d,.9,.6);
    return q};
  let s=R.vorm(d,col,{pat,sx:5,sy:1,in:inn});
  // riem en tailleband
  if(g.riem)s+=R.vorm(`M${c-J.HW-l-.4} 195 Q${c} 197 ${c+J.HW+l+.4} 195 L${c+J.HW+l+.6} 201 Q${c} 203 ${c-J.HW-l-.6} 201Z`,g.riem,{sx:1.5,sy:.5,lw:.8,mat:'glans'})
    +R.vorm(`M${c-3.4} 195.4 h6.8 v6.6 h-6.8z`,g.gesp||'#c9a640',{sx:1,sy:.6,r:.5,lw:.6,mat:'metaal',in:R.vlak(`M${c-1.8} 197 h3.6 v3.4 h-3.6z`,g.riem)});
  else if(g.snit==='jogging')s+=R.lijn(`M${c-2} 199 q-1 6 -2.4 9M${c+2} 199 q1 6 2.4 9`,'#e8e4da',.9,.9);
  return s}
function schoenen(R,J,g,huid){const c=J.cx,col=g.c,s2=g.c2||'#ece7dd';let s='';
  [-1,1].forEach(sg=>{const B=J.been(sg),[ax]=opY(B.P,B.W,368),x=ax+sg*.8,P=(pts)=>glad(pts.map(p=>[x+sg*p[0],p[1],p[2]]),true);
    if(g.snit==='sneaker'){s+=R.vorm(P([[-7,363],[6.4,363],[8.6,372],[10.8,379],[9.6,382,1],[-9.8,382,1],[-10.6,378],[-8.6,371]]),col,{sx:3,sy:1.5,r:1,in:T=>R.lijn(`M${x-sg*3.4} 368 l${sg*6.8} 0M${x-sg*3.8} 371.5 l${sg*7.6} 0M${x-sg*3.4} 375 l${sg*7} 0`,g.c3||T.h,1,.8)+R.lijn(`M${x+sg*5.6} 372 q${sg*1} 5 ${sg*4} 6`,g.c3||T.s,1.8,.85)})
      +R.vorm(P([[-10.8,379.2,1],[11.2,379.2,1],[11.4,383],[10,385.6,1],[-10.4,385.6,1],[-11.4,383]]),s2,{sx:2,sy:1,r:.6,lw:.8,in:T=>R.lijn(`M${x-sg*10} 382.6 l${sg*20} 0`,T.s,.6,.7)})}
    else if(g.snit==='net'){s+=R.vorm(P([[-6.6,366],[6,366],[8.6,374],[10,380],[8.4,383.4,1],[-8.6,383.4,1],[-9.6,379],[-8.4,372]]),col,{sx:2.4,sy:1.2,r:.9,mat:'glans',in:T=>R.lijn(`M${x-sg*7.6} 376 Q${x} 373.6 ${x+sg*8.8} 376.4`,T.s,.8,.8)+R.vlak(ellips(x-sg*3,377.6,3.4,1.2),'#ffffff',.35)})
      +R.vorm(P([[-8.8,383,1],[8.8,383,1],[8.4,385.6,1],[-8.6,385.6,1]]),mul(col,.55),{sx:1,sy:.4,lw:.6})}
    else if(g.snit==='kist'){s+=R.vorm(P([[-8.2,330,1],[7.6,330,1],[8,350],[8.6,366],[10.4,376],[10.2,381,1],[-10.2,381,1],[-10.8,376],[-9,364],[-8.8,348]]),col,{sx:3,sy:1.2,mat:g.mat,in:T=>{let q='';for(let y=336;y<366;y+=5)q+=R.lijn(`M${x-3.4} ${y} L${x+3.4} ${y+3}M${x+3.4} ${y} L${x-3.4} ${y+3}`,g.c3||T.h,.7,.7);return q+R.lijn(`M${x-8.4} 332 l16 0`,T.d,1.6,.8)}})
      +R.vorm(P([[-10.8,380,1],[10.8,380,1],[11.2,385.8,1],[-11.2,385.8,1]]),s2,{sx:1.2,sy:.5,lw:.8,in:T=>R.lijn(`M${x-10} 383 h20`,T.d,1,.8)})}
    else if(g.snit==='hak'){s+=R.vorm(P([[-4.6,364],[4.4,364],[5.2,372],[7.2,381],[4,385.6,1],[-4.8,385.6,1],[-6.4,380],[-5.6,371]]),huid,{warm:1,sx:1.8,sy:.8,lw:.8})
      +R.vorm(P([[-6.2,372],[6,372],[7.8,380],[4.6,385.8,1],[-5.2,385.8,1],[-7.4,380]]),col,{sx:1.8,sy:1,r:.8,mat:'glans',in:T=>R.vlak(ellips(x-sg*2,378,2,1),'#fff',.4)})
      +R.vorm(P([[-1.6,382,1],[1.6,382,1],[1.2,386.2,1],[-1.2,386.2,1]]),g.c2||mul(col,.6),{sx:.4,sy:.2,lw:.4})}
  });return s}
// bovenlijf: shirt, overhemd, coltrui, hoodie, top, blouse
function bovenlijf(R,J,g,huid,p,jasErover){const c=J.cx,{SW,CW,WW,HW,NW}=J,l=g.snit==='hoodie'?3.4:g.snit==='col'?2.2:1.6,
  hem=g.ingestopt?204:g.snit==='hoodie'?222:g.snit==='top'?210:214;let s='';
  const hals=g.snit==='overhemd'?[[c+NW+2,84,1],[c,91.5,1]]:g.snit==='blouse'?[[c+NW+2.5,84,1],[c,106,1]]:g.snit==='top'?[[c+NW+5,90,1],[c,104]]:g.snit==='col'?[[c+NW+2.2,80,1],[c,82]]:[[c+NW+2.6,84.6,1],[c,92.6]];
  const L=[[c-NW-(g.snit==='top'?5:g.snit==='col'?2.2:2.6),g.snit==='top'?90:g.snit==='col'?80:84.6,1],[c-SW+8.5,90.2],[c-SW-.6,97],[c-CW-l,120],[c-CW+1-l,142],[c-WW-l-(g.ingestopt?0:1.5),172],[c-HW-l+(g.ingestopt?0:.5),198],[c-HW-l-(g.ingestopt?0:1),hem,1],[c,hem+1.4]];
  const P=L.concat(spiegel(L.slice(0,-1),c).reverse()).slice(0,-1).concat(hals);
  P[P.length-2]=hals[0];
  const pat=g.pat?R.pat(g.pat,g.c,g.c2):g.snit==='col'?R.pat('rib',g.c):null,mat=g.mat||(g.snit==='blouse'?'glans':null);
  const inn=T=>{let q='';
    q+=R.vlak(ellips(c-CW+3,124,5,9),T.d,.4)+R.vlak(ellips(c+CW-3,124,5,9),T.d,.5);          // oksels
    if(J.borst)q+=R.lijn(`M${c-CW+5} ${124+J.borst*2} Q${c-12} ${130+J.borst*2.2} ${c-3} ${125+J.borst*1.5}M${c+3} ${125+J.borst*1.5} Q${c+12} ${130+J.borst*2.2} ${c+CW-5} ${124+J.borst*2}`,T.s,1.6,.7)
      +R.vlak(ellips(c-13,121,5,3),T.h,.12);
    else q+=R.lijn(`M${c-CW+8} 132 Q${c-10} 137 ${c-2} 133M${c+2} 133 Q${c+10} 137 ${c+CW-8} 132`,T.s,1,.35);
    q+=R.lijn(`M${c-WW+2} 170 q6 5 12 2M${c+WW-4} 176 q-5 4 -10 1`,T.s,1,.5);                    // plooien taille
    if(g.ingestopt)q+=R.lijn(`M${c-HW+3} 199 q4 -5 9 -2M${c+HW-3} 199 q-4 -5 -9 -2M${c-4} 200 q2 -4 6 -2`,T.s,1,.7);
    if(g.snit==='overhemd'||g.snit==='blouse')q+=R.lijn(`M${c+.4} ${g.snit==='blouse'?106:92} L${c+.4} ${hem}`,T.s,1,.8)+[0,1,2,3,4].map(i=>R.vlak(cirkel(c+2,110+i*19,.95),T.d,.8)).join('');
    if(g.snit==='hoodie'){q+=R.vlak(`M${c-23} 184 L${c+23} 184 L${c+27} ${hem-8} L${c-27} ${hem-8}Z`,T.s,.5)+R.lijn(`M${c-23} 184 L${c+23} 184M${c-23} 184 Q${c-27} 196 ${c-25.5} ${hem-8}M${c+23} 184 Q${c+27} 196 ${c+25.5} ${hem-8}`,T.d,1,.8)
      +R.vlak(`M${c-HW-l-2} ${hem-7} L${c+HW+l+2} ${hem-7} L${c+HW+l+2} ${hem+2} L${c-HW-l-2} ${hem+2}Z`,T.s,.6)+R.vlak(`M${c-HW-l-2} ${hem-7} L${c+HW+l+2} ${hem-7} L${c+HW+l+2} ${hem+2} L${c-HW-l-2} ${hem+2}Z`,`url(#${R.pat('rib',g.c)})`)}
    if(g.print)q+=g.print(T);
    if(g.slijt)q+=R.vlak(ellips(c-10,150,6,10),T.h,.15);
    return q};
  s+=R.vorm(glad(P,true),g.c,{pat,mat,sx:5,sy:2,in:inn});
  // kragen
  if(g.snit==='overhemd'&&!g.open)s+=[-1,1].map(sg=>R.vorm(`M${c+sg*(NW+2.6)} 81.4 L${c+sg*.6} 92 L${c+sg*9.5} 99.5 L${c+sg*(NW+4.8)} 88Z`,g.c,{sx:1.4,sy:1,r:.6,lw:.9})).join('');
  if(g.snit==='blouse')s+=[-1,1].map(sg=>R.vorm(`M${c+sg*(NW+2.6)} 82 L${c+sg*.4} 106 L${c+sg*11} 100 L${c+sg*(NW+6)} 88Z`,g.c,{sx:1.4,sy:1,r:.6,lw:.9,mat:'glans'})).join('');
  if(g.snit==='tee')s+=R.lijn(`M${c-NW-2.6} 84.8 Q${c} 95 ${c+NW+2.6} 84.8`,mul(g.c,.82),1.8,.9);
  if(g.snit==='hoodie'&&!jasErover){s+=R.vorm(`M${c-NW-10} 82 Q${c-NW-6} 101 ${c} 104 Q${c+NW+6} 101 ${c+NW+10} 82 L${c+NW+4.6} 82.6 Q${c+NW+2} 94 ${c} 95.6 Q${c-NW-2} 94 ${c-NW-4.6} 82.6Z`,g.c,{sx:2,sy:1.8,r:1,in:T=>R.vlak(`M${c-NW-4.6} 82.6 Q${c-NW-2} 94 ${c} 95.6 Q${c+NW+2} 94 ${c+NW+4.6} 82.6 L${c+NW+6} 84 Q${c} 99 ${c-NW-6} 84Z`,T.d,.5)})
    +R.lijn(`M${c-3.6} 98 q-.6 12 -1.4 24M${c+3.6} 98 q.6 12 1.4 21`,g.c2||'#e8e4da',1.1,.95)+R.vorm(`M${c-6} 121 h2.6 v4 h-2.6z`,mul(g.c2||'#e8e4da',.8),{sx:.4,sy:.4,lw:.4})+R.vorm(`M${c+3.6} 118 h2.6 v4 h-2.6z`,mul(g.c2||'#e8e4da',.8),{sx:.4,sy:.4,lw:.4})}
  return s}
function colKraag(R,J,g){const c=J.cx,NW=J.NW;return R.vorm(`M${c-NW-2.6} 74 Q${c} 79 ${c+NW+2.6} 74 L${c+NW+3} 86 Q${c} 89 ${c-NW-3} 86Z`,g.c,{pat:R.pat('rib',g.c),sx:2.4,sy:1,in:T=>R.vlak(`M${c-NW-3} 82 Q${c} 85 ${c+NW+3} 82 L${c+NW+3} 86 Q${c} 89 ${c-NW-3} 86Z`,T.s,.5)});}
// mouwen: kort, lang, geen. Over de arm; de schouderronding komt uit de kap.
function mouwen(R,J,g,extra){const lang=g.mouw!=='kort'&&g.mouw!=='geen';if(g.mouw==='geen')return '';const l=extra!=null?extra:(g.snit==='hoodie'?3:1.6);let s='';
  [-1,1].forEach(sg=>{const A=J.arm(sg),W=A.W.map((w,i)=>w+l*2+(i===4?2:0)),y1=lang?(g.lengte||220):140;
    const d=buis(A.P,W,101,y1,{rondBoven:true,kapX:-sg*4.5});
    const pat=g.pat?R.pat(g.pat,g.c,g.c2):g.snit==='col'?R.pat('rib',g.c):null;
    s+=R.vorm(d,g.c,{pat,mat:g.mat||(g.snit==='blouse'?'glans':null),sx:sg<0?3.6:3,sy:1.2,in:T=>{let q=R.lijn(`M${A.P[2][0]-sg*4} 160 q${sg*4} 4 ${sg*8} 2M${A.P[2][0]-sg*3} 168 q${sg*3} 3 ${sg*7} 0`,T.s,1,.65);
      if(lang&&(g.snit==='hoodie'||g.snit==='col'||g.manchet)){const [x,w]=opY(A.P,W,y1-6);q+=R.vlak(`M${x-w/2-2} ${y1-7} h${w+4} v8 h${-w-4}z`,T.s,.55)}
      if(g.streep)q+=R.lijn(`M${A.P[0][0]+sg*W[0]*.42} 102 L${A.P[3][0]+sg*W[3]*.48} ${y1-2}`,g.streep,1.8,.9);
      return q}})});
  return s}
// jassen: colbert, leer, bodywarmer, trench, bomber
function jas(R,J,g){const c=J.cx,{SW,CW,WW,HW,NW}=J,lang=g.snit==='trench',hem=lang?300:g.snit==='bomber'?206:g.snit==='leer'?208:g.snit==='bodywarmer'?212:236,
  dicht=g.dicht,knoopY=lang?160:g.snit==='colbert'?166:120,flair=lang?10:0;let s='';
  const kraag=g.snit==='bodywarmer'||g.snit==='bomber';
  // panelen (rechts eerst, links eroverheen)
  const paneel=sg=>{const x=v=>c+sg*v;const front=dicht?-1.2:(g.snit==='bodywarmer'||g.snit==='bomber'?0.2:3.5);
    const P=[[x(NW+(kraag?1:3)),kraag?79:83,1],[x(SW-8),89.5],[x(SW-1),94.6],[x(SW+2.4),101],[x(CW+4),121],[x(WW+4.6),172],[x(HW+5),200],[x(HW+5.5+flair),hem,1],[x(front-.5),hem+1.5,1],
      [x(front),kraag?120:knoopY,kraag?0:1],[x(kraag?front:NW+1),kraag?82:89,1]];
    if(kraag)P.splice(9,1,[x(front),80,1]);
    return glad(P,true)};
  const pat=g.pat?R.pat(g.pat,g.c,g.c2):g.snit==='bodywarmer'?R.pat('quilt',g.c):null;
  const inn=sg=>T=>{let q='';const x=v=>c+sg*v;
    q+=R.vlak(ellips(x(CW+1),124,4,9),T.d,.4);
    q+=R.lijn(`M${x(WW+2)} 170 q${-sg*5} 6 ${-sg*12} 3M${x(CW-2)} 140 q${-sg*5} 4 ${-sg*10} 3`,T.s,1,.55);
    if(g.snit==='colbert'||lang)q+=R.lijn(`M${x(WW-4)} 196 l${sg*12} -1`,T.d,1.2,.8)+R.vlak(`M${x(WW-4.5)} 194.6 l${sg*13} -1 l0 4 l${-sg*13} 1z`,T.s,.6);   // zakklep
    if(g.snit==='colbert'&&sg<0)q+=R.lijn(`M${x(CW-6)} 128 l${-sg*9} -1`,T.d,1,.8);
    if(g.snit==='leer'){q+=R.lijn(`M${x(CW-3)} 112 Q${x(CW-6)} 150 ${x(WW+1)} 196`,T.h,1.6,.45)+R.lijn(`M${x(CW-5)} 120 Q${x(CW-7)} 140 ${x(CW-8)} 158`,'#ffffff',1,.25);if(sg>0)q+=R.lijn(`M${x(9)} 96 L${x(3.6)} 206`,'#c9ccd2',1.1,.9);q+=R.lijn(`M${x(WW-2)} 160 l${-sg*8} 6`,'#c9ccd2',.9,.8)}
    if(g.snit==='bodywarmer'||g.snit==='bomber')q+=R.lijn(`M${x(.8)} 82 L${x(.8)} ${hem}`,g.snit==='bomber'?T.d:'#b9bdc4',1,.8);
    if(g.reflectie)q+=R.vlak(`M${x(0)} 148 L${x(HW+8)} 148 L${x(HW+8)} 154 L${x(0)} 154Z`,'#dfe3e8',.95)+R.vlak(`M${x(0)} 178 L${x(HW+8)} 178 L${x(HW+8)} 184 L${x(0)} 184Z`,'#dfe3e8',.95);
    if(lang)q+=R.lijn(`M${x(HW-2)} 210 q${-sg*2} 40 ${sg*4} 86`,T.s,1.2,.6);
    if(g.slijt)q+=R.vlak(ellips(x(CW-6),150,5,12),T.h,.2);
    return q};
  s+=R.vorm(paneel(1),g.c,{pat,mat:g.mat,sx:4.5,sy:2,in:inn(1)})+R.vorm(paneel(-1),g.c,{pat,mat:g.mat,sx:4.5,sy:2,in:inn(-1)});
  // revers en kragen
  if(g.snit==='colbert'||lang||g.snit==='leer'){const rc=g.revers||g.c;s+=[1,-1].map(sg=>{const x=v=>c+sg*v,ky=g.snit==='leer'?118:knoopY;
    return R.vorm(glad([[x(NW+1.5),83.5,1],[x(dicht?-1.2:3.5),ky,1],[x(16),110],[x(13.8),104.6,1],[x(19.6),100.6,1],[x(NW+8.6),91]],true),rc,{pat:g.revers?null:pat,mat:g.revers?'glans':g.mat,sx:2,sy:1.2,r:1,in:T=>R.vlak(`M${x(NW+3)} 90 L${x(dicht?0:4)} ${ky-6} L${x(6)} ${ky-10}Z`,T.s,.4)})}).join('');
    if(g.pochet)s+=R.vorm(`M${c+CW-15} 128 l7 -5 l2 4 l-1 2z`,g.pochet,{sx:.6,sy:.4,lw:.6});
    // knopen
    const kn=lang?[[c-7,160],[c+7,160],[c-7,180],[c+7,180]]:g.snit==='colbert'?[[c+(dicht?1:4),knoopY+6]]:[];
    kn.forEach(([x,y])=>{s+=R.vorm(cirkel(x,y,1.6),mul(g.c,.55),{sx:.5,sy:.4,r:.3,lw:.5})})}
  if(kraag)s+=R.vorm(`M${c-NW-3.6} 76 Q${c} 79 ${c+NW+3.6} 76 L${c+NW+4.4} 86 Q${c} 89 ${c-NW-4.4} 86Z`,g.c2||g.c,{sx:2,sy:1,pat:g.snit==='bomber'?R.pat('rib',g.c2||g.c):null});
  if(lang)s+=R.vorm(`M${c-WW-6} 170 Q${c} 174 ${c+WW+6} 170 L${c+WW+6.4} 177 Q${c} 181 ${c-WW-6.4} 177Z`,g.c,{sx:2,sy:1,in:T=>R.vlak(`M${c-WW-6} 170 L${c+WW+6} 170 L${c+WW+6} 172 L${c-WW-6} 172Z`,T.h,.2)})
    +R.vorm(`M${c-3.8} 169.6 h7.6 v8.4 h-7.6z`,'#3a2c1e',{sx:.6,sy:.4,lw:.6,in:R.vlak(`M${c-2} 171.6 h4 v4.4 h-4z`,g.c)});
  if(g.snit==='bomber')s+=R.vorm(`M${c-HW-5} ${hem-7} L${c+HW+5} ${hem-7} L${c+HW+5} ${hem+1} L${c-HW-5} ${hem+1}Z`,g.c2||g.c,{sx:2,sy:1,pat:R.pat('rib',g.c2||g.c)});
  return s}
// sieraden en accessoires
function ketting(R,J,g){const c=J.cx,y=g.lengte||118,w=g.dik||2.6;
  return R.lijn(`M${c-J.NW-1.6} 84 Q${c-J.NW-1} ${y-4} ${c} ${y} Q${c+J.NW+1} ${y-4} ${c+J.NW+1.6} 84`,mul(g.c,.55),w+1,1)
    +R.lijn(`M${c-J.NW-1.6} 84 Q${c-J.NW-1} ${y-4} ${c} ${y} Q${c+J.NW+1} ${y-4} ${c+J.NW+1.6} 84`,g.c,w,1,` stroke-dasharray="${w*1.2} ${w*.45}"`)
    +R.lijn(`M${c-J.NW-1.3} 86 Q${c-J.NW-.8} ${y-5} ${c-1} ${y-1}`,'#fff7d6',w*.35,.75,` stroke-dasharray="1 ${w*1.2}"`)
    +(g.hanger?R.vorm(`M${c} ${y+.5} l4 5 l-4 7 l-4 -7z`,g.hanger,{sx:1,sy:.8,r:.5,lw:.6,mat:'metaal'}):'')}
function das(R,J,g){const c=J.cx,pat=g.pat?R.pat(g.pat,g.c,g.c2):null;
  return R.vorm(`M${c-3.8} 90.8 L${c+3.8} 90.8 L${c+2.6} 97 L${c-2.6} 97Z`,g.c,{sx:1.2,sy:.8,lw:.8})
    +R.vorm(`M${c-2.6} 97 L${c+2.6} 97 L${c+5} 158 L${c} 164 L${c-5} 158Z`,g.c,{pat,sx:2,sy:1,lw:.8,mat:'glans',in:T=>R.lijn(`M${c-3} 110 L${c+3} 104M${c-4} 130 L${c+4} 122`,T.h,.6,.4)})}
function horloge(R,J,g){const A=J.arm(1),[x]=opY(A.P,A.W,212),y=215;
  return R.vorm(`M${x-6} ${y-2.6} L${x+6} ${y-2.2} L${x+6} ${y+2.6} L${x-6} ${y+2.2}Z`,g.c2||g.c,{sx:1,sy:.5,lw:.6,mat:'metaal'})
    +R.vorm(cirkel(x,y,4.2),g.c,{sx:1.2,sy:1,r:.6,lw:.7,mat:'metaal',in:R.vlak(cirkel(x,y,2.9),g.wijzer||'#1a2436')+R.lijn(`M${x} ${y} l0 -2.2M${x} ${y} l1.6 .8`,'#e8e4da',.6)})}
function bril(R,J,g){const c=J.cx,y=51.2;if(g.snit==='zonnebril'){
  return R.vorm(`M${c-14.2} ${y-3} Q${c-8} ${y-4.4} ${c-1.8} ${y-3} L${c-2.6} ${y+2.6} Q${c-8} ${y+6} ${c-13} ${y+2.2}Z`,g.c,{sx:1.6,sy:1,r:.6,lw:.9,lc:g.c2,mat:'glans',in:R.vlak(`M${c-12} ${y-2} l4 0 l-5 5z`,'#ffffff',.25)})
    +R.vorm(`M${c+14.2} ${y-3} Q${c+8} ${y-4.4} ${c+1.8} ${y-3} L${c+2.6} ${y+2.6} Q${c+8} ${y+6} ${c+13} ${y+2.2}Z`,g.c,{sx:1.6,sy:1,r:.6,lw:.9,lc:g.c2,mat:'glans',in:R.vlak(`M${c+4} ${y-2} l4 0 l-5 5z`,'#ffffff',.2)})
    +R.lijn(`M${c-2} ${y-2.4} Q${c} ${y-3.6} ${c+2} ${y-2.4}M${c-14} ${y-2.2} l-3 -.8M${c+14} ${y-2.2} l3 -.8`,g.c2||'#2a2a2a',1.1)}
  return R.lijn(`M${c-13.6} ${y-2.6} h10.4 v5.4 q-5.2 2.4 -10.4 0z M${c+3.2} ${y-2.6} h10.4 v5.4 q-5.2 2.4 -10.4 0z`,g.c,1.1)+R.lijn(`M${c-3.2} ${y-1.6} Q${c} ${y-3} ${c+3.2} ${y-1.6}M${c-13.6} ${y-2} l-3.2 -.6M${c+13.6} ${y-2} l3.2 -.6`,g.c,1)
    +R.vlak(`M${c-12} ${y-1.6} l3 0 l-3.6 3.6z M${c+5} ${y-1.6} l3 0 l-3.6 3.6z`,'#ffffff',.25)}
function hoofddeksel(R,J,g,p){const c=J.cx;
  if(g.snit==='pet')return R.vorm(`M${c-18.6} 40 Q${c-19.6} 19 ${c} 17.6 Q${c+19.6} 19 ${c+18.6} 40Z`,g.c,{sx:4,sy:1.4,in:T=>R.lijn(`M${c} 18 L${c} 39M${c-10} 21 Q${c-12} 30 ${c-11} 39M${c+10} 21 Q${c+12} 30 ${c+11} 39`,T.s,.8,.7)+(g.logo?R.vlak(`M${c-4} 27 h8 v6 h-8z`,g.logo,.95):'')})
    +R.vorm(`M${c-20.6} 39 Q${c} 34.6 ${c+20.6} 39 L${c+22} 44.6 Q${c} 41 ${c-22} 44.6Z`,g.c2||mul(g.c,.85),{sx:2,sy:1.6,r:.8,in:T=>R.vlak(`M${c-22} 44.6 Q${c} 41 ${c+22} 44.6 L${c+22} 43 Q${c} 39.4 ${c-22} 43Z`,T.d,.6)})
    +R.vlak(`M${c-17} 45 Q${c} 42 ${c+17} 45 L${c+17} 48 Q${c} 45.4 ${c-17} 48Z`,'#000000',.22);
  if(g.snit==='beanie')return R.vorm(`M${c-19.4} 43 Q${c-20.4} 14 ${c} 13 Q${c+20.4} 14 ${c+19.4} 43Z`,g.c,{pat:R.pat('gebreid',g.c),sx:4,sy:1.6})
    +R.vorm(`M${c-20} 36 Q${c} 33 ${c+20} 36 L${c+20.4} 45 Q${c} 42 ${c-20.4} 45Z`,g.c2||g.c,{pat:R.pat('rib',g.c2||g.c),sx:2.6,sy:1})+R.vlak(`M${c-17} 45.4 Q${c} 42.4 ${c+17} 45.4 L${c+17} 47.4 Q${c} 44.6 ${c-17} 47.4Z`,'#000',.2);
  if(g.snit==='gleufhoed')return R.vorm(`M${c-31} 37 Q${c} 28 ${c+31} 37 Q${c+28} 42 ${c} 41.6 Q${c-28} 42 ${c-31} 37Z`,g.c,{sx:3,sy:1.2,r:1})
    +R.vorm(`M${c-17.4} 36.6 L${c-15.6} 16 Q${c-8} 11 ${c} 14.6 Q${c+8} 11 ${c+15.6} 16 L${c+17.4} 36.6 Q${c} 39 ${c-17.4} 36.6Z`,g.c,{sx:4,sy:1.4,in:T=>R.lijn(`M${c-7} 14 Q${c} 19 ${c+7} 14`,T.d,1.2,.8)})
    +R.vorm(`M${c-17.2} 30 Q${c} 32.4 ${c+17.2} 30 L${c+17.4} 36.4 Q${c} 38.8 ${c-17.4} 36.4Z`,g.c2||'#141214',{sx:1.4,sy:.6,lw:.6})+R.vlak(`M${c-18} 41.6 Q${c} 38.6 ${c+18} 41.6 L${c+18} 44.4 Q${c} 41.6 ${c-18} 44.4Z`,'#000',.25);
  return ''}

/* ---------- alles in de goede volgorde ---------- */
function svg(p,o){o=o||{};const R=Ctx(o.id||'p'+Math.random().toString(36).slice(2,7)),J=skelet(p),c=J.cx,sk=HUID[p.huid]||HUID.h05,K=p.kleding||{},T=tonen(sk,1);
  const heeft=pl=>K[pl]&&K[pl].snit,pet=heeft('hoofd')&&['pet','beanie','gleufhoed'].includes(K.hoofd.snit);
  let s='';
  // achter: haar, capuchon, hoedrand
  if(heeft('bovenlijf')&&K.bovenlijf.snit==='hoodie')s+=R.vorm(glad([[c-J.NW-12,90],[c-22,72],[c-14,62],[c,60],[c+14,62],[c+22,72],[c+J.NW+12,90]],true),K.bovenlijf.c,{sx:3,sy:2,in:T=>R.vlak(ellips(c,78,16,10),T.d,.5)});
  s+=haarAchter(R,J,p,pet);
  // benen en voeten (huid), broek, schoenen
  [-1,1].forEach(sg=>{const B=J.been(sg);s+=R.vorm(buis(B.P,B.W,206,372,{rondOnder:true}),sk,{warm:1,sx:3.5,sy:1})});
  s+=R.vorm(romp(J),sk,{warm:1,sx:5,sy:2});
  const sch=heeft('schoenen')?K.schoenen:{snit:'sneaker',c:'#3a3f48'};
  const schoenOver=sch.snit==='kist'&&K.broek&&K.broek.inKist;
  if(!schoenOver)s+=schoenen(R,J,sch,sk);
  s+=broek(R,J,heeft('broek')?K.broek:{snit:'kort',c:'#2e3440'});
  if(schoenOver)s+=schoenen(R,J,sch,sk);
  // armen (huid)
  const tats=p.kenmerken.filter(k=>k.soort==='tattoo');
  [-1,1].forEach(sg=>{const A=J.arm(sg);s+=R.vorm(buis(A.P,A.W,100,226,{rondBoven:true,kapX:-sg*3}),sk,{warm:1,sx:sg<0?3.4:2.8,sy:1,in:T=>{let q=R.lijn(`M${A.P[2][0]-sg*3} 164 q${sg*3} 3 ${sg*6} 1`,T.s,.9,.6);
    if(tats.some(t=>t.plek==='onderarm'&&(t.kant||1)===sg)){const x=A.P[3][0];q+=R.lijn(`M${x-3} 178 q3 -5 6 0 q-3 5 -6 0M${x} 184 l0 14M${x-3.4} 190 l6.8 0M${x-2} 200 q2 3 4 0`,'#23324e',1,.8)+R.vlak(cirkel(x,198,1.4),'#8a2230',.7)}
    return q}})});
  // bovenlijf, ketting en das, jas, mouwen
  const bov=heeft('bovenlijf')?K.bovenlijf:{snit:'tee',c:'#454b55',mouw:'kort'};
  s+=bovenlijf(R,J,bov,sk,p,heeft('jas'));
  if(heeft('nek')&&K.nek.snit==='das')s+=das(R,J,K.nek);
  if(heeft('nek')&&K.nek.snit==='ketting'&&!heeft('jas'))s+=ketting(R,J,K.nek);
  s+=mouwen(R,J,bov);
  if(heeft('jas')){if(heeft('nek')&&K.nek.snit==='ketting')s+=ketting(R,J,K.nek);s+=jas(R,J,K.jas);
    if(K.jas.snit!=='bodywarmer')s+=mouwen(R,J,Object.assign({},K.jas,{mouw:'lang',lengte:K.jas.snit==='trench'?222:220,manchet:K.jas.snit==='bomber',snit:K.jas.snit==='bomber'?'hoodie':K.jas.snit}),K.jas.snit==='trench'?3.4:2.8)}
  if(heeft('nek')&&K.nek.snit==='sjaal')s+=R.vorm(`M${c-J.NW-5} 80 Q${c} 92 ${c+J.NW+5} 80 L${c+J.NW+6} 90 Q${c} 102 ${c-J.NW-6} 90Z`,K.nek.c,{pat:K.nek.pat?R.pat(K.nek.pat,K.nek.c,K.nek.c2):null,sx:2,sy:1.6})
    +R.vorm(`M${c+4} 92 L${c+12} 92 L${c+14} 150 L${c+6} 152Z`,K.nek.c,{pat:K.nek.pat?R.pat(K.nek.pat,K.nek.c,K.nek.c2):null,sx:2,sy:1,in:T=>R.lijn(`M${c+6} 146 l8 -1M${c+6} 149 l8 -1`,T.s,.8,.8)});
  // handen, pols, ring
  const hand2=heeft('handen')?K.handen.c:null;
  s+=hand(R,J,-1,hand2||sk,!hand2,null)+hand(R,J,1,hand2||sk,!hand2,heeft('ring')?K.ring.c:null);
  if(heeft('pols'))s+=horloge(R,J,K.pols);
  // hoofd, bril, haar voor, hoofddeksel
  s+=hoofd(R,J,p,{});
  if(bov.snit==='col')s+=colKraag(R,J,bov);
  if(heeft('gezicht'))s+=bril(R,J,K.gezicht);
  s+=haarVoor(R,J,p,pet);
  if(heeft('hoofd'))s+=hoofddeksel(R,J,K.hoofd,p);
  // schaduw op de grond
  const vloer=`<ellipse cx="${c}" cy="386" rx="${J.HW+14}" ry="5.5" fill="#000" opacity=".35"/>`;
  const defs=`<defs><linearGradient id="${R.pre}gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>`
    +`<linearGradient id="${R.pre}gg" x1="0" y1="0" x2="1" y2="0"><stop offset=".08" stop-color="#fff" stop-opacity="0"/><stop offset=".2" stop-color="#fff" stop-opacity=".28"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/></linearGradient>`
    +`<linearGradient id="${R.pre}gf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient>`
    +`<linearGradient id="${R.pre}gm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity=".25"/><stop offset=".8" stop-color="#fff" stop-opacity=".35"/></linearGradient>`
    +R.defs.join('')+'</defs>';
  const S=J.s,tf=`translate(${c} 386) scale(${S}) translate(${-c} -386)`;
  const vb=o.beeld==='buste'?'52 8 116 128':'0 0 220 400';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${(p.naam||'Personage').replace(/"/g,'')}">${defs}${o.beeld==='buste'?'':vloer}<g transform="${o.beeld==='buste'?'':tf}">${s}</g></svg>`}

return {svg,HUID,HAAR,OOG,tonen,mix}})();
// De speler van het prototype
const KEES = {naam:'Kees de Mol',huid:'h04',lijf:{figuur:'m',bouw:'gemiddeld',lengte:2,leeftijd:0},
  gezicht:{vorm:'ovaal',kaak:'gewoon',neus:'recht',ogenVorm:'amandel',oogKleur:'bruin',wenkbrauw:'recht',mond:'gewoon',uitstraling:'rustig'},
  haar:{kapsel:'kort',kleur:'donkerbruin',baard:'stoppels'},kenmerken:[],
  kleding:{bovenlijf:{snit:'overhemd',c:'#eef0f2',mouw:'lang',ingestopt:1},jas:{snit:'trench',c:'#2f4258'},
    broek:{snit:'pantalon',c:'#262a31',riem:'#2a1a12'},schoenen:{snit:'net',c:'#5a3420'},pols:{snit:'horloge',c:'#c9ced3',c2:'#9aa1a8'},
    nek:{snit:'ketting',c:'#d9b14a',dik:1.4,lengte:100}}};
