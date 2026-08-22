import {
  geoMercator,
  geoPath,
  select,
  zoom,
  zoomIdentity,
} from "d3";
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

function geographyLabel(properties = {}) {
  const name = properties.name || properties.name_en || properties.region || "Unnamed geography";
  const country = properties.admin || properties.country;
  return country && country !== name ? `${name} · ${country}` : name;
}

function installZoom(card, svg, layer) {
  const zoomReadout = card.querySelector("[data-zoom-readout]");
  const mapSelection = select(svg);
  const markInteracted = () => {
    card.dataset.interacted = "true";
  };
  const behavior = zoom()
    .scaleExtent([1, 24])
    .extent([[0, 0], [WIDTH, HEIGHT]])
    .translateExtent([[-WIDTH, -HEIGHT], [WIDTH * 2, HEIGHT * 2]])
    .on("zoom", (event) => {
      layer.setAttribute("transform", event.transform.toString());
      svg.dataset.zoomScale = event.transform.k.toFixed(3);
      zoomReadout.value = `${Math.round(event.transform.k * 100)}%`;
      zoomReadout.textContent = zoomReadout.value;
      if (event.sourceEvent) markInteracted();
    });

  mapSelection.call(behavior);
  card.querySelector("[data-zoom-in]").addEventListener("click", () => {
    markInteracted();
    mapSelection.call(behavior.scaleBy, 1.5);
  });
  card.querySelector("[data-zoom-out]").addEventListener("click", () => {
    markInteracted();
    mapSelection.call(behavior.scaleBy, 1 / 1.5);
  });
  card.querySelector("[data-zoom-reset]").addEventListener("click", () => {
    markInteracted();
    mapSelection.call(behavior.transform, zoomIdentity);
  });
  svg.addEventListener("keydown", (event) => {
    if (!["+", "=", "-", "0"].includes(event.key)) return;
    event.preventDefault();
    markInteracted();
    if (event.key === "0") mapSelection.call(behavior.transform, zoomIdentity);
    else mapSelection.call(behavior.scaleBy, event.key === "-" ? 1 / 1.5 : 1.5);
  });
}

async function loadCandidate(candidate, buildMetric, scopeLabel) {
  const fetchStarted = performance.now();
  const response = await fetch(`./assets/${candidate.id}.topo.json`);
  if (!response.ok) throw new Error(`${candidate.title} returned HTTP ${response.status}`);
  const source = await response.text();
  const fetchMs = performance.now() - fetchStarted;

  const parseStarted = performance.now();
  const topology = JSON.parse(source);
  const parseMs = performance.now() - parseStarted;
  const object = Object.values(topology.objects)[0];
  const decodeStarted = performance.now();
  const decoded = topojsonFeature(topology, object);
  const decodeMs = performance.now() - decodeStarted;
  const features = decoded.type === "FeatureCollection" ? decoded.features : [decoded];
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
    <div class="map-stage">
      <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" tabindex="0" role="img" aria-label="${candidate.title} map of ${scopeLabel}. Use plus, minus, or zero while focused to change zoom."><g></g></svg>
      <div class="zoom-controls" aria-label="${candidate.title} zoom controls">
        <button type="button" data-zoom-out aria-label="Zoom out">−</button>
        <output data-zoom-readout aria-live="polite">100%</output>
        <button type="button" data-zoom-in aria-label="Zoom in">+</button>
        <button type="button" data-zoom-reset>Reset</button>
      </div>
      <span class="gesture-hint">Scroll to zoom · drag to pan</span>
      <output class="feature-readout" data-feature-readout>Hover a geography</output>
    </div>
    <dl>
      <div><dt>Gzip</dt><dd>${formatBytes(buildMetric.gzipBytes)}</dd></div>
      <div><dt>Parse</dt><dd>${formatMs(parseMs)}</dd></div>
      <div><dt>Path build</dt><dd>${formatMs(pathMs)}</dd></div>
      <div><dt>SVG traversal</dt><dd data-traversal>—</dd></div>
    </dl>`;
  const svg = card.querySelector("svg");
  const layer = svg.querySelector("g");
  const namespace = "http://www.w3.org/2000/svg";
  const domStarted = performance.now();
  for (const [index, value] of pathValues.entries()) {
    const node = document.createElementNS(namespace, "path");
    node.setAttribute("d", value);
    node.setAttribute("data-feature-index", String(index));
    node.setAttribute("data-geography-label", geographyLabel(features[index].properties));
    layer.append(node);
  }
  const domMs = performance.now() - domStarted;
  const traversalStarted = performance.now();
  for (const node of svg.querySelectorAll("path")) node.getTotalLength();
  const traversalMs = performance.now() - traversalStarted;
  card.querySelector("[data-traversal]").textContent = formatMs(traversalMs);

  const featureReadout = card.querySelector("[data-feature-readout]");
  svg.addEventListener("pointerover", (event) => {
    if (event.target instanceof SVGPathElement) {
      featureReadout.value = event.target.dataset.geographyLabel;
      featureReadout.textContent = featureReadout.value;
    }
  });
  svg.addEventListener("pointerleave", () => {
    featureReadout.value = "Hover a geography";
    featureReadout.textContent = featureReadout.value;
  });
  installZoom(card, svg, layer);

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
  const metrics = await fetch("./assets/metrics.json").then((response) => {
    if (!response.ok) throw new Error(`Metrics returned HTTP ${response.status}`);
    return response.json();
  });
  const metricById = new Map(metrics.candidates.map((item) => [item.label, item]));
  const maps = document.querySelector("#maps");
  const scopeLabel = metrics.scopeLabel
    || document.querySelector("h1")?.textContent?.replace(" geometry bake-off", "")
    || "the selected scope";
  const results = await Promise.all(
    candidates.map((candidate) => loadCandidate(
      candidate,
      metricById.get(candidate.id),
      scopeLabel,
    )),
  );
  for (const result of results) maps.append(result.card);

  const baseline = metricById.get("natural-earth-current");
  document.querySelector("#summary").innerHTML = `
    <div><strong>${metrics.rawSource.vertex_count.toLocaleString()}</strong><span>raw Overture vertices</span></div>
    <div><strong>${formatBytes(metrics.rawSource.geojsonBytes)}</strong><span>temporary raw GeoJSON</span></div>
    <div><strong>${metrics.rawSource.feature_count.toLocaleString()}</strong><span>Overture regions selected</span></div>
    <div><strong>${baseline.featureCount.toLocaleString()}</strong><span>current subdivisions rendered</span></div>`;
  window.geometryBakeoffResults = results.map((result) => result.browserMetric);
  document.body.dataset.benchmarkReady = "true";
  document.querySelector("#status").textContent =
    "Ready · geometry fetched, parsed, projected, inserted, and traversed in Chromium.";
}

main().catch((error) => {
  console.error(error);
  document.querySelector("#status").textContent = `Benchmark failed: ${error.message}`;
});
