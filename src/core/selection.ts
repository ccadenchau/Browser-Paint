import {
  contains,
  extent,
  readRegion,
  surface,
  type Bounds,
  type DocumentState,
  type Layer,
  type Point,
  type Selection,
} from "./raster";
export type Combine = "Replace" | "Add" | "Subtract" | "Intersect" | "Xor";
export function trim(bounds: Bounds, bits: Uint8Array): Selection {
  const { width: w, height: h } = bounds;
  let left = w,
    top = h,
    right = -1,
    bottom = -1,
    count = 0;
  for (let i = 0; i < bits.length; i++) {
    if (!bits[i]) continue;
    const x = i % w,
      y = Math.floor(i / w);
    count++;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  if (!count) return null;
  const width = right - left + 1,
    height = bottom - top + 1,
    b = { x: bounds.x + left, y: bounds.y + top, width, height };
  if (count === width * height) return b;
  if (w === width && h === height) return { ...b, bits };
  const cropped = new Uint8Array(width * height);
  for (let y = 0; y < height; y++)
    cropped.set(
      bits.subarray((top + y) * w + left, (top + y) * w + left + width),
      y * width,
    );
  return { ...b, bits: cropped };
}
export function combine(a: Selection, b: Selection, mode: Combine): Selection {
  if (mode === "Replace" || !a) return b;
  if (!b) return mode === "Intersect" ? null : a;
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y),
    width = Math.max(a.x + a.width, b.x + b.width) - x,
    height = Math.max(a.y + a.height, b.y + b.height) - y;
  const bits = new Uint8Array(width * height);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const l = contains(a, x + i, y + j),
        r = contains(b, x + i, y + j);
      bits[j * width + i] = Number(
        mode === "Add"
          ? l || r
          : mode === "Subtract"
            ? l && !r
            : mode === "Intersect"
              ? l && r
              : l !== r,
      );
    }
  return trim({ x, y, width, height }, bits);
}
export function pathSelection(
  doc: DocumentState,
  points: Point[],
  kind: string,
): Selection {
  const start = points[0],
    end = points.at(-1)!;
  let left = doc.width,
    right = 0,
    top = doc.height,
    bottom = 0;
  for (const p of kind === "lasso" ? points : [start, end]) {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.min(top, p.y);
    bottom = Math.max(bottom, p.y);
  }
  const x = Math.max(0, Math.floor(left)),
    y = Math.max(0, Math.floor(top)),
    width = Math.min(doc.width, Math.ceil(right)) - x,
    height = Math.min(doc.height, Math.ceil(bottom)) - y;
  if (width < 1 || height < 1 || right === left || bottom === top) return null;
  const bounds = { x, y, width, height };
  if (kind === "select") return bounds;
  if (width * height > 12_000_000)
    throw Error("Keep freeform selections under 12 megapixels.");
  const ctx = surface(width, height);
  if (kind === "lasso") {
    for (const p of points) ctx.lineTo(p.x - x, p.y - y);
  } else
    ctx.ellipse(
      width / 2,
      height / 2,
      width / 2,
      height / 2,
      0,
      0,
      2 * Math.PI,
    );
  ctx.fill("evenodd");
  const data = ctx.getImageData(0, 0, width, height).data,
    bits = new Uint8Array(width * height);
  for (let i = 0; i < bits.length; i++)
    bits[i] = Number(data[i * 4 + 3] >= 128);
  return trim(bounds, bits);
}
export function flood(
  doc: DocumentState,
  layer: Layer,
  p: Point,
  tolerance: number,
  global: boolean,
  restrict = false,
) {
  return prepareFlood(doc, layer, p, global, restrict)(tolerance);
}

// Keep the sampled pixels and work buffers for the lifetime of one wand click.
export function prepareFlood(
  doc: DocumentState,
  layer: Layer,
  p: Point,
  global: boolean,
  restrict = false,
) {
  const { width: w, height: h } = doc,
    n = w * h;
  if (n > 12_000_000)
    throw Error("Bucket and wand support up to 12 megapixels.");
  const pixels = readRegion(layer, extent(doc)).data,
    seed = Math.floor(p.y) * w + Math.floor(p.x),
    t = seed * 4;
  const queue = new Int32Array(global ? 0 : n),
    seen = new Uint8Array(global ? 0 : n);
  function matches(id: number, tolerance: number) {
    if (restrict && !contains(doc.selection, id % w, Math.floor(id / w)))
      return false;
    const j = id * 4;
    if (Math.abs(pixels[j + 3] - pixels[t + 3]) > tolerance) return false;
    if (!pixels[j + 3] && !pixels[t + 3]) return true;
    for (let c = 0; c < 3; c++)
      if (Math.abs(pixels[j + c] - pixels[t + c]) > tolerance) return false;
    return true;
  }
  return (tolerance: number) => {
    if (tolerance === 255 && !restrict) return extent(doc);
    const bits = new Uint8Array(n);
    if (global) {
      for (let i = 0; i < n; i++) bits[i] = Number(matches(i, tolerance));
    } else {
      seen.fill(0);
      let head = 0,
        tail = 0;
      const push = (id: number) => {
        if (!seen[id]) {
          seen[id] = 1;
          queue[tail++] = id;
        }
      };
      push(seed);
      while (head < tail) {
        const i = queue[head++];
        if (!matches(i, tolerance)) continue;
        bits[i] = 1;
        if (i % w) push(i - 1);
        if (i % w < w - 1) push(i + 1);
        if (i >= w) push(i - w);
        if (i < n - w) push(i + w);
      }
    }
    return trim(extent(doc), bits);
  };
}
const paths = new WeakMap<NonNullable<Selection>, Path2D>();
export function outline(s: NonNullable<Selection>) {
  let path = paths.get(s);
  if (path) return path;
  path = new Path2D();
  const { x, y, width: w, height: h, bits: m } = s;
  if (!m) path.rect(x, y, w, h);
  else {
    // Follow each boundary as a continuous loop so dashes do not restart at
    // every pixel stair-step of a lasso selection.
    type Edge = { x: number; y: number; dir: number };
    const edges: Edge[] = [];
    const outgoing = new Map<number, number[]>();
    const vertex = (i: number, j: number) => j * (w + 1) + i;
    const selected = (i: number, j: number) =>
      i >= 0 && i < w && j >= 0 && j < h && !!m[j * w + i];
    const add = (i: number, j: number, dir: number) => {
      const index = edges.length;
      edges.push({ x: i, y: j, dir });
      const key = vertex(i, j);
      const list = outgoing.get(key);
      if (list) list.push(index);
      else outgoing.set(key, [index]);
    };
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if (!selected(i, j)) continue;
        if (!selected(i, j - 1)) add(i, j, 0);
        if (!selected(i + 1, j)) add(i + 1, j, 1);
        if (!selected(i, j + 1)) add(i + 1, j + 1, 2);
        if (!selected(i - 1, j)) add(i, j + 1, 3);
      }
    const dx = [1, 0, -1, 0],
      dy = [0, 1, 0, -1],
      seen = new Uint8Array(edges.length);
    for (let start = 0; start < edges.length; start++) {
      if (seen[start]) continue;
      const first = edges[start];
      path.moveTo(x + first.x, y + first.y);
      let index = start;
      while (!seen[index]) {
        seen[index] = 1;
        const edge = edges[index],
          endX = edge.x + dx[edge.dir],
          endY = edge.y + dy[edge.dir];
        path.lineTo(x + endX, y + endY);
        if (endX === first.x && endY === first.y) {
          path.closePath();
          break;
        }
        const choices = outgoing.get(vertex(endX, endY)) ?? [];
        const next = choices
          .filter((candidate) => !seen[candidate])
          .sort((a, b) => {
            const turn = (dir: number) =>
              [1, 0, 3, 2].indexOf((dir - edge.dir + 4) % 4);
            return turn(edges[a].dir) - turn(edges[b].dir);
          })[0];
        if (next === undefined) break;
        index = next;
      }
    }
  }
  paths.set(s, path);
  return path;
}
