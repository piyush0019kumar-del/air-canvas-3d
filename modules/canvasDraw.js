/**
 * canvasDraw.js
 * Handles the 2D overlay canvas that sits on top of the webcam feed.
 * Draws smooth stroke lines based on tracked fingertip positions.
 */

export class CanvasDrawer {
  /**
   * @param {HTMLCanvasElement} canvas - The drawing canvas element
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // All strokes: array of strokes, each stroke is an array of {x, y} pixel points
    this.strokes = [];
    // Current active stroke being drawn
    this.currentStroke = [];

    this.isDrawing = false;

    // Visual style
    this.strokeColor = '#00ff88';
    this.lineWidth = 4;
    this.shadowBlur = 8;

    // Max points per stroke to keep memory bounded
    this.maxPointsPerStroke = 2000;

    this._setupStyle();
  }

  /** Apply drawing style to canvas context. */
  _setupStyle() {
    this.ctx.strokeStyle = this.strokeColor;
    this.ctx.lineWidth = this.lineWidth;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.shadowColor = this.strokeColor;
    this.ctx.shadowBlur = this.shadowBlur;
  }

  /**
   * Begin a new stroke.
   * Should be called when the finger is first detected as raised.
   */
  startStroke() {
    if (this.isDrawing) return;
    this.isDrawing = true;
    this.currentStroke = [];
  }

  /**
   * End the current stroke and save it.
   * Should be called when the finger is lowered or drawing is stopped.
   */
  endStroke() {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    if (this.currentStroke.length > 1) {
      this.strokes.push([...this.currentStroke]);
    }
    this.currentStroke = [];
  }

  /**
   * Add a new point to the current stroke (in canvas pixel coordinates).
   * @param {number} x
   * @param {number} y
   */
  addPoint(x, y) {
    if (!this.isDrawing) return;
    if (this.currentStroke.length >= this.maxPointsPerStroke) return;
    this.currentStroke.push({ x, y });
  }

  /**
   * Clear all strokes and wipe the canvas.
   */
  clear() {
    this.strokes = [];
    this.currentStroke = [];
    this.isDrawing = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * Render all stored strokes + the current in-progress stroke each animation frame.
   * Call this inside requestAnimationFrame.
   */
  render() {
    // Clear previous frame drawing
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    this._setupStyle();

    // Draw all completed strokes
    for (const stroke of this.strokes) {
      this._drawStroke(stroke);
    }

    // Draw the current stroke being drawn
    if (this.currentStroke.length > 1) {
      this._drawStroke(this.currentStroke);
    }

    // Draw fingertip cursor indicator if drawing
    if (this._cursorPos) {
      this._drawCursor(this._cursorPos.x, this._cursorPos.y);
    }
  }

  /**
   * Draw a smooth stroke through an array of points using quadratic bezier curves.
   * @param {Array<{x: number, y: number}>} points
   */
  _drawStroke(points) {
    if (points.length < 2) return;

    this.ctx.beginPath();
    this.ctx.moveTo(points[0].x, points[0].y);

    if (points.length === 2) {
      this.ctx.lineTo(points[1].x, points[1].y);
    } else {
      // Smooth curve through midpoints
      for (let i = 1; i < points.length - 1; i++) {
        const midX = (points[i].x + points[i + 1].x) / 2;
        const midY = (points[i].y + points[i + 1].y) / 2;
        this.ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
      }
      // Last segment
      const last = points[points.length - 1];
      this.ctx.lineTo(last.x, last.y);
    }

    this.ctx.stroke();
  }

  /**
   * Draw a small pulsing circle at the fingertip position.
   * @param {number} x
   * @param {number} y
   */
  _drawCursor(x, y) {
    this.ctx.save();
    this.ctx.shadowBlur = 16;
    this.ctx.shadowColor = this.strokeColor;
    this.ctx.beginPath();
    this.ctx.arc(x, y, 8, 0, Math.PI * 2);
    this.ctx.strokeStyle = this.strokeColor;
    this.ctx.lineWidth = 2;
    this.ctx.stroke();
    this.ctx.restore();
  }

  /**
   * Update the visible cursor position (latest fingertip location).
   * @param {{ x: number, y: number }|null} pos  - null hides the cursor
   */
  setCursorPos(pos) {
    this._cursorPos = pos;
  }

  /**
   * Return all strokes as a flat array of {x, y} points (all strokes concatenated).
   * Suitable for passing to strokeProcessor.
   * @returns {Array<{x: number, y: number}>}
   */
  getAllPoints() {
    return this.strokes.flatMap((stroke) => stroke);
  }

  /**
   * Return the structured strokes array (array of arrays).
   * @returns {Array<Array<{x: number, y: number}>>}
   */
  getStrokes() {
    return this.strokes;
  }
}
