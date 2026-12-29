# MakerLens v2.0 — PolyU IE Maker Lab Edge-CV, Spatial Guide & Circular Scrap Ledger (Entry IEML-CHA-22)

![MakerLens — Precision Laser-Cutter Optical Offcut CV & Circular Scrap Ledger](assets/makerlens_nb3_2k_hero.jpg)

**Live Interactive PWA Prototype:** https://walligun.github.io/makerlens-polyu/

Built by **Cheung Pak Wai (`24091035D`)**, BSc (Hons) in Building & Real Estate (Surveying), Year 3, The Hong Kong Polytechnic University, for the **PolyU Industrial Centre (IC) IE Maker Lab Solutions Challenge 2026/27**.

---

## What's New in v2.0 (Edge Computer Vision + Deployable Firmware + Offline PWA)

1. **True Browser-Native Pixel-Level Computer Vision Offcut Contour Sizer (`index.html`)**
   - Runs **ITU-R BT.601 Grayscale Luminance → 256-Bin Exact Otsu Auto-Thresholding → 3×3 Morphological Denoising → 4-Connected Iterative BFS Largest Foreground Contour Extraction** directly on an HTML5 `<canvas>` calibrated to an ISO-A3 (`420 × 297 mm` @ `1.50 px/mm`) cutting mat.
   - Supports **real smartphone/webcam photo uploads**, irregular L-cut remnants (true pixel contour `cm²` vs. rectangular bounding box), toggleable Otsu binary segmentation mask overlay, corner reticle `(x, y) mm` coordinates, mass (`kg`), and Surveying embodied carbon (`kgCO₂e`).
2. **"Will My CAD Part Fit?" Instant Scrap Nesting Matcher**
   - Students enter required `L × W (mm)` + material (+ optional `+3 mm` laser kerf clearance) before cutting a virgin `600 × 900 mm` sheet.
   - Automatically checks `0° / 90°` part orientation across `SCRAP-A01..A24`, badges the highest-utilization offcut (`⭐ BEST NEST %`), and quantifies **HK$ virgin sheet savings**.
3. **Real Deployable Hardware Companion Pack (`hardware/`)**
   - [`hardware/esp32_led_beacon.ino`](./hardware/esp32_led_beacon.ino): Authentic **ESP32 + FastLED WS2812B Wi-Fi HTTP Server** (`POST /beacon` with `{ "zone": "B2", "drawer": "D3", "durationSec": 10 }`), mapping drawers to physical LED pixel indices with non-blocking `millis()` 60 FPS cyan pulsing and `1800 mA` bench power safety capping.
   - [`hardware/raspi_opencv_kiosk.py`](./hardware/raspi_opencv_kiosk.py): Authentic **Raspberry Pi 5 OpenCV Python Offcut-Sizing Microservice** (`cv2.aruco` 420×297 mm homography rectification, `cv2.findContours`, `cv2.minAreaRect`, HTTP JSON `/scan` endpoint, and built-in `--self-test` verification).
4. **IC Technician ROI & Hardware Firmware Dashboard (Tab 5)**
   - Interactive PolyU IC manager calculator modeling weekly student visits → **Technician Hours Saved/Term**, **Virgin Sheet HK$ Saved/Year**, **CO₂e Diverted/Year**, and **Payback Weeks** on the audited **HK$2,360 (< HK$2,400)** pilot BOM, paired with a live ESP32 `POST /beacon` packet dispatcher.
5. **Zero-App-Download Offline-First PWA (`manifest.json` + `sw.js`)**
   - Cache-first Service Worker (`ignoreSearch: true`) ensures physical bench QR stickers (`?tab=copilot&q=laser`) load tool locations and SOP safety gates instantly even during basement Wi-Fi hiccups.

## Local Verification

```bash
python3 -m py_compile hardware/raspi_opencv_kiosk.py
python3 hardware/raspi_opencv_kiosk.py --self-test
node --check sw.js
```
