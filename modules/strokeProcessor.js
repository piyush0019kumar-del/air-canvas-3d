/**
 * strokeProcessor.js
 * Processes raw 2D stroke data: smoothing, normalization, and JSON serialization.
 */

export class StrokeProcessor {
  /**
   * Apply a sliding window average to smooth out jitter in a stroke.
   * @param {Array<{x: number, y: number}>} points - Raw points
   * @param {number} windowSize - Number of neighbors to average (default 5)
   * @returns {Array<{x: number, y: number}>} Smoothed points
   */
  static smooth(points, windowSize = 5) {
    if (points.length < 2) return points;
    const half = Math.floor(windowSize / 2);
    const smoothed = [];

    for (let i = 0; i < points.length; i++) {
      let sumX = 0;
      let sumY = 0;
      let count = 0;
      for (let j = i - half; j <= i + half; j++) {
        if (j >= 0 && j < points.length) {
          sumX += points[j].x;
          sumY += points[j].y;
          count++;
        }
      }
      smoothed.push({ x: sumX / count, y: sumY / count });
    }
    return smoothed;
  }

  /**
   * Remove points that are too close together to reduce redundancy.
   * @param {Array<{x: number, y: number}>} points
   * @param {number} minDist - Minimum pixel distance between consecutive points (default 4)
   * @returns {Array<{x: number, y: number}>}
   */
  static decimate(points, minDist = 4) {
    if (points.length < 2) return points;
    const result = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const prev = result[result.length - 1];
      const dx = points[i].x - prev.x;
      const dy = points[i].y - prev.y;
      if (Math.sqrt(dx * dx + dy * dy) >= minDist) {
        result.push(points[i]);
      }
    }
    return result;
  }

  /**
   * Normalize coordinates into the [-1, 1] range for consistent 3D scaling.
   * Centers the drawing and scales uniformly so the largest dimension maps to [-1, 1].
   *
   * @param {Array<{x: number, y: number}>} points - Pixel-space points
   * @returns {Array<{x: number, y: number}>} Normalized points
   */
  static normalize(points) {
    if (points.length === 0) return [];

    // Find bounding box
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;

    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const rangeX = maxX - minX || 1;
    const rangeY = maxY - minY || 1;
    const scale = Math.max(rangeX, rangeY) / 2; // half-range for [-1, 1]

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    return points.map((p) => ({
      x: (p.x - centerX) / scale,
      y: -(p.y - centerY) / scale, // Flip Y axis: screen Y is down, 3D Y is up
    }));
  }

  /**
   * Process all strokes: smooth, decimate, then normalize across the combined point cloud.
   * Returns an object suitable for 3D conversion.
   *
   * @param {Array<Array<{x: number, y: number}>>} strokes - Raw strokes
   * @param {{ smoothWindow?: number, minDist?: number }} opts
   * @returns {{ strokes: Array<Array<{x: number, y: number}>>, allPoints: Array<{x: number, y: number}> }}
   */
  static process(strokes, opts = {}) {
    const { smoothWindow = 5, minDist = 3 } = opts;

    // 1. Smooth and decimate each stroke individually
    const processedStrokes = strokes
      .filter((s) => s.length >= 2)
      .map((stroke) => {
        let pts = StrokeProcessor.smooth(stroke, smoothWindow);
        pts = StrokeProcessor.decimate(pts, minDist);
        return pts;
      })
      .filter((s) => s.length >= 2);

    // 2. Collect all points for normalization
    const allRaw = processedStrokes.flat();

    // 3. Normalize entire point cloud together (consistent coordinate space)
    const allNormalized = StrokeProcessor.normalize(allRaw);

    // 4. Re-split back into per-stroke arrays
    const normalizedStrokes = [];
    let offset = 0;
    for (const stroke of processedStrokes) {
      normalizedStrokes.push(allNormalized.slice(offset, offset + stroke.length));
      offset += stroke.length;
    }

    return {
      strokes: normalizedStrokes,
      allPoints: allNormalized,
    };
  }

  /**
   * Serialize processed strokes to a JSON string.
   * @param {Array<Array<{x: number, y: number}>>} strokes
   * @param {object} meta - Optional metadata (e.g. timestamp, canvasSize)
   * @returns {string} JSON
   */
  static toJSON(strokes, meta = {}) {
    return JSON.stringify(
      {
        version: '1.0',
        timestamp: new Date().toISOString(),
        ...meta,
        strokes,
      },
      null,
      2
    );
  }

  /**
   * Trigger a browser download of the sketch JSON.
   * @param {Array<Array<{x: number, y: number}>>} strokes
   */
  static downloadJSON(strokes) {
    const json = StrokeProcessor.toJSON(strokes);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sketch_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
