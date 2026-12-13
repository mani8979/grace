export interface LocalBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  width: number;
  depth: number;
  centerX: number;
  centerZ: number;
}

export function computeRingBounds(ringsList: number[][][]): LocalBounds | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const ring of ringsList) {
    if (!Array.isArray(ring)) continue;
    for (const pt of ring) {
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const [x, z] = pt;
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }

  if (!Number.isFinite(minX)) return null;
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    width: maxX - minX,
    depth: maxZ - minZ,
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
  };
}

export function computeRingCentroidLocal(ring: number[][]): [number, number] {
  if (!Array.isArray(ring) || ring.length === 0) return [0, 0];
  const isClosed =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1];
  const pts = isClosed ? ring.slice(0, -1) : ring;
  if (pts.length < 3) return [Number(pts[0]?.[0]) || 0, Number(pts[0]?.[1]) || 0];

  let twiceArea = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    const cross = x0 * z1 - x1 * z0;
    twiceArea += cross;
    cx += (x0 + x1) * cross;
    cz += (z0 + z1) * cross;
  }

  if (Math.abs(twiceArea) > 1e-6) {
    return [cx / (3 * twiceArea), cz / (3 * twiceArea)];
  }

  let sx = 0;
  let sz = 0;
  for (const [px, pz] of pts) {
    sx += px;
    sz += pz;
  }
  return [sx / pts.length, sz / pts.length];
}

export function shiftLocalPolygonsServer(
  polygons: number[][][][],
  deltaEastM: number,
  deltaNorthM: number
): number[][][][] {
  const dx = Number(deltaEastM) || 0;
  const dz = -(Number(deltaNorthM) || 0); // North is -Z in local frame
  if (!Array.isArray(polygons)) return [];
  return polygons.map((poly) =>
    poly.map((ring) => ring.map(([x, z]) => [x + dx, z + dz]))
  );
}

export function shiftGeoCoordsServer(
  coords: unknown,
  dLng: number,
  dLat: number
): unknown {
  if (!Array.isArray(coords)) return coords;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    return [coords[0] + dLng, coords[1] + dLat];
  }
  return coords.map((item) => shiftGeoCoordsServer(item, dLng, dLat));
}

export function createGridCellPolygon(
  index: number,
  widthM = 13.7,
  depthM = 16,
  cols = 5,
  gapX = 2.5,
  roadGapZ = 8
): {
  polygons: number[][][][];
  bounds: LocalBounds;
  centroid: [number, number];
} {
  const col = index % cols;
  const row = Math.floor(index / cols);
  const startX = -((cols * (widthM + gapX)) / 2) + col * (widthM + gapX);
  const rowPairGap = Math.floor(row / 2) * roadGapZ;
  const startZ = -35 + row * (depthM + 1.5) + rowPairGap;

  const ring: number[][] = [
    [startX, startZ + depthM],
    [startX + widthM, startZ + depthM],
    [startX + widthM, startZ],
    [startX, startZ],
    [startX, startZ + depthM],
  ];
  const polygons = [[ring]];
  const bounds = computeRingBounds([ring])!;
  const centroid = computeRingCentroidLocal(ring);
  return { polygons, bounds, centroid };
}

export function placeNewPlotOutsideOrGrid(
  existingPlots: { polygons?: number[][][][]; bounds?: LocalBounds | null }[],
  existingVentureBounds?: LocalBounds | null,
  widthM = 15,
  depthM = 14
): {
  polygons: number[][][][];
  bounds: LocalBounds;
  centroid: [number, number];
} {
  const plotsWithGeo = existingPlots.filter(
    (p) => Array.isArray(p.polygons) && p.polygons.length > 0 && p.bounds
  );
  if (plotsWithGeo.length === 0) {
    return createGridCellPolygon(0, widthM, depthM);
  }

  let vb = existingVentureBounds || null;
  if (!vb) {
    const outerRings = plotsWithGeo.flatMap((p) => (p.polygons || []).map((poly) => poly[0]));
    vb = computeRingBounds(outerRings);
  }
  if (!vb) {
    return createGridCellPolygon(existingPlots.length, widthM, depthM);
  }

  const slotIdx = existingPlots.length;
  const col = slotIdx % 5;
  const row = Math.floor(slotIdx / 5);
  const cx = vb.minX + 12 + col * (widthM + 4);
  const cz = vb.minZ - 14 - row * (depthM + 4);
  const hw = widthM / 2;
  const hd = depthM / 2;
  const ring: number[][] = [
    [cx - hw, cz + hd],
    [cx + hw, cz + hd],
    [cx + hw, cz - hd],
    [cx - hw, cz - hd],
    [cx - hw, cz + hd],
  ];
  return {
    polygons: [[ring]],
    bounds: computeRingBounds([ring])!,
    centroid: computeRingCentroidLocal(ring),
  };
}
