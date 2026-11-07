import policy from "../../../data/canonical/policies/replacements.json";
import type { ReplacementConfig } from "./replacement";

/**
 * Countries whose Natural Earth rows are replaced by current units. Each job
 * names the retained inputs it is built from, so rebuilding never needs the
 * network or the (expiring) public Overture release. The per-country policy
 * lives in data/canonical/policies/replacements.json, not in code.
 */
export type ReplacementJob = {
  config: ReplacementConfig;
  /** Lower-case file slug shared by the identity registry, records and report. */
  slug: string;
  releasePath: string;
  extractPath: string;
  geometryPath: string;
  /** Geometry embedded in the world topology (the detail chunk uses geometryPath). */
  worldGeometryPath: string;
  legacyPath: string;
  identityPath: string;
  recordsPath: string;
  reportPath: string;
  supplementPath?: string;
};

export const REPLACEMENT_POLICY_PATH = "data/canonical/policies/replacements.json";
export const REPLACEMENT_RELEASE_PATH = policy.releasePath;
export const REPLACEMENT_EXTRACT_PATH = policy.extractPath;
export const REPLACEMENT_CONFIG_PATH = policy.extractConfigPath;

/**
 * Geometry tier for a country on its own: the canonical records and the per-country
 * detail chunks use it (see extract_replacement_geometry.py).
 */
export const GEOMETRY_TIER = process.env.GEOMETRY_TIER || policy.geometryTier;

/** Coarser tier embedded in the world topology, where a country is small on screen. */
export const WORLD_GEOMETRY_TIER = process.env.WORLD_GEOMETRY_TIER || policy.worldGeometryTier;

function job(
  config: ReplacementConfig,
  slug: string,
  editorialSupplement: boolean,
): ReplacementJob {
  const adm0 = config.legacyCountryCode;
  return {
    config,
    slug,
    releasePath: REPLACEMENT_RELEASE_PATH,
    extractPath: REPLACEMENT_EXTRACT_PATH,
    geometryPath: `data/canonical/geometry/${adm0}.${GEOMETRY_TIER}.topo.json`,
    worldGeometryPath: `data/canonical/geometry/${adm0}.${WORLD_GEOMETRY_TIER}.topo.json`,
    legacyPath: `data/canonical/legacy/${adm0}.natural-earth.json`,
    identityPath: `data/canonical/identities/${slug}.json`,
    recordsPath: `data/canonical/records/${slug}.json`,
    reportPath: `docs/data-foundation/${slug}-replacement-slice.md`,
    ...(editorialSupplement
      ? { supplementPath: `data/canonical/supplements/${adm0}.editorial.json` }
      : {}),
  };
}

export const REPLACEMENT_JOBS: ReplacementJob[] = policy.jobs.map(
  ({ slug, editorialSupplement, ...config }) =>
    job(config as ReplacementConfig, slug, editorialSupplement),
);
