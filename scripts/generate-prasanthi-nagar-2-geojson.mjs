/**
 * Reconstructs the Prasanthi Nagar - 2 (Sabbavaram / Lagisettipalem, Survey No. 37/2, 38)
 * layout from page 2 of the original brochure PDF (`File Scan12-18-2026 11.33.pdf`).
 *
 * Coordinate Systems:
 * 1) Brochure Page Frame (px, py) in FEET:
 *    - px = 0 at the West edge of the 30-ft Main Spine Road (increases rightward -> TRUE NORTH per compass rose!)
 *    - py = 0 at the Plot 1/2 south seam (increases upward -> TRUE WEST per compass rose!)
 * 2) Local ENU Metric Frame (eastM, northM) in METERS (right-handed, exact 90° CCW rotation of brochure page):
 *    - eastM  = -(py - centerPy) * 0.3048   (page-down = East)
 *    - northM =  (px - centerPx) * 0.3048   (page-right = North)
 *    - App local (x, z) = (eastM, -northM)
 * 3) WGS84 Geographic Frame [longitude, latitude] (EPSG:4326 / OGC:CRS84):
 *    - Projected via exact WGS84 ellipsoid ENU inverse from calibration anchor + bearingDeg + scaleFactor.
 *    - Uncalibrated defaults to the Google Maps pin (17.784833, 83.092028) marked `approximate_uncalibrated`.
 */

import fs from 'node:fs';
import path from 'node:path';

const FT_TO_M = 0.3048;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const WGS84_A = 6378137.0;
const WGS84_B = 6356752.3142451793;
const WGS84_E2 = 1 - (WGS84_B * WGS84_B) / (WGS84_A * WGS84_A);
const WGS84_EP2 = (WGS84_A * WGS84_A - WGS84_B * WGS84_B) / (WGS84_B * WGS84_B);

// Reference coordinates investigated from supplied materials
const GOOGLE_MAPS_PIN = {
  lat: 17.784833,
  lng: 83.092028,
  label: 'Google Maps Searched Place Pin (17°47\'05.4"N, 83°05\'31.3"E)',
};
const PREVIOUS_ADMIN_ANCHOR = {
  lat: 17.784734,
  lng: 83.092777,
  label: 'Previous Admin Anchor (near Jesus Prayer Hall)',
};
const GOOGLE_VIEWPORT_CENTER = {
  lat: 17.7833948,
  lng: 83.0918861,
  label: 'Google Maps Screenshot Viewport Center (@ param)',
};

// Default calibration uses the brochure-referenced Google Maps pin (explicitly uncalibrated / approximate)
const DEFAULT_CALIBRATION = {
  anchorLat: GOOGLE_MAPS_PIN.lat,
  anchorLng: GOOGLE_MAPS_PIN.lng,
  bearingDeg: 0,
  scaleFactor: 1.0,
  isCalibrated: false,
  accuracyLabel: 'approximate_uncalibrated',
  note:
    'Reconstructed from Prasanthi Nagar-2 brochure page 2 dimensions and compass orientation. ' +
    'Geographic placement at 17.784833°N, 83.092028°E is APPROXIMATE and UNCALIBRATED. ' +
    'Use the Admin Brochure Calibration tool with satellite control points before treating coordinates as aligned. ' +
    'Not a legal survey drawing.',
};

function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLng = (lng2 - lng1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG_TO_RAD) * Math.cos(lat2 * DEG_TO_RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function rotateEN(east, north, bearingDeg = 0) {
  if (!bearingDeg) return [east, north];
  const rad = -bearingDeg * DEG_TO_RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [east * c - north * s, east * s + north * c];
}

function localMetersToLngLat(xM, zM, anchorLat, anchorLng, bearingDeg = 0, scaleFactor = 1.0) {
  const lat0 = anchorLat * DEG_TO_RAD;
  const lng0 = anchorLng * DEG_TO_RAD;
  const sinLat = Math.sin(lat0);
  const cosLat = Math.cos(lat0);
  const sinLng = Math.sin(lng0);
  const cosLng = Math.cos(lng0);

  const n0 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const x0 = n0 * cosLat * cosLng;
  const y0 = n0 * cosLat * sinLng;
  const z0 = n0 * (1 - WGS84_E2) * sinLat;

  const [east, north] = rotateEN(xM * scaleFactor, -zM * scaleFactor, bearingDeg);
  const px = x0 + -sinLng * east + -sinLat * cosLng * north;
  const py = y0 + cosLng * east + -sinLat * sinLng * north;
  const pz = z0 + cosLat * north;

  const p = Math.hypot(px, py);
  const theta = Math.atan2(pz * WGS84_A, p * WGS84_B);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const lat = Math.atan2(
    pz + WGS84_EP2 * WGS84_B * sinT * sinT * sinT,
    p - WGS84_E2 * WGS84_A * cosT * cosT * cosT
  );
  const lng = Math.atan2(py, px);
  return [Number((lng * RAD_TO_DEG).toFixed(7)), Number((lat * RAD_TO_DEG).toFixed(7))];
}

// Helper: rectangle in brochure page feet [px1, py1] -> [px2, py2], CCW closed
function rectFt(x1, y1, x2, y2) {
  return [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
    [x1, y1],
  ];
}

function closeRing(pts) {
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) return pts;
  return [...pts, [first[0], first[1]]];
}

// =====================================================================
// EXACT BROCHURE RECONSTRUCTION IN PAGE FEET (px, py)
// px = 0 is the West edge of the 30'-00" Main Spine Road
// py = 0 is the Plot 1 / Plot 2 south seam on Lagisettipalem Road
// =====================================================================

const SPINE_W = 30;
const ROAD_W = 30;

// Vertical elevation bands (py in feet from bottom seam of Plots 1/2):
const Y_P12_TOP = 99.17;          // 99'-2" shared seam between Plot 1 and Plot 2
const Y_B1_TOP = Y_P12_TOP + 60;  // 159.17
const Y_CR1_TOP = Y_B1_TOP + ROAD_W; // 189.17
const Y_B2_MID = Y_CR1_TOP + 50;  // 239.17
const Y_B2_TOP = Y_B2_MID + 50;   // 289.17
const Y_CR2_TOP = Y_B2_TOP + ROAD_W; // 319.17
const Y_B3_MID = Y_CR2_TOP + 50;  // 369.17
const Y_B3_TOP = Y_B3_MID + 50;   // 419.17
const Y_CR3_TOP = Y_B3_TOP + ROAD_W; // 449.17
const Y_B4_MID = Y_CR3_TOP + 50;  // 499.17
const Y_B4_TOP = Y_B4_MID + 50;   // 549.17
const Y_CR4_TOP = Y_B4_TOP + ROAD_W; // 579.17
const Y_B5_ROW_TOP = Y_CR4_TOP + 60; // 639.17
const Y_P42_TOP = Y_B5_ROW_TOP + 60; // 699.17
const Y_P43_TOP_RIGHT = Y_P42_TOP + 54; // 753.17 (54' on road side)
const Y_P43_TOP_LEFT = Y_P42_TOP + 51;  // 750.17 (51' on Others Land side)

// Slanted south edge of Plots 1 & 2 (exact brochure lengths: Plot 1 east=90'-5", seam=99'-2", Plot 2 west=106'-4")
const Y_P1_BOT_RIGHT = Y_P12_TOP - 90.42; // +8.75 ft
const Y_P12_BOT_SEAM = 0.0;               // 0.00 ft
const Y_P2_BOT_LEFT = Y_P12_TOP - 106.33; // -7.16 ft

// Plots 44 & 45 across the 30' Spine Road (top edge of Plot 45 flush with Plot 43 road edge)
const Y_P45_TOP = Y_P43_TOP_RIGHT; // 753.17
const Y_P45_BOT = Y_P45_TOP - 85;  // 668.17
const Y_P44_TOP = Y_P45_BOT;       // 668.17
const Y_P44_BOT = Y_P44_TOP - 85;  // 583.17

// Tapered outer boundary left edge (x at each crossroad corner, strictly outside every plot edge)
const CR1_LEFT_BOT = -130.1;
const CR1_LEFT_TOP = -157.2;
const CR2_LEFT_BOT = -172.0;
const CR2_LEFT_TOP = -193.7;
const CR3_LEFT_BOT = -207.0;
const CR3_LEFT_TOP = -228.6;
const CR4_LEFT_BOT = -237.0;
const CR4_LEFT_TOP = -255.3;

const rawPlots = [
  // ---- BLOCK 1 (Orange): Plots 1–6 ----
  {
    plotNo: 1, blockId: 'Block-1', blockColor: 'orange', dimensions: '94.85 x 55', areaSqYards: 579.6, facing: 'North-East Corner', roadWidthFt: 30,
    ringFt: closeRing([[-55, Y_P12_BOT_SEAM], [0, Y_P1_BOT_RIGHT], [0, Y_P12_TOP], [-55, Y_P12_TOP]]),
  },
  {
    plotNo: 2, blockId: 'Block-1', blockColor: 'orange', dimensions: '102.8 x 45.4', areaSqYards: 518.5, facing: 'East', roadWidthFt: 30,
    ringFt: closeRing([[-100.4, Y_P2_BOT_LEFT], [-55, Y_P12_BOT_SEAM], [-55, Y_P12_TOP], [-100.4, Y_P12_TOP]]),
  },
  {
    plotNo: 3, blockId: 'Block-1', blockColor: 'orange', dimensions: '45 x 60', areaSqYards: 300.0, facing: 'North-West Corner', roadWidthFt: 30,
    ringFt: rectFt(-45, Y_P12_TOP, 0, Y_B1_TOP),
  },
  {
    plotNo: 4, blockId: 'Block-1', blockColor: 'orange', dimensions: '30 x 60', areaSqYards: 200.0, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-75, Y_P12_TOP, -45, Y_B1_TOP),
  },
  {
    plotNo: 5, blockId: 'Block-1', blockColor: 'orange', dimensions: '30 x 60', areaSqYards: 200.0, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-105, Y_P12_TOP, -75, Y_B1_TOP),
  },
  {
    plotNo: 6, blockId: 'Block-1', blockColor: 'orange', dimensions: '25.10 x 60', areaSqYards: 167.3, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-130.1, Y_P12_TOP, -105, Y_B1_TOP),
  },

  // ---- BLOCK 2 (Blue): Plots 7–15 ----
  {
    plotNo: 10, blockId: 'Block-2', blockColor: 'blue', dimensions: '45 x 50', areaSqYards: 250.0, facing: 'North-East Corner', roadWidthFt: 30,
    ringFt: rectFt(-45, Y_CR1_TOP, 0, Y_B2_MID),
  },
  {
    plotNo: 9, blockId: 'Block-2', blockColor: 'blue', dimensions: '36 x 50', areaSqYards: 200.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-81, Y_CR1_TOP, -45, Y_B2_MID),
  },
  {
    plotNo: 8, blockId: 'Block-2', blockColor: 'blue', dimensions: '36 x 50', areaSqYards: 200.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-117, Y_CR1_TOP, -81, Y_B2_MID),
  },
  {
    plotNo: 7, blockId: 'Block-2', blockColor: 'blue', dimensions: '40.2 x 50', areaSqYards: 223.3, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-157.2, Y_CR1_TOP, -117, Y_B2_MID),
  },
  {
    plotNo: 11, blockId: 'Block-2', blockColor: 'blue', dimensions: '45 x 50', areaSqYards: 250.0, facing: 'North-West Corner', roadWidthFt: 30,
    ringFt: rectFt(-45, Y_B2_MID, 0, Y_B2_TOP),
  },
  {
    plotNo: 12, blockId: 'Block-2', blockColor: 'blue', dimensions: '36 x 50', areaSqYards: 200.0, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-81, Y_B2_MID, -45, Y_B2_TOP),
  },
  {
    plotNo: 13, blockId: 'Block-2', blockColor: 'blue', dimensions: '36 x 50', areaSqYards: 200.0, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-117, Y_B2_MID, -81, Y_B2_TOP),
  },
  {
    plotNo: 14, blockId: 'Block-2', blockColor: 'blue', dimensions: '30 x 50', areaSqYards: 166.7, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-147, Y_B2_MID, -117, Y_B2_TOP),
  },
  {
    plotNo: 15, blockId: 'Block-2', blockColor: 'blue', dimensions: '25 x 50', areaSqYards: 138.9, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-172, Y_B2_MID, -147, Y_B2_TOP),
  },

  // ---- BLOCK 3 (Orange): Plots 16–26 ----
  {
    plotNo: 20, blockId: 'Block-3', blockColor: 'orange', dimensions: '45 x 50', areaSqYards: 250.0, facing: 'North-East Corner', roadWidthFt: 30,
    ringFt: rectFt(-45, Y_CR2_TOP, 0, Y_B3_MID),
  },
  {
    plotNo: 19, blockId: 'Block-3', blockColor: 'orange', dimensions: '36 x 50', areaSqYards: 200.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-81, Y_CR2_TOP, -45, Y_B3_MID),
  },
  {
    plotNo: 18, blockId: 'Block-3', blockColor: 'orange', dimensions: '36 x 50', areaSqYards: 200.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-117, Y_CR2_TOP, -81, Y_B3_MID),
  },
  {
    plotNo: 17, blockId: 'Block-3', blockColor: 'orange', dimensions: '36 x 50', areaSqYards: 200.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-153, Y_CR2_TOP, -117, Y_B3_MID),
  },
  {
    plotNo: 16, blockId: 'Block-3', blockColor: 'orange', dimensions: '40.7 x 50', areaSqYards: 226.1, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-193.7, Y_CR2_TOP, -153, Y_B3_MID),
  },
  {
    plotNo: 21, blockId: 'Block-3', blockColor: 'orange', dimensions: '45 x 50', areaSqYards: 250.0, facing: 'North-West Corner', roadWidthFt: 30,
    ringFt: rectFt(-45, Y_B3_MID, 0, Y_B3_TOP),
  },
  {
    plotNo: 22, blockId: 'Block-3', blockColor: 'orange', dimensions: '36 x 50', areaSqYards: 200.0, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-81, Y_B3_MID, -45, Y_B3_TOP),
  },
  {
    plotNo: 23, blockId: 'Block-3', blockColor: 'orange', dimensions: '36 x 50', areaSqYards: 200.0, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-117, Y_B3_MID, -81, Y_B3_TOP),
  },
  {
    plotNo: 24, blockId: 'Block-3', blockColor: 'orange', dimensions: '30 x 50', areaSqYards: 166.7, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-147, Y_B3_MID, -117, Y_B3_TOP),
  },
  {
    plotNo: 25, blockId: 'Block-3', blockColor: 'orange', dimensions: '30 x 50', areaSqYards: 166.7, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-177, Y_B3_MID, -147, Y_B3_TOP),
  },
  {
    plotNo: 26, blockId: 'Block-3', blockColor: 'orange', dimensions: '30 x 50', areaSqYards: 166.7, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-207, Y_B3_MID, -177, Y_B3_TOP),
  },

  // ---- BLOCK 4 (Blue): Plots 27–34 (with double-depth 44x100 plots 29, 30, 31!) ----
  {
    plotNo: 29, blockId: 'Block-4', blockColor: 'blue', dimensions: '44 x 100', areaSqYards: 488.9, facing: 'North-East-West', roadWidthFt: 30,
    ringFt: rectFt(-44, Y_CR3_TOP, 0, Y_B4_TOP),
  },
  {
    plotNo: 30, blockId: 'Block-4', blockColor: 'blue', dimensions: '44 x 100', areaSqYards: 488.9, facing: 'East-West', roadWidthFt: 30,
    ringFt: rectFt(-88, Y_CR3_TOP, -44, Y_B4_TOP),
  },
  {
    plotNo: 31, blockId: 'Block-4', blockColor: 'blue', dimensions: '44 x 100', areaSqYards: 488.9, facing: 'East-West', roadWidthFt: 30,
    ringFt: rectFt(-132, Y_CR3_TOP, -88, Y_B4_TOP),
  },
  {
    plotNo: 28, blockId: 'Block-4', blockColor: 'blue', dimensions: '48 x 50', areaSqYards: 266.7, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-180, Y_CR3_TOP, -132, Y_B4_MID),
  },
  {
    plotNo: 27, blockId: 'Block-4', blockColor: 'blue', dimensions: '48.6 x 50', areaSqYards: 270.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-228.6, Y_CR3_TOP, -180, Y_B4_MID),
  },
  {
    plotNo: 32, blockId: 'Block-4', blockColor: 'blue', dimensions: '35 x 50', areaSqYards: 194.4, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-167, Y_B4_MID, -132, Y_B4_TOP),
  },
  {
    plotNo: 33, blockId: 'Block-4', blockColor: 'blue', dimensions: '35 x 50', areaSqYards: 194.4, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-202, Y_B4_MID, -167, Y_B4_TOP),
  },
  {
    plotNo: 34, blockId: 'Block-4', blockColor: 'blue', dimensions: '35 x 50', areaSqYards: 194.4, facing: 'West', roadWidthFt: 30,
    ringFt: rectFt(-237, Y_B4_MID, -202, Y_B4_TOP),
  },

  // ---- BLOCK 5 (Orange): Plots 35–43 (with HT LINE crossing Plot 43; OTHERS LAND notched out!) ----
  {
    plotNo: 41, blockId: 'Block-5', blockColor: 'orange', dimensions: '21.3 x 60', areaSqYards: 142.0, facing: 'North-East Corner', roadWidthFt: 30,
    ringFt: rectFt(-21.3, Y_CR4_TOP, 0, Y_B5_ROW_TOP),
  },
  {
    plotNo: 40, blockId: 'Block-5', blockColor: 'orange', dimensions: '39 x 60', areaSqYards: 260.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-60.3, Y_CR4_TOP, -21.3, Y_B5_ROW_TOP),
  },
  {
    plotNo: 39, blockId: 'Block-5', blockColor: 'orange', dimensions: '39 x 60', areaSqYards: 260.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-99.3, Y_CR4_TOP, -60.3, Y_B5_ROW_TOP),
  },
  {
    plotNo: 38, blockId: 'Block-5', blockColor: 'orange', dimensions: '39 x 60', areaSqYards: 260.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-138.3, Y_CR4_TOP, -99.3, Y_B5_ROW_TOP),
  },
  {
    plotNo: 37, blockId: 'Block-5', blockColor: 'orange', dimensions: '39 x 60', areaSqYards: 260.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-177.3, Y_CR4_TOP, -138.3, Y_B5_ROW_TOP),
  },
  {
    plotNo: 36, blockId: 'Block-5', blockColor: 'orange', dimensions: '39 x 60', areaSqYards: 260.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-216.3, Y_CR4_TOP, -177.3, Y_B5_ROW_TOP),
  },
  {
    plotNo: 35, blockId: 'Block-5', blockColor: 'orange', dimensions: '39 x 60', areaSqYards: 260.0, facing: 'East', roadWidthFt: 30,
    ringFt: rectFt(-255.3, Y_CR4_TOP, -216.3, Y_B5_ROW_TOP),
  },
  {
    plotNo: 42, blockId: 'Block-5', blockColor: 'orange', dimensions: '158 x 60', areaSqYards: 1053.3, facing: 'North', roadWidthFt: 30,
    ringFt: rectFt(-158, Y_B5_ROW_TOP, 0, Y_P42_TOP),
  },
  {
    plotNo: 43, blockId: 'Block-5', blockColor: 'orange', dimensions: '158 x 52.5', areaSqYards: 921.7, facing: 'North', roadWidthFt: 30,
    ringFt: closeRing([[-158, Y_P42_TOP], [0, Y_P42_TOP], [0, Y_P43_TOP_RIGHT], [-158, Y_P43_TOP_LEFT]]),
  },

  // ---- BLOCK 6 (Orange, North side of 30' Spine Road): Plots 44–45 ----
  {
    plotNo: 44, blockId: 'Block-6', blockColor: 'orange', dimensions: '85 x 45', areaSqYards: 425.0, facing: 'South', roadWidthFt: 30,
    ringFt: rectFt(SPINE_W, Y_P44_BOT, SPINE_W + 45, Y_P44_TOP),
  },
  {
    plotNo: 45, blockId: 'Block-6', blockColor: 'orange', dimensions: '85 x 45', areaSqYards: 425.0, facing: 'South', roadWidthFt: 30,
    ringFt: rectFt(SPINE_W, Y_P45_BOT, SPINE_W + 45, Y_P45_TOP),
  },
].sort((a, b) => a.plotNo - b.plotNo);

// Roads (exact 30-ft proposed blacktop network, zero overlap with any plot!)
const rawRoads = [
  {
    name: 'Proposed 30 ft Main Spine Road',
    roadWidthFt: 30,
    ringFt: rectFt(0, Y_P1_BOT_RIGHT, SPINE_W, Y_P43_TOP_RIGHT),
    centerlineFt: [[SPINE_W / 2, Y_P1_BOT_RIGHT], [SPINE_W / 2, Y_P43_TOP_RIGHT]],
  },
  {
    name: 'Cross Road 1 (30 ft)',
    roadWidthFt: 30,
    ringFt: closeRing([[CR1_LEFT_BOT, Y_B1_TOP], [0, Y_B1_TOP], [0, Y_CR1_TOP], [CR1_LEFT_TOP, Y_CR1_TOP]]),
    centerlineFt: [[(CR1_LEFT_BOT + CR1_LEFT_TOP) / 2, (Y_B1_TOP + Y_CR1_TOP) / 2], [0, (Y_B1_TOP + Y_CR1_TOP) / 2]],
  },
  {
    name: 'Cross Road 2 (30 ft)',
    roadWidthFt: 30,
    ringFt: closeRing([[CR2_LEFT_BOT, Y_B2_TOP], [0, Y_B2_TOP], [0, Y_CR2_TOP], [CR2_LEFT_TOP, Y_CR2_TOP]]),
    centerlineFt: [[(CR2_LEFT_BOT + CR2_LEFT_TOP) / 2, (Y_B2_TOP + Y_CR2_TOP) / 2], [0, (Y_B2_TOP + Y_CR2_TOP) / 2]],
  },
  {
    name: 'Cross Road 3 (30 ft)',
    roadWidthFt: 30,
    ringFt: closeRing([[CR3_LEFT_BOT, Y_B3_TOP], [0, Y_B3_TOP], [0, Y_CR3_TOP], [CR3_LEFT_TOP, Y_CR3_TOP]]),
    centerlineFt: [[(CR3_LEFT_BOT + CR3_LEFT_TOP) / 2, (Y_B3_TOP + Y_CR3_TOP) / 2], [0, (Y_B3_TOP + Y_CR3_TOP) / 2]],
  },
  {
    name: 'Cross Road 4 (30 ft)',
    roadWidthFt: 30,
    ringFt: closeRing([[CR4_LEFT_BOT, Y_B4_TOP], [0, Y_B4_TOP], [0, Y_CR4_TOP], [CR4_LEFT_TOP, Y_CR4_TOP]]),
    centerlineFt: [[(CR4_LEFT_BOT + CR4_LEFT_TOP) / 2, (Y_B4_TOP + Y_CR4_TOP) / 2], [0, (Y_B4_TOP + Y_CR4_TOP) / 2]],
  },
];

// Irregular outer venture boundary tracing the smooth tapered diagonal edge on the South-West,
// stepping neatly around the excluded "OTHERS LAND" notch beside Plots 42 & 43,
// and bumping out cleanly across the 30' spine road to enclose Plots 44 & 45!
const PAD = 3.0; // ft (~0.91 m)
const ventureBoundaryFt = closeRing([
  // East approach edge along Plots 1 & 2 and Spine Road entry
  [-100.4 - PAD, Y_P2_BOT_LEFT - PAD],
  [SPINE_W + PAD, Y_P1_BOT_RIGHT - PAD],
  // North edge along East side of Spine Road up to Plot 44
  [SPINE_W + PAD, Y_P44_BOT - PAD],
  // Bump-out capturing Plots 44 & 45
  [SPINE_W + 45 + PAD, Y_P44_BOT - PAD],
  [SPINE_W + 45 + PAD, Y_P45_TOP + PAD],
  // West edge across top of Plots 45, Spine Road, and Plot 43
  [-158 - PAD, Y_P43_TOP_LEFT + PAD],
  // Notch stepping down & out around "OTHERS LAND"
  [-158 - PAD, Y_B5_ROW_TOP + PAD],
  [-255.3 - PAD, Y_B5_ROW_TOP + PAD],
  // Smooth tapered South-West boundary matching the brochure outer line
  [-255.3 - PAD, Y_CR4_TOP - 1],
  [-228.6 - PAD, Y_CR3_TOP - 1],
  [-193.7 - PAD, Y_CR2_TOP - 1],
  [-157.2 - PAD, Y_CR1_TOP - 1],
  [-100.4 - PAD, Y_P2_BOT_LEFT - PAD],
]);

// Compute centroid in brochure feet to center the local ENU frame neatly
const allPtsFt = ventureBoundaryFt.slice(0, -1);
const minPx = Math.min(...allPtsFt.map((p) => p[0]));
const maxPx = Math.max(...allPtsFt.map((p) => p[0]));
const minPy = Math.min(...allPtsFt.map((p) => p[1]));
const maxPy = Math.max(...allPtsFt.map((p) => p[1]));
const centerPx = (minPx + maxPx) / 2;
const centerPy = (minPy + maxPy) / 2;

// Exact 90° CCW compass transform (Brochure N = +px, Brochure W = +py, Brochure E = -py):
//   eastM  = -(py - centerPy) * FT_TO_M
//   northM =  (px - centerPx) * FT_TO_M
//   localX = eastM, localZ = -northM
function ftToLocalXZ([px, py]) {
  const eastM = -(py - centerPy) * FT_TO_M;
  const northM = (px - centerPx) * FT_TO_M;
  return [Number(eastM.toFixed(4)), Number((-northM).toFixed(4))];
}

function ftRingToLngLat(ringFt) {
  return ringFt.map((pt) => {
    const [x, z] = ftToLocalXZ(pt);
    return localMetersToLngLat(
      x,
      z,
      DEFAULT_CALIBRATION.anchorLat,
      DEFAULT_CALIBRATION.anchorLng,
      DEFAULT_CALIBRATION.bearingDeg,
      DEFAULT_CALIBRATION.scaleFactor
    );
  });
}

// Discrepancy audit between supplied reference coordinates
const distPinToOldAdmin = haversineM(
  GOOGLE_MAPS_PIN.lat,
  GOOGLE_MAPS_PIN.lng,
  PREVIOUS_ADMIN_ANCHOR.lat,
  PREVIOUS_ADMIN_ANCHOR.lng
);
const distPinToViewport = haversineM(
  GOOGLE_MAPS_PIN.lat,
  GOOGLE_MAPS_PIN.lng,
  GOOGLE_VIEWPORT_CENTER.lat,
  GOOGLE_VIEWPORT_CENTER.lng
);

// Build named brochure calibration control points (identifiable corners/junctions)
const brochureControlAnchors = [
  { id: 'CP-ENTRY-SE', label: 'Site Entry (Plot 1 SE Corner / Spine Start)', ptFt: [0, Y_P1_BOT_RIGHT] },
  { id: 'CP-P2-SW', label: 'Plot 2 SW Corner (Approach Road)', ptFt: [-100.4, Y_P2_BOT_LEFT] },
  { id: 'CP-CR1-JCT', label: 'Cross Road 1 T-Junction (Spine)', ptFt: [0, (Y_B1_TOP + Y_CR1_TOP) / 2] },
  { id: 'CP-CR4-JCT', label: 'Cross Road 4 T-Junction (Spine)', ptFt: [0, (Y_B4_TOP + Y_CR4_TOP) / 2] },
  { id: 'CP-P43-NW', label: 'Plot 43 West Corner (OTHERS LAND / HT Line)', ptFt: [-158, Y_P43_TOP_LEFT] },
  { id: 'CP-P45-NE', label: 'Plot 45 Outer Corner (North of Spine)', ptFt: [SPINE_W + 45, Y_P45_TOP] },
];

// Build GeoJSON FeatureCollection
const features = [];

// 1) Irregular Venture Boundary
features.push({
  type: 'Feature',
  id: 'venture-boundary-pn2',
  properties: {
    featureType: 'venture_boundary',
    name: 'Prasanthi Nagar - 2 Layout Boundary',
    surveyNumbers: ['37/2', '38'],
    village: 'Lagisettipalem',
    mandal: 'Sabbavaram',
    district: 'Anakapalli',
    geometrySource: 'brochure_page2_reconstructed',
    geometryAccuracy: 'approximate_uncalibrated',
    excludedAreas: ['OTHERS LAND (adjacent west-south corner beside Plots 42 & 43)'],
    plotCount: rawPlots.length,
  },
  geometry: {
    type: 'Polygon',
    coordinates: [ftRingToLngLat(ventureBoundaryFt)],
  },
});

// 2) 45 Individual Plot Polygons
for (const pl of rawPlots) {
  const plotId = `PN2-${String(pl.plotNo).padStart(2, '0')}`;
  features.push({
    type: 'Feature',
    id: plotId,
    properties: {
      featureType: 'plot',
      plotId,
      plotNumber: String(pl.plotNo),
      blockId: pl.blockId,
      blockColor: pl.blockColor,
      dimensions: pl.dimensions,
      areaSqYards: pl.areaSqYards,
      unit: 'sq. yd.',
      facing: pl.facing,
      roadWidthFt: pl.roadWidthFt,
      status: 'available',
      geometrySource: 'brochure_page2_reconstructed',
      geometryAccuracy: 'approximate_uncalibrated',
      htLineNote: pl.plotNo === 43 ? 'HT LINE passes across Plot 43 per brochure page 2' : undefined,
    },
    geometry: {
      type: 'Polygon',
      coordinates: [ftRingToLngLat(pl.ringFt)],
    },
  });
}

// 3) Internal Roads (Polygon) + 4) Road Centerlines (LineString)
for (const rd of rawRoads) {
  features.push({
    type: 'Feature',
    id: `road-${rd.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    properties: {
      featureType: 'road',
      name: rd.name,
      surface: 'blacktop',
      roadWidthFt: rd.roadWidthFt,
      geometrySource: 'brochure_page2_reconstructed',
      geometryAccuracy: 'approximate_uncalibrated',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [ftRingToLngLat(rd.ringFt)],
    },
  });

  features.push({
    type: 'Feature',
    id: `centerline-${rd.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    properties: {
      featureType: 'road_centerline',
      name: rd.name,
      roadWidthFt: rd.roadWidthFt,
      geometrySource: 'brochure_page2_reconstructed',
      geometryAccuracy: 'approximate_uncalibrated',
    },
    geometry: {
      type: 'LineString',
      coordinates: ftRingToLngLat(rd.centerlineFt),
    },
  });
}

// 5) Reference Locations (Point) — including coordinate discrepancy investigation
features.push(
  {
    type: 'Feature',
    id: 'ref-google-maps-pin',
    properties: {
      featureType: 'reference_point',
      refKind: 'google_maps_pin',
      name: GOOGLE_MAPS_PIN.label,
      latitude: GOOGLE_MAPS_PIN.lat,
      longitude: GOOGLE_MAPS_PIN.lng,
      geometrySource: 'supplied_google_maps_url',
      geometryAccuracy: 'reference_pin_not_survey_corner',
      note: 'Primary default anchor (matches !3d/!4d searched place pin near Aryabhatta Polytechnic College).',
    },
    geometry: {
      type: 'Point',
      coordinates: [GOOGLE_MAPS_PIN.lng, GOOGLE_MAPS_PIN.lat],
    },
  },
  {
    type: 'Feature',
    id: 'ref-previous-admin-anchor',
    properties: {
      featureType: 'reference_point',
      refKind: 'previous_admin_anchor',
      name: PREVIOUS_ADMIN_ANCHOR.label,
      latitude: PREVIOUS_ADMIN_ANCHOR.lat,
      longitude: PREVIOUS_ADMIN_ANCHOR.lng,
      distanceFromGooglePinM: Number(distPinToOldAdmin.toFixed(2)),
      geometrySource: 'admin_database_history',
      geometryAccuracy: 'unverified_manual_anchor',
      note: `Offset ${distPinToOldAdmin.toFixed(1)} m east of Google Maps pin (closer to Jesus Prayer Hall).`,
    },
    geometry: {
      type: 'Point',
      coordinates: [PREVIOUS_ADMIN_ANCHOR.lng, PREVIOUS_ADMIN_ANCHOR.lat],
    },
  },
  {
    type: 'Feature',
    id: 'ref-google-viewport-center',
    properties: {
      featureType: 'reference_point',
      refKind: 'viewport_center',
      name: GOOGLE_VIEWPORT_CENTER.label,
      latitude: GOOGLE_VIEWPORT_CENTER.lat,
      longitude: GOOGLE_VIEWPORT_CENTER.lng,
      distanceFromGooglePinM: Number(distPinToViewport.toFixed(2)),
      geometrySource: 'supplied_google_maps_url',
      geometryAccuracy: 'camera_viewport_not_land',
      note: `Offset ${distPinToViewport.toFixed(1)} m south of Google Maps pin. Browser camera center only; do NOT use as venture anchor.`,
    },
    geometry: {
      type: 'Point',
      coordinates: [GOOGLE_VIEWPORT_CENTER.lng, GOOGLE_VIEWPORT_CENTER.lat],
    },
  }
);

// Brochure HT line reference crossing Plot 43
features.push({
  type: 'Feature',
  id: 'ref-ht-line-crossing',
  properties: {
    featureType: 'reference_point',
    refKind: 'landmark',
    name: 'HT Line Crossing (Plot 43)',
    geometrySource: 'brochure_page2_reconstructed',
    geometryAccuracy: 'approximate_uncalibrated',
  },
  geometry: {
    type: 'Point',
    coordinates: ftRingToLngLat([[-90, Y_P42_TOP + 26]])[0],
  },
});

const allLng = features.flatMap((f) => {
  const g = f.geometry;
  if (g.type === 'Point') return [g.coordinates[0]];
  if (g.type === 'LineString') return g.coordinates.map((c) => c[0]);
  return g.coordinates[0].map((c) => c[0]);
});
const allLat = features.flatMap((f) => {
  const g = f.geometry;
  if (g.type === 'Point') return [g.coordinates[1]];
  if (g.type === 'LineString') return g.coordinates.map((c) => c[1]);
  return g.coordinates[0].map((c) => c[1]);
});

const geojson = {
  type: 'FeatureCollection',
  name: 'Prasanthi Nagar - 2 Layout',
  bbox: [
    Math.min(...allLng),
    Math.min(...allLat),
    Math.max(...allLng),
    Math.max(...allLat),
  ],
  metadata: {
    projectName: 'Prasanthi Nagar - 2 Layout',
    developer: 'Grace SRK Builders & Developers',
    village: 'Lagisettipalem',
    mandal: 'Sabbavaram',
    district: 'Anakapalli',
    surveyNumbers: ['37/2', '38'],
    crs: 'EPSG:4326 / OGC:CRS84',
    coordinateOrder: '[longitude, latitude]',
    compassConvention: 'Brochure page +X (right) = True North; +Y (up) = West; rotated 90° CCW to ENU.',
    sourceDocuments: [
      'File Scan12-18-2026 11.33.pdf (Page 2 layout & table)',
      'Google Maps satellite screenshot (17°47\'05.4"N 83°05\'31.3"E)',
      'Prasanthi_Nagar_2_ORGANIZED.geojson (cross-checked; Plot 28 corrected to brochure 48 x 50 ft)',
    ],
    coordinateDiscrepancyAnalysis: {
      googleMapsPin: GOOGLE_MAPS_PIN,
      previousAdminAnchor: PREVIOUS_ADMIN_ANCHOR,
      googleViewportCenter: GOOGLE_VIEWPORT_CENTER,
      googlePinToPreviousAdminMeters: Number(distPinToOldAdmin.toFixed(2)),
      googlePinToViewportCenterMeters: Number(distPinToViewport.toFixed(2)),
      recommendation:
        'Use Google Maps pin (17.784833, 83.092028) as initial approximate anchor and calibrate translation/rotation/scale in Admin using satellite-identifiable control points.',
    },
    calibration: {
      ...DEFAULT_CALIBRATION,
      controlPointPresets: brochureControlAnchors.map((cp) => ({
        id: cp.id,
        label: cp.label,
        brochureLocalXZ: ftToLocalXZ(cp.ptFt),
      })),
    },
    counts: {
      plots: rawPlots.length,
      roads: rawRoads.length,
      roadCenterlines: rawRoads.length,
      ventureBoundary: 1,
      referencePoints: 4,
    },
    dataQualityWarning:
      'Approximate uncalibrated brochure reconstruction. NOT surveyed legal boundaries. Calibrate control points against verified satellite imagery or DGPS survey.',
  },
  features,
};

// =====================================================================
// STRICT GEOMETRY & ATTRIBUTE VALIDATION (Phase 7)
// =====================================================================
function signedArea(ring) {
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return s / 2;
}

function pointInRing(pt, ring) {
  const [px, py] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const hit = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-15) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function segCross(a, b, c, d) {
  const orient = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < -1e-9 && o3 * o4 < -1e-9;
}

function hasSelfIntersection(ring) {
  const n = ring.length - 1;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segCross(ring[i], ring[i + 1], ring[j], ring[j + 1])) return true;
    }
  }
  return false;
}

function polyOverlapFt(ringA, ringB) {
  // Sutherland-Hodgman clipper for convex polygons; exact overlap check for rectangles/trapezoids
  const a = ringA.slice(0, -1);
  const b = ringB.slice(0, -1);
  const signB = signedArea(ringB) >= 0 ? 1 : -1;
  let subject = a;
  for (let i = 0; i < b.length; i++) {
    const p1 = b[i];
    const p2 = b[(i + 1) % b.length];
    const inside = (pt) => ((p2[0] - p1[0]) * (pt[1] - p1[1]) - (p2[1] - p1[1]) * (pt[0] - p1[0])) * signB >= -1e-7;
    const isect = (s, e) => {
      const a1 = e[1] - s[1], b1 = s[0] - e[0], c1 = a1 * s[0] + b1 * s[1];
      const a2 = p2[1] - p1[1], b2 = p1[0] - p2[0], c2 = a2 * p1[0] + b2 * p1[1];
      const det = a1 * b2 - a2 * b1;
      return Math.abs(det) < 1e-12 ? s : [(b2 * c1 - b1 * c2) / det, (a1 * c2 - a2 * c1) / det];
    };
    const out = [];
    if (!subject.length) return 0;
    let prev = subject[subject.length - 1];
    let prevIn = inside(prev);
    for (const curr of subject) {
      const currIn = inside(curr);
      if (currIn) {
        if (!prevIn) out.push(isect(prev, curr));
        out.push(curr);
      } else if (prevIn) {
        out.push(isect(prev, curr));
      }
      prev = curr;
      prevIn = currIn;
    }
    subject = out;
  }
  if (subject.length < 3) return 0;
  return Math.abs(signedArea([...subject, subject[0]]));
}

const errors = [];
if (rawPlots.length !== 45) errors.push(`Expected 45 plots, got ${rawPlots.length}`);
const nums = rawPlots.map((p) => p.plotNo).sort((a, b) => a - b);
for (let i = 1; i <= 45; i++) {
  if (nums[i - 1] !== i) errors.push(`Missing/duplicate plot number at index ${i}: got ${nums[i - 1]}`);
}
for (const pl of rawPlots) {
  const f = pl.ringFt[0];
  const l = pl.ringFt[pl.ringFt.length - 1];
  if (f[0] !== l[0] || f[1] !== l[1]) errors.push(`Plot ${pl.plotNo} ring not closed`);
  if (hasSelfIntersection(pl.ringFt)) errors.push(`Plot ${pl.plotNo} self-intersects`);
  const areaSqYdCalc = Math.abs(signedArea(pl.ringFt)) / 9;
  if (Math.abs(areaSqYdCalc - pl.areaSqYards) > 6.5) {
    errors.push(`Plot ${pl.plotNo} geometry area ${areaSqYdCalc.toFixed(1)} vs brochure ${pl.areaSqYards}`);
  }
  for (const pt of pl.ringFt.slice(0, -1)) {
    if (!pointInRing(pt, ventureBoundaryFt)) {
      errors.push(`Plot ${pl.plotNo} vertex [${pt}] outside venture boundary!`);
    }
  }
}
for (let i = 0; i < rawPlots.length; i++) {
  for (let j = i + 1; j < rawPlots.length; j++) {
    const ov = polyOverlapFt(rawPlots[i].ringFt, rawPlots[j].ringFt);
    if (ov > 0.25) {
      errors.push(`Plot ${rawPlots[i].plotNo} overlaps Plot ${rawPlots[j].plotNo} by ${ov.toFixed(2)} sq.ft`);
    }
  }
}
for (const pl of rawPlots) {
  for (const rd of rawRoads) {
    const ov = polyOverlapFt(pl.ringFt, rd.ringFt);
    if (ov > 0.25) {
      errors.push(`Plot ${pl.plotNo} overlaps Road "${rd.name}" by ${ov.toFixed(2)} sq.ft`);
    }
  }
}

console.log('VALIDATION RESULT:', errors.length === 0 ? 'ALL CHECKS PASSED (0 errors)' : `${errors.length} ERROR(S):`);
if (errors.length) {
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}

console.log('DISCREPANCY AUDIT:', geojson.metadata.coordinateDiscrepancyAnalysis);
console.log('BBOX:', geojson.bbox);

const outPath = path.resolve('public/gis/prasanthi_nagar_2_reconstructed.geojson');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(geojson, null, 2));
console.log('WROTE:', outPath, `(${fs.statSync(outPath).size} bytes)`);

// Also save brochure-frame JSON for visual overlay comparison against PDF page 2
const debugFtPath = path.resolve(
  'C:/Users/Manibabu/.gemini/antigravity/brain/419e6207-5877-499e-8f74-0536cf1160ef/scratch/pn2_brochure_ft.json'
);
fs.writeFileSync(
  debugFtPath,
  JSON.stringify({ rawPlots, rawRoads, ventureBoundaryFt, centerPx, centerPy }, null, 2)
);
console.log('WROTE DEBUG:', debugFtPath);
