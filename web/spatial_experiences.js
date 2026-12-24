// 16. Yüzyıl Üsküdar (1519–1591) — 3B Farklılaşma & Canlılık Modülü
// 1) 4B Topografik Zaman Kaydırıcısı (1519 → 1550 → 1570 Atik Valide → 1591)
// 2) Sokak Göz Hizası Modu (1,65 m Yaya Kamerası + WASD + Tarîk-i Âm / Hâs Kıyas)
// 3) 3B "Belgeden Koordinata" Sınır Çözücü Okları + Kot Farkı
// 4) 1550 Kıyı vs. 2026 Modern Dolgu Hayalet Düzlemi + Ev Kesit (Röntgen)
// 5) Canlı Şehir (InstancedMesh 1,70 m Yayalar + Hareketli Kayıklar + Güneş Saati)

export function initSpatialExperiences(ctx) {
  const {
    THREE,
    scene,
    camera,
    controls,
    b2t,
    solvedData,
    demData,
    parcelById,
    anchorById,
    meshesByEntityId,
    originalMats,
    kayikMeshes,
    sun,
    sunDir,
    sunOffset,
    sky,
    setCameraFlight,
    onYearFilter, // isteğe bağlı: gravür modelinde FILL_ dolgu bloklarını aynı yıla bağlar
    onStreetViewChange, // isteğe bağlı: göz hizası girince/çıkınca durak aktifliğini temizler
  } = ctx;

  // --- Yardımcı: DEM'den arazi yüksekliği örnekle ---
  function sampleTerrainZ(x, y) {
    if (!demData || !demData.z || !demData.lats || !demData.lons) return 4.0;
    const lat0 = 41.02685, lon0 = 29.01455;
    const lat = lat0 + y / 111320.0;
    const lon = lon0 + x / (111320.0 * Math.cos((lat0 * Math.PI) / 180));
    const lats = demData.lats, lons = demData.lons;
    const iF = ((lat - lats[0]) / (lats[lats.length - 1] - lats[0])) * (lats.length - 1);
    const jF = ((lon - lons[0]) / (lons[lons.length - 1] - lons[0])) * (lons.length - 1);
    const i0 = Math.max(0, Math.min(lats.length - 2, Math.floor(iF)));
    const j0 = Math.max(0, Math.min(lons.length - 2, Math.floor(jF)));
    const fi = Math.max(0, Math.min(1, iF - i0));
    const fj = Math.max(0, Math.min(1, jF - j0));
    const z00 = demData.z[i0][j0], z01 = demData.z[i0][j0 + 1];
    const z10 = demData.z[i0 + 1][j0], z11 = demData.z[i0 + 1][j0 + 1];
    const z0 = z00 + (z01 - z00) * fj;
    const z1 = z10 + (z11 - z10) * fj;
    return Math.max(0.4, z0 + (z1 - z0) * fi);
  }

  function makeTextSprite(text, bg = "rgba(11,14,18,0.88)", fg = "#f8fafc", border = "#d4a853") {
    const c = document.createElement("canvas");
    c.width = 384;
    c.height = 84;
    const g = c.getContext("2d");
    g.fillStyle = bg;
    g.strokeStyle = border;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(4, 4, c.width - 8, c.height - 8, 12);
    g.fill();
    g.stroke();
    g.fillStyle = fg;
    g.font = "700 22px system-ui, -apple-system, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(22, 4.8, 1);
    sp.renderOrder = 999;
    return sp;
  }

  // --- Stilleri ekle ---
  const style = document.createElement("style");
  style.textContent = `
    .sp-bar {
      position: absolute; left: 16px; top: 58px; z-index: 16;
      display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
      background: rgba(11,14,18,0.84); border: 1px solid rgba(255,255,255,0.12);
      backdrop-filter: blur(12px); border-radius: 10px; padding: 6px 10px;
      font-size: 11px; color: #e8edf2; max-width: calc(100% - 32px);
    }
    .sp-bar .sp-sep { width: 1px; height: 18px; background: rgba(255,255,255,0.14); margin: 0 2px; }
    .sp-bar input[type=range] { accent-color: #d4a853; cursor: pointer; vertical-align: middle; }
    .sp-chip {
      padding: 2px 7px; border-radius: 6px; font-weight: 700; font-size: 11px;
      background: rgba(212,168,83,0.16); border: 1px solid rgba(212,168,83,0.45); color: #f5d07a;
      font-variant-numeric: tabular-nums;
    }
    .sp-btn {
      padding: 4px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.14);
      background: rgba(255,255,255,0.05); color: #cbd5e1; font-size: 11px; cursor: pointer;
      transition: all 0.14s; white-space: nowrap; min-height: 36px;
    }
    .sp-btn:hover { color: #fff; border-color: rgba(212,168,83,0.55); }
    .sp-btn.active { background: #d4a853; color: #0b0e12; font-weight: 700; border-color: #d4a853; }
    .sp-walk-banner {
      position: absolute; left: 50%; transform: translateX(-50%); bottom: 92px; z-index: 25;
      display: none; align-items: center; justify-content: center; flex-wrap: wrap; gap: 10px;
      width: max-content; max-width: calc(100% - 24px);
      background: rgba(11,14,18,0.92); border: 1px solid #d4a853; color: #f8fafc;
      padding: 8px 14px; border-radius: 999px; font-size: 12px; box-shadow: 0 8px 28px rgba(0,0,0,0.45);
    }
    .sp-walk-banner.open { display: flex; }
    @media (max-width: 640px) {
      .sp-walk-banner { bottom: 128px; border-radius: 16px; padding: 8px 12px; }
    }
  `;
  document.head.appendChild(style);

  // --- Üst Kontrol Şeridi (4B Zaman + Göz Hizası + 3B Kanıt Araçları + Güneş Saati) ---
  const pane3d = document.getElementById("pane-3d");
  const bar = document.createElement("div");
  bar.className = "sp-bar";
  bar.innerHTML = `
    <span style="color:#9aa5b5;font-weight:600;">⏳ 4B Zaman:</span>
    <button class="sp-btn" id="sp-play" title="1519→1591 Kentsel Büyümeyi Oynat">▶</button>
    <input type="range" id="sp-year" min="1519" max="1591" value="1591" step="1" style="width:118px;" />
    <span class="sp-chip" id="sp-year-lbl">1591 · 617 Ev · Ort. -- m</span>
    <button class="sp-btn" data-yr="1550" title="1550 Kanuni Kesiti (Atik Valide öncesi)">1550</button>
    <button class="sp-btn" data-yr="1570" title="1570 Atik Valide Başlangıcı">1570</button>
    <button class="sp-btn active" data-yr="1591" title="Tüm 16. Yüzyıl (1519–1591)">1591</button>
    <span class="sp-sep"></span>
    <button class="sp-btn" id="sp-walk-am" title="Ana Caddeye (Tarîk-i Âm) 1,65 m insan gözüne in">👁️ Ana Cadde (1,65m)</button>
    <button class="sp-btn" id="sp-walk-has" title="Çıkmaz Sokağa (Tarîk-i Hâs) 1,65 m insan gözüne in">👁️ Çıkmaz Sk. (1,65m)</button>
    <span class="sp-sep"></span>
    <button class="sp-btn active" id="sp-constraints" title="Seçili evin 4 pusula yönlü sınır komşularını 3B oklarla göster">🧭 Sınır Çözücü</button>
    <button class="sp-btn" id="sp-shoreline" title="1550 kıyı çizgisi ile 2026 modern meydan dolgusunu kıyasla">🌊 2026 Kıyı Dolgusu</button>
    <button class="sp-btn" id="sp-xray" title="Seçili evin çatısını saydamlaştırıp fevkânî kat + avlu kuyusu/fırınını göster">🔍 Ev Kesit</button>
    <span class="sp-sep"></span>
    <span style="color:#9aa5b5;">☀️</span>
    <input type="range" id="sp-hour" min="8" max="18.5" value="16" step="0.25" style="width:68px;" title="Günün Saati (gölge açısı)" />
    <span id="sp-hour-lbl" style="color:#cbd5e1;font-variant-numeric:tabular-nums;">16:00</span>
  `;
  pane3d.appendChild(bar);

  const walkBanner = document.createElement("div");
  walkBanner.className = "sp-walk-banner";
  walkBanner.innerHTML = `
    <span id="sp-walk-title"><strong>👁️ Göz Hizası (1,65 m)</strong> · <code>W A S D</code> / ok tuşlarıyla sokakta yürü, fareyle etrafa bak</span>
    <button class="sp-btn active" id="sp-walk-exit">Kuşbakışına Dön (Esc)</button>
  `;
  pane3d.appendChild(walkBanner);

  // =========================================================================
  // 1. 4B TOPOGRAFİK ZAMAN KAYDIRICISI (1519 → 1550 → 1570 → 1591)
  // =========================================================================
  let activeYear = 1591;
  let playTimer = null;
  const parcelScaleAnims = new Map(); // entityId -> { current, target }

  function isAtikValide(mah) {
    return /atik valide|ma‘mûre|mamure/i.test(mah || "");
  }

  function applyYearFilter(year, animatePop = true) {
    activeYear = Math.max(1519, Math.min(1591, Math.round(year)));
    const slider = document.getElementById("sp-year");
    if (slider) slider.value = String(activeYear);

    let visibleCount = 0;
    let sumZ = 0;

    for (const p of solvedData.parcels) {
      const y = Number(p.yil_miladi || 1550);
      // YÖK Tez (Öztaner 2024): Atik Valide / Ma'mure 1570'te kurulur, öncesi kırsaldır
      const allowedByAtik = activeYear >= 1570 || !isAtikValide(p.mahalle);
      const show = y <= activeYear && allowedByAtik;
      const meshes = meshesByEntityId.get(p.id);
      if (meshes) {
        for (const m of meshes) {
          const wasVisible = m.visible;
          m.visible = show;
          if (show && !wasVisible && animatePop) {
            parcelScaleAnims.set(p.id, { t: 0.05 });
            m.scale.y = 0.05;
          } else if (show && !animatePop) {
            m.scale.y = 1.0;
          }
        }
      }
      if (show) {
        visibleCount++;
        sumZ += Number(p.z || 0);
      }
    }

    const avgZ = visibleCount ? (sumZ / visibleCount).toFixed(1) : "0.0";
    const lbl = document.getElementById("sp-year-lbl");
    if (lbl) {
      const tag = activeYear <= 1550 ? "Kanuni" : activeYear < 1570 ? "Atik V. Öncesi" : "Tüm 16. yy";
      lbl.textContent = `${activeYear} (${tag}) · ${visibleCount} Ev · Ort. ${avgZ} m`;
    }
    bar.querySelectorAll("[data-yr]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.yr) === activeYear);
    });
    if (typeof onYearFilter === "function") onYearFilter(activeYear);
  }

  document.getElementById("sp-year").addEventListener("input", (e) => {
    stopPlay();
    applyYearFilter(Number(e.target.value), true);
  });

  bar.querySelectorAll("[data-yr]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopPlay();
      applyYearFilter(Number(btn.dataset.yr), true);
    });
  });

  function stopPlay() {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
      const pb = document.getElementById("sp-play");
      if (pb) { pb.textContent = "▶"; pb.classList.remove("active"); }
    }
  }

  document.getElementById("sp-play").addEventListener("click", () => {
    if (playTimer) { stopPlay(); return; }
    const pb = document.getElementById("sp-play");
    pb.textContent = "⏸";
    pb.classList.add("active");
    if (activeYear >= 1591) applyYearFilter(1519, false);
    playTimer = setInterval(() => {
      if (activeYear >= 1591) { stopPlay(); return; }
      applyYearFilter(activeYear + 2, true);
    }, 180);
  });

  // =========================================================================
  // 2. SOKAK GÖZ HİZASI MODU (1,65 m YAYA KAMERASI + WASD YÜRÜYÜŞ)
  // =========================================================================
  let isWalking = false;
  let savedOrbit = null;
  const walkKeys = new Set();

  function findStreetPreset(kind) {
    // kind === 'am' -> Ana Cadde (tarik_am), 'has' -> Çıkmaz Sk. (tarik_has)
    const roads = solvedData.roads || [];
    const targetType = kind === "has" ? "culdesac" : "primary";
    let best = roads.find((r) => r.street_type === targetType && r.points && r.points.length >= 2);
    if (!best) best = roads[0];
    const p0 = best.points[0], p1 = best.points[1];
    const mx = (p0[0] + p1[0]) * 0.5;
    const my = (p0[1] + p1[1]) * 0.5;
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1;
    const dirX = dx / len, dirY = dy / len;
    const z = sampleTerrainZ(mx, my);
    return {
      x: mx - dirX * 4,
      y: my - dirY * 4,
      z,
      tx: mx + dirX * 14,
      ty: my + dirY * 14,
      tz: sampleTerrainZ(mx + dirX * 14, my + dirY * 14),
      name: best.name,
    };
  }

  function enterStreetViewAt(x, y, z, tx, ty, tz, label = "Sokak Göz Hizası") {
    if (!isWalking) {
      savedOrbit = {
        pos: camera.position.clone(),
        tgt: controls.target.clone(),
        minDist: controls.minDistance,
        maxPolar: controls.maxPolarAngle,
      };
    }
    isWalking = true;
    const groundZ = Number.isFinite(z) ? z : sampleTerrainZ(x, y);
    const eyePos = b2t(x, y, groundZ + 1.65);
    const lookZ = Number.isFinite(tz) ? tz : sampleTerrainZ(tx, ty);
    const lookPos = b2t(tx, ty, lookZ + 1.65);
    controls.minDistance = 1.2;
    controls.maxPolarAngle = Math.PI * 0.56;
    setCameraFlight(eyePos, lookPos);
    walkBanner.classList.add("open");
    document.getElementById("sp-walk-title").innerHTML =
      `<strong>👁️ Göz Hizası (1,65 m) · ${label}</strong> · <code>W A S D</code> yürü, fareyle bak`;
    if (typeof onStreetViewChange === "function") onStreetViewChange();
  }

  function exitStreetView() {
    if (!isWalking) return;
    isWalking = false;
    walkKeys.clear();
    walkBanner.classList.remove("open");
    document.getElementById("sp-walk-am").classList.remove("active");
    document.getElementById("sp-walk-has").classList.remove("active");
    if (savedOrbit) {
      controls.minDistance = savedOrbit.minDist;
      controls.maxPolarAngle = savedOrbit.maxPolar;
      setCameraFlight(savedOrbit.pos, savedOrbit.tgt);
      savedOrbit = null;
    }
    if (typeof onStreetViewChange === "function") onStreetViewChange();
  }

  document.getElementById("sp-walk-am").addEventListener("click", () => {
    const s = findStreetPreset("am");
    document.getElementById("sp-walk-am").classList.add("active");
    document.getElementById("sp-walk-has").classList.remove("active");
    enterStreetViewAt(s.x, s.y, s.z, s.tx, s.ty, s.tz, `Tarîk-i Âm · ${s.name}`);
  });

  document.getElementById("sp-walk-has").addEventListener("click", () => {
    const s = findStreetPreset("has");
    document.getElementById("sp-walk-has").classList.add("active");
    document.getElementById("sp-walk-am").classList.remove("active");
    enterStreetViewAt(s.x, s.y, s.z, s.tx, s.ty, s.tz, `Tarîk-i Hâs (Çıkmaz) · ${s.name}`);
  });

  document.getElementById("sp-walk-exit").addEventListener("click", exitStreetView);

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isWalking) { exitStreetView(); return; }
    if (!isWalking) return;
    const k = e.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
      walkKeys.add(k);
    }
  });
  window.addEventListener("keyup", (e) => walkKeys.delete(e.key.toLowerCase()));

  // =========================================================================
  // 3. 3B "BELGEDEN KOORDİNATA" SINIR ÇÖZÜCÜ OKLARI + KOT FARKI
  // =========================================================================
  let constraintsEnabled = true;
  const constraintGroup = new THREE.Group();
  scene.add(constraintGroup);

  const edgeIndex = new Map();
  for (const e of solvedData.edges || []) {
    if (!edgeIndex.has(e.from)) edgeIndex.set(e.from, []);
    if (!edgeIndex.has(e.to)) edgeIndex.set(e.to, []);
    edgeIndex.get(e.from).push({ other: e.to, reason: e.reason });
    edgeIndex.get(e.to).push({ other: e.from, reason: e.reason });
  }

  function clearGroup(grp) {
    while (grp.children.length) {
      const ch = grp.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) {
        if (ch.material.map) ch.material.map.dispose();
        ch.material.dispose();
      }
    }
  }

  let lastSelectedId = null;

  function showConstraintVectors(entityId) {
    lastSelectedId = entityId;
    clearGroup(constraintGroup);
    if (!constraintsEnabled || !entityId) return;
    const item = parcelById.get(entityId) || anchorById.get(entityId);
    if (!item) return;

    const origin = b2t(item.x, item.y, (item.z || 0) + (item.h || 6) + 1.8);

    // ±m belirsizlik halkası
    const errR = Math.max(4, Math.min(45, Number(item.error_m || 15)));
    const ringGeo = new THREE.RingGeometry(errR - 0.65, errR, 40);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(b2t(item.x, item.y, (item.z || 0) + 0.55));
    constraintGroup.add(ring);

    const neighbors = (edgeIndex.get(entityId) || []).slice(0, 6);
    const colors = [0x38bdf8, 0xf59e0b, 0x34d399, 0xf472b6, 0xa78bfa, 0xfb7185];
    neighbors.forEach((nb, idx) => {
      const target = parcelById.get(nb.other) || anchorById.get(nb.other);
      if (!target) return;
      const dst = b2t(target.x, target.y, (target.z || 0) + (target.h || 6) + 1.8);
      const mid = origin.clone().lerp(dst, 0.5);
      mid.y += Math.min(18, origin.distanceTo(dst) * 0.14 + 3);
      const curve = new THREE.QuadraticBezierCurve3(origin, mid, dst);
      const pts = curve.getPoints(24);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: colors[idx % colors.length], transparent: true, opacity: 0.92 });
      constraintGroup.add(new THREE.Line(geo, mat));

      const dz = (Number(target.z || 0) - Number(item.z || 0)).toFixed(1);
      const sign = Number(dz) >= 0 ? "+" : "";
      const dist = Math.round(Math.hypot(target.x - item.x, target.y - item.y));
      const sp = makeTextSprite(`Komşu · ${dist}m · Kot ${sign}${dz}m`, "rgba(11,14,18,0.9)", "#e0f2fe", "#38bdf8");
      sp.position.copy(mid);
      sp.scale.set(17, 3.8, 1);
      constraintGroup.add(sp);
    });
  }

  document.getElementById("sp-constraints").addEventListener("click", (e) => {
    constraintsEnabled = !constraintsEnabled;
    e.currentTarget.classList.toggle("active", constraintsEnabled);
    if (constraintsEnabled && lastSelectedId) showConstraintVectors(lastSelectedId);
    else clearGroup(constraintGroup);
  });

  // =========================================================================
  // 4. 1550 KIYI vs. 2026 MODERN DOLGU DÜZLEMİ + EV KESİT (RÖNTGEN)
  // =========================================================================
  const shorelineGroup = new THREE.Group();
  shorelineGroup.visible = false;
  scene.add(shorelineGroup);

  // İskele-Mihrimah önünde modern Üsküdar Meydanı kıyı dolgusu (~55 m denize doğru)
  const fillShape = new THREE.Shape();
  fillShape.moveTo(-260, -85);
  fillShape.lineTo(140, 145);
  fillShape.lineTo(95, 205);
  fillShape.lineTo(-310, -25);
  fillShape.closePath();
  const fillGeo = new THREE.ShapeGeometry(fillShape);
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4, transparent: true, opacity: 0.34, side: THREE.DoubleSide,
  });
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.rotation.x = -Math.PI / 2;
  fillMesh.position.y = 0.85;
  shorelineGroup.add(fillMesh);

  const edgeLine = new THREE.LineLoop(
    new THREE.EdgesGeometry(fillGeo),
    new THREE.LineBasicMaterial({ color: 0x22d3ee })
  );
  edgeLine.rotation.x = -Math.PI / 2;
  edgeLine.position.y = 0.95;
  shorelineGroup.add(edgeLine);

  const shoreLabel = makeTextSprite("2026 Modern Meydan Dolgusu (1550'de Denizdi)", "rgba(8,51,68,0.92)", "#cffafe", "#22d3ee");
  shoreLabel.position.copy(b2t(-75, 55, 11));
  shoreLabel.scale.set(34, 6.2, 1);
  shorelineGroup.add(shoreLabel);

  document.getElementById("sp-shoreline").addEventListener("click", (e) => {
    shorelineGroup.visible = !shorelineGroup.visible;
    e.currentTarget.classList.toggle("active", shorelineGroup.visible);
    if (shorelineGroup.visible) {
      setCameraFlight(b2t(-115, 75, 68), b2t(45, -15, 6));
    }
  });

  // Ev Kesit (Röntgen) Modu
  let xrayActive = false;
  let xrayTargetId = null;
  const xrayGroup = new THREE.Group();
  scene.add(xrayGroup);

  function clearXray() {
    if (xrayTargetId) {
      const meshes = meshesByEntityId.get(xrayTargetId) || [];
      for (const m of meshes) {
        const orig = originalMats.get(m);
        if (orig) m.material = orig;
      }
    }
    clearGroup(xrayGroup);
    xrayTargetId = null;
  }

  function applyXray(entityId) {
    clearXray();
    if (!xrayActive || !entityId) return;
    const item = parcelById.get(entityId);
    if (!item) return;
    xrayTargetId = entityId;
    const meshes = meshesByEntityId.get(entityId) || [];
    const ghostMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0, transparent: true, opacity: 0.24, depthWrite: false, roughness: 0.5,
    });
    for (const m of meshes) m.material = ghostMat;

    const base = b2t(item.x, item.y, item.z || 0);
    // Fevkânî üst kat vurgusu
    if (item.has_upper_floor || item.floors >= 2) {
      const upper = new THREE.Mesh(
        new THREE.BoxGeometry((item.w || 6) * 0.85, 2.7, (item.d || 5) * 0.85),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.62, emissive: 0x78350f, emissiveIntensity: 0.4 })
      );
      upper.position.set(base.x, base.y + 4.4, base.z);
      upper.rotation.y = item.rot || 0;
      xrayGroup.add(upper);
      const sp = makeTextSprite("Fevkânî (Üst Kat)", "rgba(120,53,15,0.92)", "#fef3c7", "#f59e0b");
      sp.position.set(base.x, base.y + 8.6, base.z);
      sp.scale.set(14, 3.2, 1);
      xrayGroup.add(sp);
    }
    // Avluda Kuyu (Bîr)
    if (item.has_well) {
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.75, 1.3, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.6 })
      );
      well.position.set(base.x + 2.4, base.y + 0.7, base.z + 2.0);
      xrayGroup.add(well);
      const sp = makeTextSprite("Bîr (Su Kuyusu)", "rgba(12,74,110,0.92)", "#e0f2fe", "#38bdf8");
      sp.position.set(base.x + 2.4, base.y + 3.2, base.z + 2.0);
      sp.scale.set(13, 3.0, 1);
      xrayGroup.add(sp);
    }
    // Avluda Fırın (Furun)
    if (item.has_oven) {
      const oven = new THREE.Mesh(
        new THREE.SphereGeometry(0.8, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.7 })
      );
      oven.position.set(base.x - 2.3, base.y + 0.5, base.z + 1.8);
      xrayGroup.add(oven);
      const sp = makeTextSprite("Furun (Ekmek Fırını)", "rgba(124,45,18,0.92)", "#ffedd5", "#f97316");
      sp.position.set(base.x - 2.3, base.y + 3.0, base.z + 1.8);
      sp.scale.set(14, 3.0, 1);
      xrayGroup.add(sp);
    }
  }

  document.getElementById("sp-xray").addEventListener("click", (e) => {
    xrayActive = !xrayActive;
    e.currentTarget.classList.toggle("active", xrayActive);
    if (xrayActive && lastSelectedId) applyXray(lastSelectedId);
    else clearXray();
  });

  // =========================================================================
  // 5. CANLI ŞEHİR (InstancedMesh 1,70 m Yayalar + Hareketli Kayıklar + Güneş)
  // =========================================================================
  const walkers = [];
  const mainRoads = (solvedData.roads || []).filter(
    (r) => (r.street_type === "primary" || r.street_type === "secondary") && r.points && r.points.length >= 2
  );
  const WALKER_COUNT = Math.min(72, mainRoads.length * 6);

  let bodyInst = null, headInst = null;
  const dummy = new THREE.Object3D();

  if (WALKER_COUNT > 0) {
    const bodyGeo = new THREE.CylinderGeometry(0.22, 0.30, 1.32, 7);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const headGeo = new THREE.SphereGeometry(0.18, 8, 6);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.7 });

    bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, WALKER_COUNT);
    headInst = new THREE.InstancedMesh(headGeo, headMat, WALKER_COUNT);
    bodyInst.castShadow = true;

    const palette = [0x8c2d2d, 0x2c4c6e, 0x4e6342, 0x9a6b32, 0x5c3d5e, 0x3b4958];
    const tmpColor = new THREE.Color();

    for (let i = 0; i < WALKER_COUNT; i++) {
      const road = mainRoads[i % mainRoads.length];
      const segIdx = i % (road.points.length - 1);
      const p0 = road.points[segIdx], p1 = road.points[segIdx + 1];
      walkers.push({
        x0: p0[0], y0: p0[1], x1: p1[0], y1: p1[1],
        u: (i * 0.173) % 1,
        speed: 0.015 + (i % 5) * 0.004,
        dir: i % 2 === 0 ? 1 : -1,
        lane: ((i % 3) - 1) * 0.85,
      });
      tmpColor.setHex(palette[i % palette.length]);
      bodyInst.setColorAt(i, tmpColor);
    }
    bodyInst.instanceColor.needsUpdate = true;
    scene.add(bodyInst);
    scene.add(headInst);
  }

  // Kayıklara temel pozisyon kaydet (süzülme rotası için)
  for (const k of kayikMeshes) {
    k.baseX = k.mesh.position.x;
    k.baseZ = k.mesh.position.z;
    k.driftAmp = 6 + (k.phase % 4) * 3.5;
  }

  // Güneş Saati Kaydırıcısı (08:00 - 18:30)
  function setSunHour(hour) {
    const frac = (hour - 6) / 13.5; // 0..1
    const elevDeg = Math.max(8, Math.sin(Math.max(0.05, Math.min(0.95, frac)) * Math.PI) * 56);
    const azimDeg = -60 - frac * 115; // doğu → güney → batı-güneybatı
    const phi = THREE.MathUtils.degToRad(90 - elevDeg);
    const theta = THREE.MathUtils.degToRad(azimDeg);
    sunDir.setFromSphericalCoords(1, phi, theta);
    sunOffset.copy(sunDir).multiplyScalar(420);
    if (sky?.material?.uniforms?.sunPosition) {
      sky.material.uniforms.sunPosition.value.copy(sunDir);
    }
    // Sabah/akşam sıcak altın, öğle beyaz-sarı
    const warmth = 1 - Math.min(1, elevDeg / 45);
    sun.color.setHSL(0.095 - warmth * 0.025, 0.55 + warmth * 0.35, 0.84 - warmth * 0.14);
    sun.intensity = 1.65 + (elevDeg / 56) * 0.85;
    const hh = Math.floor(hour);
    const mm = String(Math.round((hour - hh) * 60)).padStart(2, "0");
    const lbl = document.getElementById("sp-hour-lbl");
    if (lbl) lbl.textContent = `${String(hh).padStart(2, "0")}:${mm}`;
  }

  document.getElementById("sp-hour").addEventListener("input", (e) => {
    setSunHour(Number(e.target.value));
  });

  // =========================================================================
  // FRAME UPDATE (animate loop içinde çağrılır)
  // =========================================================================
  const fwdVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  function update(t, dt = 0.016) {
    // 1. Zaman kaydırıcısı ev yükselme animasyonu
    if (parcelScaleAnims.size > 0) {
      for (const [id, st] of parcelScaleAnims.entries()) {
        st.t = Math.min(1, st.t + dt * 4.5);
        const ease = 1 - Math.pow(1 - st.t, 3);
        const meshes = meshesByEntityId.get(id) || [];
        for (const m of meshes) m.scale.y = ease;
        if (st.t >= 1) parcelScaleAnims.delete(id);
      }
    }

    // 2. Göz hizası WASD yürüyüş
    if (isWalking && walkKeys.size > 0) {
      camera.getWorldDirection(fwdVec);
      fwdVec.y = 0;
      if (fwdVec.lengthSq() > 1e-4) fwdVec.normalize();
      rightVec.crossVectors(fwdVec, upVec).normalize();
      const step = 12.0 * dt;
      const move = new THREE.Vector3();
      if (walkKeys.has("w") || walkKeys.has("arrowup")) move.addScaledVector(fwdVec, step);
      if (walkKeys.has("s") || walkKeys.has("arrowdown")) move.addScaledVector(fwdVec, -step);
      if (walkKeys.has("d") || walkKeys.has("arrowright")) move.addScaledVector(rightVec, step);
      if (walkKeys.has("a") || walkKeys.has("arrowleft")) move.addScaledVector(rightVec, -step);
      camera.position.add(move);
      controls.target.add(move);
      // Yere 1,65 m kilitle (b2t: x = x, y = -z)
      const gZ = sampleTerrainZ(camera.position.x, -camera.position.z);
      const targetEyeY = gZ + 1.65;
      const dy = targetEyeY - camera.position.y;
      camera.position.y += dy * 0.25;
      controls.target.y += dy * 0.25;
    }

    // 3. InstancedMesh yayaları güncelle
    if (bodyInst && headInst) {
      for (let i = 0; i < walkers.length; i++) {
        const w = walkers[i];
        w.u += w.speed * w.dir * dt;
        if (w.u > 1) { w.u = 1; w.dir = -1; }
        if (w.u < 0) { w.u = 0; w.dir = 1; }
        const wx = w.x0 + (w.x1 - w.x0) * w.u;
        const wy = w.y0 + (w.y1 - w.y0) * w.u;
        const dx = w.x1 - w.x0, dy = w.y1 - w.y0;
        const l = Math.hypot(dx, dy) || 1;
        const px = wx - (dy / l) * w.lane;
        const py = wy + (dx / l) * w.lane;
        const wz = sampleTerrainZ(px, py);
        const bob = Math.abs(Math.sin(t * 5.2 + i)) * 0.08;
        const pos = b2t(px, py, wz);
        dummy.position.set(pos.x, pos.y + 0.66 + bob, pos.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bodyInst.setMatrixAt(i, dummy.matrix);
        dummy.position.set(pos.x, pos.y + 1.50 + bob, pos.z);
        dummy.updateMatrix();
        headInst.setMatrixAt(i, dummy.matrix);
      }
      bodyInst.instanceMatrix.needsUpdate = true;
      headInst.instanceMatrix.needsUpdate = true;
    }

    // 4. Hareketli Boğaz kayıkları
    for (const k of kayikMeshes) {
      if (k.baseX !== undefined) {
        k.mesh.position.x = k.baseX + Math.sin(t * 0.16 + k.phase) * k.driftAmp;
        k.mesh.position.z = k.baseZ + Math.cos(t * 0.12 + k.phase) * (k.driftAmp * 0.55);
      }
    }
  }

  // Başlangıçta 1591 tüm 16. yy göster
  applyYearFilter(1591, false);

  const api = {
    applyYearFilter,
    setYearForTour(inTour = true) {
      stopPlay();
      if (inTour) applyYearFilter(1591, false);
      bar.style.display = inTour ? "none" : "flex";
    },
    enterStreetViewAt,
    exitStreetView,
    onSelectEntity(entityId) {
      showConstraintVectors(entityId);
      if (xrayActive) applyXray(entityId);
    },
    update,
  };
  window.__uskudarSpatial = api;
  return api;
}
