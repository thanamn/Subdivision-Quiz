import { execFile } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const topologyPath = path.join(root, "public", "data", "admin1.topo.json");
const detailDir = path.join(root, "public", "data", "detail");
const shapePath = path.join(
  root,
  "data",
  "raw",
  "ne_admin1",
  "ne_10m_admin_1_states_provinces.shp",
);
const mapshaperBin = path.join(root, "node_modules", "mapshaper", "bin", "mapshaper");

// The loader needs enough properties to keep the feature; the merge only uses
// the id and geometry. Language columns are omitted to keep the chunks small.
const fields = [
  "adm1_code",
  "adm0_a3",
  "iso_a2",
  "admin",
  "geonunit",
  "name",
  "name_en",
  "name_alt",
  "name_local",
  "gn_name",
  "type",
  "type_en",
  "region",
  "longitude",
  "latitude",
  "postal",
  "iso_3166_2",
  "wikidataid",
].join(",");

const simplify = process.env.NE_DETAIL_SIMPLIFY || "10%";

function objectGeometries(topology) {
  const objectName = Object.keys(topology.objects)[0];
  return topology.objects[objectName]?.geometries || [];
}

function idsFor(geometries, countryCode) {
  return new Set(
    geometries
      .filter((geometry) => geometry.properties?.adm0_a3 === countryCode)
      .map((geometry) => geometry.properties?.adm1_code)
      .filter(Boolean),
  );
}

function sortedObject(value) {
  return Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
  );
}

async function main() {
  const topology = JSON.parse(await readFile(topologyPath, "utf8"));
  const geometries = objectGeometries(topology);
  const chunks = {
    ...((topology.metadata && topology.metadata.detailChunks) || {}),
  };

  const countries = new Map();
  for (const geometry of geometries) {
    const code = geometry.properties?.adm0_a3;
    if (!code || code === "-99") {
      continue;
    }
    if (!countries.has(code)) {
      countries.set(code, new Set());
    }
    const id = geometry.properties?.adm1_code;
    if (id) {
      countries.get(code).add(id);
    }
  }

  const missing = [...countries.keys()]
    .filter((code) => !chunks[code])
    .sort();
  if (!missing.length) {
    console.log("Every country already has a detail chunk.");
    return;
  }

  await mkdir(detailDir, { recursive: true });
  const added = [];
  const skipped = [];

  for (const code of missing) {
    const tempPath = path.join(os.tmpdir(), `ne-detail-${code}-${process.pid}.json`);
    try {
      await execFileAsync(process.execPath, [
        mapshaperBin,
        shapePath,
        "-filter",
        `adm0_a3 == '${code}'`,
        "-filter-fields",
        fields,
        "-simplify",
        simplify,
        "keep-shapes",
        "-clean",
        "-o",
        "format=topojson",
        "quantization=1e6",
        tempPath,
      ]);

      const chunk = JSON.parse(await readFile(tempPath, "utf8"));
      const chunkIds = idsFor(objectGeometries(chunk), code);
      const expected = countries.get(code);
      const missingIds = [...expected].filter((id) => !chunkIds.has(id));
      const extraIds = [...chunkIds].filter((id) => !expected.has(id));

      if (missingIds.length || extraIds.length) {
        skipped.push(
          `${code} (ids ${missingIds.length} missing, ${extraIds.length} extra)`,
        );
        continue;
      }

      await writeFile(
        path.join(detailDir, `${code}.topo.json`),
        JSON.stringify(chunk),
        "utf8",
      );
      chunks[code] = `detail/${code}.topo.json`;
      added.push(code);
    } catch (error) {
      skipped.push(`${code} (${String(error.message).split("\n")[0]})`);
    } finally {
      await rm(tempPath, { force: true });
    }
  }

  topology.metadata = {
    ...(topology.metadata || {}),
    detailChunks: sortedObject(chunks),
  };
  await writeFile(topologyPath, JSON.stringify(topology), "utf8");

  console.log(
    `Added ${added.length} Natural Earth detail chunk${added.length === 1 ? "" : "s"} at ${simplify} simplification.`,
  );
  if (skipped.length) {
    console.log(`Skipped ${skipped.length}:`);
    for (const item of skipped) {
      console.log(`  ${item}`);
    }
  }

  const stillMissing = [...countries.keys()]
    .filter((code) => !chunks[code])
    .sort();
  if (stillMissing.length) {
    console.log(`Still without a chunk: ${stillMissing.join(", ")}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
