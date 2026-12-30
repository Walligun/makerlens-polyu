# MakerLens v3.0 — PolyU IE Maker Lab Edge-CV, 2D Guillotine Nesting & Bench QR Suite (Entry IEML-CHA-22)

![MakerLens — Precision Laser-Cutter Optical Offcut CV & Circular Scrap Ledger](assets/makerlens_nb3_2k_hero.jpg)

**Live Interactive PWA Prototype:** https://walligun.github.io/makerlens-polyu/

Built by **Cheung Pak Wai (`24091035D`)**, BSc (Hons) in Building & Real Estate (Surveying), Year 3, The Hong Kong Polytechnic University, for the **PolyU Industrial Centre (IC) IE Maker Lab Solutions Challenge 2026/27**.

---

## What's New in v3.0 (Live Webcam Otsu CV + Multi-Part 2D Guillotine Nesting + Scannable Bench QR Stickers)

Zero external `npm` dependencies — 100% pure offline-first HTML/CSS/ES-Module JS + Python Raspberry Pi OpenCV microservice + ESP32 FastLED firmware.

1. **Live Webcam (`getUserMedia`) Otsu CV Framing Mode (`index.html`)**
   - Streams live camera frames directly into the calibrated ISO-A3 (`420 × 297 mm` @ `1.50 px/mm`) **Grayscale → Otsu Auto-Threshold → 3×3 Denoise → 4-Connected BFS Largest Contour** pipeline with 1-click **Capture Live Frame**.
   - Includes a real-time **Otsu Threshold Offset Slider (`-60` to `+60`)** to tune segmentation under harsh PolyU IC workshop lighting, plus a **graceful camera-unavailable / permission-denied fallback banner** with 1-click synthetic A3 and real photo upload modes.
2. **Multi-Part 2D Guillotine Bin-Packing Engine & Visual Sheet Nesting Canvas (`js/nesting-and-qr.js` + `index.html`)**
   - Implements a deterministic **Best-Short-Side-Fit (BSSF) + Shorter-Axis-Split (SAS)** 2D guillotine bin-packing algorithm (`packPartsOnOffcut` & `selectBestOffcutForParts`) supporting queues of **2–6 student CAD parts** (`{ name, wMm, hMm, qty }`) with automatic **`0° / 90°` rotation** and configurable **`+3 mm` laser kerf clearance**.
   - Renders color-coded packed parts directly onto a scaled mm-ruled recycled offcut `<canvas>` (`SCRAP-A01..A24`), showing exact `(x, y, w, h)` placement, `↻ 90°` tags, leftover guillotine remnants, sheet utilization %, `cm²` virgin stock spared, and **HK$ virgin-sheet savings**.
3. **Pure-JS ISO/IEC 18004 Scannable QR SVG Generator & 1-Click Printable A4 Sticker Sheet (`js/nesting-and-qr.js` + Tab 5)**
   - Built-in GF(256) Reed-Solomon ECC-L matrix encoder (`encodeQrMatrix` + `generateBenchQrSvg`, auto-selecting QR Versions 1–6 with 8-mask penalty minimization and 15-bit BCH format encoding).
   - Generates **1-click print-ready A4 bench QR sticker sheets** (`@media print` isolated layout + standalone HTML export) for PolyU IC Zones **`A1`, `B2`, `C3`, `D1`** (plus `C1` & `E1`), deep-linking directly to `https://walligun.github.io/makerlens-polyu/?tab=copilot&zone=<ZONE>` with automatic zone SOP resolution.
4. **Offline-First Service Worker (`sw.js` → `makerlens-v3`) & Automated Verification Suite (`tests/makerlens.test.mjs`)**
   - Precaches `./index.html`, `./js/nesting-and-qr.js`, `./assets/makerlens_nb3_2k_hero.jpg`, `./manifest.json`, `./icon.svg`, and both `hardware/` companion firmware files for zero-signal basement operation.
   - Covered by a zero-dependency Node.js `node --test` suite validating `0°/90°` single-part nesting, multi-part 2D guillotine zero-overlap & bounds invariants, Reed-Solomon QR matrix + SVG validity, ROI payback math, `sw.js`, and inline HTML script syntax.

## Core Capabilities Carried Forward (v1.0 → v3.0)

- **3-Second Spatial Bay Finder & ESP32 WS2812B LED Beacon** ([`hardware/esp32_led_beacon.ino`](./hardware/esp32_led_beacon.ino)): Interactive 5-zone PolyU IC floorplan + live `POST /beacon` HTTP JSON packet dispatcher (`1800 mA` power cap, non-blocking `millis()` cyan pulse).
- **SOP-Locked Safety Co-Pilot**: Zero-hallucination citation gate for Laser, FDM 3D Printing, Soldering, Hand Tools, and Scrap Intake with a hard **STOP & CALL IC STAFF** hazard override.
- **Raspberry Pi 5 Overhead OpenCV Kiosk** ([`hardware/raspi_opencv_kiosk.py`](./hardware/raspi_opencv_kiosk.py)): `cv2.aruco` `420×297 mm` homography rectification, contour sizing, HTTP `/scan` JSON service, and `--self-test`.
- **Audited IC Technician ROI & Payback Dashboard**: Models weekly lab throughput against the **HK$2,360 (< HK$2,400)** 5-zone pilot BOM.

## Local Verification

```bash
node --test tests/makerlens.test.mjs
python3 hardware/raspi_opencv_kiosk.py --self-test
node --check sw.js
```
