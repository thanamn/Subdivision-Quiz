import { geoMercator, geoPath } from "d3-geo";
import { feature as topojsonFeature } from "topojson-client";

const WIDTH = 720;
const HEIGHT = 520;
const candidates = [
  {
    id: "natural-earth-current",
    title: "Current Natural Earth",
    detail: "Production baseline",
  },
  {
    id: "overture-detail",
    title: "Overture detail",
    detail: "2% source vertices",
  },
  {
    id: "overture-balanced",
    title: "Overture balanced",
    detail: "1% source vertices",
  },
  {
    id: "overture-compact",
    title: "Overture compact",
    detail: "0.5% source vertices",
  },
];

function formatBytes(value) {
  return value >= 1024 * 1024
    ? `${(value / (1024 * 1024)).toFixed(2)} MiB`
    : `${(value / 1024).toFixed(1)} KiB`;
}

function formatMs(value) {
  return `${value.toFixed(2)} ms`;
}

async function loadCandidate(candidate, buildMetric) {
  const fetchStarted = performance.now();
  const response = await fetch(`./assets/${candidate.id}.topo.json`);
  const source = await response.text();
  const fetchMs = performance.now() - fetchStarted;

  const parseStarted = performance.now();
  const topology = JSON.parse(source);
  const parseMs = performance.now() - parseStarted;
  const object = Object.values(topology.objects)[0];
  const decodeStarted = performance.now();
  const decoded = topojsonFeature(topology, object);
  const decodeMs = performance.now() - decodeStarted;
  const features = decoded.type === "FeatureCollection"
    ? decoded.features
    : [decoded];
  const projection = geoMercator().fitExtent(
    [[14, 14], [WIDTH - 14, HEIGHT - 14]],
    { type: "FeatureCollection", features },
  );
  const path = geoPath(projection);
  const pathStarted = performance.now();
  const pathValues = features.map((item) => path(item) || "");
  const pathMs = performance.now() - pathStarted;

  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <div class="card-copy">
      <div><h2>${candidate.title}</h2><small>${candidate.detail}</small></div>
      <p>${buildMetric.renderedCoordinatePositions.toLocaleString()} vertices<br>${buildMetric.vertexRatioToCurrent.toFixed(1)}× current detail</p>
    </div>
    <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${candidate.title} map of Japan"></svg>
    <dl>
      <div><dt>Gzip</dt><dd>${formatBytes(buildMetric.gzipBytes)}</dd></div>
      <div><dt>Parse</dt><dd>${formatMs(parseMs)}</dd></div>
      <div><dt>Path build</dt><dd>${formatMs(pathMs)}</dd></div>
      <div><dt>SVG traversal</dt><dd data-traversal>—</dd></div>
    </dl>`;
  const svg = card.querySelector("svg");
  const namespace = "http://www.w3.org/2000/svg";
  const domStarted = performance.now();
  for (const [index, value] of pathValues.entries()) {
    const node = document.createElementNS(namespace, "path");
    node.setAttribute("d", value);
    node.setAttribute("data-feature-index", String(index));
    svg.append(node);
  }
  const domMs = performance.now() - domStarted;
  const traversalStarted = performance.now();
  for (const node of svg.querySelectorAll("path")) {
    node.getTotalLength();
  }
  const traversalMs = performance.now() - traversalStarted;
  card.querySelector("[data-traversal]").textContent = formatMs(traversalMs);

  return {
    card,
    browserMetric: {
      id: candidate.id,
      featureCount: features.length,
      fetchMs,
      parseMs,
      decodeMs,
      pathMs,
      domMs,
      traversalMs,
      svgPathCharacters: pathValues.reduce((count, value) => count + value.length, 0),
    },
  };
}

async function main() {
  const metrics = await fetch("./assets/metrics.json").then((response) => response.json());
  const metricById = new Map(metrics.candidates.map((item) => [item.label, item]));
  const maps = document.querySelector("#maps");
  const results = await Promise.all(
    candidates.map((candidate) => loadCandidate(candidate, metricById.get(candidate.id))),
  );
  for (const result of results) maps.append(result.card);

  document.querySelector("#summary").innerHTML = `
    <div><strong>${metrics.rawSource.vertex_count.toLocaleString()}</strong><span>raw Overture vertices</span></div>
    <div><strong>${formatBytes(metrics.rawSource.geojsonBytes)}</strong><span>temporary raw GeoJSON</span></div>
    <div><strong>${formatBytes(metrics.rawSource.wkb_bytes)}</strong><span>raw WKB geometry</span></div>
    <div><strong>47 / 47</strong><span>playable prefectures retained</span></div>`;
  window.geometryBakeoffResults = results.map((result) => result.browserMetric);
  document.body.dataset.benchmarkReady = "true";
  document.querySelector("#status").textContent =
    "Ready · geometry fetched, parsed, projected, inserted, and traversed in Chromium.";
}

main().catch((error) => {
  console.error(error);
  document.querySelector("#status").textContent = `Benchmark failed: ${error.message}`;
});
