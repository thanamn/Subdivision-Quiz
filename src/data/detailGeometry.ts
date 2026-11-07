import { loadAdmin1Topology } from "../geo/topology";
import type { CountryRegionLookup } from "../geo/topologyTypes";
import type { SubdivisionFeature } from "../domain/types";

/** Where each replaced country's fine-grid chunk lives, relative to the data folder (from the topology metadata). */
export type DetailChunkIndex = Record<string, string>;

export function detailChunksFromTopology(topology: unknown): DetailChunkIndex {
  const metadata = (topology as { metadata?: { detailChunks?: unknown } }).metadata;
  const chunks = metadata?.detailChunks;
  if (!chunks || typeof chunks !== "object") {
    return {};
  }
  return Object.fromEntries(
    Object.entries(chunks).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

export async function loadDetailFeatures(
  url: string,
  countryRegions: CountryRegionLookup,
): Promise<SubdivisionFeature[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }
  return loadAdmin1Topology(await response.json(), countryRegions);
}

/**
 * Swaps in the finer geometry for the units a chunk covers. Identity, names and
 * the map colour stay those of the world feature, so progress and the look of
 * the map do not change; only the outline gets sharper.
 */
export function mergeDetailFeatures(
  base: SubdivisionFeature[],
  detail: SubdivisionFeature[],
) {
  if (!detail.length) {
    return base;
  }
  const detailById = new Map(detail.map((feature) => [feature.properties.id, feature]));
  return base.map((feature) => {
    const finer = detailById.get(feature.properties.id);
    return finer
      ? {
          ...feature,
          geometry: finer.geometry,
          bbox: finer.bbox,
        }
      : feature;
  });
}
