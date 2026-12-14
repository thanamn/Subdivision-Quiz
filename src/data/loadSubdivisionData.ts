import { loadAdmin1Topology } from "../geo/topology";
import { detailChunksFromTopology, type DetailChunkIndex } from "./detailGeometry";
import type { CountryRegionLookup } from "../geo/topologyTypes";
import type { CountryLevelIndex, SubdivisionFeature } from "../domain/types";

export type LoadedSubdivisionData = {
  countryLevels: CountryLevelIndex;
  countryRegions: CountryRegionLookup;
  detailChunks: DetailChunkIndex;
  features: SubdivisionFeature[];
};

export async function loadSubdivisionData(
  dataUrl: string,
  countryRegionsUrl: string,
  countryLevelsUrl: string,
): Promise<LoadedSubdivisionData> {
  const [topologyResponse, countryRegionsResponse, countryLevelsResponse] = await Promise.all([
    fetch(dataUrl),
    fetch(countryRegionsUrl),
    fetch(countryLevelsUrl),
  ]);
  if (!topologyResponse.ok) {
    throw new Error(`${topologyResponse.status} ${topologyResponse.statusText}`);
  }
  if (!countryRegionsResponse.ok) {
    throw new Error(
      `${countryRegionsResponse.status} ${countryRegionsResponse.statusText}`,
    );
  }
  if (!countryLevelsResponse.ok) {
    throw new Error(`${countryLevelsResponse.status} ${countryLevelsResponse.statusText}`);
  }

  const [topology, countryRegions, countryLevels] = await Promise.all([
    topologyResponse.json(),
    countryRegionsResponse.json(),
    countryLevelsResponse.json(),
  ]);

  return {
    countryLevels,
    countryRegions,
    detailChunks: detailChunksFromTopology(topology),
    features: loadAdmin1Topology(topology, countryRegions),
  };
}
