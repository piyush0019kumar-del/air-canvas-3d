/**
 * threeRenderer.js
 * Three.js 3D scene for rendering air-canvas strokes as 3D tube geometry.
 * Provides OrbitControls for interactive exploration and GLTF export capability.
 */

export class ThreeRenderer {
  /**
   * @param {HTMLElement} container - DOM element to mount the Three.js canvas into
   */
  constructor(container) {
    this.container = container;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.strokeMeshes = []; // Track all stroke meshes for clearing
    this.animationId = null;
    this._initialized = false;
  }

  /** Initialize the Three.js scene, camera, renderer, lights, and controls. */
  init() {
    const { THREE, OrbitControls } = window;

    const w = this.container.clientWidth || 640;
    const h = this.container.clientHeight || 480;

    // --- Scene ---
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1117);

    // Subtle grid helper for depth reference
    const grid = new THREE.GridHelper(4, 20, 0x222233, 0x222233);
    this.scene.add(grid);

    // --- Camera ---
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.01, 100);
    this.camera.position.set(0, 0, 5);

    // --- Renderer ---
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.container.appendChild(this.renderer.domElement);

    // --- Lights ---
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 10, 7);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    const pointLight = new THREE.PointLight(0x00ff88, 0.5, 20);
    pointLight.position.set(-3, 3, 3);
    this.scene.add(pointLight);

    // --- OrbitControls ---
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 1;
    this.controls.maxDistance = 30;

    // --- Resize handling ---
    this._resizeObserver = new ResizeObserver(() => this._onResize());
    this._resizeObserver.observe(this.container);

    this._initialized = true;
    this._animate();
  }

  /** Handle container resize. */
  _onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /** Animation loop. */
  _animate() {
    this.animationId = requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Convert processed 2D strokes into 3D tube meshes and add them to the scene.
   * Each stroke becomes a CatmullRomCurve3 → TubeGeometry → Mesh.
   *
   * @param {Array<Array<{x: number, y: number}>>} normalizedStrokes
   *   Strokes with coordinates in [-1, 1] (output from StrokeProcessor.process)
   * @param {object} opts
   * @param {number} [opts.tubeRadius=0.015]  - Tube cross-section radius
   * @param {number} [opts.tubularSegments]   - Segments along tube (auto if omitted)
   * @param {number} [opts.radialSegments=8]  - Segments around tube cross-section
   * @param {number} [opts.zDepth=0]          - Extrude Z depth per stroke (0 = flat)
   * @param {string} [opts.color='#00ff88']   - Tube color hex string
   */
  renderStrokes(normalizedStrokes, opts = {}) {
    const { THREE } = window;
    const {
      tubeRadius = 0.015,
      radialSegments = 8,
      zDepth = 0,
      color = '#00ff88',
    } = opts;

    // Remove old stroke meshes
    this.clearStrokes();

    if (!normalizedStrokes || normalizedStrokes.length === 0) return;

    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.3,
      metalness: 0.5,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.2,
    });

    normalizedStrokes.forEach((stroke, strokeIndex) => {
      if (stroke.length < 2) return;

      // Build Vector3 array — add slight z offset per stroke for depth layering
      const vectors = stroke.map(
        (p, i) =>
          new THREE.Vector3(
            p.x,
            p.y,
            zDepth > 0 ? (i / stroke.length) * zDepth : 0
          )
      );

      // CatmullRom curve for smooth interpolation
      const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.5);

      const tubularSegments = Math.max(20, vectors.length * 3);

      let geometry;
      try {
        geometry = new THREE.TubeGeometry(
          curve,
          tubularSegments,
          tubeRadius,
          radialSegments,
          false
        );
      } catch {
        // Fallback: if TubeGeometry fails (e.g. degenerate curve), skip stroke
        return;
      }

      const mesh = new THREE.Mesh(geometry, material.clone());
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.strokeIndex = strokeIndex;

      this.scene.add(mesh);
      this.strokeMeshes.push(mesh);
    });

    // Auto-fit camera to the drawn content
    this._fitCamera();
  }

  /**
   * Auto-fit camera to encompass all stroke meshes using bounding box.
   */
  _fitCamera() {
    const { THREE } = window;
    if (this.strokeMeshes.length === 0) return;

    const box = new THREE.Box3();
    for (const mesh of this.strokeMeshes) {
      box.expandByObject(mesh);
    }

    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const fov = this.camera.fov * (Math.PI / 180);
    const distance = Math.abs(maxDim / (2 * Math.tan(fov / 2))) * 2;

    this.camera.position.set(center.x, center.y, center.z + distance);
    this.controls.target.copy(center);
    this.controls.update();
  }

  /** Remove all stroke meshes from the scene. */
  clearStrokes() {
    const { THREE } = window;
    for (const mesh of this.strokeMeshes) {
      mesh.geometry.dispose();
      if (mesh.material.dispose) mesh.material.dispose();
      this.scene.remove(mesh);
    }
    this.strokeMeshes = [];
  }

  /** Reset camera to default position. */
  resetCamera() {
    this.camera.position.set(0, 0, 5);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  /**
   * Export the current scene as a GLTF/GLB file and trigger browser download.
   * Requires GLTFExporter to be available on window.GLTFExporter.
   */
  exportGLTF() {
    const { GLTFExporter } = window;
    if (!GLTFExporter) {
      console.warn('GLTFExporter not available');
      return;
    }
    const exporter = new GLTFExporter();
    exporter.parse(
      this.scene,
      (gltf) => {
        const blob = new Blob([JSON.stringify(gltf)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `aircanvas_${Date.now()}.gltf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      (err) => console.error('GLTF export error:', err),
      { binary: false }
    );
  }

  /** Destroy the renderer and cancel animation loop. */
  dispose() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    this._resizeObserver?.disconnect();
    this.clearStrokes();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
    this._initialized = false;
  }
}
