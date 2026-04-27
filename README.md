# Air Canvas to 3D Converter

Draw in the air using hand gestures captured through your webcam and instantly convert those strokes into interactive 3D models rendered with Three.js.

---

## ✨ Features

| Feature | Details |
|---|---|
| **Hand Tracking** | MediaPipe Hands via CDN — real-time index finger tip detection |
| **Air Drawing** | Smooth bezier strokes overlaid on the live webcam feed |
| **Multi-colour** | 6 stroke colour swatches |
| **Start / Stop / Clear** | Button controls + keyboard shortcuts |
| **Save Sketch** | Export raw strokes as JSON |
| **3D Conversion** | CatmullRomCurve3 + TubeGeometry via Three.js |
| **3D Viewer** | OrbitControls (drag, zoom, pan), ambient + directional + point lights |
| **Export GLTF** | Download the 3D model as `.gltf` |
| **Auto camera fit** | Camera repositions to frame the drawn model after conversion |

---

## 📁 Project Structure

```
air-canvas-3d/
├── index.html              # Application shell + wiring logic
├── style.css               # Dark-theme responsive styles
└── modules/
    ├── handTracking.js     # MediaPipe Hands wrapper (webcam, landmark callbacks)
    ├── canvasDraw.js       # 2D overlay canvas — smooth stroke drawing
    ├── strokeProcessor.js  # Smoothing, decimation, normalisation, JSON export
    └── threeRenderer.js    # Three.js scene, TubeGeometry, OrbitControls, GLTF export
```

---

## 🚀 Running Locally

Because the application uses ES Modules (`type="module"`) it must be served over HTTP — simply opening `index.html` from the filesystem will be blocked by the browser's CORS policy.

### Option 1 — Python (no install required)

```bash
# Python 3
python -m http.server 8080

# then open http://localhost:8080
```

### Option 2 — Node.js `serve`

```bash
npx serve .
# then open the printed URL
```

### Option 3 — VS Code Live Server

Install the **Live Server** extension in VS Code, right-click `index.html` and choose *Open with Live Server*.

---

## 🎮 How to Use

1. **Grant camera access** when prompted by the browser.
2. Wait for the loading overlay to disappear (MediaPipe model download ~2 MB, first load only).
3. Press **▶ Start Drawing** (or press `S`).
4. **Raise your index finger** in front of the camera — a glowing cursor appears.
5. Move your finger to draw strokes. **Lower your finger** to lift the pen.
6. Press **⏸ Stop Drawing** (or `X`) when done.
7. Press **⚡ Convert to 3D** (or `V`) to generate the 3D model.
8. Drag / scroll / right-drag in the 3D panel to explore your model.
9. Optionally press **⬇ Export GLTF** to download the model.

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `S` | Start Drawing |
| `X` | Stop Drawing |
| `C` | Clear Canvas |
| `V` | Convert to 3D |

---

## 🛠 Tech Stack

| Technology | Purpose |
|---|---|
| **MediaPipe Hands** (v0.4) | Real-time hand landmark detection |
| **Three.js** (r158) | 3D rendering, geometry, materials, controls |
| **HTML5 Canvas** | 2D stroke drawing overlay |
| **Vanilla JS (ES Modules)** | Application logic, no build step required |

---

## 🔧 Dependencies (all via CDN, no install needed)

- `three@0.158.0` — Three.js core + OrbitControls + GLTFExporter
- `@mediapipe/hands` — Hand landmark detection model
- `@mediapipe/camera_utils` — Camera frame delivery helper

---

## 📝 Notes

- A **webcam** is required.  
- First load downloads the MediaPipe WASM model (~2 MB) from `cdn.jsdelivr.net`.  
- Works best with **good lighting** and a **plain background** behind your hand.  
- For best tracking ensure your entire hand is visible in frame and your index finger is clearly extended upward when drawing.

