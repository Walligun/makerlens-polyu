import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  VIRGIN_AREA_CM2,
  PILOT_BOM_HKD,
  DEFAULT_LASER_KERF_MM,
  LASER_CUT_PROFILES,
  NESTING_HEURISTICS,
  DEFAULT_OFFCUTS,
  IC_BENCH_ZONES,
  evaluateSinglePartFit,
  estimateLaserCutTime,
  packPartsOnOffcut,
  packPartsMultiSheet,
  selectBestOffcutForParts,
  generateNestingSvg,
  generateMultiSheetNestingSvgs,
  generateNestingDxf,
  generateMultiSheetNestingDxfs,
  encodeQrMatrix,
  generateBenchQrSvg,
  buildBenchZoneUrl,
  computeRoiMetrics,
  gfMul
} from '../js/nesting-and-qr.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Helper: verify Reed-Solomon codeword polynomial P(alpha^k) === 0 for k = 0..ecLen-1
function verifyRsSyndromeZero(dataBlock, ecBlock) {
  const full = new Uint8Array(dataBlock.length + ecBlock.length);
  full.set(dataBlock, 0);
  full.set(ecBlock, dataBlock.length);

  // Build alpha^k sequentially via gfMul(alpha, 2)
  let root = 1;
  for (let k = 0; k < ecBlock.length; k++) {
    let val = 0;
    for (let i = 0; i < full.length; i++) {
      val = gfMul(val, root) ^ full[i];
    }
    assert.equal(val, 0, `Reed-Solomon syndrome at alpha^${k} must be 0, got ${val}`);
    root = gfMul(root, 2);
  }
}

test('1. Single-part 0° CAD nesting fit & kerf margin calculation', () => {
  const offcut = { slot: 'SCRAP-A05', mat: '3mm Clear Cast Acrylic', w: 240, h: 175, sheetHkd: 135 };
  const fit = evaluateSinglePartFit(offcut, 180, 120, 3, '3mm Clear Cast Acrylic');

  assert.equal(fit.fits, true);
  assert.equal(fit.rotated, false);
  assert.equal(fit.orientationDeg, 0);
  assert.equal(fit.utilPct, Number((((180 * 120) / (240 * 175)) * 100).toFixed(1)));
  assert.equal(fit.wasteSavedCm2, 216.0);
  assert.ok(fit.proRataHkd >= 8 && fit.sheetHkd === 135);

  // Exact boundary check with +3 mm kerf: 238 + 3 = 241 > 240 must NOT fit
  const tooTight = evaluateSinglePartFit(offcut, 238, 120, 3, 'ALL');
  assert.equal(tooTight.fits, false);
});

test('2. Single-part 90° auto-rotation nesting & material filtering', () => {
  const offcut = { slot: 'SCRAP-A05', mat: '3mm Clear Cast Acrylic', w: 240, h: 175, sheetHkd: 135 };
  // 120 x 220 fails 0° (223 > 175) but succeeds rotated 90° (223 <= 240 and 123 <= 175)
  const rotFit = evaluateSinglePartFit(offcut, 120, 220, 3, 'ALL');

  assert.equal(rotFit.fits, true);
  assert.equal(rotFit.rotated, true);
  assert.equal(rotFit.orientationDeg, 90);
  assert.ok(rotFit.utilPct > 60 && rotFit.utilPct < 70);

  // Mismatched material filter must reject
  const wrongMat = evaluateSinglePartFit(offcut, 120, 220, 3, '5mm Birch Plywood');
  assert.equal(wrongMat.fits, false);
});

test('3. Multi-part 2D guillotine bin-packing: zero overlap, bounds & kerf invariants', () => {
  const offcut = { slot: 'SCRAP-A18', mat: '5mm Birch Plywood', w: 380, h: 250, sheetHkd: 95 };
  const queue = [
    { name: 'Chassis Base',  wMm: 160, hMm: 110, qty: 1 },
    { name: 'Motor Bracket', wMm: 85,  hMm: 55,  qty: 2 },
    { name: 'Sensor Plate',  wMm: 75,  hMm: 50,  qty: 1 },
    { name: 'Cable Clamp',   wMm: 60,  hMm: 35,  qty: 2 }
  ];
  const kerfMm = 3;
  const result = packPartsOnOffcut(offcut, queue, { kerfMm, allowRotation: true });

  assert.equal(result.totalPartsRequested, 6);
  assert.equal(result.packedCount, 6);
  assert.equal(result.allFit, true);
  assert.equal(result.unplaced.length, 0);

  // Bounds invariant for every placement
  for (const p of result.placements) {
    assert.ok(p.x >= 0 && p.y >= 0, `Negative coordinate on ${p.name}: (${p.x},${p.y})`);
    assert.ok(p.w > 0 && p.h > 0, `Non-positive dimensions on ${p.name}`);
    assert.ok(p.x + p.w <= offcut.w, `X overflow on ${p.name}: ${p.x + p.w} > ${offcut.w}`);
    assert.ok(p.y + p.h <= offcut.h, `Y overflow on ${p.name}: ${p.y + p.h} > ${offcut.h}`);
    if (p.rotated) {
      assert.equal(p.w, p.origH);
      assert.equal(p.h, p.origW);
    } else {
      assert.equal(p.w, p.origW);
      assert.equal(p.h, p.origH);
    }
  }

  // Pairwise strict zero-overlap + kerf clearance invariant
  for (let i = 0; i < result.placements.length; i++) {
    for (let j = i + 1; j < result.placements.length; j++) {
      const a = result.placements[i];
      const b = result.placements[j];
      const sepX = (a.x + a.w + kerfMm <= b.x) || (b.x + b.w + kerfMm <= a.x);
      const sepY = (a.y + a.h + kerfMm <= b.y) || (b.y + b.h + kerfMm <= a.y);
      assert.ok(
        sepX || sepY,
        `Overlap or kerf violation between ${a.name}[${i}] (${a.x},${a.y},${a.w}x${a.h}) and ${b.name}[${j}] (${b.x},${b.y},${b.w}x${b.h})`
      );
    }
  }

  // Area, utilization %, wasteSavedCm2, and HK$ savings math
  const expectedAreaMm2 = 160 * 110 + 2 * (85 * 55) + 75 * 50 + 2 * (60 * 35);
  assert.equal(result.usedAreaMm2, expectedAreaMm2);
  assert.equal(result.wasteSavedCm2, Number((expectedAreaMm2 / 100).toFixed(1)));
  assert.equal(result.utilizationPct, Number(((expectedAreaMm2 / (380 * 250)) * 100).toFixed(1)));
  assert.equal(result.hkdSaved, Number((((expectedAreaMm2 / 100) / VIRGIN_AREA_CM2) * 95).toFixed(2)));
  assert.equal(result.virginSheetSparedHkd, 95);
});

test('4. Multi-part 90° rotation, overflow handling & tightest SCRAP-A01..A24 selection', () => {
  const smallOffcut = { slot: 'SCRAP-A05', mat: '3mm Clear Cast Acrylic', w: 240, h: 175, sheetHkd: 135 };
  const parts = [
    { name: 'Tall Side Panel', wMm: 65, hMm: 215, qty: 1 }, // MUST rotate 90° (215 > 175)
    { name: 'Huge Wing',       wMm: 350, hMm: 220, qty: 1 } // Oversized for A05 -> unplaced
  ];

  const singleRes = packPartsOnOffcut(smallOffcut, parts, { kerfMm: 3, allowRotation: true });
  assert.equal(singleRes.packedCount, 1);
  assert.equal(singleRes.unplaced.length, 1);
  assert.equal(singleRes.allFit, false);
  assert.equal(singleRes.placements[0].rotated, true);
  assert.equal(singleRes.placements[0].w, 215);
  assert.equal(singleRes.placements[0].h, 65);

  // Auto-selection across DEFAULT_OFFCUTS must pick a tight offcut where all parts fit
  const fitQueue = [
    { name: 'Mount A', wMm: 110, hMm: 80, qty: 1 },
    { name: 'Mount B', wMm: 85,  hMm: 70, qty: 1 }
  ];
  const { best } = selectBestOffcutForParts(DEFAULT_OFFCUTS, fitQueue, { kerfMm: 3 });
  assert.ok(best && best.allFit === true);
  // SCRAP-A02 (205x145) fits 110x80 + 85x70 side-by-side (110+3+85=198 <= 205)!
  assert.equal(best.offcut.slot, 'SCRAP-A02');
});

test('5. ISO/IEC 18004 QR Code matrix structural & Reed-Solomon GF(256) integrity', () => {
  const url = buildBenchZoneUrl('A1');
  assert.equal(url, 'https://walligun.github.io/makerlens-polyu/?tab=copilot&zone=A1');

  const qr = encodeQrMatrix(url);
  assert.equal(qr.version, 4, '63-byte URL must select QR Version 4 (ECC-L max 78 bytes)');
  assert.equal(qr.size, 33);
  assert.equal(qr.matrix.length, 33);
  assert.equal(qr.matrix[0].length, 33);

  // Verify Reed-Solomon syndromes === 0 for every block
  for (let b = 0; b < qr.dataBlocks.length; b++) {
    verifyRsSyndromeZero(qr.dataBlocks[b], qr.ecBlocks[b]);
  }

  // Verify all 3 7x7 finder patterns
  const checkFinder = (top, left) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const dist = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        const expected = dist === 2 ? 0 : 1;
        assert.equal(qr.matrix[top + r][left + c], expected, `Finder mismatch at (${top + r},${left + c})`);
      }
    }
  };
  checkFinder(0, 0);
  checkFinder(0, qr.size - 7);
  checkFinder(qr.size - 7, 0);

  // Verify timing strips (row 6 & col 6)
  for (let i = 8; i < qr.size - 8; i++) {
    assert.equal(qr.matrix[6][i], i % 2 === 0 ? 1 : 0);
    assert.equal(qr.matrix[i][6], i % 2 === 0 ? 1 : 0);
  }

  // Verify V4 alignment pattern centered at (26, 26)
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      assert.equal(qr.matrix[26 + dr][26 + dc], dist === 1 ? 0 : 1);
    }
  }

  // Verify mandatory fixed dark module at (4*version + 9, 8) = (25, 8)
  assert.equal(qr.matrix[qr.size - 8][8], 1);
});

test('6. Scannable Bench QR SVG generation for PolyU IC Zones A1, B2, C3, D1', () => {
  const targetZones = ['A1', 'B2', 'C3', 'D1'];
  const svgs = new Map();

  for (const zone of targetZones) {
    const svg = generateBenchQrSvg(zone);
    const svgRepeat = generateBenchQrSvg(zone);

    // Deterministic output
    assert.equal(svg, svgRepeat);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.match(svg, /<\/svg>$/);
    // Quiet zone = 4 on each side -> 33 + 8 = 41
    assert.match(svg, /viewBox="0 0 41 41"/);
    assert.match(svg, /<rect width="41" height="41" fill="#ffffff"\/>/);
    assert.match(svg, /<path d="M[^"]+" fill="#000000"\/>/);
    assert.ok(svg.includes(`data-zone="${zone}"`));
    assert.ok(
      svg.includes(`https://walligun.github.io/makerlens-polyu/?tab=copilot&amp;zone=${zone}`),
      `Missing canonical zone deep-link in SVG for ${zone}`
    );

    svgs.set(zone, svg);
  }

  // Every zone must produce a distinct QR code path
  const uniquePaths = new Set([...svgs.values()]);
  assert.equal(uniquePaths.size, targetZones.length);
  assert.ok(IC_BENCH_ZONES.filter(z => targetZones.includes(z.zone)).length === 4);
});

test('7. IC Technician ROI & Pilot BOM (HK$2,360) payback math', () => {
  const base = computeRoiMetrics({ visitsWk: 320, deflectPct: 0.65, reusePct: 0.28, bomHkd: PILOT_BOM_HKD });

  assert.equal(PILOT_BOM_HKD, 2360);
  // 320 * 0.55 * 0.65 = 114.4 queries/wk -> 4.195 hrs/wk * 13 wks = 54.5 hrs/term
  assert.equal(base.techHrsTerm, 54.5);
  // 320 * 0.35 * 0.28 = 31.36 cuts/wk * HK$11.6 * 32 wks = HK$11,641/yr
  assert.equal(base.hkdSavedYr, 11641);
  // (31.36 * 0.148 * 32) + (16.8 * 2.1) = 183.8 kgCO2e/yr
  assert.equal(base.co2Yr, 183.8);
  assert.equal(base.combinedPaybackWks, 2.2);
  assert.equal(base.materialOnlyPaybackWks, 6.5);
  assert.ok(base.materialOnlyPaybackWks > base.combinedPaybackWks);

  // Monotonicity: higher throughput & reuse must reduce payback weeks and raise savings
  const high = computeRoiMetrics({ visitsWk: 640, deflectPct: 0.75, reusePct: 0.40, bomHkd: PILOT_BOM_HKD });
  assert.ok(high.techHrsTerm > base.techHrsTerm);
  assert.ok(high.hkdSavedYr > base.hkdSavedYr);
  assert.ok(high.combinedPaybackWks < base.combinedPaybackWks);
});

test('8. Service Worker sw.js syntax & makerlens-v50 precache list', () => {
  const swPath = path.join(ROOT, 'sw.js');
  execFileSync(process.execPath, ['--check', swPath], { stdio: 'pipe' });

  const swSrc = fs.readFileSync(swPath, 'utf8');
  assert.match(swSrc, /const CACHE_NAME\s*=\s*['"]makerlens-v50['"]/);
  assert.ok(swSrc.includes('./js/nesting-and-qr.js'), 'sw.js must precache ./js/nesting-and-qr.js');
  assert.ok(swSrc.includes('./assets/makerlens_nb3_2k_hero.jpg'), 'sw.js must precache ./assets/makerlens_nb3_2k_hero.jpg');
});

test('9. Inline HTML <script> syntax, handler bindings & v3.0 DOM features', () => {
  const htmlPath = path.join(ROOT, 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  const scriptRegex = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
  const blocks = [...html.matchAll(scriptRegex)];
  assert.ok(blocks.length >= 2, 'Expected classic script and ES module bridge script in index.html');

  let combinedScriptSrc = '';
  for (const [, attrs, code] of blocks) {
    combinedScriptSrc += '\n' + code;
    if (/type\s*=\s*["']module["']/i.test(attrs)) {
      execFileSync(process.execPath, ['--input-type=module', '--check'], {
        input: code,
        stdio: ['pipe', 'pipe', 'pipe']
      });
    } else {
      // Classic browser script syntax validation via V8 vm.Script
      assert.doesNotThrow(() => new vm.Script(code, { filename: 'index.html#inline-script' }));
    }
  }

  // Verify every inline HTML event handler function exists in script source
  const handlerNames = new Set();
  for (const m of html.matchAll(/\bon(?:click|change|input)\s*=\s*"([A-Za-z_$][\w$]*)\s*\(/g)) {
    const fn = m[1];
    if (fn !== 'document') handlerNames.add(fn);
  }
  for (const fn of handlerNames) {
    const fnRe = new RegExp(`(?:async\\s+)?function\\s+${fn}\\b`);
    assert.match(combinedScriptSrc, fnRe, `HTML event handler "${fn}" is not defined in index.html script`);
  }

  // Verify core v3.0 features are wired in index.html
  assert.ok(html.includes('getUserMedia'), 'Missing getUserMedia webcam CV integration');
  assert.ok(html.includes('otsuOffsetSlider'), 'Missing live Otsu threshold offset slider');
  assert.ok(html.includes('webcamFallbackBanner'), 'Missing graceful camera fallback banner');
  assert.ok(html.includes('multiNestCanvas'), 'Missing Multi-Part 2D visual sheet nesting canvas');
  assert.ok(html.includes('printableQrSheet'), 'Missing printable PolyU IC bench QR sticker sheet');
  assert.ok(html.includes('./js/nesting-and-qr.js'), 'Missing ./js/nesting-and-qr.js module import');
});

test('10. Manifest v3.0, hero media & hardware companion files remain intact', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.match(manifest.name, /v3\.0/);

  const heroStat = fs.statSync(path.join(ROOT, 'assets', 'makerlens_nb3_2k_hero.jpg'));
  assert.ok(heroStat.size > 100_000, 'Hero JPEG should remain intact');

  assert.ok(fs.existsSync(path.join(ROOT, 'hardware', 'esp32_led_beacon.ino')));
  assert.ok(fs.existsSync(path.join(ROOT, 'hardware', 'raspi_opencv_kiosk.py')));

  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  assert.ok(readme.includes('assets/makerlens_nb3_2k_hero.jpg'), 'README must preserve hero banner');
  assert.match(readme, /v3\.0/);
});

test('11. v4.5 Cut-ready 1:1 mm laser-cutter .SVG and AutoCAD R12 .DXF exporters', () => {
  const offcut = { slot: 'SCRAP-A18', mat: '5mm Birch Plywood', w: 380, h: 250, sheetHkd: 95 };
  const queue = [
    { name: 'Chassis Base', wMm: 160, hMm: 110, qty: 1 },
    { name: 'Motor Bracket', wMm: 85, hMm: 55, qty: 2 }
  ];
  const res = packPartsOnOffcut(offcut, queue, { kerfMm: 3, allowRotation: true });

  const svg = generateNestingSvg(res);
  assert.match(svg, /width="380mm"\s+height="250mm"\s+viewBox="0 0 380 250"/);
  assert.match(svg, /stroke="#FF0000"\s+stroke-width="0\.01mm"/);
  assert.equal((svg.match(/<rect id="part-/g) || []).length, 3);
  assert.ok(svg.includes('data-layer="CUT"'));

  const dxf = generateNestingDxf(res);
  assert.ok(dxf.includes('AC1009'));
  assert.ok(dxf.includes('ENTITIES'));
  assert.ok(dxf.includes('EOF'));
  // 1 sheet boundary (4 LINEs) + 3 parts (3 * 4 = 12 LINEs) = 16 LINE entities
  assert.equal((dxf.match(/\r\nLINE\r\n/g) || []).length, 16);
  assert.ok(dxf.includes('CUT'));
  assert.ok(dxf.includes('SHEET'));
});

test('12. v5.0 Best-of-4 Multi-Heuristic Optimizer (BSSF/BAF/BLSF/Skyline), 0.2mm default kerf & naive comparison', () => {
  assert.equal(DEFAULT_LASER_KERF_MM, 0.2);
  assert.deepEqual(NESTING_HEURISTICS, [
    'Guillotine BSSF',
    'Guillotine BAF',
    'Guillotine BLSF',
    'Skyline Bottom-Left'
  ]);

  const offcut = { slot: 'SCRAP-A18', mat: '3mm Clear Cast Acrylic', w: 380, h: 250, sheetHkd: 135 };
  const queue = [
    { name: 'Long Beam',  wMm: 65,  hMm: 215, qty: 1 }, // benefits from 90° auto-rotation
    { name: 'Base Plate', wMm: 150, hMm: 100, qty: 1 },
    { name: 'Side Rib',   wMm: 95,  hMm: 52,  qty: 3 },
    { name: 'Clamp',      wMm: 55,  hMm: 35,  qty: 2 }
  ];

  // Omitting kerfMm must default to 0.2mm laser kerf
  const res = packPartsOnOffcut(offcut, queue, { allowRotation: true });
  assert.equal(res.kerfMm, 0.2);
  assert.equal(res.allFit, true);
  assert.equal(res.packedCount, 7);
  assert.ok(NESTING_HEURISTICS.includes(res.algorithm), `Unexpected winner: ${res.algorithm}`);
  assert.equal(res.heuristicScores.length, 4);
  assert.equal(res.heuristicScores.filter((h) => h.won).length, 1);

  // Strict zero-overlap + 0.2mm kerf & sheet bounds across all 7 placements
  for (const p of res.placements) {
    assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= offcut.w && p.y + p.h <= offcut.h);
  }
  for (let i = 0; i < res.placements.length; i++) {
    for (let j = i + 1; j < res.placements.length; j++) {
      const a = res.placements[i];
      const b = res.placements[j];
      const sepX = (a.x + a.w + 0.2 <= b.x) || (b.x + b.w + 0.2 <= a.x);
      const sepY = (a.y + a.h + 0.2 <= b.y) || (b.y + b.h + 0.2 <= a.y);
      assert.ok(sepX || sepY, `0.2mm kerf/overlap violation between ${a.name} and ${b.name}`);
    }
  }

  // Exact % Material Saved vs Naive (>0%) & exact total cut path length (mm)
  assert.ok(res.materialSavedVsNaivePct > 0, `Expected >0% material saved vs naive, got ${res.materialSavedVsNaivePct}`);
  const expectedCutPath = 2 * (65 + 215) + 2 * (150 + 100) + 3 * 2 * (95 + 52) + 2 * 2 * (55 + 35);
  assert.equal(res.cutPathMm, expectedCutPath);
});

test('13. v5.0 PolyU IC Epilog/Trotec Laser Cut Time estimator (3mm Acrylic / 3mm Plywood / 5mm MDF)', () => {
  assert.equal(LASER_CUT_PROFILES.acrylic_3mm.speedMmPerSec, 12);
  assert.equal(LASER_CUT_PROFILES.plywood_3mm.speedMmPerSec, 18);
  assert.equal(LASER_CUT_PROFILES.mdf_5mm.speedMmPerSec, 9);

  const pathMm = 1800;
  const parts = 5;
  const tPly = estimateLaserCutTime(pathMm, '3mm Plywood', parts);
  const tAcr = estimateLaserCutTime(pathMm, '3mm Acrylic', parts);
  const tMdf = estimateLaserCutTime(pathMm, '5mm MDF', parts);

  assert.equal(tPly.speedMmPerSec, 18);
  assert.equal(tAcr.speedMmPerSec, 12);
  assert.equal(tMdf.speedMmPerSec, 9);
  assert.ok(tPly.totalSeconds < tAcr.totalSeconds && tAcr.totalSeconds < tMdf.totalSeconds);
  assert.match(tMdf.formatted, /^\d+m \d+s$/);
});

test('14. v5.0 Automatic multi-sheet overflow bin splitting & kerf-compensated multi-sheet SVG/DXF export', () => {
  const sheet = { slot: 'SCRAP-A05', mat: '3mm Clear Cast Acrylic', w: 240, h: 175, sheetHkd: 135 };
  const batchQueue = [
    { name: 'Panel A', wMm: 140, hMm: 95, qty: 4 },
    { name: 'Panel B', wMm: 100, hMm: 75, qty: 4 }
  ];

  const multi = packPartsMultiSheet(sheet, batchQueue, {
    kerfMm: 0.2,
    allowRotation: true,
    kerfCompensate: true,
    laserMaterial: 'acrylic_3mm'
  });

  assert.equal(multi.totalPartsRequested, 8);
  assert.equal(multi.packedCount, 8);
  assert.equal(multi.allFit, true);
  assert.equal(multi.isMultiSheet, true);
  assert.ok(multi.sheetCount >= 2, `Expected >=2 overflow sheets, got ${multi.sheetCount}`);
  assert.ok(multi.cutPathMm > 0 && multi.laserCutTime.totalSeconds > 0);

  // Verify every sheet obeys non-overlap, bounds & half-kerf outer perimeter margin (0.1mm)
  for (const sh of multi.sheets) {
    for (const p of sh.placements) {
      assert.ok(p.x >= 0.099 && p.y >= 0.099, `Expected >=0.1mm kerf margin, got (${p.x},${p.y})`);
      assert.ok(p.x + p.w <= sheet.w - 0.099 && p.y + p.h <= sheet.h - 0.099);
    }
    for (let i = 0; i < sh.placements.length; i++) {
      for (let j = i + 1; j < sh.placements.length; j++) {
        const a = sh.placements[i];
        const b = sh.placements[j];
        const sepX = (a.x + a.w + 0.2 <= b.x) || (b.x + b.w + 0.2 <= a.x);
        const sepY = (a.y + a.h + 0.2 <= b.y) || (b.y + b.h + 0.2 <= a.y);
        assert.ok(sepX || sepY, `Overlap on sheet ${sh.sheetNumber}`);
      }
    }
  }

  // Kerf-compensated combined multi-sheet SVG: every part expands by +0.2mm (half-kerf each side)
  const combinedSvg = generateNestingSvg(multi, { kerfCompensate: true, exportAllSheets: true });
  assert.equal((combinedSvg.match(/<rect id="part-/g) || []).length, 8);
  assert.ok(combinedSvg.includes('data-kerf-compensated="true"'));
  assert.ok(combinedSvg.includes('width="140.200"') || combinedSvg.includes('height="140.200"'));
  assert.match(combinedSvg, /stroke="#FF0000"\s+stroke-width="0\.01mm"/);

  // Per-sheet SVG & DXF batch exporters
  const perSheetSvgs = generateMultiSheetNestingSvgs(multi, { kerfCompensate: true });
  const perSheetDxfs = generateMultiSheetNestingDxfs(multi, { kerfCompensate: true });
  assert.equal(perSheetSvgs.length, multi.sheetCount);
  assert.equal(perSheetDxfs.length, multi.sheetCount);

  // Combined multi-sheet AutoCAD R12 DXF: 4 LINEs per sheet boundary + 4 LINEs per part
  const combinedDxf = generateNestingDxf(multi, { kerfCompensate: true, exportAllSheets: true });
  assert.ok(combinedDxf.includes('AC1009'));
  assert.ok(combinedDxf.includes('KerfCompensated=true'));
  const expectedLines = (multi.sheetCount + 8) * 4;
  assert.equal((combinedDxf.match(/\r\nLINE\r\n/g) || []).length, expectedLines);
});

test('15. v5.0 Rack-pool multi-sheet splitting across DEFAULT_OFFCUTS & index.html v5.0 controls wired', () => {
  const largeBatch = [
    { name: 'Side Wall', wMm: 175, hMm: 110, qty: 4 },
    { name: 'Mount',     wMm: 120, hMm: 85,  qty: 4 },
    { name: 'Rib',       wMm: 140, hMm: 52,  qty: 4 }
  ];
  const res = packPartsMultiSheet(DEFAULT_OFFCUTS, largeBatch, {
    kerfMm: 0.2,
    allowRotation: true,
    laserMaterial: 'plywood_3mm'
  });
  assert.equal(res.totalPartsRequested, 12);
  assert.equal(res.packedCount, 12);
  assert.equal(res.allFit, true);
  assert.ok(res.sheetCount >= 2, `Expected >=2 rack sheets, got ${res.sheetCount}`);
  const uniqueSlots = new Set(res.sheets.map((s) => s.offcut.slot));
  assert.equal(uniqueSlots.size, res.sheetCount, 'Rack-pool multi-sheet must consume distinct SCRAP slots');
  assert.equal(res.laserCutTime.speedMmPerSec, 18);

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const id of ['multiNestKerfMm', 'multiNestLaserMat', 'multiNestKerfComp', 'multiNestMultiSheet', 'mnAlgoBar', 'mnSheetTabs']) {
    assert.ok(html.includes(`id="${id}"`), `Missing v5.0 DOM control #${id} in index.html`);
  }
});
