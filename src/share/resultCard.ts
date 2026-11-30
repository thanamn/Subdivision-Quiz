import { geoMercator, geoPath } from "d3-geo";
import type { SubdivisionFeature } from "../domain/types";
import { centralLongitude } from "../map/mapGeometry";

const WIDTH = 1200;
const HEIGHT = 675;

type ResultCardInput = {
  completed: number;
  elapsed: string;
  features: SubdivisionFeature[];
  hints: number;
  label: string;
  percent: number;
  quizMode: "type" | "find";
  total: number;
};

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function fitFont(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  start: number,
  min: number,
) {
  let size = start;
  while (size > min) {
    context.font = `700 ${size}px "Space Grotesk", system-ui, sans-serif`;
    if (context.measureText(text).width <= maxWidth) {
      return size;
    }
    size -= 2;
  }
  return min;
}

function drawMap(
  context: CanvasRenderingContext2D,
  features: SubdivisionFeature[],
) {
  const panel = { x: 548, y: 96, width: 596, height: 470 };
  context.save();
  roundedRect(context, panel.x, panel.y, panel.width, panel.height, 24);
  context.fillStyle = "#dcebed";
  context.fill();
  context.clip();

  if (features.length) {
    const projection = geoMercator();
    projection.rotate([-centralLongitude(features), 0]);
    projection.fitExtent(
      [
        [panel.x + 22, panel.y + 22],
        [panel.x + panel.width - 22, panel.y + panel.height - 22],
      ],
      { type: "FeatureCollection", features } as never,
    );
    const path = geoPath(projection, context);

    for (const feature of features) {
      if (!feature.geometry) {
        continue;
      }
      context.beginPath();
      path(feature);
      context.fillStyle = "#0b766e";
      context.fill();
      context.strokeStyle = "rgba(244, 246, 247, 0.75)";
      context.lineWidth = 0.7;
      context.stroke();
    }
  }

  context.restore();
}

export async function buildResultCard(input: ResultCardInput) {
  if (typeof document === "undefined") {
    return null;
  }

  await document.fonts?.ready;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }

  context.fillStyle = "#f4f6f7";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = "#0b766e";
  context.fillRect(0, 0, WIDTH, 10);

  drawMap(context, input.features);

  const left = 64;
  const textWidth = 430;
  context.fillStyle = "#0b766e";
  context.font = '700 15px "Space Grotesk", system-ui, sans-serif';
  context.letterSpacing = "2px";
  context.fillText("SUBDIVISION QUIZ", left, 132);
  context.letterSpacing = "0px";

  const labelSize = fitFont(context, input.label, textWidth, 54, 30);
  context.fillStyle = "#13282c";
  context.font = `700 ${labelSize}px "Space Grotesk", system-ui, sans-serif`;
  context.fillText(input.label, left, 196);

  context.fillStyle = "#5b6d71";
  context.font = '400 20px "Space Grotesk", system-ui, sans-serif';
  context.fillText(
    input.quizMode === "find"
      ? "Every subdivision found on the map."
      : "Every subdivision named.",
    left,
    232,
  );

  const stats = [
    [`${input.percent}%`, "complete"],
    [input.elapsed, "time"],
    [`${input.completed}/${input.total}`, "found"],
    [
      input.quizMode === "find" ? String(input.hints) : "Type",
      input.quizMode === "find" ? "hints" : "mode",
    ],
  ] as const;

  stats.forEach(([value, label], index) => {
    const x = left + (index % 2) * 218;
    const y = 292 + Math.floor(index / 2) * 112;
    roundedRect(context, x, y, 200, 92, 14);
    context.fillStyle = "#ffffff";
    context.fill();
    context.strokeStyle = "#ccd5d7";
    context.lineWidth = 1;
    context.stroke();

    context.fillStyle = "#13282c";
    context.font = '700 32px "Space Grotesk", system-ui, sans-serif';
    context.fillText(value, x + 18, y + 46);
    context.fillStyle = "#5b6d71";
    context.font = '600 13px "Space Grotesk", system-ui, sans-serif';
    context.letterSpacing = "1px";
    context.fillText(label.toUpperCase(), x + 18, y + 70);
    context.letterSpacing = "0px";
  });

  context.fillStyle = "#5b6d71";
  context.font = '500 15px "Space Grotesk", system-ui, sans-serif';
  context.fillText("thanamn.github.io/Subdivision-Quiz", left, 604);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((value) => resolve(value), "image/png");
  });
  return blob;
}

export async function shareResultImage(input: ResultCardInput) {
  const blob = await buildResultCard(input);
  if (!blob) {
    return "unavailable" as const;
  }

  const file = new File([blob], "subdivision-quiz.png", { type: "image/png" });
  const shareData = {
    files: [file],
    title: "Subdivision Quiz",
    text: `${input.label}: ${input.percent}% complete`,
  };

  if (navigator.canShare?.(shareData)) {
    await navigator.share(shareData);
    return "shared" as const;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "subdivision-quiz.png";
  link.click();
  URL.revokeObjectURL(url);
  return "downloaded" as const;
}
