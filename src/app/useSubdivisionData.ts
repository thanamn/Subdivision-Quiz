import { useEffect, useRef, useState } from "react";
import { loadSubdivisionData } from "../data/loadSubdivisionData";
import { loadSubdivisionMedia } from "../data/loadSubdivisionMedia";
import type {
  CountryLevelIndex,
  SubdivisionFeature,
  SubdivisionMediaLookup,
} from "../domain/types";
import type { DetailChunkIndex } from "../data/detailGeometry";
import type { CountryRegionLookup } from "../geo/topologyTypes";
import {
  COUNTRY_LEVELS_URL,
  COUNTRY_REGIONS_URL,
  DATA_URL,
  SUBDIVISION_MEDIA_URL,
} from "./dataUrls";

/** Loads the map data once. Reports through `setNotice` so the notice bar stays in one place. */
export function useSubdivisionData(setNotice: (notice: string) => void) {
  const [allFeatures, setAllFeatures] = useState<SubdivisionFeature[]>([]);
  const [countryLevels, setCountryLevels] = useState<CountryLevelIndex>({});
  const [countryRegionLookup, setCountryRegionLookup] = useState<CountryRegionLookup>({});
  const [detailChunks, setDetailChunks] = useState<DetailChunkIndex>({});
  const [loadingError, setLoadingError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const {
          countryLevels: levels,
          countryRegions,
          detailChunks: chunks,
          features,
        } = await loadSubdivisionData(DATA_URL, COUNTRY_REGIONS_URL, COUNTRY_LEVELS_URL);
        if (!cancelled) {
          setCountryLevels(levels);
          setCountryRegionLookup(countryRegions);
          setDetailChunks(chunks);
          setAllFeatures(features);
          setNotice(`Loaded ${features.length.toLocaleString()} subdivisions.`);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadingError(error instanceof Error ? error.message : String(error));
          setNotice("The map data could not be loaded.");
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [setNotice]);

  return { allFeatures, countryLevels, countryRegionLookup, detailChunks, loadingError };
}

/** Flags and emblems are only fetched once a quiz is actually under way. */
export function useSubdivisionMedia(shouldLoad: boolean) {
  const attemptedRef = useRef(false);
  const [subdivisionMediaLookup, setSubdivisionMediaLookup] =
    useState<SubdivisionMediaLookup>({});

  useEffect(() => {
    if (!shouldLoad || attemptedRef.current) {
      return undefined;
    }

    attemptedRef.current = true;
    let cancelled = false;
    let settled = false;

    loadSubdivisionMedia(SUBDIVISION_MEDIA_URL)
      .then((mediaLookup) => {
        if (!cancelled) {
          setSubdivisionMediaLookup(mediaLookup);
        }
      })
      .finally(() => {
        settled = true;
      });

    return () => {
      cancelled = true;
      if (!settled) {
        attemptedRef.current = false;
      }
    };
  }, [shouldLoad]);

  return subdivisionMediaLookup;
}
