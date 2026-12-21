import { clip, type Bounds, type Selection } from "./raster";

// The worker keeps one source region for the whole dialog, including every
// possible offset and the support of all three box passes.
export const maxOffset = 100,
  maxRadius = 40;
export function shadowRegion(
  bounds: Bounds,
  canvas: Pick<Bounds, "width" | "height">,
  selection: Selection,
) {
  if (!selection) return { bounds, mask: undefined };
  const pad = maxOffset + 3 * Math.round(maxRadius / 2);
  const region = clip(
    {
      x: bounds.x - pad,
      y: bounds.y - pad,
      width: bounds.width + 2 * pad,
      height: bounds.height + 2 * pad,
    },
    canvas,
  );
  if (region.width * region.height > 12_000_000)
    return { bounds: region, mask: undefined };
  const mask = new Uint8Array(region.width * region.height);
  for (let y = 0; y < selection.height; y++) {
    const start =
      (selection.y - region.y + y) * region.width + selection.x - region.x;
    if (selection.bits)
      mask.set(
        selection.bits.subarray(y * selection.width, (y + 1) * selection.width),
        start,
      );
    else mask.fill(1, start, start + selection.width);
  }
  return { bounds: region, mask };
}

// Classify a flat background only when the whole layer is opaque and at
// least three corners agree. An explicit selection always takes precedence.
function background(data: Uint8ClampedArray, w: number) {
  const pixels = new Uint32Array(data.buffer, data.byteOffset, data.length / 4);
  const corners = [
    pixels[0],
    pixels[w - 1],
    pixels[pixels.length - w],
    pixels[pixels.length - 1],
  ];
  const color = corners.find((c) => corners.filter((v) => v === c).length >= 3);
  if (color === undefined) return;
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return;
  return { color, pixels };
}

export function dropShadow(
  image: ImageData,
  [dx, dy, radius, opacity]: number[],
  mask?: Uint8Array,
) {
  if (!opacity) return image;
  const { width: w, height: h, data } = image;
  const flat = mask ? undefined : background(data, w);
  const alpha = new Uint8ClampedArray(w * h);
  for (let i = 0; i < alpha.length; i++) {
    if (mask ? !mask[i] : flat && flat.pixels[i] === flat.color) continue;
    alpha[i] = data[4 * i + 3];
  }
  // Convolve only alpha, treating samples beyond the canvas as transparent.
  const r = Math.round(radius / 2);
  if (r) {
    const tmp = new Uint8ClampedArray(alpha.length);
    function pass(
      src: Uint8ClampedArray,
      out: Uint8ClampedArray,
      rows: number,
      len: number,
      stride: number,
      step: number,
    ) {
      for (let y = 0; y < rows; y++) {
        const start = y * stride;
        let sum = 0;
        for (let k = 0; k < Math.min(len, r); k++) sum += src[start + k * step];
        for (let x = 0; x < len; x++) {
          if (x + r < len) sum += src[start + (x + r) * step];
          out[start + x * step] = sum / (2 * r + 1);
          if (x >= r) sum -= src[start + (x - r) * step];
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      pass(alpha, tmp, h, w, w, 1);
      pass(tmp, alpha, w, h, 1, w);
    }
  }
  for (let y = Math.max(0, dy); y < Math.min(h, h + dy); y++)
    for (let x = Math.max(0, dx); x < Math.min(w, w + dx); x++) {
      const pos = y * w + x,
        i = pos * 4;
      const shadow = (alpha[pos - dy * w - dx] * opacity) / 25500;
      if (!shadow) continue;
      // Composite under object pixels, but over the surrounding background.
      const behind = mask
        ? !!mask[pos]
        : !flat || flat.pixels[pos] !== flat.color;
      const original = data[i + 3];
      const visible = behind ? original : original * (1 - shadow);
      const out = original + (255 - original) * shadow;
      for (let c = 0; c < 3; c++) data[i + c] *= visible / out;
      data[i + 3] = out;
    }
  return image;
}
