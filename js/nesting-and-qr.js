/**
 * MakerLens v5.0 — Zero-Dependency Modular Nesting, Laser CAM, QR & ROI Engine
 * PolyU Industrial Centre (IC) IE Maker Lab Solutions Challenge 2026/27 (Entry IEML-CHA-22)
 *
 * Pure ES Module compatible with both modern browsers (<script type="module">)
 * and Node.js built-in test runner (node --test).
 *
 * Exports:
 *  - Shared PolyU IC material specs, Epilog/Trotec laser cut profiles, offcut defaults & ROI calculator
 *  - Single-part 0°/90° CAD offcut fit evaluator (evaluateSinglePartFit)
 *  - Best-of-4 Multi-Heuristic 2D Bin-Packing Optimizer:
 *      Guillotine BSSF, Guillotine BAF, Guillotine BLSF, Skyline Bottom-Left
 *      with 90° auto-rotation, configurable laser kerf (0.2mm default), automatic multi-sheet
 *      overflow bin splitting, % Material Saved vs Naive, Total Cut Path (mm) & Est. Cut Time
 *  - Kerf-compensated & multi-sheet 1:1 mm .SVG (#FF0000 0.01mm) & AutoCAD R12 .DXF exporters
 *  - ISO/IEC 18004 Pure-JS Reed-Solomon QR Code Matrix & SVG generator (encodeQrMatrix, generateBenchQrSvg)
 */

export const VIRGIN_SHEET_W_MM = 900;
export const VIRGIN_SHEET_H_MM = 600;
export const VIRGIN_AREA_CM2 = (VIRGIN_SHEET_W_MM * VIRGIN_SHEET_H_MM) / 100; // 5400 cm²
export const PILOT_BOM_HKD = 2360;
export const DEFAULT_LASER_KERF_MM = 0.2;
export const BASE_PWA_URL = 'https://walligun.github.io/makerlens-polyu/';

export const MATERIAL_SPECS = {
  acrylic_3mm:   { key: 'acrylic_3mm',   label: '3mm Clear Cast Acrylic',  thicknessCm: 0.3, density: 1.19, ef: 3.40, sheetHkd: 135, cutSpeedMmPerSec: 12 },
  acrylic_5mm:   { key: 'acrylic_5mm',   label: '5mm Matte Black Acrylic', thicknessCm: 0.5, density: 1.19, ef: 3.40, sheetHkd: 210, cutSpeedMmPerSec: 7  },
  plywood_3mm:   { key: 'plywood_3mm',   label: '3mm Birch Plywood',       thicknessCm: 0.3, density: 0.68, ef: 1.10, sheetHkd: 68,  cutSpeedMmPerSec: 18 },
  birch_ply_5mm: { key: 'birch_ply_5mm', label: '5mm Birch Plywood',       thicknessCm: 0.5, density: 0.68, ef: 1.10, sheetHkd: 95,  cutSpeedMmPerSec: 11 },
  mdf_3mm:       { key: 'mdf_3mm',       label: '3mm MDF Board',           thicknessCm: 0.3, density: 0.75, ef: 0.95, sheetHkd: 58,  cutSpeedMmPerSec: 16 },
  mdf_5mm:       { key: 'mdf_5mm',       label: '5mm MDF Board',           thicknessCm: 0.5, density: 0.75, ef: 0.95, sheetHkd: 84,  cutSpeedMmPerSec: 9  }
};

/**
 * Empirical PolyU IC Epilog Fusion Pro / Trotec Speedy 400 (80W CO2) cutting profiles (mm/s).
 */
export const LASER_CUT_PROFILES = {
  acrylic_3mm:   { key: 'acrylic_3mm',   label: '3mm Acrylic', zhLabel: '3mm 亞加力',   speedMmPerSec: 12, pierceSec: 0.9, powerPct: 85, freqHz: 5000, machine: 'PolyU IC Epilog / Trotec 80W' },
  plywood_3mm:   { key: 'plywood_3mm',   label: '3mm Plywood', zhLabel: '3mm 樺木夾板', speedMmPerSec: 18, pierceSec: 0.7, powerPct: 75, freqHz: 1000, machine: 'PolyU IC Epilog / Trotec 80W' },
  mdf_5mm:       { key: 'mdf_5mm',       label: '5mm MDF',     zhLabel: '5mm 密底板',   speedMmPerSec: 9,  pierceSec: 1.0, powerPct: 95, freqHz: 1000, machine: 'PolyU IC Epilog / Trotec 80W' },
  acrylic_5mm:   { key: 'acrylic_5mm',   label: '5mm Acrylic', zhLabel: '5mm 亞加力',   speedMmPerSec: 7,  pierceSec: 1.1, powerPct: 95, freqHz: 5000, machine: 'PolyU IC Epilog / Trotec 80W' },
  birch_ply_5mm: { key: 'birch_ply_5mm', label: '5mm Plywood', zhLabel: '5mm 樺木夾板', speedMmPerSec: 11, pierceSec: 0.9, powerPct: 90, freqHz: 1000, machine: 'PolyU IC Epilog / Trotec 80W' },
  mdf_3mm:       { key: 'mdf_3mm',       label: '3mm MDF',     zhLabel: '3mm 密底板',   speedMmPerSec: 16, pierceSec: 0.7, powerPct: 80, freqHz: 1000, machine: 'PolyU IC Epilog / Trotec 80W' }
};

export function resolveLaserProfile(materialOrKey) {
  const raw = String(materialOrKey || '').trim();
  if (LASER_CUT_PROFILES[raw]) return LASER_CUT_PROFILES[raw];
  const lower = raw.toLowerCase();
  if (lower.includes('3mm') && lower.includes('acrylic')) return LASER_CUT_PROFILES.acrylic_3mm;
  if (lower.includes('5mm') && lower.includes('acrylic')) return LASER_CUT_PROFILES.acrylic_5mm;
  if (lower.includes('3mm') && (lower.includes('ply') || lower.includes('birch'))) return LASER_CUT_PROFILES.plywood_3mm;
  if (lower.includes('5mm') && (lower.includes('ply') || lower.includes('birch'))) return LASER_CUT_PROFILES.birch_ply_5mm;
  if (lower.includes('5mm') && lower.includes('mdf')) return LASER_CUT_PROFILES.mdf_5mm;
  if (lower.includes('3mm') && lower.includes('mdf')) return LASER_CUT_PROFILES.mdf_3mm;
  return LASER_CUT_PROFILES.acrylic_3mm;
}

export function estimateLaserCutTime(cutPathMm, materialOrKey = 'acrylic_3mm', partCount = 0) {
  const profile = resolveLaserProfile(materialOrKey);
  const pathLen = Math.max(0, Number(cutPathMm) || 0);
  const count = Math.max(0, Math.floor(Number(partCount) || 0));
  const cutSeconds = pathLen / profile.speedMmPerSec;
  const travelAndPierceSeconds = count * profile.pierceSec;
  const totalSeconds = Number((cutSeconds + travelAndPierceSeconds).toFixed(1));

  let formatted;
  if (totalSeconds >= 60) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.round(totalSeconds % 60);
    formatted = secs === 60 ? `${mins + 1}m 0s` : `${mins}m ${secs}s`;
  } else {
    formatted = `${totalSeconds.toFixed(1)}s`;
  }

  return {
    profileKey: profile.key,
    label: profile.label,
    zhLabel: profile.zhLabel,
    machine: profile.machine,
    speedMmPerSec: profile.speedMmPerSec,
    cutPathMm: Number(pathLen.toFixed(1)),
    partCount: count,
    cutSeconds: Number(cutSeconds.toFixed(1)),
    travelAndPierceSeconds: Number(travelAndPierceSeconds.toFixed(1)),
    totalSeconds,
    formatted
  };
}

export const MATERIAL_BY_LABEL = Object.values(MATERIAL_SPECS).reduce((acc, spec) => {
  acc[spec.label] = spec;
  return acc;
}, {});

export const DEFAULT_OFFCUTS = [
  { slot: 'SCRAP-A02', mat: '3mm Clear Cast Acrylic',  w: 205, h: 145, kg: 0.11, co2: 0.37, sheetHkd: 135 },
  { slot: 'SCRAP-A05', mat: '3mm Clear Cast Acrylic',  w: 240, h: 175, kg: 0.15, co2: 0.51, sheetHkd: 135 },
  { slot: 'SCRAP-A09', mat: '5mm Matte Black Acrylic', w: 215, h: 155, kg: 0.20, co2: 0.68, sheetHkd: 210 },
  { slot: 'SCRAP-A12', mat: '3mm Clear Cast Acrylic',  w: 295, h: 195, kg: 0.21, co2: 0.71, sheetHkd: 135 },
  { slot: 'SCRAP-A15', mat: '5mm Birch Plywood',       w: 315, h: 210, kg: 0.23, co2: 0.25, sheetHkd: 95  },
  { slot: 'SCRAP-A18', mat: '5mm Birch Plywood',       w: 380, h: 250, kg: 0.32, co2: 0.35, sheetHkd: 95  },
  { slot: 'SCRAP-A21', mat: '3mm MDF Board',           w: 270, h: 185, kg: 0.11, co2: 0.11, sheetHkd: 58  },
  { slot: 'SCRAP-A24', mat: '5mm Matte Black Acrylic', w: 330, h: 220, kg: 0.43, co2: 1.47, sheetHkd: 210 }
];

export const IC_BENCH_ZONES = [
  {
    zone: 'A1',
    bayTitle: '3D Printing Bay (FDM-01..06)',
    rackCode: 'Dry Box T2 · Mono-PLA Bins',
    materialBins: 'Clear / White / Dark PLA Spools · 0.4mm Nozzles',
    sopRef: 'SOP-3DP-02 · Bed Adhesion & 210°C/60°C Profile',
    accent: '#06b6d4',
    core: true
  },
  {
    zone: 'B2',
    bayTitle: 'Hand Tools & Fasteners Wall',
    rackCode: 'Rack R4 · ESP32 WS2812B LED Strip',
    materialBins: 'M3–M5 Bolts/Nuts · Calipers S2 · Deburr Knives D1',
    sopRef: 'SOP-TL-03 · Tool Check-Out & Shadow-Board Return',
    accent: '#3b82f6',
    core: true
  },
  {
    zone: 'C3',
    bayTitle: 'Laser Cutting & Circular Offcut Rack',
    rackCode: 'Epilog / Trotec · SCRAP-A01..A24',
    materialBins: '3mm/5mm Cast Acrylic · 5mm Birch Ply · 3mm MDF',
    sopRef: 'SOP-LC-04 · Exhaust Interlock, Kerf & Scrap Nesting',
    accent: '#f59e0b',
    core: true
  },
  {
    zone: 'D1',
    bayTitle: 'Electronics, MCU & Soldering Bench',
    rackCode: 'Bench 04 · Drawer R2-D1',
    materialBins: 'Hakko FX-888D · SAC305 Solder · ESP32 & Sensors',
    sopRef: 'SOP-EL-01 · 350°C Lead-Free & Carbon Fume Hood',
    accent: '#a855f7',
    core: true
  },
  {
    zone: 'C1',
    bayTitle: 'Laser Cutter Primary Interlock Console',
    rackCode: 'Zone C1 · Side Tray L1 Focus Gauge',
    materialBins: 'Honeycomb Pins · 0.15mm Kerf Reference Strips',
    sopRef: 'SOP-LC-04 · Zero-PVC Gate & Air-Assist Pre-Flight',
    accent: '#ef4444',
    core: false
  },
  {
    zone: 'E1',
    bayTitle: 'Circular Scrap Supermarket Intake',
    rackCode: 'RPi 5 Overhead CV Mat · A01–A24',
    materialBins: 'A3 ArUco Calibration Mat · Offcut Dividers',
    sopRef: 'SOP-CIRC-05 · Pixel-CV Intake & Carbon Ledger',
    accent: '#10b981',
    core: false
  }
];

export const PART_PALETTE = [
  '#06b6d4', // cyan
  '#10b981', // emerald
  '#f59e0b', // amber
  '#a855f7', // violet
  '#3b82f6', // blue
  '#f43f5e', // rose
  '#14b8a6', // teal
  '#eab308'  // yellow
];

// ============================================================================
// 1. SINGLE-PART 0°/90° NESTING FIT EVALUATOR
// ============================================================================

/**
 * Evaluates whether a single rectangular CAD part (reqL x reqW mm) fits on an offcut
 * with optional laser kerf margin and automatic 0°/90° orientation check.
 */
export function evaluateSinglePartFit(item, reqL, reqW, kerfMm = 3, matFilter = 'ALL') {
  if (!item) return { fits: false, rotated: false, orientationDeg: 0, utilPct: 0, proRataHkd: 0, sheetHkd: 0 };
  if (matFilter !== 'ALL' && item.mat !== matFilter) {
    return { fits: false, rotated: false, orientationDeg: 0, utilPct: 0, proRataHkd: 0, sheetHkd: item.sheetHkd || 135 };
  }
  const L = Number(reqL) || 0;
  const W = Number(reqW) || 0;
  if (L <= 0 || W <= 0) {
    return { fits: false, neutral: true, rotated: false, orientationDeg: 0, utilPct: 0, proRataHkd: 0, sheetHkd: item.sheetHkd || 135 };
  }

  const sheetW = Number(item.w ?? item.wMm) || 0;
  const sheetH = Number(item.h ?? item.hMm) || 0;
  const kerf = Math.max(0, Number(kerfMm) || 0);
  const needL = L + kerf;
  const needW = W + kerf;

  const fitsNormal = needL <= sheetW && needW <= sheetH;
  const fitsRotated = needW <= sheetW && needL <= sheetH;
  if (!fitsNormal && !fitsRotated) {
    return { fits: false, rotated: false, orientationDeg: 0, utilPct: 0, proRataHkd: 0, sheetHkd: item.sheetHkd || 135 };
  }

  const rotated = !fitsNormal && fitsRotated;
  const partAreaMm2 = L * W;
  const offcutAreaMm2 = Math.max(1, sheetW * sheetH);
  const utilPct = Math.min(99.9, Number(((partAreaMm2 / offcutAreaMm2) * 100).toFixed(1)));
  const sheetHkd = Number(item.sheetHkd) || (MATERIAL_BY_LABEL[item.mat]?.sheetHkd ?? 135);
  const wasteSavedCm2 = Number((partAreaMm2 / 100).toFixed(1));
  const proRataHkd = Math.max(8, Math.round(((offcutAreaMm2 / 100) / VIRGIN_AREA_CM2) * sheetHkd));

  return {
    fits: true,
    rotated,
    orientationDeg: rotated ? 90 : 0,
    utilPct,
    wasteSavedCm2,
    proRataHkd,
    sheetHkd
  };
}

// ============================================================================
// 2. BEST-OF-4 MULTI-HEURISTIC 2D BIN-PACKING OPTIMIZER (v5.0)
//    Guillotine BSSF · Guillotine BAF · Guillotine BLSF · Skyline Bottom-Left
// ============================================================================

export const NESTING_HEURISTICS = Object.freeze([
  'Guillotine BSSF',
  'Guillotine BAF',
  'Guillotine BLSF',
  'Skyline Bottom-Left'
]);

function normalizeOffcut(offcut) {
  const w = Math.max(1, Number(offcut.w ?? offcut.wMm) || 0);
  const h = Math.max(1, Number(offcut.h ?? offcut.hMm) || 0);
  const mat = offcut.mat || '3mm Clear Cast Acrylic';
  const spec = MATERIAL_BY_LABEL[mat] || MATERIAL_SPECS.acrylic_3mm;
  const sheetHkd = Number(offcut.sheetHkd) || spec.sheetHkd;
  return {
    slot: offcut.slot || 'SCRAP-CUSTOM',
    mat,
    w,
    h,
    sheetHkd,
    spec
  };
}

function expandPartsQueue(partsQueue) {
  const instances = [];
  if (!Array.isArray(partsQueue)) return instances;
  partsQueue.forEach((part, partIndex) => {
    const wMm = Number(part.wMm ?? part.w ?? part.len) || 0;
    const hMm = Number(part.hMm ?? part.h ?? part.wid) || 0;
    const qty = Math.max(0, Math.min(48, Math.floor(Number(part.qty ?? 1) || 0)));
    if (wMm <= 0 || hMm <= 0 || qty <= 0) return;
    const name = String(part.name || `Part ${partIndex + 1}`).trim() || `Part ${partIndex + 1}`;
    const color = part.color || PART_PALETTE[partIndex % PART_PALETTE.length];
    for (let copyIndex = 0; copyIndex < qty; copyIndex++) {
      instances.push({
        id: `${partIndex}-${copyIndex}`,
        partIndex,
        copyIndex,
        name,
        wMm,
        hMm,
        area: wMm * hMm,
        maxSide: Math.max(wMm, hMm),
        perimeter: 2 * (wMm + hMm),
        color
      });
    }
  });
  return instances;
}

function computeCutPathMm(placements) {
  let total = 0;
  for (const p of placements) {
    total += 2 * (p.w + p.h);
  }
  return Number(total.toFixed(1));
}

function computeEnvelopeAreaMm2(placements) {
  if (!placements.length) return 0;
  let maxX = 0;
  let maxY = 0;
  for (const p of placements) {
    const ex = p.x + p.w;
    const ey = p.y + p.h;
    if (ex > maxX) maxX = ex;
    if (ey > maxY) maxY = ey;
  }
  return maxX * maxY;
}

/**
 * Parameterized 2D Guillotine Bin-Packing pass supporting BSSF, BAF, and BLSF scoring
 * with Shorter Axis Split (SAS) and exact kerf clearance gap.
 */
function runGuillotineHeuristicPass(sheetW, sheetH, orderedItems, kerfMm, allowRotation, rule = 'BSSF', edgeMargin = 0) {
  const usableW = Math.max(0, sheetW - edgeMargin * 2);
  const usableH = Math.max(0, sheetH - edgeMargin * 2);
  const freeRects = usableW > 0 && usableH > 0
    ? [{ x: edgeMargin, y: edgeMargin, w: usableW, h: usableH }]
    : [];
  const placements = [];
  const unplaced = [];

  const scoreCandidate = (fr, w, h) => {
    const leftoverH = fr.w - w;
    const leftoverV = fr.h - h;
    const shortSide = Math.min(leftoverH, leftoverV);
    const longSide = Math.max(leftoverH, leftoverV);
    const areaFit = fr.w * fr.h - w * h;
    if (rule === 'BAF') return [areaFit, shortSide, longSide];
    if (rule === 'BLSF') return [longSide, shortSide, areaFit];
    return [shortSide, areaFit, longSide]; // BSSF default
  };

  const isBetterScore = (cand, best) => {
    if (cand[0] !== best[0]) return cand[0] < best[0];
    if (cand[1] !== best[1]) return cand[1] < best[1];
    return cand[2] < best[2];
  };

  for (const item of orderedItems) {
    let bestRectIdx = -1;
    let bestW = 0;
    let bestH = 0;
    let bestRotated = false;
    let bestScore = [Infinity, Infinity, Infinity];

    for (let i = 0; i < freeRects.length; i++) {
      const fr = freeRects[i];

      // Candidate 1: 0° orientation
      if (item.wMm <= fr.w && item.hMm <= fr.h) {
        const sc = scoreCandidate(fr, item.wMm, item.hMm);
        if (isBetterScore(sc, bestScore)) {
          bestRectIdx = i;
          bestW = item.wMm;
          bestH = item.hMm;
          bestRotated = false;
          bestScore = sc;
        }
      }

      // Candidate 2: 90° orientation (skip if square)
      if (allowRotation && item.wMm !== item.hMm && item.hMm <= fr.w && item.wMm <= fr.h) {
        const sc = scoreCandidate(fr, item.hMm, item.wMm);
        if (isBetterScore(sc, bestScore)) {
          bestRectIdx = i;
          bestW = item.hMm;
          bestH = item.wMm;
          bestRotated = true;
          bestScore = sc;
        }
      }
    }

    if (bestRectIdx === -1) {
      unplaced.push({
        id: item.id,
        partIndex: item.partIndex,
        copyIndex: item.copyIndex,
        name: item.name,
        wMm: item.wMm,
        hMm: item.hMm,
        color: item.color,
        reason: 'Exceeds remaining guillotine space'
      });
      continue;
    }

    const chosen = freeRects.splice(bestRectIdx, 1)[0];
    placements.push({
      id: item.id,
      partIndex: item.partIndex,
      copyIndex: item.copyIndex,
      name: item.name,
      x: chosen.x,
      y: chosen.y,
      w: bestW,
      h: bestH,
      origW: item.wMm,
      origH: item.hMm,
      rotated: bestRotated,
      rotationDeg: bestRotated ? 90 : 0,
      color: item.color
    });

    // Exact endpoint calculation prevents any floating-point drift on fractional kerf (e.g. 0.2mm)
    const xRight = (chosen.x + bestW) + kerfMm;
    const remRightW = (chosen.x + chosen.w) - xRight;
    const yBottom = (chosen.y + bestH) + kerfMm;
    const remBottomH = (chosen.y + chosen.h) - yBottom;
    const splitHorizontally = remRightW <= remBottomH;

    if (splitHorizontally) {
      if (remRightW > 0 && bestH > 0) {
        freeRects.push({ x: xRight, y: chosen.y, w: remRightW, h: bestH });
      }
      if (chosen.w > 0 && remBottomH > 0) {
        freeRects.push({ x: chosen.x, y: yBottom, w: chosen.w, h: remBottomH });
      }
    } else {
      if (remRightW > 0 && chosen.h > 0) {
        freeRects.push({ x: xRight, y: chosen.y, w: remRightW, h: chosen.h });
      }
      if (bestW > 0 && remBottomH > 0) {
        freeRects.push({ x: chosen.x, y: yBottom, w: bestW, h: remBottomH });
      }
    }
  }

  return { placements, unplaced, freeRects };
}

/**
 * Skyline Bottom-Left 2D Bin-Packing pass using exact segment endpoints [x1, x2, y].
 * Raises the skyline monotonically over [x, (x + w) + kerfMm) to y = (y + h) + kerfMm,
 * mathematically guaranteeing strict pairwise non-overlap with >= kerfMm clearance and exact bounds.
 */
function runSkylineBottomLeftPass(sheetW, sheetH, orderedItems, kerfMm, allowRotation, edgeMargin = 0) {
  const minX = edgeMargin;
  const minY = edgeMargin;
  const maxX = sheetW - edgeMargin;
  const maxY = sheetH - edgeMargin;
  const virtualMaxX = maxX + kerfMm;

  const skyline = maxX > minX && maxY > minY
    ? [{ x1: minX, x2: virtualMaxX, y: minY }]
    : [];
  const placements = [];
  const unplaced = [];

  const evalPlacementAt = (startIdx, pw, ph) => {
    const sx = skyline[startIdx].x1;
    if (sx + pw > maxX) return null;
    const effX2 = Math.min(virtualMaxX, (sx + pw) + kerfMm);

    let baseY = minY;
    for (let j = startIdx; j < skyline.length; j++) {
      const seg = skyline[j];
      if (seg.x1 >= effX2) break;
      if (seg.y > baseY) baseY = seg.y;
    }
    if (baseY + ph > maxY) return null;

    // Compute wasted gap area underneath this placement to prefer flat seats
    let wasted = 0;
    for (let j = startIdx; j < skyline.length; j++) {
      const seg = skyline[j];
      if (seg.x1 >= effX2) break;
      const ox1 = Math.max(sx, seg.x1);
      const ox2 = Math.min(effX2, seg.x2);
      if (ox2 > ox1) wasted += (baseY - seg.y) * (ox2 - ox1);
    }

    return { sx, baseY, topY: baseY + ph, effX2, wasted };
  };

  for (const item of orderedItems) {
    let best = null;

    const orientations = [{ w: item.wMm, h: item.hMm, rotated: false }];
    if (allowRotation && item.wMm !== item.hMm) {
      orientations.push({ w: item.hMm, h: item.wMm, rotated: true });
    }

    for (const ori of orientations) {
      for (let i = 0; i < skyline.length; i++) {
        const cand = evalPlacementAt(i, ori.w, ori.h);
        if (!cand) continue;
        if (
          !best ||
          cand.topY < best.topY ||
          (cand.topY === best.topY && cand.sx < best.sx) ||
          (cand.topY === best.topY && cand.sx === best.sx && cand.wasted < best.wasted)
        ) {
          best = { ...cand, w: ori.w, h: ori.h, rotated: ori.rotated };
        }
      }
    }

    if (!best) {
      unplaced.push({
        id: item.id,
        partIndex: item.partIndex,
        copyIndex: item.copyIndex,
        name: item.name,
        wMm: item.wMm,
        hMm: item.hMm,
        color: item.color,
        reason: 'Exceeds remaining skyline space'
      });
      continue;
    }

    placements.push({
      id: item.id,
      partIndex: item.partIndex,
      copyIndex: item.copyIndex,
      name: item.name,
      x: best.sx,
      y: best.baseY,
      w: best.w,
      h: best.h,
      origW: item.wMm,
      origH: item.hMm,
      rotated: best.rotated,
      rotationDeg: best.rotated ? 90 : 0,
      color: item.color
    });

    // Update skyline segments strictly over [best.sx, best.effX2] with new height = (best.baseY + best.h) + kerfMm
    const nextY = (best.baseY + best.h) + kerfMm;
    const updated = [];
    let inserted = false;
    for (const seg of skyline) {
      if (seg.x2 <= best.sx) {
        updated.push(seg);
      } else if (seg.x1 >= best.effX2) {
        if (!inserted) {
          updated.push({ x1: best.sx, x2: best.effX2, y: nextY });
          inserted = true;
        }
        updated.push(seg);
      } else {
        if (seg.x1 < best.sx) {
          updated.push({ x1: seg.x1, x2: best.sx, y: seg.y });
        }
        if (!inserted) {
          updated.push({ x1: best.sx, x2: best.effX2, y: nextY });
          inserted = true;
        }
        if (seg.x2 > best.effX2) {
          updated.push({ x1: best.effX2, x2: seg.x2, y: seg.y });
        }
      }
    }
    if (!inserted) {
      updated.push({ x1: best.sx, x2: best.effX2, y: nextY });
    }

    // Merge consecutive skyline segments with identical y
    skyline.length = 0;
    for (const seg of updated) {
      if (seg.x2 <= seg.x1) continue;
      const prev = skyline[skyline.length - 1];
      if (prev && prev.y === seg.y && prev.x2 === seg.x1) {
        prev.x2 = seg.x2;
      } else {
        skyline.push(seg);
      }
    }
  }

  // Derive visual leftover free rectangles above the skyline for canvas rendering
  const freeRects = [];
  for (const seg of skyline) {
    const rx = seg.x1;
    const rw = Math.min(maxX, seg.x2) - rx;
    const ry = seg.y;
    const rh = maxY - ry;
    if (rw > 0 && rh > 0) {
      freeRects.push({ x: rx, y: ry, w: rw, h: rh });
    }
  }

  return { placements, unplaced, freeRects };
}

/**
 * Naive row-by-row shelf baseline (input order, 0° only, no compaction) used to calculate
 * exact % Material Saved vs Naive for single-sheet or multi-sheet jobs.
 */
function evaluateNaiveBaseline(sheetW, sheetH, instances, kerfMm) {
  const sheetArea = Math.max(1, sheetW * sheetH);
  if (!instances.length) {
    return { sheetsUsed: 0, packedCount: 0, consumedAreaMm2: 0, utilizationPct: 0, unrotatableCount: 0 };
  }

  let sheetsUsed = 1;
  let cursorX = 0;
  let rowY = 0;
  let rowH = 0;
  let lastMaxX = 0;
  let lastMaxY = 0;
  let packedCount = 0;
  let usedAreaMm2 = 0;
  let unrotatableCount = 0;

  for (const item of instances) {
    if (item.wMm > sheetW || item.hMm > sheetH) {
      // Cannot fit in 0° orientation on this sheet without 90° auto-rotation
      unrotatableCount++;
      continue;
    }
    if (cursorX > 0 && cursorX + item.wMm > sheetW) {
      rowY = (rowY + rowH) + kerfMm;
      cursorX = 0;
      rowH = 0;
    }
    if (rowY + item.hMm > sheetH) {
      sheetsUsed++;
      cursorX = 0;
      rowY = 0;
      rowH = 0;
      lastMaxX = 0;
      lastMaxY = 0;
    }
    const ex = cursorX + item.wMm;
    const ey = rowY + item.hMm;
    if (ex > lastMaxX) lastMaxX = ex;
    if (ey > lastMaxY) lastMaxY = ey;
    if (item.hMm > rowH) rowH = item.hMm;
    cursorX = ex + kerfMm;
    packedCount++;
    usedAreaMm2 += item.area;
  }

  const lastSheetEnvelope = packedCount > 0 ? Math.max(1, lastMaxX * lastMaxY) : 0;
  const effectiveSheets = (packedCount > 0 ? sheetsUsed : 0) + unrotatableCount;
  const consumedAreaMm2 =
    (packedCount > 0 ? (sheetsUsed - 1) * sheetArea + lastSheetEnvelope : 0) +
    unrotatableCount * sheetArea;
  const utilizationPct = effectiveSheets > 0
    ? Number(Math.min(100, (usedAreaMm2 / (effectiveSheets * sheetArea)) * 100).toFixed(1))
    : 0;

  return {
    sheetsUsed: effectiveSheets,
    packedCount,
    unrotatableCount,
    consumedAreaMm2: Number(consumedAreaMm2.toFixed(1)),
    utilizationPct
  };
}

function pickBetterLayout(a, b) {
  if (!a) return b;
  if (b.placements.length !== a.placements.length) {
    return b.placements.length > a.placements.length ? b : a;
  }
  if (b.usedAreaMm2 !== a.usedAreaMm2) {
    return b.usedAreaMm2 > a.usedAreaMm2 ? b : a;
  }
  if (b.envelopeAreaMm2 !== a.envelopeAreaMm2) {
    return b.envelopeAreaMm2 < a.envelopeAreaMm2 ? b : a;
  }
  return b.cutPathMm < a.cutPathMm ? b : a;
}

function runBestOfFourOnSingleSheet(offcut, instances, { kerfMm, allowRotation, kerfCompensate = false, laserMaterial = null }) {
  const edgeMargin = kerfCompensate ? kerfMm / 2 : 0;
  const orderings = [
    [...instances].sort((a, b) => (b.area - a.area) || (b.maxSide - a.maxSide)),
    [...instances].sort((a, b) => (b.maxSide - a.maxSide) || (b.area - a.area)),
    [...instances].sort((a, b) => (b.perimeter - a.perimeter) || (b.area - a.area))
  ];

  const heuristicRunners = [
    { name: 'Guillotine BSSF',     run: (ord) => runGuillotineHeuristicPass(offcut.w, offcut.h, ord, kerfMm, allowRotation, 'BSSF', edgeMargin) },
    { name: 'Guillotine BAF',      run: (ord) => runGuillotineHeuristicPass(offcut.w, offcut.h, ord, kerfMm, allowRotation, 'BAF', edgeMargin) },
    { name: 'Guillotine BLSF',     run: (ord) => runGuillotineHeuristicPass(offcut.w, offcut.h, ord, kerfMm, allowRotation, 'BLSF', edgeMargin) },
    { name: 'Skyline Bottom-Left', run: (ord) => runSkylineBottomLeftPass(offcut.w, offcut.h, ord, kerfMm, allowRotation, edgeMargin) }
  ];

  const offcutAreaMm2 = Math.max(1, offcut.w * offcut.h);
  const heuristicResults = [];
  let winner = null;

  for (const h of heuristicRunners) {
    let bestForHeuristic = null;
    for (const ord of orderings) {
      const pass = h.run(ord);
      const usedAreaMm2 = pass.placements.reduce((s, p) => s + p.w * p.h, 0);
      const envelopeAreaMm2 = computeEnvelopeAreaMm2(pass.placements);
      const cutPathMm = computeCutPathMm(pass.placements);
      const evaluated = {
        algorithm: h.name,
        ...pass,
        usedAreaMm2,
        envelopeAreaMm2,
        cutPathMm,
        utilizationPct: Number(Math.min(100, (usedAreaMm2 / offcutAreaMm2) * 100).toFixed(1))
      };
      bestForHeuristic = pickBetterLayout(bestForHeuristic, evaluated);
    }
    heuristicResults.push(bestForHeuristic);
    winner = pickBetterLayout(winner, bestForHeuristic);
  }

  const heuristicScores = heuristicResults.map((hr) => ({
    name: hr.algorithm,
    packedCount: hr.placements.length,
    utilizationPct: hr.utilizationPct,
    usedAreaMm2: hr.usedAreaMm2,
    envelopeAreaMm2: Number(hr.envelopeAreaMm2.toFixed(1)),
    cutPathMm: hr.cutPathMm,
    won: hr.algorithm === winner.algorithm
  }));

  const usedAreaMm2 = winner.usedAreaMm2;
  const utilizationPct = winner.utilizationPct;
  const wasteSavedCm2 = Number((usedAreaMm2 / 100).toFixed(1));
  const hkdSaved = Number(((wasteSavedCm2 / VIRGIN_AREA_CM2) * offcut.sheetHkd).toFixed(2));
  const virginSheetSparedHkd = winner.placements.length > 0 ? offcut.sheetHkd : 0;
  const massKg = (wasteSavedCm2 * offcut.spec.thicknessCm * offcut.spec.density) / 1000;
  const co2SavedKg = Number((massKg * offcut.spec.ef).toFixed(3));
  const cutPathMm = winner.cutPathMm;
  const laserCutTime = estimateLaserCutTime(cutPathMm, laserMaterial || offcut.mat, winner.placements.length);

  // Exact % Material Saved vs Naive baseline on the packed items
  const packedInstances = winner.placements.map((p) => ({
    wMm: p.origW,
    hMm: p.origH,
    area: p.origW * p.origH
  }));
  const naiveBaseline = evaluateNaiveBaseline(offcut.w, offcut.h, packedInstances, kerfMm);
  const optConsumedMm2 = winner.envelopeAreaMm2;
  const materialSavedVsNaivePct = naiveBaseline.consumedAreaMm2 > 0
    ? Number(Math.max(0, ((naiveBaseline.consumedAreaMm2 - optConsumedMm2) / naiveBaseline.consumedAreaMm2) * 100).toFixed(1))
    : 0;

  return {
    offcut: {
      slot: offcut.slot,
      mat: offcut.mat,
      w: offcut.w,
      h: offcut.h,
      sheetHkd: offcut.sheetHkd
    },
    algorithm: winner.algorithm,
    heuristicScores,
    placements: winner.placements,
    unplaced: winner.unplaced,
    freeRects: winner.freeRects,
    totalPartsRequested: instances.length,
    packedCount: winner.placements.length,
    allFit: instances.length > 0 && winner.unplaced.length === 0,
    kerfMm,
    kerfCompensated: Boolean(kerfCompensate),
    usedAreaMm2,
    envelopeAreaMm2: Number(winner.envelopeAreaMm2.toFixed(1)),
    offcutAreaMm2,
    utilizationPct,
    naiveBaseline,
    materialSavedVsNaivePct,
    cutPathMm,
    laserCutTime,
    wasteSavedCm2,
    hkdSaved,
    virginSheetSparedHkd,
    co2SavedKg
  };
}

/**
 * Best-of-4 Multi-Heuristic 2D Bin-Packing Algorithm (v5.0).
 * Evaluates Guillotine BSSF, Guillotine BAF, Guillotine BLSF & Skyline Bottom-Left.
 * Accepts either a single offcut object ({ slot, mat, w, h, sheetHkd })
 * or an array of offcuts (in which case it selects the tightest-fitting offcut).
 *
 * @param {object|Array<object>} offcutOrList
 * @param {Array<{name: string, wMm: number, hMm: number, qty?: number}>} partsQueue
 * @param {{ kerfMm?: number, allowRotation?: boolean, kerfCompensate?: boolean, laserMaterial?: string, multiSheet?: boolean }} [options]
 */
export function packPartsOnOffcut(offcutOrList, partsQueue, options = {}) {
  if (options.multiSheet) {
    return packPartsMultiSheet(offcutOrList, partsQueue, options);
  }
  if (Array.isArray(offcutOrList)) {
    return selectBestOffcutForParts(offcutOrList, partsQueue, options).best;
  }

  const offcut = normalizeOffcut(offcutOrList || DEFAULT_OFFCUTS[0]);
  const kerfMm = Math.max(0, Number(options.kerfMm ?? DEFAULT_LASER_KERF_MM));
  const allowRotation = options.allowRotation !== false;
  const instances = expandPartsQueue(partsQueue);

  return runBestOfFourOnSingleSheet(offcut, instances, {
    kerfMm,
    allowRotation,
    kerfCompensate: Boolean(options.kerfCompensate),
    laserMaterial: options.laserMaterial || null
  });
}

/**
 * Automatic Multi-Sheet Overflow Bin Splitting using Best-of-4 Multi-Heuristic Optimizer.
 * - When given a single offcut template, spawns additional sheets of the same size for overflow parts.
 * - When given a rack pool (Array of offcuts), picks the tightest offcut per sheet and consumes
 *   subsequent rack offcuts automatically (optionally falling back to a 900x600 virgin sheet).
 * Parts physically larger than any available sheet stay cleanly reported in `unplaced`.
 */
export function packPartsMultiSheet(offcutOrPool, partsQueue, options = {}) {
  const kerfMm = Math.max(0, Number(options.kerfMm ?? DEFAULT_LASER_KERF_MM));
  const allowRotation = options.allowRotation !== false;
  const kerfCompensate = Boolean(options.kerfCompensate);
  const edgeMargin = kerfCompensate ? kerfMm / 2 : 0;
  const laserMaterial = options.laserMaterial || null;
  const maxSheets = Math.max(1, Math.min(16, Number(options.maxSheets ?? 12)));
  const isPool = Array.isArray(offcutOrPool);
  const matFilter = options.matFilter || 'ALL';

  let availablePool = isPool
    ? offcutOrPool
        .filter((o) => matFilter === 'ALL' || o.mat === matFilter)
        .map(normalizeOffcut)
    : [];
  const templateSheet = !isPool
    ? normalizeOffcut(offcutOrPool || DEFAULT_OFFCUTS[0])
    : (availablePool[0] || normalizeOffcut(DEFAULT_OFFCUTS[0]));

  const allInstances = expandPartsQueue(partsQueue);
  let remaining = [...allInstances];
  const sheets = [];
  const oversized = [];

  const fitsSheetDimensions = (item, sheet) => {
    const uw = sheet.w - edgeMargin * 2;
    const uh = sheet.h - edgeMargin * 2;
    return (item.wMm <= uw && item.hMm <= uh) || (allowRotation && item.hMm <= uw && item.wMm <= uh);
  };

  while (remaining.length > 0 && sheets.length < maxSheets) {
    let chosenSheet = null;
    let bestRes = null;

    if (isPool && availablePool.length > 0) {
      const candidates = availablePool.map((o, idx) => ({
        idx,
        res: runBestOfFourOnSingleSheet(o, remaining, { kerfMm, allowRotation, kerfCompensate, laserMaterial })
      }));
      candidates.sort((a, b) => {
        if (a.res.allFit !== b.res.allFit) return a.res.allFit ? -1 : 1;
        if (a.res.packedCount !== b.res.packedCount) return b.res.packedCount - a.res.packedCount;
        if (a.res.utilizationPct !== b.res.utilizationPct) return b.res.utilizationPct - a.res.utilizationPct;
        return a.res.offcutAreaMm2 - b.res.offcutAreaMm2;
      });
      if (candidates[0] && candidates[0].res.packedCount > 0) {
        bestRes = candidates[0].res;
        chosenSheet = availablePool.splice(candidates[0].idx, 1)[0];
      }
    }

    if (!bestRes) {
      // Either single-sheet template mode OR scrap pool exhausted -> clone template or virgin fallback
      const nextSheet = isPool && options.fallbackToVirgin !== false
        ? normalizeOffcut({
            slot: `VIRGIN-${sheets.length + 1}`,
            mat: templateSheet.mat,
            w: VIRGIN_SHEET_W_MM,
            h: VIRGIN_SHEET_H_MM,
            sheetHkd: templateSheet.sheetHkd
          })
        : {
            ...templateSheet,
            slot: sheets.length === 0 ? templateSheet.slot : `${templateSheet.slot} #${sheets.length + 1}`
          };

      // Filter out items that physically cannot fit even on a fresh sheet
      const fitable = [];
      for (const item of remaining) {
        if (fitsSheetDimensions(item, nextSheet)) {
          fitable.push(item);
        } else {
          oversized.push({
            id: item.id,
            partIndex: item.partIndex,
            copyIndex: item.copyIndex,
            name: item.name,
            wMm: item.wMm,
            hMm: item.hMm,
            color: item.color,
            reason: `Exceeds sheet bounds (${nextSheet.w}×${nextSheet.h}mm)`
          });
        }
      }
      remaining = fitable;
      if (!remaining.length) break;

      bestRes = runBestOfFourOnSingleSheet(nextSheet, remaining, {
        kerfMm,
        allowRotation,
        kerfCompensate,
        laserMaterial
      });
      chosenSheet = nextSheet;
      if (bestRes.packedCount === 0) {
        for (const u of bestRes.unplaced) oversized.push(u);
        break;
      }
    }

    sheets.push({
      sheetNumber: sheets.length + 1,
      ...bestRes
    });

    const placedIds = new Set(bestRes.placements.map((p) => p.id));
    remaining = remaining.filter((item) => !placedIds.has(item.id));
  }

  // Any leftover items after maxSheets cap remain unplaced
  for (const item of remaining) {
    oversized.push({
      id: item.id,
      partIndex: item.partIndex,
      copyIndex: item.copyIndex,
      name: item.name,
      wMm: item.wMm,
      hMm: item.hMm,
      color: item.color,
      reason: 'Max sheet limit reached'
    });
  }

  // Ensure at least 1 sheet summary even if queue is empty or all parts oversized
  if (sheets.length === 0) {
    const emptyRes = runBestOfFourOnSingleSheet(templateSheet, [], {
      kerfMm,
      allowRotation,
      kerfCompensate,
      laserMaterial
    });
    return {
      ...emptyRes,
      sheets: [{ sheetNumber: 1, ...emptyRes }],
      sheetCount: 1,
      isMultiSheet: false,
      totalPartsRequested: allInstances.length,
      unplaced: oversized,
      allFit: false
    };
  }

  const primary = sheets[0];
  const packedCount = sheets.reduce((s, sh) => s + sh.packedCount, 0);
  const usedAreaMm2 = sheets.reduce((s, sh) => s + sh.usedAreaMm2, 0);
  const totalSheetAreaMm2 = sheets.reduce((s, sh) => s + sh.offcutAreaMm2, 0);
  const utilizationPct = Number(Math.min(100, (usedAreaMm2 / Math.max(1, totalSheetAreaMm2)) * 100).toFixed(1));
  const wasteSavedCm2 = Number((usedAreaMm2 / 100).toFixed(1));
  const hkdSaved = Number(sheets.reduce((s, sh) => s + sh.hkdSaved, 0).toFixed(2));
  const virginSheetSparedHkd = sheets.reduce((s, sh) => s + (sh.offcut.slot.startsWith('VIRGIN-') ? 0 : sh.virginSheetSparedHkd), 0);
  const co2SavedKg = Number(sheets.reduce((s, sh) => s + sh.co2SavedKg, 0).toFixed(3));
  const cutPathMm = Number(sheets.reduce((s, sh) => s + sh.cutPathMm, 0).toFixed(1));
  const laserCutTime = estimateLaserCutTime(cutPathMm, laserMaterial || primary.offcut.mat, packedCount);

  // Aggregate naive vs optimized consumed area across all sheets
  const allPackedInstances = sheets.flatMap((sh) =>
    sh.placements.map((p) => ({ wMm: p.origW, hMm: p.origH, area: p.origW * p.origH }))
  );
  const naiveBaseline = evaluateNaiveBaseline(primary.offcut.w, primary.offcut.h, allPackedInstances, kerfMm);
  const optConsumedMm2 = sheets.reduce((acc, sh, idx) => {
    const isLast = idx === sheets.length - 1;
    return acc + (isLast ? sh.envelopeAreaMm2 : sh.offcutAreaMm2);
  }, 0);
  const materialSavedVsNaivePct = naiveBaseline.consumedAreaMm2 > 0
    ? Number(Math.max(0, ((naiveBaseline.consumedAreaMm2 - optConsumedMm2) / naiveBaseline.consumedAreaMm2) * 100).toFixed(1))
    : 0;

  return {
    offcut: primary.offcut,
    algorithm: primary.algorithm,
    heuristicScores: primary.heuristicScores,
    placements: primary.placements,
    freeRects: primary.freeRects,
    sheets,
    sheetCount: sheets.length,
    isMultiSheet: sheets.length > 1,
    totalPartsRequested: allInstances.length,
    packedCount,
    unplaced: oversized,
    allFit: allInstances.length > 0 && oversized.length === 0,
    kerfMm,
    kerfCompensated: kerfCompensate,
    usedAreaMm2,
    offcutAreaMm2: primary.offcutAreaMm2,
    totalSheetAreaMm2,
    utilizationPct,
    naiveBaseline,
    materialSavedVsNaivePct,
    cutPathMm,
    laserCutTime,
    wasteSavedCm2,
    hkdSaved,
    virginSheetSparedHkd,
    co2SavedKg
  };
}

/**
 * Evaluates a multi-part queue across all available SCRAP-A01..A24 offcuts
 * and selects the tightest-fitting offcut (preserving larger offcuts for larger jobs).
 */
export function selectBestOffcutForParts(offcuts, partsQueue, options = {}) {
  const matFilter = options.matFilter || 'ALL';
  const pool = (Array.isArray(offcuts) && offcuts.length > 0 ? offcuts : DEFAULT_OFFCUTS)
    .filter((o) => matFilter === 'ALL' || o.mat === matFilter);

  const candidates = (pool.length > 0 ? pool : DEFAULT_OFFCUTS).map((offcut) =>
    packPartsOnOffcut(offcut, partsQueue, { ...options, multiSheet: false })
  );

  candidates.sort((a, b) => {
    if (a.allFit !== b.allFit) return a.allFit ? -1 : 1;
    if (a.packedCount !== b.packedCount) return b.packedCount - a.packedCount;
    if (a.utilizationPct !== b.utilizationPct) return b.utilizationPct - a.utilizationPct;
    return a.offcutAreaMm2 - b.offcutAreaMm2;
  });

  return {
    best: candidates[0] || null,
    candidates
  };
}

// ============================================================================
// 2B. KERF-COMPENSATED & MULTI-SHEET 1:1 MM .SVG & AUTOCAD R12 .DXF EXPORTERS (v5.0)
// ============================================================================

function computeExportRect(p, sheetW, sheetH, kerfMm, kerfCompensate) {
  const x = Number(p.x);
  const y = Number(p.y);
  const w = Number(p.w);
  const h = Number(p.h);
  if (!kerfCompensate || !(kerfMm > 0)) {
    return { x, y, w, h };
  }
  const half = kerfMm / 2;
  const dxLeft = Math.min(half, x);
  const dyTop = Math.min(half, y);
  const dxRight = Math.min(half, Math.max(0, sheetW - (x + w)));
  const dyBottom = Math.min(half, Math.max(0, sheetH - (y + h)));
  return {
    x: Number((x - dxLeft).toFixed(4)),
    y: Number((y - dyTop).toFixed(4)),
    w: Number((w + dxLeft + dxRight).toFixed(4)),
    h: Number((h + dyTop + dyBottom).toFixed(4))
  };
}

function resolveExportSheets(result, options = {}) {
  const hasSheets = Array.isArray(result?.sheets) && result.sheets.length > 0;
  if (hasSheets && options.exportAllSheets) {
    return result.sheets;
  }
  if (hasSheets) {
    const idx = Math.max(0, Math.min(result.sheets.length - 1, Number(options.sheetIndex ?? 0) || 0));
    return [result.sheets[idx]];
  }
  return [result];
}

/**
 * Generates an exact 1:1 millimeter cut-ready SVG for PolyU IC Epilog / Trotec laser cutters.
 * Cut paths use #FF0000 stroke with 0.01mm hairline width; supports kerf-compensated coordinates
 * and single-sheet or combined multi-sheet export.
 */
export function generateNestingSvg(result, options = {}) {
  if (!result || !result.offcut) {
    throw new TypeError('Valid nesting result with offcut is required for SVG export.');
  }
  const sheets = resolveExportSheets(result, options);
  const kerfMm = Number(options.kerfMm ?? result.kerfMm ?? 0);
  const kerfCompensate = Boolean(options.kerfCompensate ?? result.kerfCompensated);
  const sheetGapMm = Math.max(0, Number(options.sheetGapMm ?? 20));

  let totalW = 0;
  let maxH = 0;
  const offsets = [];
  for (let i = 0; i < sheets.length; i++) {
    const sw = Number(sheets[i].offcut.w) || 0;
    const sh = Number(sheets[i].offcut.h) || 0;
    offsets.push(totalW);
    totalW += sw + (i < sheets.length - 1 ? sheetGapMm : 0);
    if (sh > maxH) maxH = sh;
  }

  let partCounter = 0;
  const sheetBlocks = sheets.map((sh, sIdx) => {
    const ox = offsets[sIdx];
    const sheetW = Number(sh.offcut.w) || 0;
    const sheetH = Number(sh.offcut.h) || 0;
    const slot = String(sh.offcut.slot || `SHEET-${sIdx + 1}`).replace(/[<>&"]/g, '');
    const placements = Array.isArray(sh.placements) ? sh.placements : [];

    const cutRects = placements.map((p) => {
      partCounter++;
      const rect = computeExportRect(p, sheetW, sheetH, kerfMm, kerfCompensate);
      const x = (ox + rect.x).toFixed(3);
      const y = rect.y.toFixed(3);
      const w = rect.w.toFixed(3);
      const h = rect.h.toFixed(3);
      const label = String(p.name || `Part_${partCounter}`).replace(/[<>&"]/g, '');
      const kerfAttr = kerfCompensate ? ` data-kerf-compensated="true" data-kerf-mm="${kerfMm}"` : '';
      return `    <rect id="part-${partCounter}" data-sheet="${sIdx + 1}" data-name="${label}"${kerfAttr} x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#FF0000" stroke-width="0.01mm"/>`;
    }).join('\n');

    const labelNodes = placements.map((p) => {
      const rect = computeExportRect(p, sheetW, sheetH, kerfMm, kerfCompensate);
      const cx = (ox + rect.x + rect.w / 2).toFixed(2);
      const cy = (rect.y + rect.h / 2).toFixed(2);
      const label = String(p.name || 'Part').replace(/[<>&"]/g, '');
      const rot = p.rotated ? ' R90' : '';
      const fontSize = Math.max(2.6, Math.min(5.2, Math.min(p.w, p.h) * 0.14)).toFixed(2);
      return `    <text x="${cx}" y="${cy}" font-family="Helvetica, Arial, sans-serif" font-size="${fontSize}" fill="#000000" text-anchor="middle" dominant-baseline="middle">${label} (${p.w}x${p.h}mm${rot})</text>`;
    }).join('\n');

    return [
      `  <g id="sheet-${sIdx + 1}" data-slot="${slot}">`,
      `    <g id="sheet-boundary-${sIdx + 1}" data-layer="SHEET">`,
      `      <rect x="${ox}" y="0" width="${sheetW}" height="${sheetH}" fill="none" stroke="#0000FF" stroke-width="0.05mm" stroke-dasharray="2 2"/>`,
      `    </g>`,
      `    <g id="laser-cut-paths-${sIdx + 1}" data-layer="CUT">`,
      cutRects,
      `    </g>`,
      `    <g id="engrave-labels-${sIdx + 1}" data-layer="ENGRAVE">`,
      labelNodes,
      `    </g>`,
      `  </g>`
    ].join('\n');
  }).join('\n');

  const first = sheets[0];
  const slotMeta = String(first.offcut.slot || 'SCRAP').replace(/[<>&"]/g, '');
  const matMeta = String(first.offcut.mat || 'Unknown').replace(/[<>&"]/g, '');
  const algoMeta = String(result.algorithm || first.algorithm || 'Best-of-4').replace(/[<>&"]/g, '');

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!-- MakerLens PolyU IC v5.0 Laser-Cut File | Sheets: ${sheets.length} | Slot: ${slotMeta} | Material: ${matMeta} | Algo: ${algoMeta} | Kerf: ${kerfMm}mm (${kerfCompensate ? 'compensated' : 'nominal'}) | Util: ${result.utilizationPct ?? 0}% -->`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}mm" height="${maxH}mm" viewBox="0 0 ${totalW} ${maxH}">`,
    sheetBlocks,
    `</svg>`
  ].join('\n');
}

/**
 * Generates individual 1:1 mm cut-ready .SVG files for every sheet in a multi-sheet nesting run.
 */
export function generateMultiSheetNestingSvgs(result, options = {}) {
  const sheets = Array.isArray(result?.sheets) && result.sheets.length > 0 ? result.sheets : [result];
  return sheets.map((sh, idx) => {
    const slotSlug = String(sh.offcut.slot || `sheet-${idx + 1}`).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    return {
      sheetNumber: idx + 1,
      slot: sh.offcut.slot,
      filename: `makerlens-s${idx + 1}-${slotSlug}-${sh.offcut.w}x${sh.offcut.h}mm.svg`,
      svg: generateNestingSvg(sh, { ...options, exportAllSheets: false, sheetIndex: 0 })
    };
  });
}

/**
 * Generates a clean AutoCAD R12 (AC1009) ASCII .DXF file with 1:1 mm coordinates,
 * bottom-left CAD origin (Y-flipped), SHEET layer (ACI 5 blue), and CUT layer (ACI 1 red).
 * Supports kerf-compensated cut paths and single-sheet or combined multi-sheet export.
 */
export function generateNestingDxf(result, options = {}) {
  if (!result || !result.offcut) {
    throw new TypeError('Valid nesting result with offcut is required for DXF export.');
  }
  const sheets = resolveExportSheets(result, options);
  const kerfMm = Number(options.kerfMm ?? result.kerfMm ?? 0);
  const kerfCompensate = Boolean(options.kerfCompensate ?? result.kerfCompensated);
  const sheetGapMm = Math.max(0, Number(options.sheetGapMm ?? 20));

  let totalW = 0;
  let maxH = 0;
  const offsets = [];
  for (let i = 0; i < sheets.length; i++) {
    const sw = Number(sheets[i].offcut.w) || 0;
    const sh = Number(sheets[i].offcut.h) || 0;
    offsets.push(totalW);
    totalW += sw + (i < sheets.length - 1 ? sheetGapMm : 0);
    if (sh > maxH) maxH = sh;
  }

  const lines = [
    '999', `MakerLens PolyU IC v5.0 | Sheets=${sheets.length} | Kerf=${kerfMm}mm | KerfCompensated=${kerfCompensate}`,
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER', '1', 'AC1009',
    '9', '$INSUNITS', '70', '4',
    '9', '$EXTMIN', '10', '0.000', '20', '0.000', '30', '0.000',
    '9', '$EXTMAX', '10', totalW.toFixed(3), '20', maxH.toFixed(3), '30', '0.000',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'TABLES',
    '0', 'TABLE',
    '2', 'LAYER',
    '70', '2',
    '0', 'LAYER', '2', 'SHEET', '70', '0', '62', '5', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'CUT', '70', '0', '62', '1', '6', 'CONTINUOUS',
    '0', 'ENDTAB',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES'
  ];

  const pushLine = (layer, color, x1, y1, x2, y2) => {
    lines.push(
      '0', 'LINE',
      '8', layer,
      '62', String(color),
      '10', Number(x1).toFixed(3),
      '20', Number(y1).toFixed(3),
      '30', '0.000',
      '11', Number(x2).toFixed(3),
      '21', Number(y2).toFixed(3),
      '31', '0.000'
    );
  };

  const pushRect = (layer, color, x, y, w, h) => {
    pushLine(layer, color, x, y, x + w, y);
    pushLine(layer, color, x + w, y, x + w, y + h);
    pushLine(layer, color, x + w, y + h, x, y + h);
    pushLine(layer, color, x, y + h, x, y);
  };

  sheets.forEach((sh, sIdx) => {
    const ox = offsets[sIdx];
    const sheetW = Number(sh.offcut.w) || 0;
    const sheetH = Number(sh.offcut.h) || 0;
    const placements = Array.isArray(sh.placements) ? sh.placements : [];

    // Stock sheet reference boundary (Layer SHEET, blue)
    pushRect('SHEET', 5, ox, 0, sheetW, sheetH);

    // Packed parts converted from top-left screen coords to bottom-left CAD coords (Layer CUT, red)
    for (const p of placements) {
      const rect = computeExportRect(p, sheetW, sheetH, kerfMm, kerfCompensate);
      const cadY = sheetH - (rect.y + rect.h);
      pushRect('CUT', 1, ox + rect.x, cadY, rect.w, rect.h);
    }
  });

  lines.push('0', 'ENDSEC', '0', 'EOF', '');
  return lines.join('\r\n');
}

/**
 * Generates individual AutoCAD R12 .DXF files for every sheet in a multi-sheet nesting run.
 */
export function generateMultiSheetNestingDxfs(result, options = {}) {
  const sheets = Array.isArray(result?.sheets) && result.sheets.length > 0 ? result.sheets : [result];
  return sheets.map((sh, idx) => {
    const slotSlug = String(sh.offcut.slot || `sheet-${idx + 1}`).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    return {
      sheetNumber: idx + 1,
      slot: sh.offcut.slot,
      filename: `makerlens-s${idx + 1}-${slotSlug}-${sh.offcut.w}x${sh.offcut.h}mm-r12.dxf`,
      dxf: generateNestingDxf(sh, { ...options, exportAllSheets: false, sheetIndex: 0 })
    };
  });
}

// ============================================================================
// 3. PURE-JS ISO/IEC 18004 REED-SOLOMON QR CODE MATRIX & SVG GENERATOR
// ============================================================================

// GF(256) exp/log lookup tables with QR primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

export function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

export function rsGeneratorPoly(ecCount) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecCount; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

export function rsComputeRemainder(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j++) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    rem[ecCount - 1] = gfMul(gen[ecCount], factor);
  }
  return rem;
}

// ISO/IEC 18004 ECC Level L capacity table for Versions 1..6 (Byte mode)
const QR_VERSIONS_L = [
  { version: 1, size: 21, totalDataCw: 19,  ecPerBlock: 7,  blocks: 1, maxBytes: 17,  align: [] },
  { version: 2, size: 25, totalDataCw: 34,  ecPerBlock: 10, blocks: 1, maxBytes: 32,  align: [6, 18] },
  { version: 3, size: 29, totalDataCw: 55,  ecPerBlock: 15, blocks: 1, maxBytes: 53,  align: [6, 22] },
  { version: 4, size: 33, totalDataCw: 80,  ecPerBlock: 20, blocks: 1, maxBytes: 78,  align: [6, 26] },
  { version: 5, size: 37, totalDataCw: 108, ecPerBlock: 26, blocks: 1, maxBytes: 106, align: [6, 30] },
  { version: 6, size: 41, totalDataCw: 136, ecPerBlock: 18, blocks: 2, maxBytes: 134, align: [6, 34] }
];

function utf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const arr = [];
  for (let i = 0; i < str.length; i++) arr.push(str.charCodeAt(i) & 0xff);
  return new Uint8Array(arr);
}

function buildCodewords(bytes, verSpec) {
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Byte mode indicator (0100) + 8-bit char count + payload bytes
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

  const dataBitCap = verSpec.totalDataCw * 8;
  // Terminator (up to 4 zero bits)
  const termLen = Math.min(4, dataBitCap - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);
  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = new Uint8Array(verSpec.totalDataCw);
  const usedBytes = bits.length / 8;
  for (let i = 0; i < usedBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
    dataBytes[i] = b;
  }
  // Alternate ISO pad codewords 0xEC, 0x11
  for (let i = usedBytes; i < verSpec.totalDataCw; i++) {
    dataBytes[i] = (i - usedBytes) % 2 === 0 ? 0xec : 0x11;
  }

  // Split into RS blocks, compute ECC, and interleave
  const blockDataLen = verSpec.totalDataCw / verSpec.blocks;
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < verSpec.blocks; b++) {
    const slice = dataBytes.subarray(b * blockDataLen, (b + 1) * blockDataLen);
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeRemainder(slice, verSpec.ecPerBlock));
  }

  const finalCodewords = [];
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < verSpec.blocks; b++) finalCodewords.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < verSpec.ecPerBlock; i++) {
    for (let b = 0; b < verSpec.blocks; b++) finalCodewords.push(ecBlocks[b][i]);
  }

  return {
    codewords: new Uint8Array(finalCodewords),
    dataBlocks,
    ecBlocks
  };
}

function drawFormatBits(matrix, size, mask) {
  // ECC Level L = 0b01; BCH(15,5) generator 0x537; XOR mask 0x5412
  const data = (0b01 << 3) | (mask & 7);
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
  const format = ((data << 10) | rem) ^ 0x5412;

  const bit = (idx) => (format >>> idx) & 1;

  // Copy 1: top-left (bits 14..7 across row 8, bits 6..0 up col 8)
  const row8Cols = [0, 1, 2, 3, 4, 5, 7, 8];
  for (let i = 0; i < 8; i++) matrix[8][row8Cols[i]] = bit(14 - i);
  const col8Rows = [7, 5, 4, 3, 2, 1, 0];
  for (let i = 0; i < 7; i++) matrix[col8Rows[i]][8] = bit(6 - i);

  // Copy 2: bottom-left (bits 14..8) & top-right (bits 7..0)
  for (let i = 0; i < 7; i++) matrix[size - 1 - i][8] = bit(14 - i);
  for (let i = 0; i < 8; i++) matrix[8][size - 8 + i] = bit(7 - i);

  // Mandatory fixed dark module at (4*version + 9, 8) === (size - 8, 8)
  matrix[size - 8][8] = 1;
  return format;
}

function maskCondition(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function evaluatePenalty(matrix, size) {
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in row or col
  for (let r = 0; r < size; r++) {
    let runVal = matrix[r][0], runLen = 1;
    for (let c = 1; c < size; c++) {
      if (matrix[r][c] === runVal) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runVal = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runVal = matrix[0][c], runLen = 1;
    for (let r = 1; r < size; r++) {
      if (matrix[r][c] === runVal) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runVal = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 same-color blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = matrix[r][c];
      if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 3: finder-like 1:1:3:1:1 patterns with 4-module light margin
  const patA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const patB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - 11; c++) {
      let mA = true, mB = true;
      for (let k = 0; k < 11; k++) {
        if (matrix[r][c + k] !== patA[k]) mA = false;
        if (matrix[r][c + k] !== patB[k]) mB = false;
      }
      if (mA || mB) penalty += 40;
    }
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r <= size - 11; r++) {
      let mA = true, mB = true;
      for (let k = 0; k < 11; k++) {
        if (matrix[r + k][c] !== patA[k]) mA = false;
        if (matrix[r + k][c] !== patB[k]) mB = false;
      }
      if (mA || mB) penalty += 40;
    }
  }

  // Rule 4: dark module balance around 50%
  let dark = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) dark += matrix[r][c];
  }
  const pct = (dark * 100) / (size * size);
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return penalty;
}

/**
 * Encodes an arbitrary UTF-8 string (up to 134 bytes) into a standard ISO/IEC 18004
 * ECC-L QR Code matrix (auto-selecting Version 1..6 and optimal mask 0..7).
 */
export function encodeQrMatrix(text) {
  const payload = String(text ?? '');
  const bytes = utf8Bytes(payload);
  const verSpec = QR_VERSIONS_L.find((v) => bytes.length <= v.maxBytes);
  if (!verSpec) {
    throw new RangeError(`QR payload exceeds 134-byte V6-L limit (${bytes.length} bytes).`);
  }

  const { version, size, align } = verSpec;
  const { codewords, dataBlocks, ecBlocks } = buildCodewords(bytes, verSpec);

  const base = Array.from({ length: size }, () => new Uint8Array(size));
  const isFn = Array.from({ length: size }, () => new Uint8Array(size));

  const setFn = (r, c, val) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      base[r][c] = val ? 1 : 0;
      isFn[r][c] = 1;
    }
  };

  // 1. Three 7x7 Finder Patterns + 1-module white separators
  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        setFn(r, c, inside && dist !== 2 ? 1 : 0);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // 2. Timing Patterns (row 6 and col 6)
  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0 ? 1 : 0);
    setFn(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // 3. Alignment Patterns (Version 2..6)
  for (const ar of align) {
    for (const ac of align) {
      if (isFn[ar][ac]) continue; // skip coordinates overlapping finder patterns
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFn(ar + dr, ac + dc, dist !== 1 ? 1 : 0);
        }
      }
    }
  }

  // 4. Reserve Format Information strips + Fixed Dark Module
  for (let i = 0; i <= 8; i++) {
    if (!isFn[8][i]) setFn(8, i, 0);
    if (!isFn[i][8]) setFn(i, 8, 0);
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFn[8][i]) setFn(8, i, 0);
    if (!isFn[i][8]) setFn(i, 8, 0);
  }
  setFn(size - 8, 8, 1);

  // 5. Place data + ECC bits in standard upward/downward 2-column zigzag
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5; // skip vertical timing column
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let offset = 0; offset < 2; offset++) {
        const c = rightCol - offset;
        if (isFn[r][c]) continue;
        let bit = 0;
        if (bitIndex < totalBits) {
          bit = (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
          bitIndex++;
        }
        base[r][c] = bit;
      }
    }
    upward = !upward;
  }

  // 6. Test all 8 ISO masks and choose minimum penalty score
  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestMatrix = null;
  let bestFormatBits = 0;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = base.map((row) => new Uint8Array(row));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFn[r][c] && maskCondition(mask, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    const formatBits = drawFormatBits(candidate, size, mask);
    const penalty = evaluatePenalty(candidate, size);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestMatrix = candidate;
      bestFormatBits = formatBits;
    }
  }

  return {
    version,
    size,
    ecc: 'L',
    mask: bestMask,
    formatBits: bestFormatBits,
    url: payload,
    matrix: bestMatrix,
    dataBlocks,
    ecBlocks,
    codewords
  };
}

function escapeXmlAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Resolves a PolyU IC Zone code (e.g. 'A1', 'B2', 'C3', 'D1') to its canonical deep-link URL.
 */
export function buildBenchZoneUrl(zoneOrUrl) {
  const raw = String(zoneOrUrl || 'A1').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  const zone = raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return `${BASE_PWA_URL}?tab=copilot&zone=${zone}`;
}

/**
 * Generates a crisp, scannable, print-ready ISO/IEC 18004 QR Code SVG string for a
 * PolyU IC Zone (A1, B2, C3, D1, etc.) or custom URL.
 */
export function generateBenchQrSvg(zoneOrUrl, options = {}) {
  const raw = String(zoneOrUrl || 'A1').trim();
  const isUrl = /^https?:\/\//i.test(raw);
  const zone = isUrl
    ? (raw.match(/[?&]zone=([A-Z0-9_-]+)/i)?.[1]?.toUpperCase() || 'CUSTOM')
    : raw.toUpperCase();
  const url = buildBenchZoneUrl(raw);
  const qr = encodeQrMatrix(url);

  const quietZone = Math.max(4, Number(options.quietZone ?? 4));
  const fg = options.fg || '#000000';
  const bg = options.bg || '#ffffff';
  const widthAttr = options.pixelSize ? ` width="${options.pixelSize}" height="${options.pixelSize}"` : '';
  const total = qr.size + quietZone * 2;

  // Compact path merging every dark module into a single crisp SVG <path>
  const pathParts = [];
  for (let r = 0; r < qr.size; r++) {
    let c = 0;
    while (c < qr.size) {
      if (qr.matrix[r][c] === 1) {
        const startC = c;
        while (c < qr.size && qr.matrix[r][c] === 1) c++;
        const runLen = c - startC;
        pathParts.push(`M${startC + quietZone} ${r + quietZone}h${runLen}v1h-${runLen}z`);
      } else {
        c++;
      }
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}"${widthAttr} ` +
    `shape-rendering="crispEdges" role="img" aria-label="MakerLens Zone ${escapeXmlAttr(zone)} QR Code" ` +
    `data-zone="${escapeXmlAttr(zone)}" data-qr-version="${qr.version}" data-qr-size="${qr.size}" ` +
    `data-url="${escapeXmlAttr(url)}">` +
    `<title>PolyU IC Zone ${escapeXmlAttr(zone)} — ${escapeXmlAttr(url)}</title>` +
    `<rect width="${total}" height="${total}" fill="${escapeXmlAttr(bg)}"/>` +
    `<path d="${pathParts.join('')}" fill="${escapeXmlAttr(fg)}"/>` +
    `</svg>`
  );
}

// ============================================================================
// 4. AUDITED POLYU IC LAB ROI & PAYBACK MODEL
// ============================================================================

/**
 * Computes PolyU IC Maker Lab operational relief, virgin sheet savings,
 * avoided embodied carbon, and payback weeks on the HK$2,360 Pilot BOM.
 */
export function computeRoiMetrics({ visitsWk = 320, deflectPct = 0.65, reusePct = 0.28, bomHkd = PILOT_BOM_HKD } = {}) {
  const visits = Math.max(0, Number(visitsWk) || 0);
  const deflect = deflectPct > 1 ? deflectPct / 100 : Math.max(0, Number(deflectPct) || 0);
  const reuse = reusePct > 1 ? reusePct / 100 : Math.max(0, Number(reusePct) || 0);
  const bom = Math.max(1, Number(bomHkd) || PILOT_BOM_HKD);

  // 13-week IC teaching term; 55% visits trigger routine tool/SOP query averaging 2.2 min tech time
  const queriesSavedWk = visits * 0.55 * deflect;
  const techHrsWk = (queriesSavedWk * 2.2) / 60;
  const techHrsTerm = Number((techHrsWk * 13).toFixed(1));

  // Material savings across 32 active lab weeks/yr (~35% visits cut small acrylic/ply parts)
  const divertedCutsWk = visits * 0.35 * reuse;
  const avgSavedPerDivertedCutHkd = 11.6;
  const hkdSavedWk = divertedCutsWk * avgSavedPerDivertedCutHkd;
  const hkdSavedYr = Math.round(hkdSavedWk * 32);

  // Embodied carbon avoided: 0.148 kgCO2e/diverted cut + 16.8 kg sorted mono-PLA * 2.1 kgCO2e/kg
  const co2Yr = Number(((divertedCutsWk * 0.148 * 32) + 16.8 * 2.1).toFixed(1));

  // Combined operational value/wk (IC tech benchmark HK$165/hr + material savings/wk)
  const combinedValueWk = (techHrsWk * 165) + hkdSavedWk;
  const combinedPaybackWks = Number(Math.max(0.8, bom / Math.max(1, combinedValueWk)).toFixed(1));
  const materialOnlyPaybackWks = Number(Math.max(1.5, bom / Math.max(1, hkdSavedWk)).toFixed(1));

  return {
    visitsWk: visits,
    deflectPct: deflect,
    reusePct: reuse,
    bomHkd: bom,
    queriesSavedWk: Number(queriesSavedWk.toFixed(1)),
    techHrsWk: Number(techHrsWk.toFixed(2)),
    techHrsTerm,
    divertedCutsWk: Number(divertedCutsWk.toFixed(1)),
    hkdSavedWk: Number(hkdSavedWk.toFixed(2)),
    hkdSavedYr,
    co2Yr,
    combinedPaybackWks,
    materialOnlyPaybackWks
  };
}
