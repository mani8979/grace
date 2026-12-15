/**
 * Generates a seamless equirectangular wispy Earth cloud canvas
 * using multi-octave periodic value noise + mid-latitude/ITCZ atmospheric bands.
 */
export function createEarthCloudCanvas(width = 1024, height = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;

  const hash = (ix: number, iy: number, periodX: number, seed: number) => {
    const wx = ((ix % periodX) + periodX) % periodX;
    let n = wx * 374761393 + iy * 668265263 + seed * 1442695041;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  };

  const smoothNoise = (x: number, y: number, freqX: number, freqY: number, seed: number) => {
    const fx = x * freqX;
    const fy = y * freqY;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const ux = tx * tx * (3 - 2 * tx);
    const uy = ty * ty * (3 - 2 * ty);

    const a = hash(x0, y0, freqX, seed);
    const b = hash(x0 + 1, y0, freqX, seed);
    const c = hash(x0, y0 + 1, freqX, seed);
    const d = hash(x0 + 1, y0 + 1, freqX, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };

  const fbm = (u: number, v: number, baseX: number, baseY: number, seed: number) => {
    let val = 0;
    let amp = 0.52;
    let fx = baseX;
    let fy = baseY;
    for (let o = 0; o < 5; o++) {
      val += amp * smoothNoise(u, v, fx, fy, seed + o * 31);
      fx *= 2;
      fy *= 2;
      amp *= 0.5;
    }
    return val;
  };

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const latRad = (0.5 - v) * Math.PI;
    const bandMod =
      0.86 +
      0.16 * Math.cos(latRad * 2.1) -
      0.12 * Math.exp(-Math.pow((Math.abs(latRad) - 0.45) / 0.16, 2));

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const warpU = u + 0.045 * (fbm(u, v, 4, 2, 11) - 0.5);
      const warpV = v + 0.03 * (fbm(u, v, 4, 2, 29) - 0.5);

      const n1 = fbm(warpU, warpV, 6, 3, 7);
      const n2 = fbm(warpU, warpV, 16, 8, 53);
      const cloud = (n1 * 0.7 + n2 * 0.3) * bandMod;

      const t = Math.max(0, Math.min(1, (cloud - 0.48) / 0.34));
      const alpha = Math.pow(t, 1.45) * 215;

      const idx = (y * width + x) * 4;
      data[idx] = 248;
      data[idx + 1] = 251;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(alpha);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}
