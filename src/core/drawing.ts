import {
  contains,
  invalidate,
  keyFor,
  offset,
  over,
  Patch,
  readPixel,
  type Point,
  type RGBA,
  type Layer,
} from "./raster";
import type { Editor } from "./editor";

export type Ink = { hex: string; alpha: number };
export function rgba(ink: Ink): RGBA {
  const n = parseInt(ink.hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255, Math.round(ink.alpha * 2.55)];
}
export const css = (ink: Ink) =>
  "rgba(" + [...rgba(ink).slice(0, 3), ink.alpha / 100].join(",") + ")";
export function options() {
  return {
    size: 16,
    hardness: 100,
    tolerance: 10,
    global: false,
    merged: true,
    gradient: "Linear",
    shape: "Rectangle",
    style: "Outline",
    line: "Straight",
    dash: "Solid",
    font: "Arial",
    fontSize: 32,
    bold: false,
    italic: false,
    align: "left" as CanvasTextAlign,
    primary: { hex: "#191d26", alpha: 100 },
    secondary: { hex: "#ffffff", alpha: 100 },
  };
}
export type Options = ReturnType<typeof options>;
export type Source = Point & { layer: Layer };
export class Stroke {
  patch: Patch;
  coverage = new Map<string, Uint8Array>();
  private target: RGBA;
  private last: Point;
  constructor(
    private doc: Editor,
    private kind: string,
    private start: Point,
    private color: RGBA,
    private opt: Options,
    private clone?: Source,
  ) {
    this.patch = new Patch(doc.active);
    this.last = start;
    this.target = readPixel(
      doc.active,
      Math.floor(start.x),
      Math.floor(start.y),
    );
    this.draw(start);
  }
  draw(p: Point) {
    const size = this.kind === "pencil" ? 1 : this.opt.size;
    const dx = p.x - this.last.x,
      dy = p.y - this.last.y;
    const steps = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / Math.max(1, size / 8)),
    );
    for (let k = 1; k <= steps; k++)
      this.dab(
        this.last.x + (dx * k) / steps,
        this.last.y + (dy * k) / steps,
        size,
      );
    this.last = p;
  }
  private dab(cx: number, cy: number, size: number) {
    const { width, height, selection } = this.doc.state,
      r = size / 2;
    const pencil = size === 1;
    if (pencil) {
      cx = Math.floor(cx) + 0.5;
      cy = Math.floor(cy) + 0.5;
    }
    const left = Math.max(0, Math.floor(cx - r)),
      right = Math.min(width, Math.ceil(cx + r));
    const top = Math.max(0, Math.floor(cy - r)),
      bottom = Math.min(height, Math.ceil(cy + r));
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right;) {
        const key = keyFor(x, y),
          end = Math.min(right, (x | 255) + 1);
        let coverage = this.coverage.get(key);
        if (!coverage) {
          coverage = new Uint8Array(256 * 256);
          this.coverage.set(key, coverage);
        }
        const old = this.patch.source.tiles.get(key);
        let tile: Uint8ClampedArray | undefined;
        for (; x < end; x++) {
          const i = offset(x, y);
          if (coverage[i / 4] === 255 || !contains(selection, x, y)) continue;
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          const amount = pencil
            ? 255
            : Math.round(
                255 *
                  Math.min(
                    1,
                    (r + 0.5 - d) /
                      Math.max(1, r * (1 - this.opt.hardness / 100)),
                  ),
              );
          if (amount <= coverage[i / 4]) continue;
          let ink = this.color;
          if (this.kind === "clone" && this.clone) {
            const sx = x + Math.floor(this.clone.x) - Math.floor(this.start.x),
              sy = y + Math.floor(this.clone.y) - Math.floor(this.start.y);
            if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
            ink = readPixel(this.clone.layer, sx, sy);
            ink[3] *= this.color[3] / 255;
          }
          if (this.kind === "recolor") {
            if (
              !old?.[i + 3] ||
              this.target.some(
                (v, c) => Math.abs(v - old[i + c]) > this.opt.tolerance * 2.55,
              )
            )
              continue;
          }
          coverage[i / 4] = amount;
          if (!tile) {
            tile = this.patch.tile(key);
            invalidate(tile);
          }
          for (let c = 0; c < 4; c++) tile[i + c] = old?.[i + c] ?? 0;
          if (this.kind === "eraser")
            tile[i + 3] *= 1 - ((amount / 255) * this.color[3]) / 255;
          else {
            over(tile, i, ink, 0, amount / 255);
            if (this.kind === "recolor") tile[i + 3] = old![i + 3];
          }
        }
      }
  }
}
export type Figure = {
  kind: string;
  points: Point[];
  reverse: boolean;
  ellipse: boolean;
};
export function constrained(a: Point, b: Point, line: boolean) {
  const x = b.x - a.x,
    y = b.y - a.y;
  if (line) {
    const angle =
        (Math.round((Math.atan2(y, x) * 12) / Math.PI) * Math.PI) / 12,
      len = Math.hypot(x, y);
    return { x: a.x + Math.cos(angle) * len, y: a.y + Math.sin(angle) * len };
  }
  const n = Math.max(Math.abs(x), Math.abs(y));
  return { x: a.x + (Math.sign(x) || 1) * n, y: a.y + (Math.sign(y) || 1) * n };
}
export function figure(
  ctx: CanvasRenderingContext2D,
  f: Figure,
  o: Options,
  width: number,
  height: number,
) {
  const a = f.points[0],
    b = f.points.at(-1)!,
    x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y),
    w = Math.abs(a.x - b.x),
    h = Math.abs(a.y - b.y);
  const primary = css(f.reverse ? o.secondary : o.primary),
    secondary = css(f.reverse ? o.primary : o.secondary);
  ctx.save();
  if (f.kind === "gradient") {
    const d = Math.max(0.001, Math.hypot(a.x - b.x, a.y - b.y));
    const grad =
      o.gradient === "Radial"
        ? ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, d)
        : o.gradient === "Conical"
          ? ctx.createConicGradient(Math.atan2(b.y - a.y, b.x - a.x), a.x, a.y)
          : ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    grad.addColorStop(0, primary);
    grad.addColorStop(1, secondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.beginPath();
    ctx.lineWidth = o.size;
    ctx.strokeStyle = primary;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (o.dash !== "Solid")
      ctx.setLineDash([o.dash === "Dashed" ? o.size * 3 : 0.01, o.size * 2]);
    if (f.kind === "line") {
      ctx.moveTo(a.x, a.y);
      if (f.points.length === 4) {
        const [, c, d] = f.points;
        ctx.bezierCurveTo(c.x, c.y, d.x, d.y, b.x, b.y);
      } else ctx.lineTo(b.x, b.y);
    } else {
      const kind = f.ellipse ? "Ellipse" : o.shape;
      if (kind === "Rectangle") ctx.rect(x, y, w, h);
      else if (kind === "Rounded rectangle")
        ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.18);
      else if (kind === "Ellipse")
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      else {
        const n =
          kind === "Triangle"
            ? 3
            : kind === "Diamond"
              ? 4
              : kind === "Pentagon"
                ? 5
                : kind === "Hexagon"
                  ? 6
                  : 10;
        const vertices = Array.from({ length: n }, (_, i) => {
          const angle = (i * 2 * Math.PI) / n,
            r = n === 10 && i % 2 ? 0.45 : 1;
          return { x: r * Math.sin(angle), y: -r * Math.cos(angle) };
        });
        const xs = vertices.map((p) => p.x),
          ys = vertices.map((p) => p.y);
        for (const p of vertices)
          ctx.lineTo(
            x +
              (w * (p.x - Math.min(...xs))) /
                (Math.max(...xs) - Math.min(...xs)),
            y +
              (h * (p.y - Math.min(...ys))) /
                (Math.max(...ys) - Math.min(...ys)),
          );
        ctx.closePath();
      }
      if (o.style !== "Outline") {
        ctx.fillStyle = o.style === "Fill" ? primary : secondary;
        ctx.fill();
      }
    }
    if (f.kind === "line" || o.style !== "Fill") ctx.stroke();
  }
  ctx.restore();
}
export function font(o: Options) {
  return (
    (o.italic ? "italic " : "") +
    (o.bold ? "bold " : "") +
    o.fontSize +
    'px "' +
    o.font +
    '"'
  );
}
