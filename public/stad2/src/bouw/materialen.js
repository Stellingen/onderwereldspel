// De programma's van de stad (04 §5.2). Een nieuw materiaal, een nieuwe `define` of een textuurlaag erbij vraagt akkoord
// van de hoofdontwerper; `renderer.info.programs` blijft ≤ 24 en gelijk tijdens het spelen.
//   opaak    Lambert + stadLicht (toonstap) + hoogtemist, tegels uit de DataArrayTexture, lampgloed uit `aMasker`
//   glas     Phong + omgevingskaart 64², roeden uit een masker, ramen aan of uit uit het raamzaad
//   water, additief (lichtpoelen), blob (schaduw van mensen op laag en midden): ShaderMaterial
// Doorkijk (alleen bovenstand): een voorgecompileerde tweede versie van opaak en glas met de ditherregel; zonder doorkijk
// staat er geen `discard` in de gebouwshaders.
import * as THREE from '../../vendor/three.module.min.js';

// gedeelde mist (04 §5.6): f = 1 − exp(−(ρ·d)²) · exp(−od), od = analytische hoogtemist (a, b), zonkleurige mist.
// d telt vanaf uMistOog (= de camera, behalve in de orthografische bovenstand en de overgang daarvandaan: zie camera.js)
export const MIST_PARS = `
uniform vec3 uMistKleur, uMistZon, uZon, uMistOog; uniform float uMistRho, uMistA, uMistB;
float s2Mist(vec3 w, out vec3 kleur){
  vec3 d = w - uMistOog; float l = length(d); vec3 rd = d / max(l, 1e-4);
  float od;
  if (abs(rd.y) > 1e-3) od = uMistA / uMistB * exp(-uMistB * uMistOog.y) * (1.0 - exp(-uMistB * rd.y * l)) / rd.y;
  else od = uMistA * exp(-uMistB * uMistOog.y) * l;
  kleur = mix(uMistKleur, uMistZon, pow(max(dot(rd, uZon), 0.0), 8.0));
  return 1.0 - exp(-(uMistRho * l) * (uMistRho * l)) * exp(-max(od, 0.0));
}`;

const VERT_PARS = `
attribute float aLaag; attribute float aMasker;
varying float vS2Laag; varying float vS2Masker; varying vec2 vS2Uv; varying vec3 vS2Wereld;`;
const VERT_MAIN = `
	vS2Laag = aLaag; vS2Masker = aMasker; vS2Uv = uv;
	vec4 s2p = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		s2p = batchingMatrix * s2p;
	#endif
	#ifdef USE_INSTANCING
		s2p = instanceMatrix * s2p;
	#endif
	vS2Wereld = ( modelMatrix * s2p ).xyz;`;

const DOORKIJK = `
	#ifdef S2_DOORKIJK
	if ( uDoorStraal > 0.0 ) {
		vec2 q = gl_FragCoord.xy - uDoorSpeler; float r = length( q ) / uDoorStraal;
		vec2 b = mod( floor( gl_FragCoord.xy ), 2.0 ); float drem = b.x * 0.5 + b.y * 0.25 + 0.125;
		// alleen wat de speler afdekt: dichter bij de camera én in het vlak aan de camerakant van de speler (E2b: anders viel
		// de gevel achter de speler weg, omdat hoge delen van een muur in de bovenstand dichter bij de camera liggen)
		bool s2voor = uDoorVoet.y < -500.0 || dot( vS2Wereld.xz - uDoorVoet.xz, normalize( uDoorRicht.xz + vec2( 1e-5 ) ) ) < -0.6;
		if ( s2voor && dot( vS2Wereld - uDoorOog, uDoorRicht ) < uDoorDiepte && r < 1.15 && drem > smoothstep( 0.7, 1.15, r ) ) discard;
	}
	#endif`;
const FRAG_PARS = `
varying float vS2Laag; varying float vS2Masker; varying vec2 vS2Uv; varying vec3 vS2Wereld;
uniform vec2 uDoorSpeler; uniform vec3 uDoorOog, uDoorRicht, uDoorVoet; uniform float uDoorStraal, uDoorDiepte;
${MIST_PARS}`;
const MIST_FRAG = `
	{ vec3 s2mk; float s2f = s2Mist( vS2Wereld, s2mk ); gl_FragColor.rgb = mix( gl_FragColor.rgb, s2mk, s2f ); }`;
// stadLicht (04 §5.4): zacht = (nl + 0,2) / 1,2, trap = smoothstep(0, 0,12, nl), mengen met uToon
const TOON = `float s2nl = dot( geometryNormal, directLight.direction );
	float dotNL = mix( clamp( ( s2nl + 0.2 ) / 1.2, 0.0, 1.0 ), smoothstep( 0.0, 0.12, s2nl ), uToon );`;

// nachtkaart (04 §5.5): grond direct, gevels op xz + N·0,5 en zwakker met de hoogte (exp(−(y − 0,5)/3)); 6 trappen met
// 4 × 4-Bayer op het wereldraster (8 per meter), zodat de lichtvlek pixelig blijft zoals de rest
const NACHT = `
	if ( uNachtAan > 0.5 && uLampen > 0.0 ) {
		vec3 s2N = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
		vec2 s2p = vS2Wereld.xz + s2N.xz * 0.5;
		vec4 s2nk = texture2D( tNacht, s2p / 512.0 );
		float s2h = exp( -max( vS2Wereld.y - 0.5, 0.0 ) / 3.0 );
		vec2 s2c = floor( vS2Wereld.xz * 8.0 + vec2( vS2Wereld.y * 8.0 ) );
		vec2 s2q = mod( s2c, 4.0 ); float s2b = mod( s2q.x * 2.0 + s2q.y * 3.0 + floor( s2q.x * .5 ) * 5.0 + floor( s2q.y * .5 ) * 7.0, 16.0 ) / 16.0;
		// dither alleen dichtbij (pixelige lichtvlek); verder weg gladde trappen, anders ruist het schuin geziene wegdek
		float s2ver = smoothstep( 12.0, 32.0, length( vS2Wereld - cameraPosition ) );
		float s2i = mix( floor( s2nk.a * s2h * 6.0 + s2b ) / 6.0, s2nk.a * s2h, s2ver );
		totalEmissiveRadiance += diffuseColor.rgb * normalize( s2nk.rgb + 1e-4 ) * s2i * uLampen * 2.3;
	}`;
function opaakShader(U, tegels, doorkijk, toon) {
  return sh => {
    Object.assign(sh.uniforms, U, { tTegels: { value: tegels }, uToon: toon });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>' + VERT_PARS)
      .replace('#include <project_vertex>', '#include <project_vertex>' + VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2DArray tTegels; uniform sampler2D tNacht; uniform float uToon, uLampen, uNachtAan, uRaamDrempel;' + FRAG_PARS)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + (doorkijk ? DOORKIJK : ''))
      .replace('#include <map_fragment>', `vec3 s2tx = texture( tTegels, vec3( vS2Uv, vS2Laag + 0.5 ) ).rgb; diffuseColor.rgb *= s2tx;
	// LOD1-gevel (laag 10): het donkere glas van een raamvak brandt 's avonds per vak volgens het raamzaad (zoals LOD0-glas)
	float s2raamL1 = 0.0;
	if ( abs( vS2Laag - 10.0 ) < 0.5 && s2tx.r < 0.12 ) {
		float s2z = fract( sin( dot( floor( vS2Uv ) + floor( vS2Wereld.xz / 23.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
		s2raamL1 = step( s2z, uRaamDrempel );
	}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vS2Masker * uLampen * 4.0 + vec3( 1.0, 0.5, 0.16 ) * s2raamL1 * 1.8;' + NACHT)
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', TOON))
      .replace('#include <fog_fragment>', MIST_FRAG);
  };
}

function glasShader(U, ruit, doorkijk) {
  return sh => {
    Object.assign(sh.uniforms, U, { tRuit: { value: ruit }, uRoede: { value: new THREE.Color('#e4ded0') } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>' + VERT_PARS)
      .replace('#include <project_vertex>', '#include <project_vertex>' + VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tRuit; uniform vec3 uRoede; uniform float uRaamDrempel;' + FRAG_PARS)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + (doorkijk ? DOORKIJK : ''))
      .replace('#include <map_fragment>', 'float s2rd = texture2D( tRuit, vS2Uv ).r;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, uRoede, s2rd );')
      // raam aan als zijn zaad onder de drempel van dit uur ligt; 70% warm, 20% lichter, 10% tv-blauw (04 §5.5)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	float s2aan = step( vS2Masker, uRaamDrempel ) * ( 1.0 - s2rd );
	float s2k = fract( vS2Masker * 97.13 );
	vec3 s2raam = s2k < 0.7 ? vec3( 1.0, 0.456, 0.11 ) : s2k < 0.9 ? vec3( 1.0, 0.63, 0.25 ) : vec3( 0.35, 0.5, 1.0 );
	totalEmissiveRadiance += s2raam * s2aan * 2.4;`)
      .replace('#include <fog_fragment>', MIST_FRAG);
  };
}

export function maakMaterialen(U, tex) {
  const toonGevel = { value: 0.35 }, toonPersoon = { value: 0.55 };
  const opaak = (doorkijk, toon = toonGevel) => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (doorkijk) m.defines = { S2_DOORKIJK: '' };
    m.onBeforeCompile = opaakShader(U, tex.tegels, doorkijk, toon);
    m.customProgramCacheKey = () => doorkijk ? 's2-opaak-d' : 's2-opaak';
    return m;
  };
  const glas = doorkijk => {
    const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x555555, envMap: tex.omgeving, reflectivity: 0.16, combine: THREE.MixOperation });
    if (doorkijk) m.defines = { S2_DOORKIJK: '' };
    m.onBeforeCompile = glasShader(U, tex.ruit, doorkijk);
    m.customProgramCacheKey = () => doorkijk ? 's2-glas-d' : 's2-glas';
    return m;
  };

  // Water (04 §5.7, E2b): rimpeling in drie golflengtes op het spelpixelraster, fresnel naar de lucht, en een gespiegelde
  // gevelwand zonder vlakspiegeling: de teruggekaatste straal raakt een denkbeeldige gevel op ±14 m (warm baksteen met
  // ramen, 's avonds deels verlicht); daarboven de lucht. Lampen aan de kade geven een golvende lichtstreep uit de nachtkaart.
  const water = new THREE.ShaderMaterial({
    uniforms: { ...U, uDiep: { value: new THREE.Color('#1d3a3c') }, uWand: { value: new THREE.Color('#5a3428') } },
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform vec3 uDiep, uWand, uLuchtHor, uLuchtTop, uZonKleur; uniform float uTijd, uLampen, uRaamDrempel, uNachtAan; uniform sampler2D tNacht;
      varying vec3 vW; ${MIST_PARS}
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){ vec2 p = floor(vW.xz * 8.) / 8.;   // golfjes op het pixelraster
        float t = uTijd;
        vec2 g = vec2(sin(p.x * 1.3 + p.y * .4 + t * 1.1) * .045 + sin(p.y * 2.9 - t * 1.7) * .03 + sin((p.x - p.y) * 6.3 + t * 2.3) * .018,
                      cos(p.y * 1.1 - p.x * .5 + t * .9) * .045 + sin(p.x * 3.3 + t * 1.5) * .03 + cos((p.x + p.y) * 5.7 - t * 2.1) * .018);
        vec3 n = normalize(vec3(g.x, 1., g.y));
        vec3 v = normalize(cameraPosition - vW); float fr = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.);
        vec3 refl = reflect(-v, n); float hor = max(length(refl.xz), 1e-3);
        vec3 sky = mix(uLuchtHor, uLuchtTop, clamp(refl.y * 1.4, 0., 1.));
        // gespiegelde gevelwand: raakpunt op 14 m, hoogte h; ramen in een raster van 1,9 × 3 m, daklijn op 13-17 m
        vec2 raak = vW.xz + refl.xz / hor * 14.; float h = refl.y / hor * 14. + 1.4;
        float langs = dot(raak, normalize(vec2(1., .6)));
        float daklijn = 13. + 4. * h21(vec2(floor(langs / 7.), 3.));
        float wand = step(h, daklijn) * step(0., refl.y);
        vec2 cel = vec2(langs / 1.9, h / 3.); vec2 f = fract(cel);
        float raam = step(.3, f.x) * step(f.x, .7) * step(.22, f.y) * step(f.y, .78) * step(1., h);
        float aan = step(h21(floor(cel) + 7.), uRaamDrempel) * raam;
        vec3 wandK = uWand * (.18 + .5 * (uZonKleur.r + uZonKleur.g) * .25) * (1. - .45 * raam) + vec3(1., .62, .3) * aan * .7 * uLampen;
        vec3 spiegel = mix(sky, wandK, wand);
        vec3 c = mix(uDiep * (.35 + .25 * (uLuchtHor.g)), spiegel * .85, .2 + fr * .75);
        // rimpellijnen zoals in pixelkunst: smalle lichte kammen en donkere dalen langs het water, golvend en traag lopend;
        // sterker naarmate je er meer van boven op kijkt (in de bovenstand het hoofdmotief, laag over het water bijna weg)
        float golf = sin(p.y * 7. + sin(p.x * .9 + t * .7) * 2.2 + sin(p.x * 2.3 - t * .4) * .6 - t * 1.6);
        float bovenaf = smoothstep(.25, .75, v.y);
        c += sky * step(.93, golf) * .28 * bovenaf;
        c *= 1. - step(golf, -.9) * .18 * bovenaf;
        c += uZonKleur * pow(max(dot(refl, uZon), 0.), 160.) * .3;
        // lampen: de nachtkaart onder het water, uitgerekt naar de camera en golvend (streep)
        if (uNachtAan > .5 && uLampen > 0.) {
          vec2 vd = normalize(cameraPosition.xz - vW.xz + 1e-4); vec3 lamp = vec3(0.);
          for (int i = 0; i < 4; i++) { vec2 q = vW.xz + vd * (float(i) * 1.6) + g * 30.; vec4 nk = texture2D(tNacht, q / 512.); lamp += nk.rgb * nk.a * nk.a; }
          c += lamp * uLampen * .9;
        }
        vec3 mk; float fm = s2Mist(vW, mk); gl_FragColor = vec4(mix(c, mk, fm), 1.); }`,
  });

  // lichtpoelen onder de lantaarns: pixelige cirkel in 6 trappen met Bayer-dither op het wereldraster, additief, één call.
  // De voorloper van de nachtkaart (E2); blijft daarna voor de spiegeling op het water.
  const poel = new THREE.ShaderMaterial({
    uniforms: { ...U, uKleur: { value: new THREE.Color('#ffb86a') }, uWaterZ: { value: new THREE.Vector2(1, 0) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vW; varying vec2 vL; void main(){ vL = position.xz; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
      vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uLampen; uniform vec3 uKleur; uniform vec2 uWaterZ; varying vec3 vW; varying vec2 vL; ${MIST_PARS}
      float b2(vec2 p){ p = mod(p, 2.); return p.x * 2. + p.y * 3. - 4. * p.x * p.y; }
      float bayer(vec2 p){ return (b2(p) * 4. + b2(floor(p / 2.)) + .5) / 16.; }
      void main(){ vec2 c = floor(vW.xz * 8.); vec2 l = (floor(vL * 8.) + .5) / 8.; float r = length(l);
        float i = 1. / (1. + (r / 3.) * (r / 3.)) * (1. - smoothstep(6., 9., r));
        float t = floor(i * 6. + bayer(c)) / 6.;
        vec3 mk; float f = s2Mist(vW, mk);
        float opWater = step(uWaterZ.x, vW.z) * step(vW.z, uWaterZ.y);
        gl_FragColor = vec4(uKleur * t * .32 * uLampen * (1. - f) * (1. - opWater), 1.); }`,
  });

  // blobschaduw onder mensen (en later auto's) op laag en midden: één InstancedMesh
  const blob = new THREE.ShaderMaterial({
    uniforms: { uDekking: { value: 0.45 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vL; void main(){ vL = position.xz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uDekking; varying vec2 vL;
      void main(){ vec2 q = floor(vL * 16.) / 16.; float r = length(q) / 0.5; float a = step(r, 1.) * (r < .7 ? 1. : .6) * uDekking;
        gl_FragColor = vec4(0., 0., 0., a); }`,
  });

  return {
    opaak: opaak(false), opaakDoorkijk: opaak(true),
    persoon: opaak(false, toonPersoon),   // zelfde programma, andere toonstap (uniform)
    glas: glas(false), glasDoorkijk: glas(true),
    water, poel, blob,
    toon: { gevel: toonGevel, persoon: toonPersoon },
  };
}
