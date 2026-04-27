/**
 * converter.js
 * ─────────────────────────────────────────────────────────────────
 * Converts 2-D stroke data (pixel coordinates) into Three.js meshes.
 *
 * Pipeline per stroke:
 *   1. Downsample  – keep ≤200 representative points
 *   2. Smooth      – Chaikin corner-cutting (3 passes)
 *   3. Normalize   – map pixels → [-1, 1] with Y flipped
 *   4. Lift to 3D  – z = 0 for all points
 *   5. CatmullRomCurve3 – smooth spline through the 3D points
 *   6. TubeGeometry – extrude the curve into a solid tube mesh
 */

import * as THREE from 'three';
import { downsamplePoints, smoothPoints, normalizePoints } from './strokeData.js';

// ── Public API ──────────────────────────────────────────────────

/**
 * Convert all strokes to Three.js meshes.
 *
 * @param {Array<object>} strokes       – from AirCanvas.getAllStrokes()
 * @param {number}        canvasWidth
 * @param {number}        canvasHeight
 * @param {number}        tubeRadius    – 3D tube thickness (world units)
 * @returns {Array<THREE.Mesh>}
 */
export function convertStrokesTo3D(strokes, canvasWidth, canvasHeight, tubeRadius = 0.025) {
  return strokes
    .map((stroke) => _strokeToMesh(stroke, canvasWidth, canvasHeight, tubeRadius))
    .filter(Boolean);
}

// ── Private ─────────────────────────────────────────────────────

function _strokeToMesh(stroke, cw, ch, tubeRadius) {
  if (stroke.points.length < 2) return null;

  // 1 & 2 – downsample then smooth
  let pts = downsamplePoints(stroke.points, 200);
  pts     = smoothPoints(pts, 3);
  if (pts.length < 2) return null;

  // 3 – normalize to [-1, 1]
  const norm = normalizePoints(pts, cw, ch);

  // 4 – lift to 3-D (z = 0)
  const vec3pts = norm.map(({ x, y }) => new THREE.Vector3(x, y, 0));

  // 5 – smooth spline
  const curve    = new THREE.CatmullRomCurve3(vec3pts, false, 'catmullrom', 0.5);
  const segments = Math.max(vec3pts.length * 3, 48);

  // 6 – tube mesh
  const geometry = new THREE.TubeGeometry(curve, segments, tubeRadius, 8, false);

  const baseColor = new THREE.Color(stroke.color ?? '#00ff88');
  const material  = new THREE.MeshStandardMaterial({
    color:            baseColor,
    roughness:        0.3,
    metalness:        0.5,
    emissive:         baseColor,
    emissiveIntensity: 0.18,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow    = true;
  mesh.receiveShadow = true;
  return mesh;
}
