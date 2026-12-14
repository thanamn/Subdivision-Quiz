import { useEffect, useMemo, useState } from "react";
import { loadDetailFeatures } from "../data/detailGeometry";
import type { CountryLevelIndex, Scope, SubdivisionFeature } from "../domain/types";
import type { CountryRegionLookup } from "../geo/topologyTypes";
import { LEVELS_BASE_URL } from "./dataUrls";

/**
 * Loads the selected alternate level for a country. The default level stays in
 * the world topology; only a non-default chunk is fetched here.
 */
export function useCountryLevel({
  countryLevels,
  countryRegionLookup,
  scope,
}: {
  countryLevels: CountryLevelIndex;
  countryRegionLookup: CountryRegionLookup;
  scope: Scope;
}) {
  const countryCode = scope.kind === "country" ? scope.value : undefined;
  const levelId = scope.kind === "country" ? scope.level : undefined;
  const config = countryCode ? countryLevels[countryCode] : undefined;
  const level = useMemo(
    () => (levelId ? config?.levels.find((item) => item.id === levelId) : undefined),
    [config, levelId],
  );
  const [features, setFeatures] = useState<SubdivisionFeature[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!level?.chunk || !Object.keys(countryRegionLookup).length) {
      setFeatures(null);
      setLoading(false);
      setError(null);
      return undefined;
    }

    let cancelled = false;
    setFeatures(null);
    setLoading(true);
    setError(null);
    loadDetailFeatures(`${LEVELS_BASE_URL}${level.chunk}`, countryRegionLookup)
      .then((loaded) => {
        if (!cancelled) {
          setFeatures(loaded);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFeatures(null);
          setError(`The ${level.label.toLowerCase()} map could not be loaded.`);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [countryRegionLookup, level?.chunk, level?.label]);

  return {
    error,
    features: level?.chunk ? features : null,
    level,
    levels: config?.levels || [],
    loading,
  };
}
