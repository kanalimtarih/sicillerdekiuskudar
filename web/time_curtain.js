import { buildCrossDiscoveries } from "./time_curtain_data.js";

const LAT0 = 41.0269;
const LON0 = 29.0147;
const KX = 83978.447;
const KY = 111056.024;
const DEFAULT_ID = "coast";
const STYLE_ID = "tc-time-curtain-style";

const xyToLatLon = (x, y) => [LAT0 + y / KY, LON0 + x / KX];
const latLonToXY = (lat, lon) => [(lon - LON0) * KX, (lat - LAT0) * KY];

const CSS = `
#tc-root {
  position: absolute;
  inset: 0;
  z-index: 17;
  pointer-events: none;
  display: none;
  --curtain-pct: 52%;
  --tc-accent: #38bdf8;
  font-family: inherit;
}
#tc-root.open { display: block; }
#tc-root *, #tc-root *::before, #tc-root *::after { box-sizing: border-box; }
#tc-sat-clip {
  position: absolute;
  inset: 0;
  clip-path: inset(0 0 0 var(--curtain-pct));
  pointer-events: auto;
}
#tc-map {
  width: 100%;
  height: 100%;
  background: #0c131c;
}
#tc-root .leaflet-container {
  background: #0c131c;
  font-family: inherit;
  outline: none;
}
#tc-divider {
  position: absolute;
  top: 0;
  bottom: 0;
  left: var(--curtain-pct);
  width: 2.5px;
  transform: translateX(-50%);
  background: linear-gradient(180deg, #fde68a 0%, #f59e0b 50%, #d97706 100%);
  box-shadow: 0 0 18px rgba(245, 158, 11, 0.85);
  pointer-events: none;
  z-index: 4;
}
#tc-handle {
  position: absolute;
  top: 51%;
  left: var(--curtain-pct);
  transform: translate(-50%, -50%);
  z-index: 6;
  pointer-events: auto;
  touch-action: pan-y;
  cursor: ew-resize;
  background: rgba(13, 17, 24, 0.95);
  border: 1.5px solid #f59e0b;
  border-radius: 999px;
  padding: 8px 16px;
  color: #fef3c7;
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.01em;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.68);
  white-space: nowrap;
  user-select: none;
  -webkit-user-select: none;
}
#tc-handle:focus-within,
#tc-handle:focus-visible {
  outline: 3px solid #fbbf24;
  outline-offset: 4px;
}
#tc-handle.dragging { cursor: grabbing; }
.tc-handle-text { pointer-events: none; }
#tc-root .tc-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
#tc-range {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
  clip-path: inset(50%);
  margin: 0;
}
#tc-range:focus-visible { outline: none; }
#tc-badge-left {
  position: absolute;
  top: 14px;
  left: 16px;
  z-index: 5;
  pointer-events: none;
  max-width: calc(100vw - 340px);
  background: rgba(12, 16, 23, 0.92);
  border: 1.5px solid #d9822b;
  border-radius: 999px;
  padding: 7px 14px;
  color: #fde68a;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.01em;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.5);
}
#tc-top-right {
  position: absolute;
  top: 14px;
  right: 16px;
  z-index: 5;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: flex-end;
  max-width: calc(100vw - 32px);
}
#tc-top-right .tc-pill {
  background: rgba(12, 16, 23, 0.92);
  border: 1.5px solid #06b6d4;
  border-radius: 999px;
  padding: 7px 13px;
  color: #e0f2fe;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.3;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.5);
}
#tc-top-right .tc-top-btn {
  background: rgba(12, 16, 23, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  padding: 7px 12px;
  color: #e2e8f0;
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.3;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
#tc-top-right .tc-top-btn:hover { background: rgba(255, 255, 255, 0.1); }
#tc-top-right .tc-top-btn.active {
  border-color: #ef4444;
  color: #fecaca;
  background: rgba(239, 68, 68, 0.16);
}
#tc-top-right .tc-top-btn:focus-visible {
  outline: 3px solid #fbbf24;
  outline-offset: 3px;
}
#tc-card {
  position: absolute;
  top: 52px;
  left: 16px;
  width: 318px;
  max-width: calc(100vw - 32px);
  z-index: 5;
  pointer-events: auto;
  background: rgba(14, 18, 26, 0.90);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1.5px solid var(--tc-accent);
  border-radius: 14px;
  padding: 11px 13px;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.58);
}
.tc-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 7px;
}
.tc-kicker {
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--tc-accent);
  line-height: 1.35;
}
.tc-mini-btn {
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.05);
  color: #e2e8f0;
  font-size: 15px;
  font-weight: 800;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.tc-mini-btn:hover { background: rgba(255, 255, 255, 0.12); }
.tc-mini-btn:focus-visible { outline: 3px solid #fbbf24; outline-offset: 2px; }
.tc-title {
  margin: 0 0 5px;
  font-size: 15px;
  font-weight: 800;
  line-height: 1.25;
  color: #fff;
}
.tc-desc {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: #cbd5e1;
}
.tc-kpis {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin: 9px 0 10px;
}
.tc-kpi {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 6px 8px;
}
.tc-kpi-label {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #94a3b8;
  line-height: 1.25;
}
.tc-kpi-value {
  margin-top: 1px;
  font-size: 13px;
  font-weight: 800;
  color: #fff;
  line-height: 1.25;
}
.tc-proof-btn {
  width: 100%;
  border: 1.5px solid var(--tc-accent);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.09);
  color: #f8fafc;
  font-family: inherit;
  font-size: 11px;
  font-weight: 800;
  padding: 7px 10px;
  cursor: pointer;
  text-align: center;
  line-height: 1.3;
}
.tc-proof-btn:hover { background: rgba(255, 255, 255, 0.1); }
.tc-proof-btn:focus-visible { outline: 3px solid #fbbf24; outline-offset: 2px; }
#tc-dock {
  position: absolute;
  left: 50%;
  bottom: 14px;
  transform: translateX(-50%);
  width: min(640px, calc(100vw - 28px));
  z-index: 5;
  pointer-events: auto;
  background: rgba(12, 16, 23, 0.90);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  padding: 6px;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.56);
}
.tc-dock-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
@media (max-width: 640px) {
  #tc-dock { border-radius: 14px; }
  .tc-dock-grid { grid-template-columns: 1fr; gap: 4px; }
}
.tc-disc-btn {
  text-align: center;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 999px;
  padding: 6px 10px;
  color: #e2e8f0;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, box-shadow 0.15s, border-color 0.15s;
}
@media (max-width: 640px) {
  .tc-disc-btn { border-radius: 10px; }
}
.tc-disc-btn:hover { background: rgba(255, 255, 255, 0.07); }
.tc-disc-btn:focus-visible { outline: 3px solid #fbbf24; outline-offset: 2px; }
.tc-disc-short {
  display: block;
  font-size: 11.5px;
  font-weight: 800;
  line-height: 1.25;
}
.tc-disc-sub {
  display: block;
  font-size: 10px;
  margin-top: 2px;
  font-weight: 600;
  line-height: 1.25;
}
#tc-labels-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 5;
  overflow: hidden;
}
#tc-root .tc-float-pill {
  pointer-events: auto;
  position: absolute;
  white-space: nowrap;
  background: rgba(10, 14, 20, 0.93);
  border: 1.5px solid #a855f7;
  color: #f8fafc;
  border-radius: 999px;
  padding: 4px 10px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 800;
  line-height: 1.3;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.65);
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
}
#tc-root .tc-float-pill:focus-visible { outline: 3px solid #fbbf24; outline-offset: 2px; }
@media (max-width: 960px) {
  #tc-badge-left { max-width: 44vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; padding: 5px 10px; }
  #tc-top-right { max-width: 50vw; gap: 4px; }
  #tc-top-right .tc-pill { max-width: 48vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; padding: 5px 10px; }
  #tc-card { width: 300px; padding: 11px 13px; top: 50px; }
  .tc-title { font-size: 15px; }
  .tc-desc { font-size: 11.5px; }
  #tc-handle { top: 64%; font-size: 11px; padding: 6px 12px; }
}
@media (max-width: 640px) {
  #tc-badge-left { max-width: calc(100vw - 32px); font-size: 10px; }
  #tc-card { top: 96px; }
  .tc-dock-caption-right { display: none; }
}
`;

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function safeColor(value, fallback) {
  const color = String(value == null ? "" : value).trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(color)) return color;
  if (/^rgba?\([0-9.,\s%]+\)$/.test(color)) return color;
  if (/^[a-zA-Z]{3,20}$/.test(color)) return color;
  return fallback;
}

function hexToRgba(color, alpha) {
  const value = String(color == null ? "" : color).trim();
  if (value.startsWith("rgba")) return value;
  if (value.startsWith("rgb(")) return value.replace(/^rgb\(/, "rgba(").replace(/\)$/, `, ${alpha})`);
  let hex = value.replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((ch) => ch + ch).join("");
  if (hex.length !== 6) return `rgba(168, 85, 247, ${alpha})`;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function tile2lat(y, z) {
  const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function asArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value.forEach === "function" && typeof value.get === "function") {
    const out = [];
    value.forEach((entry) => out.push(entry));
    return out;
  }
  if (typeof value === "object") return Object.keys(value).map((key) => value[key]);
  return [];
}

function hasId(bag, id) {
  if (!bag || id == null) return false;
  if (typeof bag.has === "function") return bag.has(id);
  return Object.prototype.hasOwnProperty.call(bag, id);
}

function numberOrNull(value) {
  return typeof value === "number" && isFinite(value) ? value : null;
}

function parcelXY(parcel) {
  if (!parcel) return null;
  const center = Array.isArray(parcel.center) ? parcel.center : null;
  const centroid = Array.isArray(parcel.centroid) ? parcel.centroid : null;
  const x = numberOrNull(parcel.x != null ? parcel.x : parcel.cx != null ? parcel.cx : center ? center[0] : centroid ? centroid[0] : null);
  const y = numberOrNull(parcel.y != null ? parcel.y : parcel.cy != null ? parcel.cy : center ? center[1] : centroid ? centroid[1] : null);
  if (x == null || y == null) return null;
  return [x, y];
}

function parcelType(parcel) {
  if (!parcel) return "";
  return String(parcel.type != null ? parcel.type : parcel.tip != null ? parcel.tip : parcel.kind != null ? parcel.kind : parcel.kategori != null ? parcel.kategori : "").toLowerCase();
}

function isWomanParcel(parcel) {
  if (!parcel) return false;
  if (parcel.women || parcel.woman || parcel.kadin || parcel.female || parcel.is_women) return true;
  if (parcel.owner_gender === "female" || parcel.owner_gender === "kadin") return true;
  if (parcel.owner && (parcel.owner.gender === "female" || parcel.owner.cinsiyet === "kadin" || parcel.owner.cinsiyet === "kadın")) return true;
  return false;
}

function pinXY(pin) {
  if (!pin) return null;
  const x = numberOrNull(pin.x);
  const y = numberOrNull(pin.y);
  if (x != null && y != null) return [x, y];
  const lat = numberOrNull(pin.lat);
  const lon = numberOrNull(pin.lon);
  if (lat != null && lon != null) return latLonToXY(lat, lon);
  return null;
}

function pinLatLon(pin) {
  if (!pin) return null;
  const lat = numberOrNull(pin.lat);
  const lon = numberOrNull(pin.lon);
  if (lat != null && lon != null) return [lat, lon];
  const x = numberOrNull(pin.x);
  const y = numberOrNull(pin.y);
  if (x != null && y != null) return xyToLatLon(x, y);
  return null;
}

export function initTimeCurtain(ctx) {
  const {
    THREE,
    scene,
    camera,
    controls,
    renderer,
    b2t,
    solvedData,
    waqfData,
    socialData,
    communityData,
    parcelById,
    anchorById,
    labelGroup,
    ringGroup,
    apply3DMode,
    womenParcelSet,
    onInspectEntity,
  } = ctx || {};

  injectStyles();

  const previousRoot = document.getElementById("tc-root");
  if (previousRoot) previousRoot.remove();

  const host = document.getElementById("pane-3d") || document.body;
  const root = document.createElement("div");
  root.id = "tc-root";
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "1550 3B ve 2026 Uydu Zaman Perdesi");
  root.style.setProperty("--curtain-pct", "52%");
  root.style.setProperty("--tc-accent", "#38bdf8");
  root.innerHTML = `
    <div id="tc-sat-clip">
      <div id="tc-map"></div>
    </div>
    <div id="tc-divider"></div>
    <div id="tc-handle">
      <label class="tc-sr-only" for="tc-range">1550 3B ve 2026 Uydu Zaman Perdesi</label>
      <span class="tc-handle-text" aria-hidden="true">◄ 1550 3B&nbsp;&nbsp;|&nbsp;&nbsp;2026 Uydu ►</span>
      <input type="range" id="tc-range" min="6" max="94" step="0.5" value="52" />
    </div>
    <div id="tc-badge-left">🏛️ 1550 · 3B Rekonstrüksiyon</div>
    <div id="tc-top-right">
      <span class="tc-pill">🛰️ 2026 · Üsküdar Uydusu</span>
      <button type="button" class="tc-top-btn" id="tc-align-btn" aria-pressed="false">📐 1:1 Dik Çakıştır</button>
      <button type="button" class="tc-top-btn" id="tc-base-btn" title="Esri 2026 Uydu" aria-label="Esri 2026 Uydu">🛰️ Uydu</button>
      <button type="button" class="tc-top-btn" id="tc-waqf-btn" aria-pressed="false">Kayıp Vakıf Çemberleri</button>
    </div>
    <div id="tc-card">
      <div class="tc-card-head">
        <div class="tc-kicker" id="tc-kicker"></div>
        <button type="button" class="tc-mini-btn" id="tc-collapse-btn" aria-expanded="true" aria-label="Dönüşüm kartını daralt">−</button>
      </div>
      <div id="tc-card-body">
        <h2 class="tc-title" id="tc-title"></h2>
        <p class="tc-desc" id="tc-desc"></p>
        <div class="tc-kpis" id="tc-kpis"></div>
        <button type="button" class="tc-proof-btn" id="tc-proof-btn"></button>
      </div>
    </div>
    <div id="tc-dock" role="group" aria-label="3 Mekânsal Dönüşüm Sahnesi">
      <div class="tc-dock-grid" id="tc-dock-grid"></div>
    </div>
    <div id="tc-labels-layer"></div>
  `;
  host.appendChild(root);

  let discoveries = [];
  try {
    const built = buildCrossDiscoveries({ solvedData, waqfData, socialData, communityData, parcelById, anchorById });
    discoveries = Array.isArray(built) ? built : [];
  } catch (error) {
    discoveries = [];
  }

  let opened = false;
  let activeId = DEFAULT_ID;
  let currentDisc = null;
  let isTopDown = false;
  let baseMode = "sat";
  let waqfOn = false;
  let isSyncing = false;
  let mapPointerActive = false;
  let dragging = false;
  let curtainVal = 52;
  let wheelTimer = null;
  let lmap = null;
  let satLayer = null;
  let osmLayer = null;
  let gridLayer = null;
  let parcelDotsLayer = null;
  let waqfOverlayLayer = null;
  let activePinsLayer = null;

  const pulsingRings = [];
  const floatPills = [];
  const tc3DGroup = THREE ? new THREE.Group() : null;
  if (tc3DGroup && scene) {
    tc3DGroup.name = "tc3DGroup";
    tc3DGroup.visible = false;
    scene.add(tc3DGroup);
  }

  function findDiscovery(id) {
    if (!id) return null;
    return discoveries.find((disc) => disc && disc.id === id) || null;
  }

  function eachParcel(fn) {
    if (!parcelById) return;
    if (typeof parcelById.forEach === "function") {
      parcelById.forEach((parcel, id) => fn(parcel, id));
      return;
    }
    Object.keys(parcelById).forEach((id) => fn(parcelById[id], id));
  }

  function nearestElevation(tx, ty, fallback) {
    let best = typeof fallback === "number" ? fallback : 10;
    let bestDist = Infinity;
    eachParcel((parcel) => {
      const xy = parcelXY(parcel);
      if (!xy) return;
      const z = numberOrNull(parcel.z != null ? parcel.z : parcel.height != null ? parcel.height : parcel.elevation != null ? parcel.elevation : parcel.h);
      if (z == null) return;
      const dx = xy[0] - tx;
      const dy = xy[1] - ty;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = z;
      }
    });
    return best;
  }

  function relaxPolarLimits() {
    if (!controls) return;
    if (typeof controls.minPolarAngle === "number" && controls.minPolarAngle > 0.01) controls.minPolarAngle = 0.01;
    if (typeof controls.maxPolarAngle === "number" && controls.maxPolarAngle < 1.2) controls.maxPolarAngle = 1.2;
  }

  function syncMapFrom3D() {
    if (!opened || isSyncing || !lmap || !controls || !camera) return;
    const lat = LAT0 + -controls.target.z / KY;
    const lon = LON0 + controls.target.x / KX;
    const dist = camera.position.distanceTo(controls.target);
    const aspect = camera.aspect || 1.6;
    const visW = 2 * dist * Math.tan((camera.fov * Math.PI) / 180 / 2) * aspect;
    const wPx = Math.max(360, (renderer && renderer.domElement && renderer.domElement.clientWidth) || window.innerWidth);
    const z = Math.max(14.0, Math.min(18.8, Math.log2((156543.03392 * Math.cos((lat * Math.PI) / 180) * wPx) / Math.max(30, visW))));
    isSyncing = true;
    lmap.setView([lat, lon], z, { animate: false });
    isSyncing = false;
    layoutFloatPills();
  }

  function sync3DFromMap() {
    if (!lmap || !camera || !controls) return;
    const center = lmap.getCenter();
    const xy = latLonToXY(center.lat, center.lng);
    const tz = nearestElevation(xy[0], xy[1], 10);
    const target = b2t(xy[0], xy[1], tz);
    const zoom = lmap.getZoom();
    const wPx = Math.max(360, (renderer && renderer.domElement && renderer.domElement.clientWidth) || window.innerWidth);
    const visW = (156543.03392 * Math.cos((center.lat * Math.PI) / 180) * wPx) / Math.pow(2, zoom);
    const fovRad = (camera.fov * Math.PI) / 180;
    const dist = visW / (2 * Math.tan(fovRad / 2) * (camera.aspect || 1.6));
    const offset = camera.position.clone().sub(controls.target);
    const polar = isTopDown ? 0.015 : 0.5;
    if (!isFinite(dist) || dist < 1 || offset.length() < 1) {
      const fallbackDist = isFinite(dist) && dist >= 1 ? dist : 800;
      offset.set(0, fallbackDist * Math.cos(polar), fallbackDist * Math.sin(polar));
    } else {
      offset.setLength(dist);
    }
    isSyncing = true;
    controls.target.copy(target);
    camera.position.copy(target.clone().add(offset));
    controls.update();
    isSyncing = false;
  }

  function focusCameraAt(lat, lon, zoom) {
    if (!camera || !controls || !THREE) return;
    const xy = latLonToXY(lat, lon);
    const tx = xy[0];
    const ty = xy[1];
    const tz = nearestElevation(tx, ty, 10);
    const wPx = Math.max(360, (renderer && renderer.domElement && renderer.domElement.clientWidth) || window.innerWidth);
    const visW = (156543.03392 * Math.cos((lat * Math.PI) / 180) * wPx) / Math.pow(2, zoom);
    const fovRad = (camera.fov * Math.PI) / 180;
    const aspect = camera.aspect || 1.6;
    const dist = visW / (2 * Math.tan(fovRad / 2) * aspect);
    const polar = isTopDown ? 0.015 : 0.5;
    const target = b2t(tx, ty, tz);
    const camPos = new THREE.Vector3(target.x, target.y + dist * Math.cos(polar), target.z + dist * Math.sin(polar));
    isSyncing = true;
    relaxPolarLimits();
    controls.target.copy(target);
    camera.position.copy(camPos);
    controls.update();
    if (lmap) lmap.setView([lat, lon], zoom, { animate: false });
    isSyncing = false;
  }

  function applyPolar() {
    if (!camera || !controls) return;
    const polar = isTopDown ? 0.015 : 0.5;
    const target = controls.target.clone();
    const dist = Math.max(40, camera.position.distanceTo(controls.target));
    isSyncing = true;
    relaxPolarLimits();
    camera.position.set(target.x, target.y + dist * Math.cos(polar), target.z + dist * Math.sin(polar));
    controls.update();
    isSyncing = false;
    syncMapFrom3D();
  }

  function onMapMove() {
    if (!opened || isSyncing || !mapPointerActive) return;
    sync3DFromMap();
    layoutFloatPills();
  }

  function createFallbackGrid(L) {
    const FallbackGrid = L.GridLayer.extend({
      createTile(coords) {
        const size = 256;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
        const g = canvas.getContext("2d");
        if (!g) return canvas;
        g.scale(dpr, dpr);

        g.fillStyle = "#0c131c";
        g.fillRect(0, 0, size, size);

        const z = coords.z;
        const n = Math.pow(2, z);
        const lonL = (coords.x / n) * 360 - 180;
        const lonR = ((coords.x + 1) / n) * 360 - 180;
        const latT = tile2lat(coords.y, z);
        const latB = tile2lat(coords.y + 1, z);
        const px = (lon) => ((lon - lonL) / (lonR - lonL)) * size;
        const py = (lat) => ((latT - lat) / (latT - latB)) * size;

        const shore = [
          [41.04, 29.019],
          [41.033, 29.0175],
          [41.027, 29.0158],
          [41.021, 29.0148],
          [41.015, 29.0138],
          [41.009, 29.0128],
        ];
        const sea = shore.concat([[41.009, 28.98], [41.045, 28.98]]);
        g.beginPath();
        sea.forEach((point, index) => {
          const X = px(point[1]);
          const Y = py(point[0]);
          if (index === 0) g.moveTo(X, Y);
          else g.lineTo(X, Y);
        });
        g.closePath();
        g.fillStyle = "rgba(9, 32, 48, 0.96)";
        g.fill();

        g.beginPath();
        shore.forEach((point, index) => {
          const X = px(point[1]);
          const Y = py(point[0]);
          if (index === 0) g.moveTo(X, Y);
          else g.lineTo(X, Y);
        });
        g.strokeStyle = "rgba(45, 212, 191, 0.35)";
        g.lineWidth = 1.4;
        g.stroke();

        const meydan = [
          [41.025, 29.014],
          [41.0276, 29.0142],
          [41.0278, 29.0178],
          [41.0252, 29.0174],
        ];
        g.beginPath();
        meydan.forEach((point, index) => {
          const X = px(point[1]);
          const Y = py(point[0]);
          if (index === 0) g.moveTo(X, Y);
          else g.lineTo(X, Y);
        });
        g.closePath();
        g.fillStyle = "rgba(16, 185, 129, 0.14)";
        g.fill();
        g.strokeStyle = "rgba(16, 185, 129, 0.4)";
        g.lineWidth = 1;
        g.stroke();

        const step = z >= 16 ? 0.001 : z >= 14 ? 0.0025 : 0.005;
        g.strokeStyle = "rgba(148, 163, 184, 0.10)";
        g.lineWidth = 1;
        for (let lon = Math.ceil(lonL / step) * step; lon <= lonR; lon += step) {
          const X = px(lon);
          g.beginPath();
          g.moveTo(X, 0);
          g.lineTo(X, size);
          g.stroke();
        }
        for (let lat = Math.ceil(latB / step) * step; lat <= latT; lat += step) {
          const Y = py(lat);
          g.beginPath();
          g.moveTo(0, Y);
          g.lineTo(size, Y);
          g.stroke();
        }

        g.fillStyle = "rgba(148, 163, 184, 0.35)";
        g.font = "9px ui-monospace, monospace";
        g.fillText(`z${z} ${coords.x}/${coords.y}`, 7, 13);

        if (z >= 13 && (coords.x + coords.y) % 2 === 0) {
          g.save();
          g.fillStyle = "rgba(226, 232, 240, 0.16)";
          g.font = "600 10.5px system-ui, sans-serif";
          g.textAlign = "center";
          g.fillText("2026 Üsküdar Koordinat Altlığı", size / 2, size - 10);
          g.restore();
        }

        return canvas;
      },
    });
    return new FallbackGrid({ tileSize: 256, zIndex: 0, updateWhenIdle: false, updateWhenZooming: false });
  }

  function buildWaqfOverlay() {
    if (!waqfOverlayLayer || !window.L) return;
    const L = window.L;
    waqfOverlayLayer.clearLayers();
    asArray(waqfData).forEach((entry) => {
      if (!entry || !String(entry.status || "").includes("Kayıp")) return;
      let ll = null;
      const elat = numberOrNull(entry.estimated_lat ?? entry.lat);
      const elon = numberOrNull(entry.estimated_lon ?? entry.lon);
      if (elat != null && elon != null) ll = [elat, elon];
      else if (numberOrNull(entry.x) != null && numberOrNull(entry.y) != null) ll = xyToLatLon(entry.x, entry.y);
      if (!ll) return;
      const radius = numberOrNull(entry.search_radius_m) || numberOrNull(entry.radius) || 33.5;
      L.circle(ll, {
        radius,
        color: "#ef4444",
        weight: 1.6,
        dashArray: "6 5",
        fillColor: "#ef4444",
        fillOpacity: 0.05,
        opacity: 0.8,
        interactive: false,
      }).addTo(waqfOverlayLayer);
    });
  }

  function attachMapPointerTracking() {
    const el = document.getElementById("tc-map");
    if (!el || el.__tcPointerBound) return;
    el.__tcPointerBound = true;
    const down = () => { mapPointerActive = true; };
    const up = () => { mapPointerActive = false; };
    el.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointercancel", up, { passive: true });
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchend", up, { passive: true });
    el.addEventListener("wheel", () => {
      mapPointerActive = true;
      if (wheelTimer) clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { mapPointerActive = false; }, 550);
    }, { passive: true });
  }

  function initMap() {
    if (lmap || !window.L) return;
    const L = window.L;
    const mapEl = document.getElementById("tc-map");
    if (!mapEl) return;

    lmap = L.map(mapEl, {
      center: [LAT0, LON0],
      zoom: 16,
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
      zoomSnap: 0,
      minZoom: 12,
      maxZoom: 19,
    });

    gridLayer = createFallbackGrid(L);
    gridLayer.addTo(lmap);

    satLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 19,
      crossOrigin: true,
      attribution: "Esri World Imagery",
    });
    osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "OpenStreetMap",
    });
    satLayer.addTo(lmap);

    waqfOverlayLayer = L.layerGroup();
    parcelDotsLayer = L.layerGroup().addTo(lmap);
    activePinsLayer = L.layerGroup().addTo(lmap);

    buildWaqfOverlay();
    lmap.on("move", onMapMove);
    attachMapPointerTracking();
  }

  function buildSocialLayer(disc) {
    if (!parcelDotsLayer || !window.L) return;
    const L = window.L;
    const nodes = Array.isArray(socialData) ? socialData : asArray(socialData && (socialData.nodes || socialData.people || socialData.actors));
    const edges = Array.isArray(socialData) ? [] : asArray(socialData && (socialData.edges || socialData.links));
    const nodeMap = new Map();
    nodes.forEach((node, index) => {
      if (!node) return;
      let ll = null;
      if (numberOrNull(node.lat) != null && numberOrNull(node.lon) != null) ll = [node.lat, node.lon];
      else if (numberOrNull(node.x) != null && numberOrNull(node.y) != null) ll = xyToLatLon(node.x, node.y);
      if (!ll) return;
      const key = node.id != null ? node.id : node.key != null ? node.key : index;
      nodeMap.set(key, ll);
      const marker = L.circleMarker(ll, {
        radius: 3.5,
        color: "#f59e0b",
        weight: 1,
        fillColor: "#fbbf24",
        fillOpacity: 0.85,
        opacity: 0.95,
      });
      marker.on("click", () => {
        if (typeof onInspectEntity === "function" && node.id != null && (hasId(parcelById, node.id) || hasId(anchorById, node.id))) {
          onInspectEntity(node.id, false);
        }
      });
      marker.addTo(parcelDotsLayer);
    });

    const lookupParcel = (id) => {
      if (!parcelById || id == null) return null;
      if (typeof parcelById.get === "function") return parcelById.get(id) || null;
      return parcelById[id] || null;
    };
    const resolveEndpoint = (id) => {
      const p = lookupParcel(id);
      if (p) {
        const lat = numberOrNull(p.lat);
        const lon = numberOrNull(p.lon);
        if (lat != null && lon != null) return [lat, lon];
        const x = numberOrNull(p.x);
        const y = numberOrNull(p.y);
        if (x != null && y != null) return xyToLatLon(x, y);
        const pxy = parcelXY(p);
        if (pxy) return xyToLatLon(pxy[0], pxy[1]);
      }
      return nodeMap.get(id) || null;
    };
    const drawnEndpoints = new Set();
    edges.slice(0, 55).forEach((edge) => {
      if (!edge) return;
      let a;
      let b;
      if (Array.isArray(edge)) {
        a = edge[0];
        b = edge[1];
      } else {
        a = edge.source != null ? edge.source : edge.from != null ? edge.from : edge.a;
        b = edge.target != null ? edge.target : edge.to != null ? edge.to : edge.b;
      }
      const pa = resolveEndpoint(a);
      const pb = resolveEndpoint(b);
      if (!pa || !pb) return;
      const color = edge.type === "borc_kefalet" ? "#f59e0b" : "#38bdf8";
      const mx = (pa[0] + pb[0]) / 2;
      const my = (pa[1] + pb[1]) / 2;
      const dx = pb[1] - pa[1];
      const dy = pb[0] - pa[0];
      const len = Math.hypot(dx, dy) || 1;
      const off = len * 0.14;
      const cx = mx - (dy / len) * off;
      const cy = my + (dx / len) * off;
      const points = [];
      for (let i = 0; i <= 12; i += 1) {
        const t = i / 12;
        const u = 1 - t;
        points.push([u * u * pa[0] + 2 * u * t * cx + t * t * pb[0], u * u * pa[1] + 2 * u * t * cy + t * t * pb[1]]);
      }
      L.polyline(points, {
        color,
        weight: 1.6,
        opacity: 0.62,
        interactive: false,
      }).addTo(parcelDotsLayer);

      [[a, pa], [b, pb]].forEach(([endpointId, endpointLL]) => {
        if (drawnEndpoints.has(endpointId)) return;
        drawnEndpoints.add(endpointId);
        L.circleMarker(endpointLL, {
          radius: 3.4,
          color,
          weight: 1.4,
          fillColor: color,
          fillOpacity: 0.8,
          opacity: 0.95,
        }).addTo(parcelDotsLayer);
      });
    });
  }

  function buildWaqfDots() {
    if (!parcelDotsLayer || !window.L) return;
    const L = window.L;
    asArray(waqfData).forEach((entry) => {
      if (!entry || !String(entry.status || "").includes("Kayıp")) return;
      let ll = null;
      const elat = numberOrNull(entry.estimated_lat ?? entry.lat);
      const elon = numberOrNull(entry.estimated_lon ?? entry.lon);
      if (elat != null && elon != null) ll = [elat, elon];
      else if (numberOrNull(entry.x) != null && numberOrNull(entry.y) != null) ll = xyToLatLon(entry.x, entry.y);
      if (!ll) return;
      const marker = L.circleMarker(ll, {
        radius: 3.5,
        color: "#ef4444",
        weight: 1,
        fillColor: "#f87171",
        fillOpacity: 0.85,
        opacity: 0.95,
      });
      marker.on("click", () => {
        const id = entry.id != null ? entry.id : entry.parcel_id;
        if (typeof onInspectEntity === "function" && id != null && (hasId(parcelById, id) || hasId(anchorById, id))) {
          onInspectEntity(id, false);
        }
      });
      marker.addTo(parcelDotsLayer);
    });
  }

  function buildParcelDots(disc) {
    if (!parcelDotsLayer || !window.L) return;
    const L = window.L;
    parcelDotsLayer.clearLayers();
    const id = disc.id;
    let dimCount = 0;

    eachParcel((parcel, pid) => {
      if (!parcel) return;
      const xy = parcelXY(parcel);
      const ll = (numberOrNull(parcel.lat) != null && numberOrNull(parcel.lon) != null)
        ? [parcel.lat, parcel.lon]
        : (xy ? xyToLatLon(xy[0], xy[1]) : null);
      if (!ll) return;
      let color = null;
      let radius = 2.2;
      let opacity = 0.28;

      if (id === "green") {
        if (parcel.has_vineyard) { color = "#a855f7"; radius = 4.5; opacity = 0.9; }
        else if (parcel.has_garden_only) { color = "#22d3ee"; radius = 4.5; opacity = 0.9; }
      } else if (id === "waqfs") {
        if (parcel.evidence_tier === "direct") { color = "#f59e0b"; radius = 3.4; opacity = 0.75; }
        else { color = "#38bdf8"; radius = 2.8; opacity = 0.55; }
      }

      if (!color) {
        if (dimCount >= 1600) return;
        dimCount += 1;
        color = "#64748b";
      }

      const marker = L.circleMarker(ll, {
        radius,
        color,
        weight: color === "#64748b" ? 0 : 1,
        fillColor: color,
        fillOpacity: opacity,
        opacity,
        interactive: true,
        bubblingMouseEvents: false,
      });
      marker.on("click", () => {
        if (typeof onInspectEntity === "function") onInspectEntity(pid, false);
      });
      marker.addTo(parcelDotsLayer);
    });

    if (id === "waqfs") buildWaqfDots();
  }

  function clearGroup(group) {
    if (!group) return;
    while (group.children.length) {
      const child = group.children[group.children.length - 1];
      group.remove(child);
      if (child.geometry && typeof child.geometry.dispose === "function") child.geometry.dispose();
      const material = child.material;
      if (material) {
        const list = Array.isArray(material) ? material : [material];
        list.forEach((mat) => {
          if (mat.map && typeof mat.map.dispose === "function") mat.map.dispose();
          if (typeof mat.dispose === "function") mat.dispose();
        });
      }
    }
  }

  function build3DPin(pin, xy, color) {
    if (!tc3DGroup || !THREE) return;
    const radius = numberOrNull(pin.radiusM) || 24;
    const z = numberOrNull(pin.z) != null ? pin.z : 8;

    const ringGeometry = new THREE.RingGeometry(radius * 0.86, radius, 40);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(b2t(xy[0], xy[1], z + 1.8));
    ring.renderOrder = 940;
    tc3DGroup.add(ring);
    pulsingRings.push(ring);

    const innerGeometry = new THREE.CircleGeometry(radius, 40);
    const innerMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerDisc = new THREE.Mesh(innerGeometry, innerMaterial);
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.copy(b2t(xy[0], xy[1], z + 1.7));
    innerDisc.renderOrder = 939;
    tc3DGroup.add(innerDisc);
  }

  function hideFloatPill(el) {
    if (el && el.style.display !== "none") el.style.display = "none";
  }

  function layoutFloatPills() {
    const rootRect = root.getBoundingClientRect();
    const W = rootRect.width;
    const H = rootRect.height;
    if (!opened || !W || !H || !camera || !b2t) {
      floatPills.forEach(({ el }) => hideFloatPill(el));
      return;
    }
    const curtainX = (curtainVal / 100) * W;
    const placed = [];
    for (const fixedId of ["tc-handle", "tc-card"]) {
      const fx = document.getElementById(fixedId);
      if (fx) {
        const fr = fx.getBoundingClientRect();
        if (fr.width && fr.height) placed.push({ l: fr.left - rootRect.left, t: fr.top - rootRect.top, w: fr.width, h: fr.height });
      }
    }

    floatPills.forEach(({ el, pin }) => {
      if (!el || !pin) return;
      el.style.display = "";
      const pxy = (numberOrNull(pin.x) != null && numberOrNull(pin.y) != null) ? [pin.x, pin.y] : pinXY(pin);
      if (!pxy) {
        hideFloatPill(el);
        return;
      }
      const worldPos = b2t(pxy[0], pxy[1], (numberOrNull(pin.z) != null ? pin.z : 8) + 2);
      const v = worldPos.clone().project(camera);
      const x3d = (v.x * 0.5 + 0.5) * W;
      const y3d = (-v.y * 0.5 + 0.5) * H;

      let pt2d = null;
      if (lmap) {
        const plat = numberOrNull(pin.lat);
        const plon = numberOrNull(pin.lon);
        const ll = (plat != null && plon != null) ? [plat, plon] : pinLatLon(pin);
        if (ll) pt2d = lmap.latLngToContainerPoint(ll);
      }

      const is2026Side = (pt2d ? pt2d.x : x3d) >= curtainX;
      const sx = is2026Side && pt2d ? pt2d.x : x3d;
      const sy = (is2026Side && pt2d ? pt2d.y : y3d) - 22;
      const card = document.getElementById("tc-card");
      const cardCollapsed = card && card.classList.contains("collapsed");
      if (
        (!is2026Side && v.z > 1) ||
        sx < -40 || sx > W + 40 ||
        sy < 48 || sy > H - 96 ||
        (!is2026Side && sx < 340 && sy < 290 && !cardCollapsed)
      ) {
        hideFloatPill(el);
        return;
      }

      el.textContent = is2026Side
        ? (pin.label2026 || pin.label1550 || "")
        : (pin.label1550 || pin.label2026 || "");
      const pw = el.offsetWidth || 210;
      const ph = el.offsetHeight || 26;
      let leftPx;
      if (is2026Side) {
        if (curtainX + 8 > W - pw - 10) {
          hideFloatPill(el);
          return;
        }
        leftPx = Math.max(curtainX + 8, Math.min(W - pw - 10, sx - pw / 2));
      } else {
        if (curtainX - pw - 8 < 10) {
          hideFloatPill(el);
          return;
        }
        leftPx = Math.max(10, Math.min(curtainX - pw - 8, sx - pw / 2));
      }

      let topPx = sy;
      for (let pass = 0; pass < 8; pass += 1) {
        let moved = false;
        for (let i = 0; i < placed.length; i += 1) {
          const o = placed[i];
          const overlapX = !(leftPx + pw + 6 < o.l || leftPx > o.l + o.w + 6);
          const overlapY = !(topPx + ph + 5 < o.t || topPx > o.t + o.h + 5);
          if (overlapX && overlapY) {
            topPx = (o.t + o.h + 6 + ph > H - 96) ? o.t - ph - 6 : o.t + o.h + 6;
            if (topPx < 46) topPx = o.t + o.h + 6;
            moved = true;
          }
        }
        if (!moved) break;
      }
      if (topPx < 46 || topPx > H - 96) {
        hideFloatPill(el);
        return;
      }

      el.style.left = `${Math.round(leftPx)}px`;
      el.style.top = `${Math.round(topPx)}px`;
      placed.push({ l: leftPx, t: topPx, w: pw, h: ph });
    });
  }

  function buildPins(disc) {
    if (activePinsLayer) activePinsLayer.clearLayers();
    clearGroup(tc3DGroup);
    pulsingRings.length = 0;
    floatPills.length = 0;
    const labelsLayer = document.getElementById("tc-labels-layer");
    if (labelsLayer) labelsLayer.innerHTML = "";

    const pins = Array.isArray(disc.pins) ? disc.pins : [];
    pins.forEach((pin) => {
      if (!pin) return;
      const color = safeColor(pin.color, safeColor(disc.accent, "#a855f7"));
      const ll = pinLatLon(pin);
      const xy = pinXY(pin);
      const clickable = pin.id != null && (hasId(parcelById, pin.id) || hasId(anchorById, pin.id));

      if (ll && activePinsLayer && window.L) {
        const L = window.L;
        const circle = L.circle(ll, {
          radius: numberOrNull(pin.radiusM) || 25,
          color,
          weight: 2.4,
          dashArray: pin.dashed ? "6 5" : null,
          fillColor: color,
          fillOpacity: 0.2,
          opacity: 0.95,
        });
        if (clickable && typeof onInspectEntity === "function") {
          circle.on("click", () => onInspectEntity(pin.id, !!pin.isAnchor));
        }
        circle.addTo(activePinsLayer);
      }

      if (labelsLayer && (ll || xy)) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "tc-float-pill";
        el.style.borderColor = color;
        el.style.color = "#f8fafc";
        el.textContent = pin.label2026 || pin.label1550 || "";
        if (clickable && typeof onInspectEntity === "function") {
          el.addEventListener("click", () => onInspectEntity(pin.id, !!pin.isAnchor));
        }
        labelsLayer.appendChild(el);
        floatPills.push({ el, pin, color });
      }

      if (xy) build3DPin(pin, xy, color);
    });

    layoutFloatPills();
  }

  function normalizeKpis(disc) {
    const raw = disc.kpis || disc.metrics || [];
    const out = [];
    if (Array.isArray(raw)) {
      raw.forEach((item) => {
        if (!item) return;
        if (Array.isArray(item)) out.push([String(item[0] == null ? "" : item[0]), String(item[1] == null ? "" : item[1])]);
        else if (typeof item === "object") {
          const label = item.label != null ? item.label : item.k != null ? item.k : item.name;
          const value = item.value != null ? item.value : item.v != null ? item.v : item.val;
          out.push([String(label == null ? "" : label), String(value == null ? "" : value)]);
        }
      });
    } else if (raw && typeof raw === "object") {
      Object.keys(raw).forEach((key) => out.push([key, String(raw[key])]));
    }
    return out.slice(0, 6);
  }

  function updateDockActive(disc) {
    const accent = safeColor(disc.accent, "#a855f7");
    const buttons = document.querySelectorAll("#tc-dock-grid .tc-disc-btn");
    buttons.forEach((btn) => {
      const on = btn.dataset.discId === disc.id;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
      if (on) {
        btn.style.border = `1.5px solid ${accent}`;
        btn.style.boxShadow = `0 0 18px ${hexToRgba(accent, 0.5)}`;
        btn.style.background = "rgba(255, 255, 255, 0.07)";
      } else {
        btn.style.border = "";
        btn.style.boxShadow = "";
        btn.style.background = "";
      }
    });
  }

  function buildDock() {
    const grid = document.getElementById("tc-dock-grid");
    if (!grid) return;
    grid.innerHTML = "";
    discoveries.forEach((disc) => {
      if (!disc || disc.id == null) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tc-disc-btn";
      btn.dataset.discId = disc.id;
      btn.setAttribute("aria-pressed", "false");
      const shortTitle = document.createElement("span");
      shortTitle.className = "tc-disc-short";
      shortTitle.textContent = disc.shortTitle || disc.title || disc.id;
      const shortSub = document.createElement("span");
      shortSub.className = "tc-disc-sub";
      shortSub.style.color = safeColor(disc.accent, "#a855f7");
      shortSub.textContent = disc.shortSub || "";
      btn.appendChild(shortTitle);
      btn.appendChild(shortSub);
      btn.addEventListener("click", () => selectDiscovery(disc.id));
      grid.appendChild(btn);
    });
  }

  function activateDiscovery(id) {
    const disc = findDiscovery(id) || discoveries[0];
    if (!disc) return;
    currentDisc = disc;
    activeId = disc.id;
    const accent = safeColor(disc.accent, "#a855f7");
    root.style.setProperty("--tc-accent", accent);

    const kicker = document.getElementById("tc-kicker");
    if (kicker) kicker.textContent = disc.kicker || "ÇAPRAZ ARŞİV KEŞFİ";
    const title = document.getElementById("tc-title");
    if (title) title.textContent = disc.title || disc.shortTitle || "";
    const desc = document.getElementById("tc-desc");
    if (desc) desc.textContent = disc.desc || "";

    const kpis = document.getElementById("tc-kpis");
    if (kpis) {
      kpis.innerHTML = "";
      normalizeKpis(disc).forEach((entry) => {
        const box = document.createElement("div");
        box.className = "tc-kpi";
        const label = document.createElement("div");
        label.className = "tc-kpi-label";
        label.textContent = entry[0];
        const value = document.createElement("div");
        value.className = "tc-kpi-value";
        value.textContent = entry[1];
        box.appendChild(label);
        box.appendChild(value);
        kpis.appendChild(box);
      });
    }

    const proof = document.getElementById("tc-proof-btn");
    if (proof) {
      const proofName = disc.proofLabel || disc.proofTitle || disc.shortTitle || "Kayıt";
      proof.textContent = `📜 Arşiv Kanıtını Aç: ${proofName}`;
      proof.style.color = "#f8fafc";
      proof.style.background = hexToRgba(accent, 0.20);
      proof.style.borderColor = accent;
      proof.onclick = () => {
        if (typeof onInspectEntity === "function" && disc.proofId != null) {
          onInspectEntity(disc.proofId, !!disc.proofIsAnchor);
        }
      };
    }

    updateDockActive(disc);

    if (opened) {
      if (typeof apply3DMode === "function") apply3DMode(disc.mode3d || "realistic");
      buildParcelDots(disc);
      buildPins(disc);
      if (tc3DGroup) tc3DGroup.visible = true;
      if (ringGroup) ringGroup.visible = Boolean(waqfOn || disc.forceRings);
      const fLat = numberOrNull(disc.focusLat);
      const fLon = numberOrNull(disc.focusLon);
      const fZoom = numberOrNull(disc.zoom) || 16.35;
      if (fLat != null && fLon != null) focusCameraAt(fLat, fLon, fZoom);
    } else if (lmap) {
      buildParcelDots(disc);
      buildPins(disc);
    }
  }

  function setCurtain(pct) {
    const value = Math.max(6, Math.min(94, Number(pct) || 52));
    curtainVal = value;
    root.style.setProperty("--curtain-pct", `${value}%`);
    root.style.setProperty("--attr-min", "6");
    root.style.setProperty("--attr-max", "94");
    root.style.setProperty("--control-value", String(value));
    const range = document.getElementById("tc-range");
    if (range) {
      range.value = String(value);
      range.setAttribute("aria-valuetext", `${Math.round(value)}% 1550 3B Şehir, ${Math.round(100 - value)}% 2026 Uydu`);
    }
    layoutFloatPills();
  }

  function updateFromClientX(clientX) {
    const rect = root.getBoundingClientRect();
    if (!rect.width) return;
    setCurtain(((clientX - rect.left) / rect.width) * 100);
  }

  function setBase(mode) {
    baseMode = mode;
    const btn = document.getElementById("tc-base-btn");
    if (btn) {
      btn.textContent = mode === "sat" ? "🛰️ Uydu" : "🗺️ Sokak";
      const full = mode === "sat" ? "Esri 2026 Uydu" : "2026 Sokak Haritası";
      btn.title = full;
      btn.setAttribute("aria-label", full);
    }
    if (!lmap || !satLayer || !osmLayer) return;
    if (mode === "sat") {
      if (lmap.hasLayer(osmLayer)) lmap.removeLayer(osmLayer);
      if (!lmap.hasLayer(satLayer)) satLayer.addTo(lmap);
    } else {
      if (lmap.hasLayer(satLayer)) lmap.removeLayer(satLayer);
      if (!lmap.hasLayer(osmLayer)) osmLayer.addTo(lmap);
    }
  }

  function applyWaqfState() {
    const btn = document.getElementById("tc-waqf-btn");
    if (btn) {
      btn.classList.toggle("active", waqfOn);
      btn.setAttribute("aria-pressed", String(waqfOn));
    }
    if (ringGroup) ringGroup.visible = opened && waqfOn;
    if (lmap && waqfOverlayLayer) {
      if (waqfOn) {
        if (!lmap.hasLayer(waqfOverlayLayer)) waqfOverlayLayer.addTo(lmap);
      } else if (lmap.hasLayer(waqfOverlayLayer)) {
        lmap.removeLayer(waqfOverlayLayer);
      }
    }
  }

  function setHudHidden(hidden) {
    document.querySelectorAll(".hud-top, .hud-bottom, .sp-bar").forEach((el) => {
      el.style.display = hidden ? "none" : "";
    });
  }

  let prevLabelsVisible = true;
  function open() {
    if (!opened && labelGroup) prevLabelsVisible = labelGroup.visible;
    opened = true;
    if (labelGroup) labelGroup.visible = false;
    root.classList.add("open");
    setHudHidden(true);
    initMap();
    if (lmap) {
      lmap.invalidateSize();
      if (waqfOn && waqfOverlayLayer && !lmap.hasLayer(waqfOverlayLayer)) waqfOverlayLayer.addTo(lmap);
    }
    activateDiscovery(activeId || DEFAULT_ID);
    if (tc3DGroup) tc3DGroup.visible = true;
    if (ringGroup) ringGroup.visible = Boolean(waqfOn || (currentDisc && currentDisc.forceRings));
  }

  function close() {
    opened = false;
    root.classList.remove("open");
    setHudHidden(false);
    if (labelGroup) labelGroup.visible = prevLabelsVisible;
    if (tc3DGroup) tc3DGroup.visible = false;
    if (ringGroup) ringGroup.visible = false;
    mapPointerActive = false;
  }

  function isOpen() {
    return opened;
  }

  function selectDiscovery(id) {
    activateDiscovery(id);
  }

  function handleResize() {
    if (!opened) return;
    if (lmap) lmap.invalidateSize();
    syncMapFrom3D();
    layoutFloatPills();
  }

  function updatePulse(t) {
    if (!opened) return;
    const scale = 1 + Math.sin(t * 3.2) * 0.06;
    pulsingRings.forEach((ring) => {
      if (ring && ring.scale) ring.scale.setScalar(scale);
    });
    layoutFloatPills();
  }

  buildDock();

  const range = document.getElementById("tc-range");
  if (range) {
    range.addEventListener("input", (event) => {
      setCurtain(parseFloat(event.target.value));
    });
  }

  const handle = document.getElementById("tc-handle");
  if (handle) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      dragging = true;
      handle.classList.add("dragging");
      try { handle.setPointerCapture(event.pointerId); } catch (error) { /* noop */ }
      updateFromClientX(event.clientX);
      event.preventDefault();
    });
    handle.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      updateFromClientX(event.clientX);
    });
    const endDrag = (event) => {
      if (!dragging) return;
      dragging = false;
      handle.classList.remove("dragging");
      try {
        if (handle.hasPointerCapture && handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
      } catch (error) { /* noop */ }
    };
    handle.addEventListener("pointerup", endDrag);
    handle.addEventListener("pointercancel", endDrag);
  }

  const collapseBtn = document.getElementById("tc-collapse-btn");
  if (collapseBtn) {
    collapseBtn.addEventListener("click", () => {
      const card = document.getElementById("tc-card");
      const body = document.getElementById("tc-card-body");
      if (!card || !body) return;
      const collapsed = card.classList.toggle("collapsed");
      body.style.display = collapsed ? "none" : "";
      collapseBtn.textContent = collapsed ? "+" : "−";
      collapseBtn.setAttribute("aria-expanded", String(!collapsed));
      collapseBtn.setAttribute("aria-label", collapsed ? "Keşif kartını genişlet" : "Keşif kartını daralt");
    });
  }

  const alignBtn = document.getElementById("tc-align-btn");
  if (alignBtn) {
    alignBtn.addEventListener("click", () => {
      isTopDown = !isTopDown;
      alignBtn.textContent = isTopDown ? "🏛️ 3B Perspektife Dön" : "📐 1:1 Dik Çakıştır";
      alignBtn.setAttribute("aria-pressed", String(isTopDown));
      applyPolar();
    });
  }

  const baseBtn = document.getElementById("tc-base-btn");
  if (baseBtn) {
    baseBtn.addEventListener("click", () => {
      setBase(baseMode === "sat" ? "osm" : "sat");
    });
  }

  const waqfBtn = document.getElementById("tc-waqf-btn");
  if (waqfBtn) {
    waqfBtn.addEventListener("click", () => {
      waqfOn = !waqfOn;
      applyWaqfState();
    });
  }

  if (controls) {
    if (controls.__tcSyncHandler) {
      try { controls.removeEventListener("change", controls.__tcSyncHandler); } catch (error) { /* noop */ }
    }
    controls.__tcSyncHandler = syncMapFrom3D;
    controls.addEventListener("change", syncMapFrom3D);
  }

  setCurtain(52);
  activateDiscovery(DEFAULT_ID);

  return {
    open,
    close,
    isOpen,
    selectDiscovery,
    handleResize,
    updatePulse,
  };
}
