/**
 * WebXR Horizontal Floor Validator & Spatial Floor Map (Branch: Wild).
 * Ensures wild Pokémon and bushes only spawn and walk on real horizontal floor surfaces:
 * 1) Strict angular normal filter (configurable maxTiltDeg, default 15° -> normal.y >= 0.966)
 *    rejects walls, vertical furniture, and steep slopes.
 * 2) Height coherence relative to camera (rejects high shelves/ceilings) and locked floorY
 *    (prevents vertical jumps when moving the camera).
 * 3) Hybrid 2-layer real-surface tracking:
 *    - Layer A (100% ARCore compatible): accumulates validated WebXR hit-test floor cells
 *      (0.45 m grid) and requires multi-hit / neighbor support to ignore tiny surfaces.
 *    - Layer B (optional WebXR plane-detection): reads frame.detectedPlanes, keeps only
 *      horizontal planes above minPlaneAreaM2 and samples interior points safely inside edges.
 */
(function (global) {
  "use strict";

  const DEFAULTS = {
    maxTiltDeg: 15,          // Max angle from vertical up (0,1,0); 15° => cos = 0.9659
    minDropFromCamM: 0.42,   // Floor must be at least 42 cm below the phone camera
    maxDropFromCamM: 2.60,   // Reject bogus floor hits absurdly far below camera
    heightToleranceM: 0.20,  // Max vertical deviation from locked floorY
    cellSizeM: 0.45,         // Spatial grid cell size for hit-test floor map
    maxCells: 180,           // Cap memory footprint
    minPlaneAreaM2: 0.45,    // Ignore tiny horizontal surfaces (e.g. small boxes/armrests)
    planeInsetM: 0.22,       // Shrink spawn points inward from plane polygon edges
  };

  function polygonAreaXZ(pts) {
    if (!pts || pts.length < 3) return 0;
    let sum = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      sum += pts[j].x * pts[i].z - pts[i].x * pts[j].z;
    }
    return Math.abs(sum) * 0.5;
  }

  function pointInPolygonXZ(x, z, pts) {
    if (!pts || pts.length < 3) return false;
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, zi = pts[i].z;
      const xj = pts[j].x, zj = pts[j].z;
      const intersect = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function createFloorMap(opts = {}) {
    const cfg = { ...DEFAULTS, ...opts };
    const minNormalY = Math.cos((cfg.maxTiltDeg * Math.PI) / 180);

    let floorY = null;
    let floorLocked = false;
    const cells = new Map();   // key "cx,cz" -> { cx, cz, x, y, z, hits, lastSeen }
    let validPlanes = [];      // [{ id, y, area, cx, cz, worldPts, insetPts }]
    let wallSegments = [];     // [{ ax, az, bx, bz, nx, nz, yMin, yMax }] from vertical XRPlanes
    const wallPoints = [];     // recent vertical hit-test wall samples [{ x, y, z, nx, nz, t }]
    const MAX_WALL_POINTS = 48;
    let lastPlaneUpdateAt = 0;

    function distPointToSegXZ(px, pz, ax, az, bx, bz) {
      const vx = bx - ax, vz = bz - az;
      const wx = px - ax, wz = pz - az;
      const lenSq = vx * vx + vz * vz;
      if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
      const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
      return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
    }

    function segmentsIntersectXZ(ax, az, bx, bz, cx, cz, dx, dz) {
      const ccw = (p1x, p1z, p2x, p2z, p3x, p3z) =>
        (p3z - p1z) * (p2x - p1x) > (p2z - p1z) * (p3x - p1x);
      return (
        ccw(ax, az, cx, cz, dx, dz) !== ccw(bx, bz, cx, cz, dx, dz) &&
        ccw(ax, az, bx, bz, cx, cz) !== ccw(ax, az, bx, bz, dx, dz)
      );
    }

    function cellKey(cx, cz) {
      return cx + "," + cz;
    }

    function toCell(x, z) {
      return [Math.floor(x / cfg.cellSizeM), Math.floor(z / cfg.cellSizeM)];
    }

    function isValidHitPose(pose, viewerPos) {
      if (!pose || !pose.transform || !pose.transform.matrix) return false;
      // Column-major 4x4 matrix: local +Y axis (surface normal) is (m[4], m[5], m[6])
      const ny = pose.transform.matrix[5];
      if (!Number.isFinite(ny) || ny < minNormalY) return false;

      const py = pose.transform.position.y;
      if (!Number.isFinite(py)) return false;

      if (viewerPos && Number.isFinite(viewerPos.y)) {
        const drop = viewerPos.y - py;
        if (drop < cfg.minDropFromCamM || drop > cfg.maxDropFromCamM) return false;
      }

      if (floorLocked && floorY !== null) {
        if (Math.abs(py - floorY) > cfg.heightToleranceM) return false;
      }
      return true;
    }

    function lockFloorY(y) {
      if (!Number.isFinite(y)) return;
      floorY = y;
      floorLocked = true;
    }

    function addCellSample(x, y, z, weight = 1) {
      const [cx, cz] = toCell(x, z);
      const key = cellKey(cx, cz);
      const now = performance.now();
      const prev = cells.get(key);
      if (prev) {
        prev.hits = Math.min(20, prev.hits + weight);
        prev.x += (x - prev.x) * 0.25;
        prev.y += (y - prev.y) * 0.2;
        prev.z += (z - prev.z) * 0.25;
        prev.lastSeen = now;
      } else {
        if (cells.size >= cfg.maxCells) {
          // Evict oldest cell
          let oldestKey = null, oldestT = Infinity;
          for (const [k, c] of cells) {
            if (c.lastSeen < oldestT) { oldestT = c.lastSeen; oldestKey = k; }
          }
          if (oldestKey !== null) cells.delete(oldestKey);
        }
        cells.set(key, { cx, cz, x, y, z, hits: weight, lastSeen: now });
      }
    }

    function seedAnchor(pos) {
      if (!pos) return;
      lockFloorY(pos.y);
      addCellSample(pos.x, pos.y, pos.z, 3);
    }

    function recordHit(pose, viewerPos) {
      if (!isValidHitPose(pose, viewerPos)) return false;
      const p = pose.transform.position;
      if (floorLocked && floorY !== null) {
        // Gentle floorY drift smoothing only within tight band (no sudden camera jumps)
        if (Math.abs(p.y - floorY) <= 0.08) {
          floorY += (p.y - floorY) * 0.05;
        }
      } else {
        floorY = floorY === null ? p.y : floorY + (p.y - floorY) * 0.15;
      }
      addCellSample(p.x, p.y, p.z, 1);
      return true;
    }

    function recordVerticalHit(pose) {
      if (!pose || !pose.transform || !pose.transform.matrix) return false;
      const m = pose.transform.matrix;
      const ny = m[5];
      // Clearly vertical surface (wall, door, furniture side): |normal.y| < 0.45
      if (!Number.isFinite(ny) || Math.abs(ny) >= 0.45) return false;
      const p = pose.transform.position;
      const nx = m[4], nz = m[6];
      const now = performance.now();
      // Merge with nearby existing wall point to avoid flooding the buffer
      for (let i = 0; i < wallPoints.length; i++) {
        const wp = wallPoints[i];
        if (Math.hypot(wp.x - p.x, wp.z - p.z) < 0.25) {
          wp.x = (wp.x + p.x) * 0.5;
          wp.y = (wp.y + p.y) * 0.5;
          wp.z = (wp.z + p.z) * 0.5;
          wp.t = now;
          return true;
        }
      }
      if (wallPoints.length >= MAX_WALL_POINTS) wallPoints.shift();
      wallPoints.push({ x: p.x, y: p.y, z: p.z, nx, nz, t: now });
      return true;
    }

    function updatePlanes(frame, refSpace, viewerPos) {
      if (!frame || !frame.detectedPlanes || !refSpace) return;
      const now = performance.now();
      if (now - lastPlaneUpdateAt < 350) return;
      lastPlaneUpdateAt = now;

      const nextPlanes = [];
      const nextWalls = [];
      const m4 = new THREE.Matrix4();
      const v3 = new THREE.Vector3();

      for (const plane of frame.detectedPlanes) {
        if (!plane || !plane.polygon || plane.polygon.length < 3) continue;
        const pPose = frame.getPose(plane.planeSpace, refSpace);
        if (!pPose) continue;

        if (plane.orientation === "vertical") {
          m4.fromArray(pPose.transform.matrix);
          let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
          let minY = Infinity, maxY = -Infinity;
          let aPt = null, bPt = null, bestSpan = -1;
          const pts = [];
          for (const pt of plane.polygon) {
            v3.set(pt.x, pt.y || 0, pt.z).applyMatrix4(m4);
            pts.push({ x: v3.x, y: v3.y, z: v3.z });
            if (v3.x < minX) minX = v3.x;
            if (v3.x > maxX) maxX = v3.x;
            if (v3.z < minZ) minZ = v3.z;
            if (v3.z > maxZ) maxZ = v3.z;
            if (v3.y < minY) minY = v3.y;
            if (v3.y > maxY) maxY = v3.y;
          }
          for (let i = 0; i < pts.length; i++) {
            for (let j = i + 1; j < pts.length; j++) {
              const d = Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z);
              if (d > bestSpan) { bestSpan = d; aPt = pts[i]; bPt = pts[j]; }
            }
          }
          if (aPt && bPt && bestSpan >= 0.25) {
            nextWalls.push({
              ax: aPt.x, az: aPt.z,
              bx: bPt.x, bz: bPt.z,
              nx: pPose.transform.matrix[4] || 0,
              nz: pPose.transform.matrix[6] || 0,
              yMin: minY, yMax: maxY,
            });
          }
          continue;
        }

        if (plane.orientation !== "horizontal") continue;
        if (!isValidHitPose(pPose, viewerPos)) continue;

        m4.fromArray(pPose.transform.matrix);
        const worldPts = [];
        let sumX = 0, sumZ = 0;
        for (const pt of plane.polygon) {
          v3.set(pt.x, pt.y || 0, pt.z).applyMatrix4(m4);
          worldPts.push({ x: v3.x, z: v3.z });
          sumX += v3.x;
          sumZ += v3.z;
        }
        const area = polygonAreaXZ(worldPts);
        if (area < cfg.minPlaneAreaM2) continue;

        const cx = sumX / worldPts.length;
        const cz = sumZ / worldPts.length;
        // Slightly inset polygon toward centroid so spawns stay safely away from walls
        const insetPts = worldPts.map((pt) => {
          const dx = cx - pt.x, dz = cz - pt.z;
          const len = Math.hypot(dx, dz) || 1;
          const shift = Math.min(cfg.planeInsetM, len * 0.35);
          return { x: pt.x + (dx / len) * shift, z: pt.z + (dz / len) * shift };
        });

        nextPlanes.push({
          y: pPose.transform.position.y,
          area,
          cx,
          cz,
          worldPts,
          insetPts,
        });
      }
      validPlanes = nextPlanes;
      wallSegments = nextWalls;
    }

    function isNearWall(x, z, clearanceM = 0.42) {
      for (const w of wallSegments) {
        if (distPointToSegXZ(x, z, w.ax, w.az, w.bx, w.bz) < clearanceM) return true;
      }
      const now = performance.now();
      for (let i = wallPoints.length - 1; i >= 0; i--) {
        const wp = wallPoints[i];
        if (now - wp.t > 45000) { wallPoints.splice(i, 1); continue; }
        if (Math.hypot(x - wp.x, z - wp.z) < clearanceM) return true;
      }
      return false;
    }

    function isWallBetween(fromX, fromZ, toX, toZ) {
      for (const w of wallSegments) {
        if (segmentsIntersectXZ(fromX, fromZ, toX, toZ, w.ax, w.az, w.bx, w.bz)) {
          return true;
        }
      }
      return false;
    }

    function getFloorCandidates() {
      if (floorY === null) return [];
      const candidates = [];
      for (const pt of samplePlaneCandidates(12)) {
        candidates.push(pt);
      }
      for (const c of cells.values()) {
        if (!isCellConfirmed(c)) continue;
        const jx = (Math.random() - 0.5) * cfg.cellSizeM * 0.35;
        const jz = (Math.random() - 0.5) * cfg.cellSizeM * 0.35;
        candidates.push({ x: c.x + jx, z: c.z + jz, y: floorY, source: "hittest" });
      }
      return candidates;
    }

    function hasNeighborCell(c) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (dx === 0 && dz === 0) continue;
          if (cells.has(cellKey(c.cx + dx, c.cz + dz))) return true;
        }
      }
      return false;
    }

    function isCellConfirmed(c) {
      return c && (c.hits >= 2 || hasNeighborCell(c));
    }

    function isPointOnValidFloor(x, z) {
      // Layer B: check real detected horizontal XRPlanes first
      for (const pl of validPlanes) {
        if (pointInPolygonXZ(x, z, pl.insetPts)) return true;
      }
      // Layer A: check confirmed hit-test floor cells (exact cell or immediate neighbor)
      const [cx, cz] = toCell(x, z);
      const exact = cells.get(cellKey(cx, cz));
      if (isCellConfirmed(exact)) return true;
      // Allow points within ~0.35 m of any confirmed floor cell center
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const nb = cells.get(cellKey(cx + dx, cz + dz));
          if (isCellConfirmed(nb) && Math.hypot(x - nb.x, z - nb.z) <= cfg.cellSizeM * 0.85) {
            return true;
          }
        }
      }
      return false;
    }

    function samplePlaneCandidates(maxPerPlane = 8) {
      const out = [];
      for (const pl of validPlanes) {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const pt of pl.insetPts) {
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.z < minZ) minZ = pt.z;
          if (pt.z > maxZ) maxZ = pt.z;
        }
        // Always include centroid
        if (pointInPolygonXZ(pl.cx, pl.cz, pl.insetPts)) {
          out.push({ x: pl.cx, z: pl.cz, y: floorY !== null ? floorY : pl.y, source: "plane" });
        }
        let found = 0;
        for (let t = 0; t < maxPerPlane * 3 && found < maxPerPlane; t++) {
          const rx = minX + Math.random() * (maxX - minX);
          const rz = minZ + Math.random() * (maxZ - minZ);
          if (pointInPolygonXZ(rx, rz, pl.insetPts)) {
            out.push({ x: rx, z: rz, y: floorY !== null ? floorY : pl.y, source: "plane" });
            found++;
          }
        }
      }
      return out;
    }

    function pickSpawnPoint({
      viewerPos,
      minDist = 1.6,
      maxDist = 4.5,
      avoidPositions = [],
      minSeparation = 1.25,
    } = {}) {
      if (!viewerPos || floorY === null) return null;

      const candidates = [];
      // 1. Real horizontal XRPlane interior samples
      for (const pt of samplePlaneCandidates(10)) {
        candidates.push(pt);
      }
      // 2. Confirmed hit-test floor cells (multi-hit or neighbor-supported)
      for (const c of cells.values()) {
        if (!isCellConfirmed(c)) continue;
        // Slight jitter within cell while keeping it inside the confirmed cell
        const jx = (Math.random() - 0.5) * cfg.cellSizeM * 0.4;
        const jz = (Math.random() - 0.5) * cfg.cellSizeM * 0.4;
        candidates.push({ x: c.x + jx, z: c.z + jz, y: floorY, source: "hittest" });
      }

      const valid = [];
      for (const pt of candidates) {
        const dPlayer = Math.hypot(pt.x - viewerPos.x, pt.z - viewerPos.z);
        if (dPlayer < minDist || dPlayer > maxDist) continue;
        let clear = true;
        for (const av of avoidPositions) {
          if (av && Math.hypot(pt.x - av.x, pt.z - av.z) < minSeparation) {
            clear = false;
            break;
          }
        }
        if (clear) valid.push(pt);
      }

      if (!valid.length) return null;
      const chosen = valid[Math.floor(Math.random() * valid.length)];
      return {
        pos: new THREE.Vector3(chosen.x, floorY, chosen.z),
        source: chosen.source,
      };
    }

    function clear() {
      floorY = null;
      floorLocked = false;
      cells.clear();
      validPlanes = [];
      wallSegments = [];
      wallPoints.length = 0;
      lastPlaneUpdateAt = 0;
    }

    return {
      config: cfg,
      minNormalY,
      isValidHitPose,
      lockFloorY,
      seedAnchor,
      recordHit,
      recordVerticalHit,
      updatePlanes,
      isPointOnValidFloor,
      isNearWall,
      isWallBetween,
      getFloorCandidates,
      pickSpawnPoint,
      clear,
      getFloorY: () => floorY,
      getStats: () => ({
        floorY,
        cellCount: cells.size,
        planeCount: validPlanes.length,
        wallCount: wallSegments.length + wallPoints.length,
      }),
    };
  }

  global.ARFloorMap = { createFloorMap, polygonAreaXZ, pointInPolygonXZ };
})(window);
