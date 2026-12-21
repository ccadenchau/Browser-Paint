import type { Editor } from "./editor";
import { figure, font, css, rgba, type Options, type Figure } from "./drawing";
import { surface, Patch, type Point, type Bounds } from "./raster";
import { enclosing, rotate } from "./handles";
import { flood } from "./selection";

type TextDraft = Point & { value: string; reverse: boolean };
type Bucket = { p: Point; reverse: boolean; global: boolean };

function drawText(ctx: CanvasRenderingContext2D, t: TextDraft, o: Options) {
  ctx.font = font(o);
  ctx.letterSpacing = o.tracking + "px";
  ctx.fillStyle = css(t.reverse ? o.secondary : o.primary);
  ctx.textBaseline = "top";
  ctx.textAlign = o.align;
  t.value.split("\n").forEach((line, i) => {
    const y = t.y + (i * o.fontSize * o.leading) / 100;
    ctx.fillText(line, t.x, y);
    if (o.underline) {
      const width = ctx.measureText(line).width;
      ctx.fillRect(
        t.x - width * (o.align === "left" ? 0 : o.align === "right" ? 1 : 0.5),
        y + o.fontSize,
        width,
        Math.max(1, o.fontSize / 16),
      );
    }
  });
}

// Bézier curves stay inside the convex hull of their control points.
function draftBounds(
  doc: Editor,
  o: Options,
  f?: Figure,
  t?: TextDraft,
): Bounds {
  if (f?.kind === "gradient") return doc.bounds;
  if (f?.kind === "line")
    return enclosing(f.points, doc.state, Math.max(12, o.size * 4));
  if (f) {
    const [a, b] = f.points,
      c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const corners = [a, b, { x: a.x, y: b.y }, { x: b.x, y: a.y }];
    return enclosing(
      corners.map((p) => rotate(p, c, f.angle ?? 0)),
      doc.state,
      o.size + 2,
    );
  }
  if (t) {
    const ctx = surface(1, 1),
      lines = t.value.split("\n");
    ctx.font = font(o);
    ctx.letterSpacing = o.tracking + "px";
    const width = lines.reduce(
      (w, l) => Math.max(w, ctx.measureText(l).width),
      0,
    );
    const x =
      t.x - width * (o.align === "left" ? 0 : o.align === "right" ? 1 : 0.5);
    return enclosing(
      [
        { x, y: t.y },
        {
          x: x + width,
          y: t.y + (lines.length * o.fontSize * o.leading) / 100,
        },
      ],
      doc.state,
      2 * o.fontSize,
    );
  }
  return doc.bounds;
}

export function renderDraft(
  doc: Editor,
  o: Options,
  f?: Figure,
  t?: TextDraft,
  fill?: Bucket,
) {
  const patch = new Patch(doc.active);
  if (fill) {
    const s = flood(
      doc.state,
      doc.active,
      fill.p,
      Math.round(o.tolerance * 2.55),
      fill.global || o.global,
      true,
    );
    if (!s) return;
    const data = new ImageData(s.width, s.height);
    const color = rgba(fill.reverse ? o.secondary : o.primary);
    new Uint32Array(data.data.buffer).fill(
      new Uint32Array(new Uint8Array(color).buffer)[0],
    );
    patch.write(s, data, s, "over", o.blend);
    return { patch, label: "Paint bucket" };
  }

  const b = draftBounds(doc, o, f, t);
  if (!b.width || !b.height) return;
  const ctx = surface(b.width, b.height);
  ctx.translate(-b.x, -b.y);
  const mask = f?.kind === "gradient" && o.transparency;
  function paint(options: Options) {
    ctx.clearRect(b.x, b.y, b.width, b.height);
    if (f) figure(ctx, f, options, doc.state.width, doc.state.height);
    else if (t) drawText(ctx, t, options);
    const image = ctx.getImageData(0, 0, b.width, b.height);
    if (!o.antialias && f?.kind !== "gradient") {
      const alpha = rgba(
        (f?.reverse ?? t?.reverse) ? options.secondary : options.primary,
      )[3];
      for (let i = 3; i < image.data.length; i += 4)
        image.data[i] = image.data[i] >= alpha / 2 ? alpha : 0;
    }
    patch.write(b, image, doc.state.selection, mask ? "mask" : "over", o.blend);
  }
  // Threshold the fill and outline independently when their opacities differ.
  if (!o.antialias && f?.kind === "shapes" && o.style === "Both") {
    paint({ ...o, style: "Fill", primary: o.secondary, secondary: o.primary });
    paint({ ...o, style: "Outline" });
  } else paint(o);
  const label = !f
    ? "Text"
    : f.kind === "line"
      ? o.line + " line"
      : f.kind === "gradient"
        ? "Gradient"
        : f.ellipse
          ? "Ellipse"
          : o.shape;
  return { patch, label };
}
