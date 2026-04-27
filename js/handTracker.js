/**
 * handTracker.js
 * ─────────────────────────────────────────────────────────────────
 * Wraps MediaPipe Hands + Camera utility.
 * Detects the index-finger tip (landmark 8) and determines whether
 * the user is in "drawing" mode (index up, middle down).
 *
 * Relies on the following globals loaded by CDN <script> tags:
 *   Hands, Camera, drawConnectors, drawLandmarks, HAND_CONNECTIONS
 */

export class HandTracker {
  /**
   * @param {object} opts
   * @param {HTMLVideoElement}  opts.videoElement
   * @param {HTMLCanvasElement} opts.handCanvas   – overlay for landmarks
   * @param {function}          opts.onResults    – called each frame
   */
  constructor({ videoElement, handCanvas, onResults }) {
    this.video      = videoElement;
    this.handCanvas = handCanvas;
    this.handCtx    = handCanvas.getContext('2d');
    this.onResults  = onResults;
    this.hands      = null;
    this.camera     = null;
    this.isRunning  = false;
  }

  // ── Public API ─────────────────────────────────────────────────

  async start() {
    await this._initMediaPipe();
    await this.camera.start();
    this.isRunning = true;
  }

  stop() {
    this.camera?.stop();
    this.isRunning = false;
  }

  // ── Private ────────────────────────────────────────────────────

  async _initMediaPipe() {
    /* global Hands, Camera */
    this.hands = new Hands({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });

    this.hands.setOptions({
      maxNumHands:            1,
      modelComplexity:        1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence:  0.5,
    });

    this.hands.onResults((res) => this._onFrame(res));

    this.camera = new Camera(this.video, {
      onFrame: async () => {
        if (this.hands) await this.hands.send({ image: this.video });
      },
      width:  640,
      height: 480,
    });
  }

  _onFrame(results) {
    // Sync canvas pixel dimensions to actual video resolution
    const vw = this.video.videoWidth  || 640;
    const vh = this.video.videoHeight || 480;
    if (this.handCanvas.width !== vw || this.handCanvas.height !== vh) {
      this.handCanvas.width  = vw;
      this.handCanvas.height = vh;
    }

    this.handCtx.clearRect(0, 0, vw, vh);

    if (!results.multiHandLandmarks?.length) {
      this.onResults(null);
      return;
    }

    /* global drawConnectors, drawLandmarks, HAND_CONNECTIONS */
    const landmarks = results.multiHandLandmarks[0];

    // Draw skeleton (mirrored x so it aligns with the CSS-flipped video)
    this.handCtx.save();
    this.handCtx.translate(vw, 0);
    this.handCtx.scale(-1, 1);

    drawConnectors(this.handCtx, landmarks, HAND_CONNECTIONS, {
      color: 'rgba(0,255,136,0.5)',
      lineWidth: 2,
    });
    drawLandmarks(this.handCtx, landmarks, {
      color: 'rgba(255,255,255,0.7)',
      lineWidth: 1,
      radius: 3,
    });

    // Highlight index fingertip (landmark 8)
    const tip   = landmarks[8];
    const rawTX = tip.x * vw;
    const rawTY = tip.y * vh;

    this.handCtx.beginPath();
    this.handCtx.arc(rawTX, rawTY, 9, 0, Math.PI * 2);
    this.handCtx.fillStyle   = 'rgba(255,80,80,0.9)';
    this.handCtx.fill();
    this.handCtx.strokeStyle = '#fff';
    this.handCtx.lineWidth   = 2;
    this.handCtx.stroke();

    this.handCtx.restore();

    // Mirror x for canvas coordinates (matches CSS-mirrored video display)
    const tipX = (1 - tip.x) * vw;
    const tipY = rawTY;

    const isIndexUp  = this._fingerUp(landmarks, 8, 6);
    const isMiddleUp = this._fingerUp(landmarks, 12, 10);

    this.onResults({
      landmarks,
      tipX,
      tipY,
      isIndexUp,
      isMiddleUp,
      // Drawing gesture: index finger up, middle finger curled
      isDrawing:    isIndexUp && !isMiddleUp,
      canvasWidth:  vw,
      canvasHeight: vh,
    });
  }

  /**
   * Returns true if the finger tip (tipIdx) is above its PIP joint (pipIdx).
   * In MediaPipe's normalised coordinates y=0 is the top, so a lower y value
   * means the point is higher on screen → finger is extended.
   */
  _fingerUp(landmarks, tipIdx, pipIdx) {
    return landmarks[tipIdx].y < landmarks[pipIdx].y;
  }
}
