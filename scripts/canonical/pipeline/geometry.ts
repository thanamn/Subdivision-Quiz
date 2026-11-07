import type { RawAdmin1Properties } from "../../../src/domain/types";
import type { RuntimeTopology } from "./types";

export type TopoTransform = {
  scale: [number, number];
  translate: [number, number];
};

type ArcRef = number | ArcRef[];
type QuantizedArc = number[][];

export type TopoGeometryLike = {
  type: string;
  arcs?: ArcRef;
  id?: string | number;
  properties?: Record<string, unknown>;
};

export type TopologyLike = {
  type: "Topology";
  arcs: QuantizedArc[];
  transform?: TopoTransform;
  objects: Record<string, { type?: string; geometries?: TopoGeometryLike[] }>;
  metadata?: Record<string, unknown>;
};

/** On the coarse world grid, detail finer than about a cell is invisible and only costs bytes. */
export const WORLD_SIMPLIFY_CELLS = 8;

export type ReplacementItem = {
  sourceGeometry: TopoGeometryLike;
  properties: RawAdmin1Properties;
};

export type ReplacementStats = {
  addedArcs: number;
  droppedRings: number;
  removedFeatures: number;
  /** Units smaller than one grid cell, kept as a tiny marker square at their centre. */
  placeholderFeatures: number;
};

function mapRef(ref: ArcRef, mapArc: (index: number) => number): ArcRef {
  if (Array.isArray(ref)) {
    return ref.map((item) => mapRef(item, mapArc));
  }

  return ref >= 0 ? mapArc(ref) : ~mapArc(~ref);
}

function collectArcIndexes(ref: ArcRef | undefined, used: Set<number>) {
  if (ref === undefined) {
    return;
  }

  if (Array.isArray(ref)) {
    for (const item of ref) {
      collectArcIndexes(item, used);
    }
    return;
  }

  used.add(ref >= 0 ? ref : ~ref);
}

function primaryObject(topology: TopologyLike) {
  const name = Object.keys(topology.objects)[0];
  const object = topology.objects[name];
  if (!object.geometries) {
    throw new Error("Topology object has no geometries.");
  }
  return object as { geometries: TopoGeometryLike[] };
}

export function decodeArc(arc: QuantizedArc, transform?: TopoTransform) {
  if (!transform) {
    return arc.map(([x, y]) => [x, y] as [number, number]);
  }

  let x = 0;
  let y = 0;
  return arc.map(([dx, dy]) => {
    x += dx;
    y += dy;
    return [
      x * transform.scale[0] + transform.translate[0],
      y * transform.scale[1] + transform.translate[1],
    ] as [number, number];
  });
}

/** Perpendicular distance from p to the segment a-b, in grid cells. */
function segmentDistance(p: [number, number], a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) {
    return Math.hypot(p[0] - a[0], p[1] - a[1]);
  }
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Douglas-Peucker on the quantized grid; the end points always stay. */
function simplifyOpen(points: Array<[number, number]>, epsilon: number) {
  if (points.length < 3) {
    return points;
  }
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop() as [number, number];
    let worst = -1;
    let worstDistance = epsilon;
    for (let index = from + 1; index < to; index += 1) {
      const distance = segmentDistance(points[index], points[from], points[to]);
      if (distance > worstDistance) {
        worst = index;
        worstDistance = distance;
      }
    }
    if (worst >= 0) {
      keep[worst] = true;
      stack.push([from, worst], [worst, to]);
    }
  }
  return points.filter((_, index) => keep[index]);
}

/**
 * Drops points that sit within `epsilon` grid cells of the line through their neighbours.
 * Each arc is simplified on its own, and arcs are shared by the units on either side of a
 * border, so neighbours stay perfectly joined. A closed arc is split at its farthest point.
 */
function simplifyOnGrid(points: Array<[number, number]>, epsilon: number) {
  if (epsilon <= 0 || points.length < 4) {
    return points;
  }
  const first = points[0];
  const last = points[points.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    return simplifyOpen(points, epsilon);
  }
  let farthest = 1;
  let farthestDistance = -1;
  for (let index = 1; index < points.length - 1; index += 1) {
    const distance = Math.hypot(points[index][0] - first[0], points[index][1] - first[1]);
    if (distance > farthestDistance) {
      farthest = index;
      farthestDistance = distance;
    }
  }
  const head = simplifyOpen(points.slice(0, farthest + 1), epsilon);
  const tail = simplifyOpen(points.slice(farthest), epsilon);
  return [...head, ...tail.slice(1)];
}

function encodeArc(
  points: Array<[number, number]>,
  transform: TopoTransform,
  simplifyCells = 0,
) {
  const quantized: Array<[number, number]> = [];
  for (const [lon, lat] of points) {
    const point: [number, number] = [
      Math.round((lon - transform.translate[0]) / transform.scale[0]),
      Math.round((lat - transform.translate[1]) / transform.scale[1]),
    ];
    const last = quantized[quantized.length - 1];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) {
      quantized.push(point);
    }
  }

  const reduced = simplifyOnGrid(quantized, simplifyCells);

  let previousX = 0;
  let previousY = 0;
  return reduced.map(([x, y]) => {
    const delta = [x - previousX, y - previousY];
    previousX = x;
    previousY = y;
    return delta;
  });
}

/** Removes arcs no geometry references and renumbers the rest, preserving order. */
export function pruneUnusedArcs<T extends TopologyLike>(topology: T): T {
  const used = new Set<number>();
  for (const object of Object.values(topology.objects)) {
    for (const geometry of object.geometries || []) {
      collectArcIndexes(geometry.arcs, used);
    }
  }

  const remap = new Map<number, number>();
  const arcs: QuantizedArc[] = [];
  topology.arcs.forEach((arc, index) => {
    if (used.has(index)) {
      remap.set(index, arcs.length);
      arcs.push(arc);
    }
  });

  for (const object of Object.values(topology.objects)) {
    for (const geometry of object.geometries || []) {
      if (geometry.arcs !== undefined) {
        geometry.arcs = mapRef(geometry.arcs, (index) => remap.get(index) as number);
      }
    }
  }

  topology.arcs = arcs;
  return topology;
}

/**
 * Drops rings that no longer enclose an area after coarser quantization
 * (islands smaller than the runtime grid) and polygons that lose their exterior.
 */
function ringPositionCount(ring: ArcRef[], arcLengths: Map<number, number>) {
  let count = 0;
  for (const ref of ring) {
    const index = (ref as number) >= 0 ? (ref as number) : ~(ref as number);
    count += (arcLengths.get(index) ?? 0) - 1;
  }
  return count + 1;
}

/** Absolute grid positions of a ring made of (possibly reversed) delta-encoded arcs. */
function ringPositions(ring: number[], arcs: QuantizedArc[]) {
  const points: Array<[number, number]> = [];
  for (const ref of ring) {
    const index = ref >= 0 ? ref : ~ref;
    let x = 0;
    let y = 0;
    const arc: Array<[number, number]> = arcs[index].map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x, y];
    });
    if (ref < 0) {
      arc.reverse();
    }
    points.push(...(points.length ? arc.slice(1) : arc));
  }
  return points;
}

function signedArea(points: Array<[number, number]>) {
  let sum = 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    sum += points[index][0] * points[index + 1][1] - points[index + 1][0] * points[index][1];
  }
  return sum / 2;
}

/**
 * TopoJSON wants exterior rings clockwise and holes anticlockwise. After simplification and
 * quantization a small island ring can come out the other way round or with no area, which
 * d3 then reads as "everything except this island" and fills the whole map. Fix the winding
 * and drop rings that have collapsed to a line.
 */
function normalizeWinding(
  type: string,
  arcs: ArcRef,
  topologyArcs: QuantizedArc[],
  stats: ReplacementStats,
): ArcRef | null {
  const fix = (ring: ArcRef[], exterior: boolean): ArcRef[] | null => {
    const refs = ring as number[];
    const area = signedArea(ringPositions(refs, topologyArcs));
    if (area === 0) {
      stats.droppedRings += 1;
      return null;
    }
    // y points up, so a clockwise ring has negative area
    const wanted = exterior ? area < 0 : area > 0;
    return (wanted ? refs : [...refs].reverse().map((ref) => ~ref)) as unknown as ArcRef[];
  };
  const polygon = (rings: ArcRef[]): ArcRef | null => {
    const exterior = fix((rings as unknown as ArcRef[][])[0], true);
    if (!exterior) {
      return null;
    }
    const holes = (rings as unknown as ArcRef[][])
      .slice(1)
      .map((hole) => fix(hole, false))
      .filter((hole): hole is ArcRef[] => hole !== null);
    return [exterior, ...holes] as unknown as ArcRef;
  };
  if (type === "Polygon") {
    return polygon(arcs as ArcRef[]);
  }
  if (type === "MultiPolygon") {
    const polygons = (arcs as ArcRef[][])
      .map((item) => polygon(item))
      .filter((item): item is ArcRef => item !== null);
    return polygons.length ? polygons : null;
  }
  return arcs;
}

function dropInvalidRings(
  type: string,
  arcs: ArcRef,
  arcLengths: Map<number, number>,
  stats: ReplacementStats,
): ArcRef | null {
  const keepRing = (ring: ArcRef[]) => {
    const valid = ringPositionCount(ring, arcLengths) >= 4;
    if (!valid) {
      stats.droppedRings += 1;
    }
    return valid;
  };
  const cleanPolygon = (polygon: ArcRef[]) => {
    const rings = polygon as ArcRef[][];
    if (!rings.length || !keepRing(rings[0])) {
      return null;
    }
    return [rings[0], ...rings.slice(1).filter(keepRing)] as ArcRef;
  };

  if (type === "Polygon") {
    return cleanPolygon(arcs as ArcRef[]);
  }

  if (type === "MultiPolygon") {
    const polygons = (arcs as ArcRef[][])
      .map((polygon) => cleanPolygon(polygon))
      .filter((polygon): polygon is ArcRef => polygon !== null);
    return polygons.length ? polygons : null;
  }

  return arcs;
}

/**
 * Replaces every feature of one country in `target` with geometries taken from
 * `source`, re-quantizing the new arcs onto the target grid. Features of other
 * countries keep their exact arcs; only unreferenced arcs are pruned.
 */
export function replaceCountryGeometries(
  target: RuntimeTopology,
  {
    legacyCountryCode,
    source,
    items,
    simplifyCells = WORLD_SIMPLIFY_CELLS,
  }: {
    legacyCountryCode: string;
    source: TopologyLike;
    items: ReplacementItem[];
    /** Drop points within this many grid cells of their neighbours' line (0 keeps every point). */
    simplifyCells?: number;
  },
): { topology: RuntimeTopology; stats: ReplacementStats } {
  const topology = structuredClone(target) as unknown as TopologyLike;
  const targetTransform = topology.transform;
  if (!targetTransform) {
    throw new Error("The runtime topology must be quantized to merge geometries.");
  }

  const object = primaryObject(topology);
  const before = object.geometries.length;
  object.geometries = object.geometries.filter(
    (geometry) => geometry.properties?.adm0_a3 !== legacyCountryCode,
  );
  const stats: ReplacementStats = {
    addedArcs: 0,
    droppedRings: 0,
    removedFeatures: before - object.geometries.length,
    placeholderFeatures: 0,
  };

  const arcMap = new Map<number, number>();
  const arcLengths = new Map<number, number>();
  const mapArc = (sourceIndex: number) => {
    const existing = arcMap.get(sourceIndex);
    if (existing !== undefined) {
      return existing;
    }

    const encoded = encodeArc(
      decodeArc(source.arcs[sourceIndex], source.transform),
      targetTransform,
      simplifyCells,
    );
    const index = topology.arcs.length;
    topology.arcs.push(encoded);
    arcMap.set(sourceIndex, index);
    arcLengths.set(index, encoded.length);
    stats.addedArcs += 1;
    return index;
  };

  for (const item of items) {
    const { sourceGeometry, properties } = item;
    if (sourceGeometry.arcs === undefined) {
      throw new Error(`Replacement geometry for ${properties.adm1_code} has no arcs.`);
    }

    const remapped = mapRef(sourceGeometry.arcs, mapArc);
    const kept = dropInvalidRings(sourceGeometry.type, remapped, arcLengths, stats);
    const cleaned =
      kept === null ? null : normalizeWinding(sourceGeometry.type, kept, topology.arcs, stats);
    if (cleaned === null) {
      // The whole unit is smaller than a world-grid cell (a small atoll, say). It stays in
      // the list as a tiny square at its centre; its true shape lives in the country chunk.
      const used = new Set<number>();
      collectArcIndexes(sourceGeometry.arcs, used);
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const sourceIndex of used) {
        for (const [x, y] of decodeArc(source.arcs[sourceIndex], source.transform)) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
      if (!Number.isFinite(minX)) {
        throw new Error(`Replacement geometry for ${properties.adm1_code} collapsed entirely.`);
      }
      const centerX = Math.round(((minX + maxX) / 2 - targetTransform.translate[0]) / targetTransform.scale[0]);
      const centerY = Math.round(((minY + maxY) / 2 - targetTransform.translate[1]) / targetTransform.scale[1]);
      // clockwise (y up) like every exterior ring; the other way round reads as "the whole world"
      const square: Array<[number, number]> = [
        [centerX - 1, centerY - 1],
        [centerX - 1, centerY + 1],
        [centerX + 1, centerY + 1],
        [centerX + 1, centerY - 1],
        [centerX - 1, centerY - 1],
      ];
      let previousX = 0;
      let previousY = 0;
      const deltas = square.map(([x, y]) => {
        const delta: [number, number] = [x - previousX, y - previousY];
        previousX = x;
        previousY = y;
        return delta;
      });
      const placeholderIndex = topology.arcs.length;
      topology.arcs.push(deltas);
      arcLengths.set(placeholderIndex, deltas.length);
      stats.placeholderFeatures += 1;
      object.geometries.push({
        type: "Polygon",
        arcs: [[placeholderIndex]],
        properties: properties as Record<string, unknown>,
      });
      continue;
    }

    object.geometries.push({
      type: sourceGeometry.type,
      arcs: cleaned,
      properties: properties as Record<string, unknown>,
    });
  }

  pruneUnusedArcs(topology);
  return { topology: topology as unknown as RuntimeTopology, stats };
}
