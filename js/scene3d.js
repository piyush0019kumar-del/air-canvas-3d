/**
 * scene3d.js
 * ─────────────────────────────────────────────────────────────────
 * Sets up and manages the Three.js 3-D scene:
 *   • PerspectiveCamera
 *   • WebGLRenderer (anti-alias, shadow maps)
 *   • Ambient + directional + point lighting
 *   • OrbitControls (damping enabled)
 *   • Mesh group for converted drawings
 *   • ResizeObserver to keep the viewport responsive
 *   • GLTFExporter for model download (Phase 9)
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter }  from 'three/addons/exporters/GLTFExporter.js';

export class Scene3D {
  constructor(canvasElement) {
    this.canvas   = canvasElement;
    this.scene    = null;
    this.camera   = null;
    this.renderer = null;
    this.controls = null;

    /** Group that holds all converted stroke meshes */
    this.meshGroup = null;

    this._rafId   = null;
    this._resizeObserver = null;
  }

  // ── Lifecycle ───────────────────────────────────────────────────

  init() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a1a);

    // Subtle grid for spatial reference
    const grid = new THREE.GridHelper(4, 24, 0x222233, 0x1a1a2e);
    grid.position.y = -1;
    this.scene.add(grid);

    // Camera
    this.camera = new THREE.PerspectiveCamera(55, w / Math.max(h, 1), 0.001, 100);
    this.camera.position.set(0, 0.3, 3);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas:    this.canvas,
      antialias: true,
      alpha:     false,
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight.position.set(5, 10, 7);
    dirLight.castShadow            = true;
    dirLight.shadow.mapSize.width  = 1024;
    dirLight.shadow.mapSize.height = 1024;
    this.scene.add(dirLight);

    const blue = new THREE.PointLight(0x4488ff, 0.9, 12);
    blue.position.set(-2, 2, 2);
    this.scene.add(blue);

    const purple = new THREE.PointLight(0xaa44ff, 0.5, 10);
    purple.position.set(2, -1, -2);
    this.scene.add(purple);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance   = 0.3;
    this.controls.maxDistance   = 25;

    // Group for converted drawings
    this.meshGroup = new THREE.Group();
    this.scene.add(this.meshGroup);

    this._setupResizeObserver();
    this._animate();
  }

  // ── Mesh management ─────────────────────────────────────────────

  addMesh(mesh) {
    if (mesh) this.meshGroup.add(mesh);
  }

  clearMeshes() {
    for (let i = this.meshGroup.children.length - 1; i >= 0; i--) {
      const child = this.meshGroup.children[i];
      child.geometry?.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material?.dispose();
      }
      this.meshGroup.remove(child);
    }
  }

  hasMeshes() {
    return this.meshGroup.children.length > 0;
  }

  // ── Export ──────────────────────────────────────────────────────

  /**
   * Export the mesh group as a GLTF JSON file.
   * @param {function} [onDone] – callback fired after download
   */
  exportGLTF(onDone) {
    const exporter = new GLTFExporter();
    exporter.parse(
      this.meshGroup,
      (gltf) => {
        const content = JSON.stringify(gltf);
        const blob    = new Blob([content], { type: 'application/json' });
        const url     = URL.createObjectURL(blob);
        const a       = document.createElement('a');
        a.href        = url;
        a.download    = `air-canvas-3d-${Date.now()}.gltf`;
        a.click();
        URL.revokeObjectURL(url);
        onDone?.();
      },
      (error) => console.error('[Scene3D] GLTF export error:', error),
      { binary: false },
    );
  }

  // ── Cleanup ─────────────────────────────────────────────────────

  destroy() {
    cancelAnimationFrame(this._rafId);
    this._resizeObserver?.disconnect();
    this.controls?.dispose();
    this.renderer?.dispose();
  }

  // ── Private ─────────────────────────────────────────────────────

  _animate() {
    this._rafId = requestAnimationFrame(() => this._animate());
    this.controls?.update();
    this.renderer?.render(this.scene, this.camera);
  }

  _setupResizeObserver() {
    this._resizeObserver = new ResizeObserver(() => {
      const el = this.canvas.parentElement;
      const w  = el.clientWidth;
      const h  = el.clientHeight;
      if (w === 0 || h === 0) return;

      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this._resizeObserver.observe(this.canvas.parentElement);
  }
}
