import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { TopologyLike } from "./pipeline/geometry";
import { bootstrapIdentityRegistry, type LegacySnapshot, type Supplement } from "./pipeline/replacement";
import { REPLACEMENT_JOBS } from "./pipeline/replacements";
import type { OvertureBakeoff } from "./pipeline/types";

/**
 * Proposes identity registries for replacement countries that have none yet:
 *
 *   npm run data:identities -- --slug slovenia
 *   npm run data:identities -- --missing
 *
 * Project IDs must stay stable, so an existing registry is never overwritten
 * (pass --force with --slug only for a registry that has not been committed).
 * Review the result, especially the retired legacy rows, before building.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = <T>(file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8")) as T;

const slugIndex = process.argv.indexOf("--slug");
const slug = slugIndex >= 0 ? process.argv[slugIndex + 1] : undefined;
const force = process.argv.includes("--force");
const jobs = process.argv.includes("--missing")
  ? REPLACEMENT_JOBS.filter((job) => !existsSync(path.join(root, job.identityPath)))
  : REPLACEMENT_JOBS.filter((job) => job.slug === slug);
if (!jobs.length) {
  throw new Error(
    slug
      ? `Unknown replacement slug ${slug}. Known: ${REPLACEMENT_JOBS.map((item) => item.slug).join(", ")}`
      : "Nothing to do: pass --slug <slug> or --missing.",
  );
}

let extract: OvertureBakeoff | undefined;
for (const job of jobs) {
  const target = path.join(root, job.identityPath);
  if (existsSync(target) && !force) {
    throw new Error(`${job.identityPath} already exists; project IDs must stay stable.`);
  }
  extract ??= read<OvertureBakeoff>(job.extractPath);
  const registry = bootstrapIdentityRegistry({
    config: job.config,
    bakeoff: extract,
    geometrySnapshot: read<TopologyLike>(job.geometryPath),
    legacySnapshot: read<LegacySnapshot>(job.legacyPath),
    supplement: job.supplementPath ? read<Supplement>(job.supplementPath) : undefined,
    reviewedAt: new Date().toISOString().slice(0, 10),
  });
  writeFileSync(target, `${JSON.stringify(registry, null, 2)}\n`);
  const matched = registry.identities.filter((identity) =>
    identity.matchIdentifiers.some((m) => m.system === "natural-earth-adm1"),
  ).length;
  console.log(
    `${job.slug}: ${registry.identities.length} identities, ${matched} matched to legacy rows, ` +
      `${registry.retiredLegacyRows?.length ?? 0} legacy rows retired`,
  );
}
