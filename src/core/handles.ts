import type { Bounds, Point } from "./raster";

export function center(b: Bounds) {
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
export function rotate(p: Point, c: Point, a: number) {
  const x = p.x - c.x,
    y = p.y - c.y;
  return {
    x: c.x + x * Math.cos(a) - y * Math.sin(a),
    y: c.y + x * Math.sin(a) + y * Math.cos(a),
  };
}
export function handles(b: Bounds, zoom: number, angle = 0) {
  return [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
    [0.5, 0],
    [0.5, 1],
    [0, 0.5],
    [1, 0.5],
    [0.5, -26 / zoom / b.height],
  ].map(([x, y]) =>
    rotate({ x: b.x + x * b.width, y: b.y + y * b.height }, center(b), angle),
  );
}
export function resize(
  b: Bounds,
  index: number,
  p: Point,
  angle: number,
  lock: boolean,
) {
  const anchor = handles(b, 1)[index < 4 ? 3 - index : index ^ 1],
    c = center(b);
  const local = rotate(p, c, -angle);
  const vertical = index === 4 || index === 5,
    horizontal = index >= 6;
  let width = vertical
    ? b.width
    : Math.max(1, Math.round(Math.abs(local.x - anchor.x)));
  let height = horizontal
    ? b.height
    : Math.max(1, Math.round(Math.abs(local.y - anchor.y)));
  if (lock && index < 4) {
    const ratio = b.width / b.height;
    if (width / height > ratio) height = Math.max(1, Math.round(width / ratio));
    else width = Math.max(1, Math.round(height * ratio));
  }
  const mid = rotate(
    {
      x: vertical
        ? c.x
        : anchor.x + ((local.x < anchor.x ? -1 : 1) * width) / 2,
      y: horizontal
        ? c.y
        : anchor.y + ((local.y < anchor.y ? -1 : 1) * height) / 2,
    },
    c,
    angle,
  );
  return {
    x: Math.round(mid.x - width / 2),
    y: Math.round(mid.y - height / 2),
    width,
    height,
  };
}
export function drawPaste(
  ctx: CanvasRenderingContext2D,
  b: Bounds & { angle: number; canvas: HTMLCanvasElement },
  smooth: boolean,
) {
  ctx.save();
  const c = center(b);
  ctx.translate(c.x, c.y);
  ctx.rotate(b.angle);
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(b.canvas, -b.width / 2, -b.height / 2, b.width, b.height);
  ctx.restore();
}

export function enclosing(
  points: Point[],
  limit: Pick<Bounds, "width" | "height">,
  padding = 0,
) {
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const x = Math.max(0, Math.floor(Math.min(...xs) - padding)),
    y = Math.max(0, Math.floor(Math.min(...ys) - padding));
  return {
    x,
    y,
    width: Math.max(
      0,
      Math.min(limit.width, Math.ceil(Math.max(...xs) + padding)) - x,
    ),
    height: Math.max(
      0,
      Math.min(limit.height, Math.ceil(Math.max(...ys) + padding)) - y,
    ),
  };
}
