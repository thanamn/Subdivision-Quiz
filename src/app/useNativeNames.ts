import { useEffect, useRef, useState } from "react";
import { wikidataIdForFeature } from "../domain/identifiers";
import { fetchNativeNamesForFeatures, NATIVE_LABEL_FEATURE_LIMIT } from "../domain/nativeNames";
import type { NativeName, Scope, SubdivisionFeature } from "../domain/types";
import type { CountryRegionLookup } from "../geo/topologyTypes";

/**
 * Fetches native-script names for the active scope when the build data lacks
 * them, once per Wikidata item, and never for the whole world.
 */
export function useNativeNames({
  countryRegionLookup,
  label,
  scope,
  scopeKey,
  scopedFeatures,
  setNotice,
}: {
  countryRegionLookup: CountryRegionLookup;
  label: string;
  scope: Scope;
  scopeKey: string;
  scopedFeatures: SubdivisionFeature[];
  setNotice: (notice: string) => void;
}) {
  const attemptedQidsRef = useRef<Set<string>>(new Set());
  const [nativeNameLookup, setNativeNameLookup] = useState<Record<string, NativeName[]>>({});
  const [nativeNamesLoading, setNativeNamesLoading] = useState(false);

  useEffect(() => {
    if (
      scope.kind === "world" ||
      !scopedFeatures.length ||
      scopedFeatures.length > NATIVE_LABEL_FEATURE_LIMIT ||
      !Object.keys(countryRegionLookup).length
    ) {
      return undefined;
    }

    const featuresNeedingNativeLabels = scopedFeatures.filter((feature) => {
      const qid = wikidataIdForFeature(feature);
      const languages = countryRegionLookup[feature.properties.countryCode]?.languageCodes || [];
      return Boolean(
        qid &&
          languages.length &&
          !feature.properties.nativeNames.length &&
          !nativeNameLookup[qid] &&
          !attemptedQidsRef.current.has(qid),
      );
    });

    if (!featuresNeedingNativeLabels.length) {
      return undefined;
    }

    let cancelled = false;
    let settled = false;
    const requestedQids = featuresNeedingNativeLabels
      .map(wikidataIdForFeature)
      .filter((qid): qid is string => Boolean(qid));
    for (const qid of requestedQids) {
      attemptedQidsRef.current.add(qid);
    }
    setNativeNamesLoading(true);

    fetchNativeNamesForFeatures(featuresNeedingNativeLabels, countryRegionLookup)
      .then((labels) => {
        if (cancelled) {
          return;
        }

        const count = Object.keys(labels).length;
        if (count) {
          setNativeNameLookup((current) => ({
            ...current,
            ...labels,
          }));
          setNotice(`Ready for ${label}; loaded ${count} native names.`);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotice(`Ready for ${label}. Native names could not be loaded.`);
        }
      })
      .finally(() => {
        settled = true;
        if (!cancelled) {
          setNativeNamesLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (!settled) {
        for (const qid of requestedQids) {
          attemptedQidsRef.current.delete(qid);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scopeKey stands in for scope identity
  }, [countryRegionLookup, scopeKey, label, nativeNameLookup, scope.kind, scopedFeatures]);

  return { nativeNameLookup, nativeNamesLoading };
}
