import policy from "../../../data/canonical/policies/regions.json";
import type { TopologyLike } from "./geometry";

export const REGION_POLICY_PATH = "data/canonical/policies/regions.json";

export type RegionOverride = {
  id: string;
  region: string;
  subregion: string;
  reason: string;
  features: Array<{ adm1Code: string; name: string }>;
};

export const REGION_OVERRIDES = policy.overrides as RegionOverride[];

/** The overrides that concern one country, for a topology that holds only that country. */
export function overridesForCountry(legacyCountryCode: string): RegionOverride[] {
  return REGION_OVERRIDES.map((override) => ({
    ...override,
    features: override.features.filter((feature) =>
      feature.adm1Code.startsWith(`${legacyCountryCode}-`),
    ),
  })).filter((override) => override.features.length);
}

/**
 * Stamps geo_region / geo_subregion onto the subdivisions that follow their
 * physical region instead of their country's. Fails closed: an override that
 * names a subdivision the topology no longer has, or one that is claimed twice,
 * stops the build instead of silently doing nothing.
 */
export function applyRegionOverrides(
  topology: TopologyLike,
  overrides: RegionOverride[] = REGION_OVERRIDES,
) {
  const geometries = Object.values(topology.objects).flatMap(
    (object) => object.geometries || [],
  );
  const byCode = new Map<string, (typeof geometries)[number]>();
  for (const geometry of geometries) {
    const code = geometry.properties?.adm1_code;
    if (typeof code === "string") {
      byCode.set(code, geometry);
    }
  }

  const claimed = new Set<string>();
  let applied = 0;
  for (const override of overrides) {
    for (const { adm1Code, name } of override.features) {
      const geometry = byCode.get(adm1Code);
      if (!geometry?.properties) {
        throw new Error(
          `Region override ${override.id} names ${adm1Code} (${name}), which is not in the topology.`,
        );
      }
      if (claimed.has(adm1Code)) {
        throw new Error(`Region override ${override.id} claims ${adm1Code} a second time.`);
      }
      claimed.add(adm1Code);
      geometry.properties.geo_region = override.region;
      geometry.properties.geo_subregion = override.subregion;
      applied += 1;
    }
  }
  return { applied };
}
