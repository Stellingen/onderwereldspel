// Schermafbeeldingen van het prototype op 390 en 1440 px, met controle op horizontaal scrollen.
// Eerst: python3 -m http.server <poort> --bind 127.0.0.1 (in deze map). Dan: POORT=<poort> node maak-shots.js start,bank,misdaden?open=klus
// Zonder POORT geldt 3199. Draai één pagina tegelijk door de browser; de machine heeft maar twee kernen.
const { chromium } = require('playwright');
const OUT=''+__dirname+'/shots/';
const POORT=process.env.POORT||3199;
const pages=(process.argv[2]||'start').split(',');
(async()=>{
  const b=await chromium.launch();
  for(const pg of pages){
    const [naam,qs]=pg.split('?');
    for(const [w,h,tag] of [[390,844,'390'],[1440,900,'1440']]){
      const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:w<500?2:1});
      const p=await ctx.newPage(); const errs=[];
      p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
      await p.goto(`http://127.0.0.1:${POORT}/${naam}.html${qs?'?'+qs:''}`); await p.waitForFunction(()=>document.documentElement.classList.contains('klaar'),null,{timeout:6000}).catch(()=>{}); await p.waitForTimeout(900);
      const ov=await p.evaluate(()=>{const W=innerWidth;const bad=[];document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.right>W+1&&getComputedStyle(e).position!=='fixed'&&!e.closest('.tabs')&&!e.closest('.tabel-wrap')&&!e.closest('svg'))bad.push(e.className+':'+Math.round(r.right))});return {sw:document.documentElement.scrollWidth,W,bad:bad.slice(0,6)}});
      const f=`${OUT}${naam}${qs?'-'+qs.replace(/[=&]/g,'-'):''}-${tag}.png`;
      await p.screenshot({path:f,fullPage:w>500}); if(w<500) await p.screenshot({path:f.replace('.png','-heel.png'),fullPage:true});
      console.log(f.split('/').pop(),'scrollWidth',ov.sw,'/',ov.W,ov.bad.join(' '),errs.join(' | '));
      await ctx.close();
    }
  }
  await b.close();
})();
