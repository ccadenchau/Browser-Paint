import { composite, contains, extent, surface, Patch } from "../core/raster";
import { drawPaste, center } from "../core/handles";
import { outline } from "../core/selection";
import type { Workspace } from "./workspace";

const previews = new WeakMap<
  object,
  { src: HTMLCanvasElement; layer: ReturnType<Patch["finish"]> }
>();
export function paintScreen(app: Workspace) {
  const { canvas, doc: d, state, drag: g, opt, tool, hover } = app;
  const { width: w, height: h } = app.paper,
    z = d.zoom,
    ox = d.panX,
    oy = d.panY;
  const width = canvas.clientWidth,
    height = canvas.clientHeight,
    dpr = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * dpr))
    canvas.width = Math.round(width * dpr);
  if (canvas.height !== Math.round(height * dpr))
    canvas.height = Math.round(height * dpr);
  const c = canvas.getContext("2d")!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, width, height);
  const paper = canvas.previousElementSibling as HTMLElement;
  paper.style.cssText =
    "left:" +
    ox +
    "px;top:" +
    oy +
    "px;width:" +
    w * z +
    "px;height:" +
    h * z +
    "px";
  c.save();
  c.translate(ox, oy);
  c.scale(z, z);
  c.imageSmoothingEnabled = false;
  const region = {
    x: -ox / z,
    y: -oy / z,
    width: width / z,
    height: height / z,
  };
  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  let transformed;
  if (g?.dest && tool !== "moveSelection") {
    transformed = previews.get(g);
    if (!transformed) {
      const b = d.bounds,
        ctx = surface(b.width, b.height),
        patch = new Patch(d.active);
      ctx.putImageData(d.read(), 0, 0);
      if (!g.copy) patch.write(b, null, b);
      transformed = { src: ctx.canvas, layer: patch.finish() };
      previews.set(g, transformed);
    }
  }
  const replacement =
    transformed?.layer ??
    g?.stroke?.patch.layer ??
    app.preview ??
    app.paintDraft()?.patch.layer;
  for (const l of state.layers) {
    const active = l === d.active;
    composite(c, [active && replacement ? replacement : l], region);
    if (!active) continue;
    if (app.paste?.newLayer) drawPaste(c, app.paste, opt.antialias);
    if (!l.visible || (!transformed && !app.paste)) continue;
    c.save();
    c.globalAlpha = l.opacity;
    c.globalCompositeOperation = l.blend;
    if (transformed && g?.dest) {
      const b = g.dest;
      if (g.angle) {
        const mid = center(b);
        c.translate(mid.x, mid.y);
        c.rotate(g.angle);
        c.translate(-mid.x, -mid.y);
      }
      c.drawImage(transformed.src, b.x, b.y, b.width, b.height);
    }
    if (app.paste && !app.paste.newLayer)
      drawPaste(c, app.paste, opt.antialias);
    c.restore();
  }
  if (app.grid && z >= 4) {
    c.beginPath();
    const left = Math.max(0, Math.floor(region.x)),
      top = Math.max(0, Math.floor(region.y)),
      right = Math.min(w, Math.ceil(region.x + region.width)),
      bottom = Math.min(h, Math.ceil(region.y + region.height));
    for (let x = left; x <= right; x++) {
      c.moveTo(x, top);
      c.lineTo(x, bottom);
    }
    for (let y = top; y <= bottom; y++) {
      c.moveTo(left, y);
      c.lineTo(right, y);
    }
    c.strokeStyle = "rgba(90,105,130,.4)";
    c.lineWidth = 1 / z;
    c.stroke();
  }
  c.restore();
  function ants(path: Path2D) {
    c.save();
    c.setLineDash([5 / z, 5 / z]);
    c.lineWidth = 1.3 / z;
    c.lineDashOffset = -(Math.floor(performance.now() / 95) % 10) / z;
    c.strokeStyle = "white";
    c.stroke(path);
    c.strokeStyle = "#152239";
    c.lineDashOffset += 5 / z;
    c.stroke(path);
    c.restore();
  }
  const dots = app.handles;
  if (app.paste || app.shape || g?.dest) {
    const path = new Path2D();
    if (g?.mode === "rotate" && state.selection) {
      const mid = center(state.selection);
      const transform = new DOMMatrix()
        .translate(mid.x, mid.y)
        .rotate(((g.angle ?? 0) * 180) / Math.PI)
        .translate(-mid.x, -mid.y);
      path.addPath(outline(state.selection), transform);
    } else if (dots.length === 9) {
      for (const i of [0, 1, 3, 2]) path.lineTo(dots[i].x, dots[i].y);
      path.closePath();
    } else if (g?.dest)
      path.rect(g.dest.x, g.dest.y, g.dest.width, g.dest.height);
    ants(path);
  }
  if (!app.paste && !g?.dest) {
    if (state.selection) ants(outline(state.selection));
    if (
      g &&
      g.points.length > 1 &&
      ["select", "ellipseSelect", "lasso"].includes(g.mode)
    ) {
      const [a, b] = g.points,
        path = new Path2D();
      if (g.mode === "ellipseSelect")
        path.ellipse(
          (a.x + b.x) / 2,
          (a.y + b.y) / 2,
          Math.abs(a.x - b.x) / 2,
          Math.abs(a.y - b.y) / 2,
          0,
          0,
          Math.PI * 2,
        );
      else if (g.mode === "lasso") {
        for (const p of g.points) path.lineTo(p.x, p.y);
        path.closePath();
      } else path.rect(a.x, a.y, b.x - a.x, b.y - a.y);
      ants(path);
    }
    if (g?.mode === "gradient" || app.gradient) {
      const path = new Path2D();
      for (const p of app.gradient?.points ?? g!.points) path.lineTo(p.x, p.y);
      ants(path);
    }
  }
  if (dots.length === 9 || (app.curve && dots.length === 4)) {
    const path = new Path2D();
    for (const [a, b] of dots.length === 9
      ? [[4, 8]]
      : [
          [0, 1],
          [2, 3],
        ]) {
      path.moveTo(dots[a].x, dots[a].y);
      path.lineTo(dots[b].x, dots[b].y);
    }
    ants(path);
  }
  for (const p of dots) {
    c.beginPath();
    c.arc(p.x, p.y, 4.5 / z, 0, 2 * Math.PI);
    c.fillStyle = p === dots[8] ? "#80dacc" : "white";
    c.fill();
    c.strokeStyle = "#226bc1";
    c.lineWidth = 1.5 / z;
    c.stroke();
  }
  if (hover && contains(extent(state), hover.x, hover.y) && !app.paste) {
    if (app.stroke) {
      c.beginPath();
      c.arc(
        hover.x,
        hover.y,
        Math.max(1 / z, (tool === "pencil" ? 1 : opt.size) / 2),
        0,
        Math.PI * 2,
      );
      c.lineWidth = 2 / z;
      c.strokeStyle = "#fff9";
      c.stroke();
      c.lineWidth = 1 / z;
      c.strokeStyle = "#17263fb0";
      c.stroke();
      if (tool === "clone" && app.clone) {
        const x = app.clone.x + (g ? hover.x - g.start.x : 0),
          y = app.clone.y + (g ? hover.y - g.start.y : 0);
        c.beginPath();
        c.moveTo(x - 6 / z, y);
        c.lineTo(x + 6 / z, y);
        c.moveTo(x, y - 6 / z);
        c.lineTo(x, y + 6 / z);
        c.strokeStyle = "#008af5";
        c.stroke();
      }
    }
    if (tool === "eyedropper") {
      const rgb = app.sample(hover),
        hex =
          "#" +
          rgb
            .slice(0, 3)
            .map((n) => n.toString(16).padStart(2, "0"))
            .join("")
            .toUpperCase();
      c.save();
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const x = Math.min(width - 100, hover.x * z + ox + 12),
        y = Math.max(0, hover.y * z + oy - 34);
      c.fillStyle = "#17263f";
      c.fillRect(x, y, 94, 28);
      c.fillStyle = hex;
      c.fillRect(x + 6, y + 6, 16, 16);
      c.font = "12px monospace";
      c.fillStyle = "white";
      c.fillText(hex, x + 30, y + 18);
      c.restore();
    }
  }
  c.restore();

  if (app.prefs.rulers) {
    const unit = 10 ** Math.floor(Math.log10(62 / z));
    const step =
      [1, 2, 5, 10].map((v) => v * unit).find((v) => v * z >= 62) ?? unit * 10;
    const dark = app.prefs.dark;
    function axis(origin: number, length: number, sign = 1) {
      c.fillStyle = dark ? "#253043" : "#f4f7fb";
      c.fillRect(0, 0, length, 20);
      c.fillStyle = dark ? "#cbd6e8" : "#42536a";
      c.font = "10px monospace";
      for (
        let i = Math.floor(-origin / z / step);
        origin + i * step * z < length;
        i++
      ) {
        const x = origin + i * step * z;
        c.fillText(String(Math.round(sign * i * step)), x + 3, 11);
        for (let j = 0; j < 5; j++)
          c.fillRect(
            Math.round(x + (j * step * z) / 5),
            j ? 16 : 7,
            1,
            j ? 4 : 13,
          );
      }
    }
    c.save();
    axis(ox, width);
    c.translate(0, height);
    c.rotate(-Math.PI / 2);
    axis(height - oy, height, -1);
    c.restore();
    c.fillStyle = dark ? "#253043" : "#f4f7fb";
    c.fillRect(0, 0, 20, 20);
    c.fillStyle = dark ? "white" : "#42536a";
    c.font = "10px monospace";
    c.fillText("px", 4, 13);
  }
}
