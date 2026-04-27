/**
 * handTracking.js
 * Manages MediaPipe Hands initialization, webcam feed, and index finger tip detection.
 */

export class HandTracker {
  /**
   * @param {HTMLVideoElement} videoEl  - The <video> element to stream webcam into
   * @param {function} onLandmarks     - Callback(landmarks) called each frame with hand landmarks
   */
  constructor(videoEl, onLandmarks) {
    this.video = videoEl;
    this.onLandmarks = onLandmarks;
    this.hands = null;
    this.camera = null;
    this.active = false;
  }

  /** Initialize MediaPipe Hands and start the webcam camera helper. */
  async init() {
    // Configure MediaPipe Hands
    this.hands = new Hands({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });

    this.hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5,
    });

    // Forward results to the provided callback
    this.hands.onResults((results) => {
      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        this.onLandmarks(results.multiHandLandmarks[0]);
      } else {
        this.onLandmarks(null);
      }
    });

    // Use MediaPipe Camera utility to drive frame delivery
    this.camera = new Camera(this.video, {
      onFrame: async () => {
        if (this.active) {
          await this.hands.send({ image: this.video });
        }
      },
      width: 640,
      height: 480,
    });

    await this.camera.start();
    this.active = true;
  }

  /** Stop processing frames (webcam stream stays alive for preview). */
  stop() {
    this.active = false;
  }

  /** Resume processing frames. */
  resume() {
    this.active = true;
  }

  /**
   * Extract the index finger tip (landmark 8) as normalized {x, y} coordinates.
   * MediaPipe returns values in [0, 1] relative to the frame dimensions.
   *
   * @param {Array} landmarks - Array of 21 MediaPipe landmark objects
   * @returns {{ x: number, y: number }}
   */
  static getIndexTip(landmarks) {
    if (!landmarks || landmarks.length < 9) return null;
    const tip = landmarks[8]; // INDEX_FINGER_TIP
    return { x: tip.x, y: tip.y };
  }

  /**
   * Determine whether the index finger is raised (extended) by comparing
   * the tip (landmark 8) to the PIP joint (landmark 6).
   * A finger is "raised" when the tip is higher on screen (smaller y) than the base joint.
   *
   * NOTE: This heuristic assumes the hand is held upright (fingers pointing up).
   * It may produce false positives if the hand is rotated more than ~45° from vertical.
   *
   * @param {Array} landmarks
   * @returns {boolean}
   */
  static isIndexFingerRaised(landmarks) {
    if (!landmarks || landmarks.length < 9) return false;
    const tip = landmarks[8];  // INDEX_FINGER_TIP
    const pip = landmarks[6];  // INDEX_FINGER_PIP
    return tip.y < pip.y;
  }
}
