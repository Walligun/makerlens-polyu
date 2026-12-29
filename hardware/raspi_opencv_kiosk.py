#!/usr/bin/env python3
"""
MakerLens v2.0 — Raspberry Pi 5 Overhead OpenCV Offcut Sizing Microservice
PolyU Industrial Centre (IC) IE Maker Lab Solutions Challenge 2026/27 (Entry IEML-CHA-22)

Hardware Architecture (Zone E1 Circular Scrap Supermarket):
  - Compute: Raspberry Pi 5 (4GB RAM) driving Lab Wall Green Scoreboard via HDMI
  - Sensor:  1080p USB UVC Overhead Webcam mounted 550 mm above Zone E1 Intake Mat
  - Reference: ISO-A3 Self-Healing Mat (420.0 x 297.0 mm) with 4 corner ArUco markers
               (DICT_4X4_50 IDs 0, 1, 2, 3) for perspective homography rectification.

Usage:
  python3 hardware/raspi_opencv_kiosk.py --self-test
  python3 hardware/raspi_opencv_kiosk.py --serve --port 8085
  python3 hardware/raspi_opencv_kiosk.py --image path/to/offcut.jpg --material acrylic_3mm
"""

from __future__ import annotations

import argparse
import base64
from collections import deque
from dataclasses import asdict, dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import sys
from typing import Dict, List, Optional, Tuple

try:
    import cv2  # type: ignore
    import numpy as np  # type: ignore

    HAS_OPENCV = True
except ImportError:
    cv2 = None
    np = None
    HAS_OPENCV = False

# Canonical ISO-A3 calibration geometry (420 x 297 mm @ 2.0 px/mm -> 840 x 594 px)
A3_WIDTH_MM = 420.0
A3_HEIGHT_MM = 297.0
CANONICAL_PX_PER_MM = 2.0
WARP_W = int(A3_WIDTH_MM * CANONICAL_PX_PER_MM)   # 840 px
WARP_H = int(A3_HEIGHT_MM * CANONICAL_PX_PER_MM)  # 594 px
VIRGIN_SHEET_AREA_MM2 = 600.0 * 900.0             # Standard IC 600x900 mm laser stock


@dataclass(frozen=True)
class MaterialSpec:
    key: str
    label: str
    thickness_cm: float
    density_g_cm3: float
    embodied_carbon_ef: float  # kgCO2e per kg virgin material (ICE / Surveying factor)
    virgin_sheet_hkd: float    # PolyU IC 600x900 mm virgin sheet benchmark cost (HK$)


MATERIALS: Dict[str, MaterialSpec] = {
    "acrylic_3mm": MaterialSpec(
        key="acrylic_3mm",
        label="3mm Clear Cast Acrylic",
        thickness_cm=0.3,
        density_g_cm3=1.19,
        embodied_carbon_ef=3.40,
        virgin_sheet_hkd=135.0,
    ),
    "acrylic_5mm": MaterialSpec(
        key="acrylic_5mm",
        label="5mm Matte Black Cast Acrylic",
        thickness_cm=0.5,
        density_g_cm3=1.19,
        embodied_carbon_ef=3.40,
        virgin_sheet_hkd=210.0,
    ),
    "birch_ply_5mm": MaterialSpec(
        key="birch_ply_5mm",
        label="5mm Birch Laser Plywood",
        thickness_cm=0.5,
        density_g_cm3=0.68,
        embodied_carbon_ef=1.10,
        virgin_sheet_hkd=95.0,
    ),
    "mdf_3mm": MaterialSpec(
        key="mdf_3mm",
        label="3mm MDF Prototyping Board",
        thickness_cm=0.3,
        density_g_cm3=0.75,
        embodied_carbon_ef=0.95,
        virgin_sheet_hkd=58.0,
    ),
}


@dataclass
class OffcutMeasurement:
    ok: bool
    material_key: str
    material_label: str
    width_mm: float
    height_mm: float
    area_cm2: float
    bbox_utilization_pct: float
    mass_kg: float
    co2e_avoided_kg: float
    pro_rata_hkd_saved: float
    virgin_sheet_hkd_ref: float
    otsu_threshold: int
    homography_calibrated: bool
    engine: str


def compute_material_impacts(
    width_mm: float,
    height_mm: float,
    area_cm2: float,
    otsu_t: int,
    mat: MaterialSpec,
    homography_calibrated: bool,
    engine: str,
) -> OffcutMeasurement:
    long_mm = round(max(width_mm, height_mm), 1)
    short_mm = round(min(width_mm, height_mm), 1)
    bbox_cm2 = max(0.01, (long_mm * short_mm) / 100.0)
    fill_pct = round(min(100.0, (area_cm2 / bbox_cm2) * 100.0), 1)
    mass_kg = round((area_cm2 * mat.thickness_cm * mat.density_g_cm3) / 1000.0, 3)
    co2e_kg = round(mass_kg * mat.embodied_carbon_ef, 3)
    pro_rata_hkd = round(
        min(mat.virgin_sheet_hkd, ((area_cm2 * 100.0) / VIRGIN_SHEET_AREA_MM2) * mat.virgin_sheet_hkd),
        2,
    )
    return OffcutMeasurement(
        ok=True,
        material_key=mat.key,
        material_label=mat.label,
        width_mm=long_mm,
        height_mm=short_mm,
        area_cm2=round(area_cm2, 1),
        bbox_utilization_pct=fill_pct,
        mass_kg=mass_kg,
        co2e_avoided_kg=co2e_kg,
        pro_rata_hkd_saved=pro_rata_hkd,
        virgin_sheet_hkd_ref=mat.virgin_sheet_hkd,
        otsu_threshold=int(otsu_t),
        homography_calibrated=homography_calibrated,
        engine=engine,
    )


# ---------------------- OpenCV Homography + Contour Pipeline ----------------------
def _rectify_a3_mat_opencv(frame_bgr: "np.ndarray") -> Tuple["np.ndarray", bool]:
    """Warps camera frame to canonical 840x594 px (2.0 px/mm) using 4 corner ArUco markers."""
    gray = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2GRAY)
    dst_pts = np.array(
        [[0, 0], [WARP_W - 1, 0], [WARP_W - 1, WARP_H - 1], [0, WARP_H - 1]],
        dtype=np.float32,
    )

    if hasattr(cv2, "aruco"):
        dictionary = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
        if hasattr(cv2.aruco, "ArucoDetector"):
            detector = cv2.aruco.ArucoDetector(dictionary, cv2.aruco.DetectorParameters())
            corners, ids, _ = detector.detectMarkers(gray)
        else:
            corners, ids, _ = cv2.aruco.detectMarkers(gray, dictionary)

        if ids is not None and len(ids) >= 4:
            id_map = {int(marker_id): corner[0] for corner, marker_id in zip(corners, ids.flatten())}
            if all(k in id_map for k in (0, 1, 2, 3)):
                src_pts = np.array(
                    [
                        id_map[0][0],  # Top-left outer fiducial
                        id_map[1][1],  # Top-right outer fiducial
                        id_map[2][2],  # Bottom-right outer fiducial
                        id_map[3][3],  # Bottom-left outer fiducial
                    ],
                    dtype=np.float32,
                )
                H = cv2.getPerspectiveTransform(src_pts, dst_pts)
                warped = cv2.warpPerspective(frame_bgr, H, (WARP_W, WARP_H))
                return warped, True

    resized = cv2.resize(frame_bgr, (WARP_W, WARP_H), interpolation=cv2.INTER_AREA)
    return resized, False


def measure_offcut_opencv(
    frame_bgr: "np.ndarray", material_key: str = "acrylic_3mm"
) -> OffcutMeasurement:
    """Segments largest offcut on A3 mat via Otsu thresholding + cv2.findContours."""
    mat = MATERIALS.get(material_key, MATERIALS["acrylic_3mm"])
    warped, homography_ok = _rectify_a3_mat_opencv(frame_bgr)
    gray = cv2.cvtColor(warped, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)

    # Exclude 14 px fiducial margin ring so corner markers are never counted as offcuts
    margin = 14
    roi = blurred[margin : WARP_H - margin, margin : WARP_W - margin]
    border_mean = float(
        np.mean(
            np.concatenate([roi[0, :], roi[-1, :], roi[:, 0], roi[:, -1]])
        )
    )

    otsu_t, mask = cv2.threshold(roi, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    if border_mean > otsu_t:
        mask = cv2.bitwise_not(mask)

    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)

    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        raise ValueError("No foreground offcut contour detected on A3 calibration mat.")

    largest = max(contours, key=cv2.contourArea)
    area_px = float(cv2.contourArea(largest))
    (_, _), (rect_w_px, rect_h_px), _ = cv2.minAreaRect(largest)

    width_mm = rect_w_px / CANONICAL_PX_PER_MM
    height_mm = rect_h_px / CANONICAL_PX_PER_MM
    area_cm2 = (area_px / (CANONICAL_PX_PER_MM ** 2)) / 100.0

    return compute_material_impacts(
        width_mm=width_mm,
        height_mm=height_mm,
        area_cm2=area_cm2,
        otsu_t=int(otsu_t),
        mat=mat,
        homography_calibrated=homography_ok,
        engine="opencv_aruco_homography_v2",
    )


# ---------------------- Pure-Python Reference Otsu + BFS Fallback ----------------------
def otsu_threshold_hist(gray_pixels: List[int]) -> int:
    hist = [0] * 256
    for v in gray_pixels:
        hist[v] += 1
    total = len(gray_pixels)
    sum_all = sum(i * hist[i] for i in range(256))

    sum_b = 0.0
    w_b = 0
    max_var = -1.0
    best_t = 127

    for t in range(256):
        w_b += hist[t]
        if w_b == 0:
            continue
        w_f = total - w_b
        if w_f == 0:
            break
        sum_b += t * hist[t]
        m_b = sum_b / w_b
        m_f = (sum_all - sum_b) / w_f
        var_between = float(w_b) * float(w_f) * ((m_b - m_f) ** 2)
        if var_between > max_var:
            max_var = var_between
            best_t = t
    return best_t


def measure_synthetic_grid_fallback(
    grid: List[int], w: int, h: int, px_per_mm: float, material_key: str = "acrylic_3mm"
) -> OffcutMeasurement:
    """Pure-stdlib Otsu + 4-connected BFS contour extractor for headless CI verification."""
    mat = MATERIALS.get(material_key, MATERIALS["acrylic_3mm"])
    otsu_t = otsu_threshold_hist(grid)
    border = [grid[x] for x in range(w)] + [grid[(h - 1) * w + x] for x in range(w)]
    invert = (sum(border) / max(1, len(border))) > otsu_t

    mask = [(px <= otsu_t) if invert else (px > otsu_t) for px in grid]
    visited = bytearray(w * h)
    best_count = 0
    best_bbox = (0, 0, 0, 0)

    for idx in range(w * h):
        if not mask[idx] or visited[idx]:
            continue
        visited[idx] = 1
        q = deque([idx])
        cnt = 0
        min_x, max_x = w, 0
        min_y, max_y = h, 0
        while q:
            cur = q.popleft()
            cnt += 1
            cy, cx = divmod(cur, w)
            if cx < min_x:
                min_x = cx
            if cx > max_x:
                max_x = cx
            if cy < min_y:
                min_y = cy
            if cy > max_y:
                max_y = cy
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    nidx = ny * w + nx
                    if mask[nidx] and not visited[nidx]:
                        visited[nidx] = 1
                        q.append(nidx)
        if cnt > best_count:
            best_count = cnt
            best_bbox = (min_x, min_y, max_x, max_y)

    min_x, min_y, max_x, max_y = best_bbox
    width_mm = (max_x - min_x + 1) / px_per_mm
    height_mm = (max_y - min_y + 1) / px_per_mm
    area_cm2 = (best_count / (px_per_mm ** 2)) / 100.0
    return compute_material_impacts(
        width_mm=width_mm,
        height_mm=height_mm,
        area_cm2=area_cm2,
        otsu_t=otsu_t,
        mat=mat,
        homography_calibrated=True,
        engine="stdlib_otsu_bfs_reference_v2",
    )


def run_self_test() -> int:
    """Synthesizes a 240x175 mm 3mm Cast Acrylic offcut on an A3 mat and validates +/-3 mm accuracy."""
    target_w_mm, target_h_mm = 240.0, 175.0
    if HAS_OPENCV:
        canvas = np.full((WARP_H, WARP_W, 3), 34, dtype=np.uint8)
        x0, y0 = 150, 110
        x1 = x0 + int(target_w_mm * CANONICAL_PX_PER_MM)
        y1 = y0 + int(target_h_mm * CANONICAL_PX_PER_MM)
        cv2.rectangle(canvas, (x0, y0), (x1, y1), (218, 232, 240), thickness=-1)
        result = measure_offcut_opencv(canvas, "acrylic_3mm")
    else:
        scale = 1.0  # 1.0 px/mm fast reference grid (420 x 297)
        gw, gh = 420, 297
        grid = [32] * (gw * gh)
        x0, y0 = 70, 55
        for y in range(y0, y0 + int(target_h_mm)):
            for x in range(x0, x0 + int(target_w_mm)):
                grid[y * gw + x] = 220
        result = measure_synthetic_grid_fallback(grid, gw, gh, scale, "acrylic_3mm")

    err_w = abs(result.width_mm - target_w_mm)
    err_h = abs(result.height_mm - target_h_mm)
    payload = asdict(result)
    payload["self_test_target_mm"] = [target_w_mm, target_h_mm]
    payload["abs_error_mm"] = [round(err_w, 2), round(err_h, 2)]
    payload["within_3mm_spec"] = bool(err_w <= 3.0 and err_h <= 3.0)
    print(json.dumps(payload, indent=2))
    return 0 if payload["within_3mm_spec"] else 1


class KioskRequestHandler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, data: dict) -> None:
        raw = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._send_json(204, {})

    def do_GET(self) -> None:  # noqa: N802
        if self.path.startswith("/health"):
            self._send_json(
                200,
                {
                    "status": "online",
                    "service": "makerlens-raspi5-opencv-kiosk",
                    "opencv_available": HAS_OPENCV,
                    "a3_calibration_mm": [A3_WIDTH_MM, A3_HEIGHT_MM],
                    "materials": list(MATERIALS.keys()),
                },
            )
            return
        self._send_json(404, {"ok": False, "error": "Not found"})

    def do_POST(self) -> None:  # noqa: N802
        if not self.path.startswith("/scan"):
            self._send_json(404, {"ok": False, "error": "Use POST /scan"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
        material_key = body.get("material", "acrylic_3mm")

        if not HAS_OPENCV:
            self._send_json(
                503,
                {"ok": False, "error": "Install python3-opencv on Raspberry Pi 5 for live camera capture"},
            )
            return

        try:
            if "image_base64" in body:
                raw_bytes = base64.b64decode(body["image_base64"])
                arr = np.frombuffer(raw_bytes, dtype=np.uint8)
                frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
            else:
                cap = cv2.VideoCapture(int(body.get("camera_index", 0)))
                ok, frame = cap.read()
                cap.release()
                if not ok or frame is None:
                    raise RuntimeError("Unable to capture frame from /dev/video0")

            measurement = measure_offcut_opencv(frame, material_key=material_key)
            self._send_json(200, asdict(measurement))
        except Exception as exc:  # pylint: disable=broad-except
            self._send_json(400, {"ok": False, "error": str(exc)})


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="MakerLens v2.0 Raspberry Pi 5 OpenCV Offcut Kiosk")
    parser.add_argument("--self-test", action="store_true", help="Run calibrated A3 accuracy self-test")
    parser.add_argument("--image", type=str, help="Measure an offcut image file from disk")
    parser.add_argument("--material", type=str, default="acrylic_3mm", choices=list(MATERIALS.keys()))
    parser.add_argument("--serve", action="store_true", help="Start HTTP JSON microservice")
    parser.add_argument("--port", type=int, default=8085, help="HTTP port (default: 8085)")
    args = parser.parse_args(argv)

    if args.self_test:
        return run_self_test()

    if args.image:
        if not HAS_OPENCV:
            print("Error: python3-opencv is required for --image mode.", file=sys.stderr)
            return 2
        frame = cv2.imread(args.image)
        if frame is None:
            print(f"Error: Could not read image '{args.image}'", file=sys.stderr)
            return 2
        res = measure_offcut_opencv(frame, material_key=args.material)
        print(json.dumps(asdict(res), indent=2))
        return 0

    if args.serve:
        srv = ThreadingHTTPServer(("0.0.0.0", args.port), KioskRequestHandler)
        print(f"[MakerLens] Raspberry Pi 5 OpenCV Kiosk listening on http://0.0.0.0:{args.port}")
        srv.serve_forever()
        return 0

    return run_self_test()


if __name__ == "__main__":
    raise SystemExit(main())
