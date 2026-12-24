const LAT0 = 41.0269;
const LON0 = 29.0147;
const KX = 83978.447;
const KY = 111056.024;

function toNum(value, fallback) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
}

function fmtTr(value, digits = 1) {
  return Number(value).toFixed(digits).replace(".", ",");
}

function waqfLatLon(w) {
  const lat = toNum(
    w?.estimated_lat,
    toNum(w?.lat, toNum(w?.latitude, toNum(w?.koordinat?.lat, NaN)))
  );
  const lon = toNum(
    w?.estimated_lon,
    toNum(w?.lon, toNum(w?.lng, toNum(w?.longitude, NaN)))
  );
  const z = toNum(w?.elevation_m, 12);
  return { lat, lon, z };
}

export function buildCrossDiscoveries({
  solvedData,
  waqfData,
  parcelById,
  anchorById,
}) {
  const a = solvedData?.analytics_16c || {};

  const vin = a.green_belts?.vineyard || { n: 43, kuyu_pct: 32.6, nm_pct: 11.6 };
  const gar = a.green_belts?.garden || { n: 73, kuyu_pct: 37.0 };
  const bld = a.green_belts?.building_only || { kuyu_pct: 12.3 };
  const wellMult = fmtTr(gar.kuyu_pct / Math.max(1, bld.kuyu_pct), 1);

  const lostWaqfs = (waqfData || []).filter((w) =>
    String(w.status || "").includes("Kayıp")
  );

  const pinOf = (id, isAnchor, fallbackLat, fallbackLon, opts = {}) => {
    const src = isAnchor ? anchorById?.get?.(id) : parcelById?.get?.(id);
    const lat = toNum(src?.lat, fallbackLat);
    const lon = toNum(src?.lon, fallbackLon);
    const x = toNum(src?.x, (lon - LON0) * KX);
    const y = toNum(src?.y, (lat - LAT0) * KY);
    const z = toNum(src?.z, 0);
    return {
      id,
      isAnchor: !!isAnchor,
      lat,
      lon,
      x,
      y,
      z,
      color: opts.color ?? "#38bdf8",
      radiusM: opts.radiusM ?? 22,
      dashed: opts.dashed ?? false,
      label1550: opts.label1550 ?? "",
      label2026: opts.label2026 ?? "",
    };
  };

  const clusters = [];
  for (const w of lostWaqfs) {
    const { lat, lon } = waqfLatLon(w);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const name = String(
      w?.name || w?.ad || w?.vakif || w?.title || w?.eser || "Kayıp Vakıf"
    ).trim();
    if (/^gerede\s+mescidi$/i.test(name)) continue;
    const rad = toNum(w?.search_radius_m, 28);
    let hit = null;
    for (const c of clusters) {
      const dx = (lon - c.lon) * KX;
      const dy = (lat - c.lat) * KY;
      if (Math.hypot(dx, dy) < 15) {
        hit = c;
        break;
      }
    }
    if (hit) {
      if (!hit.names.includes(name)) hit.names.push(name);
      hit.radius = Math.max(hit.radius, rad);
    } else {
      clusters.push({ lat, lon, names: [name], radius: rad });
    }
  }

  const waqfPins = clusters.map((c, i) => {
    const combined = c.names.join(" · ");
    return pinOf("WAQF_LOST_" + (i + 1), false, c.lat, c.lon, {
      color: "#ef4444",
      radiusM: toNum(c.radius, 28),
      dashed: true,
      label1550: "🔴 " + combined + " (tahmin)",
      label2026: "🔴 " + combined + " · 2026 Kent Adası",
    });
  });

  return [
    {
      id: "coast",
      num: 1,
      shortTitle: "1. Kıyı & İskele",
      shortSub: "Doğal koy → Dolgu & Marmaray",
      accent: "#38bdf8",
      kicker: "DÖNÜŞÜM #1 · KIYI & İSKELE",
      title: "1550 Doğal Deniz Koyu ve İskele → 2026 Dolgu Meydan",
      desc:
        "1550'de dalgaların Mihrimah Sultan Camii önüne kadar sokulduğu doğal koy ve ahşap iskele, perdeyi sağa çektiğinizde bugünkü dolgu meydan ve Marmaray aksıyla birebir örtüşür.",
      kpis: [
        { label: "1550 Kıyı Çizgisi", value: "Doğal Koy" },
        { label: "2026 Kıyı Alanı", value: "Dolgu & Marmaray" },
      ],
      mode3d: "realistic",
      forceRings: false,
      showSocialEdges: false,
      focusLat: 41.0269,
      focusLon: 29.0153,
      zoom: 16.5,
      proofId: "ANCHOR_ISKELE",
      proofIsAnchor: true,
      proofLabel: "Üsküdar İskelesi (1550)",
      pins: [
        pinOf("ANCHOR_ISKELE", true, 41.0269, 29.0145, {
          color: "#38bdf8",
          radiusM: 28,
          label1550: "⚓ 1550 Ahşap İskele & Doğal Koy",
          label2026: "⚓ 1550 İskele → 2026 Dolgu Meydan & Marmaray",
        }),
        pinOf("ANCHOR_MIHRIMAH", true, 41.0266, 29.016, {
          color: "#0ea5e9",
          radiusM: 24,
          label1550: "🕌 1548 Mihrimah Sultan Camii · Kıyı Çapası",
          label2026: "🕌 Mihrimah Sultan Camii · 2026 Meydan Sınırı",
        }),
        pinOf("USK005_300", false, 41.027356, 29.015813, {
          color: "#22d3ee",
          radiusM: 26,
          label1550: "🏪 1526 İskele Yakını Aşçı Dükkânı (USK005 #300)",
          label2026: "🏪→🛣️ 1526 Dükkân İzi · 2026 Meydan/Çarşı Aksı",
        }),
      ],
    },
    {
      id: "green",
      num: 2,
      shortTitle: "2. Bağ & Bostan",
      shortSub:
        vin.n + " bağ · " + gar.n + " bostan → Yoğun kent",
      accent: "#a855f7",
      kicker: "DÖNÜŞÜM #2 · BAĞ & BOSTAN → BETONLAŞMA",
      title: "1550 Bağ ve Bostan Kuşağı → 2026 Apartman Dokusu",
      desc:
        "Merkezdeki " +
        vin.n +
        " üzüm bağı ve " +
        gar.n +
        " sulu bostan (kuyu yoğunluğu " +
        wellMult +
        "×), zaman perdesi sağa kaydırıldığında yerini bugünkü yoğun apartman ve ticaret adalarına bırakır.",
      kpis: [
        { label: "1550 Tarım Kuşağı", value: vin.n + " Bağ · " + gar.n + " Bostan" },
        { label: "Bostanda Kuyu Oranı", value: "%" + fmtTr(gar.kuyu_pct) + " (" + wellMult + "×)" },
      ],
      mode3d: "green",
      forceRings: false,
      showSocialEdges: false,
      focusLat: parcelById?.get?.("USK026_355")?.lat ?? 41.0251,
      focusLon: parcelById?.get?.("USK026_355")?.lon ?? 29.0155,
      zoom: 15.95,
      proofId: "USK026_355",
      proofIsAnchor: false,
      proofLabel: "USK026 #355 (1563 Marziye Hatun Bağı)",
      pins: [
        pinOf("USK026_355", false, 41.023275, 29.015137, {
          color: "#c084fc",
          radiusM: 12,
          label1550: "🍇 1563 Marziye Hatun Bağı (USK026 #355)",
          label2026: "🍇→🏢 1563 Bağ · 2026 Yoğun Konut Adası",
        }),
        pinOf("USK009_621", false, 41.025798, 29.015893, {
          color: "#a855f7",
          radiusM: 16,
          label1550: "🍇 1535 Nefs-i Üsküdar Bağ/Mülk (USK009 #621)",
          label2026: "🍇→🏙️ 1535 Bağ · 2026 Çarşı & Konut Dokusu",
        }),
        pinOf("USK051_475", false, 41.026242, 29.015295, {
          color: "#06b6d4",
          radiusM: 22,
          label1550: "💧 1579 Kuyulu Bahçeli Mülk (USK051 #475)",
          label2026: "💧→🏢 1579 Bahçeli Mülk · 2026 Merkez Ticaret Adası",
        }),
      ],
    },
    {
      id: "waqfs",
      num: 3,
      shortTitle: "3. Kayıp Vakıflar",
      shortSub: "Mahalle düzeyinde tahmin",
      accent: "#ef4444",
      kicker: "DÖNÜŞÜM #3 · KAYIP VAKIFLAR × 2026",
      title: "Sicillerde Yaşayan Vakıflar Bugün Nerede?",
      desc:
        "Hamza Fakih Mescidi bugün yok; harap olunca yerine Kaptan Paşa Camii yapıldı. Yeri 1510 tarihli vakfiyeden anlaşılıyor. Sicil taramasında bundan başka " + lostWaqfs.length + " kayıp aday kaldı (" + lostWaqfs.map((w) => w.name).join(", ") + "); yeri yalnız mahalle düzeyinde tahmin ediliyor.",
      kpis: [
        { label: "Kayıp Vakıf Adayı", value: lostWaqfs.length + " Yapı" },
        { label: "Konum", value: "Mahalle düzeyinde tahmin" },
      ],
      mode3d: "evidence",
      forceRings: true,
      showSocialEdges: false,
      focusLat: 41.0228187,
      focusLon: 29.0124729,
      zoom: 16.05,
      proofId: "YER_HAMZA_FAKIH",
      proofIsAnchor: true,
      proofLabel: "Hamza Fakih Mescidi'nin yeri (1510 vakfiyesi)",
      pins: [
        pinOf("YER_HAMZA_FAKIH", true, 41.0228187, 29.0124729, {
          color: "#f59e0b",
          radiusM: 16,
          dashed: true,
          label1550: "🕌 Hamza Fakih Mescidi",
          label2026: "🕌 Hamza Fakih Mescidi'nin yeri → Kaptan Paşa Camii",
        }),
        pinOf("ANCHOR_HAMAM", true, 41.0244, 29.0135, {
          color: "#f59e0b",
          radiusM: 18,
          dashed: true,
          label1550: "🛁 Mehmed Paşa Hamamı (yeri tahminî)",
          label2026: "🛁 Mehmed Paşa Hamamı · tahminî yer",
        }),
        ...waqfPins,
      ],
    },
  ];
}
