import { useEffect, useMemo, useRef, useState } from "react";
import {
  loadDetailFeatures,
  mergeDetailFeatures,
  type DetailChunkIndex,
} from "../data/detailGeometry";
import type { Scope, SubdivisionFeature } from "../domain/types";
import type { CountryRegionLookup } from "../geo/topologyTypes";
import { DETAIL_BASE_URL } from "./dataUrls";

/**
 * A country opened on its own is redrawn from its fine-grid chunk when one
 * exists. The world map shows the coarse geometry straight away, so there is
 * no wait, and a failed download simply leaves the coarse outline in place.
 */
export function useDetailGeometry({
  chunks,
  countryRegionLookup,
  features,
  scope,
}: {
  chunks: DetailChunkIndex;
  countryRegionLookup: CountryRegionLookup;
  features: SubdivisionFeature[];
  scope: Scope;
}) {
  const [detail, setDetail] = useState<Record<string, SubdivisionFeature[]>>({});
  const requestedRef = useRef<Set<string>>(new Set());
  const legacyCode = useMemo(
    () =>
      scope.kind === "country"
        ? features.find((feature) => feature.properties.countryCode === scope.value)?.properties
            .countryCode
        : undefined,
    [features, scope],
  );

  useEffect(() => {
    if (
      !legacyCode ||
      !chunks[legacyCode] ||
      requestedRef.current.has(legacyCode) ||
      !Object.keys(countryRegionLookup).length
    ) {
      return undefined;
    }

    requestedRef.current.add(legacyCode);
    let cancelled = false;
    loadDetailFeatures(`${DETAIL_BASE_URL}${chunks[legacyCode]}`, countryRegionLookup)
      .then((loaded) => {
        if (!cancelled) {
          setDetail((current) => ({ ...current, [legacyCode]: loaded }));
        }
      })
      .catch(() => {
        requestedRef.current.delete(legacyCode);
      });

    return () => {
      cancelled = true;
      if (!detail[legacyCode]) {
        requestedRef.current.delete(legacyCode);
      }
    };
    // `detail` only guards the cleanup; refetching on its change would loop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunks, countryRegionLookup, legacyCode]);

  return useMemo(
    () => mergeDetailFeatures(features, Object.values(detail).flat()),
    [detail, features],
  );
}
