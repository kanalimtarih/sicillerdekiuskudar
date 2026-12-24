// Yeni görünüm: C++ denemesindeki (cpp_deneme/) ev, cami ve ağaç modellerini web sahnesine yerleştirir.
// Gravür GLB'si iskelet olarak kalır (arazi, yollar, parsel ve çapa adları); yalnız görünen geometri değişir.
// Böylece görevler, katmanlar, tıklama ve yıl kaydırıcısı aynı düğüm adlarıyla çalışır.
// Üretim: cpp_deneme/build/uskudar --web exports/uskudar_1550_yeni ; yerleşim: src/yeni_yerlesim_dok.py

import { yollariYenidenKur } from "./yol_ciz.js";

const KATALOG = "/exports/uskudar_1550_yeni.json";
const VERI = "/exports/uskudar_1550_yeni.bin";
const YERLESIM = "/exports/uskudar_1550_yeni_yerlesim.json";
const KOSE_BAYT = 16;
const TOPRAK = 18, SOKAK = 19; // yalnız web'de olan yüzey türleri
// tip: [en, boy]
const TEK_KAT = { t1: [7.5, 6.7], t2: [7.5, 6.7], t3: [7.5, 6.7], t4: [8.5, 7.5], t5: [6.2, 6.4], t6: [4.1, 4.0], t7: [4.1, 4.0] };
const IKI_KAT = { i1: [9.9, 8.5], i2: [8.5, 7.5], i3: [7.2, 7.6], i4: [6.3, 6.6], i5: [9.0, 8.2], i6: [7.4, 8.0], k1: [10.4, 8.6] };

const GURULTU = /* glsl */ `
float yh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float yn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(yh(i), yh(i+vec2(1,0)), f.x), mix(yh(i+vec2(0,1)), yh(i+1.), f.x), f.y); }
float yf(vec2 p){ return yn(p)*.5 + yn(p*2.1+7.3)*.3 + yn(p*4.3+3.1)*.2; }
float yl(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
`;

const YUZEY = /* glsl */ `
{
  int tur = int(vTur.x + .5); vec2 uvm = vUvM; vec3 dp = vDunya; vec3 alb = vRenk.rgb; yPuruz = vRenk.a; yMetal = vTur.w;
  vec3 gn = normalize(cross(dFdx(dp), dFdy(dp)));
  #ifdef SABIT_MAL
    uvm = abs(gn.y) > .6 ? dp.xz : (abs(gn.x) > abs(gn.z) ? dp.zy : dp.xy);
  #endif
  float fp = max(length(dFdx(dp)), length(dFdy(dp)));
  if (tur == 4) {
    vec2 q = dp.xz * 3.6; q.x += .35*sin(q.y*.21); vec2 ci = floor(q); float f1 = 9., f2 = 9.; vec2 id2 = vec2(0);
    float vis = clamp(1.25 - fp*4., 0., 1.);
    vec3 gr = mix(vec3(.17,.14,.10), vec3(.10,.15,.05), smoothstep(.5,.72, yf(dp.xz*.22+3.)));
    vec3 st = vec3(.335,.32,.30); float e = .74;
    if (vis > 0.) {
      for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) { vec2 c = ci + vec2(x,y), o = c + .5 + (vec2(yh(c), yh(c+57.)) - .5)*.62; float d = distance(q,o); if (d < f1) { f2 = f1; f1 = d; id2 = c; } else f2 = min(f2, d); }
      float k = yh(id2+131.); e = smoothstep(.03, .16 + fp*2., f2-f1); st = mix(vec3(.40,.375,.335), vec3(.27,.27,.275), k); st = mix(st, vec3(.42,.34,.25), step(.86, yh(id2+9.))*.7);
      vec2 w = normalize(q - (id2+.5) + 1e-4); yEgim = vec3(w.x, 0., w.y)*(1.-e)*.5*vis;
    }
    alb *= mix(mix(gr, vec3(.335,.32,.30), .74), mix(gr, st, e), vis); alb = mix(alb, vec3(.33,.27,.20), smoothstep(.50,.78, yf(dp.xz*.11+21.))*.62);
  } else if (tur == 5 || tur == ${TOPRAK}) {
    float a = yf(dp.xz*.045+11.), b2 = yf(dp.xz*.33+5.), c = yn(dp.xz*5.3)*.6 + yn(dp.xz*13.)*.4; c = mix(.5, c, clamp(1.2 - fp*3., 0., 1.));
    vec3 ot = mix(vec3(.075,.125,.030), vec3(.150,.175,.050), b2); ot = mix(ot, vec3(.26,.22,.095), smoothstep(.48,.75,a)*.65); ot = mix(ot, vec3(.21,.16,.105), smoothstep(.60,.78, b2*.6+c*.4)*.7);
    vec3 tp = mix(vec3(.27,.205,.135), vec3(.36,.285,.195), yf(dp.xz*.9+2.)); tp = mix(tp, vec3(.19,.15,.10), smoothstep(.55,.8,c)*.5);
    alb = tur == 5 ? ot : mix(tp, ot, smoothstep(.40,.60, b2*.55 + yf(dp.xz*.10+31.)*.45)); alb *= .62 + .76*c;
  } else if (tur == ${SOKAK}) {
    float vis = clamp(1.25 - fp * 3.8, 0., 1.);
    vec2 p = dp.xz;
    float b2 = yf(p * .34 + 4.1), toz = yf(p * .13 + 19.7);
    float c = yn(p * 6.5) * .55 + yn(p * 16.5) * .45;
    vec2 wp = p + vec2(yf(p * .18) - .5, yf(p * .18 + 31.4) - .5) * 2.4;
    float izOlcek = vTur.y > .5 ? 2.3 : 3.4;
    float iz1 = sin(wp.x * izOlcek + wp.y * 1.9 + yf(p * .45) * 2.5);
    float iz2 = yn(wp * vec2(4.2, 9.5) + 7.2) * .6 + yn(wp * vec2(9.0, 3.8) + 2.3) * .4;
    float iz = mix(.5, clamp((1. - abs(iz1)) * .46 + iz2 * .54, 0., 1.), vis);
    c = mix(.5, c, vis);
    alb = mix(vec3(.295, .225, .150), vec3(.395, .312, .212), b2);
    alb = mix(alb, vec3(.445, .368, .262), smoothstep(.46, .80, toz) * .52);
    alb = mix(alb, vec3(.235, .178, .118), smoothstep(.58, .85, iz) * (.34 + .10 * vTur.y));
    alb *= .78 + .44 * c;
    yPuruz = .96;
    yEgim = vec3(yn(p * 11. + 3.) - .5, 0., yn(p * 11. + 17.) - .5) * .15 * vis;
  } else if (tur == 6) {
    float bw = vTur.y, row = bw > 0. ? floor(uvm.y/bw) : 0., f = bw > 0. ? fract(uvm.y/bw) : .5, k = yh(vec2(row, floor(uvm.x/2.6 + yh(vec2(row,3.)))));
    float gr = yn(vec2(uvm.x*1.6 + k*40., uvm.y*55.))*.55 + yn(vec2(uvm.x*5. + k*9., uvm.y*130.))*.45; gr = mix(.5, gr, clamp(1.2 - fp*25., 0., 1.));
    alb *= (.74 + .52*gr)*(.78 + .44*k); alb = mix(alb, vec3(yl(alb))*vec3(1.08,1.02,.96), .35*yh(vec2(row,8.)));
    if (bw > 0.) alb *= 1. - .6*clamp(1. - fp*8., 0., 1.)*(1. - smoothstep(.02,.07, min(f, 1.-f)));
  } else if (tur == 3) {
    float ch = .40, row = floor(uvm.y/ch), L = .75 + .5*yh(vec2(row,5.)), x = uvm.x/L + yh(vec2(row,91.)), blk = floor(x), k = yh(vec2(blk, row*3.+11.));
    float j = min(min(fract(x), 1.-fract(x))*L, min(fract(uvm.y/ch), 1.-fract(uvm.y/ch))*ch), vis = clamp(1. - fp*6., 0., 1.);
    alb *= mix(1., .80+.34*k, .35+.65*vis); alb *= mix(vec3(1), vec3(1.05,.98,.87), yh(vec2(blk*7.,row))); alb *= 1. - .45*vis*(1. - smoothstep(.003, .012+fp, j));
    alb *= .88 + .24*yn(uvm*9.); alb *= 1. - .32*smoothstep(.5,.85, yf(vec2(uvm.x*1.3, uvm.y*.16)));
  } else if (tur == 7) {
    vec2 q = uvm*vec2(2.7,4.0); q.x += yh(vec2(floor(q.y),2.))*.7; vec2 c = floor(q), f = fract(q); float k = yh(c+3.), vis = clamp(1. - fp*5., 0., 1.), r = .10 + .10*yh(c+19.);
    float e = smoothstep(0., .12+fp*3., min(min(f.x,1.-f.x), min(f.y,1.-f.y)) - r*.4 + (yn(uvm*14.)-.5)*.12);
    vec3 st = mix(vec3(.36,.335,.29), vec3(.23,.215,.19), k); st = mix(st, vec3(.38,.29,.21), step(.84, yh(c+44.))); alb = mix(vec3(.30,.275,.235), mix(vec3(.33,.295,.24), st, e), vis); alb *= .82 + .36*yn(uvm*6.);
  } else if (tur == 8) {
    float ry = uvm.y/.34, rx = uvm.x/.235, sat = floor(ry), sut = floor(rx), vis = clamp(1.15 - fp*4., 0., 1.), u = fract(rx), k = yh(vec2(sut,sat)); 
    alb = mix(vec3(.43,.175,.085), vec3(.50,.23,.12), k); alb = mix(alb, vec3(.33,.15,.09), step(.72, yh(vec2(sat*3.,sut)))); alb = mix(vec3(.40,.175,.092), alb, .35+.65*vis);
    alb = mix(alb, vec3(yl(alb))*vec3(1.25,1.0,.78), .15 + .55*vSans*vSans); alb *= .80 + .32*fract(vSans*7.3); float kub = sin(u*3.14159); alb *= mix(.78, .42 + .62*kub, vis); alb *= 1. - .35*vis*smoothstep(.82,1.,fract(ry)); alb = mix(alb, vec3(.20,.17,.115), smoothstep(.56,.80, yf(uvm*.55 + vSans*30.))*.45);
  } else if (tur == 9) {
    float n = yf(uvm*1.7 + vSans*20.), i = yn(uvm*11.); alb *= .84 + .22*n + .10*i; alb = mix(alb, vec3(.42,.32,.215), smoothstep(.70,.80, yf(uvm*.8 + 9. + vSans*50.) + (i-.5)*.05)*.75);
  } else if (tur >= 10) {
    vec2 w = uvm, m = abs(w - .5)*2.; vec3 ahs = vec3(.135,.088,.055)*(.75 + .5*yn(vec2(w.x*40., w.y*5. + vSans*30.)));
    float cer = step(.86, max(m.x, m.y)); vec3 cam = mix(vec3(.018,.022,.026), vec3(.075,.088,.098), w.y*yh(vec2(vSans*90., tur)));
    if (tur == 10) alb = max(cer, max(step(abs(w.x-.5), .035), step(abs(w.y-.55), .025))) > .5 ? ahs : cam;
    else if (tur == 11) { float ic = step(m.x, .5); alb = ic > .5 ? (max(step(.43,m.x), max(step(.9,m.y), step(abs(w.x-.5), .018))) > .5 ? ahs : cam) : ahs*(1.25 + .5*step(.5, fract(w.y*9.))); }
    else if (tur == 12) { vec2 l = fract(vec2(w.x+w.y, w.x-w.y)*7.); float c = max(step(l.x,.28), step(l.y,.28)); c = mix(.5, c, clamp(1.2 - fp*9., 0., 1.)); alb = mix(mix(cam*.6, ahs*1.5, c), ahs, cer); }
    else if (tur == 13) alb = mix(cam, vec3(.05), max(step(fract(w.x*5.), .16), step(fract(w.y*6.), .12))); 
    else if (tur == 14) alb = mix(vec3(.05), .22*vec3(yh(floor(w*7.)+1.), yh(floor(w*7.)+5.)*.7, yh(floor(w*7.)+9.)), step(.18, fract(w.x*7.))*step(.18, fract(w.y*7.)));
    else if (tur == 15) alb = mix(ahs*1.25*(.8 + .4*yh(vec2(floor(w.x*6.), 4.))), ahs*.45, max(cer, step(fract(w.x*6.), .07)));
    else alb = vec3(.05,.045,.04);
    yPuruz = .55;
  }
  float big = yf(dp.xz*.23 + dp.y*.31); alb *= .86 + .28*big;
  if (vTur.z > 0.) { float drip = yf(vec2(uvm.x*2.2, uvm.y*.35)), ince = yf((dp.xz + dp.y*1.3)*2.7); alb *= mix(vec3(1), vec3(.62,.55,.46), vTur.z*clamp(smoothstep(.45,.8,drip)*.8 + (1.-smoothstep(0.,1.3, vYerel + ince))*.8, 0., 1.)); }
  #ifndef SABIT_MAL
    alb *= .90 + .20*vSans; if (tur != 2) { alb *= mix(.70, 1., smoothstep(-.1, .8, vYerel)); if (gn.y*sign(dot(gn, cameraPosition - dp)) < -.4) alb *= .55; }
    if (tur == 2) { alb *= .80 + .55*yh(floor(dp.xz*3.) + floor(dp.y*3.)); yaprak = 1.; }
  #endif
  #ifdef HARITA_ZEMIN
    if (uHaritaKarisim > .001) {
      float hU = .335 + dp.x * .00059538003;
      float hV0 = .65833333 - dp.z * .00075037894;
      float hV = hV0 - .000091 * hV0 * (1. - hV0);
      float hKenar = smoothstep(-.035, .02, hU) * smoothstep(1.035, .98, hU)
                   * smoothstep(-.035, .02, hV) * smoothstep(1.035, .98, hV);
      vec3 uydu = texture2D(uGercekHarita, clamp(vec2(hU, hV), 0., 1.)).rgb * .74;
      float hKar = clamp(uHaritaKarisim * hKenar, 0., 1.);
      alb = mix(alb, uydu, hKar);
      yPuruz = mix(yPuruz, .93, hKar);
    }
  #endif
  diffuseColor.rgb = min(alb, vec3(.92));
}
`;

function malzemeYap(THREE, ortak, ad, sabit, haritaZemin = false) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 0 });
  m.name = ad;
  if (sabit !== undefined) m.defines = { ...m.defines, SABIT_MAL: sabit };
  if (haritaZemin) m.defines = { ...m.defines, HARITA_ZEMIN: 1 };
  m.customProgramCacheKey = () => `yeni_gorunum_${sabit !== undefined ? "sabit" : "katalog"}_${haritaZemin ? "harita" : "duz"}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, ortak);
    const N = ortak.uRenk.value.length;
    // Üçgenin üç köşesi aynı değeri taşır; "flat" kullanılmaz (Metal/ANGLE'da her çizimi çok yavaşlatıyor).
    const ORTAK_V = `varying vec4 vRenk; varying vec4 vTur; varying float vSans; varying vec2 vUvM; varying vec3 vDunya; varying float vYerel; varying float vSoluk;`;
    const HARITA_U = `#ifdef HARITA_ZEMIN\nuniform sampler2D uGercekHarita;\nuniform float uHaritaKarisim;\n#endif`;
    const kiremitMi = ortak.kiremitler.map((i) => `mi == ${i}`).join(" || ") || "false";
    s.vertexShader = `uniform vec4 uRenk[${N}]; uniform vec4 uTur[${N}]; attribute float aMal; attribute vec2 aUvM; attribute float aSoluk; ${ORTAK_V}\n${s.vertexShader}`.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      #ifdef SABIT_MAL
        int mi = SABIT_MAL; vUvM = vec2(0.);
      #else
        int mi = int(aMal + .5); vUvM = aUvM;
      #endif
      vRenk = uRenk[mi]; vTur = uTur[mi]; vYerel = position.y;
      vSoluk = (${kiremitMi}) ? aSoluk : 0.;
      mat4 dm = modelMatrix;
      #ifdef USE_INSTANCING
        dm = dm * instanceMatrix;
      #endif
      vDunya = (dm * vec4(transformed, 1.)).xyz; vSans = fract(sin(dot(floor(dm[3].xz * 4.), vec2(12.9898, 78.233))) * 43758.5453);`
    );
    s.fragmentShader = `${ORTAK_V}\n${HARITA_U}\n${GURULTU}\n${s.fragmentShader}`
      .replace("#include <color_fragment>", `float yPuruz = 1., yMetal = 0., yaprak = 0.; vec3 yEgim = vec3(0.);\n${YUZEY}\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(yl(diffuseColor.rgb)) * vec3(1.32, 1.14, .96) + vec3(.07, .055, .04), .6 * vSoluk);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = yPuruz;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = yMetal;")
      .replace("#include <normal_fragment_maps>", `
        { vec3 yn0 = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(yn0, vViewPosition) < 0.) yn0 = -yn0;
          normal = normalize(vNormal); if (yaprak < .5 && dot(normal, yn0) < 0.) normal = -normal;
          normal = normalize(normal + (viewMatrix * vec4(yEgim, 0.)).xyz); nonPerturbedNormal = normal; }`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * yaprak * .10;");
  };
  return m;
}

function geometrileriOku(THREE, katalog, tampon) {
  const sonuc = {};
  for (const [ad, p] of Object.entries(katalog.parcalar)) {
    const gv = new DataView(tampon, p.o, p.nv * KOSE_BAYT);
    const konum = new Float32Array(p.nv * 3), uv = new Float32Array(p.nv * 2), normal = new Int8Array(p.nv * 4), mal = new Float32Array(p.nv);
    for (let i = 0, o = 0; i < p.nv; i++, o += KOSE_BAYT) {
      for (let a = 0; a < 3; a++) { konum[i * 3 + a] = gv.getInt16(o + a * 2, true) * p.q; normal[i * 4 + a] = gv.getInt8(o + 10 + a); }
      uv[i * 2] = gv.getInt16(o + 6, true) / 256; uv[i * 2 + 1] = gv.getInt16(o + 8, true) / 256;
      mal[i] = gv.getUint8(o + 13);
    }
    const dizin = new Uint32Array(tampon.slice(p.o + p.nv * KOSE_BAYT, p.o + p.nv * KOSE_BAYT + p.ni * 4));
    const oz = {
      position: new THREE.BufferAttribute(konum, 3), normal: new THREE.BufferAttribute(normal, 4, true),
      aUvM: new THREE.BufferAttribute(uv, 2), aMal: new THREE.BufferAttribute(mal, 1),
    };
    const kur = (d) => {
      const g = new THREE.BufferGeometry();
      for (const [k, v] of Object.entries(oz)) g.setAttribute(k, v);
      g.setIndex(new THREE.BufferAttribute(d, 1));
      g.computeBoundingSphere(); g.computeBoundingBox();
      return g;
    };
    // duvar: katmanların boyadığı sıva/tahta; diger: çatı, taş, doğrama
    sonuc[ad] = { tum: kur(dizin), duvar: p.duvar ? kur(dizin.slice(0, p.duvar)) : null, diger: p.duvar && p.duvar < p.ni ? kur(dizin.slice(p.duvar)) : null };
  }
  return sonuc;
}

function geometrileriBirlestir(THREE, parcalar) {
  const dizi = parcalar.map((g) => (g.index ? g.toNonIndexed() : g));
  let toplam = 0;
  for (const g of dizi) toplam += g.attributes.position.count;
  const konum = new Float32Array(toplam * 3);
  const normal = new Float32Array(toplam * 3);
  let ofset = 0;
  for (const g of dizi) {
    konum.set(g.attributes.position.array, ofset);
    normal.set(g.attributes.normal.array, ofset);
    ofset += g.attributes.position.count * 3;
    g.dispose();
  }
  const sonuc = new THREE.BufferGeometry();
  sonuc.setAttribute("position", new THREE.BufferAttribute(konum, 3));
  sonuc.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  sonuc.computeBoundingBox();
  sonuc.computeBoundingSphere();
  return sonuc;
}

function icYuzeyiTersCevir(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position.array, n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 9) {
    for (let k = 0; k < 3; k++) {
      const tp = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = tp;
      const tn = n[i + 3 + k]; n[i + 3 + k] = n[i + 6 + k]; n[i + 6 + k] = tn;
    }
  }
  for (let i = 0; i < n.length; i++) n[i] = -n[i];
  return g;
}

function kuyuGeometrisiKur(THREE) {
  // 1. Silindirik küfeki taş kuyu bileziği (eğimli arazide boşluk kalmaması için -0.40 m temel etekli)
  const temelEtek = new THREE.CylinderGeometry(0.74, 0.78, 0.48, 18, 1, true);
  temelEtek.translate(0, -0.16, 0);
  const disGovde = new THREE.CylinderGeometry(0.65, 0.67, 0.74, 18, 1, true);
  disGovde.translate(0, 0.45, 0);
  const agizBilezik = new THREE.CylinderGeometry(0.72, 0.72, 0.13, 18, 1, true);
  agizBilezik.translate(0, 0.885, 0);
  const altDudak = new THREE.RingGeometry(0.65, 0.72, 18);
  altDudak.rotateX(Math.PI / 2);
  altDudak.translate(0, 0.82, 0);
  const ustAgiz = new THREE.RingGeometry(0.46, 0.72, 18);
  ustAgiz.rotateX(-Math.PI / 2);
  ustAgiz.translate(0, 0.95, 0);
  const icDuvarHam = new THREE.CylinderGeometry(0.46, 0.46, 0.44, 18, 1, true);
  icDuvarHam.translate(0, 0.73, 0);
  const icDuvar = icYuzeyiTersCevir(icDuvarHam);
  const tasGeo = geometrileriBirlestir(THREE, [temelEtek, disGovde, agizBilezik, altDudak, ustAgiz, icDuvar]);

  // 2. İki ahşap çıkrık dikmesi + üst kiriş + payandalar + çıkrık merdanesi ve kolu
  const solDikme = new THREE.BoxGeometry(0.11, 1.18, 0.11);
  solDikme.translate(-0.56, 1.40, 0);
  const sagDikme = new THREE.BoxGeometry(0.11, 1.18, 0.11);
  sagDikme.translate(0.56, 1.40, 0);
  const ustKiris = new THREE.BoxGeometry(1.40, 0.12, 0.15);
  ustKiris.translate(0, 2.01, 0);
  const solPayanda = new THREE.BoxGeometry(0.24, 0.07, 0.08);
  solPayanda.rotateZ(Math.PI / 4);
  solPayanda.translate(-0.44, 1.86, 0);
  const sagPayanda = new THREE.BoxGeometry(0.24, 0.07, 0.08);
  sagPayanda.rotateZ(-Math.PI / 4);
  sagPayanda.translate(0.44, 1.86, 0);
  const merdane = new THREE.CylinderGeometry(0.085, 0.085, 1.02, 12);
  merdane.rotateZ(Math.PI / 2);
  merdane.translate(0, 1.54, 0);
  const cikrikKol = new THREE.BoxGeometry(0.045, 0.27, 0.045);
  cikrikKol.translate(0.64, 1.43, 0);
  const cikrikSap = new THREE.CylinderGeometry(0.024, 0.024, 0.17, 8);
  cikrikSap.rotateZ(Math.PI / 2);
  cikrikSap.translate(0.71, 1.31, 0);
  const ahsapGeo = geometrileriBirlestir(THREE, [
    solDikme, sagDikme, ustKiris, solPayanda, sagPayanda, merdane, cikrikKol, cikrikSap,
  ]);

  // 3. Bilezik içi koyu su aynası (yamaç zemininin kuyu içinden görünmesini önler)
  const suGeo = new THREE.CircleGeometry(0.465, 18);
  suGeo.rotateX(-Math.PI / 2);
  suGeo.translate(0, 0.54, 0);

  return { tasGeo, ahsapGeo, suGeo };
}

function rastgele(tohum) {
  let s = tohum >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const oku = async (yol, tur) => {
  const y = await fetch(yol);
  if (!y.ok) throw new Error(`${yol}: ${y.status}`);
  return y[tur]();
};

export async function yeniGorunumeCevir(ctx) {
  const { THREE, gltf, solvedData, camera, controls, sun, renderer, sky, seciliNesneler, cozunurluk } = ctx;
  const [katalog, tampon, yer] = await Promise.all([oku(KATALOG, "json"), oku(VERI, "arrayBuffer"), oku(YERLESIM, "json")]);
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  // ---- malzemeler ----
  const liste = katalog.malzemeler.map((m) => ({ ...m }));
  const ekle = (ad, tur, renk, puruz, kir = 0, olcek = 0) => liste.push({ ad, tur, renk, olcek, kir, puruz, metal: 0 }) - 1;
  const malToprak = ekle("Toprak", TOPRAK, [1, 1, 1], 0.95);
  const malSokak = ekle("Sokak", SOKAK, [1, 1, 1], 0.96, 0, 0);
  const malAnaSokak = ekle("Ana toprak yol", SOKAK, [1, 1, 1], 0.96, 0, 1);
  const bul = (ad) => liste.findIndex((m) => m.ad === ad);
  ekle("Çıplak toprak", 0, [0.27, 0.185, 0.105], 0.97); // meydan ve at pazarı zemini

  const uyduUrl = new URL("./uskudar_uydu.jpg", import.meta.url).href;
  const uyduDoku = new THREE.TextureLoader().load(uyduUrl, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  });
  uyduDoku.colorSpace = THREE.SRGBColorSpace;
  uyduDoku.wrapS = uyduDoku.wrapT = THREE.ClampToEdgeWrapping;
  let haritaAcik = false;
  let haritaHedef = 0;

  const ortak = {
    uRenk: { value: liste.map((m) => new THREE.Vector4(...m.renk, m.puruz)) },
    uTur: { value: liste.map((m) => new THREE.Vector4(m.tur, m.olcek, m.kir, m.metal)) },
    uGercekHarita: { value: uyduDoku },
    uHaritaKarisim: { value: 0.0 },
  };
  const malDuvar = malzemeYap(THREE, ortak, "M_Gravur_Badana_1"); // ad: miniature_style.js katman boyası bu adı arar
  const malGenel = malzemeYap(THREE, ortak, "M_Yeni_Genel");
  // kiremit malzeme numaraları: dolgu evlerinde (aSoluk=1) bu yüzeyler soluk, güneşte ağarmış kiremit tonuna boyanır
  ortak.kiremitler = liste.map((m, i) => (/kiremit/i.test(m.ad) ? i : -1)).filter((i) => i >= 0);
  const G = geometrileriOku(THREE, katalog, tampon);

  const eskiyiSil = (dugum) => { for (const c of [...dugum.children]) dugum.remove(c); };
  // GLTF düğümü tek parçaysa mesh'in kendisidir: yerine aynı adlı ve konumlu grup konur.
  const grupla = (dugum) => {
    const g = new THREE.Group();
    g.name = dugum.name; g.position.copy(dugum.position); g.quaternion.copy(dugum.quaternion); g.scale.copy(dugum.scale);
    const ebeveyn = dugum.parent;
    ebeveyn.remove(dugum); eskiyiSil(dugum); ebeveyn.add(g);
    return g;
  };
  const parca = (geo, konum = [0, 0, 0], don = 0, olcek = 1) => {
    const m = new THREE.Mesh(geo, malGenel);
    m.position.set(...konum); m.rotation.y = don; Array.isArray(olcek) ? m.scale.set(...olcek) : m.scale.setScalar(olcek);
    return m;
  };
  const dugumler = new Map();
  for (const c of [...root.children]) dugumler.set(c.name, c);

  // ---- sicil evleri: aynı kimlik, aynı yer (fevkânî / has_upper_floor === true olan 34 ev mutlaka 2 katlı/cumbalı IKI_KAT şablonundan seçilir) ----
  const parselHaritasi = new Map((solvedData?.parcels || []).map((p) => [p.id, p]));
  const evler = [];
  let fevkaniSayisi = 0;
  const enYakinTip = (tablo, w, d, r, atla) => {
    const s = Object.entries(tablo).filter(([k]) => !atla.includes(k)).map(([k, [tw, td]]) => [k, Math.abs(w / tw - 1) + Math.abs(d / td - 1) + r() * 0.16]).sort((a, b) => a[1] - b[1]);
    return s[0][0];
  };
  const tipSec = (e, r) => {
    if (e.dukkan) return [r() < 0.5 ? "dukkan" : "dukkan2", 6.8, 5.8];
    const t = e.konak ? "k1" : e.kat >= 2 ? enYakinTip(IKI_KAT, e.w, e.d, r, ["k1"]) : enYakinTip(TEK_KAT, e.w, e.d, r, e.ek ? [] : ["t6", "t7"]);
    return [t, ...(TEK_KAT[t] || IKI_KAT[t])];
  };
  yer.sicil.forEach((e, i) => {
    const eski = dugumler.get(e.id);
    if (!eski) return;
    const parsel = parselHaritasi.get(e.id);
    const fevkaniMi = Boolean(parsel?.has_upper_floor);
    if (fevkaniMi) fevkaniSayisi++;
    const evBilgi = fevkaniMi
      ? { ...e, kat: Math.max(2, e.kat || 2), dukkan: false, alcak: false }
      : e;
    const g = grupla(eski);
    const [tip, tw, td] = tipSec(evBilgi, rastgele(1550 + i * 97));
    g.position.set(e.x, e.z, -e.y); g.rotation.set(0, e.rot, 0); g.scale.set(e.w / tw, evBilgi.alcak ? 0.7 : 1, e.d / td);
    const duvar = new THREE.Mesh(G[`${tip}_3`].duvar, malDuvar), diger = new THREE.Mesh(G[`${tip}_3`].diger, malGenel);
    duvar.name = `${e.id}_duvar`; diger.name = `${e.id}_diger`;
    g.add(duvar, diger);
    g.updateMatrixWorld(true);
    const ev = { x: e.x, z: -e.y, y: e.z, tip, duvar, diger, lod: 3, m: g.matrixWorld.clone(), toplu: false, secili: false };
    // Boyanmamış ve seçilmemiş evi örnekli çizim gösterir; mesh yalnız tıklama için durur (çizim çağrısı azalır).
    for (const o of [duvar, diger]) {
      const asil = o.layers.test.bind(o.layers);
      o.layers.test = (k) => (ev.toplu && !ev.secili && k === camera.layers ? false : asil(k));
    }
    evler.push(ev);
  });

  // ---- anıtlar ----
  const anit = (ad, fn) => { const d = dugumler.get(ad); if (d) fn(grupla(d)); };
  anit("ANCHOR_MIHRIMAH", (g) => g.add(parca(G.mihrimah_1.tum)));
  const mescit = (o) => (g) => g.add(parca(G.mescit_1.tum, [0, 0.1, 0], Math.PI / 2, o), parca(G.minare_1.tum, [6.6 * o, -3.0 * o, 3.6 * o], Math.PI / 2, 0.62 * o));
  for (const ad of ["ANCHOR_SELMAN_AGA", "ANCHOR_GULFEM", "ANCHOR_GEREDE"]) anit(ad, mescit(1));
  anit("ANCHOR_RUM_MEHMED", mescit(1.45));
  anit("ANCHOR_HAMAM", (g) => g.add(parca(G.hamam_1.tum)));

  // ---- zemin ve yollar ----
  const sabit = (ad, mal, isim, haritaZemin = false) => { const d = dugumler.get(ad); d?.traverse((o) => { if (o.isMesh) o.material = malzemeYap(THREE, ortak, isim, mal, haritaZemin); }); return d; };
  const arazi = sabit("ENV_USKUDAR_TERRAIN", malToprak, "M_Yeni_Toprak", true);
  const cimen = sabit("ENV_YAMAC_CIMEN", bul("Çayır"), "M_Yeni_Cayir", true);
  sabit("ENV_TARIK_I_AM_ROADS", malAnaSokak, "M_Yeni_AnaSokak");
  const meydan = sabit("ENV_MEYDAN_KALDIRIM", bul("Taş döşeme"), "M_Yeni_Kaldirim");
  const hazire = sabit("ENV_HAZIRE_ZEMIN", bul("Çayır"), "M_Yeni_Cayir");
  sabit("ENV_HAZIRE_DUVAR", bul("Moloz taş"), "M_Yeni_Duvar");
  // iskele güvertesi GLB'den gelir (kıyıya dik, rıhtıma bitişik)
  const iskele = sabit("ANCHOR_ISKELE", bul("Ahşap"), "M_Yeni_Iskele");
  sabit("ENV_ARA_SOKAKLAR", malSokak, "M_Yeni_Sokak");
  sabit("ENV_TARIK_I_HAS_CIKMAZLAR", malSokak, "M_Yeni_Sokak");
  const rihtim = sabit("ENV_TAS_RIHTIM", bul("Rıhtım"), "M_Yeni_Rihtim");
  sabit("ENV_HAZIRE_SAHIDELERI", bul("Mermer"), "M_Yeni_Mermer");
  // Ma'mûre, çarşı ve mescit yapıları (MAMURE_*, CARSI_*, MESCIT_*): GLB malzeme adı -> katalog malzemesi
  const MAMURE_MAL = [["Rihtim", "Moloz taş"], ["Ahsap", "Kaplama tahtası"], ["Kiremit", "Kiremit"], ["Kursun", "Kurşun"], ["Dograma", "Koyu ahşap"], ["Kufeki", "Küfeki"], ["Toprak", "Çıplak toprak"], ["Badana", "Sıva"]];
  const mamureMal = new Map();
  for (const [ad, d] of dugumler) if (/^(MAMURE|CARSI|MESCIT)_/.test(ad)) d.traverse((o) => {
    if (!o.isMesh) return;
    const i = bul(MAMURE_MAL.find(([k]) => o.material.name.includes(k))?.[1]);
    if (i < 0) return;
    if (!mamureMal.has(i)) mamureMal.set(i, malzemeYap(THREE, ortak, "M_Yeni_Mamure", i));
    o.material = mamureMal.get(i);
  });
  const zeminler = [arazi, cimen, meydan, rihtim].filter(Boolean);
  // yollar GLB'de gömülü; güncel güzergâh solvedData'dan kurulur
  yollariYenidenKur(THREE, dugumler, solvedData.roads || []);
  const isin = new THREE.Raycaster();
  const asagi = new THREE.Vector3(0, -1, 0);
  const yukseklik = (x, z) => { isin.set(new THREE.Vector3(x, 400, z), asagi); const v = isin.intersectObjects(zeminler, true)[0]; return v ? v.point.y : null; };

  // ---- kayıklar: düğüm yerinde kalır (sallanma canlandırması sürer) ----
  let kn = 0;
  for (const [ad, d] of dugumler) {
    if (!ad.startsWith("ENV_KAYIK_")) continue;
    const kutu = new THREE.Box3().setFromObject(d), g = grupla(d), buyuk = kn % 5 === 2;
    const boy = Math.max(6.5, Math.min(11, kutu.max.distanceTo(kutu.min) * 0.9));
    const m = parca(G[buyuk ? "pazarkayigi_1" : "kayik_1"].tum, [0, 0, 0], 0, boy / (buyuk ? 11 : 9));
    m.name = ad; g.name = `${ad}_G`; g.add(m); kn++;
  }

  // ---- örnekli nesneler: dolgu evleri, avlular, ağaçlar, insanlar ----
  const ornekler = {}; // tür -> [{x,y,z,m,yil,vekil}]
  const gecici = new THREE.Object3D();
  const koy = (tur, x, y, z, don, sx, sy, sz, yil = 0, soluk = 0) => {
    gecici.position.set(x, y, z); gecici.rotation.set(0, don, 0); gecici.scale.set(sx, sy, sz); gecici.updateMatrix();
    (ornekler[tur] ||= []).push({ x, y, z, m: gecici.matrix.clone(), yil, soluk });
  };
  const r = rastgele(16);
  const dolu = new Set();
  const isaretle = (x, z, cap) => { for (let i = -cap; i <= cap; i += 4) for (let j = -cap; j <= cap; j += 4) dolu.add(`${Math.floor((x + i) / 4)},${Math.floor((z + j) / 4)}`); };
  yer.sicil.forEach((e) => isaretle(e.x, -e.y, 7));
  isaretle(-187, 453, 14); // Hamza Fakih Mescidi yeri açık kalsın
  const AVLULU = new Set(["USK084_1175", "USK084_100", "USK084_483", "USK084_610", "USK026_394", "USK026_355", "USK084_899", "USK026_629"]);
  yer.sicil.forEach((e) => { if (AVLULU.has(e.id)) isaretle(e.x, -e.y, 14); });
  for (const a of solvedData.anchors) isaretle(a.x, -a.y, 26);
  for (const a of [...(solvedData.meta?.mamure?.yapilar || []), ...(solvedData.meta?.carsi?.yapilar || [])]) isaretle(a.x, -a.y, Math.ceil(Math.max(a.w, a.d) / 2) + 3); // ağaç bitmesin
  for (const y of solvedData.roads || []) for (let i = 1; i < y.points.length; i++) {
    const [ax, ay] = y.points[i - 1], [bx, by] = y.points[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 3) || 1;
    for (let k = 0; k <= n; k++) isaretle(ax + ((bx - ax) * k) / n, -(ay + ((by - ay) * k) / n), 4);
  }
  const yilSayisi = new Map();
  yer.dolgu.forEach((e, i) => {
    const [tip, tw, td] = tipSec(e, rastgele(7 + i * 31));
    const X = e.x, Z = -e.y, s = Math.sin(e.rot), c = Math.cos(e.rot);
    koy(tip, X, e.z, Z, e.rot, e.w / tw, e.ek ? 0.86 : 1, e.d / td, e.yil, e.kayitli ? 0 : 1);
    isaretle(X, Z, 6);
    yilSayisi.set(e.yil, (yilSayisi.get(e.yil) || 0) + 1);
    if (e.avlu > 0) {
      const g = e.d / 2, ax = X - s * g, az = Z - c * g;
      koy("avlu", ax, e.z, az, e.rot, e.w / 7.2, 1, e.avlu / 3.4, e.yil);
      const o = g + e.avlu / 2;
      if (e.agac) koy(r() < 0.5 ? "agac1" : "agac2", X - s * o, e.z - 0.1, Z - c * o, r() * 6.28, 0.62, 0.62 + r() * 0.25, 0.62, e.yil);
      else koy("cali", X - s * o, e.z, Z - c * o, r() * 6.28, 1.1, 1, 1.1, e.yil);
    }
  });

  // ---- has_well === true olan 78 sicil evinin avlusuna kalıcı 3B Küfeki taş kuyu + ahşap çıkrık (InstancedMesh) ----
  const tumYapiKutulari = [
    ...yer.sicil.map((b) => ({ id: b.id, x: b.x, z: -b.y, hw: b.w * 0.5 + 0.65, hd: b.d * 0.5 + 0.65, rot: b.rot })),
    ...yer.dolgu.map((b) => ({ id: b.id, x: b.x, z: -b.y, hw: b.w * 0.5 + 0.55, hd: b.d * 0.5 + 0.55, rot: b.rot })),
  ];
  const yolParcalari = [];
  for (const yol of solvedData.roads || []) {
    const pts = yol.points || [];
    const yariGen = (yol.width || 3.5) * 0.5 + 0.55;
    for (let i = 1; i < pts.length; i++) {
      yolParcalari.push([pts[i - 1][0], -pts[i - 1][1], pts[i][0], -pts[i][1], yariGen * yariGen]);
    }
  }
  const binaIcindeMi = (px, pz, kendiId) => {
    for (const b of tumYapiKutulari) {
      if (b.id === kendiId) continue;
      const dx = px - b.x, dz = pz - b.z;
      if (dx * dx + dz * dz > 180) continue;
      const sr = Math.sin(b.rot), cr = Math.cos(b.rot);
      const lx = dx * cr - dz * sr, lz = dx * sr + dz * cr;
      if (Math.abs(lx) < b.hw && Math.abs(lz) < b.hd) return true;
    }
    return false;
  };
  const yolUstundeMi = (px, pz) => {
    for (const [ax, az, bx, bz, r2] of yolParcalari) {
      const vx = bx - ax, vz = bz - az;
      const L2 = vx * vx + vz * vz || 1e-6;
      const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L2));
      const qx = ax + t * vx, qz = az + t * vz;
      if ((px - qx) * (px - qx) + (pz - qz) * (pz - qz) < r2) return true;
    }
    return false;
  };
  const kuyuMatrisleri = [];
  const kuyuGecici = new THREE.Object3D();
  yer.sicil.forEach((e, idx) => {
    const parsel = parselHaritasi.get(e.id);
    if (parsel?.has_well !== true) return;
    const X = e.x, Z = -e.y, sr = Math.sin(e.rot), cr = Math.cos(e.rot);
    // Evin merkezi (X,Z) içinden duvar dışına (~3.2m+ avlu yönü -sin(rot), -cos(rot)) taşmadan avlu kenarına oturt
    const avluMesafe = Math.max(3.2, e.d * 0.5 + 1.25);
    const yanMesafe = Math.max(3.2, e.w * 0.5 + 1.15);
    const adaylar = [
      [0, -avluMesafe],
      [1.3, -avluMesafe],
      [-1.3, -avluMesafe],
      [yanMesafe, -1.2],
      [-yanMesafe, -1.2],
      [yanMesafe, 0],
      [-yanMesafe, 0],
    ];
    let wx = X - sr * avluMesafe;
    let wz = Z - cr * avluMesafe;
    for (const [lx, lz] of adaylar) {
      const px = X + cr * lx + sr * lz;
      const pz = Z - sr * lx + cr * lz;
      if (!binaIcindeMi(px, pz, e.id) && !yolUstundeMi(px, pz)) {
        wx = px;
        wz = pz;
        break;
      }
    }
    const yZem = yukseklik(wx, wz);
    const wy = yZem !== null ? yZem : e.z;
    kuyuGecici.position.set(wx, wy, wz);
    kuyuGecici.rotation.set(0, e.rot + ((idx % 5) - 2) * 0.22, 0);
    kuyuGecici.scale.setScalar(1);
    kuyuGecici.updateMatrix();
    kuyuMatrisleri.push(kuyuGecici.matrix.clone());
    isaretle(wx, wz, 3); // kuyu üstünde rastgele ağaç/çalı bitmesin
  });
  if (kuyuMatrisleri.length > 0) {
    const { tasGeo, ahsapGeo, suGeo } = kuyuGeometrisiKur(THREE);
    const malKuyuTas = malzemeYap(THREE, ortak, "M_Yeni_KuyuTas", bul("Küfeki"));
    const malKuyuAhsap = malzemeYap(THREE, ortak, "M_Yeni_KuyuAhsap", bul("Koyu ahşap"));
    const malKuyuSu = new THREE.MeshStandardMaterial({
      name: "M_Yeni_KuyuSu",
      color: 0x0b2530,
      roughness: 0.18,
      metalness: 0.1,
    });
    const kuyuGrubu = new THREE.Group();
    kuyuGrubu.name = "YENI_TAS_KUYULAR";
    const kuyuParcalari = [
      ["YENI_KUYU_TAS", tasGeo, malKuyuTas, true],
      ["YENI_KUYU_AHSAP", ahsapGeo, malKuyuAhsap, true],
      ["YENI_KUYU_SU", suGeo, malKuyuSu, false],
    ];
    for (const [ad, geo, mal, golgeAt] of kuyuParcalari) {
      const im = new THREE.InstancedMesh(geo, mal, kuyuMatrisleri.length);
      im.name = ad;
      im.castShadow = golgeAt;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.raycast = () => {};
      for (let i = 0; i < kuyuMatrisleri.length; i++) im.setMatrixAt(i, kuyuMatrisleri[i]);
      im.instanceMatrix.needsUpdate = true;
      kuyuGrubu.add(im);
    }
    root.add(kuyuGrubu);
  }
  // eski ağaçların yerleri
  const v = new THREE.Vector3();
  for (const [ad, d] of dugumler) {
    if (ad.startsWith("ENV_SELVILER")) {
      const im = [];
      d.traverse((o) => { if (o.isInstancedMesh) im.push(o); });
      if (im.length) {
        let boy = 0;
        for (const o of im) { o.geometry.computeBoundingBox(); boy = Math.max(boy, o.geometry.boundingBox.max.y); }
        const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
        for (let i = 0; i < im[0].count; i++) {
          im[0].getMatrixAt(i, m); m.premultiply(im[0].matrixWorld).decompose(p, q, s);
          const h = (boy * s.y) / 12;
          koy(i % 2 ? "selvi1" : "selvi2", p.x, p.y - 0.1, p.z, r() * 6.28, h * 1.05, i % 2 ? h : h * 0.86, h * 1.05);
        }
      }
      root.remove(d);
    } else if (ad.startsWith("ENV_CINARLAR")) {
      const kume = new Map();
      d.traverse((o) => {
        if (!o.isMesh || !/Govde/.test(o.material.name)) return;
        const k = o.geometry.attributes.position;
        for (let i = 0; i < k.count; i++) {
          v.fromBufferAttribute(k, i).applyMatrix4(o.matrixWorld);
          let a = null;
          for (const [, t] of kume) if (Math.hypot(t.x - v.x, t.z - v.z) < 7) { a = t; break; }
          if (!a) kume.set(kume.size, { x: v.x, y: v.y, z: v.z }); else if (v.y < a.y) { a.x = v.x; a.y = v.y; a.z = v.z; }
        }
      });
      for (const [i, t] of kume) { const o = 0.85 + r() * 0.5; koy(["agac1", "agac2", "agac3"][i % 3], t.x, t.y - 0.1, t.z, r() * 6.28, o, o, o); isaretle(t.x, t.z, 3); }
      root.remove(d);
    } else if (ad.startsWith("FILL_BLOK_") || ad === "ENV_ISKELE_TENTE_CESME") root.remove(d);
  }
  // boş yamaçlara ağaç ve çalı
  const doluMu = (x, z, cap = 0) => { for (let i = -cap; i <= cap; i += 4) for (let j = -cap; j <= cap; j += 4) if (dolu.has(`${Math.floor((x + i) / 4)},${Math.floor((z + j) / 4)}`)) return true; return false; };
  const sertZemin = [meydan, rihtim, hazire].filter(Boolean);
  const sertMi = (x, z) => { isin.set(new THREE.Vector3(x, 400, z), asagi); return isin.intersectObjects(sertZemin, true).length > 0; };
  for (let i = 0, n = 0; i < 2600 && n < 620; i++) {
    const x = -600 + r() * 1500, z = -130 + r() * 1100;
    if (doluMu(x, z)) continue;
    const y = yukseklik(x, z);
    if (y === null || y < 2.2 || sertMi(x, z)) continue;
    const o = 0.6 + r() * 0.65;
    koy(r() < 0.45 ? "cali" : ["agac1", "agac2", "agac3"][n % 3], x, y - 0.15, z, r() * 6.28, o, o * (0.85 + r() * 0.3), o); n++;
  }
  // iskele meydanı: tezgâhlar, çeşme, yükler, insanlar, büyük çınar
  const duragan = new THREE.Group();
  duragan.name = "ENV_ISKELE_MEYDANI";
  const zem = (x, z) => yukseklik(x, z) ?? 1.6;
  const capa = (id) => solvedData.anchors.find((a) => a.id === id);
  const isk = capa("ANCHOR_ISKELE"), mih = capa("ANCHOR_MIHRIMAH");
  const ileri = Math.atan2(isk.y - mih.y, mih.x - isk.x);
  yer.tente.slice(0, 2).forEach(([x, y], i) => duragan.add(parca(G.tezgah_1.tum, [x, zem(x, -y), -y], ileri - Math.PI / 2 + i * 0.08)));
  const [cx, cy] = yer.tente[2];
  duragan.add(parca(G.cesme_1.tum, [cx, zem(cx, -cy), -cy], ileri));
  // boş yer: istenen noktaya en yakın; yol, ev ve cami üstü olmayan kara
  const bosYer = (x, z, cap) => {
    for (let uz = 0; uz < 40; uz += 3) for (let a = 0; a < 6.28; a += 0.5) {
      const px = x + Math.cos(a) * uz, pz = z + Math.sin(a) * uz, y = yukseklik(px, pz);
      if (y !== null && y >= 1 && !doluMu(px, pz, cap)) return [px, y, pz];
    }
    return null;
  };
  const cinar = bosYer(isk.x + 37, -isk.y + 34, 4);
  if (cinar) { duragan.add(parca(G.cinar_1.tum, cinar, 0.6, 0.72)); isaretle(cinar[0], cinar[2], 4); }
  for (const [dx, dz, d, k] of [[25, -23, 0.4, 0], [31, 5, 1.9, 1], [18, 1, 0.2, 1], [47, -27, 2.4, 0]]) {
    const yerim = bosYer(isk.x + dx, -isk.y + dz, 0);
    if (yerim) duragan.add(parca(G[`yuk${k}_1`].tum, yerim, d));
  }
  for (let i = 0, n = 0; i < 300 && n < 46; i++) {
    const x = isk.x + 12 + r() * 52, z = -isk.y - 40 + r() * 62, y = yukseklik(x, z);
    if (y === null || y < 1 || doluMu(x, z)) continue;
    koy(`insan${n % 6}`, x, y, z, r() * 6.28, 1, 0.94 + r() * 0.1, 1); n++;
  }
  // güvertedeki insanlar: GLB iskelesinin üstüne ışınla oturtulur
  if (iskele) {
    iskele.updateMatrixWorld(true);
    const kutu = new THREE.Box3().setFromObject(iskele);
    for (let i = 0, n = 0; i < 200 && n < 7; i++) {
      const x = kutu.min.x + r() * (kutu.max.x - kutu.min.x), z = kutu.min.z + r() * (kutu.max.z - kutu.min.z);
      isin.set(new THREE.Vector3(x, 400, z), asagi);
      const vurus = isin.intersectObject(iskele, true)[0];
      if (!vurus || vurus.point.y > 2.5) continue;
      koy(`insan${n % 6}`, x, vurus.point.y, z, r() * 6.28, 1, 1, 1); n++;
    }
  }
  root.add(duragan);

  // yıl kaydırıcısı bu vekil düğümlerin görünürlüğünü değiştirir
  const vekiller = new Map();
  for (const [yil, n] of yilSayisi) { const o = new THREE.Object3D(); o.name = `FILL_BLOK_${yil}_C01_N${String(n).padStart(4, "0")}`; vekiller.set(yil, o); root.add(o); }

  const ornekMesh = {};
  const sahne = new THREE.Group();
  sahne.name = "YENI_ORNEKLER";
  const evSayisi = {};
  for (const e of evler) { evSayisi[e.tip] = (evSayisi[e.tip] || 0) + 1; ornekler[e.tip] ||= []; }
  for (const [tur, dizi] of Object.entries(ornekler)) for (let l = 1; l <= 3; l++) {
    const p = G[`${tur}_${l}`];
    if (!p) continue;
    const m = new THREE.InstancedMesh(p.tum, malGenel, dizi.length + (evSayisi[tur] || 0));
    if (TEK_KAT[tur] || IKI_KAT[tur] || tur.startsWith("dukkan")) {
      p.tum.setAttribute("aSoluk", new THREE.InstancedBufferAttribute(new Float32Array(dizi.length + (evSayisi[tur] || 0)), 1).setUsage(THREE.DynamicDrawUsage));
    }
    m.name = `YENI_${tur}_${l}`; m.frustumCulled = false; m.count = 0; m.raycast = () => {}; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ornekMesh[`${tur}_${l}`] = m; sahne.add(m);
  }
  root.add(sahne);

  // ---- uzaklığa göre ayrıntı; yavaş bilgisayarda sınırlar kendiliğinden daralır ----
  let kalite = 1, sonX = 1e9, sonY = 0, sonZ = 0, sonGorunur = "", sure = 0, kare = 0, onceki = 0, golge = true, canlanma = 0, evDurumu = -1;
  const golgeHedef = new THREE.Vector3(1e9, 0, 0), golgeYon = new THREE.Vector3();
  const seviye = (o, k) => { const dx = o.x - camera.position.x, dy = o.y - camera.position.y, dz = o.z - camera.position.z, d = Math.hypot(dx, dy, dz); return d < 34 * k ? 1 : d < 150 * k ? 2 : 3; };
  function ayrintiyiYenile(zorla) {
    const c = camera.position, gorunur = [...vekiller.values()].map((o) => (o.visible ? 1 : 0)).join("");
    if (!zorla && gorunur === sonGorunur && Math.hypot(c.x - sonX, c.y - sonY, c.z - sonZ) < 5) return;
    if (gorunur !== sonGorunur || zorla) golge = true;
    sonX = c.x; sonY = c.y; sonZ = c.z; sonGorunur = gorunur;
    for (const e of evler) {
      const l = seviye(e, kalite);
      if (l !== e.lod) { e.lod = l; const p = G[`${e.tip}_${l}`]; e.duvar.geometry = p.duvar; e.diger.geometry = p.diger; }
    }
    for (const [tur, dizi] of Object.entries(ornekler)) {
      const m = [0, 1, 2, 3].map((l) => ornekMesh[`${tur}_${l}`]), n = [0, 0, 0, 0], insan = tur.startsWith("insan");
      for (const o of dizi) {
        if (o.yil && !vekiller.get(o.yil).visible) continue;
        const l = seviye(o, kalite);
        if (insan && l === 3 && !m[3]) { m[2]?.setMatrixAt(n[2]++, o.m); continue; }
        m[l].geometry.attributes.aSoluk?.array.fill(o.soluk, n[l], n[l] + 1);
        m[l].setMatrixAt(n[l]++, o.m);
      }
      for (const e of evler) if (e.toplu && e.tip === tur) { m[e.lod].geometry.attributes.aSoluk?.array.fill(0, n[e.lod], n[e.lod] + 1); m[e.lod].setMatrixAt(n[e.lod]++, e.m); }
      for (let l = 1; l <= 3; l++) if (m[l]) { m[l].count = n[l]; m[l].visible = n[l] > 0; m[l].instanceMatrix.needsUpdate = true; const a = m[l].geometry.attributes.aSoluk; if (a) a.needsUpdate = true; }
    }
  }
  const zaman = { value: 0 };
  function dongu(ms) {
    requestAnimationFrame(dongu);
    const dtMs = onceki && ms - onceki < 1000 ? Math.max(0, ms - onceki) : 16;
    zaman.value = ms * 0.001;
    if (ortak.uHaritaKarisim.value !== haritaHedef) {
      const fark = haritaHedef - ortak.uHaritaKarisim.value;
      const adim = (dtMs / 260) * Math.sign(fark);
      ortak.uHaritaKarisim.value = Math.abs(adim) >= Math.abs(fark) ? haritaHedef : ortak.uHaritaKarisim.value + adim;
    }
    if (onceki && ms - onceki < 1000) { sure += ms - onceki; kare++; }
    onceki = ms;
    if (kare >= 90 || sure > 4000) {
      const ort = sure / kare; sure = kare = 0;
      const yeni = ort > 45 ? Math.max(0.5, kalite - 0.2) : ort < 20 ? Math.min(1, kalite + 0.1) : kalite;
      if (yeni !== kalite) { kalite = yeni; cozunurluk?.(kalite < 0.75 ? 1 : 1.5); ayrintiyiYenile(true); }
    }
    let acik = 0, degisti = false;
    const secili = new Set(seciliNesneler?.() || []);
    for (const e of evler) {
      const gorunur = e.duvar.visible;
      if (gorunur) acik++;
      const toplu = gorunur && e.duvar.material === malDuvar && e.diger.material === malGenel && e.duvar.scale.y === 1;
      if (toplu !== e.toplu) { e.toplu = toplu; degisti = true; }
      e.secili = secili.has(e.duvar) || secili.has(e.diger);
    }
    ayrintiyiYenile(degisti);
    if (acik !== evDurumu) { evDurumu = acik; canlanma = 60; } // yıl değişince evler yükselirken gölge de yenilenir
    // gölge haritası: yakında dar (keskin), uzakta geniş; şehir durağan olduğu için yalnız gerektiğinde çizilir
    const uz = camera.position.distanceTo(controls.target), yari = uz < 90 ? 95 : uz < 220 ? 190 : 380, k = sun.shadow.camera;
    if (k.right !== yari) { k.left = k.bottom = -yari; k.right = k.top = yari; k.updateProjectionMatrix(); golge = true; }
    const T = controls.target, y = sun.position.clone().sub(sun.target.position).normalize();
    if (golge || golgeHedef.distanceTo(T) > yari * 0.12 || golgeYon.distanceTo(y) > 0.002 || (canlanma > 0 && canlanma-- % 6 === 0)) {
      golge = false; golgeHedef.copy(T); golgeYon.copy(y); renderer.shadowMap.needsUpdate = true;
    }
  }

  return {
    // Ana yükleme bloğu deniz malzemesini kendisi atar; sonrasında yenisi konur.
    tamamla() {
      root.traverse((o) => {
        if (!o.isMesh || !(o.name || o.parent?.name || "").startsWith("ENV_BOSPHORUS_SEA")) return;
        const m = new THREE.MeshStandardMaterial({ color: 0x0c3f52, roughness: 0.16, metalness: 0 });
        m.name = "M_Yeni_Bogaz";
        m.onBeforeCompile = (s) => {
          s.uniforms.uZaman = zaman;
          s.vertexShader = `varying vec3 vDunya;\n${s.vertexShader}`.replace("#include <project_vertex>", "#include <project_vertex>\nvDunya = (modelMatrix * vec4(transformed, 1.)).xyz;");
          s.fragmentShader = `varying vec3 vDunya; uniform float uZaman;\n${GURULTU}
            float dalga(vec2 p, float fp){ float s = 0., l = 14., a = .42; for (int i = 0; i < 5; i++) { float w = clamp(l/(fp*3.) - .6, 0., 1.); if (w > 0.) { float n = yn(p/l*vec2(1.,1.7) + float(i)*13.7 + uZaman*vec2(.10,.06)*(1.+float(i)*.6)); s += a*w*(1. - abs(2.*n-1.)); } p = mat2(.8,-.6,.6,.8)*p; l *= .47; a *= .52; } return s; }
            ${s.fragmentShader}`
            .replace("#include <color_fragment>", "diffuseColor.rgb = mix(vec3(.010,.052,.078), vec3(.022,.105,.110), smoothstep(-60., 5., vDunya.x)) * (.85 + .3*yf(vDunya.xz*.02));")
            .replace("#include <normal_fragment_maps>", `{ float fp = max(length(dFdx(vDunya)), length(dFdy(vDunya))), e = max(.05, fp*.7), h0 = dalga(vDunya.xz, fp);
              vec2 g = vec2(dalga(vDunya.xz + vec2(e,0.), fp) - h0, dalga(vDunya.xz + vec2(0.,e), fp) - h0)/e; normal = normalize((viewMatrix * vec4(normalize(vec3(-g.x, 1.3, -g.y)), 0.)).xyz); }`);
        };
        o.material = m;
      });
      // gökyüzüne bulut
      const f = sky.material.fragmentShader;
      const hedef = "gl_FragColor = vec4( retColor, 1.0 );";
      if (f.includes(hedef)) {
        sky.material.fragmentShader = f.replace("void main() {", `${GURULTU}\nvoid main() {`).replace(hedef, `
          vec3 yon = normalize(vWorldPosition - cameraPosition);
          float gy = max(yon.y, 0.), gm = max(dot(yon, normalize(vSunDirection)), 0.);
          vec3 gok = mix(vec3(.52,.68,.90), vec3(.13,.29,.68), 1. - exp(-gy*3.6)) + vec3(1.,.75,.45)*(pow(gm, 8.)*.18 + pow(gm, 90.)*.5);
          retColor = mix(retColor*.7, gok, .8*smoothstep(.08, .35, vSunDirection.y));
          if (yon.y > .012) { vec2 q = yon.xz/(yon.y + .10)*1.15 + vec2(4.2,1.7); q += (yf(q*1.4) - .5)*.7; float k = yf(q)*.70 + yf(q*4.1+9.)*.19 + yf(q*13.+2.)*.11;
            float m = smoothstep(.52,.70,k)*smoothstep(.012,.16,yon.y), th = smoothstep(.55,.9,k); retColor = mix(retColor, mix(vec3(.93,.90,.86), vec3(.60,.65,.72), th*.8), m*.85); }
          ${hedef}`);
        sky.material.needsUpdate = true;
      }
      renderer.shadowMap.autoUpdate = false;
      ayrintiyiYenile(true);
      requestAnimationFrame(dongu);
    },
    haritaAyarla(acik) {
      haritaAcik = typeof acik === "boolean" ? acik : !haritaAcik;
      haritaHedef = haritaAcik ? 1.0 : 0.0;
      return haritaAcik;
    },
    haritaAcikMi: () => haritaAcik,
    haritaKarisim: () => ortak.uHaritaKarisim.value,
    durum: () => ({ kalite, sicil: evler.length, dolgu: yer.dolgu.length, kuyu: kuyuMatrisleri.length, fevkani: fevkaniSayisi, yakin: evler.filter((e) => e.lod === 1).length, gercekHarita: haritaAcik, haritaKarisim: ortak.uHaritaKarisim.value }),
  };
}
