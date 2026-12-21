import { preferences, library, Recovery, type Backup } from "./library";
import { encodeImage } from "../core/files";
import { shadowRegion } from "../core/shadow";
import {
  center,
  rotate,
  enclosing,
  handles,
  resize,
  drawPaste,
} from "../core/handles";
import { loadPalettes } from "./palettes";
import { Editor } from "../core/editor";
import {
  blank,
  Patch,
  readRegion,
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
  constrained,
  type Figure,
  type Source,
} from "../core/drawing";
import { renderDraft } from "../core/drafts";
import { pathSelection, type Combine } from "../core/selection";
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
  original?: Bounds;
  angle?: number;
  initialAngle?: number;
};
export type Dialog =
  | "Settings"
  | "Open Recent"
  | "Recover projects"
  | "Palettes"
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
const settingsKey = "bpaint-tool-settings-v1";
function loadOptions() {
  const defaults = {
    ...options(),
    combine: "Replace" as Combine,
    unit: "px" as "px" | "in" | "cm" | "mm",
  };
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) || "{}");
    for (const [key, value] of Object.entries(defaults)) {
      const stored = saved[key];
      if (typeof stored !== typeof value) continue;
      if (
        key === "combine" &&
        !["Replace", "Add", "Subtract", "Intersect", "Xor"].includes(stored)
      )
        continue;
      if (key === "unit" && !["px", "in", "cm", "mm"].includes(stored))
        continue;
      if (
        typeof value === "object" &&
        (!stored ||
          !/^#[0-9a-f]{6}$/i.test(stored.hex) ||
          !Number.isFinite(stored.alpha))
      )
        continue;
      if (
        typeof value === "number" &&
        (!Number.isFinite(stored) ||
          stored < 0 ||
          stored > 12000 ||
          (!stored &&
            value > 0 &&
            key !== "radius" &&
            key !== "hardness" &&
            key !== "tolerance"))
      )
        continue;
      Object.assign(defaults, { [key]: stored });
    }
  } catch {
    /* Use defaults when browser storage is unavailable. */
  }
  return defaults;
}
export class Workspace {
  palettes = loadPalettes();
  prefs = preferences();
  recovery = new Recovery();
  backups: Backup[] = [];
  storageFailed = false;
  storageError = () => {
    if (!this.storageFailed) {
      this.storageFailed = true;
      this.notify(
        "Browser storage unavailable or full. Recovery and recent files may be incomplete.",
      );
    }
  };
  checkpoint = () =>
    this.recovery.sync(this.prefs.recovery ? this.docs : [], this.storageError);
  toggle = (key: keyof typeof this.prefs) => {
    this.prefs[key] = !this.prefs[key];
    try {
      localStorage.setItem("bpaint-interface", JSON.stringify(this.prefs));
    } catch {
      this.storageError();
    }
    if (key === "recovery") this.checkpoint();
    if (key === "recent" && !this.prefs.recent)
      library.clear().catch(this.storageError);
    this.update();
  };
  docs = [new Editor()];
  doc = this.docs[0];
  opt = loadOptions();
  private savedOptions = JSON.stringify(this.opt);
  private previousTool: Tool = "brush";
  panelVersion = 0;
  resetPanels = () => {
    try {
      localStorage.removeItem("bpaint-floating-panels-v2");
    } catch {}
    this.showTools =
      this.showLayers =
      this.showColors =
      this.showHistory =
        true;
    this.panelVersion++;
  };
  repeating = false;
  repeatFilter = () => {
    if (!this.lastFilter || this.repeating) return;
    const doc = this.doc,
      state = doc.state,
      layer = doc.active;
    const { kind, values } = this.lastFilter;
    const { bounds: b, mask } =
      kind === "Drop shadow"
        ? shadowRegion(doc.bounds, state, state.selection)
        : { bounds: doc.bounds, mask: state.selection?.bits };
    if (b.width * b.height > 12_000_000)
      throw Error("Select an area of at most 12 megapixels.");
    const image = readRegion(layer, b);
    const worker = new Worker(
      new URL("../core/filter.worker.ts", import.meta.url),
      { type: "module" },
    );
    const done = () => {
      worker.terminate();
      this.repeating = false;
    };
    worker.onmessage = ({ data }) => {
      done();
      this.run(() => {
        if (!this.docs.includes(doc)) return;
        if (state !== doc.state || this.drag || this.draft || this.modal)
          throw Error("The image changed. Repeat the effect again.");
        const patch = new Patch(layer);
        patch.write(b, data, kind === "Drop shadow" ? null : state.selection);
        doc.apply(patch, kind);
      });
    };
    worker.onerror = () => {
      done();
      this.notify("Could not repeat the effect.");
    };
    this.repeating = true;
    worker.postMessage({ image, kind, values, mask }, [image.data.buffer]);
  };
  tool: Tool = "brush";
  get combine() {
    return this.opt.combine;
  }
  set combine(value: Combine) {
    this.opt.combine = value;
  }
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
  get unit() {
    return this.opt.unit;
  }
  set unit(value: typeof this.opt.unit) {
    this.opt.unit = value;
  }
  measure(px: number) {
    if (this.unit === "px") return String(px);
    const scale = { in: 1, cm: 2.54, mm: 25.4 }[this.unit];
    return ((px * scale) / 96).toFixed(2);
  }
  menu: string | null = null;
  refresh = () => {};
  private raf = 0;
  drag?: Drag;
  space = false;
  hover?: Point;
  text?: Point & { value: string; reverse: boolean };
  paste?: Bounds & {
    angle: number;
    canvas: HTMLCanvasElement;
    newLayer: boolean;
    expand?: { width: number; height: number };
  };
  pendingPaste?: { canvas: HTMLCanvasElement; newLayer: boolean };
  shape?: Figure;
  bucket?: { p: Point; reverse: boolean; global: boolean };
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
    return !!(
      this.shape ||
      this.bucket ||
      this.text ||
      this.paste ||
      this.curve ||
      this.gradient
    );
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
    const settings = JSON.stringify(this.opt);
    if (this.savedOptions !== settings) {
      this.savedOptions = settings;
      try {
        localStorage.setItem(settingsKey, settings);
      } catch {
        /* Session only. */
      }
    }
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
    if (this.tool !== "eyedropper") this.previousTool = this.tool;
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
    this.checkpoint();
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
        } else {
          this.add(await openDocument(file));
          if (this.prefs.recent)
            library.remember(file).catch(this.storageError);
        }
      } catch (e) {
        this.notify(e);
      }
    }
    this.update();
  };
  save = () => {
    this.finish();
    const file = new File(
      [projectBlob(this.state)],
      this.doc.name + ".rasterproj",
      { type: "application/json" },
    );
    download(file, file.name);
    if (this.prefs.recent) library.remember(file).catch(this.storageError);
    this.doc.savedVersion = this.state.version;
    this.checkpoint();
    this.update();
  };
  export = async (format = "png", quality = 0.92, name = this.doc.name) => {
    this.finish();
    const blob = await encodeImage(this.state, format, quality);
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
      width: canvas.width,
      height: canvas.height,
      angle: 0,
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
        width: c.width,
        height: c.height,
        angle: 0,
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
    this.shape = undefined;
    this.bucket = undefined;
    this.cached = undefined;
    this.curve = undefined;
    this.gradient = undefined;
    if (resized) this.fit();
    this.update();
  };
  finish = () => {
    if (this.drag) this.drag = undefined;
    if (this.paste) {
      const b = this.paste;
      const area = enclosing(handles(b, 1, b.angle).slice(0, 4), this.paper);
      if (!area.width || !area.height)
        throw Error("Keep part of the paste on the canvas.");
      const ctx = surface(area.width, area.height);
      ctx.translate(-area.x, -area.y);
      drawPaste(ctx, b, this.opt.antialias);
      this.doc.paste(
        ctx.canvas,
        area.x,
        area.y,
        b.newLayer,
        this.paper.width,
        this.paper.height,
      );
    }
    const draft = this.paintDraft();
    if (draft) this.doc.apply(draft.patch, draft.label);
    this.cancel();
  };
  private cached?: { key: string; patch: Patch; label: string };
  paintDraft() {
    const o = this.opt,
      t = this.text,
      fill = this.bucket,
      g = this.drag;
    const f =
      this.curve ??
      this.gradient ??
      this.shape ??
      (g &&
      g.points.length > 1 &&
      ["line", "gradient", "shapes"].includes(g.mode)
        ? { ...g, kind: g.mode }
        : undefined);
    if (!fill && !f && !t?.value) return;
    const key = JSON.stringify([o, t, fill, f]);
    if (
      this.cached?.key === key &&
      this.cached.patch.source === this.doc.active
    )
      return this.cached;
    const result = renderDraft(this.doc, o, f, t, fill);
    return (this.cached = result ? { key, ...result } : undefined);
  }
  setLine(value: string) {
    this.opt.line = value;
    if (!this.curve) return;
    const a = this.curve.points[0],
      b = this.curve.points.at(-1)!;
    this.curve.points =
      value === "Straight"
        ? [a, b]
        : [
            a,
            ...[1 / 3, 2 / 3].map((t) => ({
              x: a.x + (b.x - a.x) * t,
              y: a.y + (b.y - a.y) * t,
            })),
            b,
          ];
  }
  get shapeBounds() {
    if (!this.shape) return;
    const [a, b] = this.shape.points;
    return {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.max(1, Math.abs(a.x - b.x)),
      height: Math.max(1, Math.abs(a.y - b.y)),
    };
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
    const box = this.paste ?? this.shapeBounds ?? (this.moving ? s : null);
    return box
      ? handles(
          this.drag?.dest ?? box,
          this.doc.zoom,
          this.paste?.angle ?? this.shape?.angle ?? this.drag?.angle,
        )
      : [];
  }
  hit(p: Point) {
    let closest = -1,
      distance = 7 / this.doc.zoom;
    this.handles.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < distance) {
        closest = i;
        distance = d;
      }
    });
    return closest;
  }
  pointerDown = (e: PointerEvent) =>
    this.run(() => {
      if (this.drag || e.button > 2) return;
      e.preventDefault();
      this.canvas.focus({ preventScroll: true });
      const p = this.point(e),
        reverse = e.button === 2,
        colorReverse =
          reverse ||
          (e.buttons & 2) !== 0 ||
          this.target === "secondary" ||
          (e.ctrlKey && e.button === 0 && /Mac/.test(navigator.platform)),
        tool = this.tool,
        o = this.opt,
        d = this.doc,
        sel = this.state.selection;
      const pan =
        e.button === 1 ||
        this.space ||
        (tool === "pan" && !this.paste) ||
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
      const hit = this.hit(p);
      const box = this.paste ?? this.shapeBounds;
      if (box) {
        const angle = this.paste?.angle ?? this.shape?.angle ?? 0;
        const local = rotate(p, center(box), -angle);
        if (this.paste || hit >= 0 || contains(box, local.x, local.y)) {
          const g = begin(
            hit === 8 ? "rotate" : hit >= 0 ? "resizeDraft" : "translateDraft",
          );
          g.original = { ...box };
          g.initialAngle = angle;
          g.handle = hit;
          return;
        }
        this.finish();
      }
      if (this.bucket) this.finish();
      if (this.curve) {
        if (e.shiftKey && hit < 0) {
          begin("translateDraft");
          return;
        }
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
        if (hit === 8) begin("rotate").original = d.bounds;
        else begin("scale").handle = hit;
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
        if (!contains(sel, Math.floor(p.x), Math.floor(p.y))) return;
        this.bucket = { p, reverse: colorReverse, global: e.shiftKey };
        try {
          this.paintDraft();
        } catch (error) {
          this.bucket = undefined;
          throw error;
        }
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
        if (o.afterPick !== "Stay")
          this.choose(
            o.afterPick === "Paintbrush" ? "brush" : this.previousTool,
          );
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
      if (
        (tool === "select" || tool === "ellipseSelect") &&
        o.selectionMode !== "Free"
      )
        this.pointerMove(e);
    });
  pointerMove = (e: PointerEvent) => {
    const g = this.drag,
      p = this.point(e),
      d = this.doc;
    if (g && e.pointerId !== g.id) return;
    this.hover = p;
    this.status.textContent = contains(extent(d.state), p.x, p.y)
      ? this.measure(Math.floor(p.x)) +
        ", " +
        this.measure(Math.floor(p.y)) +
        " " +
        this.unit
      : "";
    if (!g) {
      const hit = this.hit(p);
      this.canvas.style.cursor =
        this.space || this.tool === "pan"
          ? "grab"
          : hit === 8
            ? "grab"
            : this.paste && hit < 0
              ? "move"
              : hit >= 0
                ? this.curve || this.gradient
                  ? "move"
                  : hit >= 6
                    ? "ew-resize"
                    : hit >= 4
                      ? "ns-resize"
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
    if (g.mode === "translateDraft") {
      if (this.paste) {
        this.paste.x += dx;
        this.paste.y += dy;
      }
      const f = this.shape ?? this.curve;
      if (f) f.points = f.points.map((q) => ({ x: q.x + dx, y: q.y + dy }));
    }
    if (g.mode === "rotate") {
      const c = center(g.original!);
      const direction = (q: Point) => Math.atan2(q.y - c.y, q.x - c.x);
      let angle = (g.initialAngle ?? 0) + direction(p) - direction(g.start);
      if (e.shiftKey)
        angle = (Math.round((angle * 12) / Math.PI) * Math.PI) / 12;
      if (this.paste) this.paste.angle = angle;
      else if (this.shape) this.shape.angle = angle;
      else {
        g.angle = angle;
        g.dest = g.original;
      }
    }
    if (g.mode === "resizeDraft") {
      const b = resize(g.original!, g.handle!, p, g.initialAngle!, e.shiftKey);
      if (this.paste) Object.assign(this.paste, b);
      if (this.shape)
        this.shape.points = [
          { x: b.x, y: b.y },
          { x: b.x + b.width, y: b.y + b.height },
        ];
    }
    if (g.mode === "curve" && this.curve) {
      const pts = this.curve.points,
        i = g.handle!;
      if (pts.length === 4 && (i === 0 || i === 3)) {
        const q = pts[i === 0 ? 1 : 2];
        q.x += dx;
        q.y += dy;
      }
      pts[i] = e.shiftKey
        ? constrained(pts[i === 0 || i === 2 ? pts.length - 1 : 0], p, true)
        : p;
    }
    if (g.mode === "gradientHandle" && this.gradient)
      this.gradient.points[g.handle!] = e.shiftKey
        ? constrained(this.gradient.points[1 - g.handle!], p, true)
        : p;
    if (g.mode === "stroke" && (dx || dy)) g.stroke!.draw(p);
    if (g.mode === "move")
      g.dest = {
        ...d.bounds,
        x: d.bounds.x + Math.round(p.x - g.start.x),
        y: d.bounds.y + Math.round(p.y - g.start.y),
      };
    if (g.mode === "scale" && (p.x !== g.start.x || p.y !== g.start.y)) {
      g.dest = resize(d.bounds, g.handle!, p, 0, e.shiftKey);
    }
    const o = this.opt;
    if (
      (g.mode === "select" || g.mode === "ellipseSelect") &&
      o.selectionMode !== "Free"
    ) {
      const dx = p.x - g.start.x,
        dy = p.y - g.start.y;
      let x = Math.floor(g.start.x),
        y = Math.floor(g.start.y);
      let w = o.selectionWidth,
        h = o.selectionHeight;
      if (o.selectionMode === "Fixed ratio") {
        const ratio = o.ratioWidth / o.ratioHeight;
        const availableX = dx < 0 ? x : d.state.width - x,
          availableY = dy < 0 ? y : d.state.height - y;
        w = Math.round(
          Math.min(
            Math.max(Math.abs(dx), Math.abs(dy) * ratio),
            availableX,
            availableY * ratio,
          ),
        );
        h = Math.round(w / ratio);
        if (dx < 0) x -= w;
        if (dy < 0) y -= h;
      } else {
        w = Math.min(w, d.state.width);
        h = Math.min(h, d.state.height);
        x = Math.max(0, Math.min(d.state.width - w, x + Math.round(dx)));
        y = Math.max(0, Math.min(d.state.height - h, y + Math.round(dy)));
      }
      g.points = [
        { x, y },
        { x: x + w, y: y + h },
      ];
    } else if (g.mode === "lasso") g.points.push(p);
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
      if (g.stroke) g.stroke.draw(g.last, true);
      if (g.stroke) this.doc.apply(g.stroke.patch, this.toolName);
      if (this.paste) {
        this.paste.x = Math.round(this.paste.x);
        this.paste.y = Math.round(this.paste.y);
      }
      if (g.angle)
        this.doc.rotateSelection(
          (g.angle * 180) / Math.PI,
          this.tool === "moveSelection",
          g.copy,
        );
      else if (g.dest)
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
        if (g.mode === "line") {
          this.curve = f;
          this.setLine(this.opt.line);
        } else if (g.mode === "gradient") this.gradient = f;
        else this.shape = f;
      }
    });
}
