import { decodeArc, replaceCountryGeometries, type ReplacementItem, type TopologyLike } from "./geometry";
import { recordMigration } from "./shared";
import type { RuntimeTopology } from "./types";

/**
 * The world topology shares one coarse grid (about 0.005 degrees) so thousands
 * of units stay small, which drops sub-grid islands and flattens coastlines. A
 * country on its own is drawn from a chunk whose grid is as fine as the
 * retained Overture snapshot, so the detail the 2% tier keeps survives.
 */
export const DETAIL_GRID_STEP_DEGREES = 2.5e-5;

/** Path of a country's chunk relative to public/data. */
export function detailChunkPath(legacyCountryCode: string) {
  return `detail/${legacyCountryCode}.topo.json`;
}

function sourceBounds(source: TopologyLike) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const arc of source.arcs) {
    for (const [x, y] of decodeArc(arc, source.transform)) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (!Number.isFinite(minX)) {
    throw new Error("The detail geometry has no points.");
  }
  return { minX, minY, maxX, maxY };
}

/** A standalone topology for one replaced country, quantized on its own fine grid. */
export function buildDetailChunk({
  geometryPolicy,
  items,
  legacyCountryCode,
  releaseId,
  source,
}: {
  geometryPolicy: string;
  items: ReplacementItem[];
  legacyCountryCode: string;
  releaseId: string;
  source: TopologyLike;
}) {
  const { minX, minY, maxX, maxY } = sourceBounds(source);
  const width = Math.max(maxX - minX, DETAIL_GRID_STEP_DEGREES);
  const height = Math.max(maxY - minY, DETAIL_GRID_STEP_DEGREES);
  const columns = Math.ceil(width / DETAIL_GRID_STEP_DEGREES);
  const rows = Math.ceil(height / DETAIL_GRID_STEP_DEGREES);

  const empty = {
    type: "Topology",
    transform: {
      scale: [width / columns, height / rows],
      translate: [minX, minY],
    },
    arcs: [],
    objects: { admin1: { type: "GeometryCollection", geometries: [] } },
  } as unknown as RuntimeTopology;

  const { topology } = replaceCountryGeometries(empty, {
    legacyCountryCode,
    source,
    items,
    // the chunk's grid is already as fine as the source, so keep every point
    simplifyCells: 0,
  });
  topology.metadata = recordMigration(undefined, {
    countryCode: legacyCountryCode,
    geometryPolicy,
    releaseId,
  });
  return topology;
}
