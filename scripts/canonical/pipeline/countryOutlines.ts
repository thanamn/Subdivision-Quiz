import type { RawAdmin1Properties } from "../../../src/domain/types";
import { buildDetailChunk } from "./chunks";
import {
  replaceCountryGeometries,
  type ReplacementItem,
  type TopologyLike,
  type TopoGeometryLike,
} from "./geometry";
import type { RuntimeTopology } from "./types";

export const COUNTRY_OUTLINES_PATH = "data/canonical/policies/country-outlines.json";

export type CountryOutlineEntry = {
  countryCode: string;
  adm1Code: string;
  path: string;
  source: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  retrieved: string;
  note?: string;
};

export type CountryOutlineManifest = {
  schemaVersion: string;
  reason: string;
  outlines: CountryOutlineEntry[];
};

export type GeoJsonGeometry = {
  type: "Polygon" | "MultiPolygon";
  coordinates: unknown;
};

type Ring = Array<[number, number]>;

/**
 * Turns a GeoJSON (Multi)Polygon into the arc-and-object shape the replacement
 * helpers expect. Every ring becomes one arc, so holes and separate islands
 * keep their structure.
 */
export function topologyFromOutline(
  geometry: GeoJsonGeometry,
  properties: Record<string, unknown>,
): TopologyLike {
  const arcs: Ring[] = [];
  // A TopoJSON ring is a list of arc references; each GeoJSON ring is one arc.
  const toArc = (ring: unknown): number[] => {
    arcs.push(ring as Ring);
    return [arcs.length - 1];
  };

  let arcRefs: unknown;
  if (geometry.type === "Polygon") {
    arcRefs = (geometry.coordinates as unknown[][]).map(toArc);
  } else {
    arcRefs = (geometry.coordinates as unknown[][][]).map((polygon) =>
      polygon.map(toArc),
    );
  }

  const sourceGeometry: TopoGeometryLike = {
    type: geometry.type,
    arcs: arcRefs as number[],
    properties,
  };

  return {
    type: "Topology",
    arcs,
    objects: {
      admin1: {
        type: "GeometryCollection",
        geometries: [sourceGeometry],
      },
    },
  };
}

function featureCount(topology: TopologyLike, countryCode: string) {
  const object = topology.objects[Object.keys(topology.objects)[0]];
  return (object.geometries || []).filter(
    (geometry) => geometry.properties?.adm0_a3 === countryCode,
  ).length;
}

function singleUnit(topology: TopologyLike, entry: CountryOutlineEntry) {
  const object = topology.objects[Object.keys(topology.objects)[0]];
  const matches = (object.geometries || []).filter(
    (geometry) => geometry.properties?.adm0_a3 === entry.countryCode,
  );
  if (matches.length !== 1) {
    throw new Error(
      `${entry.countryCode}: country outlines only support a single playable unit, found ${matches.length}.`,
    );
  }

  const geometry = matches[0];
  if (geometry.properties?.adm1_code !== entry.adm1Code) {
    throw new Error(
      `${entry.countryCode}: expected adm1_code ${entry.adm1Code}, found ${String(geometry.properties?.adm1_code)}.`,
    );
  }

  return geometry;
}

/**
 * Swaps each listed country's degenerate world geometry for a retained ADM0
 * outline, and writes the same outline as that country's fine-grid chunk. The
 * world feature keeps its identity and names; only geometry changes.
 */
export function applyCountryOutlines({
  topology,
  entries,
  geometries,
}: {
  topology: RuntimeTopology;
  entries: CountryOutlineEntry[];
  geometries: Map<string, GeoJsonGeometry>;
}) {
  let next = topology as unknown as TopologyLike;
  const chunks: Array<{ adm0: string; topology: RuntimeTopology }> = [];

  for (const entry of entries) {
    const geometry = geometries.get(entry.countryCode);
    if (!geometry) {
      throw new Error(`${entry.countryCode}: no retained outline geometry was loaded.`);
    }

    const worldFeature = singleUnit(next, entry);
    const properties = worldFeature.properties as unknown as RawAdmin1Properties;
    const source = topologyFromOutline(geometry, properties as unknown as Record<string, unknown>);
    const items: ReplacementItem[] = [
      {
        sourceGeometry: source.objects.admin1.geometries![0],
        properties,
      },
    ];

    const replaced = replaceCountryGeometries(next, {
      legacyCountryCode: entry.countryCode,
      source,
      items,
    });
    next = replaced.topology as unknown as TopologyLike;

    const chunk = buildDetailChunk({
      geometryPolicy: `${entry.source} ADM0 outline replaces the degenerate Natural Earth shape for ${entry.countryCode}.`,
      items,
      legacyCountryCode: entry.countryCode,
      releaseId: `${entry.source} (${entry.retrieved})`,
      source,
    });
    chunk.metadata = {
      ...(chunk.metadata || {}),
      outlineSource: entry.source,
      outlineSourceUrl: entry.sourceUrl,
      outlineLicense: entry.license,
      outlineLicenseUrl: entry.licenseUrl,
      outlineRetrieved: entry.retrieved,
    };
    chunks.push({ adm0: entry.countryCode, topology: chunk });
  }

  return {
    topology: next as unknown as RuntimeTopology,
    chunks,
    detailChunkIndex: Object.fromEntries(
      chunks.map((chunk) => [chunk.adm0, `detail/${chunk.adm0}.topo.json`]),
    ),
    placedAsMarkers: entries
      .map((entry) => entry.countryCode)
      .filter((code) => featureCount(next, code) === 0),
  };
}
