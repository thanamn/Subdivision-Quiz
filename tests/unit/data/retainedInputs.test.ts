import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  GEOMETRY_TIER,
  REPLACEMENT_CONFIG_PATH,
  REPLACEMENT_EXTRACT_PATH,
  WORLD_GEOMETRY_TIER,
} from "../../../scripts/canonical/pipeline/replacements";

/**
 * The config and extract cover more countries than the migration jobs: a batch
 * is retained ahead of migration so it can still be built after the public
 * Overture release window closes. This keeps that retained surface honest even
 * though the runtime does not serve those countries yet.
 */
type PlayablePair = { subtype: string; adminLevel: number };
type RetainedConfig = {
  jurisdictions: Array<{
    id: string;
    adm0Code: string;
    playable: PlayablePair[];
  }>;
};
type RetainedExtract = {
  jurisdictions: Array<{
    id: string;
    divisions: Array<PlayablePair & { overtureId: string }>;
  }>;
};
type GeometrySnapshot = { metadata: { featureCount: number } };

const root = path.resolve(__dirname, "../../..");
const read = <T>(relativePath: string) =>
  JSON.parse(readFileSync(path.join(root, relativePath), "utf8")) as T;

const config = read<RetainedConfig>(REPLACEMENT_CONFIG_PATH);
const extract = read<RetainedExtract>(REPLACEMENT_EXTRACT_PATH);

function isPlayable(division: PlayablePair, pairs: PlayablePair[]) {
  return pairs.some(
    (pair) => pair.subtype === division.subtype && pair.adminLevel === division.adminLevel,
  );
}

describe("retained Overture inputs", () => {
  it("keeps the extract and the query config in step", () => {
    const configIds = config.jurisdictions.map((item) => item.id).sort();
    const extractIds = extract.jurisdictions.map((item) => item.id).sort();

    expect(extractIds).toEqual(configIds);
  });

  it("has both geometry tiers for every playable unit", () => {
    for (const jurisdiction of config.jurisdictions) {
      const retained = extract.jurisdictions.find((item) => item.id === jurisdiction.id);
      expect(retained, jurisdiction.id).toBeDefined();

      const expected = retained!.divisions.filter((division) =>
        isPlayable(division, jurisdiction.playable),
      ).length;
      expect(expected, `${jurisdiction.id} playable divisions`).toBeGreaterThan(0);

      for (const tier of [GEOMETRY_TIER, WORLD_GEOMETRY_TIER]) {
        const file = `data/canonical/geometry/${jurisdiction.adm0Code}.${tier}.topo.json`;
        expect(existsSync(path.join(root, file)), file).toBe(true);
        const snapshot = read<GeometrySnapshot>(file);
        expect(snapshot.metadata.featureCount, file).toBe(expected);
      }
    }
  });
});
