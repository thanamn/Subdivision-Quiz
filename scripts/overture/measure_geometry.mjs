import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { geoMercator, geoPath } from "d3-geo";
import { feature as topojsonFeature } from "topojson-client";

const WIDTH = 720;
const HEIGHT = 520;
const ITERATIONS = 30;

function countPositions(coordinates) {
  if (!Array.isArray(coordinates)) return 0;
  if (typeof coordinates[0] === "number") return 1;
  return coordinates.reduce((count, item) => count + countPositions(item), 0);
}

function median(values) {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] || 0;
}

function measure(label, filePath) {
  const buffer = readFileSync(filePath);
  const source = buffer.toString("utf8");
  const parseTimes = [];
  const decodeTimes = [];

  for (let index = 0; index < ITERATIONS; index += 1) {
    const parseStarted = performance.now();
    const topology = JSON.parse(source);
    parseTimes.push(performance.now() - parseStarted);
    const object = Object.values(topology.objects)[0];
    const decodeStarted = performance.now();
    topojsonFeature(topology, object);
    decodeTimes.push(performance.now() - decodeStarted);
  }

  const topology = JSON.parse(source);
  const object = Object.values(topology.objects)[0];
  const collection = topojsonFeature(topology, object);
  const features = collection.type === "FeatureCollection"
    ? collection.features
    : [collection];
  const projection = geoMercator().fitExtent(
    [[12, 12], [WIDTH - 12, HEIGHT - 12]],
    { type: "FeatureCollection", features },
  );
  const path = geoPath(projection);
  const pathTimes = [];
  let svgPathCharacters = 0;

  for (let index = 0; index < ITERATIONS; index += 1) {
    const started = performance.now();
    const paths = features.map((item) => path(item) || "");
    pathTimes.push(performance.now() - started);
    if (index === 0) {
      svgPathCharacters = paths.reduce((count, value) => count + value.length, 0);
    }
  }

  return {
    label,
    file: filePath.replaceAll("\\", "/"),
    featureCount: features.length,
    topologyArcPositions: topology.arcs.reduce(
      (count, arc) => count + arc.length,
      0,
    ),
    renderedCoordinatePositions: features.reduce(
      (count, item) => count + countPositions(item.geometry?.coordinates),
      0,
    ),
    decodedBytes: buffer.length,
    gzipBytes: gzipSync(buffer, { level: 9 }).length,
    svgPathCharacters,
    medianParseMs: Number(median(parseTimes).toFixed(3)),
    medianTopologyDecodeMs: Number(median(decodeTimes).toFixed(3)),
    medianPathGenerationMs: Number(median(pathTimes).toFixed(3)),
    iterations: ITERATIONS,
  };
}

if (!process.argv.slice(2).length || process.argv.slice(2).length % 2 !== 0) {
  throw new Error("Usage: node measure_geometry.mjs <label> <file> [...]");
}

const args = process.argv.slice(2);
const results = [];
for (let index = 0; index < args.length; index += 2) {
  results.push(measure(args[index], args[index + 1]));
}

process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
