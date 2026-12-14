type Param = [name: string, min: number, max: number, initial: number];
export const adjustments = {
  "Brightness / Contrast": [
    ["Brightness", -100, 100, 0],
    ["Contrast", -100, 100, 0],
  ],
  "Hue / Saturation": [
    ["Hue", -180, 180, 0],
    ["Saturation", 0, 200, 100],
    ["Lightness", -100, 100, 0],
  ],
  Levels: [
    ["Black point", 0, 254, 0],
    ["White point", 1, 255, 255],
    ["Gamma (%)", 10, 300, 100],
  ],
  Curves: [
    ["Shadows", 0, 255, 64],
    ["Midtones", 0, 255, 128],
    ["Highlights", 0, 255, 192],
  ],
  "Auto level": [],
  "Black and white": [],
  "Invert colors": [],
  "Invert alpha": [],
  Sepia: [],
  Posterize: [["Levels", 2, 64, 8]],
} satisfies Record<string, Param[]>;
export const effects = {
  "Gaussian blur": [["Radius", 1, 60, 4]],
  "Box blur": [["Radius", 1, 60, 4]],
  Sharpen: [["Amount", 1, 100, 35]],
  Pixelate: [["Cell size", 2, 128, 10]],
  "Add noise": [["Intensity", 1, 100, 12]],
  Emboss: [],
  "Edge detect": [],
  Vignette: [["Strength", 1, 100, 55]],
} satisfies Record<string, Param[]>;
export type Filter = keyof typeof adjustments | keyof typeof effects;
export const filters: Record<Filter, Param[]> = { ...adjustments, ...effects };

function blur(src: Uint8ClampedArray, w: number, h: number, r: number) {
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
  pass(src, tmp, h, w, 1, w);
  pass(tmp, src, w, h, w, 1);
}
export function processImage(
  image: ImageData,
  kind: Filter,
  [p, q, u]: number[],
  mask?: Uint8Array,
) {
  const { width: w, height: h, data: d } = image;
  // Three sliding box passes approximate a Gaussian without a large convolution kernel.
  if (kind === "Gaussian blur") {
    const radius = Math.max(1, Math.round(p / 2));
    for (let i = 0; i < 3; i++) blur(d, w, h, radius);
    return image;
  }
  if (kind === "Box blur") {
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
  const curve = new Uint8ClampedArray(256);
  if (kind === "Curves") {
    const values = [0, p, q, u, 255];
    for (let i = 0; i < 256; i++) {
      const j = i >> 6;
      curve[i] =
        values[j] +
        ((values[j + 1] - values[j]) * (i - j * 64)) / (j === 3 ? 63 : 64);
    }
  }
  let seed = 147;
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
      default: {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const noise = (seed / 4294967296 - 0.5) * p * 5.1;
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
                  ? 128 + right + down - left - up
                  : Math.abs(delta);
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
            case "Curves":
              d[j] = curve[v];
              break;
            case "Posterize":
              d[j] = (Math.round((v * (p - 1)) / 255) * 255) / (p - 1);
              break;
            case "Levels":
              d[j] =
                255 *
                Math.pow(Math.max(0, (v - p) / Math.max(1, q - p)), 100 / u);
              break;
            case "Auto level":
              if (hi[c] > lo[c]) d[j] = ((v - lo[c]) * 255) / (hi[c] - lo[c]);
              break;
            case "Add noise":
              d[j] = v + noise;
              break;
            case "Vignette":
              d[j] =
                v *
                (1 -
                  (p / 200) *
                    ((((x + 0.5) / w) * 2 - 1) ** 2 +
                      (((y + 0.5) / h) * 2 - 1) ** 2));
              break;
          }
        }
      }
    }
  }
  return image;
}
