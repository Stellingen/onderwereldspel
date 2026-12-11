// Pixelstad 2, E1: de proefstraat speelbaar. Laadvolgorde (04 §2.4), voor zover E1 die kent:
// crashwacht → context → renderer → licht, lucht, materialen → chunk (in de browser gebouwd) → speler → alle programma's
// compileren achter het laadscherm (opwarmen: elke camerastand, dag en nacht, schaduw) → eerste beeld → laadscherm weg.
// Intern één global: S2 (FEITEN §12).
import * as THREE from '../vendor/three.module.min.js';
import { maakMeten } from './kern/meten.js';
import { maakBus } from './kern/bus.js';
import { maakSystemen } from './kern/systemen.js';
import { maakLus } from './kern/lus.js';
import { maakInstellingen } from './kern/instellingen.js';
import { maakOpslag } from './kern/opslag.js';
import { crashwacht, maakContextWacht } from './kern/context.js';
import { maakDebug } from './kern/debug.js';
import { STANDEN, lager, PROGRAMMA_PLAFOND } from './kern/standen.js';
import { maakContext, maakRenderer } from './beeld/renderer.js';
import { maakLicht, MOMENTEN } from './beeld/licht.js';
import { maakLucht } from './beeld/lucht.js';
import { maakLut } from './beeld/lut.js';
import { maakTegels, maakRuit } from './bouw/texturen.js';
import { maakMaterialen } from './bouw/materialen.js';
import { maakBotsing } from './wereld/botsing.js';
import { bouwStraat, hoogteOp as straatHoogte } from './proef/straat.js';
import { maakVloer } from './wereld/vloer.js';
import { maakWereld } from './wereld/wereld.js';
import { maakSpeler } from './proef/speler.js';
import { maakInvoer } from './invoer/invoer.js';
import { maakKnoppen } from './invoer/knoppen.js';
import { maakCamera } from './camera/camera.js';
import { maakMensen } from './wezens/mensen.js';

const Q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const laag = $('s2-laag'), canvas = $('s2-canvas'), laden = $('s2-laden');

function melder() {
  const el = document.createElement('div'); el.className = 's2-melding'; el.hidden = true; laag.appendChild(el);
  return { toon(t) { el.textContent = t; el.hidden = false; }, verberg() { el.hidden = true; } };
}

const S2_LADEN = { ms: 0, tijdlijn: {} };
export async function start() {
  S2_LADEN.tijdlijn.start = Math.round(performance.now());
  // de kaart meteen aanvragen (koude start: één rondreis minder op het kritieke pad)
  const kaartBelofte = Q.get('wereld') === 'straat' ? null : fetch('chunks/kaart.json', { cache: 'no-cache' }).then(r => r.json());
  const telefoon = matchMedia('(pointer: coarse)').matches;
  const aanraak = telefoon || navigator.maxTouchPoints > 0;
  const dpr = window.devicePixelRatio || 1;
  // stand: uit de url, anders telefoon (dpr ≥ 2 en aanraken) midden en desktop hoog; na een crash één lager
  const cw = crashwacht();
  let standNaam = STANDEN[Q.get('stand')] ? Q.get('stand') : (telefoon && dpr >= 2 ? 'midden' : 'hoog');
  if (cw.uitleg) standNaam = 'laag'; else if (cw.lager) standNaam = lager(standNaam);
  const stand = { ...STANDEN[standNaam] };
  const melding = melder();

  const { gl, viaSoftware } = maakContext(canvas, { software: Q.has('software') });
  if (!gl) {
    laden.querySelector('.s2-laden-tekst').textContent = 'Je toestel kan de stad niet tekenen. Je kunt wel gewoon verder in het klikspel.';
    laden.querySelector('.s2-laden-link').hidden = false;
    return null;
  }

  const meten = maakMeten(), bus = maakBus(), systemen = maakSystemen(), inst = maakInstellingen();
  const lus = maakLus(systemen, meten);
  lus.zetFps(telefoon ? 30 : stand.fps);
  const lut = maakLut(16);
  const R = maakRenderer({ canvas, gl, meten, stand, telefoon, lut });
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true;
  const licht = maakLicht(scene, stand);
  const U = licht.U;
  const lucht = maakLucht(U, R.renderer, meten);
  scene.add(lucht.koepel);
  const tex = { tegels: maakTegels(), ruit: maakRuit(), omgeving: lucht.omgeving };
  meten.gpu('tegels', tex.tegels.userData.bytes); meten.gpu('ruit', tex.ruit.userData.bytes);
  const mat = maakMaterialen(U, tex);
  // wereld: de wijk uit de pijplijn (E2, standaard) of de proefstraat van E1 (?wereld=straat)
  const metStraat = Q.get('wereld') === 'straat';
  const vloer = metStraat ? null : maakVloer();
  const bots = maakBotsing({ vloer });
  let straat = null, wereld = null, spRef = null, hoogteOp;
  const opslagStand = (() => { try { return JSON.parse(sessionStorage.getItem('stad2.plek') || localStorage.getItem('stad2.plek') || 'null'); } catch { return null; } })();
  let beginPlek;
  if (metStraat) {
    straat = bouwStraat({ scene, mat, bots, meten });
    straat.proxy.visible = false; R.schaduwAlleen.add(straat.proxy);
    hoogteOp = straatHoogte;
    beginPlek = straat.start;
  } else {
    wereld = maakWereld({ scene, mat, meten, R, stand, telefoon, vloer, bots, U, bus, basis: 'chunks/', route: Q.get('route') });
    hoogteOp = (x, z) => wereld.hoogteOp(x, z, spRef ? spRef.agent.y : 0.3);
    const k = await kaartBelofte; S2_LADEN.kaart = k;
    beginPlek = { ...k.start };
    if (Q.has('x') && Q.has('z')) beginPlek = { x: +Q.get('x'), z: +Q.get('z'), ry: +(Q.get('ry') || 0) };
  }
  if (opslagStand?.pos && Number.isFinite(opslagStand.pos.x) && !Q.has('opnieuw') && (opslagStand.pos.deel === (metStraat ? 'proef' : 'ams')))
    beginPlek = { x: opslagStand.pos.x, z: opslagStand.pos.z, ry: opslagStand.pos.ry || 0 };
  S2_LADEN.tijdlijn.wereldBegin = Math.round(performance.now());
  if (wereld) S2_LADEN.ms = await wereld.laad(beginPlek, S2_LADEN.kaart);
  S2_LADEN.tijdlijn.wereldKlaar = Math.round(performance.now());
  const sp = maakSpeler({ scene, mat, bots, hoogteOp, start: beginPlek, meten });
  spRef = sp;
  if (stand.schaduwElkBeeld) { sp.mesh.castShadow = true; sp.blobAan = false; }

  const knoppenUI = maakKnoppen(laag, aanraak);
  const invoer = maakInvoer({ canvas, laag, lus, inst, aanraak, knoppenUI });
  const cam = maakCamera({ bots, hoogteOp, inst, bus, aanraak });
  await maakMensen({ scene, mat, U, sp, cam, systemen, meten, stand, vloer, Q });   // E3: je eigen personage en de menigte
  const opslag = maakOpslag({ lees: () => ({ pos: { x: +sp.nu.x.toFixed(2), y: +sp.nu.y.toFixed(2), z: +sp.nu.z.toFixed(2), ry: +sp.ry.toFixed(3), deel: metStraat ? 'proef' : 'ams', binnen: null }, cam: cam.huidige }) });
  const richtstip = document.createElement('div'); richtstip.className = 's2-richtstip'; richtstip.hidden = true; laag.appendChild(richtstip);
  const pauzeEl = document.createElement('div'); pauzeEl.className = 's2-pauze'; pauzeEl.hidden = true; pauzeEl.dataset.knop = 'verder';
  pauzeEl.innerHTML = '<p>Pauze</p><p class="s2-klein">Tik of klik om verder te spelen.</p>'; laag.appendChild(pauzeEl);

  // ---- tijd: alleen uniforms, kleuren en sterktes ----
  const tijdToestand = { uur: +Q.get('uur') || MOMENTEN.middag, zonVorige: new THREE.Vector3() };
  function zetTijd(uur) {
    const m = licht.zetTijd(uur);
    tijdToestand.uur = uur;
    const lamp = U.uLampen.value;
    R.post.U.uBel.value = m.bel;
    R.post.U.uGloed.value = stand.gloed * (0.25 + 0.75 * lamp);
    R.post.U.uGloedN.value = stand.gloedN;
    R.post.U.uVig.value = 0.26 + 0.14 * lamp;
    lut.bak({ warmte: m.warmte, verz: m.verz, con: m.con, nachtblauw: lamp });
    lucht.bijwerken();
    schaduw.forceer = true;
    bus.stuur('tijd:uur', { uur });
    return m;
  }
  const tijdRij = [MOMENTEN.middag, MOMENTEN.avond, MOMENTEN.blauw, MOMENTEN.nacht, MOMENTEN.ochtend];

  // ---- schaduw in cache (laag, midden) ----
  const schaduw = { focus: new THREE.Vector3(1e9, 0, 0), zon: new THREE.Vector3(), forceer: true };
  function schaduwNodig() {
    if (stand.schaduwElkBeeld || schaduw.forceer) return true;
    const d = Math.hypot(sp.teken.x - schaduw.focus.x, sp.teken.z - schaduw.focus.z);
    if (d > 0.25 * 2 * stand.schaduwDoos) return true;
    return schaduw.zon.dot(U.uZon.value) < Math.cos(THREE.MathUtils.degToRad(0.5));
  }

  // ---- doorkijk in de bovenstand: voorgecompileerde tweede versie van opaak en glas ----
  const doorkijkObj = straat ? [straat.opaak, straat.glas, ...straat.props.filter(p => p.userData.doorkijk)] : [];
  let doorkijkAan = null;
  function zetDoorkijk(aan) {
    if (aan === doorkijkAan) return; doorkijkAan = aan;
    wereld?.zetDoorkijk(aan);
    for (const o of doorkijkObj) o.material = o.material === mat.glas || o.material === mat.glasDoorkijk ? (aan ? mat.glasDoorkijk : mat.glas) : (aan ? mat.opaakDoorkijk : mat.opaak);
  }
  const _ndc = new THREE.Vector3();
  // na elke camerastap: mist vanaf het mistoog, doorkijk langs de kijkrichting (ook orthografisch)
  function naCamera() {
    U.uMistOog.value.copy(cam.mistOog);
    U.uDoorOog.value.copy(cam.camera.position); cam.camera.getWorldDirection(U.uDoorRicht.value);
  }

  // ---- pauze ----
  function pauze(aan) {
    pauzeEl.hidden = !aan;
    if (aan) { lus.pauze('menu'); invoer.allesLos(); if (document.pointerLockElement) document.exitPointerLock(); }
    else lus.hervat('menu');
  }
  invoer.opDruk = naam => {
    if (naam === 'pauze') pauze(pauzeEl.hidden);
    else if (naam === 'verder') pauze(false);
  };
  invoer.wilLock = () => cam.huidige !== 'boven' && !lus.gepauzeerd && !aanraak;
  invoer.opLockKwijt = () => { if (cam.huidige !== 'boven' && !lus.gepauzeerd) pauze(true); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) lus.pauze('tab'); else lus.hervat('tab'); });

  // ---- systemen ----
  systemen.voeg({ naam: 'invoer', fase: 'invoer', prio: 0, beeld(a, dt) {
    invoer.beeld(dt);
    const k = n => invoer.knop(n, 'beeld').gedrukt;
    if (k('camera')) cam.volgende(invoer.shift ? -1 : 1, sp.ry);
    if (k('tijd')) { const i = tijdRij.findIndex(u => Math.abs(u - tijdToestand.uur) < 0.01); zetTijd(tijdRij[(i + 1) % tijdRij.length]); }
    if (k('debug')) debug.wissel();
    if (k('q')) { if (cam.huidige === 'boven') cam.draaiBoven(-1); else if (cam.huidige === 'derde') cam.wisselSchouder(); }
    if (k('r') && cam.huidige === 'boven') cam.draaiBoven(1);
    const zi = invoer.knop('zoomIn', 'beeld').gedrukt, zu = invoer.knop('zoomUit', 'beeld').gedrukt;
    cam.zoom(invoer.neemZoom() + (zu ? 1 : 0) - (zi ? 1 : 0));
  } });
  systemen.voeg({ naam: 'speler-invoer', fase: 'invoer', prio: 10, beeld() {
    const beweegt = sp.lees(invoer.as('lopen'), cam.loopYaw);
    if (beweegt) invoer.effect('lopen');
  } });
  systemen.voeg({ naam: 'speler', fase: 'sim', hz: 60, prio: 10, stap(dt) { sp.stap(dt); }, teken(alpha) { const t = performance.now(); sp.tekenAlpha(alpha); meten.zet('speler-teken', performance.now() - t); } });
  systemen.voeg({ naam: 'water', fase: 'sim', hz: 30, prio: 50, stap(dt) { U.uTijd.value = (U.uTijd.value + dt) % 1000; } });
  systemen.voeg(opslag.systeem);
  systemen.voeg({ naam: 'plek', fase: 'sim', hz: 2, prio: 80, stap() { bus.stuur('speler:plek', { x: sp.nu.x, z: sp.nu.z, deel: 'ams', wijk: 'gordel' }); } });
  systemen.voeg({ naam: 'camera', fase: 'camera', prio: 0, beeld(alpha, dt) {
    const aspect = innerWidth / innerHeight;
    cam.beeld(dt, sp, invoer.neemKijk(), aspect, R.spelpx, invoer);
    naCamera();
    if (wereld) { wereld.zetFocus(sp.teken, { x: sp.vx, z: sp.vz }); wereld.zetCamera(cam.camera); }
    sp.zichtbaar = !cam.st.spelerVerborgen; sp.mesh.visible = sp.zichtbaar;
    richtstip.hidden = !(cam.huidige === 'eerste' && !cam.inOvergang);
    const boven = cam.huidige === 'boven' || (cam.st.overgang && (cam.st.overgang.van === 'boven' || cam.st.overgang.naar === 'boven'));
    zetDoorkijk(!!boven);
    if (cam.huidige === 'boven' && !cam.inOvergang) {
      _ndc.set(sp.teken.x, sp.teken.y + 1.0, sp.teken.z).project(cam.camera);
      U.uDoorSpeler.value.set((_ndc.x * .5 + .5) * R.maat.w, (_ndc.y * .5 + .5) * R.maat.h);
      U.uDoorStraal.value = 0.11 * R.maat.h;
      U.uDoorDiepte.value = _ndc.copy(sp.teken).sub(U.uDoorOog.value).dot(U.uDoorRicht.value) - 2;
    } else U.uDoorStraal.value = 0;
    lucht.volg(cam.camera);
    knoppenUI.label('camera', cam.huidige === 'boven' ? 'Boven' : cam.huidige === 'derde' ? 'Achter' : 'Ogen');
  } });
  systemen.voeg({ naam: 'tekenen', fase: 'teken', prio: 0, beeld() {
    const nodig = schaduwNodig();
    if (nodig) { licht.volg(sp.teken); schaduw.focus.copy(sp.teken); schaduw.zon.copy(U.uZon.value); schaduw.forceer = false; }
    R.teken(scene, cam.camera, { schaduwNodig: nodig });
    invoer.beeldKlaar(performance.now(), meten);
  } });
  const debug = maakDebug({ laag, meten, lus, renderer: R, extra: () => ({
    stand: stand.naam + (viaSoftware ? ' (software)' : ''), camera: cam.huidige + (cam.inOvergang ? ' (overgang)' : ''),
    speler: `${sp.nu.x.toFixed(1)}, ${sp.nu.z.toFixed(1)} · ${Math.hypot(sp.vx, sp.vz).toFixed(1)} m/s`, tijd: tijdToestand.uur.toFixed(1) + ' uur',
    chunks: wereld ? (i => `n ${i.n} · m ${i.m} · a ${i.a} · in de lucht ${i.inDeLucht} · worker p95 ${wereld.werkerP95('n')} ms · ${i.route}`)(wereld.info()) : '',
  }) });
  systemen.voeg(debug.systeem);
  if (wereld) systemen.voeg(wereld.systeem);

  // ---- opwarmen: alle programma's achter het laadscherm (04 §2.4 stap 5) ----
  function opwarmen() {
    const t0 = performance.now(), terugStand = cam.huidige, terugUur = tijdToestand.uur;
    wereld?.opwarmen(true, sp.nu);
    sp.tekenAlpha(1);
    // eerst één beeld zonder schaduwupdate, zodat de lichtstaat bestaat voordat de schaduwpas programma's maakt
    cam.beeld(1 / 30, sp, { dx: 0, dy: 0 }, innerWidth / innerHeight, R.spelpx, null); naCamera(); lucht.volg(cam.camera);
    R.teken(scene, cam.camera, { schaduwNodig: false });
    for (const uur of [MOMENTEN.middag, MOMENTEN.nacht]) {
      zetTijd(uur);
      for (const s of ['boven', 'derde', 'eerste']) {
        cam.stand(s, { direct: true });
        const kijk = { dx: 0, dy: 0 };
        cam.beeld(1 / 30, sp, kijk, innerWidth / innerHeight, R.spelpx, null); naCamera();
        zetDoorkijk(s === 'boven'); U.uDoorStraal.value = s === 'boven' ? 0.11 * R.maat.h : 0;
        sp.mesh.visible = true; sp.blob.visible = true; lucht.volg(cam.camera); licht.volg(sp.teken);
        R.teken(scene, cam.camera, { schaduwNodig: true });
      }
    }
    zetTijd(terugUur); cam.stand(terugStand, { direct: true });
    wereld?.opwarmen(false, sp.nu);
    meten.resetMax();
    return performance.now() - t0;
  }

  const contextWacht = maakContextWacht({ canvas, gl, lus, opslag, melding, bus, naHerstel() {
    R.naHerstel(); lut.tex.needsUpdate = true; tex.tegels.needsUpdate = true; tex.ruit.needsUpdate = true;
    opwarmen(); schaduw.forceer = true;
  } });
  systemen.voeg(contextWacht.systeem);

  // beginstand van de camera: staande telefoon boven, liggend en desktop derde (onthouden per apparaat)
  const beginCam = ['boven', 'derde', 'eerste'].includes(Q.get('cam')) ? Q.get('cam') : cam.standaard(innerWidth / innerHeight);
  cam.st.kijkYaw = sp.ry; cam.st.bovenYaw = cam.st.bovenYawDoel = THREE.MathUtils.degToRad(metStraat ? 200 : 15);   // proefstraat: over de gracht; wijk: naar het noorden (zonkant van de gevels)
  cam.stand(beginCam, { direct: true });
  const opwarmMs = opwarmen();
  S2_LADEN.tijdlijn.opgewarmd = Math.round(performance.now());
  zetTijd(tijdToestand.uur);
  S2_LADEN.tijdlijn.tijd = Math.round(performance.now());
  R.teken(scene, cam.camera, { schaduwNodig: true });
  S2_LADEN.tijdlijn.eersteBeeld = Math.round(performance.now());
  const programmasBasis = R.renderer.info.programs.length;
  meten.nieuwBeeld(); meten.resetMax();

  const S2 = {
    versie: 'E2', wereld, vloer, laadMs: S2_LADEN.ms, tijdlijn: S2_LADEN.tijdlijn, stand, standNaam, telefoon, aanraak, viaSoftware, crash: cw,
    THREE, scene, lus, meten, bus, systemen, inst, renderer: R, cam, speler: sp, licht, invoer, opslag, straat, bots, mat, lut, lucht,
    context: contextWacht, programmasBasis, opwarmMs, PROGRAMMA_PLAFOND,
    systeem: s => systemen.voeg(s),
    zetTijd, vang: () => R.vang(), pauze,
    info() {
      const i = R.renderer.info;
      return { programs: i.programs.length, geometries: i.memory.geometries, textures: i.memory.textures, beeld: { ...meten.beeld }, max: { ...meten.max },
        maat: { w: R.maat.w, h: R.maat.h, k: R.maat.k, rtW: R.maat.rtW, rtH: R.maat.rtH }, camera: cam.huidige, overgang: cam.inOvergang,
        gpuMB: +(meten.gpuSom() / 1048576).toFixed(2), uur: tijdToestand.uur, chunk: straat?.driehoeken, panden: straat?.panden, wereld: wereld?.info() };
    },
  };
  window.S2 = S2;
  laden.classList.add('s2-weg');
  lus.start();
  S2.klaar = true;
  S2_LADEN.tijdlijn.klaar = Math.round(performance.now());
  bus.stuur('kwaliteit:stand', { stand: stand.naam });
  return S2;
}

start().catch(e => {
  const t = laden?.querySelector('.s2-laden-tekst');
  if (t) t.textContent = 'De stad kon niet starten. Herlaad de pagina.';
  console.error(e);
  window.S2_FOUT = String(e && e.stack || e);
});
