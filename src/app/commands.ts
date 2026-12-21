import { rgba } from "../core/drawing";
import { extent } from "../core/raster";
import { adjustments, effectGroups, type Filter } from "../core/filters";
import type { Transform } from "../core/editor";
import { tools } from "./icons";
import type { Workspace } from "./workspace";

export function commands(app: Workspace) {
  const { doc: d, state: s } = app;
  const pick = (layer = false) =>
    document.getElementById(layer ? "layer-file" : "image-file")!.click();
  const history = (n: number) => {
    const old = d.state;
    d.jump(n);
    if (old.width !== d.state.width || old.height !== d.state.height) app.fit();
  };
  const item = (
    label: string,
    action: () => unknown,
    key = "",
    disabled = false,
    checked?: boolean,
    children?: Command[],
  ) => ({ label, action, key, disabled, checked, children });
  const transform = (kind: Transform, key = "") =>
    item(
      kind,
      () => {
        d.transform(kind);
        app.fit();
      },
      key,
    );
  const keys: Record<string, string> = {
    "Auto level": "Ctrl+Shift+L",
    "Invert alpha": "Ctrl+Alt+I",
    "Brightness / Contrast": "Ctrl+Shift+T",
    "Hue / Saturation": "Ctrl+Shift+U",
    "Black and white": "Ctrl+Shift+G",
    "Invert colors": "Ctrl+Shift+I",
    Levels: "Ctrl+L",
    Curves: "Ctrl+Shift+M",
    Sepia: "Ctrl+Shift+E",
    Posterize: "Ctrl+Shift+P",
  };
  const filter = (name: string) =>
    item(
      name,
      () => {
        app.filter = name as Filter;
        app.show("Filter");
      },
      keys[name],
    );
  const layerOff = d.index === 0,
    one = s.layers.length === 1;
  return {
    File: [
      item("New image", () => app.show("New image"), "Ctrl+N"),
      item("Open…", () => pick(), "Ctrl+O"),
      item("Open Recent", () => app.show("Open Recent")),
      item("Recover projects", () => app.show("Recover projects")),
      item("Settings", () => app.show("Settings")),
      item("Save project", app.save, "Ctrl+S"),
      item("Export image…", () => app.show("Export image")),
      item("Export PNG", () => app.export(), "Ctrl+Shift+S"),
      item("Export JPEG", () => app.export("jpeg")),
      item("Print…", app.print, "Ctrl+P"),
      item("Close image", () => app.close(), "Ctrl+W"),
    ],
    Edit: [
      item(
        "Undo",
        () => history(d.cursor - 1),
        "Ctrl+Z",
        !d.cursor && !app.draft,
      ),
      item(
        "Redo",
        () => history(d.cursor + 1),
        "Ctrl+Y",
        d.cursor === d.history.length,
      ),
      item("Cut", () => app.copy(true), "Ctrl+X"),
      item("Copy", () => app.copy(), "Ctrl+C"),
      item("Copy merged", () => app.copy(false, true), "Ctrl+Shift+C"),
      item("Paste", () => app.pasteFromClipboard(), "Ctrl+V"),
      item(
        "Paste into new layer",
        () => app.pasteFromClipboard(true),
        "Ctrl+Shift+V",
      ),
      item(
        "Paste into new image",
        () => app.pasteFromClipboard(false, true),
        "Ctrl+Alt+V",
      ),
      item(
        "Copy selection outline",
        () => (app.selectionClipboard = s.selection),
        "Ctrl+Alt+Shift+C",
        !s.selection,
      ),
      item(
        "Paste selection outline",
        () => {
          const b = app.selectionClipboard!;
          if (b.width > s.width || b.height > s.height)
            throw Error("The copied selection is too large for this image.");
          d.select(
            {
              ...b,
              x: Math.min(b.x, s.width - b.width),
              y: Math.min(b.y, s.height - b.height),
            },
            "Replace",
            "Paste selection",
          );
        },
        "Ctrl+Alt+Shift+V",
        !app.selectionClipboard,
      ),
      item("Delete pixels", () => d.clear(), "Delete"),
      item("Fill selection", () => d.fill(rgba(app.opt.primary)), "Backspace"),
      item(
        "Select all",
        () => {
          d.select(extent(s), "Replace", "Select all");
          app.choose("select");
        },
        "Ctrl+A",
      ),
      item("Deselect", app.deselect, "Ctrl+D", !s.selection),
      item("Invert selection", () => d.invert(), "Ctrl+I"),
    ],
    View: [
      item("Rulers", () => app.toggle("rulers"), "", false, app.prefs.rulers),
      item("Zoom in", () => app.zoom(1.25), "+"),
      item("Zoom out", () => app.zoom(0.8), "-"),
      item("Fit to window", () => app.fit(), "Ctrl+B"),
      item(
        "Zoom to selection",
        app.zoomSelection,
        "Ctrl+Shift+B",
        !s.selection,
      ),
      item("Actual size", () => app.fit(true), "Ctrl+0"),
      item(
        "Pixel grid",
        () => (app.grid = !app.grid),
        "Ctrl+Alt+G",
        false,
        app.grid,
      ),
      item(
        "Tools",
        () => (app.showTools = !app.showTools),
        "F5",
        false,
        app.showTools,
      ),
      item(
        "History",
        () => (app.showHistory = !app.showHistory),
        "F6",
        false,
        app.showHistory,
      ),
      item(
        "Layers",
        () => (app.showLayers = !app.showLayers),
        "F7",
        false,
        app.showLayers,
      ),
      item(
        "Colors",
        () => (app.showColors = !app.showColors),
        "F8",
        false,
        app.showColors,
      ),
      item("Reset window positions", app.resetPanels),
      item("Keyboard shortcuts", () => app.show("Shortcuts"), "?"),
    ],
    Image: [
      item(
        "Crop to selection",
        () => {
          d.crop();
          app.fit();
        },
        "Ctrl+Shift+X",
        !s.selection,
      ),
      item("Resize image…", () => app.show("Resize image"), "Ctrl+R"),
      item("Canvas size…", () => app.show("Canvas size"), "Ctrl+Shift+R"),
      transform("Flip horizontal"),
      transform("Flip vertical"),
      transform("Rotate 90° clockwise", "Ctrl+H"),
      transform("Rotate 90° counterclockwise", "Ctrl+G"),
      transform("Rotate 180°"),
      item("Flatten", () => d.merge(true), "Ctrl+Shift+F", one),
    ],
    Layers: [
      item("Add layer", () => d.add(), "Ctrl+Shift+N"),
      item("Import from file…", () => pick(true)),
      item("Duplicate layer", () => d.duplicate(), "Ctrl+Shift+D"),
      item(
        "Merge layer down",
        () => d.merge(),
        "Ctrl+M",
        layerOff || !d.active.visible || !s.layers[d.index - 1]?.visible,
      ),
      item("Delete layer", () => d.remove(), "Ctrl+Shift+Delete", one),
      item(
        "Toggle layer visibility",
        () => d.setLayer(d.active.id, { visible: !d.active.visible }),
        "Ctrl+,",
      ),
      item("Rename layer…", () => app.show("Rename layer"), "F2"),
      item(
        "Move layer up",
        () => d.reorder(d.index, d.index + 1),
        "Alt+Shift+PageUp",
        d.index === s.layers.length - 1,
      ),
      item(
        "Move layer down",
        () => d.reorder(d.index, d.index - 1),
        "Alt+Shift+PageDown",
        layerOff,
      ),
      item("Flip layer horizontally", () =>
        d.transform("Flip horizontal", true),
      ),
      item("Flip layer vertically", () => d.transform("Flip vertical", true)),
      item("Rotate selected pixels…", () => app.show("Rotate selection")),
    ],
    Adjustments: Object.keys(adjustments).map(filter),
    Effects: [
      item(
        app.lastFilter
          ? "Repeat " + app.lastFilter.kind
          : "Last adjustment or effect",
        app.repeatFilter,
        "Ctrl+F",
        !app.lastFilter || app.repeating,
      ),
      ...Object.entries(effectGroups).map(([group, names]) =>
        item(group, () => {}, "", false, undefined, names.map(filter)),
      ),
    ],
  };
}
export type Menus = ReturnType<typeof commands>;
export type Command = {
  label: string;
  action: () => unknown;
  key: string;
  disabled: boolean;
  checked?: boolean;
  children?: Command[];
};
export function invoke(app: Workspace, c: Command) {
  if (c.disabled) return;
  app.menu = null;
  app.run(() => {
    if (c.label === "Undo" && app.draft) {
      app.cancel();
      return;
    }
    if (
      ![
        "Zoom in",
        "Zoom out",
        "Fit to window",
        "Zoom to selection",
        "Actual size",
        "Pixel grid",
        "Tools",
        "Colors",
        "History",
        "Layers",
        "Keyboard shortcuts",
      ].includes(c.label)
    )
      app.finish();
    return c.action();
  });
}
export function shortcuts(a: Workspace, e: KeyboardEvent) {
  const k = e.key.toLowerCase(),
    mod = e.ctrlKey || e.metaKey;
  if (a.modal || a.error) return;
  if (k === "escape") {
    e.preventDefault();
    if (a.menu) a.menu = null;
    else if (a.draft || a.drag) a.cancel();
    else a.deselect();
    a.update();
    return;
  }
  const field = (e.target as HTMLElement).closest(
    "input:not([type=range]),textarea,select,[contenteditable]",
  );
  if (field && (!mod || ["a", "c", "x", "v", "z", "y"].includes(k))) {
    if (field.tagName === "TEXTAREA" && k === "enter" && !e.shiftKey) {
      e.preventDefault();
      a.run(a.finish);
    }
    return;
  }
  if (a.drag) return;
  if (
    a.menu &&
    k === "arrowdown" &&
    !(e.target as HTMLElement).closest("[role=menu]")
  ) {
    e.preventDefault();
    document
      .querySelector<HTMLButtonElement>(".dropdown button:enabled")
      ?.focus();
    return;
  }
  if ((k === "pageup" || k === "pagedown") && (mod || e.altKey)) {
    e.preventDefault();
    const delta = k === "pageup" ? -1 : 1;
    a.run(() => {
      if (e.altKey) {
        a.finish();
        const layers = a.state.layers,
          index = mod
            ? delta === 1
              ? 0
              : layers.length - 1
            : a.doc.index - delta;
        if (e.shiftKey) a.doc.reorder(a.doc.index, index);
        else if (layers[index]) a.doc.activate(layers[index].id);
      } else
        a.switchTo(
          a.docs[
            (a.docs.indexOf(a.doc) + delta + a.docs.length) % a.docs.length
          ],
        );
    });
    return;
  }
  if (
    k === "enter" &&
    (a.draft || a.state.selection) &&
    !(e.target as HTMLElement).closest("button:focus-visible")
  ) {
    e.preventDefault();
    if (a.draft) a.run(a.finish);
    else {
      a.deselect();
      a.update();
    }
    return;
  }
  if (
    e.code === "Space" &&
    !(e.target as HTMLElement).closest("button:focus-visible")
  ) {
    a.space = true;
    e.preventDefault();
    return;
  }
  if ((k === "+" || k === "=" || k === "-" || k === "_") && !e.altKey) {
    e.preventDefault();
    a.zoom(k === "-" || k === "_" ? 0.8 : 1.25);
    return;
  }
  if (k === "[" || k === "]") {
    e.preventDefault();
    a.opt.size = Math.min(
      500,
      Math.max(1, a.opt.size + (k === "]" ? 1 : -1) * (mod ? 5 : 1)),
    );
    a.update();
    return;
  }
  const key =
    (mod ? "ctrl+" : "") +
    (e.altKey ? "alt+" : "") +
    (e.shiftKey && k !== "?" ? "shift+" : "") +
    k;
  const alias: Record<string, string> = {
    "ctrl+shift+z": "ctrl+y",
    "1": "ctrl+0",
    "0": "ctrl+b",
    "shift+delete": "ctrl+x",
    "ctrl+insert": "ctrl+c",
    "shift+insert": "ctrl+v",
  };
  const action = Object.values(commands(a))
    .flat()
    .find((c) => c.key && c.key.toLowerCase() === (alias[key] ?? key));
  if (key === "ctrl+v" && !a.localOnly) return;
  if (action) {
    e.preventDefault();
    invoke(a, action);
    return;
  }
  if (
    k.startsWith("arrow") &&
    !(e.target as HTMLElement).matches("input[type=range]")
  ) {
    const dx = k === "arrowleft" ? -1 : k === "arrowright" ? 1 : 0,
      dy = k === "arrowup" ? -1 : k === "arrowdown" ? 1 : 0,
      n = mod || e.shiftKey ? 10 : 1;
    e.preventDefault();
    a.run(() => {
      const t = a.text ?? a.paste;
      if (t) {
        t.x += dx * n;
        t.y += dy * n;
      } else if (a.shape || a.curve || a.gradient) {
        for (const p of (a.shape ?? a.curve ?? a.gradient)!.points) {
          p.x += dx * n;
          p.y += dy * n;
        }
      } else if (
        !a.space &&
        (a.tool === "movePixels" ||
          (a.tool === "moveSelection" && a.state.selection))
      ) {
        const b = a.doc.bounds;
        a.doc.transformSelection(
          { ...b, x: b.x + dx * n, y: b.y + dy * n },
          a.tool === "moveSelection",
        );
      } else {
        a.doc.fitted = false;
        a.doc.panX -= dx * 50;
        a.doc.panY -= dy * 50;
      }
    });
    return;
  }
  if (mod || e.altKey) return;
  const t = tools.find((t) => t.key.toLowerCase() === k);
  if (t && !e.shiftKey) a.run(() => a.choose(t.id));
  if (k === "x") a.swap();
  if (k === "d" && e.shiftKey) {
    a.opt.primary = { hex: "#000000", alpha: 100 };
    a.opt.secondary = { hex: "#ffffff", alpha: 100 };
    a.update();
  }
}
