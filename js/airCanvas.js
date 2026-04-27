/**
 * airCanvas.js
 * ─────────────────────────────────────────────────────────────────
 * Manages the transparent drawing canvas that sits above the webcam.
 * Strokes are stored as structured objects so they can be exported
 * and converted to 3D later.
 *
 * Coordinate system: raw pixel coords on the canvas element
 * (x already mirrored by the hand tracker to match the video display).
 */

// Maximum points kept per stroke before older points are discarded
// (Phase 8 optimisation – prevents unbounded memory growth)
const MAX_POINTS_PER_STROKE = 600;

export class AirCanvas {
  constructor(canvasElement) {
    this.canvas       = canvasElement;
    this.ctx          = canvasElement.getContext('2d');

    /** @type {Array<{color:string, size:number, points:Array<{x:number,y:number}>}>} */
    this.strokes      = [];
    this.currentStroke = null;
    this.lastPoint    = null;

    // Drawing state
    this.isActive = false;
    this.color    = '#00ff88';
    this.size     = 4;
  }

  // ── Configuration ───────────────────────────────────────────────

  setColor(color) { this.color = color; }
  setSize(size)   { this.size  = parseInt(size, 10); }

  /** Enable / disable drawing mode. Finishing current stroke on disable. */
  setActive(active) {
    this.isActive = active;
    if (!active) this._endStroke();
  }

  // ── Per-frame update ────────────────────────────────────────────

  /**
   * Called every frame by the main loop with the current fingertip position.
   * @param {number}  tipX
   * @param {number}  tipY
   * @param {boolean} isDrawing  – gesture is "draw" (index up, middle down)
   * @param {number}  cw         – canvas pixel width
   * @param {number}  ch         – canvas pixel height
   */
  update(tipX, tipY, isDrawing, cw, ch) {
    // Keep canvas dimensions in sync with the video resolution
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      // Preserve existing drawing content when resizing
      const saved = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
      this.canvas.width  = cw;
      this.canvas.height = ch;
      this.ctx.putImageData(saved, 0, 0);
    }

    if (!this.isActive) return;

    if (isDrawing) {
      this._addPoint(tipX, tipY);
    } else {
      this._endStroke();
    }
  }

  // ── Mutation ────────────────────────────────────────────────────

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.strokes       = [];
    this.currentStroke = null;
    this.lastPoint     = null;
  }

  undo() {
    if (this.strokes.length === 0) return;
    this.strokes.pop();
    this._redrawAll();
  }

  // ── Data access ─────────────────────────────────────────────────

  getAllStrokes() {
    const all = [...this.strokes];
    if (this.currentStroke?.points.length > 1) all.push(this.currentStroke);
    return all;
  }

  getStrokeCount() {
    return this.strokes.length + (this.currentStroke ? 1 : 0);
  }

  getPointCount() {
    const base = this.strokes.reduce((n, s) => n + s.points.length, 0);
    return base + (this.currentStroke?.points.length ?? 0);
  }

  // ── Private helpers ─────────────────────────────────────────────

  _addPoint(x, y) {
    if (!this.currentStroke) {
      this.currentStroke = { color: this.color, size: this.size, points: [] };
      this.lastPoint     = null;
    }

    // Throttle: skip if too close to the last point (reduces jitter)
    if (this.lastPoint) {
      const dx = x - this.lastPoint.x;
      const dy = y - this.lastPoint.y;
      if (dx * dx + dy * dy < 4) return; // < 2px euclidean
    }

    this.currentStroke.points.push({ x, y });

    // Enforce per-stroke point cap (Phase 8)
    if (this.currentStroke.points.length > MAX_POINTS_PER_STROKE) {
      this.currentStroke.points.shift();
    }

    // Incremental draw — only the new segment
    if (this.lastPoint) {
      this.ctx.beginPath();
      this.ctx.moveTo(this.lastPoint.x, this.lastPoint.y);
      this.ctx.lineTo(x, y);
      this.ctx.strokeStyle = this.color;
      this.ctx.lineWidth   = this.size;
      this.ctx.lineCap     = 'round';
      this.ctx.lineJoin    = 'round';
      this.ctx.stroke();
    }

    this.lastPoint = { x, y };
  }

  _endStroke() {
    if (this.currentStroke?.points.length > 1) {
      this.strokes.push(this.currentStroke);
    }
    this.currentStroke = null;
    this.lastPoint     = null;
  }

  /** Full redraw from stored strokes (used after undo). */
  _redrawAll() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (const stroke of this.strokes) {
      if (stroke.points.length < 2) continue;

      this.ctx.beginPath();
      this.ctx.strokeStyle = stroke.color;
      this.ctx.lineWidth   = stroke.size;
      this.ctx.lineCap     = 'round';
      this.ctx.lineJoin    = 'round';
      this.ctx.moveTo(stroke.points[0].x, stroke.points[0].y);

      for (let i = 1; i < stroke.points.length; i++) {
        this.ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      this.ctx.stroke();
    }
  }
}
