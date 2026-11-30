import type { SubdivisionFeature } from "./types";

/** Uses reviewed canonical identity when available, then the legacy fallback. */
export function wikidataIdForFeature(
  feature: SubdivisionFeature | undefined,
) {
  return (
    feature?.properties.canonicalWikidataId || feature?.properties.wikidataId
  );
}
