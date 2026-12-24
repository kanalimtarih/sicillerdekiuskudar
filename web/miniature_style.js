// Realistic 2K PBR Street Interactivity & Selective Plaster Overlay Helper
// Preserves 100% of authentic Blender 2K photogrammetry textures (alaturka roof tiles, timber, stone, cobble, grass)
// while providing clickable/highlightable 3D road ribbons for all solved Ottoman streets.

export function applyOttomanMiniatureWorld(ctx) {
  const { THREE, scene, root, b2t, solvedData, demData } = ctx;

  const ORIGIN_LAT = 41.0269;
  const ORIGIN_LON = 29.0147;
  const M_PER_DEG_LAT = 111055.0;
  const M_PER_DEG_LON = 111320.0 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

  function sampleTerrainZ(x, y) {
    if (demData && demData.lats && demData.lons && demData.elevations_m) {
      const { lats, lons, elevations_m: elev } = demData;
      const lat = Math.max(lats[0], Math.min(lats[lats.length - 1], ORIGIN_LAT + y / M_PER_DEG_LAT));
      const lon = Math.max(lons[0], Math.min(lons[lons.length - 1], ORIGIN_LON + x / M_PER_DEG_LON));
      let i = 0, j = 0;
      for (let k = 0; k < lats.length - 1; k++) if (lats[k] <= lat && lat <= lats[k + 1]) { i = k; break; }
      for (let k = 0; k < lons.length - 1; k++) if (lons[k] <= lon && lon <= lons[k + 1]) { j = k; break; }
      const ty = (lat - lats[i]) / Math.max(1e-9, lats[i + 1] - lats[i]);
      const tx = (lon - lons[j]) / Math.max(1e-9, lons[j + 1] - lons[j]);
      const z = (1 - ty) * ((1 - tx) * elev[i][j] + tx * elev[i][j + 1]) + ty * ((1 - tx) * elev[i + 1][j] + tx * elev[i + 1][j + 1]);
      return Math.max(1.1, z);
    }
    let bestZ = 12, bestD = 1e9;
    for (const p of solvedData.parcels) {
      const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d2 < bestD) { bestD = d2; bestZ = p.z; }
    }
    return bestZ;
  }

  // Keep ALL authentic 2K PBR materials from Blender GLB untouched!
  // Only index plaster sub-meshes for optional thematic overlays and tune texture anisotropy for crisp stone/roof detail.
  const plasterMeshes = [];
  const basePlasterMat = new Map();

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const mat = obj.material;
    const matName = mat?.name || "";
    if (mat && mat.map) {
      mat.map.anisotropy = 8;
    }
    // Eski model: sıva malzemeleri. Gravür modeli: duvar ton malzemeleri (ahşap/badana); katmanlar bunları boyar.
    if (matName === "M_PlasterWarm" || matName === "M_PlasterOchre" || /^M_Gravur_(?:Ahsap|Badana)_\d+$/.test(matName)) {
      obj.userData.isPlaster = true;
      plasterMeshes.push(obj);
      basePlasterMat.set(obj, mat);
    }
  });

  // Build invisible clickable & highlightable 3D road ribbons for all historical + organic neighborhood streets
  const roadGroup = new THREE.Group();
  scene.add(roadGroup);
  const roadClickables = [];
  const roadMeshByIndex = new Map();

  function buildRoadRibbonGeometry(pts2d, halfWidth) {
    const dense = [];
    for (let i = 0; i < pts2d.length - 1; i++) {
      const [x0, y0] = pts2d[i];
      const [x1, y1] = pts2d[i + 1];
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(segLen / 10));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        dense.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
      }
    }
    dense.push(pts2d[pts2d.length - 1]);

    const positions = [];
    const indices = [];
    for (let i = 0; i < dense.length; i++) {
      const [x, y] = dense[i];
      const prev = dense[Math.max(0, i - 1)];
      const next = dense[Math.min(dense.length - 1, i + 1)];
      let dx = next[0] - prev[0], dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const nx = -dy * halfWidth, ny = dx * halfWidth;
      const z = sampleTerrainZ(x, y) + 1.25;
      const left = b2t(x + nx, y + ny, z);
      const right = b2t(x - nx, y - ny, z);
      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      if (i < dense.length - 1) {
        const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return { geo, midPt: dense[Math.floor(dense.length / 2)] };
  }

  const roadIdleMat = new THREE.MeshBasicMaterial({
    color: 0xd9822b,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  (solvedData.roads || []).forEach((rd, idx) => {
    if (!rd.points || rd.points.length < 2) return;
    const hw = rd.street_type === "main" ? 4.4 : rd.street_type === "secondary" ? 3.4 : 2.6;
    const { geo, midPt } = buildRoadRibbonGeometry(rd.points, hw);
    const mesh = new THREE.Mesh(geo, roadIdleMat.clone());
    const midZ = sampleTerrainZ(midPt[0], midPt[1]);
    mesh.userData = { isRoad: true, roadIndex: idx, road: rd, midX: midPt[0], midY: midPt[1], midZ };
    roadGroup.add(mesh);
    roadClickables.push(mesh);
    roadMeshByIndex.set(idx, mesh);
  });

  function highlightRoads(roadStylesMap) {
    for (const [idx, mesh] of roadMeshByIndex.entries()) {
      const st = roadStylesMap?.get(idx);
      if (st) {
        mesh.material.color.setHex(st.color);
        mesh.material.opacity = st.opacity ?? 0.65;
      } else {
        mesh.material.opacity = 0.0;
      }
    }
  }

  return {
    seaMiniatureTex: null,
    plasterMeshes,
    basePlasterMat,
    roadClickables,
    roadMeshByIndex,
    highlightRoads,
    sampleTerrainZ,
  };
}
