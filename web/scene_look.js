const TAM_EKRAN_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RENK_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uWarmth;
  uniform float uContrast;
  uniform float uSaturation;
  uniform float uVignette;
  varying vec2 vUv;

  void main() {
    vec4 kaynak = texture2D(tDiffuse, vUv);
    vec3 renk = (kaynak.rgb - 0.5) * uContrast + 0.5;
    float parlaklik = dot(renk, vec3(0.2126, 0.7152, 0.0722));
    renk = mix(vec3(parlaklik), renk, uSaturation);
    // Sıcaklık çarpımsal: karanlık bölgelerde maviyi sıfıra itip çamur rengi üretmez.
    renk *= vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.35, 1.0 - uWarmth * 0.6);

    vec2 merkez = vUv - 0.5;
    float kenar = smoothstep(0.24, 0.76, length(merkez));
    renk *= 1.0 - kenar * uVignette;

    gl_FragColor = vec4(clamp(renk, 0.0, 1.0), kaynak.a);
  }
`;

// 1. aşama: klasik Kuwahara (en düşük varyanslı sektör), 6 px yarıçap, 2 px adım,
// ardından doygunluk artışı ve belirgin posterize. Düz boyalı renk alanları üretir.
const KUWAHARA_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uResolution;
  uniform float uPosterize;
  uniform float uPosterLevels;
  uniform float uSaturation;
  varying vec2 vUv;

  void main() {
    vec2 texel = 1.0 / uResolution;
    vec3 toplam[4];
    vec3 kareToplam[4];
    float adet[4];
    for (int i = 0; i < 4; i++) {
      toplam[i] = vec3(0.0);
      kareToplam[i] = vec3(0.0);
      adet[i] = 0.0;
    }

    // Dört çakışan çeyrek sektör; örnekler 2 piksel aralıklı (yarıçap 6 px).
    for (int y = -3; y <= 3; y++) {
      for (int x = -3; x <= 3; x++) {
        if (x * x + y * y > 9) continue;
        vec2 fark = vec2(float(x), float(y)) * 2.0;
        vec3 renk = texture2D(tDiffuse, vUv + fark * texel).rgb;
        vec3 kare = renk * renk;
        if (x <= 0 && y <= 0) { toplam[0] += renk; kareToplam[0] += kare; adet[0] += 1.0; }
        if (x >= 0 && y <= 0) { toplam[1] += renk; kareToplam[1] += kare; adet[1] += 1.0; }
        if (x <= 0 && y >= 0) { toplam[2] += renk; kareToplam[2] += kare; adet[2] += 1.0; }
        if (x >= 0 && y >= 0) { toplam[3] += renk; kareToplam[3] += kare; adet[3] += 1.0; }
      }
    }

    // En düşük varyanslı sektörün ortalaması seçilir: kenarlar keskin, yüzeyler düz kalır.
    vec3 boyali = toplam[0] / adet[0];
    float enKucuk = 1e9;
    for (int i = 0; i < 4; i++) {
      vec3 ortalama = toplam[i] / adet[i];
      vec3 varyans = max(kareToplam[i] / adet[i] - ortalama * ortalama, vec3(0.0));
      float v = varyans.r + varyans.g + varyans.b;
      if (v < enKucuk) {
        enKucuk = v;
        boyali = ortalama;
      }
    }

    // Minyatür boyası: doygun, sınırlı palet.
    float l = dot(boyali, vec3(0.2126, 0.7152, 0.0722));
    boyali = clamp(mix(vec3(l), boyali, uSaturation), 0.0, 1.0);
    vec3 duzlemli = floor(boyali * uPosterLevels + 0.5) / uPosterLevels;
    boyali = mix(boyali, duzlemli, uPosterize);

    // Alfa kanalı: posterize ÖNCESİ yumuşatılmış parlaklık. Mürekkep aşaması kenarı
    // bundan bulur; böylece posterize basamakları ve doku gürültüsü çizgi üretmez.
    gl_FragColor = vec4(boyali, l);
  }
`;

// 2. aşama: Kuwahara'nın yumuşattığı parlaklık üzerinde Sobel ile koyu kahve mürekkep çizgisi
// ve prosedürel fildişi kâğıt dokusu.
const MUREKKEP_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uResolution;
  uniform float uEdgeThreshold;
  uniform float uInkWidth;
  uniform float uInkStrength;
  uniform float uPaperStrength;
  varying vec2 vUv;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float pl(vec2 ofset) {
    return texture2D(tDiffuse, vUv + ofset).a;
  }

  void main() {
    vec2 d = uInkWidth / uResolution;
    vec3 merkez = texture2D(tDiffuse, vUv).rgb;

    // Kuwahara'nın yumuşattığı parlaklık (alfa) üzerinde Sobel.
    float solUst = pl(vec2(-d.x, d.y));
    float ust = pl(vec2(0.0, d.y));
    float sagUst = pl(vec2(d.x, d.y));
    float sol = pl(vec2(-d.x, 0.0));
    float sag = pl(vec2(d.x, 0.0));
    float solAlt = pl(vec2(-d.x, -d.y));
    float alt = pl(vec2(0.0, -d.y));
    float sagAlt = pl(vec2(d.x, -d.y));
    float gx = -solUst - 2.0 * sol - solAlt + sagUst + 2.0 * sag + sagAlt;
    float gy = -solAlt - 2.0 * alt - sagAlt + solUst + 2.0 * ust + sagUst;
    float sobel = length(vec2(gx, gy));
    float cizgi = smoothstep(uEdgeThreshold, uEdgeThreshold + 0.12, sobel);

    // Fildişi kâğıt: ince tane, yatay lifler ve hafif büyük ölçekli lekeler.
    vec2 p = gl_FragCoord.xy;
    float tane = hash21(floor(p));
    float lif = hash21(floor(p * vec2(0.015, 0.45)));
    float leke = hash21(floor(p * 0.02));
    float lifTonu = 0.92 + tane * 0.07 + lif * 0.05 + leke * 0.03;
    vec3 kagit = vec3(0.937, 0.890, 0.776) * lifTonu;
    vec3 renk = mix(merkez, merkez * kagit + kagit * 0.06, uPaperStrength);

    renk = mix(renk, vec3(0.231, 0.165, 0.102), cizgi * uInkStrength);
    gl_FragColor = vec4(clamp(renk, 0.0, 1.0), 1.0);
  }
`;

export function initSceneLook(ctx) {
  const {
    THREE,
    scene,
    renderer,
    camera,
    composer,
    renderPass,
    GTAOPass,
    ShaderPass,
    sky,
    sun,
    hemi,
    viewport,
    sunDir,
    sunOffset,
  } = ctx;
  // Gravür modeli kendi renkleriyle gelir: sıva/kubbe yeniden boyaması yalnız eski modelde yapılır.
  const gravurModeli = () => (typeof ctx.modelTuru === "function" ? ctx.modelTuru() : "eski") === "gravur";
  // Her çağrıda yeniden okunur: gravür yüklenemeyip eskiye düşülürse eski modelin anahtarı kullanılır.
  const modAnahtari = () => (gravurModeli() ? "uskudar_gorunum_modu_gravur" : "uskudar_gorunum_modu");
  const varsayilanMod = () => (gravurModeli() ? "ogleden_sonra" : "altin_saat");

  const baslangicGenislik = viewport.clientWidth || 1280;
  const baslangicYukseklik = viewport.clientHeight || 800;
  const mobilIsaretci = Boolean(
    window.matchMedia && window.matchMedia("(pointer: coarse)").matches
  );
  const baslangicCevreSiddeti =
    typeof scene.environmentIntensity === "number" ? scene.environmentIntensity : 0.28;

  function pikselBoyutu(w, h) {
    const oran = renderer.getPixelRatio();
    return [
      Math.max(1, Math.round(w * oran)),
      Math.max(1, Math.round(h * oran)),
    ];
  }

  const [pikselG, pikselY] = pikselBoyutu(baslangicGenislik, baslangicYukseklik);
  const gtaoPass = new GTAOPass(scene, camera, pikselG, pikselY);
  gtaoPass.blendIntensity = 0.85;
  gtaoPass.updateGtaoMaterial({
    radius: 4,
    distanceFallOff: 1,
    thickness: 2,
  });
  const renderIndex = composer.passes.indexOf(renderPass);
  composer.insertPass(gtaoPass, renderIndex >= 0 ? renderIndex + 1 : 0);

  const renkPass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uWarmth: { value: 0 },
      uContrast: { value: 1.05 },
      uSaturation: { value: 1 },
      uVignette: { value: 0.15 },
    },
    vertexShader: TAM_EKRAN_VERTEX,
    fragmentShader: RENK_FRAGMENT,
  });
  renkPass.name = "Sıcaklık ve renk derecelendirme";
  composer.addPass(renkPass);

  // Minyatür iki aşamalıdır: Kuwahara boyama, ardından mürekkep çizgisi ve kâğıt.
  const kuwaharaPass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uResolution: { value: new THREE.Vector2(pikselG, pikselY) },
      uPosterize: { value: 0.65 },
      uPosterLevels: { value: 6 },
      uSaturation: { value: 1.2 },
    },
    vertexShader: TAM_EKRAN_VERTEX,
    fragmentShader: KUWAHARA_FRAGMENT,
  });
  kuwaharaPass.name = "Minyatür Kuwahara boyama";
  kuwaharaPass.enabled = false;
  composer.addPass(kuwaharaPass);

  const murekkepPass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uResolution: { value: new THREE.Vector2(pikselG, pikselY) },
      uEdgeThreshold: { value: 0.14 },
      uInkWidth: { value: 1.75 },
      uInkStrength: { value: 0.85 },
      uPaperStrength: { value: 0.3 },
    },
    vertexShader: TAM_EKRAN_VERTEX,
    fragmentShader: MUREKKEP_FRAGMENT,
  });
  murekkepPass.name = "Minyatür mürekkep ve kâğıt";
  murekkepPass.enabled = false;
  composer.addPass(murekkepPass);

  // Sıva dokusunun (M_PlasterWarm/Ochre) ölçülmüş ortalama rengi ≈ sRGB(158,141,120).
  // Hedef tonlar bu ortalamaya bölünerek lineer çarpan elde edilir; böylece çarpan
  // 1'i aşabilir ve beyaz badana gerçekten beyaz, aşı boyası gerçekten turuncu görünür.
  const SIVA_DOKU_ORTALAMASI = new THREE.Color().setRGB(158 / 255, 141 / 255, 120 / 255, THREE.SRGBColorSpace);
  const sivaTonlari = [
    "#ebe5d6", // beyaz badana
    "#d4925a", // aşı boyası
    "#d39486", // pembe kireç
    "#a89478", // ahşap kahve-gri
    "#e6d3a8", // krem
  ];
  const sivaCarpanlari = sivaTonlari.map((ton) => {
    const hedef = new THREE.Color(ton);
    return new THREE.Color(
      hedef.r / SIVA_DOKU_ORTALAMASI.r,
      hedef.g / SIVA_DOKU_ORTALAMASI.g,
      hedef.b / SIVA_DOKU_ORTALAMASI.b
    );
  });

  // Zemin dokusu (M_UskudarHill) koyu zeytin ≈ sRGB(114,98,38). Hedef: sıcak açık
  // toprak / kuru ot ≈ sRGB(171,149,102). Mavi çarpanı abartılı yeşil-gri vermesin diye 3 ile sınırlı.
  const ZEMIN_DOKU_ORTALAMASI = new THREE.Color().setRGB(114 / 255, 98 / 255, 38 / 255, THREE.SRGBColorSpace);
  const ZEMIN_HEDEF = new THREE.Color("#ab9566");
  const zeminCarpani = new THREE.Color(
    Math.min(3, ZEMIN_HEDEF.r / ZEMIN_DOKU_ORTALAMASI.r),
    Math.min(3, ZEMIN_HEDEF.g / ZEMIN_DOKU_ORTALAMASI.g),
    Math.min(3, ZEMIN_HEDEF.b / ZEMIN_DOKU_ORTALAMASI.b)
  );

  const sivaKlonlari = new Map();
  const kursunKlonlari = new Map();
  const anitKursunKlonlari = new Map();
  const islenenMalzemeler = new Set();
  const kursunAdi = /dome|kubbe|kursun|lead|minare|minaret/i;
  const sivaAdi = /^(?:M_PlasterWarm|M_PlasterOchre)$/;
  let hazirKok = null;

  function kararliHash(metin) {
    let hash = 2166136261;
    for (let i = 0; i < metin.length; i++) {
      hash ^= metin.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  // GLB'de her sıva mesh'inin atası benzersiz bir KOMSU_xxxx düğümüdür (900 mesh, 900 ad);
  // mesh konumları hep (0,0,0) olduğu için konum yuvarlaması ayrım katmaz.
  function sivaAnahtari(mesh) {
    let ata = mesh.parent;
    while (ata && !ata.name) ata = ata.parent;
    return ata?.name || mesh.name || "uskudar";
  }

  function sivaSec(mesh, malzeme) {
    let klonlar = sivaKlonlari.get(malzeme);
    if (!klonlar) {
      klonlar = sivaCarpanlari.map((carpan, i) => {
        const klon = malzeme.clone();
        klon.name = malzeme.name; // miniature_style.js malzeme adına göre arar
        klon.userData = { ...klon.userData, sivaTonu: i };
        if (klon.color) klon.color.multiply(carpan);
        return klon;
      });
      sivaKlonlari.set(malzeme, klonlar);
    }
    return klonlar[kararliHash(sivaAnahtari(mesh)) % klonlar.length];
  }

  function malzemeHazirla(mesh, kaynak) {
    if (!kaynak) return kaynak;
    const meshAdi = mesh.name || "";
    const malzemeAdi = kaynak.name || "";
    if (meshAdi.startsWith("ENV_BOSPHORUS_SEA") || malzemeAdi === "M_Window") {
      return kaynak;
    }

    if (!islenenMalzemeler.has(kaynak)) {
      if (malzemeAdi.startsWith("PaletteMaterial") && kaynak.metalnessMap) {
        kaynak.metalnessMap = null;
        kaynak.metalness = 0;
        kaynak.needsUpdate = true;
      }
      if (kaynak.metalness > 0.3) {
        kaynak.metalness = 0;
        if ("roughness" in kaynak) {
          kaynak.roughness = Math.max(kaynak.roughness || 0, 0.55);
        }
      }
      if (malzemeAdi === "M_Tile" || malzemeAdi === "M_TileAged") {
        if ("roughness" in kaynak) kaynak.roughness = 0.8;
      }
      if (malzemeAdi === "M_UskudarHill") {
        if (kaynak.color) kaynak.color.multiply(zeminCarpani);
        if ("roughness" in kaynak) kaynak.roughness = 0.97;
      }
      islenenMalzemeler.add(kaynak);
    }

    let malzeme = kaynak;
    // GLB'de cami/hamam kubbeleri ANCHOR_* düğümleri altında ortak PaletteMaterial ile gelir;
    // adlarında "dome/kubbe" geçmez. Bu mesh'ler (kubbe, kasnak, alem) dokusuz mat kurşun olur.
    const ataAdi = mesh.parent?.name || "";
    if (malzemeAdi.startsWith("PaletteMaterial") && ataAdi.startsWith("ANCHOR_")) {
      let kubbe = anitKursunKlonlari.get(kaynak);
      if (!kubbe) {
        kubbe = kaynak.clone();
        kubbe.name = kaynak.name;
        kubbe.map = null;
        kubbe.metalnessMap = null;
        kubbe.roughnessMap = null;
        if (kubbe.color) kubbe.color.set("#8d949a");
        kubbe.metalness = 0;
        kubbe.roughness = 0.62;
        kubbe.needsUpdate = true;
        anitKursunKlonlari.set(kaynak, kubbe);
      }
      return kubbe;
    }
    if (kursunAdi.test(meshAdi) || kursunAdi.test(malzemeAdi)) {
      if (!kursunAdi.test(malzemeAdi)) {
        malzeme = kursunKlonlari.get(kaynak);
        if (!malzeme) {
          malzeme = kaynak.clone();
          malzeme.name = kaynak.name;
          kursunKlonlari.set(kaynak, malzeme);
        }
      }
      if (malzeme.color) malzeme.color.set("#8d949a");
      if ("metalness" in malzeme) malzeme.metalness = 0;
      if ("roughness" in malzeme) {
        malzeme.roughness = Math.max(malzeme.roughness || 0, 0.55);
      }
    }

    if (sivaAdi.test(malzemeAdi)) return sivaSec(mesh, malzeme);
    return malzeme;
  }

  // Canlı sahnede sıva mesh'lerinin hangi tonda olduğunu sayar (katman sonrası kontrol için).
  function sivaSayimi() {
    const sayim = { toplam: 0, tonlar: [0, 0, 0, 0, 0], tonsuz: 0 };
    if (!hazirKok) return sayim;
    hazirKok.traverse((obj) => {
      if (!obj.isMesh) return;
      const liste = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of liste) {
        if (!m || !sivaAdi.test(m.name || "")) continue;
        sayim.toplam++;
        const ton = m.userData?.sivaTonu;
        if (Number.isInteger(ton)) sayim.tonlar[ton]++;
        else sayim.tonsuz++;
      }
    });
    return sayim;
  }

  function prepareModel(root) {
    hazirKok = root;
    if (gravurModeli()) {
      console.info("[Sahne görünümü] gravür modeli: malzemeler olduğu gibi; yalnız ışık ve renk derecelendirme");
      return;
    }
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((malzeme) => malzemeHazirla(obj, malzeme));
      } else {
        obj.material = malzemeHazirla(obj, obj.material);
      }
    });
    const sayim = sivaSayimi();
    console.info(
      `[Sahne görünümü] sıva mesh: ${sayim.toplam}, ton dağılımı: ${sayim.tonlar.join("/")}, klon kümesi: ${sivaKlonlari.size}`
    );
  }

  let cevreHedefi = null; // PMREM render target'ı; texture'la birlikte bırakılmalı
  function cevreyiYenile() {
    const SkySinifi = sky.constructor;
    const envSky = new SkySinifi();
    envSky.scale.setScalar(100);
    const kaynakU = sky.material.uniforms;
    const hedefU = envSky.material.uniforms;
    for (const ad of ["turbidity", "rayleigh", "mieCoefficient", "mieDirectionalG"]) {
      if (kaynakU[ad] && hedefU[ad]) hedefU[ad].value = kaynakU[ad].value;
    }
    if (kaynakU.up && hedefU.up) hedefU.up.value.copy(kaynakU.up.value);
    hedefU.sunPosition.value.copy(kaynakU.sunPosition.value);

    const envScene = new THREE.Scene();
    envScene.add(envSky);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const oncekiCevre = scene.environment;
    const oncekiHedef = cevreHedefi;
    cevreHedefi = pmrem.fromScene(envScene);
    scene.environment = cevreHedefi.texture;
    if (oncekiHedef) oncekiHedef.dispose();
    else if (oncekiCevre) oncekiCevre.dispose(); // index.html'nin ilk ortam dokusu
    pmrem.dispose();
    envSky.geometry.dispose();
    envSky.material.dispose();
  }

  const modlar = {
    gercekci: {
      yukseklik: 34,
      gunesRengi: "#fff1dc",
      gunesSiddeti: 2.4,
      hemiGok: "#dce8f8",
      hemiYer: "#7a6a52",
      hemiSiddeti: 0.75,
      cevreSiddeti: baslangicCevreSiddeti,
      turbidity: 2.5,
      rayleigh: 2.15,
      mieCoefficient: 0.0035,
      mieDirectionalG: 0.8,
      sis: "#c9d8e6",
      sisYogunluk: 0.00026,
      exposure: 0.95,
      warmth: 0,
      contrast: 1.05,
      saturation: 1,
      vignette: 0.15,
    },
    altin_saat: {
      // Alçak ama yere yeterli ışık düşüren akşamüstü güneşi.
      yukseklik: 19,
      gunesRengi: "#ffcf8f",
      gunesSiddeti: 3.8,
      hemiGok: "#cfe0f2",
      hemiYer: "#c9a878",
      hemiSiddeti: 1.0,
      cevreSiddeti: 0.45,
      turbidity: 2.6,
      rayleigh: 2.6,
      mieCoefficient: 0.005,
      mieDirectionalG: 0.82,
      sis: "#f0dcc0",
      sisYogunluk: 0.00022,
      exposure: 1.12,
      warmth: 0.07,
      contrast: 1.03,
      saturation: 1.08,
      vignette: 0.15,
    },
    // Gravür modeli varsayılanı: sıcak öğleden sonra güneşi, açık mavi gök (deneme karesi gibi).
    ogleden_sonra: {
      yukseklik: 30,
      gunesRengi: "#ffe4bd",
      gunesSiddeti: 3.2,
      hemiGok: "#cfe2f6",
      hemiYer: "#9c8768",
      hemiSiddeti: 0.85,
      cevreSiddeti: 0.42,
      turbidity: 2.0,
      rayleigh: 1.7,
      mieCoefficient: 0.003,
      mieDirectionalG: 0.8,
      sis: "#d3e0ec",
      sisYogunluk: 0.00018,
      exposure: 1.05,
      warmth: 0.035,
      contrast: 1.05,
      saturation: 1.04,
      vignette: 0.12,
    },
    minyatur: {
      yukseklik: 45,
      gunesRengi: "#fff6e6",
      gunesSiddeti: 2.6,
      hemiGok: "#fff4df",
      hemiYer: "#b89c74",
      hemiSiddeti: 1.1,
      cevreSiddeti: 0.5,
      turbidity: 2.0,
      rayleigh: 2.4,
      mieCoefficient: 0.003,
      mieDirectionalG: 0.8,
      sis: "#efe3c6",
      sisYogunluk: 0.00008,
      exposure: 1.1,
      warmth: 0.03,
      contrast: 1.05,
      saturation: 1.25,
      vignette: 0.1,
    },
  };

  // Yeni görünüm (yeni_gorunum.js): yandan, güneybatıdan gelen ışık; daha koyu gölge, daha mavi gök.
  const yeniAyar = {
    gercekci: { yon: -58, hemiSiddeti: 0.5, cevreSiddeti: 0.24, gunesSiddeti: 3.2, exposure: 0.8, contrast: 1.12 },
    altin_saat: { yon: -72, hemiSiddeti: 0.6, cevreSiddeti: 0.3, exposure: 0.88, contrast: 1.1 },
    ogleden_sonra: { yon: -52, yukseklik: 33, hemiSiddeti: 0.48, cevreSiddeti: 0.26, gunesSiddeti: 4.0, exposure: 0.8, contrast: 1.14, saturation: 1.1 },
    minyatur: {},
  };

  let aktifMod = "altin_saat";

  function setMode(name) {
    aktifMod = Object.hasOwn(modlar, name) ? name : varsayilanMod();
    const yeni = typeof ctx.yeniGorunum === "function" && ctx.yeniGorunum();
    const ayar = yeni ? { ...modlar[aktifMod], ...yeniAyar[aktifMod] } : modlar[aktifMod];
    const yon = new THREE.Vector3().setFromSphericalCoords(
      1,
      THREE.MathUtils.degToRad(90 - ayar.yukseklik),
      THREE.MathUtils.degToRad(ayar.yon ?? -128)
    );

    const skyU = sky.material.uniforms;
    skyU.sunPosition.value.copy(yon);
    skyU.turbidity.value = ayar.turbidity;
    skyU.rayleigh.value = ayar.rayleigh;
    skyU.mieCoefficient.value = ayar.mieCoefficient;
    skyU.mieDirectionalG.value = ayar.mieDirectionalG;

    sun.color.set(ayar.gunesRengi);
    sun.intensity = ayar.gunesSiddeti;
    sun.position.copy(yon).multiplyScalar(420);
    // Ana animasyon ve Güneş Saati ile aynı paylaşılan vektörler güncellenir.
    if (sunDir) sunDir.copy(yon);
    if (sunOffset) sunOffset.copy(yon).multiplyScalar(420);

    hemi.color.set(ayar.hemiGok);
    hemi.groundColor.set(ayar.hemiYer);
    hemi.intensity = ayar.hemiSiddeti;
    if (typeof scene.environmentIntensity === "number") {
      scene.environmentIntensity = ayar.cevreSiddeti;
    }
    renderer.toneMappingExposure = ayar.exposure;
    // Sis nesnesi yeniden kullanılır (gereksiz shader derlemesi yok).
    if (scene.fog && scene.fog.isFogExp2) {
      scene.fog.color.set(ayar.sis);
      scene.fog.density = ayar.sisYogunluk;
    } else {
      scene.fog = new THREE.FogExp2(ayar.sis, ayar.sisYogunluk);
    }

    renkPass.uniforms.uWarmth.value = ayar.warmth;
    renkPass.uniforms.uContrast.value = ayar.contrast;
    renkPass.uniforms.uSaturation.value = ayar.saturation;
    renkPass.uniforms.uVignette.value = ayar.vignette;
    // GTAO ile minyatür filtresi asla aynı anda çalışmaz.
    // Gravür modelinde GTAO kapalı: sahneyi normal malzemesiyle ikinci kez çizip çizim çağrısını ikiye katlıyordu
    // (tur 4 ölçümü); saçak altı ve köşe koyuluğu dokuda verildiği için gölge haritası yeterli.
    const minyatur = aktifMod === "minyatur";
    gtaoPass.enabled = !mobilIsaretci && !minyatur && !gravurModeli();
    kuwaharaPass.enabled = minyatur;
    murekkepPass.enabled = minyatur;

    cevreyiYenile();
    try {
      window.localStorage.setItem(modAnahtari(), aktifMod);
    } catch (_) {
      // Gizli gezinti veya dosya erişim kısıtı görünüm değişimini engellemez.
    }
  }

  // composer.setSize her pass'in setSize'ını piksel oranıyla zaten çağırır (GTAO dahil);
  // burada yalnız shader'ların piksel çözünürlüğü güncellenir.
  function onResize(w, h) {
    const [genislik, yukseklik] = pikselBoyutu(w, h);
    kuwaharaPass.uniforms.uResolution.value.set(genislik, yukseklik);
    murekkepPass.uniforms.uResolution.value.set(genislik, yukseklik);
  }

  let kayitliMod = varsayilanMod();
  try {
    kayitliMod = window.localStorage.getItem(modAnahtari()) || varsayilanMod();
  } catch (_) {
    kayitliMod = varsayilanMod();
  }
  setMode(kayitliMod);
  onResize(baslangicGenislik, baslangicYukseklik);

  return {
    prepareModel,
    setMode,
    getMode: () => aktifMod,
    onResize,
    sivaSayimi,
  };
}
