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

export type ReplacementItem = {
  sourceGeometry: TopoGeometryLike;
  properties: RawAdmin1Properties;
};

export type ReplacementStats = {
  addedArcs: number;
  droppedRings: number;
  removedFeatures: number;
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

function encodeArc(points: Array<[number, number]>, transform: TopoTransform) {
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

  let previousX = 0;
  let previousY = 0;
  return quantized.map(([x, y]) => {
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
  }: {
    legacyCountryCode: string;
    source: TopologyLike;
    items: ReplacementItem[];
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
    const cleaned = dropInvalidRings(
      sourceGeometry.type,
      remapped,
      arcLengths,
      stats,
    );
    if (cleaned === null) {
      throw new Error(`Replacement geometry for ${properties.adm1_code} collapsed entirely.`);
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
