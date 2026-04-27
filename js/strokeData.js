/**
 * strokeData.js
 * ─────────────────────────────────────────────────────────────────
 * Pure utility functions for stroke processing and export.
 * No DOM dependencies — easily unit-testable.
 */

// ── Point smoothing ─────────────────────────────────────────────

/**
 * Smooth an array of 2-D points using Chaikin's corner-cutting algorithm.
 * Reduces jaggedness without changing the overall shape.
 *
 * @param {Array<{x,y}>} points
 * @param {number}       iterations  – more iterations = smoother (default 2)
 * @returns {Array<{x,y}>}
 */
export function smoothPoints(points, iterations = 2) {
  if (points.length < 3) return points;

  let pts = points;
  for (let iter = 0; iter < iterations; iter++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      out.push(
        { x: 0.75 * p0.x + 0.25 * p1.x, y: 0.75 * p0.y + 0.25 * p1.y },
        { x: 0.25 * p0.x + 0.75 * p1.x, y: 0.25 * p0.y + 0.75 * p1.y },
      );
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

// ── Point downsampling ──────────────────────────────────────────

/**
 * Reduce a point array to at most maxPoints entries using uniform stride.
 * Always keeps the first and last point.
 *
 * @param {Array<{x,y}>} points
 * @param {number}       maxPoints
 * @returns {Array<{x,y}>}
 */
export function downsamplePoints(points, maxPoints = 300) {
  if (points.length <= maxPoints) return points;

  const result = [];
  const step   = (points.length - 1) / (maxPoints - 1);

  for (let i = 0; i < maxPoints; i++) {
    result.push(points[Math.round(i * step)]);
  }
  return result;
}

// ── Coordinate normalization ────────────────────────────────────

/**
 * Normalize pixel coordinates to the range [-1, 1] for both axes.
 * Y is flipped so that "up" on the canvas maps to positive Y in 3-D space.
 *
 * @param {Array<{x,y}>} points
 * @param {number}       canvasWidth
 * @param {number}       canvasHeight
 * @returns {Array<{x,y}>}
 */
export function normalizePoints(points, canvasWidth, canvasHeight) {
  return points.map(({ x, y }) => ({
    x:  (x / canvasWidth)  * 2 - 1,
    y: -((y / canvasHeight) * 2 - 1),  // flip Y
  }));
}

// ── JSON export ──────────────────────────────────────────────────

/**
 * Process all strokes and trigger a JSON file download in the browser.
 *
 * @param {Array<object>} strokes       – raw strokes from AirCanvas
 * @param {number}        canvasWidth
 * @param {number}        canvasHeight
 * @returns {object}                    – the exported data object
 */
export function exportToJSON(strokes, canvasWidth, canvasHeight) {
  const processedStrokes = strokes.map((stroke) => {
    const pts = smoothPoints(downsamplePoints(stroke.points, 300), 2);
    return {
      color:            stroke.color,
      size:             stroke.size,
      pointCount:       pts.length,
      points:           pts,
      normalizedPoints: normalizePoints(pts, canvasWidth, canvasHeight),
    };
  });

  const payload = {
    version:     '1.0',
    timestamp:   new Date().toISOString(),
    canvasWidth,
    canvasHeight,
    strokeCount: processedStrokes.length,
    strokes:     processedStrokes,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `air-sketch-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);

  return payload;
}
