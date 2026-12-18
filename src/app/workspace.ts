import { Editor } from "../core/editor";
import {
  blank,
  validateSize,
  contains,
  extent,
  makeLayer,
  readPixel,
  renderRegion,
  surface,
  tilesFrom,
  type Bounds,
  type Selection,
  type Layer,
  type Point,
  type RGBA,
} from "../core/raster";
import {
  Stroke,
  options,
  rgba,
  figure,
  constrained,
  font,
  css,
  type Figure,
  type Source,
} from "../core/drawing";
import { flood, pathSelection, type Combine } from "../core/selection";
import {
  bitmapCanvas,
  blobFrom,
  download,
  openDocument,
  projectBlob,
} from "../core/files";
import type { Filter } from "../core/filters";
import { tools, type Tool } from "./icons";
import { paintScreen } from "./viewport";

type Drag = {
  id: number;
  start: Point;
  last: Point;
  points: Point[];
  mode: string;
  reverse: boolean;
  ellipse: boolean;
  combine: Combine;
  copy: boolean;
  handle?: number;
  stroke?: Stroke;
  dest?: Bounds;
};
export type Dialog =
  | "New image"
  | "Resize image"
  | "Canvas size"
  | "Rename layer"
  | "Rotate selection"
  | "Paste size"
  | "Shortcuts"
  | "Close image"
  | "Export image"
  | "Filter";
export class Workspace {
  docs = [new Editor()];
  doc = this.docs[0];
  opt = options();
  tool: Tool = "brush";
  combine: Combine = "Replace";
  target: "primary" | "secondary" = "primary";
  grid = true;
  showTools = true;
  showColors = true;
  showLayers = true;
  showHistory = true;
  modal: Dialog | null = null;
  error = "";
  filter: Filter = "Brightness / Contrast";
  lastFilter?: { kind: Filter; values: number[] };
  preview?: Layer;
  canvas!: HTMLCanvasElement;
  status!: HTMLSpanElement;
  menu: string | null = null;
  refresh = () => {};
  private raf = 0;
  drag?: Drag;
  space = false;
  hover?: Point;
  text?: Point & { value: string; reverse: boolean };
  paste?: Point & {
    canvas: HTMLCanvasElement;
    newLayer: boolean;
    expand?: { width: number; height: number };
  };
  pendingPaste?: { canvas: HTMLCanvasElement; newLayer: boolean };
  curve?: Figure;
  gradient?: Figure;
  private refineWand?: (tolerance: number) => void;
  clone?: Source;
  private clipboard?: HTMLCanvasElement;
  selectionClipboard: Selection = null;
  localOnly = false;
  private untitled = 1;
  get state() {
    return this.doc.state;
  }
  get paper() {
    return this.paste?.expand ?? this.state;
  }
  get draft() {
    return !!(this.text || this.paste || this.curve || this.gradient);
  }
  get moving() {
    return [
      "select",
      "ellipseSelect",
      "lasso",
      "movePixels",
      "moveSelection",
    ].includes(this.tool);
  }
  get toolName() {
    return tools.find((t) => t.id === this.tool)!.label;
  }
  print = () => {
    const c = renderRegion(this.state.layers, extent(this.state)).canvas;
    c.className = "print-copy";
    document.body.appendChild(c);
    window.addEventListener("afterprint", () => c.remove(), { once: true });
    window.print();
  };
  get stroke() {
    return ["brush", "pencil", "eraser", "clone", "recolor"].includes(
      this.tool,
    );
  }
  get selectionTool() {
    return ["select", "ellipseSelect", "lasso", "wand"].includes(this.tool);
  }
  get ink() {
    return this.opt[this.target];
  }
  setTolerance = (value: number) => {
    if (value === this.opt.tolerance) return;
    this.opt.tolerance = value;
    if (this.tool === "wand") this.refineWand?.(value);
  };
  deselect = () => {
    this.refineWand = undefined;
    this.doc.select(null, "Replace", "Deselect");
  };
  update = () => {
    this.refresh();
    this.draw();
  };
  draw = () => {
    if (!this.raf)
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        if (this.canvas) paintScreen(this);
      });
  };
  notify = (e: unknown) => {
    this.error = e instanceof Error ? e.message : String(e);
    this.update();
  };
  run = (fn: () => unknown) => {
    try {
      const result = fn();
      if (result instanceof Promise) result.catch(this.notify);
    } catch (err) {
      this.notify(err);
    }
    this.update();
  };
  show = (modal: Dialog) => {
    this.modal = modal;
    this.menu = null;
    this.update();
  };
  dismiss = () => {
    this.preview = undefined;
    this.pendingPaste = undefined;
    this.modal = null;
    this.error = "";
    this.update();
  };
  choose = (tool: Tool) => {
    this.finish();
    this.tool = tool;
    this.hover = undefined;
    this.update();
  };
  swap = () => {
    const o = this.opt;
    [o.primary, o.secondary] = [o.secondary, o.primary];
    this.update();
  };
  fit = (actual = false) => {
    if (!this.canvas) return;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.doc.fitted = !actual;
    this.doc.zoom = actual
      ? 1
      : Math.max(
          0.005,
          Math.min(
            (w - 64) / this.paper.width,
            (h - 64) / this.paper.height,
            1,
          ),
        );
    this.doc.panX = Math.round((w - this.paper.width * this.doc.zoom) / 2);
    this.doc.panY = Math.round((h - this.paper.height * this.doc.zoom) / 2);
    this.update();
  };
  zoomSelection = () => {
    const b = this.state.selection;
    if (!b) return;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const z = Math.max(
      0.005,
      Math.min(64, (w - 40) / b.width, (h - 40) / b.height),
    );
    this.doc.fitted = false;
    this.doc.zoom = z;
    this.doc.panX = w / 2 - (b.x + b.width / 2) * z;
    this.doc.panY = h / 2 - (b.y + b.height / 2) * z;
    this.update();
  };
  zoom = (
    factor: number,
    x = this.canvas.clientWidth / 2,
    y = this.canvas.clientHeight / 2,
  ) => {
    const d = this.doc,
      old = d.zoom;
    d.fitted = false;
    d.zoom = Math.max(0.005, Math.min(64, old * factor));
    d.panX = x - ((x - d.panX) * d.zoom) / old;
    d.panY = y - ((y - d.panY) * d.zoom) / old;
    this.update();
  };
  wheel = (e: WheelEvent) => {
    e.preventDefault();
    const r = this.canvas.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey)
      this.zoom(
        e.deltaY < 0 ? 1.15 : 1 / 1.15,
        e.clientX - r.left,
        e.clientY - r.top,
      );
    else {
      this.doc.fitted = false;
      this.doc.panX -= e.deltaX || (e.shiftKey ? e.deltaY : 0);
      this.doc.panY -= e.shiftKey ? 0 : e.deltaY;
      this.text ? this.update() : this.draw();
    }
  };
  switchTo = (doc: Editor) => {
    if (this.doc === doc) return;
    this.finish();
    this.clone = undefined;
    this.hover = undefined;
    this.doc = doc;
    if (doc.fitted) this.fit();
    this.update();
  };
  add = (doc: Editor) => {
    this.finish();
    this.docs.push(doc);
    this.switchTo(doc);
    this.fit();
  };
  create = (w: number, h: number, white: boolean) => {
    const doc = new Editor(
      "Untitled " + (this.untitled + 1),
      blank(w, h, white),
    );
    this.untitled++;
    this.add(doc);
    this.dismiss();
  };
  close = (force = false) => {
    this.finish();
    if (this.doc.dirty && !force) {
      this.show("Close image");
      return;
    }
    const index = this.docs.indexOf(this.doc);
    this.docs.splice(index, 1);
    if (!this.docs.length) {
      this.create(800, 600, true);
      return;
    }
    this.switchTo(this.docs[Math.min(index, this.docs.length - 1)]);
    this.dismiss();
  };
  open = async (files: File[], asLayer = false) => {
    const target = this.doc;
    for (const file of files) {
      try {
        if (asLayer) {
          const c = await bitmapCanvas(file);
          if (target !== this.doc) return;
          this.finish();
          if (c.width > this.state.width || c.height > this.state.height)
            this.place(c, true);
          else
            target.add(
              makeLayer(file.name, tilesFrom(c.getContext("2d")!)),
              "Import layer",
            );
        } else this.add(await openDocument(file));
      } catch (e) {
        this.notify(e);
      }
    }
    this.update();
  };
  save = () => {
    this.finish();
    download(projectBlob(this.state), this.doc.name + ".rasterproj");
    this.doc.savedVersion = this.state.version;
    this.update();
  };
  export = async (format = "png", quality = 0.92, name = this.doc.name) => {
    this.finish();
    const ctx = renderRegion(this.state.layers, extent(this.state));
    if (format === "jpeg") {
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, this.state.width, this.state.height);
    }
    const blob = await blobFrom(ctx.canvas, "image/" + format, quality);
    download(blob, name + "." + (format === "jpeg" ? "jpg" : format));
  };
  copy = async (cut = false, merged = false) => {
    this.finish();
    const image = this.doc.read(merged),
      ctx = surface(image.width, image.height);
    ctx.putImageData(image, 0, 0);
    this.clipboard = ctx.canvas;
    this.localOnly = true;
    if (cut) this.doc.clear();
    this.update();
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blobFrom(ctx.canvas) }),
      ]);
      if (this.clipboard === ctx.canvas) this.localOnly = false;
    } catch {
      if (this.status)
        this.status.textContent = "Copied inside paint.net (browser)";
    }
  };
  async clipboardImage() {
    if (!this.localOnly && navigator.clipboard?.read) {
      try {
        for (const item of await navigator.clipboard.read()) {
          const type = item.types.find((t) => t.startsWith("image/"));
          if (type) return await bitmapCanvas(await item.getType(type));
        }
      } catch {}
    }
    return this.clipboard;
  }
  pasteFromClipboard = async (newLayer = false, newImage = false) => {
    const d = this.doc,
      c = await this.clipboardImage();
    if (d !== this.doc || this.modal) return;
    if (!c) throw Error("No image available. Try pasting with Ctrl or ⌘ + V.");
    if (newImage) {
      const doc = new Editor(
        "Untitled " + ++this.untitled,
        blank(c.width, c.height, false),
      );
      this.add(doc);
      doc.stamp(c, 0, 0, "Paste image");
      this.update();
    } else this.place(c, newLayer);
  };
  onPaste = (e: ClipboardEvent) => {
    if (
      this.modal ||
      this.error ||
      (e.target as HTMLElement).closest("input,select,textarea")
    )
      return;
    const file = Array.from(e.clipboardData?.files ?? []).find((f) =>
      f.type.startsWith("image/"),
    );
    if (file) {
      e.preventDefault();
      const doc = this.doc;
      this.run(async () => {
        const c = await bitmapCanvas(file);
        if (this.doc === doc && !this.modal) this.place(c, false);
      });
    }
  };
  place = (canvas: HTMLCanvasElement, newLayer: boolean) => {
    this.finish();
    if (canvas.width > this.state.width || canvas.height > this.state.height) {
      this.pendingPaste = { canvas, newLayer };
      this.show("Paste size");
      return;
    }
    this.paste = {
      canvas,
      newLayer,
      x: Math.floor((this.state.width - canvas.width) / 2),
      y: Math.floor((this.state.height - canvas.height) / 2),
    };
    this.update();
  };
  fitPaste = (expand: boolean) => {
    const { canvas: c, newLayer } = this.pendingPaste!;
    const w = this.state.width,
      h = this.state.height;
    if (expand) {
      const width = Math.max(w, c.width),
        height = Math.max(h, c.height);
      validateSize(width, height);
      this.paste = {
        canvas: c,
        x: 0,
        y: 0,
        newLayer,
        expand: { width, height },
      };
      this.fit();
    } else {
      const ratio = Math.min(w / c.width, h / c.height),
        ctx = surface(
          Math.max(1, Math.round(c.width * ratio)),
          Math.max(1, Math.round(c.height * ratio)),
        );
      ctx.drawImage(c, 0, 0, ctx.canvas.width, ctx.canvas.height);
      this.place(ctx.canvas, newLayer);
    }
    this.dismiss();
  };
  cancel = () => {
    this.refineWand = undefined;
    const resized = this.paste?.expand;
    this.drag = undefined;
    this.text = undefined;
    this.paste = undefined;
    this.curve = undefined;
    this.gradient = undefined;
    if (resized) this.fit();
    this.update();
  };
  finish = () => {
    if (this.drag) this.drag = undefined;
    if (this.paste) {
      const { x, y, canvas, newLayer } = this.paste;
      this.doc.paste(
        canvas,
        x,
        y,
        newLayer,
        this.paper.width,
        this.paper.height,
      );
    }
    if (this.text?.value) {
      const t = this.text,
        o = this.opt,
        ctx = surface(this.state.width, this.state.height);
      ctx.font = font(o);
      ctx.fillStyle = css(t.reverse ? o.secondary : o.primary);
      ctx.textBaseline = "top";
      ctx.textAlign = o.align;
      t.value
        .split("\n")
        .forEach((line, i) =>
          ctx.fillText(line, t.x, t.y + i * o.fontSize * 1.25),
        );
      this.doc.stamp(ctx.canvas, 0, 0, "Text");
    }
    if (this.curve) this.commitFigure(this.curve);
    if (this.gradient) this.commitFigure(this.gradient);
    this.cancel();
  };
  commitFigure(f: Figure) {
    const b = this.doc.bounds,
      ctx = surface(b.width, b.height);
    ctx.translate(-b.x, -b.y);
    figure(ctx, f, this.opt, this.state.width, this.state.height);
    this.doc.stamp(
      ctx.canvas,
      b.x,
      b.y,
      f.kind === "line"
        ? this.opt.line + " line"
        : f.kind === "gradient"
          ? "Gradient"
          : f.ellipse
            ? "Ellipse"
            : this.opt.shape,
    );
  }
  point(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect(),
      d = this.doc;
    return {
      x: (e.clientX - r.left - d.panX) / d.zoom,
      y: (e.clientY - r.top - d.panY) / d.zoom,
    };
  }
  sample(p: Point): RGBA {
    const x = Math.floor(p.x),
      y = Math.floor(p.y);
    if (!this.opt.merged) return readPixel(this.doc.active, x, y);
    const data = renderRegion(this.state.layers, {
      x,
      y,
      width: 1,
      height: 1,
    }).getImageData(0, 0, 1, 1).data;
    return [data[0], data[1], data[2], data[3]];
  }
  get handles() {
    const s = this.state.selection;
    if (this.curve) return this.curve.points;
    if (this.gradient) return this.gradient.points;
    if (!s || !this.moving || this.paste) return [];
    return [0, 1, 2, 3].map((i) => ({
      x: s.x + (i % 2) * s.width,
      y: s.y + (i >> 1) * s.height,
    }));
  }
  hit(p: Point) {
    return this.handles.findIndex(
      (q) => Math.hypot(q.x - p.x, q.y - p.y) < 7 / this.doc.zoom,
    );
  }
  pointerDown = (e: PointerEvent) =>
    this.run(() => {
      if (this.drag || e.button > 2) return;
      e.preventDefault();
      this.canvas.focus({ preventScroll: true });
      const p = this.point(e),
        reverse = e.button === 2,
        colorReverse = reverse || this.target === "secondary",
        tool = this.tool,
        o = this.opt,
        d = this.doc,
        sel = this.state.selection;
      const pan =
        e.button === 1 ||
        this.space ||
        tool === "pan" ||
        (e.altKey &&
          ![
            "zoom",
            "shapes",
            "clone",
            "lasso",
            "select",
            "ellipseSelect",
            "wand",
          ].includes(tool));
      const mode = e.altKey
        ? reverse
          ? "Intersect"
          : "Subtract"
        : e.ctrlKey || e.metaKey
          ? reverse
            ? "Xor"
            : "Add"
          : this.combine;
      const begin = (action: string): Drag => {
        this.canvas.setPointerCapture(e.pointerId);
        return (this.drag = {
          id: e.pointerId,
          start: p,
          last: p,
          points: [p],
          mode: action,
          reverse: colorReverse,
          ellipse: e.altKey,
          combine: mode,
          copy: tool === "movePixels" && (e.ctrlKey || e.metaKey),
        });
      };
      if (pan) {
        begin("pan");
        return;
      }
      if (this.paste) {
        begin("paste");
        return;
      }
      const hit = this.hit(p);
      if (this.curve) {
        if (hit >= 0) {
          begin("curve").handle = hit;
          return;
        }
        this.finish();
      }
      if (this.gradient) {
        if (hit >= 0) {
          begin("gradientHandle").handle = hit;
          return;
        }
        this.finish();
      }
      if (this.text) this.finish();
      if (tool === "zoom") {
        const r = this.canvas.getBoundingClientRect();
        this.zoom(
          reverse || e.altKey ? 0.8 : 1.25,
          e.clientX - r.left,
          e.clientY - r.top,
        );
        return;
      }
      if (
        sel &&
        hit >= 0 &&
        this.moving &&
        (!this.selectionTool || mode === "Replace")
      ) {
        begin("scale").handle = hit;
        return;
      }
      if (!contains(extent(this.state), p.x, p.y)) return;
      if (
        tool === "movePixels" ||
        tool === "moveSelection" ||
        (sel &&
          ["select", "ellipseSelect", "lasso"].includes(tool) &&
          mode === "Replace" &&
          contains(sel, Math.floor(p.x), Math.floor(p.y)))
      ) {
        if (tool !== "moveSelection" || sel) begin("move");
        return;
      }
      if (!d.active.visible && !this.selectionTool && tool !== "eyedropper")
        throw Error("Show the active layer before drawing on it.");
      const ink = rgba(colorReverse ? o.secondary : o.primary);
      if (tool === "wand") {
        this.refineWand = d.selectWithWand(
          p,
          o.global || e.shiftKey,
          mode,
          o.tolerance,
        );
        return;
      }
      if (tool === "bucket") {
        const s = flood(
          d.state,
          d.active,
          p,
          Math.round(o.tolerance * 2.55),
          o.global || e.shiftKey,
          true,
        );
        if (s) d.fill(ink, s, "Paint bucket");
        return;
      }
      if (tool === "eyedropper") {
        const c = this.sample(p);
        o[colorReverse ? "secondary" : "primary"] = {
          hex:
            "#" +
            c
              .slice(0, 3)
              .map((n) => n.toString(16).padStart(2, "0"))
              .join(""),
          alpha: Math.round((c[3] * 100) / 255),
        };
        return;
      }
      if (tool === "text") {
        this.text = {
          x: Math.round(p.x),
          y: Math.round(p.y),
          value: "",
          reverse: colorReverse,
        };
        return;
      }
      if (tool === "clone") {
        if (e.altKey || e.ctrlKey || e.metaKey) {
          this.clone = { ...p, layer: d.active };
          return;
        }
        if (!this.clone)
          throw Error(
            "Alt-click or Ctrl-click a source point before using Clone Stamp.",
          );
      }
      if (this.stroke) {
        begin("stroke").stroke = new Stroke(d, tool, p, ink, o, this.clone);
        return;
      }
      begin(tool);
    });
  pointerMove = (e: PointerEvent) => {
    const g = this.drag,
      p = this.point(e),
      d = this.doc;
    if (g && e.pointerId !== g.id) return;
    this.hover = p;
    this.status.textContent = contains(extent(d.state), p.x, p.y)
      ? Math.floor(p.x) + ", " + Math.floor(p.y) + " px"
      : "";
    if (!g) {
      const hit = this.hit(p);
      this.canvas.style.cursor =
        this.space || this.tool === "pan"
          ? "grab"
          : this.paste
            ? "move"
            : hit >= 0
              ? this.curve || this.gradient
                ? "move"
                : [0, 3].includes(hit)
                  ? "nwse-resize"
                  : "nesw-resize"
              : this.tool === "text"
                ? "text"
                : this.tool === "zoom"
                  ? "zoom-in"
                  : this.tool.startsWith("move")
                    ? "move"
                    : "crosshair";
      if (this.stroke || this.tool === "eyedropper") this.draw();
      return;
    }
    const dx = p.x - g.last.x,
      dy = p.y - g.last.y;
    if (g.mode === "pan") {
      d.fitted = false;
      d.panX += dx * d.zoom;
      d.panY += dy * d.zoom;
      this.text ? this.update() : this.draw();
      return;
    }
    if (g.mode === "paste" && this.paste) {
      this.paste.x += dx;
      this.paste.y += dy;
    }
    if (g.mode === "curve" && this.curve) this.curve.points[g.handle!] = p;
    if (g.mode === "gradientHandle" && this.gradient)
      this.gradient.points[g.handle!] = p;
    if (g.mode === "stroke") g.stroke!.draw(p);
    if (g.mode === "move")
      g.dest = {
        ...d.bounds,
        x: d.bounds.x + Math.round(p.x - g.start.x),
        y: d.bounds.y + Math.round(p.y - g.start.y),
      };
    if (g.mode === "scale" && (p.x !== g.start.x || p.y !== g.start.y)) {
      const a = this.handles[3 - g.handle!],
        r = d.bounds.width / d.bounds.height;
      let w = Math.max(1, Math.round(Math.abs(p.x - a.x))),
        h = Math.max(1, Math.round(Math.abs(p.y - a.y)));
      if (e.shiftKey) {
        if (w / h > r) h = Math.max(1, Math.round(w / r));
        else w = Math.max(1, Math.round(h * r));
      }
      g.dest = {
        x: p.x < a.x ? a.x - w : a.x,
        y: p.y < a.y ? a.y - h : a.y,
        width: w,
        height: h,
      };
    }
    if (g.mode === "lasso") g.points.push(p);
    else if (
      ["select", "ellipseSelect", "shapes", "line", "gradient"].includes(g.mode)
    )
      g.points[1] = e.shiftKey
        ? constrained(g.start, p, ["line", "gradient"].includes(g.mode))
        : p;
    g.last = p;
    this.draw();
  };
  pointerUp = (e: PointerEvent) =>
    this.run(() => {
      const g = this.drag;
      if (!g || g.id !== e.pointerId) return;
      this.pointerMove(e);
      this.drag = undefined;
      if (g.stroke) this.doc.apply(g.stroke.patch, this.toolName);
      if (this.paste) {
        this.paste.x = Math.round(this.paste.x);
        this.paste.y = Math.round(this.paste.y);
      }
      if (g.dest)
        this.doc.transformSelection(
          g.dest,
          this.tool === "moveSelection",
          0,
          g.copy,
        );
      if (["select", "lasso", "ellipseSelect"].includes(g.mode)) {
        this.doc.select(
          pathSelection(this.state, g.points, g.mode),
          g.combine,
          this.toolName,
        );
      }
      if (["line", "shapes", "gradient"].includes(g.mode)) {
        const [a, b] = g.points;
        if (a.x === b.x && a.y === b.y) return;
        const f = {
          kind: g.mode,
          points: g.points,
          reverse: g.reverse,
          ellipse: g.ellipse,
        };
        if (g.mode === "line" && this.opt.line === "Curve") {
          this.curve = {
            ...f,
            points: [
              a,
              ...[1 / 3, 2 / 3].map((t) => ({
                x: a.x + (b.x - a.x) * t,
                y: a.y + (b.y - a.y) * t,
              })),
              b,
            ],
          };
        } else if (g.mode === "gradient") this.gradient = f;
        else this.commitFigure(f);
      }
    });
}
