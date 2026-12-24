// Yol geometrisini solvedData.roads'tan yeniden kurar (GLB'deki gömülü yollar eski güzergâhta kalır).
// Profil src/build_gravur_model.py `build_raised_road` ile aynı: üst yüz + iki yan, çıkmaz ucunda daire.
// Veri (x, y, yükseklik) -> sahne (x, yükseklik, -y).

// Arazi ızgarası (build_environment): iki mesh'e bölünmüş tek düzenli ızgara.
const NX = 175, NY = 167, X0 = -700, X1 = 1040, Y0 = -1200, Y1 = 460;
const DX = (X1 - X0) / (NX - 1), DY = (Y1 - Y0) / (NY - 1);

const DUGUM = { main: "ENV_TARIK_I_AM_ROADS", alley: "ENV_ARA_SOKAKLAR", cul: "ENV_TARIK_I_HAS_CIKMAZLAR" };
const PAY = { main: 0.10, alley: 0.08, cul: 0.07 };
const ADIM = 4.5, DERINLIK = 2.0;

export function araziTablosu(THREE, araziDugumleri) {
  const h = new Float32Array(NX * NY).fill(NaN);
  const v = new THREE.Vector3();
  for (const d of araziDugumleri) {
    d.updateMatrixWorld(true);
    d.traverse((o) => {
      if (!o.isMesh) return;
      const k = o.geometry.attributes.position;
      for (let n = 0; n < k.count; n++) {
        v.fromBufferAttribute(k, n).applyMatrix4(o.matrixWorld);
        const i = Math.round((v.x - X0) / DX), j = Math.round((-v.z - Y0) / DY);
        if (i >= 0 && i < NX && j >= 0 && j < NY) h[j * NX + i] = v.y;
      }
    });
  }
  // Izgara üçgenlerinin köşegeni bilinmediğinden iki köşegenin yükseği alınır (yol gömülmesin).
  return (x, y) => {
    const fx = Math.min(NX - 1.000001, Math.max(0, (x - X0) / DX)), fy = Math.min(NY - 1.000001, Math.max(0, (y - Y0) / DY));
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j;
    const a = h[j * NX + i], b = h[j * NX + i + 1], c = h[(j + 1) * NX + i + 1], d = h[(j + 1) * NX + i];
    const k1 = u > w ? a + (b - a) * u + (c - b) * w : a + (c - d) * u + (d - a) * w;
    const k2 = u + w < 1 ? a + (b - a) * u + (d - a) * w : c + (d - c) * (1 - u) + (b - c) * (1 - w);
    const z = Math.max(k1, k2);
    if (!Number.isFinite(z)) throw new Error(`arazi yüksekliği eksik: ${x}, ${y}`);
    return z;
  };
}

// Saf kurucu: her yol türü için { konum: [..xyz], uv: [..] } üçgen listesi.
export function yolUcgenleri(roads, yukseklik) {
  const sonuc = { main: { konum: [], uv: [] }, alley: { konum: [], uv: [] }, cul: { konum: [], uv: [] } };
  for (const yol of roads) {
    const tur = yol.street_type === "culdesac" ? "cul" : yol.street_type === "alley" ? "alley" : "main";
    const { konum, uv } = sonuc[tur];
    const hw = yol.width * 0.5, pay = PAY[tur];
    const P = yol.points.filter((p, i) => i === 0 || Math.hypot(p[0] - yol.points[i - 1][0], p[1] - yol.points[i - 1][1]) > 1e-3);
    if (P.length < 2) continue;

    // üçgen: köşeler [x, y, z, u, v] (veri koordinatı)
    const ucgen = (...k) => { for (const [x, y, z, u, v] of k) { konum.push(x, z, -y); uv.push(u, v); } };
    const dortgen = (a, b, c, d) => { ucgen(a, b, c); ucgen(a, c, d); };
    const daire = (x, y, r, z) => {
      for (let k = 0; k < 12; k++) {
        const a0 = (k / 12) * Math.PI * 2, a1 = ((k + 1) / 12) * Math.PI * 2;
        const p = [x + r * Math.cos(a0), y + r * Math.sin(a0)], q = [x + r * Math.cos(a1), y + r * Math.sin(a1)];
        ucgen([x, y, z, x, y], [p[0], p[1], z, ...p], [q[0], q[1], z, ...q]);
        dortgen([p[0], p[1], z - DERINLIK, k, 0], [q[0], q[1], z - DERINLIK, k + 1, 0], [q[0], q[1], z, k + 1, DERINLIK], [p[0], p[1], z, k, DERINLIK]);
      }
    };

    const yonler = [];
    for (let i = 0; i < P.length - 1; i++) {
      const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy);
      yonler.push({ tx: dx / l, ty: dy / l, l });
    }
    // Enine kesitler: köşelerde iki parça aynı (gönyeli) kesiti paylaşır, boşluk kalmaz.
    const kesitler = [];
    let yol_boyu = 0;
    const kesit = (x, y, tx, ty, nx, ny, s) => {
      let z = -Infinity;
      for (const b of [-ADIM / 2, -ADIM / 4, 0, ADIM / 4, ADIM / 2]) {
        for (const e of [-1, -0.5, 0, 0.5, 1]) z = Math.max(z, yukseklik(x + tx * b + nx * e, y + ty * b + ny * e));
      }
      kesitler.push({ sol: [x + nx, y + ny], sag: [x - nx, y - ny], z: z + pay, s });
    };
    for (let i = 0; i < P.length; i++) {
      const once = yonler[i - 1], sonra = yonler[i];
      const t1 = once || sonra, t2 = sonra || once;
      let tx = t1.tx + t2.tx, ty = t1.ty + t2.ty;
      const u = Math.hypot(tx, ty);
      if (u < 1e-3) { tx = t2.tx; ty = t2.ty; } else { tx /= u; ty /= u; }
      const cosYari = tx * t2.tx + ty * t2.ty;
      const n = hw / Math.max(0.5, cosYari);
      kesit(P[i][0], P[i][1], tx, ty, -ty * n, tx * n, yol_boyu);
      if (cosYari < 0.7) daire(P[i][0], P[i][1], hw, kesitler[kesitler.length - 1].z); // keskin köşe
      if (!sonra) break;
      const adim = Math.max(1, Math.ceil(sonra.l / ADIM));
      for (let k = 1; k < adim; k++) {
        const s = (sonra.l * k) / adim;
        kesit(P[i][0] + sonra.tx * s, P[i][1] + sonra.ty * s, sonra.tx, sonra.ty, -sonra.ty * hw, sonra.tx * hw, yol_boyu + s);
      }
      yol_boyu += sonra.l;
    }
    for (let i = 1; i < kesitler.length; i++) {
      const a = kesitler[i - 1], b = kesitler[i];
      const sol = (k, alt) => [k.sol[0], k.sol[1], k.z - alt, k.s, alt ? 0 : yol.width];
      const sag = (k, alt) => [k.sag[0], k.sag[1], k.z - alt, k.s, alt ? DERINLIK : 0];
      dortgen(sol(a, 0), sag(a, 0), sag(b, 0), sol(b, 0));
      dortgen(sol(a, DERINLIK), sol(a, 0), sol(b, 0), sol(b, DERINLIK));
      dortgen(sag(a, 0), sag(a, DERINLIK), sag(b, DERINLIK), sag(b, 0));
    }
    if (tur === "cul") {
      const [x, y] = P[P.length - 1], r = hw + 1.4;
      let z = yukseklik(x, y);
      for (let k = 0; k < 12; k++) z = Math.max(z, yukseklik(x + r * Math.cos((k / 6) * Math.PI), y + r * Math.sin((k / 6) * Math.PI)));
      daire(x, y, r, z + pay + 0.02);
    }
  }
  return sonuc;
}

// Üç yol düğümünün geometrisini değiştirir; herhangi bir hata olursa eski geometri kalır.
export function yollariYenidenKur(THREE, dugumler, roads) {
  try {
    const arazi = ["ENV_USKUDAR_TERRAIN", "ENV_YAMAC_CIMEN"].map((ad) => dugumler.get(ad)).filter(Boolean);
    const ucgenler = yolUcgenleri(roads, araziTablosu(THREE, arazi));
    const yeni = [];
    for (const [tur, ad] of Object.entries(DUGUM)) {
      const d = dugumler.get(ad);
      if (!d?.isMesh || !ucgenler[tur].konum.length) throw new Error(`yol düğümü uygun değil: ${ad}`);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(ucgenler[tur].konum, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(ucgenler[tur].uv, 2));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      yeni.push([d, g]);
    }
    for (const [d, g] of yeni) { d.geometry.dispose(); d.geometry = g; }
  } catch (hata) {
    console.warn("Yollar yeniden kurulamadı, GLB'deki geometri kullanılıyor:", hata);
  }
}
