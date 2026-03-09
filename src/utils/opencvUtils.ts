// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore – @techstark/opencv-js ships its own typings
import cv from "@techstark/opencv-js";

// ---------------------------------------------------------------------------
// Initialisation – OpenCV WASM needs to load before any Mat operations
// ---------------------------------------------------------------------------
const cvReady: Promise<void> = new Promise((resolve) => {
  if (typeof cv !== "undefined" && cv.Mat) {
    resolve();
  } else {
    (cv as any)["onRuntimeInitialized"] = resolve;
  }
});

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type Pt = { x: number; y: number };
type Quad = { pts: Pt[]; area: number };

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export async function detectAndCropPhotos(
  imageElement: HTMLImageElement,
): Promise<HTMLCanvasElement[]> {
  await cvReady;

  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = imageElement.naturalWidth;
  srcCanvas.height = imageElement.naturalHeight;
  srcCanvas.getContext("2d")!.drawImage(imageElement, 0, 0);

  const src = cv.imread(srcCanvas);
  const gray = new cv.Mat();
  const blurred = new cv.Mat();
  const edges = new cv.Mat();
  const dilated = new cv.Mat();
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();

  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blurred, new cv.Size(5, 5), 0);
    cv.Canny(blurred, edges, 30, 90);

    const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
    cv.dilate(edges, dilated, kernel);
    kernel.delete();

    cv.findContours(
      dilated,
      contours,
      hierarchy,
      cv.RETR_LIST,
      cv.CHAIN_APPROX_SIMPLE,
    );

    const totalArea = src.rows * src.cols;
    const MIN_AREA = totalArea * 0.01;
    const MAX_AREA = totalArea * 0.92;

    const quads: Quad[] = [];

    for (let i = 0; i < contours.size(); i++) {
      const cnt = contours.get(i);
      const peri = cv.arcLength(cnt, true);
      const approx = new cv.Mat();
      cv.approxPolyDP(cnt, approx, 0.02 * peri, true);

      if (approx.rows === 4) {
        const area = Math.abs(cv.contourArea(approx));
        if (area >= MIN_AREA && area <= MAX_AREA) {
          const pts: Pt[] = Array.from({ length: 4 }, (_, j) => ({
            x: approx.data32S[j * 2],
            y: approx.data32S[j * 2 + 1],
          }));
          if (hasRightAngles(pts)) {
            quads.push({ pts, area });
          }
        }
      }

      approx.delete();
      cnt.delete();
    }

    quads.sort((a, b) => b.area - a.area);
    const finalQuads = deduplicateQuads(quads).slice(0, 4);

    if (finalQuads.length > 0) {
      return finalQuads.map(({ pts }) =>
        perspectiveWarp(src, sortCorners(pts)),
      );
    }

    return adaptiveFallback(src, gray, MIN_AREA, MAX_AREA);
  } finally {
    src.delete();
    gray.delete();
    blurred.delete();
    edges.delete();
    dilated.delete();
    contours.delete();
    hierarchy.delete();
  }
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

function hasRightAngles(pts: Pt[]): boolean {
  for (let i = 0; i < 4; i++) {
    const a = pts[(i + 3) % 4];
    const b = pts[i];
    const c = pts[(i + 1) % 4];
    const v1x = a.x - b.x, v1y = a.y - b.y;
    const v2x = c.x - b.x, v2y = c.y - b.y;
    const dot = v1x * v2x + v1y * v2y;
    const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
    if (mag === 0) continue;
    const angle = Math.acos(Math.max(-1, Math.min(1, dot / mag))) * (180 / Math.PI);
    if (angle < 50 || angle > 130) return false;
  }
  return true;
}

function sortCorners(pts: Pt[]): [Pt, Pt, Pt, Pt] {
  const tl = pts.reduce((a, b) => (a.x + a.y < b.x + b.y ? a : b));
  const br = pts.reduce((a, b) => (a.x + a.y > b.x + b.y ? a : b));
  const tr = pts.reduce((a, b) => (a.x - a.y < b.x - b.y ? a : b));
  const bl = pts.reduce((a, b) => (a.x - a.y > b.x - b.y ? a : b));
  return [tl, tr, br, bl];
}

function deduplicateQuads(quads: Quad[]): Quad[] {
  const result: Quad[] = [];
  for (const quad of quads) {
    const cx = quad.pts.reduce((s, p) => s + p.x, 0) / 4;
    const cy = quad.pts.reduce((s, p) => s + p.y, 0) / 4;
    const r = Math.sqrt(quad.area) * 0.35;
    const overlaps = result.some((q) => {
      const qcx = q.pts.reduce((s, p) => s + p.x, 0) / 4;
      const qcy = q.pts.reduce((s, p) => s + p.y, 0) / 4;
      return Math.hypot(cx - qcx, cy - qcy) < r;
    });
    if (!overlaps) result.push(quad);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Perspective warp – forces corners to exact 90 degrees
// ---------------------------------------------------------------------------
function perspectiveWarp(src: any, corners: [Pt, Pt, Pt, Pt]): HTMLCanvasElement {
  const [tl, tr, br, bl] = corners;

  const outW = Math.round(
    Math.max(
      Math.hypot(tr.x - tl.x, tr.y - tl.y),
      Math.hypot(br.x - bl.x, br.y - bl.y),
    ),
  );
  const outH = Math.round(
    Math.max(
      Math.hypot(bl.x - tl.x, bl.y - tl.y),
      Math.hypot(br.x - tr.x, br.y - tr.y),
    ),
  );

  const srcPts = cv.matFromArray(4, 1, cv.CV_32FC2, [
    tl.x, tl.y,
    tr.x, tr.y,
    br.x, br.y,
    bl.x, bl.y,
  ]);
  const dstPts = cv.matFromArray(4, 1, cv.CV_32FC2, [
    0, 0,
    outW, 0,
    outW, outH,
    0, outH,
  ]);

  const M = cv.getPerspectiveTransform(srcPts, dstPts);
  const dst = new cv.Mat();
  cv.warpPerspective(src, dst, M, new cv.Size(outW, outH));

  const outCanvas = document.createElement("canvas");
  cv.imshow(outCanvas, dst);

  srcPts.delete();
  dstPts.delete();
  M.delete();
  dst.delete();

  return outCanvas;
}

// ---------------------------------------------------------------------------
// Fallback: adaptive threshold + minAreaRect
// ---------------------------------------------------------------------------
function adaptiveFallback(
  src: any,
  gray: any,
  minArea: number,
  maxArea: number,
): HTMLCanvasElement[] {
  const thresh = new cv.Mat();
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();

  try {
    cv.adaptiveThreshold(
      gray, thresh, 255,
      cv.ADAPTIVE_THRESH_GAUSSIAN_C,
      cv.THRESH_BINARY_INV,
      11, 2,
    );

    const kernel = cv.Mat.ones(7, 7, cv.CV_8U);
    cv.morphologyEx(thresh, thresh, cv.MORPH_CLOSE, kernel);
    cv.morphologyEx(thresh, thresh, cv.MORPH_OPEN, kernel);
    kernel.delete();

    cv.findContours(
      thresh, contours, hierarchy,
      cv.RETR_EXTERNAL,
      cv.CHAIN_APPROX_SIMPLE,
    );

    const quads: Quad[] = [];

    for (let i = 0; i < contours.size(); i++) {
      const cnt = contours.get(i);
      const area = cv.contourArea(cnt);

      if (area >= minArea && area <= maxArea) {
        const rect = cv.minAreaRect(cnt);
        const pts = rotatedRectToPoints(rect);
        quads.push({ pts, area });
      }
      cnt.delete();
    }

    quads.sort((a, b) => b.area - a.area);
    return deduplicateQuads(quads)
      .slice(0, 4)
      .map(({ pts }) => perspectiveWarp(src, sortCorners(pts)));
  } finally {
    thresh.delete();
    contours.delete();
    hierarchy.delete();
  }
}

function rotatedRectToPoints(rect: {
  center: Pt;
  size: { width: number; height: number };
  angle: number;
}): Pt[] {
  const { center, size, angle } = rect;
  const hw = size.width / 2;
  const hh = size.height / 2;
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [
    { x: center.x - hw * cos + hh * sin, y: center.y - hw * sin - hh * cos },
    { x: center.x + hw * cos + hh * sin, y: center.y + hw * sin - hh * cos },
    { x: center.x + hw * cos - hh * sin, y: center.y + hw * sin + hh * cos },
    { x: center.x - hw * cos - hh * sin, y: center.y - hw * sin + hh * cos },
  ];
}
