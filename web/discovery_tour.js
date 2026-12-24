// 1550 Üsküdar — Free Exploration First (Illustrated Wide House & Street Pop-ups)
// + Optional 12-Task Interactive 3D Spatial Challenge (120 Points / 12 Achievement Test Outcomes)

export function initDiscoveryExperience(ctx) {
  const {
    THREE,
    scene,
    camera,
    renderer,
    b2t,
    solvedData,
    socialData,
    communityData,
    economyData,
    parcelById,
    anchorById,
    apply3DMode,
    showInspector,
    setCameraFlight,
    setOutlinedEntities,
    meshesByEntityId,
    labelGroup,
    miniatureWorld,
  } = ctx;

  // -------------------------------------------------------------------------
  // 1. Medians, Street Lookup & Clean Modern Turkish Helpers
  // -------------------------------------------------------------------------
  const allPrices = (solvedData.parcels || []).map(p => p.fiyat_altin).filter(v => typeof v === "number" && v > 0).sort((a, b) => a - b);
  const CITY_MEDIAN_GOLD = allPrices.length
    ? Number((allPrices.length % 2 ? allPrices[Math.floor(allPrices.length / 2)] : (allPrices[allPrices.length / 2 - 1] + allPrices[allPrices.length / 2]) / 2).toFixed(1))
    : 57.5;
  const mahallePrices = new Map();
  for (const p of solvedData.parcels) {
    if (p.fiyat_altin && p.fiyat_altin > 0 && p.mahalle) {
      if (!mahallePrices.has(p.mahalle)) mahallePrices.set(p.mahalle, []);
      mahallePrices.get(p.mahalle).push(p.fiyat_altin);
    }
  }
  const mahalleMedian = new Map();
  for (const [m, arr] of mahallePrices.entries()) {
    const s = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    const med = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
    mahalleMedian.set(m, Number(med.toFixed(1)));
  }

  function findNearestRoad(x, y) {
    let bestIdx = 0;
    let bestDist = Infinity;
    (solvedData.roads || []).forEach((rd, idx) => {
      for (const pt of rd.points || []) {
        const d = Math.hypot(pt[0] - x, pt[1] - y);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      }
    });
    const rd = solvedData.roads?.[bestIdx] || {};
    return { idx: bestIdx, name: (rd.name || "Mahalle Sokağı").split("–")[0].trim(), fullName: rd.name || "Mahalle Sokağı", type: rd.street_type || "alley", dist: Math.round(bestDist) };
  }

  function turkishLocative(place) {
    if (!place) return "Üsküdar'da";
    const p = place.trim();
    if (/mahallesi$/i.test(p)) return `${p}'nde`;
    const m = p.match(/[aeıioöuüAEIİOÖUÜ][^aeıioöuüAEIİOÖUÜ]*$/);
    const v = m ? m[0][0].toLowerCase() : "a";
    const front = "eiöü".includes(v);
    const hard = /[fstkçşhp]$/i.test(p);
    return `${p}'${(hard ? "t" : "d") + (front ? "e" : "a")}`;
  }

  function cleanNames(str) {
    if (!str) return "";
    return str
      .replace(/\bbt\.\s*/g, "kızı ")
      .replace(/\bb\.\s*$/g, "")
      .replace(/\bb\.\s*/g, "oğlu ")
      .replace(/\bv\.\s*$/g, "")
      .replace(/\bv\.\s*/g, "oğlu ")
      .replace(/\s+oğlu\s*$/i, "")
      .trim();
  }

  function explainPlainly(item, isAnchor = false) {
    if (isAnchor) {
      if (item.evidence_tier === "belge_yer") return { tag: "BELGEDEN BİLİNEN YER", street: item.mahalle, story: item.desc };
      const isLost = item.evidence_tier === "lost_waqf_anchor";
      if (item.evidence_tier === "tahmini_capa" || item.evidence_tier === "ayakta_yaklasik") {
        const tahmini = item.evidence_tier === "tahmini_capa";
        return {
          tag: tahmini ? "TAHMİNÎ KONUM" : "AYAKTA VAKIF YAPISI",
          street: item.mahalle_belge || item.mahalle || "Üsküdar",
          story: tahmini ? item.desc : `${item.name} bugün ayaktadır; modelde yeri yalnız mahalle düzeyinde gösterilir.`,
        };
      }
      return {
        tag: isLost ? "KAYIP VAKIF ADAYI" : "SABİT VAKIF KÜLLİYESİ / ÇAPA",
        street: item.mahalle_belge || item.mahalle || "Üsküdar",
        story: isLost
          ? `Günümüze ulaşmayan bu vakıf eseri, kadı sicillerindeki tariflerden mahalle düzeyinde tahmin edilmiştir.`
          : `${item.name}, 16. yüzyıl Üsküdar'ında mahallenin etrafında kurulduğu ve vakıf mütevellisi eliyle yaşatılan kamusal merkezdir.`,
      };
    }
    let raw = (item.baslik || "")
      .split(/\s+(?:Oldur ki|Vech-i|Kaziyye|Şehir|Mahrûse|Mahmiye|Sebeb-i|Bundan akdem|Husûs-ı)/)[0]
      .trim();
    const verbCut = raw.match(/^(.+?\b(?:sattığı|satılan|satdığı|edildiği|olduğu|verildiği|vakfettiği|kiraladığı|vazgeçtiği|satılması|ödemesi|ispatı))\b/i);
    if (verbCut) raw = verbCut[1];
    if (raw.length > 140) raw = raw.slice(0, 137).trim() + "...";
    const summary = cleanNames(raw);
    const low = (raw + " " + (item.metin_ozet || "")).toLowerCase();
    const yr = item.yil_miladi ? `${item.yil_miladi}` : "16. yüzyıl";

    let tag = "KADI SİCİLİ TESCİLİ";
    if (low.includes("miras") || low.includes("taksim") || low.includes("fevt")) tag = "MİRAS TAKSİMİ";
    else if (low.includes("vakf") || low.includes("mütevell")) tag = "VAKIF & MÜTEVELLİ İŞLEMİ";
    else if (low.includes("borç") || low.includes("alacağ") || low.includes("rehin")) tag = "BORÇ & KEFALET KAYDI";
    else if (low.includes("sattığı") || low.includes("satılan") || low.includes("bey‘")) tag = "MÜLK SATIŞ HÜKMÜ";

    const rd = findNearestRoad(item.x, item.y);
    const stConcept = item.street_access === "tarik_has"
      ? "Tarîk-i Hâs (Çıkmaz Sokak)"
      : item.street_access === "tarik_am"
        ? "Tarîk-i Âm (Herkese Açık Ana Yol)"
        : "Mahalle İçi Sokak";

    const story = item.evidence_tier === "direct"
      ? `${yr} yılında ${turkishLocative(item.mahalle_belge || item.mahalle)} kadı huzurunda kaydedilen işlem: ${summary || "Mülk sınır ve mülkiyet tescili"}.`
      : `Bu yapı kendi satış hükmünden değil, bitişiğindeki komşu mülkün sınır tarifinde ("${summary}") komşu olarak anıldığı için haritaya yerleştirilmiştir.`;

    return { tag, street: `${rd.fullName} (~${rd.dist} m) · ${stConcept}`, story, rd };
  }

  // -------------------------------------------------------------------------
  // 2. Dynamic Ottoman Miniature SVG Illustrations for Wide Pop-ups!
  // -------------------------------------------------------------------------
  function renderMiniatureBuildingSVG(item, isAnchor = false) {
    if (isAnchor) {
      const isLost = item.evidence_tier === "lost_waqf_anchor";
      return `
      <svg viewBox="0 0 440 132" width="100%" height="132" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="mSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f3dfae"/><stop offset="100%" stop-color="#e4c47e"/>
          </linearGradient>
        </defs>
        <rect width="440" height="132" rx="10" fill="url(#mSky)" stroke="#8c6229" stroke-width="2"/>
        <rect x="0" y="106" width="440" height="26" fill="#9ea465"/>
        <!-- Cypress trees -->
        <path d="M58 108 L65 44 L72 108 Z" fill="#1b4d38" stroke="#102e21" stroke-width="1.5"/>
        <path d="M366 108 L373 48 L380 108 Z" fill="#1b4d38" stroke="#102e21" stroke-width="1.5"/>
        <!-- Ottoman Külliye Mosque in Matrakçı Miniature Style -->
        <rect x="145" y="64" width="150" height="44" fill="#f3ead3" stroke="#2c1a0e" stroke-width="2"/>
        <path d="M160 64 A60 44 0 0 1 280 64 Z" fill="#5b7a94" stroke="#2c1a0e" stroke-width="2"/>
        <line x1="220" y1="12" x2="220" y2="22" stroke="#b45309" stroke-width="2.5"/>
        <circle cx="220" cy="11" r="3.5" fill="#fbbf24" stroke="#78350f"/>
        <!-- Arched Portico -->
        <path d="M165 108 V84 A10 10 0 0 1 185 84 V108 M210 108 V82 A10 10 0 0 1 230 82 V108 M255 108 V84 A10 10 0 0 1 275 84 V108" fill="#3a2414" stroke="#2c1a0e" stroke-width="1.5"/>
        <!-- Minaret -->
        <rect x="122" y="30" width="13" height="78" fill="#f3ead3" stroke="#2c1a0e" stroke-width="1.8"/>
        <rect x="119" y="48" width="19" height="5" fill="#d97706" stroke="#2c1a0e" stroke-width="1.4"/>
        <polygon points="122,30 128.5,12 135,30" fill="#5b7a94" stroke="#2c1a0e" stroke-width="1.5"/>
        ${isLost ? `<circle cx="220" cy="68" r="56" fill="none" stroke="#d97706" stroke-width="2.5" stroke-dasharray="6 4"/>` : ""}
        <text x="16" y="22" fill="#4a2c11" font-size="11" font-weight="800" font-family="Georgia,serif">${isLost ? "KAYIP VAKIF İZİ (TAHMİN)" : "16. YY VAKIF KÜLLİYESİ MİNYATÜRÜ"}</text>
      </svg>`;
    }

    const isTwoFloor = (item.floors || 1) >= 2 || item.has_upper_floor;
    const isShop = item.building_type === "dukkan";
    const wallFill = item.street_access === "tarik_has" ? "#f4d6a0" : "#f5ebd2";

    return `
    <svg viewBox="0 0 440 136" width="100%" height="136" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="pBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f6e6bc"/><stop offset="100%" stop-color="#e5cb8f"/>
        </linearGradient>
      </defs>
      <rect width="440" height="136" rx="10" fill="url(#pBg)" stroke="#8c6229" stroke-width="2"/>
      <!-- Miniature Cobblestone Ground -->
      <rect x="0" y="110" width="440" height="26" fill="${item.street_access === "tarik_has" ? "#d99b72" : "#cbb389"}" stroke="#432e1c" stroke-width="1.5"/>
      <path d="M12 122 H428 M40 110 V136 M95 110 V136 M155 110 V136 M215 110 V136 M275 110 V136 M335 110 V136 M390 110 V136" stroke="#5c4028" stroke-width="1" opacity="0.45"/>

      <!-- Garden / Vineyard / Cypress on Left -->
      ${item.has_vineyard ? `
        <path d="M26 110 V76 M52 110 V76 M78 110 V76 M20 84 H84" stroke="#4a2e16" stroke-width="2"/>
        <circle cx="34" cy="88" r="7" fill="#7e22ce"/><circle cx="52" cy="86" r="7" fill="#9333ea"/><circle cx="70" cy="89" r="7" fill="#7e22ce"/>
        <text x="24" y="68" fill="#581c87" font-size="10" font-weight="800">Bâğ (Üzüm)</text>
      ` : item.has_garden_only ? `
        <path d="M36 110 L44 50 L52 110 Z" fill="#1b4d38" stroke="#113022" stroke-width="1.5"/>
        <circle cx="74" cy="82" r="15" fill="#4d8b46" stroke="#1f3f1c" stroke-width="1.5"/>
        <rect x="71" y="96" width="6" height="14" fill="#4a2e16"/>
        <text x="22" y="42" fill="#14532d" font-size="10" font-weight="800">Bostan / Bahçe</text>
      ` : `
        <path d="M46 110 L53 54 L60 110 Z" fill="#1b4d38" stroke="#113022" stroke-width="1.5"/>
      `}

      <!-- Main Ottoman Miniature House -->
      ${isShop ? `
        <rect x="148" y="66" width="128" height="44" fill="#e9cfa0" stroke="#2b190d" stroke-width="2"/>
        <polygon points="138,66 212,42 286,66" fill="#c83e28" stroke="#2b190d" stroke-width="2"/>
        <rect x="164" y="76" width="42" height="34" fill="#3a2312" stroke="#2b190d" stroke-width="1.5"/>
        <rect x="220" y="76" width="42" height="24" fill="#6e4221" stroke="#2b190d" stroke-width="1.5"/>
      ` : isTwoFloor ? `
        <!-- Almaşık Stone Ground Floor -->
        <rect x="150" y="76" width="124" height="34" fill="#dfd2b7" stroke="#2b190d" stroke-width="2"/>
        <line x1="150" y1="87" x2="274" y2="87" stroke="#b84a32" stroke-width="3"/>
        <line x1="150" y1="98" x2="274" y2="98" stroke="#b84a32" stroke-width="3"/>
        <path d="M202 110 V88 A10 8 0 0 1 222 88 V110 Z" fill="#4a2c15" stroke="#2b190d" stroke-width="1.8"/>
        <!-- Cantilevered Cumba Upper Floor (Fevkânî) + Eli Böğründe Brackets -->
        <line x1="150" y1="84" x2="138" y2="74" stroke="#2b190d" stroke-width="3.2"/>
        <line x1="274" y1="84" x2="286" y2="74" stroke="#2b190d" stroke-width="3.2"/>
        <rect x="136" y="42" width="152" height="34" fill="${wallFill}" stroke="#2b190d" stroke-width="2"/>
        <line x1="186" y1="42" x2="186" y2="76" stroke="#362011" stroke-width="2.5"/>
        <line x1="238" y1="42" x2="238" y2="76" stroke="#362011" stroke-width="2.5"/>
        <!-- Kafes Windows -->
        <rect x="152" y="49" width="20" height="19" fill="#3a2414" stroke="#2b190d" stroke-width="1.5"/>
        <rect x="202" y="49" width="20" height="19" fill="#3a2414" stroke="#2b190d" stroke-width="1.5"/>
        <rect x="252" y="49" width="20" height="19" fill="#3a2414" stroke="#2b190d" stroke-width="1.5"/>
        <!-- Cinnabar Alaturka Hipped Roof -->
        <polygon points="126,42 212,16 298,42" fill="#c83e28" stroke="#2b190d" stroke-width="2.2"/>
      ` : `
        <!-- 1-Story Tahtânî Ottoman House -->
        <rect x="150" y="66" width="124" height="44" fill="${wallFill}" stroke="#2b190d" stroke-width="2"/>
        <rect x="150" y="96" width="124" height="14" fill="#dfd2b7" stroke="#2b190d" stroke-width="1.6"/>
        <path d="M203 110 V84 A9 8 0 0 1 221 84 V110 Z" fill="#4a2c15" stroke="#2b190d" stroke-width="1.8"/>
        <rect x="166" y="74" width="18" height="16" fill="#3a2414" stroke="#2b190d" stroke-width="1.5"/>
        <rect x="240" y="74" width="18" height="16" fill="#3a2414" stroke="#2b190d" stroke-width="1.5"/>
        <polygon points="140,66 212,40 284,66" fill="#c83e28" stroke="#2b190d" stroke-width="2.2"/>
      `}

      <!-- Courtyard Amenities on Right: Su Kuyusu (Bîr) & Özel Fırın (Furun) -->
      ${item.has_well ? `
        <rect x="322" y="90" width="32" height="20" rx="3" fill="#e5dac0" stroke="#2b190d" stroke-width="1.8"/>
        <line x1="326" y1="90" x2="326" y2="66" stroke="#362011" stroke-width="2.2"/>
        <line x1="350" y1="90" x2="350" y2="66" stroke="#362011" stroke-width="2.2"/>
        <line x1="322" y1="66" x2="354" y2="66" stroke="#362011" stroke-width="2.6"/>
        <circle cx="338" cy="76" r="4" fill="#0284c7"/>
        <text x="314" y="58" fill="#0c4a6e" font-size="10" font-weight="800">Bîr (Kuyu)</text>
      ` : ""}
      ${item.has_oven ? `
        <path d="M374 110 A20 22 0 0 1 414 110 Z" fill="#c7543a" stroke="#2b190d" stroke-width="1.8"/>
        <path d="M387 110 V98 A7 7 0 0 1 401 98 V110 Z" fill="#f59e0b" stroke="#2b190d" stroke-width="1.2"/>
        <text x="372" y="82" fill="#7c2d12" font-size="10" font-weight="800">Furun (Fırın)</text>
      ` : ""}

      <text x="14" y="19" fill="#4a2c11" font-size="11" font-weight="800" font-family="Georgia,serif">
        ${isShop ? "ÇARŞI DÜKKÂNI MİNYATÜRÜ" : isTwoFloor ? "FEVKÂNÎ (İKİ KATLI CUMBALI) OSMANLI EVİ" : "TAHTÂNÎ (TEK KATLI) MAHALLE HANESİ"}
      </text>
    </svg>`;
  }

  function renderMiniatureStreetSVG(road) {
    const isCul = road.street_type === "culdesac";
    return `
    <svg viewBox="0 0 440 128" width="100%" height="128" xmlns="http://www.w3.org/2000/svg">
      <rect width="440" height="128" rx="10" fill="#f3e1b6" stroke="#8c6229" stroke-width="2"/>
      ${isCul ? `
        <!-- Closed Dead-End Courtyard Wall at Back (Tarîk-i Hâs) -->
        <rect x="155" y="34" width="130" height="32" fill="#dfd2b7" stroke="#2b190d" stroke-width="2"/>
        <polygon points="150,34 220,22 290,34" fill="#c83e28" stroke="#2b190d" stroke-width="1.8"/>
        <polygon points="135,124 175,66 265,66 305,124" fill="#dfa67e" stroke="#3b2312" stroke-width="2"/>
        <!-- Cumbalı houses flanking the private cul-de-sac -->
        <rect x="52" y="36" width="84" height="68" fill="#f5ebd2" stroke="#2b190d" stroke-width="2"/>
        <polygon points="44,36 94,14 144,36" fill="#c83e28" stroke="#2b190d" stroke-width="2"/>
        <rect x="304" y="36" width="84" height="68" fill="#edd18e" stroke="#2b190d" stroke-width="2"/>
        <polygon points="296,36 346,14 396,36" fill="#c83e28" stroke="#2b190d" stroke-width="2"/>
        <text x="168" y="102" fill="#4a1d05" font-size="11.5" font-weight="800">KAPALI UÇ (ÇIKMAZ)</text>
      ` : `
        <!-- Open Through-Avenue (Tarîk-i Âm) -->
        <polygon points="95,126 188,28 252,28 345,126" fill="#dfc89a" stroke="#3b2312" stroke-width="2"/>
        <line x1="220" y1="120" x2="220" y2="34" stroke="#78350f" stroke-width="2" stroke-dasharray="6 5"/>
        <rect x="36" y="46" width="76" height="58" fill="#e9cfa0" stroke="#2b190d" stroke-width="2"/>
        <polygon points="30,46 74,24 118,46" fill="#c83e28" stroke="#2b190d" stroke-width="2"/>
        <rect x="328" y="46" width="76" height="58" fill="#f5ebd2" stroke="#2b190d" stroke-width="2"/>
        <polygon points="322,46 366,24 410,46" fill="#c83e28" stroke="#2b190d" stroke-width="2"/>
        <text x="164" y="108" fill="#1e3a8a" font-size="11.5" font-weight="800">AÇIK GEÇİŞLİ CADDE</text>
      `}
      <text x="14" y="18" fill="#4a2c11" font-size="11" font-weight="800" font-family="Georgia,serif">
        ${isCul ? "TARÎK-İ HÂS (MAHALLE İÇİ ÇIKMAZ SOKAK)" : "TARÎK-İ ÂM (HERKESE AÇIK KAMUSAL YOL)"}
      </text>
    </svg>`;
  }

  function getEffectiveBoundaries(item) {
    const ys = item.yonlu_sinirlar || {};
    const out = {
      kuzey: ys.kuzey ? cleanNames(ys.kuzey).slice(0, 34) : null,
      guney: ys.guney ? cleanNames(ys.guney).slice(0, 34) : null,
      dogu: ys.dogu ? cleanNames(ys.dogu).slice(0, 34) : null,
      bati: ys.bati ? cleanNames(ys.bati).slice(0, 34) : null,
    };
    if (out.kuzey && out.guney && out.dogu && out.bati) return out;

    const best = { kuzey: [1e9, null], guney: [1e9, null], dogu: [1e9, null], bati: [1e9, null] };
    for (const p of solvedData.parcels) {
      if (p.id === item.id) continue;
      const dx = p.x - item.x, dy = p.y - item.y;
      const d = Math.hypot(dx, dy);
      if (d > 65) continue;
      const dir = Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? "kuzey" : "guney") : (dx > 0 ? "dogu" : "bati");
      if (d < best[dir][0]) {
        const lbl = cleanNames((p.baslik || "").split(/\s+(?:Oldur|Vech-i|evini|mülk)/)[0]).slice(0, 24) || "Komşu Hane";
        best[dir] = [d, `${lbl} (~${Math.round(d)}m)`];
      }
    }
    for (const k of ["kuzey", "guney", "dogu", "bati"]) {
      if (!out[k]) out[k] = best[k][1] || (item.street_access === "tarik_has" ? "Tarîk-i hâs" : "Mahalle içi");
    }
    return out;
  }

  function renderCompassDiagramHTML(item) {
    const b = getEffectiveBoundaries(item);
    return `
      <div class="mp-compass-box">
        <div class="mp-sec-title">🧭 4 Pusula Yönü Komşuluk Şeması (Şimâl · Kıble · Şark · Garb)</div>
        <div class="mp-compass-cross">
          <div class="mp-c-node north"><b>ŞİMÂLEN (Kuzey)</b><span>${b.kuzey}</span></div>
          <div class="mp-c-mid">
            <div class="mp-c-node west"><b>GARBEN (Batı)</b><span>${b.bati}</span></div>
            <div class="mp-c-center">🏠</div>
            <div class="mp-c-node east"><b>ŞARKEN (Doğu)</b><span>${b.dogu}</span></div>
          </div>
          <div class="mp-c-node south"><b>KIBLETEN (Güney)</b><span>${b.guney}</span></div>
        </div>
      </div>`;
  }

  // Bugün olmayan mescit: yalnız yeri bilinir, bina çizilmez (Mine Arslan, doktora tezi, 2022, s. 56)
  const HAMZA = {
    id: "YER_HAMZA_FAKIH", name: "Hamza Fakih Mescidi'nin yeri", mahalle: "Hamza Fakih Mahallesi",
    x: -187, y: -453, z: 0, h: 1, lat: 41.0228187, lon: 29.0124729, year: 1510, type: "mescit yeri", confidence: 1,
    evidence_tier: "belge_yer",
    desc: "Mescit günümüze ulaşmadı; harap olunca yerine Kaptan Paşa Camii yapıldı. Yeri 1510 tarihli vakfiyeden anlaşılıyor. Siciller mahallesini anıyor (ilk kayıt 1523). Kaynak: Mine Arslan, doktora tezi, 2022, s. 56.",
  };

  // Borç–kefalet–şahitlik ağı sayıları veriden okunur
  const virgul = v => String(v).replace(".", ",");
  const ozet = socialData?.summary || {};
  const AG = {
    ayni: virgul(ozet.same_mahalle_pct ?? 14.9),
    rastAyni: virgul(ozet.random_same_mahalle_pct ?? 14.1),
    uzak: Math.round(ozet.avg_social_dist_m ?? 518),
    rastUzak: Math.round(ozet.random_baseline_dist_m ?? 527),
  };

  // -------------------------------------------------------------------------
  // 3. 12 Interactive 3D Tasks (1-to-1 with All 12 Achievement Test Outcomes!)
  //    Each task = 10 pts (1st try) or 5 pts (2nd try) -> Total 120 Points!
  // -------------------------------------------------------------------------
  const TASKS = [
    {
      id: "t1", num: 1, outcome: "Tarîk-i âm (herkese açık genel yol) kavramını haritada ayırt etme",
      title: "Belgedeki Yolu Bul: Tarîk-i Âm Hangisi?",
      layerMode: "realistic",
      roadCandidates: [
        { roadIndex: 5,  num: 1, label: "1. Yol", ok: true, kay: -1 },  // Gülfem – Selman Ağa Caddesi
        { roadIndex: 41, num: 2, label: "2. Yol", ok: false }, // Solak Sinan Çıkmazı
        { roadIndex: 49, num: 3, label: "3. Yol", ok: false, alt: true }, // Gerede Mescidi Çıkmazı
        { roadIndex: 8,  num: 4, label: "4. Yol", ok: true },  // Selman Ağa – Kepçe Caddesi
      ],
      question: "Bir ev satışında evin bir sınırı 'tarîk-i âm' diye yazılmış. Bu söz, mahalleli olsun olmasın herkesin gelip geçtiği yol demektir. İşaretli yolların iki ucunu da takip et. Hangisi böyle bir yol olabilir? (Birden fazla doğru var; birini seç.)",
      choices: [
        { id: "r5",  label: "1. Yol", ok: true,  roadIndex: 5 },
        { id: "r41", label: "2. Yol", ok: false, roadIndex: 41 },
        { id: "r49", label: "3. Yol", ok: false, roadIndex: 49 },
        { id: "r8",  label: "4. Yol", ok: true,  roadIndex: 8 },
      ],
      wrongMsg: "Bu yoldan yürüdüğünü düşün: Öbür ucundan başka bir mahalleye çıkabilir misin?",
      wrongById: {
        r41: "2. Yol'un bir ucu evlerin arasında kapanıyor; buradan geçip gidilemez.",
        r49: "3. Yol'un bir ucu evlerin arasında kapanıyor; buradan geçip gidilemez.",
      },
      explain: "Doğru! 1. Yol ve 4. Yol'un iki ucu da açıktır, mahalleleri birbirine bağlar. Sicillerde böyle yollara 'tarîk-i âm' denir.",
    },
    {
      id: "t2", num: 2, outcome: "Tarîk-i hâs (çıkmaz sokak) kavramını ve yapısını tanıma",
      title: "Belgedeki Yolu Bul: Tarîk-i Hâs Hangisi?",
      layerMode: "realistic",
      roadCandidates: [
        { roadIndex: 1,  num: 1, label: "1. Yol", ok: false }, // Sahil Ana Caddesi
        { roadIndex: 42, num: 2, label: "2. Yol", ok: true },  // Nefs-i Üsküdar Kuzey Çıkmazı
        { roadIndex: 45, num: 3, label: "3. Yol", ok: true },  // Mehmed Paşa İmâreti Çıkmazı
        { roadIndex: 2,  num: 4, label: "4. Yol", ok: false }, // Çarşı – Gülfem – Doğancılar Caddesi
      ],
      question: "Başka bir evin sınırında bu kez 'tarîk-i hâs' yazıyor. 'Hâs' özel demektir: Yolu yalnız orada oturanlar kullanır. İşaretli yollardan hangisi böyle bir yol olabilir? (Birden fazla doğru var; birini seç.)",
      choices: [
        { id: "r1",  label: "1. Yol", ok: false, roadIndex: 1 },
        { id: "r42", label: "2. Yol", ok: true,  roadIndex: 42 },
        { id: "r45", label: "3. Yol", ok: true,  roadIndex: 45 },
        { id: "r2",  label: "4. Yol", ok: false, roadIndex: 2 },
      ],
      wrongMsg: "Bu yolu kimler kullanır? Yalnız orada oturanlar mı, başka yere giden herkes mi? Yolun uçlarına bak.",
      wrongById: {
        r1: "1. Yol kıyı boyunca uzanıyor ve iki ucu da açık; herkes geçer.",
        r2: "4. Yol birçok mahalleden geçiyor ve iki ucu da açık; herkes geçer.",
      },
      explain: "Doğru! 2. Yol ve 3. Yol birkaç evin önünde sona erer. Geçip gidilemediği için yalnız orada oturanlar kullanır. Bugün buna çıkmaz sokak diyoruz.",
    },
    {
      id: "t3", num: 3, outcome: "Çıkmaz sokak (tarîk-i hâs) ile mahremiyet ve mahalle güvenliği ilişkisi",
      title: "Belgedeki Evi Bul: Bir Yanı Tarîk-i Hâs",
      layerMode: "realistic",
      neutralRoads: [0, 3, 12, 49],
      focusIds: ["USK084_557", "USK002_704", "USK084_736", "USK002_117"],
      pins: [
        { id: "USK084_557",  label: "1. Mülk" },
        { id: "USK002_704", label: "2. Mülk" },
        { id: "USK084_736",  label: "3. Mülk" },
        { id: "USK002_117",  label: "4. Mülk" },
      ],
      checklist: [], // işaret kutusu yok; yalnız "yaklaş" ve "seç" adımları
      pickLabel: "Bunu seç",
      entityChoiceMap: { "USK084_557": "m1", "USK002_704": "m2", "USK084_736": "m3", "USK002_117": "m4" },
      question: "1591 tarihli belge (USK084 #557) Gerede Mahallesi'ndeki bir evi anlatıyor: '…bir cânibi [yanı] tarîk-i hâs…' Açık taş rengi sokakları uçlarına kadar takip et. 🔍 düğmesine ya da numaraya tıkla, ev yakına gelsin. Bulduğunda 'Bunu seç'e bas.",
      choices: [
        { id: "m1", label: "1. Mülk", ok: true, entityId: "USK084_557" },
        { id: "m2", label: "2. Mülk", ok: false, entityId: "USK002_704" },
        { id: "m3", label: "3. Mülk", ok: false, entityId: "USK084_736" },
        { id: "m4", label: "4. Mülk", ok: false, entityId: "USK002_117" },
      ],
      wrongMsg: "Tarîk-i hâsı hatırla: yalnız orada oturanların kullandığı yol. Seçtiğin mülkün önündeki yol nereye gidiyor?",
      wrongById: {
        m2: "2. Mülk'ün yanındaki yol iki yöne de devam ediyor.",
        m3: "3. Mülk'ün yanındaki yol iki yöne de devam ediyor.",
        m4: "4. Mülk'ün yanındaki yol iki yöne de devam ediyor.",
      },
      follow: {
        orbit: "USK084_557",
        intro: "Doğru, 1. Mülk çıkmaz sokağın kenarında. Şimdi ikinci soru:",
        question: "Bu evin önünden yalnız komşular geçiyor. Böyle bir sokakta oturmak aileye ne sağlamış olabilir?",
        choices: [
          { id: "f1", label: "Evin önünde dükkân açıp çok müşteri bulma", ok: false },
          { id: "f2", label: "İskeleye ve çarşıya daha çabuk ulaşma", ok: false },
          { id: "f3", label: "Yabancı gözlerden uzak, daha korunaklı bir yaşam", ok: true },
          { id: "f4", label: "Yük arabalarıyla kapıya kadar kolay taşıma", ok: false },
        ],
        wrongMsg: "Sokaktan kimlerin geçtiğini, kimlerin geçmediğini düşün.",
        wrongById: {
          f1: "Müşteri için gelip geçeni çok olan yol gerekir; buradan yabancı geçmiyor.",
          f2: "Sokağın bir ucu kapalı; bu, yolu kısaltmaz.",
          f4: "Dar ve bir ucu kapalı sokak araba için kolaylık sağlamaz.",
        },
      },
      explain: "Doğru! Tarihçiler çıkmaz sokağın aileye mahremiyet, mahalleye güvenlik sağladığını düşünür.",
    },
    {
      id: "t4", num: 4, outcome: "Fevkânî (iki katlı / üst katlı) yapı mimarisini 3B sahnede tanıma",
      title: "Belgedeki Evi Bul: Fevkânî ve Tahtânî",
      layerMode: "realistic",
      // Avlu öğesi yok; yalnız yakından, alçaktan bakış
      yards: {
        KOMSU_0001: { cam: [-17, 13, 10], items: [] },
        USK026_494: { cam: [17, -13, 10], items: [] },
        USK084_184: { cam: [17, -13, 10], items: [] },
        USK001_721: { cam: [9, 17, 13], items: [] },
      },
      checklist: ["Alt katı var", "Üst katı var"],
      pickLabel: "Bunu seç",
      pickHint: "Önce bu yapıya yaklaş",
      focusIds: ["KOMSU_0001", "USK026_494", "USK084_184", "USK001_721"],
      pins: [
        { id: "KOMSU_0001", label: "1. Yapı" },
        { id: "USK026_494", label: "2. Yapı" },
        { id: "USK084_184", label: "3. Yapı" },
        { id: "USK001_721", label: "4. Yapı" },
      ],
      entityChoiceMap: { "KOMSU_0001": "b1", "USK026_494": "b2", "USK084_184": "b3", "USK001_721": "b4" },
      question: "1519'da mahkeme kâtibi İlyas'ın evini çizmemiş, iki kelimeyle anlatmış: 'fevkānî ve tahtânî evler' (USK001 #721). Fevkānî: üst katta olan. Tahtânî: alt katta olan. Buna göre İlyas'ın evi nasıl bir evdi? Numaralara tıkla, her yapının çevresinde dolaş; gördüğün katları işaretle, sonra belgedeki tarife uyan yapıyı seç.",
      choices: [
        { id: "b1", label: "1. Yapı", ok: false, entityId: "KOMSU_0001" },
        { id: "b2", label: "2. Yapı", ok: false, entityId: "USK026_494" },
        { id: "b3", label: "3. Yapı", ok: false, entityId: "USK084_184" },
        { id: "b4", label: "4. Yapı", ok: true, entityId: "USK001_721" },
      ],
      wrongMsg: "Belgede hem 'üst' hem 'alt' geçiyor. Seçtiğin yapıda ikisi de var mı?",
      wrongById: {
        b1: "1. Yapı yalnız zemin kattan oluşuyor.",
        b2: "2. Yapı yalnız zemin kattan oluşuyor.",
        b3: "3. Yapı yalnız zemin kattan oluşuyor.",
      },
      explain: "Doğru! Belgede hem alt kat (tahtânî) hem üst kat (fevkânî) sayılıyor; dört yapıdan yalnız 4. Yapı iki katlı. 500 yıl önceki evlerin kaç katlı olduğunu işte böyle, belgedeki kelimelerden öğreniyoruz. Üsküdar kayıtlarında üst katlı evler daha pahalıya satılmış: 22 evin ortanca fiyatı 174 altın, üst katı yazılmayan 100 evinki 50 altın.",
    },
    {
      id: "t5", num: 5, outcome: "Bîr (su kuyusu) ve furun (fırın) donatılarını belgeden okuyup evle eşleştirme",
      title: "Belgedeki Evi Bul: Avlulara Yakından Bak",
      layerMode: "realistic",
      focusIds: ["USK084_1175", "USK084_100", "USK084_483", "USK084_610"],
      pins: [
        { id: "USK084_1175", label: "1" },
        { id: "USK084_100",  label: "2" },
        { id: "USK084_483",  label: "3" },
        { id: "USK084_610",  label: "4" },
      ],
      // Avlu öğeleri: [tür, dx, dy] — ev merkezine göre metre; boş yere konur (evlerin ve yolların dışında), yükseklik zeminden okunur.
      // İçerik her evin kendi sicil metninden: 1175 kuyu+helâ · 100 fırın+hadîka+eşcâr · 483 fırın+kuyu+bahçe+eşcâr · 610 yalnız bahçe.
      yards: {
        USK084_1175: { cam: [19, 0, 16], items: [["well", 5, 0]] },
        USK084_100:  { cam: [-3, 19, 16], items: [["oven", -1, 6], ["tree", 4.5, 3], ["tree", -4, 5], ["tree", -5.5, 1]] },
        USK084_483:  { cam: [-3, 19, 16], items: [["well", -1, 5], ["oven", 2, 5.5], ["tree", -5, 1.5], ["tree", 4.5, 2.5]] },
        USK084_610:  { cam: [-12, 15, 16], items: [["bed", -5, 1.5], ["bed", -5, -2]] },
      },
      checklist: ["Kuyu", "Fırın", "Meyve ağacı"],
      entityChoiceMap: { "USK084_1175": "e1", "USK084_100": "e2", "USK084_483": "e3", "USK084_610": "e4" },
      question: "1591 tarihli belge (USK084 #483): '…bir evini ve bir kulübe evi ve iki odayı ve fırını ve kuyuyu ve bahçeyi ve eşcâr-ı müsmire [meyve ağaçları]… müştemil [içeren] olan mülk menzil…' Bu belge hangi evi anlatıyor? Numaralara tıkla, evlerin çevresinde dolaş; avluda gördüklerini işaretle, sonra seç.",
      choices: [
        { id: "e1", label: "1. Ev", ok: false, entityId: "USK084_1175" },
        { id: "e2", label: "2. Ev", ok: false, entityId: "USK084_100" },
        { id: "e3", label: "3. Ev", ok: true,  entityId: "USK084_483" },
        { id: "e4", label: "4. Ev", ok: false, entityId: "USK084_610" },
      ],
      wrongMsg: "Belgede sayılanları tek tek oku ve seçtiğin evin avlusuna yeniden bak. Hepsi orada mı?",
      wrongById: {
        e1: "1. Ev'in avlusunda belgede sayılan fırın yok.",
        e2: "2. Ev'in avlusunda belgede sayılan kuyu yok.",
        e4: "4. Ev'de yalnız ekili bir bahçe var; belgede sayılan yapılar yok.",
      },
      explain: "Doğru! Belgede geçen fırın (furun), kuyu (bîr) ve meyve ağaçları yalnız 3. Ev'in avlusunda bir arada. Kayıtlarda kuyusu ya da fırını olan evler genellikle daha pahalıya satılmıştır.",
    },
    {
      id: "t6", num: 6, outcome: "Kıbleten, şarken, garben, şimâlen yön terimlerini haritada kullanma",
      title: "Belgedeki Yönleri Haritada Bul",
      layerMode: "realistic",
      viewFrom: 270, // güneyden bakış: kuzey ekranda yukarıda
      focusIds: ["USK002_173"],
      pins: [], // evi pusula halkası gösterir; yazı KUZEY etiketini örtüyordu
      showCompassOn: "USK002_173",
      question: "1520 tarihli belge (USK002 #173) bu evin dört yanını sayıyor: 'Kıbleten Kemal Bey bahçesi, şarken Yakub bahçesi, garben tarîk-i âm, şimâlen Balıkçı Yunus evi.' Evin çevresindeki yönlere bak. Evden çıkıp GARBA yürüyen kişi nereye varır, ŞİMÂLDE kim oturur?",
      choices: [
        { id: "a", label: "Garben Kemal Bey'in bahçesi, şimâlen Yakub", ok: false },
        { id: "b", label: "Garben Yakub'un bahçesi, şimâlen Balıkçı Yunus", ok: false },
        { id: "c", label: "Garben tarîk-i âm, şimâlen Balıkçı Yunus", ok: true },
        { id: "d", label: "Garben tarîk-i âm, şimâlen Kemal Bey", ok: false },
      ],
      wrongMsg: "Güneşi düşün: 'şark' doğduğu, 'garp' battığı yöndür. Kıble Üsküdar'dan bakınca güneye düşer. Geriye hangi yön kaldı?",
      wrongById: {
        a: "Kemal Bey'in bahçesi 'kıbleten' yazıyor; kıble garp değil, güneydir.",
        b: "Yakub'un bahçesi 'şarken' yazıyor; şark garp değil, doğudur.",
        d: "Garbı doğru buldun. Ama Kemal Bey 'kıbleten' yazıyor; o güneydir.",
      },
      explain: "Doğru! Garben batı, şimâlen kuzey, şarken doğu, kıbleten güney demektir. Kadı sicillerinde evin yeri numarayla değil, dört yanındaki komşularla anlatılır.",
    },
    {
      id: "t7", num: 7, outcome: "Kıyı İskele çevresi ile yamaç mahalleleri arasındaki mekânsal fark",
      title: "Belgedeki Yeri Bul: Aşçı Dükkânı",
      layerMode: "green",
      focusIds: ["USK005_300", "USK056_295", "USK056_427", "USK084_790"],
      pins: [
        { id: "USK005_300", label: "1. Yapı" },
        { id: "USK056_295", label: "2. Yapı", kay: -1 },
        { id: "USK056_427", label: "3. Yapı", kay: 1 },
        { id: "USK084_790", label: "4. Yapı" },
      ],
      checklist: [],
      pickLabel: "Bunu seç",
      pickHint: "Önce bu yapıya yaklaş",
      entityChoiceMap: { "USK005_300": "k1", "USK056_295": "k2", "USK056_427": "k3", "USK084_790": "k4" },
      question: "Aşçı Halil'in kira belgesi (USK005 #300) dükkânın yerini şöyle anlatıyor: '…iskele kurbunda [yakınında] binâ eylediği kârbânsaray civârında olan tabbâh [aşçı] dükkânı…' Bu dükkân işaretli yapılardan hangisi? 🔍 ile yaklaş, 🎯 Odakla ile yerlerini karşılaştır, sonra seç. (Yapıya tıkla)",
      choices: [
        { id: "k1", label: "1. Yapı", ok: true, entityId: "USK005_300" },
        { id: "k2", label: "2. Yapı", ok: false, entityId: "USK056_295" },
        { id: "k3", label: "3. Yapı", ok: false, entityId: "USK056_427" },
        { id: "k4", label: "4. Yapı", ok: false, entityId: "USK084_790" },
      ],
      wrongMsg: "Belgede yeri tarif eden bir kelime var: 'iskele'. İskele nerede olur?",
      wrongById: {
        k2: "2. Yapı iskeleden çok uzakta, yukarı mahallede.",
        k3: "3. Yapı iskeleden çok uzakta, yukarı mahallede.",
        k4: "4. Yapı iskeleden uzakta, yamaçta.",
      },
      follow: {
        intro: "Doğru, 1. Yapı iskelenin yanında. Şimdi ikinci soru:",
        question: "Öbür üç yapının belgelerinde şunlar geçiyor: 2. Yapı 'bağı ve bağçesi', 3. Yapı 'bahçe', 4. Yapı 'bahçe'. Yapıların haritadaki yerlerine bak. Bu dört kayıt birlikte neyi düşündürür?",
        choices: [
          { id: "f1", label: "Bahçeli evler en çok iskelenin çevresindeydi", ok: false },
          { id: "f2", label: "İşyerleri kıyıya, bahçeli evler yukarı mahallelere yakındı", ok: true },
          { id: "f3", label: "Dükkânlar kıyıdan uzak durur, bağların arasına kurulurdu", ok: false },
          { id: "f4", label: "Kıyıda da yukarıda da aynı tür yapılar vardı", ok: false },
        ],
        wrongMsg: "Önce dükkânın, sonra bahçeli üç evin yerine bak. Hangisi denize yakın, hangisi yukarıda?",
        wrongById: {
          f1: "Bahçesi yazılan üç ev de iskeleden uzakta.",
          f3: "Belgedeki dükkân kıyıda, bağların arasında değil.",
          f4: "Kıyıdaki kayıt dükkân, yukarıdakiler bahçeli ev.",
        },
      },
      explain: "Doğru! Aşçı dükkânı kıyıda, yaklaşık 3 metre yükseklikte; bahçeli üç ev ise 21–51 metrede. Dört kayıt tek başına kanıt sayılmaz, ama Üsküdar'daki genel düzene örnektir.",
    },
    {
      id: "t8", num: 8, outcome: "Vakıf kurumlarının yönetimi ve mütevelli kavramı",
      title: "Belgeyi Oku: Bu Dükkânı Kim, Hangi Yetkiyle Kiraya Verdi?",
      layerMode: "realistic",
      focusIds: ["USK084_713"],
      pins: [{ id: "USK084_713", label: "Vakıf Dükkânı (USK084 #713)" }],
      question: "1591 tarihli belge (USK084 #713) özetle şöyle: 'Gerede Mescidi vakıflarına mütevellî olan Hasan b. Habîb dedi ki: Vakfın dükkânı yandı, yeniden yapmaya vakfın gücü yetmedi. Dükkânı Behrâm yaptı; ona ayda kırk akçeye kiraya verdim.' Hasan dükkânı hangi sıfatla kiraya veriyor?",
      choices: [
        { id: "v1", label: "Dükkânın sahibi olarak; kira kendisine kalır", ok: false },
        { id: "v2", label: "Dükkânı yapan usta olarak; masrafını geri alır", ok: false },
        { id: "v3", label: "Mahkemenin kadısı olarak; kirayı o belirler", ok: false },
        { id: "v4", label: "Vakfın işlerini yürüten görevli olarak; kira vakfa gider", ok: true },
      ],
      wrongMsg: "Belgede Hasan'ın adından hemen önceki kelimelere bak. Dükkân kimin malı?",
      wrongById: {
        v1: "Belgede 'vakfın dükkânı' deniyor; Hasan sahibi değil.",
        v2: "Dükkânı yapan Hasan değil, Behrâm.",
        v3: "Hasan kadı değil; kadının huzurunda konuşan kişi.",
      },
      explain: "Doğru! Vakfın malını yöneten, kirasını toplayan kişiye mütevellî denir. Burada dükkânı kiracı Behrâm yaptırmış, mütevellî Hasan da kira sözleşmesini mahkemede kaydettirmiştir.",
    },
    {
      id: "t9", num: 9, outcome: "Kadınların mülkiyet edinme ve mahkemede hak arama ehliyeti",
      title: "Belgedeki Yeri Bul: Marziye Hâtun'un Bağı",
      layerMode: "realistic",
      focusIds: ["USK026_394", "USK026_355", "USK084_899", "USK026_629"],
      pins: [
        { id: "USK026_394", label: "1" },
        { id: "USK026_355", label: "2" },
        { id: "USK084_899", label: "3" },
        { id: "USK026_629", label: "4" },
      ],
      // İçerik her yerin kendi sicil metninden: 394 bahçe+kuyu · 355 bağ+kuyu+eşcâr · 899 eşcâr · 629 bağ+bostan.
      yards: {
        USK026_394: { cam: [-16, 10, 16], items: [["well", -4, 2.5], ["bed", -1.5, 5]] },
        USK026_355: { cam: [-19, -3, 16], items: [["well", -4, 2.5], ["tree", -2.5, -5], ["vine", -5, -2.5]] },
        USK084_899: { cam: [-3, 19, 16], items: [["tree", -2, 4], ["tree", -4, 2]] },
        USK026_629: { cam: [19, 3, 16], items: [["vine", 4.5, 3], ["bed", 4, -3]] },
      },
      checklist: ["Kuyu", "Meyve ağacı", "Asma"],
      pickLabel: "Burası",
      pickHint: "Önce buraya yaklaş",
      entityChoiceMap: { "USK026_394": "w1", "USK026_355": "w2", "USK084_899": "w3", "USK026_629": "w4" },
      question: "1563 tarihli belge (USK026 #355) Marziye Hâtun'un sattığı yeri anlatıyor: '…bağı… içinde kuyusuyla ve eşcâr-ı müsmiresiyle [meyve ağaçlarıyla]… sekiz bin akçeye…' Bu yer hangisi? Numaralara tıkla, çevresinde dolaş; gördüklerini işaretle, sonra seç.",
      choices: [
        { id: "w1", label: "1. Yer", ok: false, entityId: "USK026_394" },
        { id: "w2", label: "2. Yer", ok: true,  entityId: "USK026_355" },
        { id: "w3", label: "3. Yer", ok: false, entityId: "USK084_899" },
        { id: "w4", label: "4. Yer", ok: false, entityId: "USK026_629" },
      ],
      wrongMsg: "Belgede üç şey sayılıyor. Hepsi seçtiğin yerde var mı? Yeniden yaklaşıp bak.",
      wrongById: {
        w1: "1. Yer'de kuyu var ama asma ve meyve ağacı yok.",
        w3: "3. Yer'de meyve ağaçları var ama asma ve kuyu yok.",
        w4: "4. Yer'de asma var ama kuyu ve meyve ağacı yok.",
      },
      follow: {
        intro: "Doğru, belgedeki bağ 2. Yer. Şimdi ikinci soru:",
        question: "Belge devam ediyor: Mahkemede Marziye Hâtun'un yerine vekili Ahmed Çelebi, Hanî Hâtun'un yerine vekili Ali Çelebi konuşuyor. Bağ 'Hanî Hâtun'a… bey‘ ettik [sattık]' deniyor. Satıştan sonra bağ kimin malı olur?",
        choices: [
          { id: "f1", label: "Ali Çelebi'nin; satışı mahkemede o kabul etti", ok: false },
          { id: "f2", label: "Ahmed Çelebi'nin; mahkemede o konuştu", ok: false },
          { id: "f3", label: "Hanî Hâtun'un; vekili onun adına konuştu", ok: true },
          { id: "f4", label: "İki vekilin ortak malı olur", ok: false },
        ],
        wrongMsg: "Vekil, başkasının adına konuşan kişidir. Bağ kime satılmış?",
        wrongById: {
          f1: "Ali Çelebi kendi adına değil, Hanî Hâtun adına konuşuyor.",
          f2: "Ahmed Çelebi satanın vekili; bağı alan o değil.",
          f4: "Vekiller yalnız temsil ediyor; mal onlara geçmiyor.",
        },
      },
      explain: "Doğru! Bu kayıtta satan da alan da kadındır. Vekilleri konuşsa da mal kadınlarındır. Belge, kadınların kendi adlarına mülk alıp satabildiğini gösterir.",
    },
    {
      id: "t10", num: 10, outcome: "Birincil sicil metninden yorum katmadan kesin mekânsal çıkarım yapma",
      title: "Belge Ne Diyor, Ne Demiyor?",
      layerMode: "realistic",
      focusIds: ["USK084_557"],
      pins: [{ id: "USK084_557", label: "USK084 #557 (Âlemşah Mirası)" }],
      question: "1591 tarihli belge (USK084 #557) kısaltılmış hâliyle: 'Vefât eden Âlemşah bt. Mahmud’dan irs-i şer‘le [mirasla] kalan, bir cânibi tarîk-i hâs, bir cânibi tarîk-i âm ile mahdûd [sınırlı] iki bâb tahtânî ve bir bâb fevkānî evleri sattık.' Yalnız bu satırlara bakarak hangisini KESİN söyleyebiliriz?",
      choices: [
        { id: "a", label: "Âlemşah bu evi kocasından miras almıştı", ok: false },
        { id: "b", label: "Ev hem çıkmaz sokağa hem ana yola komşuydu", ok: true },
        { id: "c", label: "Mirasçılar evi borçlarını ödemek için sattı", ok: false },
        { id: "d", label: "Ev, mahallenin en büyük eviydi", ok: false },
      ],
      wrongMsg: "Bunu belgenin hangi kelimesinden anladın? Kelimeyi gösteremiyorsan o bilgi belgede yoktur.",
      wrongById: {
        a: "Belge evin Âlemşah'tan kaldığını yazıyor; ona kimden geçtiğini yazmıyor.",
        c: "Satış var ama nedeni yazmıyor.",
        d: "Belgede başka evlerle karşılaştırma yok.",
      },
      explain: "Doğru! Kanıtı belgede: 'bir cânibi tarîk-i hâs, bir cânibi tarîk-i âm'. Öbür üçü akla yatkın gelebilir ama bu satırlarda yazmaz. Tarihçi yazmayanı kesin bilgi saymaz.",
    },
    {
      id: "t11", num: 11, outcome: "Borç, kefalet ve şahitlik ağının mahalle sınırını aştığını veriden okuma",
      title: "Belgeyi Oku: Kim Kime Kefil?",
      layerMode: "social",
      focusIds: ["USK084_846", "USK084_100"],
      pins: [
        { id: "USK084_846", label: "Kirişçi Mehmed'in Evi" },
        { id: "USK084_100", label: "Bağlantılı Ev" },
      ],
      highlightArc: ["USK084_846", "USK084_100"],
      question: "1591 tarihli belgede (USK084 #846) Kirişçi Mehmed b. Ömer bir vakıftan 4.500 akçe alıyor, evini de vakfa gösteriyor. Belge şöyle bitiyor: 'medyûn-ı mezbûrun [borçlunun] oğlu Mehmed ve Kirişçi Haydar b. Abdullah… meblağ-ı mezbûra biz kefîl olduk.' Borç ödenmezse vakıf parayı kimden isteyebilir?",
      choices: [
        { id: "a", label: "Belgenin altında adı yazan şahitlerden", ok: false },
        { id: "b", label: "Kaydı tutan mahkeme kâtibinden", ok: false },
        { id: "c", label: "Vakfın mütevellîsinden", ok: false },
        { id: "d", label: "Borçlunun oğlundan ve Kirişçi Haydar'dan", ok: true },
      ],
      wrongMsg: "Belgede 'kefîl olduk' diyenler kim? Kefil, borçlu ödemezse borcu üstlenen kişidir.",
      wrongById: {
        a: "Şahit yalnız gördüğünü doğrular; borcu üstlenmez.",
        b: "Kâtip kaydı yazar; borçla ilgisi yoktur.",
        c: "Mütevellî parayı veren vakfı temsil ediyor.",
      },
      follow: {
        intro: "Doğru; biri oğlu, öbürü kendisi gibi kirişçi. Şimdi ikinci soru:",
        question: `Haritadaki çizgiler borç, kefalet ve şahitlikle bağlı evleri gösterir. Bağlı ev çiftlerinin %${AG.ayni}'u aynı mahalleden; rastgele seçilen ev çiftlerinde bu oran %${AG.rastAyni}. Ortalama uzaklık da yakın: ${AG.uzak} metre ve ${AG.rastUzak} metre. Buna göre hangisi doğru olur?`,
        choices: [
          { id: "f1", label: "Kefil ve şahit başka mahallelerden de oluyordu; bağlar mahalleyle sınırlı değildi", ok: true },
          { id: "f2", label: "Herkes yalnız kendi mahallesinden birine kefil oluyordu", ok: false },
          { id: "f3", label: "Herkes yalnız bitişik komşusuna kefil oluyordu", ok: false },
          { id: "f4", label: "Aynı mahallede oturanlar birbirine hiç kefil olmuyordu", ok: false },
        ],
        wrongMsg: "İki yüzdeyi karşılaştır. Bağlı çiftlerin kaçı aynı mahalleden, kaçı ayrı mahalleden?",
        wrongById: {
          f2: `Bağlı çiftlerin yalnız %${AG.ayni}'u aynı mahalleden; çoğu ayrı mahallelerden.`,
          f3: `Bağlı evlerin arası ortalama ${AG.uzak} metre; bu, bitişik komşu uzaklığı değil.`,
          f4: `Bağlı çiftlerin %${AG.ayni}'u aynı mahalleden; yani aynı mahalleden kefil ve şahit de vardı.`,
        },
      },
      explain: `Doğru! Bağlı çiftlerin %${AG.ayni}'u aynı mahalleden; rastgele seçilen çiftlerde de oran buna yakın (%${AG.rastAyni}). Demek ki borç, kefalet ve şahitlik bağları mahalle sınırında kalmıyordu.`,
    },
    {
      id: "t12", num: 12, outcome: "Kadı sicilleri ve vakıf belgeleriyle bugün olmayan bir yapının yerini belirleme",
      title: "Bugün Olmayan Mescit Nerede?",
      layerMode: "realistic",
      focusIds: [HAMZA.id],
      pins: [{ id: HAMZA.id, label: "Hamza Fakih Mescidi'nin yeri" }],
      question: "Hamza Fakih Mescidi II. Bayezid döneminde ya da daha önce yapılmış. Siciller mahallesini anıyor (ilk kayıt 1523). Mescit bugün yok: Harap olunca yerine Kaptan Paşa Camii yapıldı. Haritadaki halka onun yerini gösteriyor. Yerini nasıl bulabildik?",
      choices: [
        { id: "a", label: "1510 tarihli vakıf belgesinden ve yerine yapılan caminin bilinmesinden", ok: true },
        { id: "b", label: "Mahkeme kâtibi mescidin haritasını çizmiş", ok: false },
        { id: "c", label: "Siciller mescidin koordinatını yazmış", ok: false },
        { id: "d", label: "Çevredeki evlerin fiyatından hesaplandı", ok: false },
      ],
      wrongMsg: "500 yıl önce harita ölçümü ve koordinat yoktu. Yeri anlatan yazılı bir belge ve bugün bildiğimiz bir yapı ara.",
      wrongById: {
        b: "Kâtipler harita çizmedi; yerleri sözle anlattı.",
        c: "Sicillerde koordinat yoktur; komşular ve mahalle yazılır.",
        d: "Fiyat bir evin değerini gösterir, yapının yerini göstermez.",
      },
      explain: "Doğru! Camilerin ve mescitlerin yeri vakıf belgeleriyle ve sonradan yapılan yapılarla bilinebilir. Evlerin yeri ise yalnız mahalle düzeyinde tahmin edilir.",
    },
  ];

  // -------------------------------------------------------------------------
  // 4. Styles: Wide Illustrated Miniature Pop-up (490px) + Clean Task Dock
  // -------------------------------------------------------------------------
  const styleEl = document.createElement("style");
  styleEl.textContent = `
    #pane-3d .hud-top, #pane-3d .hud-bottom { display: none !important; }

    /* FREE EXPLORATION HELPER BANNER & BOTTOM CONTROLS */
    .explore-tip {
      position: absolute; top: 14px; left: 16px; z-index: 16;
      background: rgba(24, 18, 12, 0.88); border: 1px solid rgba(251, 191, 36, 0.45);
      color: #fef3c7; padding: 8px 14px; border-radius: 99px; font-size: 12.5px;
      box-shadow: 0 10px 28px rgba(0,0,0,0.4); backdrop-filter: blur(10px);
      display: flex; align-items: center; gap: 10px;
    }
    .explore-tip.hidden { display: none; }
    .explore-start-btn {
      background: linear-gradient(135deg, #f59e0b, #d97706); color: #1c1106;
      border: none; border-radius: 99px; padding: 5px 12px; font-size: 12px; font-weight: 800; cursor: pointer;
    }
    .explore-start-btn:hover { filter: brightness(1.08); }

    .free-bar {
      position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%); z-index: 17;
      display: none; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px;
      padding: 8px 12px; border-radius: 22px; width: max-content; max-width: calc(100% - 24px);
      background: rgba(22, 17, 12, 0.92); border: 1px solid rgba(251, 191, 36, 0.32);
      box-shadow: 0 12px 32px rgba(0,0,0,0.5); backdrop-filter: blur(12px);
    }
    .free-bar.visible { display: flex; }
    .durak-btn {
      min-height: 36px; padding: 6px 12px; border-radius: 99px;
      border: 1px solid rgba(251,191,36,0.28); background: rgba(255,255,255,0.08);
      color: #fef3c7; font-size: 12.5px; font-weight: 700; cursor: pointer;
      white-space: nowrap; transition: 0.14s;
    }
    .durak-btn:hover { background: rgba(255,255,255,0.16); }
    .durak-btn.active { background: #d9822b; color: #1a1005; border-color: #fde68a; }
    .durak-btn:focus-visible { outline: 2px solid #fbbf24; outline-offset: 2px; }
    .fb-ayarlar { display: flex; flex-direction: column; gap: 8px; width: 100%; }
    .fb-group { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; color: #fde68a; width: 100%; }
    .fb-select {
      flex: 1 1 150px; min-width: 0; max-width: 100%; min-height: 36px;
      background: rgba(255,255,255,0.09); color: #fffbeb; border: 1px solid rgba(251,191,36,0.3);
      border-radius: 99px; padding: 5px 12px; font-size: 12px; font-weight: 600; cursor: pointer; outline: none;
    }
    .fb-toggle {
      align-self: flex-start; min-height: 36px;
      background: rgba(255,255,255,0.08); color: #fef3c7; border: 1px solid rgba(251,191,36,0.28);
      border-radius: 99px; padding: 5px 12px; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .fb-toggle.active { background: #d9822b; color: #1a1005; border-color: #fde68a; }
    .fb-toggle:focus-visible, .fb-select:focus-visible { outline: 2px solid #fbbf24; outline-offset: 2px; }
    @media (max-width: 640px) {
      .free-bar { width: calc(100% - 24px); max-width: calc(100% - 24px); gap: 6px; padding: 8px; border-radius: 16px; }
      .durak-btn { flex: 1 1 auto; padding: 6px 10px; font-size: 12px; }
    }

    .cati-notu {
      position: absolute; left: 12px; bottom: 74px; z-index: 15; pointer-events: none;
      max-width: calc(100% - 24px); padding: 4px 10px; border-radius: 8px;
      background: rgba(22, 17, 12, 0.82); color: #fef3c7; font-size: 11.5px;
    }

    /* v3: WARM IVORY / OTTOMAN MUSEUM ATLAS POP-UP (~308px, Dynamic Non-Occluding) */
    .v3-callout-svg {
      position: absolute; inset: 0; width: 100%; height: 100%;
      z-index: 34; pointer-events: none; opacity: 0; transition: opacity 0.16s ease;
    }
    .mini-popup {
      position: absolute; top: 0; left: 0; width: 308px; max-width: calc(100vw - 28px);
      max-height: calc(100% - 92px); overflow-y: auto; z-index: 35;
      background: linear-gradient(180deg, rgba(253, 250, 243, 0.96) 0%, rgba(246, 239, 226, 0.95) 100%);
      border: 1px solid rgba(154, 120, 68, 0.44);
      border-radius: 15px;
      box-shadow:
        0 20px 46px rgba(28, 20, 11, 0.30),
        0 4px 12px rgba(28, 20, 11, 0.14),
        inset 0 0 0 1px rgba(255, 253, 248, 0.82);
      backdrop-filter: blur(14px);
      color: #231C14;
      padding: 13px 15px 12px;
      display: none; flex-direction: column; gap: 10px;
      will-change: transform;
    }
    .mini-popup.open { display: flex; animation: mpFadeIn 0.18s ease; }
    @keyframes mpFadeIn { from { opacity: 0; } to { opacity: 1; } }

    .hp-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    .hp-meta-tags { display: flex; align-items: center; gap: 7px; min-width: 0; flex-wrap: wrap; }
    .tag-mahalle {
      display: inline-flex; align-items: center; gap: 4px;
      font-size: 10px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;
      color: #70532E; background: rgba(184, 148, 92, 0.16);
      border: 1px solid rgba(164, 128, 72, 0.28);
      padding: 2.5px 8px; border-radius: 999px; white-space: nowrap;
      max-width: 175px; overflow: hidden; text-overflow: ellipsis;
    }
    .tag-comm {
      display: inline-flex; align-items: center; gap: 4.5px;
      font-size: 10.5px; font-weight: 600; color: #356347; white-space: nowrap;
    }
    .comm-dot { width: 6px; height: 6px; border-radius: 50%; background: #3B7052; flex-shrink: 0; }
    .mp-close {
      width: 23px; height: 23px; border-radius: 50%;
      border: 1px solid rgba(138, 110, 72, 0.26);
      background: rgba(138, 110, 72, 0.07); color: #6E5B46;
      font-size: 11px; cursor: pointer; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center; transition: 0.14s;
    }
    .mp-close:hover { background: rgba(168, 70, 43, 0.14); border-color: rgba(168, 70, 43, 0.38); color: #7C2D12; }

    .hp-title-block { display: flex; flex-direction: column; gap: 3px; }
    .mp-title {
      font-family: "Iowan Old Style", "Palatino", "Baskerville", "Georgia", serif;
      font-size: 17.5px; font-weight: 700; color: #1F1710;
      letter-spacing: -0.01em; line-height: 1.22;
    }
    .hp-owner {
      font-size: 11.5px; color: #6C5B47; line-height: 1.35;
      display: flex; align-items: center; gap: 4.5px; flex-wrap: wrap;
    }
    .hp-owner b { color: #362B1E; font-weight: 600; }
    .hp-arrow { color: #A47530; font-weight: 700; }

    .hp-price-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 8px 11px; border-radius: 10px;
      background: linear-gradient(90deg, rgba(226, 204, 160, 0.34) 0%, rgba(238, 226, 198, 0.44) 100%);
      border: 1px solid rgba(176, 138, 74, 0.34);
    }
    .hp-price-strip.muted {
      background: rgba(235, 225, 208, 0.42);
      border-color: rgba(164, 134, 88, 0.24);
      padding: 6.5px 10px;
    }
    .hp-price-muted-txt { font-size: 11px; font-weight: 500; color: #78654E; font-style: italic; }
    .hp-price-left { display: flex; flex-direction: column; line-height: 1.18; min-width: 0; }
    .hp-akce {
      font-family: "Iowan Old Style", "Palatino", "Georgia", serif;
      font-size: 15.5px; font-weight: 700; color: #261C11;
      letter-spacing: -0.01em; white-space: nowrap;
    }
    .hp-sultani { font-size: 10px; font-weight: 500; color: #7A6347; margin-top: 1.5px; white-space: nowrap; }
    .hp-gold-pill {
      display: inline-flex; align-items: center; gap: 4.5px;
      padding: 4.5px 8px; border-radius: 8px;
      background: rgba(255, 251, 242, 0.88);
      border: 1px solid rgba(176, 134, 62, 0.44);
      box-shadow: 0 1px 3px rgba(120, 86, 30, 0.08);
      font-size: 10.8px; font-weight: 700; color: #6B4916;
      white-space: nowrap; flex-shrink: 0;
    }

    .hp-ledger {
      display: grid; grid-template-columns: 1fr 1fr;
      background: rgba(237, 228, 211, 0.48);
      border: 1px solid rgba(164, 134, 88, 0.28);
      border-radius: 11px; overflow: hidden;
    }
    .f-cell { display: flex; align-items: center; gap: 8px; padding: 8px 9px; min-width: 0; }
    .f-cell:nth-child(1) {
      border-right: 1px solid rgba(164, 134, 88, 0.20);
      border-bottom: 1px solid rgba(164, 134, 88, 0.20);
    }
    .f-cell:nth-child(2) { border-bottom: 1px solid rgba(164, 134, 88, 0.20); }
    .f-cell:nth-child(3) { border-right: 1px solid rgba(164, 134, 88, 0.20); }
    .f-cell.is-muted .f-medallion { opacity: 0.62; }
    .f-cell.is-muted .f-txt strong { color: #6E5D4A; font-weight: 600; }

    .f-medallion {
      width: 34px; height: 34px; border-radius: 9px;
      background: #FCF9F2; border: 1px solid rgba(164, 134, 88, 0.26);
      box-shadow: 0 1px 3px rgba(45, 32, 16, 0.06);
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .f-txt { display: flex; flex-direction: column; line-height: 1.18; min-width: 0; }
    .f-txt strong {
      font-size: 12px; font-weight: 700; color: #261D14;
      letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .f-txt small {
      font-size: 10px; font-weight: 500; color: #78654E;
      margin-top: 1.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    .hp-footer {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      padding-top: 8px; border-top: 1px solid rgba(164, 134, 88, 0.24);
    }
    .hp-ref {
      font-size: 10.5px; color: #78654E; font-weight: 500;
      display: flex; align-items: center; gap: 4.5px; min-width: 0;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .hp-ref b { color: #3D3022; font-weight: 600; }
    .hp-more-link {
      font-size: 10.8px; font-weight: 700; color: #7A511D;
      background: rgba(184, 142, 74, 0.14);
      border: 1px solid rgba(168, 126, 58, 0.32);
      padding: 3.5px 9.5px; border-radius: 999px;
      cursor: pointer; white-space: nowrap; flex-shrink: 0; transition: 0.14s;
    }
    .hp-more-link:hover { background: rgba(184, 142, 74, 0.26); }

    .hp-drawer {
      background: rgba(239, 231, 216, 0.56);
      border: 1px solid rgba(164, 134, 88, 0.26);
      border-radius: 10px; padding: 8.5px 10px;
      font-size: 11px; line-height: 1.5; color: #3B2E20;
      max-height: 156px; overflow-y: auto;
      display: flex; flex-direction: column; gap: 6px;
    }
    .hp-drawer[hidden] { display: none; }
    .hp-drawer-bounds {
      font-size: 10px; line-height: 1.45; color: #6E5B45;
      padding-top: 5px; border-top: 1px dashed rgba(164, 134, 88, 0.28);
    }
    .hp-drawer-bounds b { color: #4A3926; }

    /* 12-TASK SCORED CHALLENGE CARD (ONLY in Tab 2: Keşif Görevleri) */
    .task-card {
      position: absolute; top: 14px; left: 16px; width: 372px; max-height: calc(100% - 28px);
      overflow-y: auto; z-index: 19;
      background: rgba(16, 19, 26, 0.95);
      border: 1.5px solid rgba(245, 158, 11, 0.45);
      border-radius: 16px;
      box-shadow: 0 20px 48px rgba(0,0,0,0.6);
      backdrop-filter: blur(16px);
      padding: 15px 16px;
      display: flex; flex-direction: column; gap: 11px;
    }
    .task-card.hidden { display: none; }
    .tk-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .tk-score-pill {
      font-size: 12px; font-weight: 800; font-family: ui-monospace, monospace;
      background: rgba(16,185,129,0.18); border: 1px solid rgba(52,211,153,0.45);
      color: #6ee7b7; padding: 4px 10px; border-radius: 99px;
    }
    .tk-step-pill { font-size: 11.5px; font-weight: 800; color: #fbbf24; }
    .tk-dots { display: grid; grid-template-columns: repeat(12, 1fr); gap: 4px; }
    .tk-dot { height: 6px; border-radius: 99px; border: none; background: rgba(255,255,255,0.14); cursor: pointer; }
    .tk-dot.active { background: #f59e0b; }
    .tk-dot.done { background: #10b981; }
    .tk-dot.half { background: #fbbf24; }
    .tk-title { font-size: 15.5px; font-weight: 800; color: #fff; line-height: 1.28; }
    .tk-q {
      font-size: 12.5px; line-height: 1.52; color: #f8fafc;
      background: rgba(245,158,11,0.10); border-left: 3px solid #f59e0b;
      padding: 10px 12px; border-radius: 0 10px 10px 0;
    }
    .tk-opts { display: flex; flex-direction: column; gap: 6px; }
    .tk-opts.inline-row { flex-direction: row; flex-wrap: wrap; }
    .tk-opts.score-list { max-height: 270px; overflow-y: auto; padding-right: 4px; }
    .tk-opt {
      text-align: left; padding: 8px 11px; border-radius: 9px;
      background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.16);
      color: #f8fafc; font-size: 12px; font-weight: 600; cursor: pointer; transition: 0.14s;
      flex: 1 1 auto;
    }
    .tk-opt:hover:not(:disabled) { background: rgba(245,158,11,0.22); border-color: #fbbf24; }
    .tk-opt.correct { background: rgba(16,185,129,0.26); border-color: #34d399; color: #ecfdf5; font-weight: 800; }
    .tk-opt.wrong { background: rgba(239,68,68,0.20); border-color: #f87171; color: #fecaca; opacity: 0.75; }
    .tk-insp { display: grid; grid-template-columns: auto repeat(var(--n, 3), 1fr) auto; gap: 5px 6px; align-items: center; }
    .tk-insp .hd { font-size: 10.5px; font-weight: 700; color: #cbd5e1; text-align: center; line-height: 1.15; }
    .tk-insp .tk-opt { padding: 7px 9px; white-space: nowrap; }
    .tk-insp .tk-opt.viewing { border-color: #fbbf24; background: rgba(245,158,11,0.22); }
    .tk-insp .tk-opt:disabled:not(.correct):not(.wrong) { opacity: 0.4; cursor: not-allowed; }
    .tk-chk {
      height: 30px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.32); background: rgba(255,255,255,0.04);
      color: #6ee7b7; font-size: 15px; font-weight: 800; cursor: pointer;
    }
    .tk-chk[aria-pressed="true"] { border: 1px solid #34d399; background: rgba(16,185,129,0.22); }
    .tk-feedback {
      display: none; font-size: 12px; line-height: 1.5; padding: 10px 12px; border-radius: 10px;
    }
    .tk-feedback.warn { display: block; background: rgba(245,158,11,0.14); border: 1px solid rgba(245,158,11,0.4); color: #fef3c7; }
    .tk-feedback.ok { display: block; background: rgba(16,185,129,0.14); border: 1px solid rgba(52,211,153,0.45); color: #ecfdf5; }
    .tk-nav { display: flex; gap: 7px; }
    .tk-btn {
      padding: 8px 12px; border-radius: 9px; border: 1px solid rgba(255,255,255,0.16);
      background: rgba(255,255,255,0.07); color: #f1f5f9; font-size: 12px; font-weight: 700; cursor: pointer;
    }
    .tk-btn:disabled { opacity: 0.35; cursor: not-allowed; }
    .tk-btn.primary { flex: 1; background: #10b981; border-color: #34d399; color: #052e16; font-weight: 800; }
  `;
  document.head.appendChild(styleEl);

  const pane3d = document.getElementById("pane-3d");

  // 1) Free Exploration Top Tip (invites clicking houses & streets first!)
  const exploreTip = document.createElement("div");
  exploreTip.className = "explore-tip";
  exploreTip.id = "explore-tip";
  exploreTip.innerHTML = `
    <span>🎨 <strong>Serbest Keşif:</strong> Herhangi bir <strong>Osmanlı evine</strong>, <strong>külliyeye</strong> veya <strong>sokağa</strong> tıklayarak minyatür bilgi kartını açın.</span>
    <button type="button" class="explore-start-btn" id="btn-jump-tasks">🎯 12 Göreve Başla</button>
  `;
  pane3d.appendChild(exploreTip);

  document.getElementById("btn-jump-tasks").addEventListener("click", () => {
    document.querySelector('.mode-tab[data-tab="tour"]')?.click();
  });

  // 2) Ayarlar paneli içine taşınacak serbest mod kontrolleri (başlangıçta gizli değil)
  const fbAyarlar = document.createElement("div");
  fbAyarlar.className = "fb-ayarlar";
  fbAyarlar.id = "fb-ayarlar";
  fbAyarlar.innerHTML = `
    <label class="fb-group">📍 Bölge:
      <select class="fb-select" id="fb-cam">
        <option value="iskele">İskele & Mihrimah</option>
        <option value="rum">Rum Mehmed Paşa</option>
        <option value="gulfem">Gülfem & Çarşı</option>
        <option value="selman">Selman Ağa & Kepçe</option>
        <option value="kusbakisi">Kuşbakışı Üsküdar</option>
      </select>
    </label>
    <label class="fb-group">🎨 Katman:
      <select class="fb-select" id="fb-layer">
        <option value="realistic">Minyatür Şehir Görünümü</option>
        <option value="street">Tarîk-i Hâs vs. Tarîk-i Âm</option>
        <option value="price">Ev Değerleri (Altın)</option>
        <option value="well">Su Kuyuları (Bîr)</option>
        <option value="green">Üzüm Bağı vs. Bostan</option>
        <option value="women">Kadın Mülkiyeti (%${Number(solvedData.analytics_16c?.women_cleaned?.women_pct || 0).toLocaleString("tr-TR")})</option>
        <option value="social">Borç & Kefalet Ağı</option>
        <option value="community">Topluluk & Komşuluk</option>
        <option value="evidence">Tahmin Çemberleri</option>
      </select>
    </label>
    <button type="button" class="fb-toggle" id="fb-labels">Sokak Tabelaları</button>
  `;
  pane3d.appendChild(fbAyarlar);

  // 3) Free Exploration Bottom Bar (yalnız 5 durak)
  const freeBar = document.createElement("div");
  freeBar.className = "free-bar visible";
  freeBar.id = "free-bar";
  freeBar.innerHTML = `
    <button type="button" class="durak-btn active" data-durak="iskele" aria-pressed="true">⛵ İskele</button>
    <button type="button" class="durak-btn" data-durak="mihrimah" aria-pressed="false">🕌 Mihrimah</button>
    <button type="button" class="durak-btn" data-durak="carsi" aria-pressed="false">🧺 Çarşı</button>
    <button type="button" class="durak-btn" data-durak="cikmaz" aria-pressed="false">🚪 Çıkmaz sokak</button>
    <button type="button" class="durak-btn" data-durak="avlu" aria-pressed="false">🏡 Ev ve avlu</button>
  `;
  pane3d.appendChild(freeBar);

  const catiNotu = document.createElement("div");
  catiNotu.className = "cati-notu";
  catiNotu.textContent = "Canlı kiremit: sicilde kaydı olan ev · Soluk kiremit: boşluğu dolduran ev";
  catiNotu.hidden = !ctx.yeniGorunum;
  pane3d.appendChild(catiNotu);

  // 3) v3 Warm Ivory Museum Atlas Pop-up + Dynamic Non-Occluding SVG Callout Overlay
  const calloutSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  calloutSvg.setAttribute("class", "v3-callout-svg");
  calloutSvg.setAttribute("aria-hidden", "true");
  calloutSvg.innerHTML = `
    <defs>
      <filter id="v3SoftGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.2" result="blur" />
        <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      <linearGradient id="v3BrassLine" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#E5BE6B" stop-opacity="0.95" />
        <stop offset="100%" stop-color="#F7EFE0" stop-opacity="0.95" />
      </linearGradient>
    </defs>
    <path id="v3-callout-path" fill="none" stroke="url(#v3BrassLine)" stroke-width="1.85" filter="url(#v3SoftGlow)" />
    <circle id="v3-pin-halo" r="7.5" fill="rgba(252, 248, 239, 0.36)" />
    <circle id="v3-pin-core" r="4.2" fill="#C9923B" stroke="#FCF9F2" stroke-width="1.8" />
    <circle id="v3-card-dot" r="3.4" fill="#FCF9F2" stroke="#B6853A" stroke-width="1.5" />
  `;
  pane3d.appendChild(calloutSvg);

  const popup = document.createElement("aside");
  popup.className = "mini-popup";
  popup.id = "bld-popup";
  popup.setAttribute("role", "dialog");
  popup.innerHTML = `
    <div class="hp-top">
      <div class="hp-meta-tags">
        <span class="tag-mahalle" id="hp-mahalle-tag">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#8C6635" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
          <span id="hp-mahalle-txt">Üsküdar</span>
        </span>
        <span class="tag-comm" id="hp-comm-tag"><span class="comm-dot" id="hp-comm-dot"></span><span id="hp-comm-txt"></span></span>
      </div>
      <button type="button" class="mp-close" id="mp-close" aria-label="Kapat">✕</button>
    </div>

    <div class="hp-title-block">
      <h3 class="mp-title" id="mp-title"></h3>
      <div class="hp-owner" id="hp-owner"></div>
    </div>

    <div class="hp-price-strip" id="hp-price-strip"></div>

    <div class="hp-ledger" id="hp-ledger"></div>

    <div class="hp-footer" id="hp-footer">
      <div class="hp-ref">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#8C6635" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>
        <span id="hp-ref-txt"></span>
      </div>
      <button type="button" class="hp-more-link" id="hp-more-btn" aria-expanded="false">Sicil Özeti →</button>
    </div>

    <div class="hp-drawer" id="hp-drawer" hidden>
      <p id="hp-drawer-text"></p>
      <div class="hp-drawer-bounds" id="hp-drawer-bounds"></div>
    </div>
  `;
  pane3d.appendChild(popup);

  let popupTarget = null; // { anchorWorld: Vector3, boxWorld: Box3 }

  function closeHousePopup(clearSceneSelection = false) {
    popup.classList.remove("open");
    calloutSvg.style.opacity = "0";
    popupTarget = null;
    if (clearSceneSelection && subMode === "free") {
      lockedRoads.clear();
      miniatureWorld?.highlightRoads(null);
      clearGroup(selectionGroup);
      setOutlinedEntities?.([]);
    }
  }

  document.getElementById("mp-close").addEventListener("click", () => closeHousePopup(true));
  document.getElementById("hp-more-btn").addEventListener("click", () => {
    const drawer = document.getElementById("hp-drawer");
    const btn = document.getElementById("hp-more-btn");
    const willOpen = drawer.hidden;
    drawer.hidden = !willOpen;
    btn.setAttribute("aria-expanded", String(willOpen));
    btn.textContent = willOpen ? (btn.dataset.openLabel || "Sicil Özeti ↑") : (btn.dataset.closedLabel || "Sicil Özeti →");
    updatePopupPosition();
  });
  window.addEventListener("keydown", e => {
    if (e.key === "Escape" && popup.classList.contains("open")) closeHousePopup(true);
  });

  // 4) 12-Task Scored Challenge Card (hidden on startup!)
  const taskCard = document.createElement("section");
  taskCard.className = "task-card hidden";
  taskCard.id = "tour-dock";
  taskCard.innerHTML = `
    <div class="tk-head">
      <span class="tk-step-pill" id="tk-step">GÖREV 1 / 12</span>
      <span class="tk-score-pill" id="tk-score">Skor: 0 / 120</span>
    </div>
    <div class="tk-dots" id="tk-dots"></div>
    <h2 class="tk-title" id="tk-title"></h2>
    <div class="tk-q" id="tk-q"></div>
    <div class="tk-opts" id="tk-opts"></div>
    <div class="tk-feedback" id="tk-feedback"></div>
    <div class="tk-nav">
      <button type="button" class="tk-btn" id="tk-prev">← Önceki</button>
      <button type="button" class="tk-btn" id="tk-focus" title="Kamerayı Odakla">🎯 Odakla</button>
      <button type="button" class="tk-btn primary" id="tk-next">Sonraki Görev →</button>
    </div>
  `;
  pane3d.appendChild(taskCard);

  // -------------------------------------------------------------------------
  // 5. 3D Markers, Pins & Locked Road Highlights
  // -------------------------------------------------------------------------
  const questGroup = new THREE.Group();
  scene.add(questGroup);
  const selectionGroup = new THREE.Group();
  scene.add(selectionGroup);

  const questClickables = [];
  const animatedRings = [];
  const lockedRoads = new Map(); // roadIndex -> { color, opacity }

  if (labelGroup) labelGroup.visible = false;

  function clearGroup(grp) {
    while (grp.children.length) {
      const ch = grp.children[grp.children.length - 1];
      grp.remove(ch);
      ch.traverse(o => o.geometry?.dispose?.());
    }
  }

  function makePinSprite(text, bg, border, scaleW = 15) {
    const c = document.createElement("canvas");
    c.width = 384; c.height = 86;
    const g = c.getContext("2d");
    g.font = "800 28px -apple-system, BlinkMacSystemFont, Inter, sans-serif";
    const tw = Math.min(366, g.measureText(text).width + 42);
    const x0 = (384 - tw) * 0.5;
    g.fillStyle = bg;
    g.strokeStyle = border;
    g.lineWidth = 4.5;
    g.beginPath();
    g.roundRect(x0, 11, tw, 64, 32);
    g.fill();
    g.stroke();
    g.fillStyle = "#fffbeb";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 192, 44, 346);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    sp.scale.set(scaleW, scaleW * (86 / 384), 1);
    sp.renderOrder = 38;
    return sp;
  }

  // "2. Yapı" gibi etiketler numara rozeti, diğerleri sabit boyutlu yazı olur (uzaktan da okunur)
  function makeTaskLabel(label) {
    if (/^\d/.test(label)) return makeBadgeSprite(String(parseInt(label, 10)));
    const sp = makePinSprite(label, "rgba(24,18,12,0.95)", "#fde68a", 0.26);
    sp.material.sizeAttenuation = false;
    return sp;
  }

  // Uzaklıktan bağımsız, hep okunur ev numarası
  function makeBadgeSprite(text) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fillStyle = "rgba(24,18,12,0.95)";
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = "#fbbf24";
    g.stroke();
    g.fillStyle = "#fffbeb";
    g.font = "800 72px -apple-system, BlinkMacSystemFont, Inter, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 64, 69);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false }));
    sp.scale.set(0.046, 0.046, 1);
    sp.renderOrder = 38;
    return sp;
  }

  // Avlu modelleri (taş kuyu, tuğla fırın, meyve ağacı, ekili tarh)
  let yardMats = null;
  function getYardMats() {
    if (yardMats) return yardMats;
    const masonry = (base, joint, rows, cols, tone) => {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const g = c.getContext("2d");
      g.fillStyle = joint;
      g.fillRect(0, 0, 256, 256);
      const rh = 256 / rows, cw = 256 / cols;
      for (let r = 0; r < rows; r++) {
        for (let k = -1; k <= cols; k++) {
          const v = ((r * 37 + ((k + cols) % cols) * 61) % 17) / 17 - 0.5;
          g.fillStyle = `hsl(${base[0]}, ${base[1]}%, ${base[2] + v * tone}%)`;
          g.fillRect(k * cw + (r % 2) * cw * 0.5 + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };
    const std = o => new THREE.MeshStandardMaterial({ roughness: 0.92, ...o });
    yardMats = {
      stone: std({ map: masonry([36, 12, 62], "#6f675b", 4, 9, 20) }),
      brick: std({ map: masonry([14, 46, 44], "#b9a48a", 9, 11, 16) }),
      rim: std({ color: 0xbdb3a2 }),
      wood: std({ color: 0x5b3d24 }),
      roof: std({ color: 0x8a4a2f }),
      dark: std({ color: 0x120d0a, side: THREE.DoubleSide }),
      ember: std({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 0.9 }),
      water: std({ color: 0x244a5c, roughness: 0.15 }),
      leaf: std({ color: 0x4f7a34 }),
      leaf2: std({ color: 0x64913f }),
      fruit: std({ color: 0xd2452b, roughness: 0.5 }),
      grape: std({ color: 0x5b2a6e, roughness: 0.45 }),
      soil: std({ color: 0x5a4028 }),
    };
    return yardMats;
  }

  function buildYardItem(kind) {
    const M = getYardMats();
    const g = new THREE.Group();
    const add = (geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    if (kind === "well") {
      add(new THREE.CylinderGeometry(1.0, 1.08, 1.0, 24, 1, true), M.stone, 0, 0.5);
      add(new THREE.CylinderGeometry(0.76, 0.76, 1.0, 24, 1, true), M.dark, 0, 0.5);
      add(new THREE.CircleGeometry(0.76, 24), M.water, 0, 0.45).rotation.x = -Math.PI / 2;
      add(new THREE.TorusGeometry(0.9, 0.15, 8, 28), M.rim, 0, 1.02).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.15, 2.5, 0.15), M.wood, s * 1.05, 1.25);
      add(new THREE.CylinderGeometry(0.1, 0.1, 2.3, 10), M.wood, 0, 1.95).rotation.z = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.022, 0.022, 0.75, 6), M.wood, 0, 1.58);
      add(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 12), M.wood, 0, 1.12);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(2.7, 0.08, 0.95), M.roof, 0, 2.62, s * 0.38).rotation.x = s * 0.6;
    } else if (kind === "oven") {
      add(new THREE.BoxGeometry(2.7, 0.8, 2.5), M.stone, 0, 0.4);
      add(new THREE.SphereGeometry(1.18, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.brick, 0, 0.8);
      add(new THREE.CylinderGeometry(0.58, 0.58, 0.5, 22, 1, false, -Math.PI / 2, Math.PI), M.brick, 0, 0.82, 1.0).rotation.x = -Math.PI / 2;
      add(new THREE.CircleGeometry(0.42, 20, 0, Math.PI), M.dark, 0, 0.83, 1.262);
      add(new THREE.CircleGeometry(0.2, 14, 0, Math.PI), M.ember, 0, 0.84, 1.27);
      add(new THREE.BoxGeometry(0.42, 1.25, 0.42), M.brick, 0, 2.1, -0.5);
    } else if (kind === "tree") {
      add(new THREE.CylinderGeometry(0.13, 0.22, 1.9, 8), M.wood, 0, 0.95);
      const blobs = [[0, 2.7, 0, 1.15], [0.75, 2.35, 0.3, 0.8], [-0.7, 2.4, 0.35, 0.82], [0.1, 2.35, -0.75, 0.82], [0, 3.35, 0.1, 0.72]];
      blobs.forEach(([x, y, z, r], i) => {
        add(new THREE.IcosahedronGeometry(r, 1), i % 2 ? M.leaf2 : M.leaf, x, y, z).rotation.y = i;
        for (let k = 0; k < 6; k++) {
          const a = k * 1.05 + i, u = 0.35 * Math.sin(k * 2.1 + i);
          const h = Math.sqrt(1 - u * u);
          add(new THREE.SphereGeometry(0.13, 8, 6), M.fruit, x + Math.cos(a) * h * r * 0.97, y + u * r, z + Math.sin(a) * h * r * 0.97);
        }
      });
    } else if (kind === "vine") {
      add(new THREE.BoxGeometry(2.6, 0.16, 3.2), M.soil, 0, 0.05);
      for (let i = 0; i < 2; i++) {
        const x = -0.7 + i * 1.4;
        for (const z of [-1.4, 0, 1.4]) add(new THREE.CylinderGeometry(0.05, 0.06, 1.7, 6), M.wood, x, 0.85, z);
        add(new THREE.CylinderGeometry(0.025, 0.025, 2.9, 5), M.wood, x, 1.45, 0).rotation.x = Math.PI / 2;
        for (let k = 0; k < 6; k++) {
          const z = -1.25 + k * 0.5;
          add(new THREE.IcosahedronGeometry(0.34, 0), k % 2 ? M.leaf : M.leaf2, x, 1.4, z).rotation.y = k;
          for (let n = 0; n < 5; n++) add(new THREE.SphereGeometry(0.075, 6, 5), M.grape, x + (i ? 0.3 : -0.3) + (n % 2) * 0.09, 1.12 - n * 0.075, z);
        }
      }
    } else if (kind === "bed") {
      add(new THREE.BoxGeometry(2.3, 0.22, 3.2), M.soil, 0, 0.08);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) add(new THREE.IcosahedronGeometry(0.2, 0), k % 2 ? M.leaf : M.leaf2, -0.72 + i * 0.72, 0.3, -1.3 + k * 0.52);
    }
    return g;
  }

  // Zemin yüksekliği: GLB zemin yüzeylerine yukarıdan ışın atılır
  const zeminIsini = new THREE.Raycaster();
  function groundZ(x, y, yedek) {
    const zeminler = ["ENV_USKUDAR_TERRAIN", "ENV_YAMAC_CIMEN", "ENV_MEYDAN_KALDIRIM"].map(ad => scene.getObjectByName(ad)).filter(Boolean);
    zeminIsini.set(b2t(x, y, 400), new THREE.Vector3(0, -1, 0));
    const vurus = zeminIsini.intersectObjects(zeminler, true)[0];
    return vurus ? vurus.point.y : yedek;
  }

  function spawnYards(task) {
    for (const [id, yard] of Object.entries(task.yards)) {
      const item = getRec(id)?.item;
      if (!item) continue;
      const cam = b2t(item.x + yard.cam[0], item.y + yard.cam[1], 0);
      yard.items.forEach(([kind, dx, dy], i) => {
        const z = groundZ(item.x + dx, item.y + dy, item.z);
        const g = buildYardItem(kind);
        g.position.copy(b2t(item.x + dx, item.y + dy, z));
        // Ağız/ön yüz yaklaşma kamerasına baksın
        g.rotation.y = kind === "tree" ? i * 1.3 : Math.atan2(cam.x - g.position.x, cam.z - g.position.z);
        questGroup.add(g);
      });
    }
  }

  function inspectHouse(choiceId) {
    const task = TASKS[taskIdx];
    const entityId = task.choices.find(c => c.id === choiceId)?.entityId;
    const item = getRec(entityId)?.item;
    const yard = task.yards?.[entityId];
    if (!item) return;
    const st = progressByTask.get(task.id) || { solved: false, points: 0, wrongSet: new Set(), pickedId: null };
    st.visited = (st.visited || new Set()).add(choiceId);
    st.viewing = choiceId;
    progressByTask.set(task.id, st);
    orbitAround(item, yard);
    renderInspectRows(task, st);
  }

  // Eve yaklaşır, sonra çevresinde yavaşça döner; ekrana dokununca dönüş durur
  function orbitAround(item, yard) {
    const n = yard?.items.length || 0;
    const ax = n ? (yard.items.reduce((s, it) => s + it[1], 0) / n) * 0.5 : 0;
    const ay = n ? (yard.items.reduce((s, it) => s + it[2], 0) / n) * 0.5 : 0;
    const [cx, cy, cz] = yard?.cam || [16, -16, 13];
    // Komşu çatılar evi örtmesin diye dönüş, yaklaşma konumundan biraz daha yüksek ve geniştir
    const r = Math.max(19, Math.hypot(cx, cy), Math.max(item.w || 0, item.d || 0) * 1.5);
    const a = Math.atan2(cy, cx);
    setCameraFlight(
      b2t(item.x + ax + Math.cos(a) * r, item.y + ay + Math.sin(a) * r, item.z + Math.max(cz, (item.h || 6.5) + 9)),
      b2t(item.x + ax, item.y + ay, item.z + 2.2),
      true
    );
  }

  function renderInspectRows(task, st) {
    const optsEl = document.getElementById("tk-opts");
    optsEl.className = "tk-insp";
    optsEl.style.gridTemplateColumns = task.checklist.length ? "" : "1fr 1fr"; // repeat(0) geçersiz
    optsEl.style.setProperty("--n", task.checklist.length);
    optsEl.innerHTML = "";
    const cell = (tag, cls, text) => {
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = text;
      if (tag === "button") el.type = "button";
      optsEl.appendChild(el);
      return el;
    };
    cell("span", "hd", "Yaklaş");
    task.checklist.forEach(c => cell("span", "hd", c));
    cell("span", "hd", "Cevap");
    st.checks = st.checks || {};
    for (const ch of task.choices) {
      const go = cell("button", "tk-opt" + (st.viewing === ch.id ? " viewing" : ""), `🔍 ${ch.label}`);
      go.addEventListener("click", () => inspectHouse(ch.id));
      task.checklist.forEach((name, i) => {
        const key = `${ch.id}_${i}`;
        const b = cell("button", "tk-chk", st.checks[key] ? "✓" : "");
        b.setAttribute("aria-label", `${ch.label}: ${name}`);
        b.setAttribute("aria-pressed", String(Boolean(st.checks[key])));
        b.addEventListener("click", () => {
          st.checks[key] = !st.checks[key];
          progressByTask.set(task.id, st);
          b.textContent = st.checks[key] ? "✓" : "";
          b.setAttribute("aria-pressed", String(st.checks[key]));
        });
      });
      const isWrong = st.wrongSet.has(ch.id);
      const isRight = st.solved && ch.id === st.pickedId;
      const pick = cell("button", "tk-opt" + (isRight ? " correct" : "") + (isWrong ? " wrong" : ""), (isRight ? "✓ " : "") + (task.pickLabel || "Bu ev"));
      pick.setAttribute("aria-label", `Cevabım ${ch.label}`);
      pick.disabled = st.solved || isWrong || !st.visited?.has(ch.id);
      if (!st.visited?.has(ch.id)) pick.title = task.pickHint || "Önce bu eve yaklaş";
      pick.addEventListener("click", () => evaluateChoice(ch.id));
    }
  }

  // Bazı görevler iki adımlıdır: önce haritada bul (task), sonra belge sorusu (task.follow)
  function stepOf(task, st) {
    return task.follow && st?.found ? task.follow : task;
  }

  function getRec(id) {
    if (id === HAMZA.id) {
      HAMZA.z = groundZ(HAMZA.x, HAMZA.y, 12);
      return { item: HAMZA, isAnchor: true };
    }
    if (anchorById.has(id)) return { item: anchorById.get(id), isAnchor: true };
    if (parcelById.has(id)) return { item: parcelById.get(id), isAnchor: false };
    return null;
  }

  function show3DCompassAround(item, onlyDirections = false) {
    clearGroup(selectionGroup);
    const r = Math.max(9, Math.min(24, item.error_m || 15));
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.9, r, 48),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(b2t(item.x, item.y, item.z + 0.75));
    selectionGroup.add(ring);

    const ys = item.yonlu_sinirlar;
    if (ys) {
      const dirs = [
        ["kuzey", "Şimâlen (K)", 0, 16, "ŞİMÂLEN"],
        ["guney", "Kıbleten (G)", 0, -16, "KIBLETEN"],
        ["dogu", "Şarken (D)", 16, 0, "ŞARKEN"],
        ["bati", "Garben (B)", -16, 0, "GARBEN"],
      ];
      for (const [k, lbl, dx, dy, plain] of dirs) {
        if (!ys[k]) continue;
        const sp = makePinSprite(onlyDirections ? plain : `${lbl}: ${cleanNames(ys[k]).slice(0, 15)}`, "rgba(24,18,12,0.94)", "#fbbf24", onlyDirections ? 0.2 : 16.5);
        if (onlyDirections) sp.material.sizeAttenuation = false;
        sp.position.copy(b2t(item.x + dx, item.y + dy, item.z + 9));
        selectionGroup.add(sp);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 6. v3 Warm Ivory Museum Atlas Pop-up Renderers & Dynamic 2D Projection
  // -------------------------------------------------------------------------
  const V3_ICONS = {
    goldCoin: `<svg width="14" height="14" viewBox="0 0 24 24" fill="#E8C16D" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9.5" fill="#E8C16D" stroke="#9C6E21" stroke-width="1.8"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#9C6E21" stroke-width="1.1" stroke-dasharray="2 1.6"/></svg>`,
    fevkani: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><polygon points="3.5,11.2 16,4 28.5,11.2" fill="#C86446" fill-opacity="0.32" stroke="#A8462B" stroke-width="1.7" stroke-linejoin="round"/><rect x="5.5" y="11.2" width="21" height="8.3" rx="0.7" fill="#EBDCC4" fill-opacity="0.65" stroke="#6B4C35" stroke-width="1.5"/><rect x="8" y="13.3" width="3.2" height="4.1" rx="0.4" fill="#8C583A"/><rect x="14.4" y="13.3" width="3.2" height="4.1" rx="0.4" fill="#8C583A"/><rect x="20.8" y="13.3" width="3.2" height="4.1" rx="0.4" fill="#8C583A"/><path d="M8.8 22.3L5.8 19.5M23.2 22.3L26.2 19.5" stroke="#6B4C35" stroke-width="1.6" stroke-linecap="round"/><rect x="8.8" y="19.5" width="14.4" height="8.5" fill="#D8C7AC" fill-opacity="0.6" stroke="#6B4C35" stroke-width="1.5"/><path d="M13.9 28V23.8a2.1 2.1 0 0 1 4.2 0V28" fill="#9E6240" fill-opacity="0.45" stroke="#6B4C35" stroke-width="1.4"/></svg>`,
    tahtani: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><polygon points="4.5,14.5 16,6.8 27.5,14.5" fill="#C86446" fill-opacity="0.32" stroke="#A8462B" stroke-width="1.7" stroke-linejoin="round"/><rect x="6.8" y="14.5" width="18.4" height="13" rx="0.7" fill="#EBDCC4" fill-opacity="0.65" stroke="#6B4C35" stroke-width="1.5"/><rect x="9.2" y="17.2" width="3.5" height="4.2" rx="0.4" fill="#8C583A"/><rect x="19.3" y="17.2" width="3.5" height="4.2" rx="0.4" fill="#8C583A"/><path d="M13.9 27.5V22.4a2.1 2.1 0 0 1 4.2 0v5.1" fill="#9E6240" fill-opacity="0.45" stroke="#6B4C35" stroke-width="1.4"/></svg>`,
    dukkan: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><polygon points="3.5,13 16,6.2 28.5,13" fill="#C86446" fill-opacity="0.34" stroke="#A8462B" stroke-width="1.7" stroke-linejoin="round"/><rect x="6" y="13" width="20" height="14.5" fill="#EBDCC4" fill-opacity="0.65" stroke="#6B4C35" stroke-width="1.5"/><path d="M6 17h20" stroke="#A8462B" stroke-width="1.4"/><rect x="8.5" y="19.2" width="6.5" height="8.3" fill="#9E6240" fill-opacity="0.38" stroke="#6B4C35" stroke-width="1.3"/><rect x="17" y="19.2" width="6.5" height="5.2" fill="#8C583A" fill-opacity="0.45" stroke="#6B4C35" stroke-width="1.3"/></svg>`,
    kulliye: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8.5 16.5a7.5 6.5 0 0 1 15 0Z" fill="#7D94A6" fill-opacity="0.36" stroke="#3E586B" stroke-width="1.5"/><rect x="7" y="16.5" width="18" height="10.8" fill="#E8DFCE" stroke="#6B563E" stroke-width="1.5"/><rect x="4.2" y="7" width="2.6" height="20.3" fill="#E8DFCE" stroke="#6B563E" stroke-width="1.3"/><polygon points="4.2,7 5.5,3.5 6.8,7" fill="#3E586B"/><path d="M13.5 27.3v-5a2.5 2.5 0 0 1 5 0v5" fill="#8C6635" fill-opacity="0.35" stroke="#6B563E" stroke-width="1.3"/></svg>`,
    well: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 8.5L16 3.8L26 8.5" stroke="#7A5A3A" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.8 7.6V20M23.2 7.6V20" stroke="#7A5A3A" stroke-width="1.6" stroke-linecap="round"/><path d="M8.8 11.2H23.2M23.2 11.2H26V14" stroke="#5A422A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="16" y1="11.2" x2="16" y2="15" stroke="#5A422A" stroke-width="1.4"/><polygon points="13.5,15 18.5,15 17.8,18.8 14.2,18.8" fill="#2A7B9B" fill-opacity="0.38" stroke="#1D627D" stroke-width="1.5" stroke-linejoin="round"/><rect x="6.5" y="20" width="19" height="2.3" rx="0.9" fill="#D8CEBC" stroke="#1D627D" stroke-width="1.4"/><rect x="7.5" y="22.3" width="17" height="5.7" rx="0.9" fill="#2A7B9B" fill-opacity="0.16" stroke="#1D627D" stroke-width="1.5"/><path d="M7.5 25.2H24.5M13.2 22.3V25.2M18.8 25.2V28" stroke="#1D627D" stroke-width="1.1" opacity="0.75"/></svg>`,
    noWell: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="6.5" y="18.5" width="19" height="2.4" rx="0.9" fill="#E5DDD0" stroke="#8C7B66" stroke-width="1.4"/><rect x="7.5" y="20.9" width="17" height="6.6" rx="0.9" fill="#EFE9DE" stroke="#8C7B66" stroke-width="1.4"/><path d="M7.5 24.2H24.5M13.5 20.9V24.2M18.5 24.2V27.5" stroke="#9C8C78" stroke-width="1.1"/></svg>`,
    oven: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="5" y="21.5" width="22" height="6" rx="1" fill="#DFD1BC" stroke="#6B4C35" stroke-width="1.5"/><path d="M7 21.5a9 9.5 0 0 1 18 0Z" fill="#C86446" fill-opacity="0.34" stroke="#A8462B" stroke-width="1.6"/><path d="M13 21.5v-4a3 3 0 0 1 6 0v4" fill="#D9822B" fill-opacity="0.55" stroke="#7C2D12" stroke-width="1.4"/><rect x="20" y="8" width="3.2" height="6.5" fill="#C86446" fill-opacity="0.3" stroke="#A8462B" stroke-width="1.3"/></svg>`,
    stable: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><polygon points="4.5,13 16,6.5 27.5,13" fill="#C9B393" fill-opacity="0.45" stroke="#7A5835" stroke-width="1.6" stroke-linejoin="round"/><rect x="6.5" y="13" width="19" height="14.5" fill="#EFE6D6" stroke="#7A5835" stroke-width="1.5"/><rect x="11.5" y="17" width="9" height="10.5" fill="#B69368" fill-opacity="0.32" stroke="#7A5835" stroke-width="1.4"/><path d="M11.5 17l9 10.5M20.5 17l-9 10.5" stroke="#7A5835" stroke-width="1.1"/></svg>`,
    garden: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10.5 22.2C8.1 17.6 8.4 9.6 10.5 4.2C12.6 9.6 12.9 17.6 10.5 22.2Z" fill="#3B7052" fill-opacity="0.38" stroke="#2D5A40" stroke-width="1.5" stroke-linejoin="round"/><line x1="10.5" y1="11.5" x2="10.5" y2="23" stroke="#2D5A40" stroke-width="1.3"/><circle cx="20.8" cy="13.8" r="5" fill="#5A8F69" fill-opacity="0.34" stroke="#2D5A40" stroke-width="1.5"/><line x1="20.8" y1="18.8" x2="20.8" y2="23" stroke="#6B4F35" stroke-width="1.6" stroke-linecap="round"/><rect x="4.8" y="22.8" width="22.4" height="5.2" rx="0.9" fill="#DFD3BE" stroke="#6E5A42" stroke-width="1.5"/><path d="M4.8 25.4H27.2M12 22.8V25.4M19.8 25.4V28" stroke="#857056" stroke-width="1.1"/></svg>`,
    vineyard: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6.5 23V9.5M25.5 23V9.5M5 11.5h22" stroke="#6B4F35" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="15" r="2.2" fill="#7A4462" fill-opacity="0.55" stroke="#5E2D48" stroke-width="1.2"/><circle cx="15.5" cy="15" r="2.2" fill="#7A4462" fill-opacity="0.55" stroke="#5E2D48" stroke-width="1.2"/><circle cx="13.8" cy="18.2" r="2.2" fill="#7A4462" fill-opacity="0.55" stroke="#5E2D48" stroke-width="1.2"/><path d="M19.5 14c1.5-2 4.5-1.5 4.5 1-1.8 1.5-3.8 1-4.5-1Z" fill="#3B7052" fill-opacity="0.45" stroke="#2D5A40" stroke-width="1.3"/><rect x="4.8" y="23" width="22.4" height="4.8" rx="0.9" fill="#DFD3BE" stroke="#6E5A42" stroke-width="1.4"/></svg>`,
    courtyard: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11 21.5C8.9 17.5 9.2 10.5 11 5.8C12.8 10.5 13.1 17.5 11 21.5Z" fill="#3B7052" fill-opacity="0.28" stroke="#3D664D" stroke-width="1.4" stroke-linejoin="round"/><rect x="4.8" y="19.5" width="22.4" height="8.2" rx="1" fill="#E5DAC7" stroke="#6E5A42" stroke-width="1.5"/><path d="M17.5 27.7v-4.6a2.3 2.3 0 0 1 4.6 0v4.6" fill="#9E7649" fill-opacity="0.35" stroke="#6E5A42" stroke-width="1.3"/><path d="M4.8 23.5H16.5" stroke="#857056" stroke-width="1.1"/></svg>`,
    tarikAm: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4.5 25.8L11.2 6.5V10.2L6 28Z" fill="#C9B393" fill-opacity="0.55" stroke="#7A5835" stroke-width="1.4" stroke-linejoin="round"/><path d="M27.5 25.8L20.8 6.5V10.2L26 28Z" fill="#C9B393" fill-opacity="0.55" stroke="#7A5835" stroke-width="1.4" stroke-linejoin="round"/><polygon points="11.2,10.2 20.8,10.2 26,28 6,28" fill="#E6D8C0" fill-opacity="0.65" stroke="#7A5835" stroke-width="1.4" stroke-linejoin="round"/><rect x="12.3" y="12.2" width="3.2" height="2.2" rx="0.8" fill="#B69368" fill-opacity="0.65" stroke="#7A5835" stroke-width="0.9"/><rect x="16.6" y="12.2" width="3.1" height="2.2" rx="0.8" fill="#B69368" fill-opacity="0.65" stroke="#7A5835" stroke-width="0.9"/><rect x="10.6" y="16.2" width="3.5" height="2.5" rx="0.9" fill="#B69368" fill-opacity="0.7" stroke="#7A5835" stroke-width="0.9"/><rect x="15.0" y="16.2" width="3.3" height="2.5" rx="0.9" fill="#B69368" fill-opacity="0.7" stroke="#7A5835" stroke-width="0.9"/><rect x="19.2" y="16.2" width="2.4" height="2.5" rx="0.9" fill="#B69368" fill-opacity="0.7" stroke="#7A5835" stroke-width="0.9"/><rect x="8.8" y="20.8" width="4.1" height="2.9" rx="1" fill="#B69368" fill-opacity="0.75" stroke="#7A5835" stroke-width="1"/><rect x="14.0" y="20.8" width="4.1" height="2.9" rx="1" fill="#B69368" fill-opacity="0.75" stroke="#7A5835" stroke-width="1"/><rect x="19.2" y="20.8" width="3.9" height="2.9" rx="1" fill="#B69368" fill-opacity="0.75" stroke="#7A5835" stroke-width="1"/></svg>`,
    tarikHas: `<svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="9.5" y="6.2" width="13" height="6.2" rx="0.6" fill="#D5C2A5" stroke="#7A5835" stroke-width="1.4"/><path d="M14.3 12.4V9.5a1.7 1.7 0 0 1 3.4 0v2.9" fill="#8C583A" fill-opacity="0.5" stroke="#6B4C35" stroke-width="1.2"/><path d="M4.8 26.2L9.5 8.5v3.9L6.2 28Z" fill="#C9B393" fill-opacity="0.55" stroke="#7A5835" stroke-width="1.4" stroke-linejoin="round"/><path d="M27.2 26.2L22.5 8.5v3.9L25.8 28Z" fill="#C9B393" fill-opacity="0.55" stroke="#7A5835" stroke-width="1.4" stroke-linejoin="round"/><polygon points="9.5,12.4 22.5,12.4 25.8,28 6.2,28" fill="#E6D8C0" fill-opacity="0.65" stroke="#7A5835" stroke-width="1.4" stroke-linejoin="round"/><rect x="11" y="15.2" width="4.2" height="2.6" rx="0.8" fill="#B69368" fill-opacity="0.7" stroke="#7A5835" stroke-width="0.9"/><rect x="16.6" y="15.2" width="4.2" height="2.6" rx="0.8" fill="#B69368" fill-opacity="0.7" stroke="#7A5835" stroke-width="0.9"/><rect x="9.2" y="20.4" width="5.6" height="3.2" rx="1" fill="#B69368" fill-opacity="0.75" stroke="#7A5835" stroke-width="1"/><rect x="16.8" y="20.4" width="5.8" height="3.2" rx="1" fill="#B69368" fill-opacity="0.75" stroke="#7A5835" stroke-width="1"/></svg>`,
  };

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function shortMahalleName(raw) {
    if (!raw) return "Üsküdar";
    return String(raw)
      .replace(/\s*\([^)]*\)/g, "")
      .split("/")[0]
      .trim()
      .replace(/\s+Mahallesi$/i, " Mah.");
  }

  function formatSicilRef(sicilRaw, hukum, yil) {
    const m = String(sicilRaw || "").match(/(\d+)/);
    const sTxt = m ? `Sicil ${Number(m[1])}` : (sicilRaw ? String(sicilRaw).toUpperCase() : "Sicil");
    const hTxt = hukum ? ` · Hüküm ${hukum}` : "";
    const yTxt = yil ? ` · ${yil}` : "";
    return { bold: `${sTxt}${hTxt}`, year: yTxt };
  }

  function trimPersonLabel(name, maxLen = 24) {
    if (!name) return "";
    let s = String(name)
      .replace(/\s+eş-şehîr.*$/i, "")
      .replace(/\s+eş-şehir.*$/i, "")
      .replace(/\s+nâm\s+.*$/i, "")
      .replace(/\s*\([^)]*\)/g, "")
      .trim();
    if (s.length > maxLen) {
      const cut = s.split(/\s+(?:b\.|bt\.|v\.)\s+/)[0].trim();
      if (cut && cut.length >= 3 && cut.length <= maxLen) s = cut;
      else s = s.slice(0, maxLen - 1).trim() + "…";
    }
    return s;
  }

  function derivePopupHeader(item, isAnchor) {
    if (isAnchor) {
      const belgeYer = item.evidence_tier === "belge_yer";
      const isLost = item.evidence_tier === "lost_waqf_anchor";
      return {
        mahalle: shortMahalleName(item.mahalle),
        commLabel: belgeYer ? "Belgeden Bilinen Yer" : isLost ? "Kayıp Vakıf Adayı" : item.evidence_tier === "tahmini_capa" ? "Tahminî Konum" : item.evidence_tier === "ayakta_yaklasik" ? "Ayakta Vakıf Yapısı" : "Vakıf Külliyesi",
        commColor: "#6B5335",
        title: item.name || "Tarihî Yapı",
        ownerHTML: belgeYer
          ? `<span>II. Bayezid dönemi vakfiyesinden kayıtlı konum</span>`
          : item.year
          ? `<span>Kuruluş:</span> <b>~${escapeHTML(item.year)}</b> <span>· Kamusal Vakıf Eseri</span>`
          : `<span>Sicil kaydında geçen vakıf eseri</span>`,
      };
    }

    const cinfo = communityData?.parcels?.[item.id];
    const commMap = {
      muslim: { label: "Müslüman", color: "#3B7052" },
      gayrimuslim: { label: "Gayrimüslim", color: "#2A6B82" },
      muhtedi: { label: "Mühtedi", color: "#8C6229" },
    };
    const comm = commMap[cinfo?.topluluk] || (item.evidence_tier === "neighbor"
      ? { label: "Komşu Kaydı", color: "#78654E" }
      : { label: "Sicil Kaydı", color: "#78654E" });

    const propWord = item.building_type === "dukkan"
      ? "Dükkânı"
      : item.has_vineyard && !item.has_upper_floor && (item.floors || 1) < 2
        ? "Bağı"
        : item.has_garden_only && !item.has_upper_floor
          ? "Bahçesi"
          : "Evi";

    if (item.evidence_tier === "neighbor") {
      const cleanTitle = (item.baslik || "Komşu Mülkü").split("(")[0].trim();
      const srcId = (item.source_docs && item.source_docs[0]) || "";
      return {
        mahalle: shortMahalleName(item.mahalle_belge || item.mahalle),
        commLabel: comm.label,
        commColor: comm.color,
        title: cleanTitle,
        ownerHTML: `<span>Bitişik sicil sınır tarifinden kayıtlı komşu${srcId ? ` (${escapeHTML(srcId)})` : ""}</span>`,
      };
    }

    const rawClause = (item.baslik || "")
      .split(/\s+(?:Oldur ki|Tafsîl oldur|Vech-i|Kaziyye|Kazıyye|Sicill-i|Şehide|Şehir|Mahrûse|Mahmiye|Mahmiyye|Sebeb-i|Bundan akdem|\[Bundan\]|Budur ki|Husûs-ı|\(…\))/)[0]
      .trim();
    const clause = (rawClause.match(/^(.+?(?:sattığı|sattıkları|satılan|satıldığı|satdığı|edildiği|olduğu|verildiği|verilmesi|vakfettiği|kiraladığı|paylaştığı|aldığı))(?=\s|$|[.,;])/i)?.[1] || rawClause).trim();

    // Try extracting "Seller'in ... Buyer'a/e ... sattığı"
    const saleMatch = clause.match(/^(.+?)[’'](?:nın|nin|nun|nün|ın|in|un|ün),?\s+(?:.+?\s+)?((?:el-Hâc\s+)?[A-ZÇĞİÖŞÜÂÎÛ][^,]+?)[’'](?:ya|ye|a|e)\s+(?:[^,]+?\s+)?(?:sattığı|sattıkları|satdığı)(?=\s|$|[.,;])/i);
    if (saleMatch) {
      const sellerFull = saleMatch[1].replace(/^(?:Üsküdar[’']da\s+|vefat eden\s+)/i, "").trim();
      let buyerFull = saleMatch[2]
        .replace(/^(?:evini|bağını|bahçesini|dükkânını|dükkanını|ahırını|mülkünü|hissesini|eşi|karısı|kocası|kardeşi|oğlu|kızı)\s+/i, "")
        .replace(/^(?:evini|bağını|bahçesini|eşi|karısı|kocası|kardeşi)\s+/i, "")
        .trim();
      const sellerShort = trimPersonLabel(sellerFull, 23);
      const buyerShort = trimPersonLabel(buyerFull, 21);
      const titleOwner = trimPersonLabel(cinfo?.kisi || sellerFull, 22);
      return {
        mahalle: shortMahalleName(item.mahalle_belge || item.mahalle),
        commLabel: comm.label,
        commColor: comm.color,
        title: `${titleOwner} ${propWord}`,
        ownerHTML: `<span>Satış:</span> <b>${escapeHTML(sellerShort)}</b> <span class="hp-arrow">→</span> <b>${escapeHTML(buyerShort)}</b>`,
      };
    }

    const fallbackPerson = trimPersonLabel(cinfo?.kisi, 22);
    const shortClause = cleanNames(clause).slice(0, 62) + (cleanNames(clause).length > 62 ? "…" : "");
    return {
      mahalle: shortMahalleName(item.mahalle_belge || item.mahalle),
      commLabel: comm.label,
      commColor: comm.color,
      title: fallbackPerson ? `${fallbackPerson} ${propWord}` : `${shortMahalleName(item.mahalle)} Mülkü`,
      ownerHTML: `<span>${escapeHTML(shortClause || "16. yüzyıl kadı sicili mülkiyet kaydı")}</span>`,
    };
  }

  function renderPriceStripHTML(item, isAnchor) {
    const strip = document.getElementById("hp-price-strip");
    if (isAnchor) {
      strip.className = "hp-price-strip muted";
      strip.innerHTML = `<span class="hp-price-muted-txt">${item.evidence_tier === "belge_yer" ? "Günümüze ulaşmayan vakıf yeri (bina çizilmedi)" : "Kamusal Vakıf Eseri · Alım-satıma konu değil"}</span>`;
      return;
    }

    const hasAkce = typeof item.fiyat_akce === "number" && Number.isFinite(item.fiyat_akce) && item.fiyat_akce > 0;
    const hasSultani = typeof item.fiyat_altin === "number" && Number.isFinite(item.fiyat_altin) && item.fiyat_altin > 0;
    const sultani = hasSultani
      ? Number(item.fiyat_altin.toFixed(1))
      : hasAkce
        ? Number((item.fiyat_akce / 55).toFixed(1))
        : null;

    if (!sultani || !Number.isFinite(sultani) || sultani <= 0) {
      strip.className = "hp-price-strip muted";
      strip.innerHTML = `<span class="hp-price-muted-txt">Bedel kaydı sicilde belirtilmemiş</span>`;
      return;
    }

    // 1 Sultânî ≈ 3,45 g saf altın; 1 Cumhuriyet Altını ≈ 6,615 g saf altın
    const cumhVal = sultani * (3.45 / 6.615);
    const cumhTxt = cumhVal >= 10
      ? Math.round(cumhVal).toLocaleString("tr-TR")
      : cumhVal.toFixed(1).replace(".", ",");
    const sultTxt = sultani.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
    const akceConsistent = hasAkce && (!hasSultani || item.fiyat_akce >= sultani * 35);

    strip.className = "hp-price-strip";
    strip.innerHTML = `
      <div class="hp-price-left">
        <div class="hp-akce">${akceConsistent ? `${Math.round(item.fiyat_akce).toLocaleString("tr-TR")} Akçe` : `${sultTxt} Sultânî`}</div>
        <div class="hp-sultani">${akceConsistent ? `${sultTxt} Sultânî Altını` : "Osmanlı Altın Sikkesi"}</div>
      </div>
      <div class="hp-gold-pill">${V3_ICONS.goldCoin} ≈ ${cumhTxt} Cumhuriyet Altını</div>
    `;
  }

  function renderLedgerHTML(item, isAnchor) {
    let cells;
    if (isAnchor) {
      const belgeYer = item.evidence_tier === "belge_yer";
      const typeLabel = String(item.type || "Külliye");
      cells = [
        { icon: V3_ICONS.kulliye, title: belgeYer ? "Mescit Yeri" : (typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1)), sub: "Vakıf Yapısı" },
        { icon: V3_ICONS.well, title: item.year ? `~${item.year}` : "Bilinmiyor", sub: "Kuruluş Dönemi" },
        { icon: V3_ICONS.garden, title: item.error_m > 0 ? "Tahminî Konum" : "Kesin Konum", sub: `Rakım ~${Math.round(item.z || 8)} m` },
        { icon: V3_ICONS.tarikAm, title: "Tarîk-i Âm", sub: "Kamusal Merkez" },
      ];
    } else {
      const isTwoFloor = (item.floors || 1) >= 2 || Boolean(item.has_upper_floor);
      const cell1 = item.building_type === "dukkan"
        ? { icon: V3_ICONS.dukkan, title: "Dükkân", sub: "Çarşı Yapısı" }
        : isTwoFloor
          ? { icon: V3_ICONS.fevkani, title: "Fevkânî", sub: "2 Katlı Ev" }
          : { icon: V3_ICONS.tahtani, title: "Tahtânî", sub: "Tek Katlı Ev" };

      const cell2 = item.has_well
        ? { icon: V3_ICONS.well, title: "Su Kuyusu", sub: "Avluda Bîr" }
        : item.has_oven
          ? { icon: V3_ICONS.oven, title: "Furun", sub: "Özel Fırın" }
          : item.has_stable
            ? { icon: V3_ICONS.stable, title: "Âhûr", sub: "Müstakil Ahır" }
            : { icon: V3_ICONS.noWell, title: "Kuyu Kaydı Yok", sub: "Sicilde Geçmiyor", muted: true };

      const cell3 = item.has_vineyard
        ? { icon: V3_ICONS.vineyard, title: "Bâğ", sub: "Üzüm Bağı" }
        : (item.has_garden || item.has_garden_only)
          ? { icon: V3_ICONS.garden, title: "Bahçeli", sub: "Taş Avlulu" }
          : { icon: V3_ICONS.courtyard, title: "Avlulu Hane", sub: "Mahalle İçi" };

      const cell4 = item.street_access === "tarik_has"
        ? { icon: V3_ICONS.tarikHas, title: "Tarîk-i Hâs", sub: "Çıkmaz Sokak" }
        : item.street_access === "tarik_am"
          ? { icon: V3_ICONS.tarikAm, title: "Tarîk-i Âm", sub: "Ana Yol" }
          : { icon: V3_ICONS.tarikAm, title: "Sokak", sub: "Mahalle Yolu" };

      cells = [cell1, cell2, cell3, cell4];
    }

    document.getElementById("hp-ledger").innerHTML = cells.map(c => `
      <div class="f-cell${c.muted ? " is-muted" : ""}">
        <span class="f-medallion">${c.icon}</span>
        <div class="f-txt">
          <strong>${escapeHTML(c.title)}</strong>
          <small>${escapeHTML(c.sub)}</small>
        </div>
      </div>
    `).join("");
  }

  function computeEntityWorldTarget(item) {
    const meshes = meshesByEntityId?.get(item.id);
    const box = new THREE.Box3();
    if (meshes && meshes.length) {
      for (const m of meshes) {
        m.updateWorldMatrix(true, false);
        box.expandByObject(m);
      }
    }
    if (!box.isEmpty() && Number.isFinite(box.min.x)) {
      const center = new THREE.Vector3();
      box.getCenter(center);
      const spanY = Math.max(2.5, box.max.y - box.min.y);
      const anchorWorld = new THREE.Vector3(center.x, box.min.y + spanY * 0.80, center.z);
      const groundWorld = new THREE.Vector3(center.x, box.min.y + 0.32, center.z);
      const radius = Math.max(5.5, Math.min(20, Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) * 0.54));
      return { anchorWorld, boxWorld: box, groundWorld, radius };
    }

    const gz = groundZ(item.x || 0, item.y || 0, item.z || 8);
    const hw = (item.w || 9) * 0.5;
    const hd = (item.d || 8) * 0.5;
    const h = Math.max(3, item.h || 7.5);
    const base = new THREE.Vector3(item.x || 0, gz, -(item.y || 0));
    box.min.set(base.x - hw, base.y, base.z - hd);
    box.max.set(base.x + hw, base.y + h, base.z + hd);
    return {
      anchorWorld: new THREE.Vector3(base.x, base.y + h * 0.80, base.z),
      boxWorld: box,
      groundWorld: new THREE.Vector3(base.x, base.y + 0.32, base.z),
      radius: Math.max(6, Math.min(18, Math.hypot(hw, hd) * 1.15)),
    };
  }

  function showSelectionHalo(target) {
    clearGroup(selectionGroup);
    if (!target?.groundWorld) return;
    const r = target.radius || 8;
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.55, r, 56),
      new THREE.MeshBasicMaterial({ color: 0xE8C26E, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.copy(target.groundWorld);
    selectionGroup.add(outer);

    const inner = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(1.5, r - 1.75), Math.max(1.8, r - 1.45), 56),
      new THREE.MeshBasicMaterial({ color: 0xFAF1DC, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    inner.rotation.x = -Math.PI / 2;
    inner.position.copy(target.groundWorld);
    selectionGroup.add(inner);
  }

  const _projV = new THREE.Vector3();
  const _cornerV = new THREE.Vector3();
  function updatePopupPosition() {
    if (!popup.classList.contains("open") || !popupTarget) return;
    const W = pane3d.clientWidth || window.innerWidth;
    const H = pane3d.clientHeight || window.innerHeight;
    if (!W || !H) return;

    calloutSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    _projV.copy(popupTarget.anchorWorld).project(camera);
    if (_projV.z > 1 || _projV.z < -1 || Math.abs(_projV.x) > 1.35 || Math.abs(_projV.y) > 1.35) {
      calloutSvg.style.opacity = "0";
      return;
    }

    const pinX = (_projV.x * 0.5 + 0.5) * W;
    const pinY = (-_projV.y * 0.5 + 0.5) * H;

    // Project 3D bounding box corners to guarantee zero overlap with the clicked house
    let bLeft = pinX - 24, bRight = pinX + 24, bTop = pinY - 20, bBottom = pinY + 30;
    const bx = popupTarget.boxWorld;
    if (bx && !bx.isEmpty()) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, valid = 0;
      for (let ix = 0; ix < 2; ix++) {
        for (let iy = 0; iy < 2; iy++) {
          for (let iz = 0; iz < 2; iz++) {
            _cornerV.set(
              ix ? bx.max.x : bx.min.x,
              iy ? bx.max.y : bx.min.y,
              iz ? bx.max.z : bx.min.z
            ).project(camera);
            if (_cornerV.z <= 1) {
              const sx = (_cornerV.x * 0.5 + 0.5) * W;
              const sy = (-_cornerV.y * 0.5 + 0.5) * H;
              minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
              minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
              valid++;
            }
          }
        }
      }
      if (valid >= 2) {
        bLeft = Math.max(pinX - 185, minX);
        bRight = Math.min(pinX + 185, maxX);
        bTop = Math.max(pinY - 170, minY);
        bBottom = Math.min(pinY + 190, maxY);
      }
    }

    const cardW = popup.offsetWidth || 308;
    const cardH = popup.offsetHeight || 274;
    const padX = 14;
    const padBottom = 80;

    if (W < 560) {
      const mLeft = Math.max(10, Math.round((W - cardW) * 0.5));
      popup.style.transform = `translate3d(${mLeft}px, 56px, 0)`;
      calloutSvg.style.opacity = "0";
      return;
    }

    const gap = 42;
    const spaceRight = (W - padX) - (bRight + gap);
    const spaceLeft = (bLeft - gap) - padX;
    let placeRight;
    if (pinX < W * 0.52) {
      placeRight = spaceRight >= cardW || spaceRight >= spaceLeft;
    } else {
      placeRight = spaceLeft < cardW && spaceRight > spaceLeft;
    }

    let cardLeft;
    if (placeRight) {
      cardLeft = Math.min(W - cardW - padX, Math.max(bRight + gap, pinX + 54));
    } else {
      cardLeft = Math.max(padX, Math.min(bLeft - cardW - gap, pinX - cardW - 54));
    }

    const tipVisible = !exploreTip.classList.contains("hidden");
    const minTop = (!placeRight && cardLeft < 470 && tipVisible) ? 58 : 16;
    const maxTop = Math.max(minTop, H - cardH - padBottom);
    const cardTop = Math.min(maxTop, Math.max(minTop, pinY - cardH * 0.42));

    popup.style.transform = `translate3d(${Math.round(cardLeft)}px, ${Math.round(cardTop)}px, 0)`;

    // Check if clamped card inadvertently touches pin; if not, render graceful curved callout
    const cardRight = cardLeft + cardW;
    const overlapsPin = pinX >= cardLeft - 6 && pinX <= cardRight + 6 && pinY >= cardTop - 6 && pinY <= cardTop + cardH + 6;
    if (overlapsPin || pinX < -40 || pinX > W + 40 || pinY < -40 || pinY > H + 40) {
      calloutSvg.style.opacity = "0";
      return;
    }

    const edgeX = placeRight ? cardLeft : cardRight;
    const edgeY = Math.min(cardTop + cardH - 26, Math.max(cardTop + 26, cardTop + cardH * 0.37));
    const startX = placeRight
      ? Math.min(edgeX - 14, Math.max(pinX, Math.min(bRight - 6, pinX + 26)))
      : Math.max(edgeX + 14, Math.min(pinX, Math.max(bLeft + 6, pinX - 26)));
    const startY = pinY;
    const dx = edgeX - startX;
    const c1x = startX + dx * 0.42;
    const c2x = startX + dx * 0.58;

    document.getElementById("v3-callout-path").setAttribute(
      "d",
      `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${c1x.toFixed(1)} ${startY.toFixed(1)}, ${c2x.toFixed(1)} ${edgeY.toFixed(1)}, ${edgeX.toFixed(1)} ${edgeY.toFixed(1)}`
    );
    const halo = document.getElementById("v3-pin-halo");
    const core = document.getElementById("v3-pin-core");
    const dot = document.getElementById("v3-card-dot");
    halo.setAttribute("cx", startX.toFixed(1));
    halo.setAttribute("cy", startY.toFixed(1));
    core.setAttribute("cx", startX.toFixed(1));
    core.setAttribute("cy", startY.toFixed(1));
    dot.setAttribute("cx", edgeX.toFixed(1));
    dot.setAttribute("cy", edgeY.toFixed(1));
    calloutSvg.style.opacity = "1";
  }
  window.addEventListener("resize", updatePopupPosition);

  function openIllustratedHousePopup(item, isAnchor = false) {
    lockedRoads.clear();
    miniatureWorld?.highlightRoads(null);
    setOutlinedEntities?.([item.id]);

    const target = computeEntityWorldTarget(item);
    popupTarget = target;
    showSelectionHalo(target);

    const hdr = derivePopupHeader(item, isAnchor);
    document.getElementById("hp-mahalle-txt").textContent = hdr.mahalle;
    document.getElementById("hp-comm-txt").textContent = hdr.commLabel;
    document.getElementById("hp-comm-tag").style.color = hdr.commColor;
    document.getElementById("hp-comm-dot").style.background = hdr.commColor;
    document.getElementById("mp-title").textContent = hdr.title;
    document.getElementById("hp-owner").innerHTML = hdr.ownerHTML;

    renderPriceStripHTML(item, isAnchor);
    renderLedgerHTML(item, isAnchor);

    // Footer & Closed-by-Default Sicil Özeti Drawer
    const refEl = document.getElementById("hp-ref-txt");
    const moreBtn = document.getElementById("hp-more-btn");
    const drawer = document.getElementById("hp-drawer");
    const drawerTxt = document.getElementById("hp-drawer-text");
    const drawerBounds = document.getElementById("hp-drawer-bounds");

    drawer.hidden = true;
    moreBtn.setAttribute("aria-expanded", "false");

    if (isAnchor) {
      refEl.innerHTML = item.evidence_tier === "belge_yer"
        ? `<b>1510 Vakfiyesi</b> · Tarihî Kayıt`
        : item.year ? `<b>Tarihî Çapa</b> · ~${escapeHTML(item.year)}` : `<b>Sicil Kaydı</b>`;
      moreBtn.dataset.closedLabel = "Bilgi Özeti →";
      moreBtn.dataset.openLabel = "Bilgi Özeti ↑";
      moreBtn.textContent = "Bilgi Özeti →";
      drawerTxt.textContent = item.desc || `${item.name}, 16. yüzyıl Üsküdar mahalle dokusunun temel nirengi yapılarındandır.`;
      drawerBounds.hidden = true;
      drawerBounds.innerHTML = "";
    } else if (item.evidence_tier === "neighbor") {
      const srcDoc = (item.source_docs && item.source_docs[0]) || "";
      const srcParcel = srcDoc ? parcelById.get(srcDoc) : null;
      const fRef = formatSicilRef(srcParcel?.sicil || srcDoc.split("_")[0], srcParcel?.hukum || srcDoc.split("_")[1], srcParcel?.yil_miladi || item.yil_miladi);
      refEl.innerHTML = `<b>${escapeHTML(fRef.bold)}</b>${escapeHTML(fRef.year)}`;
      moreBtn.dataset.closedLabel = "Sicil Özeti →";
      moreBtn.dataset.openLabel = "Sicil Özeti ↑";
      moreBtn.textContent = "Sicil Özeti →";
      drawerTxt.textContent = item.metin_ozet || item.baslik || "Komşu parsel sınır kaydından türetilmiştir.";
      drawerBounds.hidden = true;
      drawerBounds.innerHTML = "";
    } else {
      const fRef = formatSicilRef(item.sicil, item.hukum, item.yil_miladi);
      refEl.innerHTML = `<b>${escapeHTML(fRef.bold)}</b>${escapeHTML(fRef.year)}`;
      moreBtn.dataset.closedLabel = "Sicil Özeti →";
      moreBtn.dataset.openLabel = "Sicil Özeti ↑";
      moreBtn.textContent = "Sicil Özeti →";
      const varakNote = item.varak ? `[Varak ${item.varak}] ` : "";
      drawerTxt.textContent = `${varakNote}${item.metin_ozet || item.baslik || "Sicil özeti bulunamadı."}`;

      const b = getEffectiveBoundaries(item);
      drawerBounds.hidden = false;
      drawerBounds.innerHTML = `<b>Sınırlar:</b> Şimâl: ${escapeHTML(b.kuzey)} · Kıble: ${escapeHTML(b.guney)} · Şark: ${escapeHTML(b.dogu)} · Garb: ${escapeHTML(b.bati)}`;
    }

    popup.classList.add("open");
    updatePopupPosition();
  }

  function openIllustratedRoadPopup(roadIndex) {
    const road = solvedData.roads?.[roadIndex];
    if (!road) return;
    clearGroup(selectionGroup);
    setOutlinedEntities?.([]);

    const isCul = road.street_type === "culdesac";
    const isMain = road.street_type === "main";
    lockedRoads.clear();
    lockedRoads.set(roadIndex, { color: isCul ? 0xd97706 : 0xe5be6b, opacity: 0.76 });
    miniatureWorld?.highlightRoads(lockedRoads);

    const pts = road.points || [];
    const midPt = pts.length ? pts[Math.floor(pts.length / 2)] : [0, 0];
    const gz = groundZ(midPt[0], midPt[1], 10);
    const anchorWorld = new THREE.Vector3(midPt[0], gz + 2.2, -midPt[1]);
    const box = new THREE.Box3(
      new THREE.Vector3(anchorWorld.x - 4, gz, anchorWorld.z - 4),
      new THREE.Vector3(anchorWorld.x + 4, gz + 3.5, anchorWorld.z + 4)
    );
    popupTarget = { anchorWorld, boxWorld: box };

    document.getElementById("hp-mahalle-txt").textContent = isCul ? "Tarîk-i Hâs" : "Tarîk-i Âm";
    document.getElementById("hp-comm-txt").textContent = isCul ? "Çıkmaz Sokak" : (isMain ? "Ana Cadde" : "Mahalle Yolu");
    document.getElementById("hp-comm-tag").style.color = "#70532E";
    document.getElementById("hp-comm-dot").style.background = "#8C6635";
    document.getElementById("mp-title").textContent = road.name || "1550 Üsküdar Sokağı";
    document.getElementById("hp-owner").innerHTML = isCul
      ? `<span>Yalnızca sokak sakinlerinin kullandığı özel çıkmaz yol</span>`
      : `<span>Mahalleleri, çarşıyı ve iskeleyi bağlayan açık geçiş yolu</span>`;

    const strip = document.getElementById("hp-price-strip");
    strip.className = "hp-price-strip muted";
    strip.innerHTML = `<span class="hp-price-muted-txt">${isCul ? "Sicillerde 'tarîk-i hâs' olarak kaydedilen mahrem sokak" : "Sicillerde 'tarîk-i âm' olarak kaydedilen umumi yol"}</span>`;

    const roadCells = isCul
      ? [
          { icon: V3_ICONS.tarikHas, title: "Tarîk-i Hâs", sub: "Çıkmaz Sokak" },
          { icon: V3_ICONS.courtyard, title: "Kapalı Uç", sub: "Ortak Avlu Hissi" },
          { icon: V3_ICONS.fevkani, title: "Mahremiyet", sub: "Komşu Güvenliği" },
          { icon: V3_ICONS.garden, title: "16. Yüzyıl", sub: "Kadı Sicili Kaydı" },
        ]
      : [
          { icon: V3_ICONS.tarikAm, title: "Tarîk-i Âm", sub: "Ana Yol" },
          { icon: V3_ICONS.kulliye, title: "İki Ucu Açık", sub: "Umumi Geçiş" },
          { icon: V3_ICONS.dukkan, title: "Çarşı & Vakıf", sub: "Ulaşım Damarı" },
          { icon: V3_ICONS.garden, title: "16. Yüzyıl", sub: "Kadı Sicili Kaydı" },
        ];

    document.getElementById("hp-ledger").innerHTML = roadCells.map(c => `
      <div class="f-cell">
        <span class="f-medallion">${c.icon}</span>
        <div class="f-txt">
          <strong>${escapeHTML(c.title)}</strong>
          <small>${escapeHTML(c.sub)}</small>
        </div>
      </div>
    `).join("");

    document.getElementById("hp-ref-txt").innerHTML = `<b>16. Yüzyıl Sokak Dokusu</b> · Üsküdar`;
    const moreBtn = document.getElementById("hp-more-btn");
    const drawer = document.getElementById("hp-drawer");
    drawer.hidden = true;
    moreBtn.setAttribute("aria-expanded", "false");
    moreBtn.dataset.closedLabel = "Yol Notu →";
    moreBtn.dataset.openLabel = "Yol Notu ↑";
    moreBtn.textContent = "Yol Notu →";
    document.getElementById("hp-drawer-text").textContent = isCul
      ? "Osmanlı kadı sicillerinde özel sokak adı yazılmaz; çıkmaz sokaklar 'tarîk-i hâs' diye anılır ve yabancı geçişini keserek komşu hanelere sakin bir iç alan sağlardı."
      : "Kadı sicillerinde 'tarîk-i âm' olarak geçen umumi yollar, herkesin serbestçe gelip geçtiği, çeşme, mescit ve çarşılarla bütünleşen ana ulaşım eksenleridir.";
    document.getElementById("hp-drawer-bounds").hidden = true;

    popup.classList.add("open");
    updatePopupPosition();
  }

  // -------------------------------------------------------------------------
  // 7. 12-Task Scored Engine & Scorecard (120 Points)
  // -------------------------------------------------------------------------
  let subMode = "free"; // STARTS IN FREE EXPLORATION!
  let taskIdx = 0;
  // progressByTask.get(id) = { solved: bool, points: 0|5|10, wrongSet: Set<choiceId>, pickedId: string|null, showScorecard?: bool }
  const progressByTask = new Map();
  let showingScorecard = false;

  function totalScore() {
    let sum = 0, solvedCnt = 0;
    for (const v of progressByTask.values()) {
      sum += v.points || 0;
      if (v.solved) solvedCnt++;
    }
    return { sum, solvedCnt };
  }

  function updateHeaderScore() {
    const { sum } = totalScore();
    const tabBtn = document.getElementById("tab-btn-tour");
    if (tabBtn) tabBtn.textContent = `🎯 Keşif Görevleri (${sum} / 120)`;
    const pill = document.getElementById("tk-score");
    if (pill) pill.textContent = `Skor: ${sum} / 120`;
  }

  function set3DSubMode(mode) {
    subMode = mode;
    const isTour = mode === "tour";
    const isFree = mode === "free";
    taskCard.classList.toggle("hidden", !isTour);
    exploreTip.classList.toggle("hidden", !isFree);
    freeBar.classList.toggle("visible", isFree);
    catiNotu.style.display = isFree && ctx.yeniGorunum ? "" : "none";
    questGroup.visible = isTour;

    if (isTour) {
      closeHousePopup();
      if (labelGroup) labelGroup.visible = false;
      renderTask(true);
    } else {
      closeHousePopup();
      lockedRoads.clear();
      miniatureWorld?.highlightRoads(null);
      clearGroup(selectionGroup);
      setOutlinedEntities?.([]);
      if (isFree) apply3DMode(document.getElementById("fb-layer").value);
    }
  }

  document.getElementById("fb-cam").addEventListener("change", e => {
    ctx.exitStreetView?.();
    ctx.goCam?.(e.target.value);
  });
  document.getElementById("fb-layer").addEventListener("change", e => apply3DMode(e.target.value));
  document.getElementById("fb-labels").addEventListener("click", e => {
    if (!labelGroup) return;
    labelGroup.visible = !labelGroup.visible;
    e.currentTarget.classList.toggle("active", labelGroup.visible);
  });

  // Dar ekranda (dikey panel) sahne kartın sağında değil altında kalır
  function isNarrowView() {
    const view = renderer.domElement.getBoundingClientRect();
    return taskCard.getBoundingClientRect().right - view.left > view.width * 0.6;
  }

  function flyToTask(task) {
    if (task.customCam && !isNarrowView()) {
      setCameraFlight(b2t(...task.customCam.pos), b2t(...task.customCam.tgt));
      return;
    }
    // Hedefler soru kartının sağındaki boş alana sığsın: yön ve uzaklık ekrana izdüşümle seçilir
    const marks = (task.focusIds || []).map(id => getRec(id)?.item).filter(Boolean)
      .map(p => b2t(p.x, p.y, p.z + (p.h || 6.5) + 14));
    for (const rc of task.roadCandidates || []) {
      for (const [x, y] of solvedData.roads[rc.roadIndex]?.points || []) marks.push(b2t(x, y, 12));
    }
    if (!marks.length) return;
    const view = renderer.domElement.getBoundingClientRect();
    const card = taskCard.getBoundingClientRect();
    const win = isNarrowView()
      ? { x0: -0.7, x1: 0.8, y0: -0.8, y1: Math.max(-0.35, 1 - ((card.bottom - view.top) / view.height) * 2 - 0.1) }
      : { x0: ((card.right - view.left) / view.width) * 2 - 1 + 0.1, x1: 0.88, y0: -0.7, y1: 0.45 };
    const cam = new THREE.PerspectiveCamera(camera.fov, view.width / view.height, 1, 5000);
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const center = marks.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(marks.length);
    let best = null;
    for (const yukari of [42, 55, 68]) {
    if (best) break;
    for (let az = 0; az < 360; az += marks.length > 1 ? 15 : 360) {
      const a = ((az + (task.viewFrom ?? 135)) * Math.PI) / 180;
      const el = (yukari * Math.PI) / 180;
      const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), -Math.sin(a) * Math.cos(el));
      const right = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
      const fwd = new THREE.Vector3(-dir.x, 0, -dir.z).normalize();
      for (let dist = 105; dist < 1500; dist *= 1.12) {
        const tgt = center.clone();
        let ndc = [];
        for (let k = 0; k < 5; k++) {
          cam.position.copy(tgt).addScaledVector(dir, dist);
          cam.lookAt(tgt);
          cam.updateMatrixWorld();
          ndc = marks.map(v => v.clone().project(cam));
          const xs = ndc.map(v => v.x), ys = ndc.map(v => v.y);
          const ox = (Math.min(...xs) + Math.max(...xs)) / 2 - (win.x0 + win.x1) / 2;
          const oy = (Math.min(...ys) + Math.max(...ys)) / 2 - (win.y0 + win.y1) / 2;
          if (k < 4) tgt.addScaledVector(right, ox * dist * half * cam.aspect).addScaledVector(fwd, (oy * dist * half) / Math.sin(el));
        }
        if (!ndc.every(v => v.x >= win.x0 && v.x <= win.x1 && v.y >= win.y0 && v.y <= win.y1)) continue;
        let gap = 2;
        for (let i = 0; i < ndc.length; i++) for (let j = 0; j < i; j++) gap = Math.min(gap, Math.hypot((ndc[i].x - ndc[j].x) * cam.aspect, ndc[i].y - ndc[j].y));
        const score = Math.min(gap, 0.35) - dist / 4000;
        if (!best || score > best.score) best = { score, pos: cam.position.clone(), tgt };
        break;
      }
    }
    }
    if (best) setCameraFlight(best.pos, best.tgt);
  }

  function spawnTask3D(task, st) {
    clearGroup(questGroup);
    clearGroup(selectionGroup);
    questClickables.length = 0;
    animatedRings.length = 0;
    lockedRoads.clear();

    apply3DMode(task.layerMode || "realistic");
    setOutlinedEntities?.(task.focusIds || []);

    // Neutral same-color street trace (zero color spoiler, makes street dead-end vs through-road visually unmistakable)
    if (task.neutralRoads && miniatureWorld) {
      for (const rIdx of task.neutralRoads) {
        lockedRoads.set(rIdx, { color: 0xe5c98b, opacity: 0.62 });
      }
      miniatureWorld.highlightRoads(lockedRoads);
    }

    // Spatial Road Selection Task: highlight all candidate roads + add full-length clickable hitboxes so roofs never block clicks!
    if (task.roadCandidates) {
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      for (const rc of task.roadCandidates) {
        const isSolvedThis = st.solved && rc.ok;
        const col = st.solved ? (rc.ok ? 0x10b981 : 0xef4444) : 0xfbbf24;
        lockedRoads.set(rc.roadIndex, { color: col, opacity: isSolvedThis ? 0.92 : 0.78 });

        const rMesh = miniatureWorld?.roadMeshByIndex.get(rc.roadIndex);
        if (rMesh) {
          questClickables.push(rMesh);
          const { midX, midY, midZ, road } = rMesh.userData;
          const iz = (road?.points || []).map(([x, y]) => b2t(x, y, (miniatureWorld.sampleTerrainZ ? miniatureWorld.sampleTerrainZ(x, y) : midZ) + 2.5));
          const uzunluk = iz.reduce((t, p, i) => (i ? t + p.distanceTo(iz[i - 1]) : 0), 0);
          if (iz.length > 1) {
            const serit = new THREE.Mesh(
              new THREE.TubeGeometry(new THREE.CatmullRomCurve3(iz), Math.max(8, iz.length * 2), 2.2, 6, false),
              new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false })
            );
            serit.renderOrder = 34;
            questGroup.add(serit);
          }
          const pin = makeTaskLabel(rc.label);
          pin.position.copy(b2t(midX, midY, midZ + 12));
          if (uzunluk < 80) pin.center.set(0.5, -0.45); // kısa yolun rozeti yolu örtmesin
          if (rc.alt) pin.center.set(0.5, 1.45); // rozet yolun altında: komşu yolun üstüne binmez
          if (rc.kay) pin.center.x = 0.5 - rc.kay * 0.6; // üst üste binen rozetler yana açılır
          questGroup.add(pin);

          // Pin hitbox
          const pinHit = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 26, 12), hitMat);
          pinHit.position.copy(b2t(midX, midY, midZ + 9));
          pinHit.userData = { isRoad: true, roadIndex: rc.roadIndex };
          questGroup.add(pinHit);
          questClickables.push(pinHit);

          // Full-length dense road hitboxes along every segment so clicking ANY yellow part always selects the road
          const pts = road?.points || [];
          for (let i = 0; i < pts.length - 1; i++) {
            const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
            const segLen = Math.hypot(x1 - x0, y1 - y0);
            const steps = Math.max(2, Math.ceil(segLen / 12));
            for (let s = 0; s <= steps; s++) {
              const u = s / steps;
              const sx = x0 + (x1 - x0) * u;
              const sy = y0 + (y1 - y0) * u;
              const sz = miniatureWorld.sampleTerrainZ ? miniatureWorld.sampleTerrainZ(sx, sy) : midZ;
              const segHit = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 12, 10), hitMat);
              segHit.position.copy(b2t(sx, sy, sz + 3.5));
              segHit.userData = { isRoad: true, roadIndex: rc.roadIndex };
              questGroup.add(segHit);
              questClickables.push(segHit);
            }
          }
        }
      }
      miniatureWorld?.highlightRoads(lockedRoads);
    }

    // Building pins
    (task.pins || []).forEach((pn, i) => {
      const rec = getRec(pn.id);
      if (!rec) return;
      const { item, isAnchor } = rec;
      const h = item.h || (isAnchor ? 14 : 6.5);
      const hex = i % 2 === 0 ? 0xf59e0b : 0x38bdf8;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(6.2, 7.8, 36),
        new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(b2t(item.x, item.y, item.z + 0.8));
      // Avlu incelenen görevde halka avludaki öğeleri örter
      if (!task.yards) {
        questGroup.add(ring);
        animatedRings.push(ring);
      }

      const stemH = 12;
      questGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([b2t(item.x, item.y, item.z + h), b2t(item.x, item.y, item.z + h + stemH)]),
          new THREE.LineBasicMaterial({ color: hex })
        )
      );

      const hit = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 18, 12), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.copy(b2t(item.x, item.y, item.z + h + 6));
      hit.userData = { entityId: pn.id, isAnchor, numara: true };
      questGroup.add(hit);
      questClickables.push(hit);

      const sp = makeTaskLabel(pn.label);
      sp.position.copy(b2t(item.x, item.y, item.z + h + stemH + 2.4));
      sp.userData = hit.userData;
      if (pn.kay) sp.center.set(0.5 - pn.kay, 0.5); // yakın iki rozet üst üste binmesin
      questGroup.add(sp);
      questClickables.push(sp);
    });

    // Bina olmayan yer: yalnız zemindeki halka
    if (task.focusIds?.includes(HAMZA.id)) {
      const { item } = getRec(HAMZA.id);
      const halka = new THREE.Mesh(
        new THREE.RingGeometry(9, 11.5, 48),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthTest: false })
      );
      halka.rotation.x = -Math.PI / 2;
      halka.position.copy(b2t(item.x, item.y, item.z + 0.8));
      halka.renderOrder = 30;
      questGroup.add(halka);
      animatedRings.push(halka);
    }

    if (task.showCompassOn) {
      const rec = getRec(task.showCompassOn);
      if (rec) show3DCompassAround(rec.item, !st.solved);
    }

    if (task.yards) spawnYards(task);

    if (task.highlightArc?.length === 2) {
      const p1 = parcelById.get(task.highlightArc[0]);
      const p2 = parcelById.get(task.highlightArc[1]);
      if (p1 && p2) {
        const v1 = b2t(p1.x, p1.y, p1.z + (p1.h || 6) + 2);
        const v2 = b2t(p2.x, p2.y, p2.z + (p2.h || 6) + 2);
        const mid = v1.clone().add(v2).multiplyScalar(0.5);
        mid.y += 16;
        const curve = new THREE.QuadraticBezierCurve3(v1, mid, v2);
        questGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(curve, 22, 0.7, 8, false),
            new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
          )
        );
      }
    }
  }

  function evaluateChoice(choiceId) {
    const task = TASKS[taskIdx];
    const st = progressByTask.get(task.id) || { solved: false, points: 0, wrongSet: new Set(), pickedId: null };
    if (st.solved) return;

    const step = stepOf(task, st);
    const ch = step.choices.find(c => c.id === choiceId);
    if (!ch) return;

    if (ch.ok && step.follow) {
      st.found = true;
      st.missed = st.wrongSet.size > 0;
      st.wrongSet = new Set();
      progressByTask.set(task.id, st);
      renderTask(false);
    } else if (ch.ok) {
      st.solved = true;
      st.pickedId = ch.id;
      st.points = st.wrongSet.size === 0 && !st.missed ? 10 : 5;
      progressByTask.set(task.id, st);
      updateHeaderScore();
      renderTask(false);
    } else {
      st.wrongSet.add(ch.id);
      progressByTask.set(task.id, st);
      renderTask(false);
    }
  }

  function renderScorecard() {
    showingScorecard = true;
    const { sum, solvedCnt } = totalScore();
    const over10 = ((sum / 120) * 10).toFixed(1);
    document.getElementById("tk-step").textContent = "SONUÇ KARNESİ";
    document.getElementById("tk-title").textContent = `Toplam Skorun: ${sum} / 120 Puan`;
    document.getElementById("tk-q").innerHTML = `
      <strong>10 Üzerinden Başarı Puanı: ${over10} / 10</strong><br/>
      12 tarihsel mekân görevinin <strong>${solvedCnt}</strong> tanesini tamamladın. Bu uygulama puanı yalnızca kendi öğrenme düzeyini görmen içindir.`;

    const optsEl = document.getElementById("tk-opts");
    optsEl.className = "tk-opts score-list";
    optsEl.innerHTML = TASKS.map((t, idx) => {
      const st = progressByTask.get(t.id);
      const badge = st?.solved ? (st.points === 10 ? "✅ +10" : "☑️ +5") : "⬜ 0";
      return `<button type="button" class="tk-opt" data-jump="${idx}">${badge} · Görev ${t.num}: ${t.title}</button>`;
    }).join("");

    optsEl.querySelectorAll("[data-jump]").forEach(b => {
      b.addEventListener("click", () => {
        showingScorecard = false;
        taskIdx = Number(b.dataset.jump);
        renderTask(true);
      });
    });

    const fb = document.getElementById("tk-feedback");
    fb.className = "tk-feedback ok";
    fb.textContent = "İstediğin göreve tıklayarak tekrar inceleyebilir veya 'Şehri Keşfet' sekmesinde ev ve sokakları serbestçe gezebilirsin.";

    document.getElementById("tk-prev").disabled = false;
    document.getElementById("tk-next").textContent = "Baştan Başla ↺";
  }

  function renderTask(fly = true) {
    if (showingScorecard) {
      renderScorecard();
      return;
    }
    const task = TASKS[taskIdx];
    const st = progressByTask.get(task.id) || { solved: false, points: 0, wrongSet: new Set(), pickedId: null };
    const step = stepOf(task, st);
    updateHeaderScore();

    document.getElementById("tk-step").textContent = `GÖREV ${task.num} / 12` + (task.follow ? ` · ${step === task ? 1 : 2}. SORU` : "");
    document.getElementById("tk-title").textContent = task.title;
    document.getElementById("tk-q").textContent = step.question;

    // 12 progress dots
    const dotsEl = document.getElementById("tk-dots");
    dotsEl.innerHTML = "";
    TASKS.forEach((t, idx) => {
      const p = progressByTask.get(t.id);
      const d = document.createElement("button");
      d.type = "button";
      d.className = "tk-dot" + (idx === taskIdx ? " active" : "") + (p?.solved ? (p.points === 10 ? " done" : " half") : "");
      d.title = `Görev ${t.num}: ${t.title}`;
      d.addEventListener("click", () => { showingScorecard = false; taskIdx = idx; renderTask(true); });
      dotsEl.appendChild(d);
    });

    const optsEl = document.getElementById("tk-opts");
    const isCompactRow = Boolean(step.roadCandidates || step.entityChoiceMap);
    optsEl.className = "tk-opts" + (isCompactRow ? " inline-row" : "");
    optsEl.innerHTML = "";

    if (step.checklist) renderInspectRows(task, st);
    else for (const ch of step.choices) {
      const b = document.createElement("button");
      b.type = "button";
      const isWrong = st.wrongSet.has(ch.id);
      const isRight = st.solved && ch.id === st.pickedId;
      b.className = "tk-opt" + (isRight ? " correct" : "") + (isWrong ? " wrong" : "");
      b.textContent = ch.label;
      b.disabled = st.solved || isWrong;
      b.addEventListener("click", () => evaluateChoice(ch.id));
      optsEl.appendChild(b);
    }

    const fb = document.getElementById("tk-feedback");
    if (st.solved) {
      fb.className = "tk-feedback ok";
      fb.textContent = `✓ (+${st.points} Puan) ${task.explain}`;
    } else if (st.wrongSet.size > 0) {
      fb.className = "tk-feedback warn";
      const lastWrong = [...st.wrongSet].pop();
      const hint = st.wrongSet.size > 1 && step.wrongById?.[lastWrong] ? step.wrongById[lastWrong] : step.wrongMsg;
      fb.textContent = `💡 İpucu: ${hint}`;
    } else if (step !== task) {
      fb.className = "tk-feedback ok";
      fb.textContent = `✓ ${step.intro}`;
    } else {
      fb.className = "tk-feedback";
      fb.textContent = "";
    }

    document.getElementById("tk-prev").disabled = taskIdx === 0;
    document.getElementById("tk-next").textContent =
      taskIdx === TASKS.length - 1 ? "Skor Karnesini Gör 🏆" : "Sonraki Görev →";

    spawnTask3D(task, st);
    if (step !== task && step.orbit) {
      if (fly || !st.solved && st.wrongSet.size === 0) orbitAround(getRec(step.orbit).item);
    } else if (fly) flyToTask(task);
  }

  // -------------------------------------------------------------------------
  // 8. Unified 3D Building & 3D Street Click Handlers
  // -------------------------------------------------------------------------
  // Ev numarasına tıklama: yaklaş ve çevresinde dön
  function orbitEntity(entityId) {
    const rec = getRec(entityId);
    if (!rec) return;
    if (TASKS[taskIdx].checklist) handleEntitySelection(entityId, rec.isAnchor);
    else orbitAround(rec.item);
  }

  function handleEntitySelection(entityId, isAnchor) {
    const rec = getRec(entityId);
    if (!rec) return;
    const inspectTask = subMode === "tour" && !showingScorecard && TASKS[taskIdx].checklist ? TASKS[taskIdx] : null;
    if (inspectTask) {
      const choiceId = inspectTask.entityChoiceMap[entityId];
      if (choiceId && stepOf(inspectTask, progressByTask.get(inspectTask.id)) === inspectTask) inspectHouse(choiceId);
      return;
    }
    // Görev çözülmeden kayıt paneli açılmaz; panel cevabı gösterir
    if (subMode !== "tour" || (!showingScorecard && progressByTask.get(TASKS[taskIdx].id)?.solved)) showInspector(rec.item, isAnchor);

    if (subMode !== "tour") {
      openIllustratedHousePopup(rec.item, isAnchor);
      return;
    }

    const task = TASKS[taskIdx];
    const step = stepOf(task, progressByTask.get(task.id));
    if (!showingScorecard && step.entityChoiceMap?.[entityId]) {
      evaluateChoice(step.entityChoiceMap[entityId]);
    }
  }

  function handleRoadSelection(roadIndex) {
    if (subMode !== "tour") {
      openIllustratedRoadPopup(roadIndex);
      return;
    }

    const task = TASKS[taskIdx];
    if (!showingScorecard && task.roadCandidates) {
      const match = task.choices.find(c => c.roadIndex === roadIndex);
      if (match) evaluateChoice(match.id);
    }
  }

  document.getElementById("tk-prev").addEventListener("click", () => {
    if (showingScorecard) {
      showingScorecard = false;
      renderTask(true);
      return;
    }
    if (taskIdx > 0) { taskIdx--; renderTask(true); }
  });
  document.getElementById("tk-focus").addEventListener("click", () => {
    if (!showingScorecard) flyToTask(TASKS[taskIdx]);
  });
  document.getElementById("tk-next").addEventListener("click", () => {
    if (showingScorecard) {
      progressByTask.clear();
      showingScorecard = false;
      taskIdx = 0;
      updateHeaderScore();
      renderTask(true);
      return;
    }
    if (taskIdx < TASKS.length - 1) {
      taskIdx++;
      renderTask(true);
    } else {
      renderScorecard();
    }
  });

  HAMZA.z = groundZ(HAMZA.x, HAMZA.y, 12);
  anchorById.set(HAMZA.id, HAMZA);

  // Start in Free Exploration Mode (NO questions on startup!)
  set3DSubMode("free");

  return {
    questClickables,
    handleEntitySelection,
    orbitEntity,
    handleRoadSelection,
    set3DSubMode,
    isRoadLocked(roadIndex) {
      return lockedRoads.has(roadIndex);
    },
    updatePulse(timeSec) {
      const s = 1 + Math.sin(timeSec * 3.6) * 0.11;
      for (const r of animatedRings) r.scale.set(s, s, 1);
      if (popup.classList.contains("open")) updatePopupPosition();
    },
  };
}
