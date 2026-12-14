import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import { scopeKey } from "../../../src/geo/scope";

const root = path.resolve(__dirname, "../../..");
const read = <T>(relativePath: string) =>
  JSON.parse(readFileSync(path.join(root, relativePath), "utf8")) as T;

describe("runtime country levels", () => {
  const index = read<{
    CHL: {
      defaultLevelId: string;
      levels: Array<{ id: string; count: number; chunk?: string; default?: boolean }>;
    };
  }>("public/data/country-levels.json");

  it("keeps the official default and a finer alternate", () => {
    expect(index.CHL.defaultLevelId).toBe("region");
    expect(index.CHL.levels.map((level) => level.id)).toEqual(["region", "province"]);
    expect(index.CHL.levels.find((level) => level.id === "region")?.count).toBe(16);
    expect(index.CHL.levels.find((level) => level.id === "province")?.count).toBe(56);
  });

  it("loads the alternate chunk with stable identities and geometry", () => {
    const chunk = index.CHL.levels.find((level) => level.id === "province");
    expect(chunk?.chunk).toBe("levels/CHL.province.topo.json");

    const topology = read<unknown>("public/data/levels/CHL.province.topo.json");
    const countryRegions = read<Record<string, unknown>>("public/data/country-regions.json");
    const features = loadAdmin1Topology(topology, countryRegions as never);

    expect(features).toHaveLength(56);
    expect(new Set(features.map((feature) => feature.properties.id)).size).toBe(56);
    expect(new Set(features.map((feature) => feature.properties.name)).size).toBe(56);
    expect(features.every((feature) => feature.properties.countryCode === "CHL")).toBe(true);
    expect(features.every((feature) => feature.geometry)).toBe(true);
    expect(features.some((feature) => feature.properties.name === "Quillota Province")).toBe(true);
  });

  it("keeps default and alternate progress keys separate", () => {
    expect(scopeKey({ kind: "country", value: "CL" })).toBe("country:CL");
    expect(scopeKey({ kind: "country", value: "CL", level: "province" })).toBe(
      "country:CL:province",
    );
  });
});
