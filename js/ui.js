/**
 * ui.js
 * ─────────────────────────────────────────────────────────────────
 * Encapsulates all UI state management:
 *   • Button enable/disable
 *   • Status badge and gesture indicator
 *   • Live stroke counter
 *   • Input helpers (colour, size, tube-radius)
 *   • Toast notification system
 */

export class UI {
  constructor() {
    // ── Buttons ──────────────────────────────────────────────────
    this.btnStart      = document.getElementById('btn-start');
    this.btnStop       = document.getElementById('btn-stop');
    this.btnClear      = document.getElementById('btn-clear');
    this.btnUndo       = document.getElementById('btn-undo');
    this.btnSave       = document.getElementById('btn-save');
    this.btnConvert    = document.getElementById('btn-convert');
    this.btnExportGLTF = document.getElementById('btn-export-gltf');
    this.btnClear3D    = document.getElementById('btn-clear-3d');

    // ── Inputs ───────────────────────────────────────────────────
    this.colorPicker     = document.getElementById('color-picker');
    this.strokeSizeInput = document.getElementById('stroke-size');
    this.sizeValueLabel  = document.getElementById('size-value');
    this.tubeRadiusInput = document.getElementById('tube-radius');
    this.tubeRadiusLabel = document.getElementById('tube-radius-value');

    // ── Status / info ────────────────────────────────────────────
    this.statusDot       = document.getElementById('status-dot');
    this.statusText      = document.getElementById('status-text');
    this.fingerIndicator = document.getElementById('finger-indicator');
    this.strokeCount     = document.getElementById('stroke-count');
    this.pointCount      = document.getElementById('point-count');
    this.drawStatus      = document.getElementById('draw-status');
    this.viewerHint      = document.getElementById('viewer-hint');
    this.toastContainer  = document.getElementById('toast-container');

    this._bindInputDisplays();
  }

  // ── Drawing mode ────────────────────────────────────────────────

  setDrawingMode(active) {
    this._setDisabled(this.btnStart, active);
    this._setDisabled(this.btnStop,  !active);
    this.setStatus(active ? 'Drawing ON' : 'Drawing paused', active ? 'drawing' : 'ready');
  }

  // ── Status badge ────────────────────────────────────────────────

  /**
   * @param {string} text
   * @param {'idle'|'ready'|'drawing'|'loading'|'error'} type
   */
  setStatus(text, type = 'idle') {
    if (this.statusText) this.statusText.textContent = text;
    if (this.statusDot) {
      this.statusDot.className = `status-dot status-${type}`;
    }
  }

  // ── Gesture indicator ───────────────────────────────────────────

  /**
   * @param {boolean} isDrawing    – current frame drawing gesture
   * @param {boolean} handPresent  – hand detected at all
   */
  setGestureState(isDrawing, handPresent) {
    if (!this.fingerIndicator) return;

    if (!handPresent) {
      this.fingerIndicator.textContent = '🤚';
      this.fingerIndicator.className   = 'finger-indicator';
    } else if (isDrawing) {
      this.fingerIndicator.textContent = '☝️';
      this.fingerIndicator.className   = 'finger-indicator drawing';
    } else {
      this.fingerIndicator.textContent = '✊';
      this.fingerIndicator.className   = 'finger-indicator';
    }

    if (this.drawStatus) {
      this.drawStatus.textContent = isDrawing
        ? '✏️ Drawing…'
        : '☝️ Raise index finger to draw';
    }
  }

  // ── Stroke stats ────────────────────────────────────────────────

  updateCounts(strokes, points) {
    if (this.strokeCount) this.strokeCount.textContent = strokes;
    if (this.pointCount)  this.pointCount.textContent  = points;
  }

  // ── 3D panel state ──────────────────────────────────────────────

  set3DReady(hasContent) {
    this._setDisabled(this.btnExportGLTF, !hasContent);
    this._setDisabled(this.btnClear3D,    !hasContent);
    if (this.viewerHint) {
      this.viewerHint.style.display = hasContent ? 'none' : 'flex';
    }
  }

  // ── Input helpers ───────────────────────────────────────────────

  getColor()      { return this.colorPicker?.value  ?? '#00ff88'; }
  getStrokeSize() { return parseInt(this.strokeSizeInput?.value ?? '4', 10); }

  /** Map slider [1..30] → world-unit radius */
  getTubeRadius() {
    const v = parseInt(this.tubeRadiusInput?.value ?? '5', 10);
    return v / 200;
  }

  // ── Toast notifications ─────────────────────────────────────────

  /**
   * @param {string} message
   * @param {'info'|'success'|'warning'|'error'} type
   * @param {number} duration  – ms before auto-dismiss
   */
  toast(message, type = 'info', duration = 3000) {
    if (!this.toastContainer) return;

    const el       = document.createElement('div');
    el.className   = `toast toast-${type}`;
    el.textContent = message;
    this.toastContainer.appendChild(el);

    // Trigger CSS transition on next frame
    requestAnimationFrame(() => el.classList.add('toast-visible'));

    setTimeout(() => {
      el.classList.remove('toast-visible');
      setTimeout(() => el.remove(), 320);
    }, duration);
  }

  // ── Private ─────────────────────────────────────────────────────

  _setDisabled(el, disabled) {
    if (el) el.disabled = disabled;
  }

  _bindInputDisplays() {
    // Show live stroke-size value
    this.strokeSizeInput?.addEventListener('input', (e) => {
      if (this.sizeValueLabel) this.sizeValueLabel.textContent = e.target.value;
    });

    // Show live tube-radius value
    this.tubeRadiusInput?.addEventListener('input', (e) => {
      const radius = parseInt(e.target.value, 10) / 200;
      if (this.tubeRadiusLabel) this.tubeRadiusLabel.textContent = radius.toFixed(3);
    });
  }
}
