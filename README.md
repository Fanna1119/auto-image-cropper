# Auto Image Cropper

A browser-based tool that automatically detects and extracts individual photos from scanned images. Point it at a folder of scans and it uses OpenCV.js (WebAssembly) to find rectangular photo regions, apply perspective correction, and give you clean, straight crops — all without leaving the browser.

## Features

- **Automatic detection** — finds up to 4 rectangular photos per scan using contour detection and perspective warp
- **Perspective correction** — straightens skewed or tilted photos using a homography transform
- **Batch processing** — processes an entire folder of scans in one go with a live progress bar
- **Rotate & delete** — tweak individual crops before downloading
- **Download as ZIP** — exports all cropped photos in one click via JSZip

## Tech stack

| Layer            | Library                                   |
| ---------------- | ----------------------------------------- |
| UI               | React 19 + TypeScript                     |
| Styling          | Tailwind CSS v4                           |
| Build            | Vite + Rolldown                           |
| Image processing | `@techstark/opencv-js` (OpenCV 4.12 WASM) |
| Archive          | JSZip + file-saver                        |
| Icons            | lucide-react                              |

## Getting started

```bash
bun install
bun run dev
```

Open `http://localhost:5173`, select a folder of scanned images, and the app will process each file and display the detected crops.

### Build for production

```bash
bun run build
bun run preview
```

## How it works

1. **Canny edge detection** on a blurred grayscale version of the scan
2. **Dilation** to close small gaps in edges
3. **Contour finding** followed by polygon approximation (`approxPolyDP`) to isolate quadrilaterals
4. **Right-angle filtering** — rejects quads whose corners deviate too far from 90°
5. **Deduplication** — removes overlapping detections by centroid distance
6. **Perspective warp** (`getPerspectiveTransform` + `warpPerspective`) maps each quad to a flat rectangle
7. **Adaptive fallback** — if no clean quads are found, falls back to adaptive thresholding + `minAreaRect`
