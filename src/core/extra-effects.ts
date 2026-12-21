export type Param = [name: string, min: number, max: number, initial: number];
export const center: Param[] = [
  ["Center X (%)", 0, 100, 50],
  ["Center Y (%)", 0, 100, 50],
];
const angle: Param = ["Angle", -180, 180, 0],
  cell: Param = ["Cell size", 2, 100, 12],
  radius: Param = ["Radius", 1, 40, 6],
  seed: Param = ["Seed", 0, 999, 1],
  scale: Param = ["Scale", 4, 500, 60],
  amount: Param = ["Amount", -100, 100, 70];
export const extra = {
  Linocut: [["Threshold", 0, 255, 128], ["Spacing", 2, 30, 6], angle],
  Mosaic: [cell, ["Grout (%)", 0, 80, 12]],
  Pointillism: [cell, ["Dot size (%)", 10, 140, 90], seed],
  "Stained glass": [cell, ["Lead (%)", 0, 50, 10], seed],
  "Bokeh blur": [radius, ["Highlight boost", 0, 100, 50]],
  "Fragment blur": [["Fragments", 2, 30, 4], ["Distance", 1, 100, 10], angle],
  "Sketch blur": [radius, ["Percentile", 0, 100, 50], ["Smoothness", 1, 10, 4]],
  "Quantize / Dither": [
    ["Levels per channel", 2, 16, 4],
    ["Diffusion (%)", 0, 100, 100],
  ],
  Crystalize: [cell, seed],
  Dents: [scale, ["Displacement", 0, 100, 12], seed],
  Morphology: [
    ["Radius", 1, 8, 2],
    ["Dilate (1) / erode (0)", 0, 1, 1],
  ],
  "Polar inversion": [amount, ...center],
  Spherize: [amount, ...center],
  Waves: [["Wavelength", 2, 300, 40], ["Amplitude", 0, 100, 8], angle],
  "Red eye removal": [
    ["Tolerance", 0, 100, 45],
    ["Correction (%)", 0, 100, 100],
  ],
  Straighten: [["Angle", -45, 45, 2]],
  Halftone: [cell, angle],
} satisfies Record<string, Param[]>;

function hash(x: number, y: number, seed: number) {
  let n =
    Math.imul(x, 374761393) +
    Math.imul(y, 668265263) +
    Math.imul(seed, 1013904223);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function extraEffect(
  image: ImageData,
  kind: keyof typeof extra,
  [p, q, u]: number[],
  mask?: Uint8Array,
) {
  const { width: w, height: h, data: d } = image;
  const index = (x: number, y: number) =>
    4 *
    (Math.max(0, Math.min(w - 1, Math.round(x))) +
      w * Math.max(0, Math.min(h - 1, Math.round(y))));
  if (kind === "Quantize / Dither") {
    const step = 255 / (p - 1),
      stride = 3 * (w + 2),
      errors = new Float32Array(2 * stride);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = 4 * (y * w + x);
        if (!d[i + 3] || (mask && !mask[i / 4])) continue;
        for (let c = 0; c < 3; c++) {
          const j = 3 * (x + 1) + c,
            v = d[i + c] + errors[j];
          d[i + c] = Math.round(v / step) * step;
          const e = ((v - d[i + c]) * q) / 1600;
          errors[j + 3] += 7 * e;
          errors[j + stride - 3] += 3 * e;
          errors[j + stride] += 5 * e;
          errors[j + stride + 3] += e;
        }
      }
      errors.copyWithin(0, stride);
      errors.fill(0, stride);
    }
    return image;
  }
  const src = d.slice(),
    theta =
      ((kind === "Straighten" ? p : kind === "Halftone" ? q : u) * Math.PI) /
      180,
    cos = Math.cos(theta),
    sin = Math.sin(theta);
  const zoom = Math.abs(cos) + Math.abs(sin) * Math.max(w / h, h / w);
  const offsets: number[][] = [];
  if (kind === "Fragment blur" || kind === "Bokeh blur") {
    const count =
      kind === "Fragment blur" ? p : Math.min(128, Math.ceil(Math.PI * p * p));
    for (let k = 0; k < count; k++) {
      const a =
        kind === "Fragment blur"
          ? theta + (k * 2 * Math.PI) / count
          : k * 2.399963;
      const r = kind === "Fragment blur" ? q : p * Math.sqrt((k + 0.5) / count);
      offsets.push([Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))]);
    }
  }
  const weights =
    kind === "Bokeh blur"
      ? Float64Array.from(
          { length: 766 },
          (_, n) => 1 + q * 0.1 * (n / 765) ** 4,
        )
      : null;
  const samples = Array.from(
    { length: 3 },
    () => new Uint8Array(kind === "Sketch blur" ? 5 * u + 1 : 0),
  );
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x);
      if (mask && !mask[i / 4]) continue;
      let sx = x,
        sy = y;
      switch (kind) {
        case "Bokeh blur":
        case "Fragment blur": {
          let r = 0,
            g = 0,
            b = 0,
            a = 0,
            total = 0;
          for (let k = 0; k < offsets.length; k++) {
            const o = offsets[k],
              j = index(x + o[0], y + o[1]),
              weight = weights ? weights[src[j] + src[j + 1] + src[j + 2]] : 1;
            const alpha = src[j + 3] * weight;
            a += alpha;
            total += weight;
            r += alpha * src[j];
            g += alpha * src[j + 1];
            b += alpha * src[j + 2];
          }
          d[i] = r / (a || 1);
          d[i + 1] = g / (a || 1);
          d[i + 2] = b / (a || 1);
          d[i + 3] = a / total;
          continue;
        }
        case "Sketch blur": {
          let n = 0;
          for (let k = 0; k < samples[0].length; k++) {
            const j = k
              ? index(
                  x + p * (2 * hash(x, y, k) - 1),
                  y + p * (2 * hash(y, x, k + 54) - 1),
                )
              : i;
            if (!src[j + 3]) continue;
            for (let c = 0; c < 3; c++) samples[c][n] = src[j + c];
            n++;
          }
          if (n)
            for (let c = 0; c < 3; c++) {
              const channel = samples[c];
              d[i + c] = (
                n === channel.length ? channel : channel.subarray(0, n)
              ).sort()[Math.round(((n - 1) * q) / 100)];
            }
          continue;
        }
        case "Morphology": {
          for (let yy = Math.max(0, y - p); yy <= Math.min(h - 1, y + p); yy++)
            for (
              let xx = Math.max(0, x - p);
              xx <= Math.min(w - 1, x + p);
              xx++
            )
              for (let c = 0; c < 4; c++) {
                const v = src[4 * (yy * w + xx) + c];
                d[i + c] = q ? Math.max(d[i + c], v) : Math.min(d[i + c], v);
              }
          continue;
        }
        case "Red eye removal": {
          const neutral = (d[i + 1] + d[i + 2]) / 2;
          if (d[i] > neutral + (100 - p) * 1.4)
            d[i] += ((neutral - d[i]) * q) / 100;
          continue;
        }
        case "Linocut":
        case "Halftone": {
          const lum = (src[i] + 2 * src[i + 1] + src[i + 2]) / 4;
          const a = x * cos + y * sin,
            b = y * cos - x * sin;
          const white =
            kind === "Linocut"
              ? lum > p + 80 * Math.sin((2 * Math.PI * a) / q)
              : Math.hypot(
                  a / p - Math.round(a / p),
                  b / p - Math.round(b / p),
                ) > Math.sqrt((1 - lum / 255) / Math.PI);
          d[i] = d[i + 1] = d[i + 2] = white ? 255 : 0;
          continue;
        }
        case "Straighten": {
          const dx = x - (w - 1) / 2,
            dy = y - (h - 1) / 2;
          sx += (dx * cos + dy * sin) / zoom - dx;
          sy += (dy * cos - dx * sin) / zoom - dy;
          break;
        }
        case "Waves": {
          const shift = q * Math.sin((2 * Math.PI * (x * cos + y * sin)) / p);
          sx -= shift * sin;
          sy += shift * cos;
          break;
        }
        case "Dents": {
          const a = x / p,
            b = y / p,
            xx = Math.floor(a),
            yy = Math.floor(b),
            t = a - xx,
            v = b - yy;
          for (let k = 0; k < 2; k++) {
            const s = u + 123 * k;
            const shift =
              q *
              (2 *
                ((1 - v) *
                  ((1 - t) * hash(xx, yy, s) + t * hash(xx + 1, yy, s)) +
                  v *
                    ((1 - t) * hash(xx, yy + 1, s) +
                      t * hash(xx + 1, yy + 1, s))) -
                1);
            if (k) sy += shift;
            else sx += shift;
          }
          break;
        }
        case "Polar inversion":
        case "Spherize": {
          const dx = x - ((w - 1) * q) / 100,
            dy = y - ((h - 1) * u) / 100,
            r = (2 * Math.hypot(dx, dy)) / Math.min(w, h);
          if (!r) continue;
          const factor =
            kind === "Polar inversion"
              ? 1 / (r * r)
              : r >= 1
                ? 1
                : (2 * Math.asin(r)) / (Math.PI * r);
          sx += (dx * (factor - 1) * p) / 100;
          sy += (dy * (factor - 1) * p) / 100;
          break;
        }
        case "Mosaic":
        case "Crystalize":
        case "Pointillism":
        case "Stained glass": {
          const tx = Math.floor(x / p),
            ty = Math.floor(y / p),
            seed = kind === "Crystalize" ? q : u;
          let first = Infinity,
            second = Infinity;
          if (kind === "Mosaic") {
            sx = (tx + 0.5) * p;
            sy = (ty + 0.5) * p;
          } else
            for (let a = tx - 1; a <= tx + 1; a++)
              for (let b = ty - 1; b <= ty + 1; b++) {
                const xx = (a + 0.15 + 0.7 * hash(a, b, seed)) * p,
                  yy = (b + 0.15 + 0.7 * hash(a, b, seed + 1)) * p;
                const dist = (xx - x) ** 2 + (yy - y) ** 2;
                if (dist < first) {
                  second = first;
                  first = dist;
                  sx = xx;
                  sy = yy;
                } else second = Math.min(second, dist);
              }
          if (
            (kind === "Mosaic" && Math.min(x % p, y % p) < (p * q) / 100) ||
            (kind === "Stained glass" &&
              Math.sqrt(second) - Math.sqrt(first) < (p * q) / 100) ||
            (kind === "Pointillism" && Math.sqrt(first) > (p * q) / 200)
          ) {
            d[i] = d[i + 1] = d[i + 2] = kind === "Pointillism" ? 255 : 24;
            continue;
          }
          break;
        }
      }
      const j = index(sx, sy);
      for (let c = 0; c < 4; c++) d[i + c] = src[j + c];
    }
  return image;
}
