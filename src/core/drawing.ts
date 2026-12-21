import { shapePaths } from "./shapes";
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
    antialias: true,
    smoothing: 0,
    spacing: 12,
    blend: "Normal",
    transparency: false,
    tracking: 0,
    leading: 125,
    underline: false,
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
    radius: 16,
    startCap: "Round",
    endCap: "Round",
    selectionMode: "Free",
    selectionWidth: 100,
    selectionHeight: 100,
    ratioWidth: 16,
    ratioHeight: 9,
    afterPick: "Stay",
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
  private remainder = 0;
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
    this.dab(start.x, start.y, kind === "pencil" ? 1 : opt.size);
  }
  draw(p: Point, final = false) {
    if (this.kind !== "pencil" && !final) {
      const weight = 1 - this.opt.smoothing / 100;
      p = {
        x: this.last.x + (p.x - this.last.x) * weight,
        y: this.last.y + (p.y - this.last.y) * weight,
      };
    }
    const size = this.kind === "pencil" ? 1 : this.opt.size;
    const dx = p.x - this.last.x,
      dy = p.y - this.last.y;
    const length = Math.hypot(dx, dy);
    const interval =
      this.kind === "pencil"
        ? 0.5
        : Math.max(0.5, (size * this.opt.spacing) / 100);
    for (
      let distance = interval - this.remainder;
      distance <= length && length > 0;
      distance += interval
    )
      this.dab(
        this.last.x + (dx * distance) / length,
        this.last.y + (dy * distance) / length,
        size,
      );
    this.remainder = (this.remainder + length) % interval;
    if (final && interval <= size) this.dab(p.x, p.y, size);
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
          const amount =
            !this.opt.antialias && !pencil
              ? d <= r
                ? 255
                : 0
              : pencil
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
            over(tile, i, ink, 0, amount / 255, this.opt.blend);
            if (this.kind === "recolor") tile[i + 3] = old![i + 3];
          }
        }
      }
  }
}
export type Figure = {
  angle?: number;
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
  if (f.angle) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(f.angle);
    ctx.translate(-x - w / 2, -y - h / 2);
  }
  if (f.kind === "gradient") {
    const d = Math.max(0.001, Math.hypot(a.x - b.x, a.y - b.y));
    const grad =
      o.gradient === "Radial"
        ? ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, d)
        : o.gradient === "Conical"
          ? ctx.createConicGradient(Math.atan2(b.y - a.y, b.x - a.x), a.x, a.y)
          : ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    grad.addColorStop(
      0,
      o.transparency ? (f.reverse ? "transparent" : "black") : primary,
    );
    grad.addColorStop(
      1,
      o.transparency ? (f.reverse ? "black" : "transparent") : secondary,
    );
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    const path = new Path2D();
    ctx.lineWidth = o.size;
    ctx.strokeStyle = primary;
    ctx.lineJoin = "round";
    ctx.lineCap = f.kind === "line" && o.dash !== "Dotted" ? "butt" : "round";
    if (o.dash !== "Solid")
      ctx.setLineDash([o.dash === "Dashed" ? o.size * 3 : 0.01, o.size * 2]);
    if (f.kind === "line") {
      // Keep the tip at the pointer and end the shaft inside each arrowhead.
      const length = Math.min(Math.max(8, o.size * 3), Math.hypot(w, h) / 2);
      const endpoint = (style: string, tip: Point, points: Point[]) => {
        const prev = points.find((p) => p.x !== tip.x || p.y !== tip.y) ?? tip;
        const angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
        const inset =
          style === "Arrow"
            ? length * 0.7
            : style === "Open arrow"
              ? Math.min(o.size * 0.35, length * 0.5)
              : 0;
        const trim =
          inset && o.dash === "Dotted"
            ? Math.min(inset + o.size / 2, length)
            : inset;
        return {
          style,
          tip,
          angle,
          x: tip.x - trim * Math.cos(angle),
          y: tip.y - trim * Math.sin(angle),
        };
      };
      const start = endpoint(o.startCap, a, f.points),
        end = endpoint(o.endCap, b, [...f.points].reverse());
      path.moveTo(start.x, start.y);
      if (f.points.length === 4) {
        const [, c, d] = f.points;
        path.bezierCurveTo(c.x, c.y, d.x, d.y, end.x, end.y);
      } else path.lineTo(end.x, end.y);
      ctx.stroke(path);
      ctx.setLineDash([]);
      ctx.fillStyle = primary;
      const cap = ({ style, tip, angle }: typeof start) => {
        if (style === "Flat") return;
        ctx.save();
        ctx.translate(tip.x, tip.y);
        ctx.rotate(angle);
        const r = o.size / 2;
        ctx.beginPath();
        if (style === "Round") ctx.arc(0, 0, r, 0, Math.PI * 2);
        else if (style === "Square") ctx.rect(-r, -r, o.size, o.size);
        else {
          ctx.moveTo(-length, -length * 0.55);
          ctx.lineTo(0, 0);
          ctx.lineTo(-length, length * 0.55);
        }
        if (style === "Open arrow") ctx.stroke();
        else ctx.fill();
        ctx.restore();
      };
      cap(start);
      cap(end);
    } else {
      const kind = f.ellipse ? "Ellipse" : o.shape;
      if (kind === "Rounded rectangle")
        path.roundRect(x, y, w, h, Math.min(o.radius, w / 2, h / 2));
      else
        path.addPath(
          new Path2D(shapePaths[kind]),
          new DOMMatrix([w / 100, 0, 0, h / 100, x, y]),
        );
      if (o.style !== "Outline") {
        ctx.fillStyle = o.style === "Fill" ? primary : secondary;
        ctx.fill(path, "evenodd");
      }
      if (o.style !== "Fill") ctx.stroke(path);
    }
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
