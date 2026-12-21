import { dropShadow, maxOffset, maxRadius } from "./shadow";
import { center, extra, extraEffect, type Param } from "./extra-effects";
export const adjustments = {
  Exposure: [["Exposure (EV)", -5, 5, 0]],
  "Temperature and Tint": [
    ["Temperature", -100, 100, 0],
    ["Tint", -100, 100, 0],
  ],
  "Brightness / Contrast": [
    ["Brightness", -100, 100, 0],
    ["Contrast", -100, 100, 0],
  ],
  "Hue / Saturation": [
    ["Hue", -180, 180, 0],
    ["Saturation", 0, 200, 100],
    ["Lightness", -100, 100, 0],
  ],
  "Highlights and Shadows": [
    ["Highlights", -100, 100, 0],
    ["Shadows", -100, 100, 0],
    ["Clarity", -100, 100, 0],
  ],
  Levels: [
    ["Black point", 0, 254, 0],
    ["White point", 1, 255, 255],
    ["Gamma (%)", 10, 300, 100],
    ["Output black", 0, 255, 0],
    ["Output white", 0, 255, 255],
  ],
  Curves: [
    ["Start input", 0, 0, 0],
    ["Start output", 0, 255, 0],
    ["End input", 255, 255, 255],
    ["End output", 0, 255, 255],
  ],
  "Auto level": [],
  "Black and white": [],
  "Invert colors": [],
  "Invert alpha": [],
  Sepia: [],
  Posterize: [["Levels", 2, 64, 8]],
} satisfies Record<string, Param[]>;
export const alignments = [
  "Center both",
  "Center horizontally",
  "Center vertically",
  "Left",
  "Right",
  "Top",
  "Bottom",
  "Top left",
  "Top right",
  "Bottom left",
  "Bottom right",
];
export const effects = {
  ...extra,
  "Julia fractal": [
    ["Zoom", 1, 100, 1],
    ["Iterations", 5, 150, 40],
    ["Angle", -180, 180, 155],
  ],
  Turbulence: [
    ["Scale", 4, 500, 60],
    ["Seed", 0, 999, 1],
  ],
  "Median blur": [
    ["Radius", 1, 4, 2],
    ["Percentile", 0, 100, 50],
  ],
  "Square blur": [["Radius", 1, 60, 4]],

  Alignment: [["Position", 0, alignments.length - 1, 0]],
  "Drop shadow": [
    ["Offset X", -maxOffset, maxOffset, 6],
    ["Offset Y", -maxOffset, maxOffset, 6],
    ["Radius", 0, maxRadius, 5],
    ["Opacity", 0, 100, 65],
  ],
  "Motion blur": [
    ["Distance", 1, 100, 15],
    ["Angle", -180, 180, 0],
  ],
  "Radial blur": [["Angle", 1, 90, 10], ...center],
  "Zoom blur": [["Amount", 1, 100, 20], ...center],
  "Surface blur": [
    ["Radius", 1, 6, 2],
    ["Threshold", 1, 255, 35],
  ],
  Median: [["Radius", 1, 4, 1]],
  "Reduce noise": [["Strength", 1, 100, 60]],
  Glow: [
    ["Radius", 1, 40, 6],
    ["Amount", 1, 100, 50],
  ],
  "Soften portrait": [
    ["Radius", 1, 40, 5],
    ["Softness", 1, 100, 45],
    ["Warmth", 0, 100, 20],
  ],
  "Pencil sketch": [
    ["Radius", 1, 25, 4],
    ["Contrast", 1, 100, 30],
  ],
  "Ink sketch": [
    ["Outline", 1, 100, 50],
    ["Levels", 2, 16, 6],
  ],
  "Oil painting": [
    ["Radius", 1, 6, 3],
    ["Intensity levels", 2, 64, 12],
  ],
  Twist: [["Angle", -360, 360, 90], ...center],
  Bulge: [["Amount", -100, 100, 50], ...center],
  "Tile reflection": [
    ["Tile size", 4, 200, 40],
    ["Curvature", -30, 30, 5],
  ],
  "Frosted glass": [
    ["Radius", 1, 50, 5],
    ["Seed", 0, 999, 17],
  ],
  Outline: [
    ["Radius", 1, 5, 1],
    ["Intensity", 1, 100, 50],
  ],
  Relief: [["Strength", 1, 10, 2]],
  "Ordered dither": [["Levels", 2, 16, 3]],
  Clouds: [
    ["Scale", 4, 500, 100],
    ["Seed", 0, 999, 1],
  ],
  "Mandelbrot fractal": [
    ["Zoom", 1, 100, 1],
    ["Iterations", 5, 150, 40],
  ],

  "Gaussian blur": [["Radius", 1, 60, 4]],
  "Box blur": [["Radius", 1, 60, 4]],
  Sharpen: [["Amount", 1, 100, 35]],
  Pixelate: [["Cell size", 2, 128, 10]],
  "Add noise": [
    ["Intensity", 1, 100, 12],
    ["Color (%)", 0, 100, 0],
    ["Seed", 0, 999, 147],
  ],
  Emboss: [["Angle", -180, 180, 45]],
  "Edge detect": [["Strength", 1, 10, 1]],
  Vignette: [["Strength", 1, 100, 55], ...center],
} satisfies Record<string, Param[]>;
export const effectGroups = {
  Artistic: [
    "Linocut",
    "Mosaic",
    "Pointillism",
    "Stained glass",
    "Ink sketch",
    "Oil painting",
    "Pencil sketch",
  ],
  Blurs: [
    "Bokeh blur",
    "Fragment blur",
    "Median blur",
    "Sketch blur",
    "Square blur",
    "Box blur",
    "Gaussian blur",
    "Motion blur",
    "Radial blur",
    "Surface blur",
    "Zoom blur",
  ],
  Color: ["Quantize / Dither", "Ordered dither"],
  Distort: [
    "Crystalize",
    "Dents",
    "Morphology",
    "Polar inversion",
    "Spherize",
    "Waves",
    "Bulge",
    "Frosted glass",
    "Pixelate",
    "Tile reflection",
    "Twist",
  ],
  Noise: ["Add noise", "Median", "Reduce noise"],
  Object: ["Alignment", "Drop shadow"],
  Photo: [
    "Red eye removal",
    "Straighten",
    "Glow",
    "Sharpen",
    "Soften portrait",
    "Vignette",
  ],
  Render: ["Julia fractal", "Turbulence", "Clouds", "Mandelbrot fractal"],
  Stylize: ["Halftone", "Edge detect", "Emboss", "Outline", "Relief"],
} satisfies Record<string, (keyof typeof effects)[]>;
export type Filter = keyof typeof adjustments | keyof typeof effects;
export const filters: Record<Filter, Param[]> = { ...adjustments, ...effects };

function blur(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  r: number,
  passes = 1,
) {
  const tmp = new Uint8ClampedArray(src.length);
  // Sliding sums of premultiplied color avoid dark fringes around transparent pixels.
  function pass(
    input: Uint8ClampedArray,
    output: Uint8ClampedArray,
    rows: number,
    len: number,
    step: number,
    stride: number,
  ) {
    for (let y = 0; y < rows; y++) {
      let a = 0,
        red = 0,
        g = 0,
        b = 0;
      function add(x: number, sign: number) {
        const i = (stride * y + step * Math.min(len - 1, Math.max(0, x))) * 4,
          alpha = input[i + 3] * sign;
        a += alpha;
        red += input[i] * alpha;
        g += input[i + 1] * alpha;
        b += input[i + 2] * alpha;
      }
      for (let x = -r; x <= r; x++) add(x, 1);
      for (let x = 0; x < len; x++) {
        const j = (stride * y + step * x) * 4;
        output[j] = red / (a || 1);
        output[j + 1] = g / (a || 1);
        output[j + 2] = b / (a || 1);
        output[j + 3] = a / (2 * r + 1);
        add(x - r, -1);
        add(x + r + 1, 1);
      }
    }
  }
  for (let k = 0; k < passes; k++) {
    pass(src, tmp, h, w, 1, w);
    pass(tmp, src, w, h, w, 1);
  }
}
// Slide one column at a time. The coarse counts narrow each rank lookup
// to 16 values, including at clipped edges and around transparent pixels.
function medianFilter(
  image: ImageData,
  radius: number,
  percentile: number | undefined,
  strength: number,
) {
  const { width: w, height: h, data: d } = image,
    src = d.slice();
  const bins = new Int32Array(3 * 256),
    coarse = new Int32Array(3 * 16);
  let count = 0;
  function column(x: number, top: number, bottom: number, delta: number) {
    for (let y = top; y < bottom; y++) {
      const i = (y * w + x) * 4;
      if (!src[i + 3]) continue;
      count += delta;
      for (let c = 0; c < 3; c++) {
        const index = c * 256 + src[i + c];
        bins[index] += delta;
        coarse[index >> 4] += delta;
      }
    }
  }
  for (let y = 0; y < h; y++) {
    const top = Math.max(0, y - radius),
      bottom = Math.min(h, y + radius + 1);
    bins.fill(0);
    coarse.fill(0);
    count = 0;
    for (let x = 0; x < Math.min(radius, w); x++) column(x, top, bottom, 1);
    for (let x = 0; x < w; x++) {
      if (x + radius < w) column(x + radius, top, bottom, 1);
      if (x > radius) column(x - radius - 1, top, bottom, -1);
      const i = (y * w + x) * 4;
      if (!src[i + 3]) continue;
      const rank =
        percentile === undefined
          ? count >> 1
          : Math.round(((count - 1) * percentile) / 100);
      for (let c = 0; c < 3; c++) {
        let remaining = rank,
          group = c * 16;
        while (remaining >= coarse[group]) remaining -= coarse[group++];
        let index = group * 16;
        while (remaining >= bins[index]) remaining -= bins[index++];
        const median = index - c * 256;
        d[i + c] += (median - src[i + c]) * strength;
      }
    }
  }
  return image;
}
export function processImage(
  image: ImageData,
  kind: Filter,
  values: number[],
  mask?: Uint8Array,
) {
  const { width: w, height: h, data: d } = image;
  const [p, q, u] = values;
  if (kind in extra)
    return extraEffect(image, kind as keyof typeof extra, values, mask);
  if (kind === "Curves" || kind === "Levels") {
    const lut = new Uint8ClampedArray(256);
    let j = 0;
    for (let i = 0; i < 256; i++) {
      if (kind === "Levels") {
        const low = values[3] ?? 0,
          high = values[4] ?? 255;
        lut[i] =
          low +
          (high - low) *
            Math.min(1, Math.max(0, (i - p) / Math.max(1, q - p))) ** (100 / u);
      } else {
        while (j + 4 < values.length && i > values[j + 2]) j += 2;
        lut[i] =
          values[j + 1] +
          ((values[j + 3] - values[j + 1]) * (i - values[j])) /
            (values[j + 2] - values[j]);
      }
    }
    for (let i = 0; i < d.length; i += 4)
      if (d[i + 3]) for (let c = 0; c < 3; c++) d[i + c] = lut[d[i + c]];
    return image;
  }
  if (kind === "Highlights and Shadows") {
    const base = u ? d.slice() : null;
    if (base) blur(base, w, h, 8, 2);
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const l = (d[i] + 2 * d[i + 1] + d[i + 2]) / 1020;
      const delta =
        (p * l * l + q * (1 - l) ** 2) * 4 * l * (1 - l) +
        (base
          ? (u / 100) *
            (255 * l - (base[i] + 2 * base[i + 1] + base[i + 2]) / 4)
          : 0);
      for (let c = 0; c < 3; c++) d[i + c] += delta;
    }
    return image;
  }
  if (kind === "Alignment") {
    const src = d.slice();
    let left = w,
      top = h,
      right = -1,
      bottom = -1;
    for (let i = 0; i < w * h; i++) {
      if (!src[i * 4 + 3] || (mask && !mask[i])) continue;
      const x = i % w,
        y = Math.floor(i / w);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (right < 0) return image;
    const position = alignments[p].toLowerCase();
    const dx = position.includes("left")
      ? -left
      : position.includes("right")
        ? w - 1 - right
        : p === 0 || p === 1
          ? Math.floor((w - left - right - 1) / 2)
          : 0;
    const dy = position.includes("top")
      ? -top
      : position.includes("bottom")
        ? h - 1 - bottom
        : p === 0 || p === 2
          ? Math.floor((h - top - bottom - 1) / 2)
          : 0;
    d.fill(0);
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        const i = y * w + x;
        if (!mask || mask[i])
          d.set(src.subarray(i * 4, i * 4 + 4), 4 * (i + dy * w + dx));
      }
    return image;
  }
  if (
    kind === "Clouds" ||
    kind === "Turbulence" ||
    kind === "Julia fractal" ||
    kind === "Mandelbrot fractal"
  ) {
    const noise = (x: number, y: number) => {
      let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + q;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let value = 0;
        if (kind === "Clouds" || kind === "Turbulence") {
          for (let size = p, weight = 0.5; size >= 1; size /= 2, weight /= 2) {
            const a = Math.floor(x / size),
              b = Math.floor(y / size),
              tx = x / size - a,
              ty = y / size - b;
            const sample =
              (1 - ty) * ((1 - tx) * noise(a, b) + tx * noise(a + 1, b)) +
              ty * ((1 - tx) * noise(a, b + 1) + tx * noise(a + 1, b + 1));
            value +=
              weight * (kind === "Clouds" ? sample : Math.abs(2 * sample - 1));
          }
        } else {
          const scale = 3.5 / (w * p),
            julia = kind === "Julia fractal",
            dx = (x - w / 2) * scale,
            dy = (y - h / 2) * scale,
            cx = julia ? 0.79 * Math.cos((u * Math.PI) / 180) : dx - 0.74,
            cy = julia ? 0.79 * Math.sin((u * Math.PI) / 180) : dy + 0.1;
          let a = julia ? dx : 0,
            b = julia ? dy : 0,
            n = 0;
          while (a * a + b * b <= 4 && n < q) {
            const next = a * a - b * b + cx;
            b = 2 * a * b + cy;
            a = next;
            n++;
          }
          value = n === q ? 0 : Math.sqrt(n / q);
        }
        const i = 4 * (x + y * w);
        d[i] = d[i + 1] = d[i + 2] = 255 * value;
        d[i + 3] = 255;
      }
    return image;
  }
  if (kind === "Drop shadow") return dropShadow(image, values, mask);
  if (["Glow", "Soften portrait", "Pencil sketch"].includes(kind)) {
    const soft = d.slice();
    if (p) blur(soft, w, h, Math.max(1, Math.round(p / 2)), 3);
    for (let i = 0; i < d.length; i += 4) {
      if (kind === "Pencil sketch") {
        const lum = d[i] + d[i + 1] + d[i + 2],
          avg = soft[i] + soft[i + 1] + soft[i + 2];
        d[i] = d[i + 1] = d[i + 2] = 255 - (Math.max(0, avg - lum) * q) / 15;
      } else
        for (let c = 0; c < 3; c++) {
          const v = d[i + c],
            b = soft[i + c];
          d[i + c] =
            kind === "Glow"
              ? v + ((((255 - v) * b) / 255) * q) / 100
              : v + ((b - v) * q) / 100 + (1 - c) * u * 0.25;
        }
    }
    return image;
  }
  if (
    [
      "Motion blur",
      "Radial blur",
      "Zoom blur",
      "Twist",
      "Bulge",
      "Tile reflection",
      "Frosted glass",
    ].includes(kind)
  ) {
    const src = d.slice(),
      cx = ((w - 1) * (q ?? 50)) / 100,
      cy = ((h - 1) * (u ?? 50)) / 100;
    const steps =
      kind === "Motion blur"
        ? p + 1
        : kind === "Radial blur" || kind === "Zoom blur"
          ? 32
          : 1;
    const angle = ((q || 0) * Math.PI) / 180;
    const rotations = Array.from({ length: steps }, (_, k) => {
      const theta =
        kind === "Radial blur"
          ? ((k / (steps - 1) - 0.5) * p * Math.PI) / 180
          : angle;
      return [Math.cos(theta), Math.sin(theta)];
    });
    let random = q ?? 17;
    function jitter() {
      random = (Math.imul(random, 1664525) + 1013904223) | 0;
      return (random / 2147483648) * p;
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let r = 0,
          g = 0,
          b = 0,
          a = 0;
        const dx = x - cx,
          dy = y - cy;
        for (let k = 0; k < steps; k++) {
          let sx = x,
            sy = y;
          const t = steps === 1 ? 0 : k / (steps - 1);
          if (kind === "Motion blur") {
            sx += rotations[k][0] * (t - 0.5) * p;
            sy += rotations[k][1] * (t - 0.5) * p;
          } else if (kind === "Zoom blur") {
            sx -= (dx * t * p) / 100;
            sy -= (dy * t * p) / 100;
          } else if (kind === "Tile reflection") {
            sx += q * Math.sin((2 * Math.PI * x) / p);
            sy += q * Math.sin((2 * Math.PI * y) / p);
          } else if (kind === "Frosted glass") {
            sx += jitter();
            sy += jitter();
          } else if (kind === "Radial blur") {
            sx = cx + dx * rotations[k][0] - dy * rotations[k][1];
            sy = cy + dx * rotations[k][1] + dy * rotations[k][0];
          } else {
            const falloff =
              Math.max(0, 1 - (2 * Math.hypot(dx, dy)) / Math.min(w, h)) ** 2;
            if (kind === "Bulge") {
              sx -= (dx * falloff * p) / 100;
              sy -= (dy * falloff * p) / 100;
            } else {
              const theta = (falloff * p * Math.PI) / 180;
              sx = cx + dx * Math.cos(theta) - dy * Math.sin(theta);
              sy = cy + dx * Math.sin(theta) + dy * Math.cos(theta);
            }
          }
          const j =
            4 *
            (Math.min(w - 1, Math.max(0, Math.round(sx))) +
              w * Math.min(h - 1, Math.max(0, Math.round(sy))));
          const alpha = src[j + 3];
          a += alpha;
          r += alpha * src[j];
          g += alpha * src[j + 1];
          b += alpha * src[j + 2];
        }
        const i = 4 * (x + y * w);
        d[i] = r / (a || 1);
        d[i + 1] = g / (a || 1);
        d[i + 2] = b / (a || 1);
        d[i + 3] = a / steps;
      }
    return image;
  }
  if (kind === "Median" || kind === "Median blur" || kind === "Reduce noise")
    return medianFilter(
      image,
      kind === "Reduce noise" ? 1 : p,
      kind === "Median blur" ? q : undefined,
      kind === "Reduce noise" ? p / 100 : 1,
    );
  if (
    [
      "Surface blur",
      "Oil painting",
      "Outline",
      "Ink sketch",
      "Relief",
    ].includes(kind)
  ) {
    const src = d.slice(),
      radius = ["Ink sketch", "Relief"].includes(kind) ? 1 : p;
    const bins = new Int32Array(64 * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = 4 * (x + y * w);
        if (!src[i + 3]) continue;
        if (kind === "Oil painting") {
          bins.fill(0);
          let best = 0;
          for (
            let yy = Math.max(y - radius, 0);
            yy <= Math.min(h - 1, y + radius);
            yy++
          )
            for (
              let xx = Math.max(x - radius, 0);
              xx <= Math.min(w - 1, x + radius);
              xx++
            ) {
              const j = 4 * (yy * w + xx);
              if (!src[j + 3]) continue;
              const bin =
                4 * Math.floor(((src[j] + src[j + 1] + src[j + 2]) * q) / 768);
              bins[bin]++;
              for (let c = 0; c < 3; c++) bins[bin + c + 1] += src[j + c];
              if (bins[bin] > bins[best]) best = bin;
            }
          for (let c = 0; c < 3; c++)
            d[i + c] = bins[best + 1 + c] / bins[best];
          continue;
        }
        for (let c = 0; c < 3; c++) {
          const v = src[i + c];
          if (kind === "Relief") {
            d[i + c] = v + p * (v - src[i + c - (x ? 4 : 0) - (y ? w * 4 : 0)]);
            continue;
          }
          let count = 0,
            sum = 0,
            min = 255,
            max = 0;
          for (
            let yy = Math.max(y - radius, 0);
            yy <= Math.min(h - 1, y + radius);
            yy++
          )
            for (
              let xx = Math.max(x - radius, 0);
              xx <= Math.min(w - 1, x + radius);
              xx++
            ) {
              const j = 4 * (yy * w + xx),
                s = src[j + c];
              if (
                !src[j + 3] ||
                (kind === "Surface blur" && Math.abs(s - v) > q)
              )
                continue;
              count++;
              sum += s;
              min = Math.min(min, s);
              max = Math.max(max, s);
            }
          if (kind === "Surface blur") d[i + c] = sum / count;
          else if (kind === "Outline") d[i + c] = 255 - ((max - min) * q) / 20;
          else
            d[i + c] =
              (Math.round((v * (q - 1)) / 255) * 255) / (q - 1) -
              ((max - min) * p) / 25;
        }
      }
    return image;
  }
  // Three sliding box passes approximate a Gaussian without a large convolution kernel.
  if (kind === "Gaussian blur") {
    const radius = Math.max(1, Math.round(p / 2));
    blur(d, w, h, radius, 3);
    return image;
  }
  if (kind === "Box blur" || kind === "Square blur") {
    blur(d, w, h, p);
    return image;
  }
  if (kind === "Pixelate") {
    for (let y = 0; y < h; y += p)
      for (let x = 0; x < w; x += p) {
        const right = Math.min(w, x + p),
          bottom = Math.min(h, y + p);
        let a = 0,
          r = 0,
          g = 0,
          b = 0;
        for (let j = y; j < bottom; j++)
          for (let k = x; k < right; k++) {
            const i = 4 * (j * w + k),
              alpha = d[i + 3];
            a += alpha;
            r += d[i] * alpha;
            g += d[i + 1] * alpha;
            b += d[i + 2] * alpha;
          }
        for (let j = y; j < bottom; j++)
          for (let k = x; k < right; k++) {
            const i = 4 * (j * w + k);
            d[i] = r / (a || 1);
            d[i + 1] = g / (a || 1);
            d[i + 2] = b / (a || 1);
            d[i + 3] = a / ((bottom - y) * (right - x));
          }
      }
    return image;
  }
  // Apply exposure and white balance in linear light. Cache the transfer functions per channel.
  if (kind === "Exposure" || kind === "Temperature and Tint") {
    const gains =
      kind === "Exposure"
        ? [p, p, p]
        : [p / 100 + q / 200, -q / 100, -p / 100 + q / 200];
    const channels = gains.map((stops) => {
      const gain = 2 ** stops;
      return Uint8ClampedArray.from({ length: 256 }, (_, v) => {
        const s = v / 255,
          linear =
            gain * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
        return (
          255 *
          (linear <= 0.0031308
            ? 12.92 * linear
            : 1.055 * linear ** (1 / 2.4) - 0.055)
        );
      });
    });
    for (let i = 0; i < d.length; i += 4)
      if (d[i + 3])
        for (let c = 0; c < 3; c++) d[i + c] = channels[c][d[i + c]];
    return image;
  }
  const lo = [255, 255, 255],
    hi = [0, 0, 0];
  if (kind === "Auto level")
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3] || (mask && !mask[i / 4])) continue;
      for (let c = 0; c < 3; c++) {
        lo[c] = Math.min(lo[c], d[i + c]);
        hi[c] = Math.max(hi[c], d[i + c]);
      }
    }
  const source = ["Sharpen", "Emboss", "Edge detect"].includes(kind)
    ? d.slice()
    : null;
  const lightX = Math.SQRT2 * Math.cos((p * Math.PI) / 180),
    lightY = Math.SQRT2 * Math.sin((p * Math.PI) / 180);
  let seed = u ?? 147;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - 0.5) * p * 5.1;
  }
  for (let i = 0; i < d.length; i += 4) {
    if (kind === "Invert alpha") {
      d[i + 3] = 255 - d[i + 3];
      continue;
    }
    if (!d[i + 3]) continue;
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2],
      gray = 0.299 * r + 0.587 * g + 0.114 * b,
      x = (i / 4) % w,
      y = Math.floor(i / 4 / w);
    switch (kind) {
      case "Ordered dither": {
        const threshold =
          ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][
            (y % 4) * 4 + (x % 4)
          ] +
            0.5) /
          16;
        for (let c = 0; c < 3; c++)
          d[i + c] =
            (Math.floor((d[i + c] * (p - 1)) / 255 + threshold) * 255) /
            (p - 1);
        break;
      }
      case "Black and white":
        d[i] = d[i + 1] = d[i + 2] = gray;
        break;
      case "Sepia":
        d[i] = r * 0.393 + g * 0.769 + b * 0.189;
        d[i + 1] = r * 0.349 + g * 0.686 + b * 0.168;
        d[i + 2] = r * 0.272 + g * 0.534 + b * 0.131;
        break;
      case "Hue / Saturation": {
        const hi = Math.max(r, g, b),
          lo = Math.min(r, g, b),
          delta = hi - lo;
        let hue = delta
          ? hi === r
            ? (g - b) / delta
            : hi === g
              ? (b - r) / delta + 2
              : (r - g) / delta + 4
          : 0;
        hue = (hue + p / 60 + 12) % 6;
        const light = (hi + lo) / 510;
        const sat = delta
          ? Math.min(1, ((delta / (255 - Math.abs(hi + lo - 255))) * q) / 100)
          : 0;
        const l = light * (1 - Math.abs(u) / 100) + Math.max(0, u) / 100;
        const chroma = sat * Math.min(l, 1 - l);
        for (let c = 0; c < 3; c++) {
          const k = (12 - c * 4 + hue * 2) % 12;
          d[i + c] =
            255 * (l - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
        }
        break;
      }
      case "Add noise": {
        const mono = noise(),
          color = (q ?? 0) / 100;
        for (let c = 0; c < 3; c++)
          d[i + c] += color ? mono * (1 - color) + color * noise() : mono;
        break;
      }
      default: {
        for (let c = 0; c < 3; c++) {
          const j = i + c,
            v = d[j];
          if (source) {
            const left = source[x ? j - 4 : j],
              right = source[x < w - 1 ? j + 4 : j],
              up = source[y ? j - w * 4 : j],
              down = source[y < h - 1 ? j + w * 4 : j],
              delta = 4 * v - left - right - up - down;
            d[j] =
              kind === "Sharpen"
                ? v + (delta * p) / 100
                : kind === "Emboss"
                  ? 128 + (right - left) * lightX + (down - up) * lightY
                  : Math.abs(delta) * p;
            continue;
          }
          switch (kind) {
            case "Invert colors":
              d[j] = 255 - v;
              break;
            case "Brightness / Contrast":
              d[j] =
                ((v - 127.5) * (100 + q)) / Math.max(1, 100 - q) +
                127.5 +
                p * 2.55;
              break;
            case "Posterize":
              d[j] = (Math.round((v * (p - 1)) / 255) * 255) / (p - 1);
              break;
            case "Auto level":
              if (hi[c] > lo[c]) d[j] = ((v - lo[c]) * 255) / (hi[c] - lo[c]);
              break;

            case "Vignette":
              d[j] =
                v *
                (1 -
                  (p / 200) *
                    ((((x + 0.5) / w) * 2 - (q ?? 50) / 50) ** 2 +
                      (((y + 0.5) / h) * 2 - (u ?? 50) / 50) ** 2));
              break;
          }
        }
      }
    }
  }
  return image;
}
