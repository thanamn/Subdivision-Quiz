import type { SourceReference } from "../../../src/domain/canonical";

export const NATURAL_EARTH_RELEASE = "5.1.1";
export const RUNTIME_ATTRIBUTION =
  "Overture Maps Foundation and contributors; Natural Earth; Wikidata; mledoze/countries; Subdivision Quiz editorial data";

export function projectReference(
  propertyPath: string | undefined,
  retrievedAt: string,
): SourceReference {
  return { sourceId: "project-editorial", propertyPath, retrievedAt };
}

export function naturalEarthSourceReference(
  adm1Code: string,
  propertyPath: string | undefined,
  retrievedAt: string,
): SourceReference {
  return {
    sourceId: "natural-earth-admin1",
    release: NATURAL_EARTH_RELEASE,
    recordId: adm1Code,
    propertyPath,
    retrievedAt,
  };
}

/** ISO 15924 script code for the scripts the retained countries use. */
export function scriptFor(value: string) {
  if (/\p{Script=Han}/u.test(value)) {
    return "Jpan";
  }
  if (/\p{Script=Cyrillic}/u.test(value)) {
    return "Cyrl";
  }
  if (/\p{Script=Devanagari}/u.test(value)) {
    return "Deva";
  }
  if (/\p{Script=Myanmar}/u.test(value)) {
    return "Mymr";
  }
  if (/\p{Script=Latin}/u.test(value)) {
    return "Latn";
  }
  return undefined;
}

/**
 * Records that a country now comes from a canonical slice. Several Overture
 * releases can feed one topology, so the release is kept per country.
 */
export function recordMigration(
  existing: Record<string, unknown> | undefined,
  {
    countryCode,
    geometryPolicy,
    releaseId,
  }: { countryCode: string; geometryPolicy: string; releaseId: string },
) {
  const metadata = existing || {};
  const migrations = Array.isArray(metadata.canonicalMigrations)
    ? metadata.canonicalMigrations.filter((value): value is string => typeof value === "string")
    : [];
  const policies =
    metadata.geometryPolicy && typeof metadata.geometryPolicy === "object"
      ? (metadata.geometryPolicy as Record<string, string>)
      : {};
  const releases =
    metadata.overtureReleases && typeof metadata.overtureReleases === "object"
      ? (metadata.overtureReleases as Record<string, string>)
      : {};

  return {
    ...metadata, // keeps unrelated keys such as detailChunks
    schemaVersion: "1.0.0",
    databaseLicense: "ODbL-1.0",
    licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
    attribution: RUNTIME_ATTRIBUTION,
    overtureReleases: { ...releases, [countryCode]: releaseId },
    canonicalMigrations: [...new Set([...migrations, countryCode])].sort(),
    geometryPolicy: { ...policies, [countryCode]: geometryPolicy },
  };
}
