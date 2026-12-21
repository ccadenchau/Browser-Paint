import {
  renderRegion,
  extent,
  blends,
  blank,
  makeLayer,
  over,
  surface,
  tilesFrom,
  validateSize,
  TILE_BYTES,
  type Layer,
  type DocumentState,
  type Tile,
} from "./raster";
import { Editor } from "./editor";
const maxFile = 200 * 1024 * 1024;
function encode(data: Tile) {
  let str = "";
  for (let i = 0; i < data.length; i += 32768)
    str += String.fromCharCode(...data.subarray(i, i + 32768));
  return btoa(str);
}
// Use the original background field only for an entirely opaque, normal base.
// A large plain sheet then takes a few bytes instead of hundreds of repeated tiles.
function whiteTiles(doc: DocumentState) {
  const l = doc.layers[0],
    skip = new Set<string>();
  if (!l.visible || l.opacity !== 1 || l.blend !== "source-over") return skip;
  for (let y = 0; y < doc.height; y += 256)
    for (let x = 0; x < doc.width; x += 256) {
      const key = (x >> 8) + "," + (y >> 8),
        t = l.tiles.get(key);
      if (!t) return new Set<string>();
      let white = true;
      for (let j = 0; j < Math.min(256, doc.height - y); j++)
        for (let k = 0; k < Math.min(256, doc.width - x); k++) {
          const i = j * 1024 + k * 4;
          if (t[i + 3] !== 255) return new Set<string>();
          if (t[i] !== 255 || t[i + 1] !== 255 || t[i + 2] !== 255)
            white = false;
        }
      if (white) skip.add(key);
    }
  return skip;
}
export function projectBlob(doc: DocumentState) {
  const skip = whiteTiles(doc);
  const encoded = new Map<Tile, string>();
  let bytes = 0;
  const layers = doc.layers.map(({ tiles, ...l }, index) => ({
    ...l,
    tiles: Object.fromEntries(
      [...tiles]
        .filter(([k]) => index !== 0 || !skip.has(k))
        .map(([k, t]) => {
          bytes += Math.ceil(t.length / 3) * 4;
          if (bytes > maxFile)
            throw Error(
              "Project exceeds 200 MB. Reduce the image size or export a flattened image.",
            );
          if (!encoded.has(t)) encoded.set(t, encode(t));
          return [k, encoded.get(t)];
        }),
    ),
  }));
  const data = {
    format: "bpaint-project",
    version: 1,
    width: doc.width,
    height: doc.height,
    activeLayerId: doc.activeLayerId,
    backgroundColor: skip.size ? [255, 255, 255, 255] : null,
    layers,
  };
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  if (blob.size > maxFile) throw Error("Project exceeds the 200 MB limit.");
  return blob;
}
export function parseProject(raw: string): DocumentState {
  const doc = JSON.parse(raw);
  if (doc?.format !== "bpaint-project" || doc.version !== 1)
    throw Error("Unsupported project version.");
  const { width, height, activeLayerId, backgroundColor: bg } = doc;
  validateSize(width, height);
  if (
    !Array.isArray(doc.layers) ||
    !doc.layers.length ||
    doc.layers.length > 100
  )
    throw Error("Invalid layer count.");
  const ids = new Set<string>();
  function decode(entries: unknown, size: number) {
    if (!entries || typeof entries !== "object" || Array.isArray(entries))
      throw Error("Invalid tile map.");
    const tiles = new Map<string, Tile>();
    for (const [k, v] of Object.entries(entries)) {
      const [x, y] = k.split(",").map(Number);
      if (
        !Number.isInteger(x) ||
        !Number.isInteger(y) ||
        k !== x + "," + y ||
        x < 0 ||
        y < 0 ||
        x * 256 >= width ||
        y * 256 >= height ||
        typeof v !== "string" ||
        v.length !== Math.ceil(size / 3) * 4
      )
        throw Error("Invalid project tile.");
      const data = atob(v);
      if (data.length !== size) throw Error("Invalid tile size.");
      const t = new Uint8ClampedArray(size);
      for (let i = 0; i < data.length; i++) t[i] = data.charCodeAt(i);
      if (size === TILE_BYTES)
        for (let row = 0; row < 256; row++) {
          const count =
            row + y * 256 >= height ? 0 : Math.min(256, width - x * 256);
          t.fill(0, row * 1024 + count * 4, (row + 1) * 1024);
        }
      tiles.set(k, t);
    }
    return tiles;
  }
  const layers: Layer[] = doc.layers.map((item: Layer) => {
    const { id, name, opacity, visible, blend = "source-over" } = item;
    if (
      !id ||
      typeof id !== "string" ||
      ids.has(id) ||
      typeof name !== "string" ||
      !Number.isFinite(opacity) ||
      opacity < 0 ||
      opacity > 1 ||
      typeof visible !== "boolean" ||
      !Object.hasOwn(blends, blend)
    )
      throw Error("Invalid layer properties.");
    ids.add(id);
    return {
      id,
      name,
      opacity,
      visible,
      blend,
      tiles: decode(item.tiles, TILE_BYTES),
    };
  });
  if (!ids.has(activeLayerId)) throw Error("Invalid active layer.");
  // Old version 1 files kept a separate color and holes underneath the stack.
  const holes = decode(doc.backgroundTransparency ?? {}, 256 * 256);
  if (bg != null) {
    if (
      !Array.isArray(bg) ||
      bg.length !== 4 ||
      !bg.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
    )
      throw Error("Invalid background.");
    const base = blank(width, height).layers[0],
      bottom = layers[0];
    const fold =
      bottom.visible && bottom.opacity === 1 && bottom.blend === "source-over";
    for (const [k, t] of base.tiles) {
      const mask = holes.get(k),
        src = fold ? bottom.tiles.get(k) : undefined;
      if (!mask && !src && bg.every((v) => v === 255)) continue;
      const copy = t.slice();
      for (let i = 0; i < copy.length; i += 4) {
        if (!copy[i + 3]) continue;
        if (mask?.[i / 4]) copy.fill(0, i, i + 4);
        else copy.set(bg, i);
        if (src) over(copy, i, src, i);
      }
      base.tiles.set(k, copy);
    }
    if (fold) bottom.tiles = base.tiles;
    else if (layers.length < 100) layers.unshift(base);
    else
      throw Error(
        "This legacy project needs room for a separate background layer.",
      );
  }
  return { width, height, activeLayerId, layers, selection: null };
}
export async function bitmapCanvas(file: Blob) {
  if (
    file.type === "image/x-tga" ||
    (file instanceof File && /\.tga$/i.test(file.name))
  )
    return readTga(file);
  const bitmap = await createImageBitmap(file);
  try {
    const ctx = surface(bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, 0, 0);
    return ctx.canvas;
  } finally {
    bitmap.close();
  }
}
export async function openDocument(file: File) {
  const name = file.name.replace(/\.[^.]+$/, "") || "Untitled";
  if (/\.(rasterproj|json)$/i.test(file.name)) {
    if (file.size > maxFile) throw Error("Project exceeds the 200 MB limit.");
    return new Editor(name, parseProject(await file.text()));
  }
  const c = await bitmapCanvas(file);
  const l = makeLayer(name, tilesFrom(c.getContext("2d")!));
  return new Editor(name, {
    width: c.width,
    height: c.height,
    layers: [l],
    activeLayerId: l.id,
    selection: null,
  });
}
export function blobFrom(
  c: HTMLCanvasElement,
  type = "image/png",
  quality = 0.92,
) {
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob(
      (blob) => {
        if (!blob || blob.type !== type)
          reject(Error("The browser could not encode this format or size."));
        else resolve(blob);
      },
      type,
      quality,
    ),
  );
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(blob);
  a.download = name;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Uncompressed true-color TGA, including both horizontal and vertical origins.
async function readTga(file: Blob) {
  const bytes = new Uint8Array(await file.arrayBuffer()),
    header = new DataView(bytes.buffer);
  const w = header.getUint16(12, true),
    h = header.getUint16(14, true),
    stride = bytes[16] / 8;
  validateSize(w, h);
  let offset = 18 + bytes[0];
  if (
    bytes[1] ||
    bytes[2] !== 2 ||
    ![3, 4].includes(stride) ||
    bytes[17] & 192 ||
    offset + w * h * stride > bytes.length
  )
    throw Error("Expected an uncompressed 24 or 32-bit TGA.");
  const ctx = surface(w, h),
    image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++, offset += stride) {
      const i =
        4 *
        ((bytes[17] & 32 ? y : h - y - 1) * w +
          (bytes[17] & 16 ? w - x - 1 : x));
      image.data[i] = bytes[offset + 2];
      image.data[i + 1] = bytes[offset + 1];
      image.data[i + 2] = bytes[offset];
      image.data[i + 3] =
        stride === 4 && bytes[17] & 15 ? bytes[offset + 3] : 255;
    }
  ctx.putImageData(image, 0, 0);
  return ctx.canvas;
}

export async function encodeImage(
  doc: DocumentState,
  format: string,
  quality: number,
) {
  const ctx = renderRegion(doc.layers, extent(doc)),
    { width: w, height: h } = doc;
  if (format === "jpeg" || format === "bmp") {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, w, h);
  }
  if (format !== "bmp" && format !== "tga")
    return blobFrom(ctx.canvas, "image/" + format, quality);
  const bmp = format === "bmp",
    start = bmp ? 54 : 18,
    row = bmp ? Math.ceil((w * 3) / 4) * 4 : w * 4;
  const bytes = new Uint8Array(start + h * row),
    header = new DataView(bytes.buffer);
  if (bmp) {
    bytes.set([66, 77]);
    header.setUint32(2, bytes.length, true);
    bytes[10] = 54;
    bytes[14] = 40;
    header.setUint32(18, w, true);
    header.setUint32(22, h, true);
    bytes[26] = 1;
    bytes[28] = 24;
  } else {
    bytes[2] = 2;
    header.setUint16(12, w, true);
    header.setUint16(14, h, true);
    bytes[16] = 32;
    bytes[17] = 8;
  }
  const pixels = ctx.getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y++) {
    let j = start + (h - y - 1) * row;
    for (let i = y * w * 4; i < (y + 1) * w * 4; i += 4) {
      bytes[j++] = pixels[i + 2];
      bytes[j++] = pixels[i + 1];
      bytes[j++] = pixels[i];
      if (!bmp) bytes[j++] = pixels[i + 3];
    }
  }
  return new Blob([bytes], { type: bmp ? "image/bmp" : "image/x-tga" });
}
