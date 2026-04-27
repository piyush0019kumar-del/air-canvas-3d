/**
 * main.js
 * ─────────────────────────────────────────────────────────────────
 * Application entry point (ES module, loaded with type="module").
 * Wires together: HandTracker · AirCanvas · Scene3D · converter · UI
 *
 * Execution order:
 *   1. Instantiate all modules
 *   2. Register UI event listeners
 *   3. Start the hand-tracker (requests camera, loads MediaPipe WASM)
 */

import { HandTracker }          from './handTracker.js';
import { AirCanvas }            from './airCanvas.js';
import { exportToJSON }         from './strokeData.js';
import { Scene3D }              from './scene3d.js';
import { convertStrokesTo3D }   from './converter.js';
import { UI }                   from './ui.js';

// ── DOM references ──────────────────────────────────────────────
const video      = /** @type {HTMLVideoElement}  */ (document.getElementById('webcam'));
const handCanvas = /** @type {HTMLCanvasElement} */ (document.getElementById('hand-canvas'));
const drawCanvas = /** @type {HTMLCanvasElement} */ (document.getElementById('draw-canvas'));
const threeCanvas= /** @type {HTMLCanvasElement} */ (document.getElementById('three-canvas'));

// ── Module instances ────────────────────────────────────────────
const ui        = new UI();
const airCanvas = new AirCanvas(drawCanvas);
const scene3d   = new Scene3D(threeCanvas);

/** @type {HandTracker|null} */
let handTracker = null;
let drawingModeActive = false;

// ── Initialisation ──────────────────────────────────────────────

async function init() {
  ui.setStatus('Starting camera…', 'loading');

  // Initialise Three.js scene immediately (non-blocking)
  scene3d.init();
  ui.set3DReady(false);

  // Initialise hand tracker (loads MediaPipe WASM — takes a moment)
  handTracker = new HandTracker({
    videoElement: video,
    handCanvas,
    onResults: onHandResults,
  });

  try {
    await handTracker.start();
    ui.setStatus('Camera ready', 'ready');
    ui.toast('✅ Camera started. Click ▶ Start Drawing to begin!', 'success');
  } catch (err) {
    ui.setStatus('Camera error', 'error');
    ui.toast(`❌ Camera failed: ${err.message}`, 'error');
    console.error('[main] HandTracker start error:', err);
  }
}

// ── Hand tracking callback (called every video frame) ──────────

/**
 * @param {{
 *   tipX:number, tipY:number,
 *   isDrawing:boolean, isIndexUp:boolean,
 *   canvasWidth:number, canvasHeight:number
 * }|null} data
 */
function onHandResults(data) {
  if (!data) {
    ui.setGestureState(false, false);
    // Still call update so the canvas stays synced when no hand is present
    airCanvas.update(0, 0, false, drawCanvas.width || 640, drawCanvas.height || 480);
    return;
  }

  const { tipX, tipY, isDrawing, canvasWidth, canvasHeight } = data;
  const shouldDraw = isDrawing && drawingModeActive;

  ui.setGestureState(shouldDraw, true);
  airCanvas.update(tipX, tipY, shouldDraw, canvasWidth, canvasHeight);
  ui.updateCounts(airCanvas.getStrokeCount(), airCanvas.getPointCount());
}

// ── UI event listeners ──────────────────────────────────────────

// ▶ Start Drawing
document.getElementById('btn-start')?.addEventListener('click', () => {
  drawingModeActive = true;
  airCanvas.setActive(true);
  ui.setDrawingMode(true);
  ui.toast('✏️ Drawing mode ON — raise your index finger to draw!', 'info');
});

// ⏹ Stop Drawing
document.getElementById('btn-stop')?.addEventListener('click', () => {
  drawingModeActive = false;
  airCanvas.setActive(false);
  ui.setDrawingMode(false);
  ui.toast('⏹ Drawing stopped.', 'info');
});

// 🗑 Clear Canvas
document.getElementById('btn-clear')?.addEventListener('click', () => {
  airCanvas.clear();
  ui.updateCounts(0, 0);
  ui.toast('🗑 Canvas cleared.', 'info');
});

// ↩ Undo last stroke
document.getElementById('btn-undo')?.addEventListener('click', () => {
  airCanvas.undo();
  ui.updateCounts(airCanvas.getStrokeCount(), airCanvas.getPointCount());
  ui.toast('↩ Last stroke undone.', 'info');
});

// 🎨 Colour picker
document.getElementById('color-picker')?.addEventListener('input', (e) => {
  airCanvas.setColor(/** @type {HTMLInputElement} */ (e.target).value);
});

// ✏️ Stroke size
document.getElementById('stroke-size')?.addEventListener('input', (e) => {
  airCanvas.setSize(/** @type {HTMLInputElement} */ (e.target).value);
});

// 💾 Save Sketch → JSON
document.getElementById('btn-save')?.addEventListener('click', () => {
  const strokes = airCanvas.getAllStrokes();
  if (strokes.length === 0) {
    ui.toast('⚠️ Nothing to save — draw something first!', 'warning');
    return;
  }
  exportToJSON(strokes, drawCanvas.width || 640, drawCanvas.height || 480);
  ui.toast('💾 Sketch exported as JSON!', 'success');
});

// 🔮 Convert to 3D
document.getElementById('btn-convert')?.addEventListener('click', () => {
  _runConversion();
});

// Tube-radius slider → live re-conversion
document.getElementById('tube-radius')?.addEventListener('input', () => {
  if (airCanvas.getAllStrokes().length > 0) _runConversion(/* silent */ true);
});

// 📦 Export GLTF
document.getElementById('btn-export-gltf')?.addEventListener('click', () => {
  scene3d.exportGLTF(() => {
    ui.toast('📦 3D model exported as GLTF!', 'success');
  });
});

// 🗑 Clear 3D scene
document.getElementById('btn-clear-3d')?.addEventListener('click', () => {
  scene3d.clearMeshes();
  ui.set3DReady(false);
  ui.toast('🗑 3D scene cleared.', 'info');
});

// ── Helpers ─────────────────────────────────────────────────────

/**
 * Convert current strokes to 3D and update the scene.
 * @param {boolean} [silent]  – suppress toast when called from slider
 */
function _runConversion(silent = false) {
  const strokes = airCanvas.getAllStrokes();
  if (strokes.length === 0) {
    if (!silent) ui.toast('⚠️ Nothing to convert — draw something first!', 'warning');
    return;
  }

  const tubeRadius = ui.getTubeRadius();
  const cw = drawCanvas.width  || 640;
  const ch = drawCanvas.height || 480;

  scene3d.clearMeshes();
  const meshes = convertStrokesTo3D(strokes, cw, ch, tubeRadius);
  meshes.forEach((m) => scene3d.addMesh(m));

  ui.set3DReady(meshes.length > 0);

  if (!silent) {
    ui.toast(`🔮 Converted ${meshes.length} stroke(s) to 3D!`, 'success');
  }
}

// ── Boot ────────────────────────────────────────────────────────
init();
