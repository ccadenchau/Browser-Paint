import {
  blank,
  clip,
  drawLayer,
  extent,
  makeLayer,
  masked,
  Patch,
  readRegion,
  renderRegion,
  surface,
  tilesFrom,
  validateSize,
  TILE_BYTES,
  type Bounds,
  type DocumentState,
  type Layer,
  type Point,
  type Selection,
  type RGBA,
} from "./raster";
import { combine, prepareFlood, trim, type Combine } from "./selection";

type Snapshot = DocumentState & { version: number };
type Change = {
  label: string;
  before: Snapshot;
  after: Snapshot;
  bytes: number;
};
const HISTORY_LIMIT = 128 * 1024 * 1024;
export type Transform =
  | "Flip horizontal"
  | "Flip vertical"
  | "Rotate 90° clockwise"
  | "Rotate 90° counterclockwise"
  | "Rotate 180°";
export class Editor {
  state: Snapshot;
  name: string;
  history: Change[] = [];
  cursor = 0;
  savedVersion = 0;
  private sequence = 0;
  private historyBytes = 0;
  baseLabel = "Initial image";
  fitted = true;
  zoom = 1;
  panX = 0;
  panY = 0;
  constructor(name = "Untitled", doc = blank(800, 600)) {
    this.name = name;
    this.state = { ...doc, version: 0 };
  }
  get dirty() {
    return this.state.version !== this.savedVersion;
  }
  get active() {
    return this.state.layers.find((l) => l.id === this.state.activeLayerId)!;
  }
  get bounds(): NonNullable<Selection> {
    return this.state.selection ?? extent(this.state);
  }
  get index() {
    return this.state.layers.indexOf(this.active);
  }
  activate(id: string) {
    if (this.state.layers.some((l) => l.id === id))
      this.state = { ...this.state, activeLayerId: id };
  }
  private commit(label: string, changes: Partial<DocumentState>) {
    const before = this.state,
      after = {
        ...before,
        ...changes,
        version: changes.layers ? ++this.sequence : before.version,
      };
    if (after.layers.length > 100)
      throw Error("A project can have up to 100 layers.");
    let bytes = 128;
    // Snapshots share all untouched tiles, including duplicates and reordered layers.
    if (after.layers !== before.layers) {
      const old = new Set(before.layers.flatMap((l) => [...l.tiles.values()]));
      const next = new Set(after.layers.flatMap((l) => [...l.tiles.values()]));
      for (const t of old) if (!next.has(t)) bytes += TILE_BYTES;
      for (const t of next) if (!old.has(t)) bytes += TILE_BYTES;
    }
    if (before.selection?.bits !== after.selection?.bits)
      bytes +=
        (before.selection?.bits?.length ?? 0) +
        (after.selection?.bits?.length ?? 0);
    for (const entry of this.history.splice(this.cursor))
      this.historyBytes -= entry.bytes;
    this.state = after;
    this.history.push({ label, before, after, bytes });
    this.historyBytes += bytes;
    while (
      (this.historyBytes > HISTORY_LIMIT && this.history.length > 1) ||
      this.history.length > 500
    ) {
      this.historyBytes -= this.history.shift()!.bytes;
      this.baseLabel = "Earlier edits";
    }
    this.cursor = this.history.length;
  }
  jump(index: number) {
    if (index < 0 || index > this.history.length || index === this.cursor)
      return;
    this.state =
      index < this.cursor
        ? this.history[index].before
        : this.history[index - 1].after;
    this.cursor = index;
  }
  undo() {
    this.jump(this.cursor - 1);
  }
  redo() {
    this.jump(this.cursor + 1);
  }
  select(s: Selection, mode: Combine = "Replace", label = "Select") {
    const selection = combine(this.state.selection, s, mode);
    if (selection !== this.state.selection) this.commit(label, { selection });
  }
  selectWithWand(
    point: Point,
    global: boolean,
    mode: Combine,
    tolerance: number,
  ) {
    const before = this.state,
      match = prepareFlood(before, this.active, point, global);
    let current = before;
    const refine = (value: number) => {
      if (this.state !== current) return;
      const selection = combine(
        before.selection,
        match(Math.round(value * 2.55)),
        mode,
      );
      // Replace only this click's history entry, always combining with its original mask.
      if (current !== before) this.undo();
      this.commit("Magic wand", { selection });
      current = this.state;
    };
    refine(tolerance);
    return refine;
  }
  invert() {
    const all = extent(this.state);
    this.select(
      this.state.selection
        ? combine(all, this.state.selection, "Subtract")
        : all,
      "Replace",
      "Invert selection",
    );
  }
  replace(layer: Layer, label: string, selection = this.state.selection) {
    this.commit(label, {
      layers: this.state.layers.map((l) => (l.id === layer.id ? layer : l)),
      selection,
    });
  }
  apply(patch: Patch, label: string, selection = this.state.selection) {
    const l = patch.finish();
    if (
      selection === this.state.selection &&
      [...patch.changed.keys()].every(
        (k) => l.tiles.get(k) === patch.source.tiles.get(k),
      )
    )
      return;
    this.replace(l, label, selection);
  }
  setLayer(
    id: string,
    props: Partial<Pick<Layer, "name" | "opacity" | "visible" | "blend">>,
  ) {
    const l = this.state.layers.find((l) => l.id === id)!;
    if (Object.entries(props).some(([k, v]) => l[k as keyof Layer] !== v))
      this.replace(
        { ...l, ...props },
        props.visible !== undefined
          ? "Toggle visibility"
          : props.name
            ? "Rename layer"
            : "Layer properties",
      );
  }
  add(
    layer = makeLayer("Layer " + (this.state.layers.length + 1)),
    label = "Add layer",
  ) {
    const layers = this.state.layers.slice();
    layers.splice(this.index + 1, 0, layer);
    this.commit(label, { layers, activeLayerId: layer.id });
  }
  duplicate() {
    this.add(
      {
        ...this.active,
        id: makeLayer("").id,
        name: this.active.name + " copy",
      },
      "Duplicate layer",
    );
  }
  remove() {
    const layers = this.state.layers.filter((l) => l !== this.active);
    if (layers.length)
      this.commit("Delete layer", {
        layers,
        activeLayerId: layers[Math.min(this.index, layers.length - 1)].id,
      });
  }
  reorder(from: number, to: number) {
    const layers = this.state.layers.slice();
    if (
      from < 0 ||
      to < 0 ||
      from >= layers.length ||
      to >= layers.length ||
      from === to
    )
      return;
    layers.splice(to, 0, ...layers.splice(from, 1));
    this.commit("Reorder layers", { layers });
  }
  merge(flatten = false) {
    const layers = this.state.layers.slice(),
      start = flatten ? 0 : this.index - 1;
    if (start < 0 || layers.length < 2) return;
    const group = layers.splice(start, flatten ? layers.length : 2);
    const l = makeLayer(
      flatten ? "Background" : group[0].name,
      tilesFrom(renderRegion(group, extent(this.state))),
    );
    layers.splice(start, 0, l);
    this.commit(flatten ? "Flatten image" : "Merge layer down", {
      layers,
      activeLayerId: l.id,
    });
  }
  read(merged = false) {
    const b = this.bounds;
    return masked(
      merged
        ? renderRegion(this.state.layers, b).getImageData(
            0,
            0,
            b.width,
            b.height,
          )
        : readRegion(this.active, b),
      this.state.selection,
    );
  }
  clear() {
    const patch = new Patch(this.active);
    patch.write(this.bounds, null, this.state.selection);
    this.apply(patch, "Delete pixels");
  }
  fill(color: RGBA, s = this.state.selection, label = "Fill selection") {
    const b = s ?? extent(this.state),
      patch = new Patch(this.active);
    const image = new ImageData(b.width, b.height);
    new Uint32Array(image.data.buffer).fill(
      new Uint32Array(new Uint8Array(color).buffer)[0],
    );
    patch.write(b, image, s);
    this.apply(patch, label);
  }
  paste(
    canvas: HTMLCanvasElement,
    x: number,
    y: number,
    newLayer: boolean,
    width: number,
    height: number,
  ) {
    validateSize(width, height);
    const b = clip(
      { x, y, width: canvas.width, height: canvas.height },
      { width, height },
    );
    if (!b.width || !b.height)
      throw Error("Drag part of the pasted image onto the canvas.");
    const patch = new Patch(newLayer ? makeLayer("Pasted image") : this.active);
    patch.write(
      b,
      canvas
        .getContext("2d")!
        .getImageData(b.x - x, b.y - y, b.width, b.height),
      null,
      "over",
    );
    const l = patch.finish(),
      layers = this.state.layers.slice();
    layers.splice(this.index + Number(newLayer), newLayer ? 0 : 1, l);
    this.commit(newLayer ? "Paste into new layer" : "Paste image", {
      width,
      height,
      layers,
      selection: null,
      activeLayerId: l.id,
    });
  }
  // Stamp only the visible intersection, so dragging beyond an edge cannot create out-of-range tiles.
  stamp(image: HTMLCanvasElement, x: number, y: number, label: string) {
    const b = clip(
      { x, y, width: image.width, height: image.height },
      this.state,
    );
    if (!b.width || !b.height) return;
    const patch = new Patch(this.active);
    patch.write(
      b,
      image.getContext("2d")!.getImageData(b.x - x, b.y - y, b.width, b.height),
      this.state.selection,
      "over",
    );
    this.apply(patch, label);
  }
  transformSelection(
    dest: Bounds,
    outlineOnly = false,
    angle = 0,
    copy = false,
  ) {
    const s = this.bounds;
    if (
      !angle &&
      dest.x === s.x &&
      dest.y === s.y &&
      dest.width === s.width &&
      dest.height === s.height
    )
      return;
    const b = clip(dest, this.state);
    if (!b.width || !b.height)
      throw Error("Keep part of the selection on the canvas.");
    const scale = (image: ImageData) => {
      const src = surface(s.width, s.height);
      src.putImageData(image, 0, 0);
      const ctx = surface(b.width, b.height);
      ctx.imageSmoothingEnabled = false;
      ctx.translate(
        dest.x - b.x + dest.width / 2,
        dest.y - b.y + dest.height / 2,
      );
      ctx.rotate(angle);
      const w = angle ? s.width : dest.width,
        h = angle ? s.height : dest.height;
      ctx.drawImage(src.canvas, -w / 2, -h / 2, w, h);
      return ctx.getImageData(0, 0, b.width, b.height);
    };
    let selection: Selection = b;
    if (s.bits || angle) {
      const mask = new ImageData(s.width, s.height);
      for (let i = 0; i < s.width * s.height; i++)
        mask.data[i * 4 + 3] = !s.bits || s.bits[i] ? 255 : 0;
      const data = scale(mask).data,
        bits = new Uint8Array(b.width * b.height);
      for (let i = 0; i < bits.length; i++)
        bits[i] = Number(data[i * 4 + 3] > 0);
      selection = trim(b, bits);
      if (!selection) throw Error("Keep part of the selection on the canvas.");
    }
    if (outlineOnly) {
      this.select(selection, "Replace", "Transform selection");
      return;
    }
    const patch = new Patch(this.active);
    if (!copy) patch.write(s, null, s);
    patch.write(b, scale(this.read()), null, "over");
    this.apply(
      patch,
      copy
        ? "Move a copy"
        : angle
          ? "Rotate selected pixels"
          : dest.width === s.width && dest.height === s.height
            ? "Move pixels"
            : "Scale selection",
      this.state.selection ? selection : null,
    );
  }
  rotateSelection(degrees: number, outlineOnly = false, copy = false) {
    const b = this.bounds,
      a = (degrees * Math.PI) / 180;
    const width = Math.ceil(
      Math.abs(b.width * Math.cos(a)) + Math.abs(b.height * Math.sin(a)) - 1e-7,
    );
    const height = Math.ceil(
      Math.abs(b.height * Math.cos(a)) + Math.abs(b.width * Math.sin(a)) - 1e-7,
    );
    this.transformSelection(
      {
        x: Math.round(b.x + (b.width - width) / 2),
        y: Math.round(b.y + (b.height - height) / 2),
        width,
        height,
      },
      outlineOnly,
      a,
      copy,
    );
  }
  private mapImage(
    label: string,
    width: number,
    height: number,
    draw: (ctx: CanvasRenderingContext2D, l: Layer) => void,
    activeOnly = false,
  ) {
    validateSize(width, height);
    const layers = this.state.layers.map((l) => {
      if ((activeOnly && l !== this.active) || !l.tiles.size) return l;
      const ctx = surface(width, height);
      draw(ctx, l);
      const tiles = tilesFrom(ctx);
      ctx.canvas.width = 0;
      return { ...l, tiles };
    });
    this.commit(label, {
      width,
      height,
      layers,
      selection: activeOnly ? this.state.selection : null,
    });
  }
  resize(
    width: number,
    height: number,
    mode: "canvas" | "smooth" | "nearest" = "canvas",
    ax = 0,
    ay = 0,
  ) {
    const doc = this.state;
    if (width === doc.width && height === doc.height) return;
    if (
      mode === "canvas" &&
      width >= doc.width &&
      height >= doc.height &&
      !ax &&
      !ay
    ) {
      this.commit("Canvas size", {
        width,
        height,
        layers: doc.layers,
        selection: null,
      });
      return;
    }
    this.mapImage(
      mode === "canvas" ? "Canvas size" : "Resize image",
      width,
      height,
      (ctx, l) => {
        if (mode === "canvas") {
          ctx.translate(
            Math.round((width - doc.width) * ax),
            Math.round((height - doc.height) * ay),
          );
          drawLayer(ctx, l);
        } else {
          const src = surface(doc.width, doc.height);
          drawLayer(src, l);
          ctx.imageSmoothingEnabled = mode === "smooth";
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(src.canvas, 0, 0, width, height);
          src.canvas.width = 0;
        }
      },
    );
  }
  crop() {
    const b = this.state.selection;
    if (!b) return;
    this.mapImage("Crop to selection", b.width, b.height, (ctx, l) => {
      ctx.putImageData(masked(readRegion(l, b), b), 0, 0);
    });
  }
  transform(kind: Transform, activeOnly = false) {
    const swap = kind.startsWith("Rotate 90") && !activeOnly,
      doc = this.state,
      w = swap ? doc.height : doc.width,
      h = swap ? doc.width : doc.height;
    this.mapImage(
      kind,
      w,
      h,
      (ctx, l) => {
        ctx.translate(w / 2, h / 2);
        if (kind === "Flip horizontal") ctx.scale(-1, 1);
        else if (kind === "Flip vertical") ctx.scale(1, -1);
        else
          ctx.rotate(
            kind === "Rotate 180°"
              ? Math.PI
              : kind.endsWith("counterclockwise")
                ? -Math.PI / 2
                : Math.PI / 2,
          );
        ctx.translate(-doc.width / 2, -doc.height / 2);
        drawLayer(ctx, l);
      },
      activeOnly,
    );
  }
}
