import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Refreshes the retained inputs for every replacement country from the release
 * named in data/canonical/policies/replacements.json:
 *
 *   1. the reviewed extract (names, identifiers, geometry fingerprints)
 *   2. the runtime geometry snapshots, one per country and tier
 *
 * Public Overture releases expire after about 60 days, so run this while the
 * release is still queryable, commit the results, and rebuild offline with
 * `npm run data:canonical`. To move to a newer release, add its pin and an
 * extract config first and point the policy file at them.
 *
 *   npm run overture:replacements
 *   npm run overture:replacements -- --tier balanced --only latvia
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const policy = JSON.parse(
  readFileSync(path.join(root, "data/canonical/policies/replacements.json"), "utf8"),
) as {
  releasePath: string;
  extractPath: string;
  extractConfigPath: string;
  geometryTier: string;
};

function pythonCommand() {
  const commands = process.platform === "win32" ? ["py", "python"] : ["python3", "python"];
  for (const command of commands) {
    // pick the interpreter that actually has DuckDB, not just the first one found
    if (spawnSync(command, ["-c", "import duckdb"], { cwd: root }).status === 0) {
      return command;
    }
  }
  throw new Error(
    "A Python 3 with DuckDB is required to refresh the Overture inputs. Run `python -m pip install -r scripts/overture/requirements.txt` (or `py -m pip ...` on Windows).",
  );
}

function option(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, PYTHONUTF8: "1" },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const python = pythonCommand();
const tier = (option("tier") || policy.geometryTier).replace(/^overture-/, "");
const only = option("only");

if (!process.argv.includes("--geometry-only")) {
  run(python, [
    "scripts/overture/import_bakeoff.py",
    "--config", policy.extractConfigPath,
    "--release", policy.releasePath,
    "--output", path.join(root, policy.extractPath),
  ]);
}

run(python, [
  "scripts/overture/extract_replacement_geometry.py",
  "--config", policy.extractConfigPath,
  "--release", policy.releasePath,
  "--extract", policy.extractPath,
  "--tier", tier,
  ...(only ? ["--only", only] : []),
]);
