/**
 * MakerLens v3.0 — Zero-Dependency Modular Nesting, QR & ROI Engine
 * PolyU Industrial Centre (IC) IE Maker Lab Solutions Challenge 2026/27 (Entry IEML-CHA-22)
 *
 * Pure ES Module compatible with both modern browsers (<script type="module">)
 * and Node.js built-in test runner (node --test).
 *
 * Exports:
 *  - Shared PolyU IC material specs, offcut defaults, bench zones & ROI calculator
 *  - Single-part 0°/90° CAD offcut fit evaluator (evaluateSinglePartFit)
 *  - Multi-part 2D Guillotine Bin-Packing engine (packPartsOnOffcut, selectBestOffcutForParts)
 *  - ISO/IEC 18004 Pure-JS Reed-Solomon QR Code Matrix & SVG generator (encodeQrMatrix, generateBenchQrSvg)
 */

export const VIRGIN_SHEET_W_MM = 900;
export const VIRGIN_SHEET_H_MM = 600;
export const VIRGIN_AREA_CM2 = (VIRGIN_SHEET_W_MM * VIRGIN_SHEET_H_MM) / 100; // 5400 cm²
export const PILOT_BOM_HKD = 2360;
export const BASE_PWA_URL = 'https://walligun.github.io/makerlens-polyu/';

export const MATERIAL_SPECS = {
  acrylic_3mm:   { key: 'acrylic_3mm',   label: '3mm Clear Cast Acrylic',  thicknessCm: 0.3, density: 1.19, ef: 3.40, sheetHkd: 135 },
  acrylic_5mm:   { key: 'acrylic_5mm',   label: '5mm Matte Black Acrylic', thicknessCm: 0.5, density: 1.19, ef: 3.40, sheetHkd: 210 },
  birch_ply_5mm: { key: 'birch_ply_5mm', label: '5mm Birch Plywood',       thicknessCm: 0.5, density: 0.68, ef: 1.10, sheetHkd: 95  },
  mdf_3mm:       { key: 'mdf_3mm',       label: '3mm MDF Board',           thicknessCm: 0.3, density: 0.75, ef: 0.95, sheetHkd: 58  }
};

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
// 2. MULTI-PART 2D GUILLOTINE BIN-PACKING ALGORITHM (BSSF + SAS)
// ============================================================================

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
    const qty = Math.max(0, Math.min(24, Math.floor(Number(part.qty ?? 1) || 0)));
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
        color
      });
    }
  });
  return instances;
}

/**
 * Single pass of 2D Guillotine Bin-Packing using Best Short Side Fit (BSSF)
 * with Best Area Fit (BAF) tie-breaking and Shorter Axis Split (SAS).
 * Guarantees strict pairwise non-overlap (with >= kerfMm clearance) and full bounds containment.
 */
function runGuillotinePass(sheetW, sheetH, orderedItems, kerfMm, allowRotation) {
  const freeRects = [{ x: 0, y: 0, w: sheetW, h: sheetH }];
  const placements = [];
  const unplaced = [];

  for (const item of orderedItems) {
    let bestRectIdx = -1;
    let bestW = 0;
    let bestH = 0;
    let bestRotated = false;
    let bestShortSide = Infinity;
    let bestAreaFit = Infinity;

    for (let i = 0; i < freeRects.length; i++) {
      const fr = freeRects[i];

      // Candidate 1: 0° orientation
      if (item.wMm <= fr.w && item.hMm <= fr.h) {
        const leftoverH = fr.w - item.wMm;
        const leftoverV = fr.h - item.hMm;
        const shortSide = Math.min(leftoverH, leftoverV);
        const areaFit = fr.w * fr.h - item.area;
        if (
          shortSide < bestShortSide ||
          (shortSide === bestShortSide && areaFit < bestAreaFit)
        ) {
          bestRectIdx = i;
          bestW = item.wMm;
          bestH = item.hMm;
          bestRotated = false;
          bestShortSide = shortSide;
          bestAreaFit = areaFit;
        }
      }

      // Candidate 2: 90° orientation (skip if square)
      if (allowRotation && item.wMm !== item.hMm && item.hMm <= fr.w && item.wMm <= fr.h) {
        const leftoverH = fr.w - item.hMm;
        const leftoverV = fr.h - item.wMm;
        const shortSide = Math.min(leftoverH, leftoverV);
        const areaFit = fr.w * fr.h - item.area;
        if (
          shortSide < bestShortSide ||
          (shortSide === bestShortSide && areaFit < bestAreaFit)
        ) {
          bestRectIdx = i;
          bestW = item.hMm;
          bestH = item.wMm;
          bestRotated = true;
          bestShortSide = shortSide;
          bestAreaFit = areaFit;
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

    // Guillotine Split with explicit kerf clearance gap between adjacent cuts.
    // Both resulting rectangles remain strictly disjoint and strictly inside `chosen`.
    const remRightW = chosen.w - bestW - kerfMm;
    const remBottomH = chosen.h - bestH - kerfMm;
    const splitHorizontally = remRightW <= remBottomH;

    if (splitHorizontally) {
      // Horizontal cut along y = chosen.y + bestH
      if (remRightW > 0 && bestH > 0) {
        freeRects.push({
          x: chosen.x + bestW + kerfMm,
          y: chosen.y,
          w: remRightW,
          h: bestH
        });
      }
      if (chosen.w > 0 && remBottomH > 0) {
        freeRects.push({
          x: chosen.x,
          y: chosen.y + bestH + kerfMm,
          w: chosen.w,
          h: remBottomH
        });
      }
    } else {
      // Vertical cut along x = chosen.x + bestW
      if (remRightW > 0 && chosen.h > 0) {
        freeRects.push({
          x: chosen.x + bestW + kerfMm,
          y: chosen.y,
          w: remRightW,
          h: chosen.h
        });
      }
      if (bestW > 0 && remBottomH > 0) {
        freeRects.push({
          x: chosen.x,
          y: chosen.y + bestH + kerfMm,
          w: bestW,
          h: remBottomH
        });
      }
    }
  }

  return { placements, unplaced, freeRects };
}

/**
 * Multi-Part 2D Guillotine Bin-Packing Algorithm.
 * Accepts either a single offcut object ({ slot, mat, w, h, sheetHkd })
 * or an array of offcuts (in which case it selects the tightest-fitting offcut).
 *
 * @param {object|Array<object>} offcutOrList
 * @param {Array<{name: string, wMm: number, hMm: number, qty?: number}>} partsQueue
 * @param {{ kerfMm?: number, allowRotation?: boolean }} [options]
 */
export function packPartsOnOffcut(offcutOrList, partsQueue, options = {}) {
  if (Array.isArray(offcutOrList)) {
    return selectBestOffcutForParts(offcutOrList, partsQueue, options).best;
  }

  const offcut = normalizeOffcut(offcutOrList || DEFAULT_OFFCUTS[0]);
  const kerfMm = Math.max(0, Number(options.kerfMm ?? 3));
  const allowRotation = options.allowRotation !== false;
  const instances = expandPartsQueue(partsQueue);

  // Evaluate two deterministic FFD ordering strategies and keep the tighter layout
  const byAreaDesc = [...instances].sort((a, b) => (b.area - a.area) || (b.maxSide - a.maxSide));
  const byMaxSideDesc = [...instances].sort((a, b) => (b.maxSide - a.maxSide) || (b.area - a.area));

  const passA = runGuillotinePass(offcut.w, offcut.h, byAreaDesc, kerfMm, allowRotation);
  const passB = runGuillotinePass(offcut.w, offcut.h, byMaxSideDesc, kerfMm, allowRotation);

  const areaA = passA.placements.reduce((s, p) => s + p.w * p.h, 0);
  const areaB = passB.placements.reduce((s, p) => s + p.w * p.h, 0);

  const bestPass =
    passB.placements.length > passA.placements.length ||
    (passB.placements.length === passA.placements.length && areaB > areaA)
      ? passB
      : passA;

  const usedAreaMm2 = bestPass.placements.reduce((sum, p) => sum + p.w * p.h, 0);
  const offcutAreaMm2 = Math.max(1, offcut.w * offcut.h);
  const utilizationPct = Number(Math.min(100, (usedAreaMm2 / offcutAreaMm2) * 100).toFixed(1));
  const wasteSavedCm2 = Number((usedAreaMm2 / 100).toFixed(1));
  const hkdSaved = Number(((wasteSavedCm2 / VIRGIN_AREA_CM2) * offcut.sheetHkd).toFixed(2));
  const virginSheetSparedHkd = bestPass.placements.length > 0 ? offcut.sheetHkd : 0;
  const massKg = (wasteSavedCm2 * offcut.spec.thicknessCm * offcut.spec.density) / 1000;
  const co2SavedKg = Number((massKg * offcut.spec.ef).toFixed(3));

  return {
    offcut: {
      slot: offcut.slot,
      mat: offcut.mat,
      w: offcut.w,
      h: offcut.h,
      sheetHkd: offcut.sheetHkd
    },
    placements: bestPass.placements,
    unplaced: bestPass.unplaced,
    freeRects: bestPass.freeRects,
    totalPartsRequested: instances.length,
    packedCount: bestPass.placements.length,
    allFit: instances.length > 0 && bestPass.unplaced.length === 0,
    kerfMm,
    usedAreaMm2,
    offcutAreaMm2,
    utilizationPct,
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
    packPartsOnOffcut(offcut, partsQueue, options)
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
// 2B. LASER-CUTTER 1:1 MM .SVG & AUTOCAD R12 .DXF VECTOR EXPORTERS (v4.5)
// ============================================================================

/**
 * Generates an exact 1:1 millimeter cut-ready SVG for PolyU IC Epilog / Trotec laser cutters.
 * Cut paths use #FF0000 stroke with 0.01mm hairline width; sheet perimeter & labels stay separate.
 */
export function generateNestingSvg(result) {
  if (!result || !result.offcut) {
    throw new TypeError('Valid nesting result with offcut is required for SVG export.');
  }
  const sheetW = Number(result.offcut.w) || 0;
  const sheetH = Number(result.offcut.h) || 0;
  const slot = String(result.offcut.slot || 'SCRAP').replace(/[<>&"]/g, '');
  const mat = String(result.offcut.mat || 'Unknown').replace(/[<>&"]/g, '');
  const kerfMm = Number(result.kerfMm ?? 0);
  const placements = Array.isArray(result.placements) ? result.placements : [];

  const cutRects = placements.map((p, idx) => {
    const x = Number(p.x).toFixed(3);
    const y = Number(p.y).toFixed(3);
    const w = Number(p.w).toFixed(3);
    const h = Number(p.h).toFixed(3);
    const label = String(p.name || `Part_${idx + 1}`).replace(/[<>&"]/g, '');
    return `    <rect id="part-${idx + 1}" data-name="${label}" x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#FF0000" stroke-width="0.01mm"/>`;
  }).join('\n');

  const labelNodes = placements.map((p) => {
    const cx = (Number(p.x) + Number(p.w) / 2).toFixed(2);
    const cy = (Number(p.y) + Number(p.h) / 2).toFixed(2);
    const label = String(p.name || 'Part').replace(/[<>&"]/g, '');
    const rot = p.rotated ? ' R90' : '';
    const fontSize = Math.max(2.6, Math.min(5.2, Math.min(p.w, p.h) * 0.14)).toFixed(2);
    return `    <text x="${cx}" y="${cy}" font-family="Helvetica, Arial, sans-serif" font-size="${fontSize}" fill="#000000" text-anchor="middle" dominant-baseline="middle">${label} (${p.w}x${p.h}mm${rot})</text>`;
  }).join('\n');

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!-- MakerLens PolyU IC v4.5 Laser-Cut File | Slot: ${slot} | Material: ${mat} | Kerf: ${kerfMm}mm | Util: ${result.utilizationPct ?? 0}% -->`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}mm" height="${sheetH}mm" viewBox="0 0 ${sheetW} ${sheetH}">`,
    `  <g id="sheet-boundary" data-layer="SHEET">`,
    `    <rect x="0" y="0" width="${sheetW}" height="${sheetH}" fill="none" stroke="#0000FF" stroke-width="0.05mm" stroke-dasharray="2 2"/>`,
    `  </g>`,
    `  <g id="laser-cut-paths" data-layer="CUT">`,
    cutRects,
    `  </g>`,
    `  <g id="engrave-labels" data-layer="ENGRAVE">`,
    labelNodes,
    `  </g>`,
    `</svg>`
  ].join('\n');
}

/**
 * Generates a clean AutoCAD R12 (AC1009) ASCII .DXF file with 1:1 mm coordinates,
 * bottom-left CAD origin (Y-flipped), SHEET layer (ACI 5 blue), and CUT layer (ACI 1 red)
 * using universal R12 LINE entities compatible with Epilog, Trotec, LightBurn & LibreCAD.
 */
export function generateNestingDxf(result) {
  if (!result || !result.offcut) {
    throw new TypeError('Valid nesting result with offcut is required for DXF export.');
  }
  const sheetW = Number(result.offcut.w) || 0;
  const sheetH = Number(result.offcut.h) || 0;
  const placements = Array.isArray(result.placements) ? result.placements : [];

  const lines = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER', '1', 'AC1009',
    '9', '$INSUNITS', '70', '4',
    '9', '$EXTMIN', '10', '0.000', '20', '0.000', '30', '0.000',
    '9', '$EXTMAX', '10', sheetW.toFixed(3), '20', sheetH.toFixed(3), '30', '0.000',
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

  // Stock sheet reference boundary (Layer SHEET, blue)
  pushRect('SHEET', 5, 0, 0, sheetW, sheetH);

  // Packed parts converted from top-left screen coords to bottom-left CAD coords (Layer CUT, red)
  for (const p of placements) {
    const x = Number(p.x);
    const w = Number(p.w);
    const h = Number(p.h);
    const cadY = sheetH - (Number(p.y) + h);
    pushRect('CUT', 1, x, cadY, w, h);
  }

  lines.push('0', 'ENDSEC', '0', 'EOF', '');
  return lines.join('\r\n');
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
