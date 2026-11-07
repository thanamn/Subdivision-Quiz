import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { TopologyLike } from "./pipeline/geometry";
import { bootstrapIdentityRegistry, type LegacySnapshot, type Supplement } from "./pipeline/replacement";
import { REPLACEMENT_JOBS } from "./pipeline/replacements";
import type { OvertureBakeoff } from "./pipeline/types";

/**
 * Proposes the identity registry for a replacement country that has none yet:
 *
 *   npm run data:identities -- --slug slovenia
 *
 * Project IDs must stay stable, so an existing registry is never overwritten
 * (pass --force only for a registry that has not been committed). Review the
 * result, especially the retired legacy rows, before building.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = <T>(file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8")) as T;

const slugIndex = process.argv.indexOf("--slug");
const slug = slugIndex >= 0 ? process.argv[slugIndex + 1] : undefined;
const job = REPLACEMENT_JOBS.find((item) => item.slug === slug);
if (!job) {
  throw new Error(`Unknown replacement slug ${slug}. Known: ${REPLACEMENT_JOBS.map((item) => item.slug).join(", ")}`);
}
const target = path.join(root, job.identityPath);
if (existsSync(target) && !process.argv.includes("--force")) {
  throw new Error(`${job.identityPath} already exists; project IDs must stay stable.`);
}

const registry = bootstrapIdentityRegistry({
  config: job.config,
  bakeoff: read<OvertureBakeoff>(job.extractPath),
  geometrySnapshot: read<TopologyLike>(job.geometryPath),
  legacySnapshot: read<LegacySnapshot>(job.legacyPath),
  supplement: job.supplementPath ? read<Supplement>(job.supplementPath) : undefined,
  reviewedAt: new Date().toISOString().slice(0, 10),
});
writeFileSync(target, `${JSON.stringify(registry, null, 2)}\n`);
console.log(
  `${job.identityPath}: ${registry.identities.length} identities, ` +
    `${registry.identities.filter((identity) => identity.matchIdentifiers.some((m) => m.system === "natural-earth-adm1")).length} matched to legacy rows, ` +
    `${registry.retiredLegacyRows?.length ?? 0} legacy rows retired`,
);
