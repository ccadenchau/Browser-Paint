export const TILE_SIZE = 256;
export const TILE_BYTES = TILE_SIZE * TILE_SIZE * 4;
export type Tile = Uint8ClampedArray;
export type RGBA = [number, number, number, number];
export type Point = { x: number; y: number };
export type Bounds = Point & { width: number; height: number };
export type Selection = (Bounds & { bits?: Uint8Array }) | null;
export const blends = {
  "source-over": "Normal",
  multiply: "Multiply",
  screen: "Screen",
  overlay: "Overlay",
  darken: "Darken",
  lighten: "Lighten",
  "color-dodge": "Color dodge",
  "color-burn": "Color burn",
  "hard-light": "Hard light",
  "soft-light": "Soft light",
  difference: "Difference",
  exclusion: "Exclusion",
  hue: "Hue",
  saturation: "Saturation",
  color: "Color",
  luminosity: "Luminosity",
  lighter: "Additive",
} as const;
export type Layer = {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blend: keyof typeof blends;
  tiles: Map<string, Tile>;
};
export type DocumentState = {
  width: number;
  height: number;
  layers: Layer[];
  activeLayerId: string;
  selection: Selection;
};
export function validateSize(w: number, h: number) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    w > 12000 ||
    h > 12000 ||
    w * h > 48_000_000
  )
    throw Error(
      "Use whole pixels up to 12,000 per side and 48 megapixels total.",
    );
}
export function surface(w: number, h: number) {
  validateSize(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx)
    throw Error(
      "The browser could not allocate this canvas. Try a smaller size.",
    );
  return ctx;
}
export function extent({
  width,
  height,
}: Pick<Bounds, "width" | "height">): Bounds {
  return { x: 0, y: 0, width, height };
}
export function clip(b: Bounds, doc: Pick<Bounds, "width" | "height">) {
  const x = Math.max(0, b.x),
    y = Math.max(0, b.y);
  return {
    x,
    y,
    width: Math.max(0, Math.min(b.x + b.width, doc.width) - x),
    height: Math.max(0, Math.min(b.y + b.height, doc.height) - y),
  };
}
export function contains(s: Selection, x: number, y: number) {
  if (!s) return true;
  x -= s.x;
  y -= s.y;
  return (
    x >= 0 &&
    x < s.width &&
    y >= 0 &&
    y < s.height &&
    (!s.bits || !!s.bits[y * s.width + x])
  );
}
export const keyFor = (x: number, y: number) => (x >> 8) + "," + (y >> 8);
export const offset = (x: number, y: number) =>
  ((y & 255) * 256 + (x & 255)) * 4;
export function readPixel(l: Layer, x: number, y: number): RGBA {
  const t = l.tiles.get(keyFor(x, y)),
    i = offset(x, y);
  return t ? [t[i], t[i + 1], t[i + 2], t[i + 3]] : [0, 0, 0, 0];
}
export function makeLayer(
  name: string,
  tiles = new Map<string, Tile>(),
): Layer {
  return {
    id: crypto.getRandomValues(new Uint32Array(3)).join("-"),
    name,
    visible: true,
    opacity: 1,
    blend: "source-over",
    tiles,
  };
}
export function blank(
  width: number,
  height: number,
  white = true,
): DocumentState {
  validateSize(width, height);
  const l = makeLayer("Background");
  // All tiles are immutable once published. A blank white document needs at most four.
  const solids = new Map<string, Tile>();
  if (white)
    for (let y = 0; y < height; y += 256)
      for (let x = 0; x < width; x += 256) {
        const w = Math.min(256, width - x),
          h = Math.min(256, height - y),
          id = w + "x" + h;
        let tile = solids.get(id);
        if (!tile) {
          tile = new Uint8ClampedArray(TILE_BYTES);
          for (let r = 0; r < h; r++)
            tile.fill(255, r * 1024, r * 1024 + w * 4);
          solids.set(id, tile);
        }
        l.tiles.set(keyFor(x, y), tile);
      }
  return { width, height, layers: [l], activeLayerId: l.id, selection: null };
}

// Limit GPU-backed surfaces separately from the canonical RGBA store.
const cache = new Map<Tile, HTMLCanvasElement>();
export function invalidate(tile: Tile) {
  cache.delete(tile);
}
function tileCanvas(tile: Tile) {
  let canvas = cache.get(tile);
  if (!canvas) {
    const ctx = surface(256, 256);
    ctx.putImageData(new ImageData(tile, 256), 0, 0);
    canvas = ctx.canvas;
    if (cache.size >= 128) cache.delete(cache.keys().next().value!);
    cache.set(tile, canvas);
  }
  return canvas;
}
export function drawLayer(
  ctx: CanvasRenderingContext2D,
  l: Layer,
  visible?: Bounds,
) {
  const m = ctx.getTransform();
  // Snap shared tile edges to device pixels to avoid hairline seams at fit zoom.
  const snap = !m.b && !m.c && m.a > 0 && m.d > 0 && (m.a !== 1 || m.d !== 1);
  if (snap) {
    ctx.save();
    ctx.resetTransform();
  }
  function draw(t: Tile, x: number, y: number) {
    if (snap) {
      const left = Math.round(x * m.a + m.e),
        top = Math.round(y * m.d + m.f);
      const w = Math.round((x + 256) * m.a + m.e) - left,
        h = Math.round((y + 256) * m.d + m.f) - top;
      if (w && h) ctx.drawImage(tileCanvas(t), left, top, w, h);
    } else ctx.drawImage(tileCanvas(t), x, y);
  }
  // Probe visible coordinates only when cheaper than walking a sparse layer.
  const left = visible ? Math.floor(visible.x / TILE_SIZE) : 0,
    top = visible ? Math.floor(visible.y / TILE_SIZE) : 0,
    right = visible ? Math.ceil((visible.x + visible.width) / TILE_SIZE) : 0,
    bottom = visible ? Math.ceil((visible.y + visible.height) / TILE_SIZE) : 0;
  if (visible && (right - left) * (bottom - top) < l.tiles.size) {
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        const tile = l.tiles.get(x + "," + y);
        if (tile) draw(tile, x * TILE_SIZE, y * TILE_SIZE);
      }
  } else {
    for (const [key, t] of l.tiles) {
      const comma = key.indexOf(",");
      const x = Number(key.slice(0, comma)),
        y = Number(key.slice(comma + 1));
      if (visible && (x < left || x >= right || y < top || y >= bottom))
        continue;
      draw(t, x * TILE_SIZE, y * TILE_SIZE);
    }
  }
  if (snap) ctx.restore();
}
export function composite(
  ctx: CanvasRenderingContext2D,
  layers: Layer[],
  visible?: Bounds,
) {
  ctx.save();
  for (const l of layers) {
    if (!l.visible || !l.opacity) continue;
    ctx.globalAlpha = l.opacity;
    ctx.globalCompositeOperation = l.blend;
    drawLayer(ctx, l, visible);
  }
  ctx.restore();
}
export function renderRegion(layers: Layer[], b: Bounds) {
  const ctx = surface(b.width, b.height);
  ctx.translate(-b.x, -b.y);
  composite(ctx, layers, b);
  ctx.resetTransform();
  return ctx;
}
export function readRegion(l: Layer, b: Bounds) {
  const out = new ImageData(b.width, b.height);
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width;) {
      const sx = x + b.x,
        sy = y + b.y,
        k = keyFor(sx, sy),
        i = offset(sx, sy),
        n = Math.min(256 - (sx & 255), b.width - x);
      const tile = l.tiles.get(k);
      if (tile)
        out.data.set(tile.subarray(i, i + n * 4), (y * b.width + x) * 4);
      x += n;
    }
  return out;
}
export function masked(image: ImageData, s: Selection) {
  if (s?.bits)
    for (let i = 0; i < s.bits.length; i++)
      if (!s.bits[i]) image.data.fill(0, i * 4, i * 4 + 4);
  return image;
}
export function over(
  dst: Tile,
  i: number,
  src: ArrayLike<number>,
  j = 0,
  weight = 1,
  blend = "Normal",
) {
  const a = (src[j + 3] * weight) / 255,
    back = (dst[i + 3] / 255) * (1 - a),
    out = a + back;
  if (!out) return;
  for (let c = 0; c < 3; c++) {
    const top = src[j + c],
      bottom = dst[i + c];
    const mixed =
      blend === "Multiply"
        ? (top * bottom) / 255
        : blend === "Screen"
          ? top + bottom - (top * bottom) / 255
          : blend === "Darken"
            ? Math.min(top, bottom)
            : blend === "Lighten"
              ? Math.max(top, bottom)
              : blend === "Difference"
                ? Math.abs(top - bottom)
                : top;
    const color = top + ((mixed - top) * dst[i + 3]) / 255;
    dst[i + c] = (color * a + bottom * back) / out;
  }
  dst[i + 3] = out * 255;
}
export function tilesFrom(ctx: CanvasRenderingContext2D) {
  const tiles = new Map<string, Tile>();
  for (let y = 0; y < ctx.canvas.height; y += 256)
    for (let x = 0; x < ctx.canvas.width; x += 256) {
      const t = ctx.getImageData(x, y, 256, 256).data;
      if (!empty(t)) tiles.set(keyFor(x, y), t);
    }
  return tiles;
}
export function empty(tile: Tile) {
  for (let i = 3; i < tile.length; i += 4) if (tile[i]) return false;
  return true;
}

// Copy only the tiles touched by an operation. Source pixels stay stable during
// a stroke, including when clone source and destination overlap.
export class Patch {
  layer: Layer;
  changed = new Map<string, Tile>();
  constructor(public source: Layer) {
    this.layer = { ...source, tiles: new Map(source.tiles) };
  }
  tile(key: string) {
    let t = this.changed.get(key);
    if (!t) {
      t =
        this.source.tiles.get(key)?.slice() ??
        new Uint8ClampedArray(TILE_BYTES);
      this.changed.set(key, t);
      this.layer.tiles.set(key, t);
    }
    return t;
  }
  write(
    b: Bounds,
    image: ImageData | null,
    s: Selection = null,
    mode: "over" | "replace" | "mask" = "replace",
    blend = "Normal",
  ) {
    const wholeRows =
      !s ||
      (!s.bits &&
        b.x >= s.x &&
        b.y >= s.y &&
        b.x + b.width <= s.x + s.width &&
        b.y + b.height <= s.y + s.height);
    for (let y = 0; y < b.height; y++)
      for (let x = 0; x < b.width;) {
        const sx = b.x + x,
          sy = b.y + y,
          key = keyFor(sx, sy),
          n = Math.min(256 - (sx & 255), b.width - x);
        if (wholeRows && (!image || mode === "replace")) {
          const i = offset(sx, sy),
            j = (y * b.width + x) * 4;
          if (image) this.tile(key).set(image.data.subarray(j, j + n * 4), i);
          else if (this.layer.tiles.has(key))
            this.tile(key).fill(0, i, i + n * 4);
          x += n;
          continue;
        }
        let t: Tile | undefined;
        for (let k = 0; k < n; k++) {
          if (!contains(s, sx + k, sy)) continue;
          const i = offset(sx + k, sy),
            j = (y * b.width + x + k) * 4;
          if (image && mode === "over" && !image.data[j + 3]) continue;
          if (!image && !this.layer.tiles.has(key)) continue;
          t ??= this.tile(key);
          if (!image) t.fill(0, i, i + 4);
          else if (mode === "over") over(t, i, image.data, j, 1, blend);
          else if (mode === "mask") t[i + 3] *= image.data[j + 3] / 255;
          else for (let c = 0; c < 4; c++) t[i + c] = image.data[j + c];
        }
        x += n;
      }
  }
  finish() {
    for (const [key, t] of this.changed) {
      const old = this.source.tiles.get(key);
      if (empty(t)) this.layer.tiles.delete(key);
      else if (old && t.every((v, i) => v === old[i]))
        this.layer.tiles.set(key, old);
    }
    return this.layer;
  }
}
