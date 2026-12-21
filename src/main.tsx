import { library } from "./app/library";
import { Thumbnail } from "./app/extras";
import { shapePaths } from "./core/shapes";
import { render } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import {
  faFileCirclePlus,
  faFolderOpen,
  faFloppyDisk,
  faRotateLeft,
  faRotateRight,
  faDownload,
  faMagnifyingGlassMinus,
  faMagnifyingGlassPlus,
  faCropSimple,
  faBorderAll,
  faExpand,
  faPlus,
  faCircleQuestion,
  faUpDownLeftRight,
  faPenNib,
  faCheck,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { Workspace } from "./app/workspace";
import { commands, invoke, shortcuts, type Menus } from "./app/commands";
import { tools, ToolIcon } from "./app/icons";
import { MenuArtwork } from "./app/menu-icons";
import { Icon, Panels, Wells } from "./app/panels";
import { Dialogs } from "./app/dialogs";
import { Select } from "./app/select";
import { ShapePreview } from "./app/shape-preview";
import { font } from "./core/drawing";
import "./styles.css";

const a = new Workspace();
function EffectGroup({ item }: { item: import("./app/commands").Command }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const keyboard = useRef(false);
  useLayoutEffect(() => {
    if (!open) return;
    const menu = popup.current!,
      button = anchor.current!,
      box = button.getBoundingClientRect();
    menu.style.top =
      Math.max(4, Math.min(box.top - 6, innerHeight - menu.offsetHeight - 4)) +
      "px";
    menu.style.left =
      Math.max(
        0,
        box.right + menu.offsetWidth <= innerWidth
          ? box.right - 1
          : box.left - menu.offsetWidth + 1,
      ) + "px";
    if (keyboard.current) menu.querySelector("button")?.focus();
    keyboard.current = false;
  }, [open]);
  return (
    <div
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocusOut={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
          if (e.target !== anchor.current) return;
          e.preventDefault();
          e.stopPropagation();
          if (open) popup.current?.querySelector("button")?.focus();
          else {
            keyboard.current = true;
            setOpen(true);
          }
        } else if (open && (e.key === "ArrowLeft" || e.key === "Escape")) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          anchor.current?.focus();
        }
      }}
    >
      <button
        ref={anchor}
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {item.label}
        <span class="submenu-arrow" aria-hidden="true" />
      </button>
      {open && (
        <div
          class="effect-submenu"
          role="menu"
          aria-label={item.label}
          ref={popup}
        >
          {item.children!.map((child) => (
            <button role="menuitem" onClick={() => invoke(a, child)}>
              <span class="menu-item-icon">
                <MenuArtwork label={child.label} />
              </span>
              {child.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function Menu({ menus }: { menus: Menus }) {
  return (
    <nav
      aria-label="Main menu"
      onMouseLeave={() => {
        if (a.menu) {
          a.menu = null;
          a.update();
        }
      }}
    >
      {(Object.keys(menus) as (keyof Menus)[]).map((name) => (
        <div
          class="menu"
          onMouseEnter={() => {
            if (a.menu && a.menu !== name) {
              a.menu = name;
              a.update();
            }
          }}
        >
          <button
            aria-expanded={name === a.menu}
            onClick={() => {
              a.menu = name === a.menu ? null : name;
              a.update();
            }}
          >
            {name}
          </button>
          {a.menu === name && (
            <div
              class="dropdown"
              role="menu"
              onKeyDown={(e) => {
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                e.preventDefault();
                e.stopPropagation();
                const buttons = Array.from(
                    (e.target as HTMLElement)
                      .closest("[role=menu]")!
                      .querySelectorAll<HTMLButtonElement>(
                        ":scope > button:enabled, :scope > div > button:enabled",
                      ),
                  ),
                  i = buttons.indexOf(
                    document.activeElement as HTMLButtonElement,
                  );
                buttons[
                  (i + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) %
                    buttons.length
                ]?.focus();
              }}
            >
              {menus[name].map((item) =>
                item.children ? (
                  <EffectGroup item={item} />
                ) : (
                  <button
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => invoke(a, item)}
                  >
                    <span class="menu-item-icon">
                      <MenuArtwork label={item.label} />
                    </span>
                    <span class="menu-check">{item.checked ? "✓" : ""}</span>
                    {item.label}
                    <kbd>{item.key}</kbd>
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </nav>
  );
}
function Top({ menus }: { menus: Menus }) {
  const quick = [
    ["New image", faFileCirclePlus],
    ["Open…", faFolderOpen],
    ["Save project", faFloppyDisk],
    ["Undo", faRotateLeft],
    ["Redo", faRotateRight],
    ["Crop to selection", faCropSimple],
    ["Pixel grid", faBorderAll],
  ] as const;
  return (
    <>
      <header class="topbar">
        <div class="brand">
          <span class="brand-logo">
            <Icon icon={faPenNib} />
          </span>
          <span class="brand-name">
            <strong>paint.net</strong>
            <small>(browser)</small>
          </span>
        </div>
        <Menu menus={menus} />
        <div class="quick">
          {quick.map(([label, icon]) => {
            const item = Object.values(menus)
              .flat()
              .find((c) => c.label === label)!;
            return (
              <button
                aria-label={label}
                title={label + " (" + item.key + ")"}
                disabled={item.disabled}
                aria-pressed={item.checked}
                onClick={() => invoke(a, item)}
              >
                <Icon icon={icon} />
              </button>
            );
          })}
        </div>
        <button
          class="help"
          title="Keyboard shortcuts"
          onClick={() => a.show("Shortcuts")}
        >
          <Icon icon={faCircleQuestion} />
        </button>
        <button
          class="export"
          onClick={() =>
            invoke(
              a,
              menus.File.find((c) => c.label === "Export image…")!,
            )
          }
        >
          <Icon icon={faDownload} />
          Export
        </button>
      </header>
      <div class="tabs">
        {a.docs.map((doc) => (
          <div class={"tab " + (doc === a.doc ? "active" : "")}>
            <button
              class="doc-name"
              title={doc.name}
              onClick={() => a.run(() => a.switchTo(doc))}
            >
              {a.prefs.thumbnails && <Thumbnail state={doc.state} />}
              {doc.dirty && <i />}
              <span>{doc.name}</span>
              <small>
                {doc.state.width} × {doc.state.height}
              </small>
            </button>
            <button
              title={"Close " + doc.name}
              onClick={() =>
                a.run(() => {
                  a.switchTo(doc);
                  a.close();
                })
              }
            >
              ×
            </button>
          </div>
        ))}
        <button title="New document" onClick={() => invoke(a, menus.File[0])}>
          <Icon icon={faPlus} />
        </button>
      </div>
    </>
  );
}
function EndpointPreview({ style, start }: { style: string; start: boolean }) {
  const arrow = style === "Arrow" || style === "Open arrow";
  return (
    <svg
      class="endpoint-preview"
      width="20"
      height="12"
      viewBox="0 0 30 18"
      aria-hidden="true"
    >
      <g transform={start ? "translate(30 0) scale(-1 1)" : undefined}>
        {!arrow && <path d="M22 1V17" stroke="#8ca5be" strokeDasharray="2 2" />}
        <path
          d={style === "Open arrow" ? "M4 9H26" : arrow ? "M4 9H20" : "M4 9H22"}
          stroke="#326a9e"
          strokeWidth={arrow ? 3 : 6}
          strokeLinecap={
            style === "Round" ? "round" : style === "Square" ? "square" : "butt"
          }
        />
        {arrow && (
          <path
            d="M15 2L27 9L15 16"
            fill={style === "Arrow" ? "#326a9e" : "none"}
            stroke="#326a9e"
            strokeLinejoin="round"
            strokeWidth={style === "Arrow" ? 1 : 3}
          />
        )}
      </g>
    </svg>
  );
}
function Options() {
  const [draft, setDraft] = useState<{ key: string; value: string } | null>(
    null,
  );
  const o = a.opt,
    t = a.tool;
  const draftInk = a.text ?? a.shape ?? a.curve ?? a.bucket;
  const opacityInk = draftInk
    ? draftInk.reverse
      ? o.secondary
      : o.primary
    : a.ink;
  const pick = (
    label: string,
    value: string,
    items: string[],
    action: (v: string) => void,
  ) => (
    <label>
      {label}
      <Select
        label={label}
        value={value}
        options={items.map((v) => ({
          value: v,
          label: v,
          icon:
            label === "Shape" ? (
              <ShapePreview shape={v} />
            ) : label === "Start" || label === "End" ? (
              <EndpointPreview style={v} start={label === "Start"} />
            ) : undefined,
        }))}
        onChange={(v) => {
          action(v);
          a.update();
        }}
      />
    </label>
  );
  const numericOption = (
    label: string,
    n: number,
    max: number,
    change: (v: number) => void,
    min = 0,
    unit = min ? "px" : "%",
  ) => (
    <label>
      {label}
      {label === "Tolerance" && (t === "wand" || t === "bucket") && (
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          value={n}
          onInput={(e) => {
            change(e.currentTarget.valueAsNumber);
            a.update();
          }}
        />
      )}
      <input
        type="number"
        aria-label={label + " value"}
        onFocus={(e) => e.currentTarget.select()}
        min={min}
        max={max}
        value={n}
        onInput={(e) => {
          if (e.currentTarget.validity.valid && e.currentTarget.value !== "") {
            change(e.currentTarget.valueAsNumber);
            a.update();
          }
        }}
        onChange={(e) => {
          const v = Math.max(
            min,
            Math.min(max, Math.round(e.currentTarget.valueAsNumber || min)),
          );
          e.currentTarget.value = String(v);
          change(v);
          a.update();
        }}
      />
      {unit}
    </label>
  );
  const choices = (
    label: string,
    items: string[],
    k: "shape" | "style" | "gradient" | "font" | "line" | "dash",
  ) => pick(label, o[k], items, (v) => (o[k] = v));
  const dimension = (
    label: string,
    k:
      | "radius"
      | "selectionWidth"
      | "selectionHeight"
      | "ratioWidth"
      | "ratioHeight",
    min = 1,
  ) => (
    <label>
      {label}
      <input
        type="number"
        class="dimension"
        min={min}
        max={12000}
        aria-label={label}
        value={draft?.key === k ? draft.value : o[k]}
        onClick={(e) => e.currentTarget.select()}
        onFocus={(e) => e.currentTarget.select()}
        onInput={(e) => {
          const input = e.currentTarget;
          setDraft({ key: k, value: input.value });
          if (Number.isFinite(input.valueAsNumber)) {
            o[k] = Math.max(
              min,
              Math.min(12000, Math.round(input.valueAsNumber)),
            );
            a.update();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={() => setDraft(null)}
      />
      {k.startsWith("ratio") ? "" : "px"}
    </label>
  );
  const toggle = (
    label: string,
    key: "underline" | "antialias" | "transparency",
  ) => (
    <button
      aria-pressed={o[key]}
      onClick={() => {
        o[key] = !o[key];
        a.update();
      }}
    >
      {label}
    </button>
  );
  const caps = ["Flat", "Round", "Square", "Arrow", "Open arrow"];
  const movable = t === "movePixels" || t === "moveSelection";
  return (
    <div class="options">
      <strong>
        <ToolIcon id={t} />
        {a.toolName}
      </strong>
      {a.draft && (
        <div class="finish">
          <button onClick={() => a.run(a.finish)}>
            <Icon icon={faCheck} />
            Finish
          </button>
          <button onClick={a.cancel}>
            <Icon icon={faXmark} />
            Cancel
          </button>
        </div>
      )}
      {a.paste ? (
        <>
          <span>
            Drag to move · Resize with handles · Rotate with the green dot
          </span>
          {toggle("Antialias", "antialias")}
        </>
      ) : (
        <>
          {a.selectionTool &&
            pick(
              "Mode",
              a.combine,
              ["Replace", "Add", "Subtract", "Intersect", "Xor"],
              (v) => (a.combine = v as typeof a.combine),
            )}
          {["wand", "bucket", "recolor"].includes(t) &&
            numericOption("Tolerance", o.tolerance, 100, a.setTolerance)}
          {["wand", "bucket"].includes(t) &&
            pick(
              "Area",
              o.global ? "Global" : "Contiguous",
              ["Contiguous", "Global"],
              (v) => (o.global = v === "Global"),
            )}
          {["select", "ellipseSelect"].includes(t) && (
            <>
              {pick(
                "Constraint",
                o.selectionMode,
                ["Free", "Fixed ratio", "Fixed size"],
                (v) => (o.selectionMode = v),
              )}
              {o.selectionMode === "Fixed size" && (
                <>
                  {dimension("Width", "selectionWidth")}
                  {dimension("Height", "selectionHeight")}
                </>
              )}
              {o.selectionMode === "Fixed ratio" && (
                <>
                  {dimension("Width", "ratioWidth")} :{" "}
                  {dimension("Height", "ratioHeight")}
                </>
              )}
            </>
          )}
          {t === "eyedropper" &&
            pick(
              "After picking",
              o.afterPick,
              ["Stay", "Previous tool", "Paintbrush"],
              (v) => (o.afterPick = v),
            )}
          {t === "gradient" && toggle("Transparency", "transparency")}
          {t === "gradient" &&
            choices("Type", ["Linear", "Radial", "Conical"], "gradient")}
          {t === "shapes" && (
            <>
              {choices("Shape", Object.keys(shapePaths), "shape")}
              {o.shape === "Rounded rectangle" &&
                dimension("Radius", "radius", 0)}
              {choices("Style", ["Outline", "Fill", "Both"], "style")}
            </>
          )}
          {t === "line" &&
            pick("Type", o.line, ["Straight", "Curve"], (v) => a.setLine(v))}
          {["line", "shapes"].includes(t) &&
            choices("Stroke", ["Solid", "Dashed", "Dotted"], "dash")}
          {t === "line" && (
            <>
              {pick("Start", o.startCap, caps, (v) => (o.startCap = v))}
              {pick("End", o.endCap, caps, (v) => (o.endCap = v))}
            </>
          )}
          {t === "text" && (
            <>
              {choices(
                "Font",
                [
                  "Arial",
                  "Helvetica",
                  "Georgia",
                  "Times New Roman",
                  "Courier New",
                  "Verdana",
                  "Trebuchet MS",
                  "Impact",
                  "Comic Sans MS",
                ],
                "font",
              )}
              {numericOption(
                "Size",
                o.fontSize,
                500,
                (v) => (o.fontSize = v),
                1,
              )}
              <button
                title="Bold"
                aria-pressed={o.bold}
                onClick={() => {
                  o.bold = !o.bold;
                  a.update();
                }}
              >
                <b>B</b>
              </button>
              <button
                title="Italic"
                aria-pressed={o.italic}
                onClick={() => {
                  o.italic = !o.italic;
                  a.update();
                }}
              >
                <i>I</i>
              </button>
              {toggle("Underline", "underline")}
              {numericOption(
                "Letter spacing",
                o.tracking,
                50,
                (v) => (o.tracking = v),
                0,
                "px",
              )}
              {numericOption(
                "Line height",
                o.leading,
                300,
                (v) => (o.leading = v),
                50,
                "%",
              )}
              {pick(
                "Align",
                o.align,
                ["left", "center", "right"],
                (v) => (o.align = v as CanvasTextAlign),
              )}
            </>
          )}
          {["brush", "clone", "recolor", "eraser", "line", "shapes"].includes(
            t,
          ) && numericOption("Size", o.size, 500, (v) => (o.size = v), 1)}
          {["brush", "clone", "eraser"].includes(t) &&
            numericOption("Hardness", o.hardness, 100, (v) => (o.hardness = v))}
          {(a.stroke || ["line", "shapes", "text", "bucket"].includes(t)) &&
            numericOption(
              "Opacity",
              opacityInk.alpha,
              100,
              (v) => (opacityInk.alpha = v),
            )}
          {t === "eyedropper" &&
            pick(
              "Sample",
              o.merged ? "All layers" : "Active layer",
              ["All layers", "Active layer"],
              (v) => (o.merged = v === "All layers"),
            )}
          {["brush", "clone", "eraser", "recolor"].includes(t) && (
            <>
              {numericOption(
                "Smoothing",
                o.smoothing,
                95,
                (v) => (o.smoothing = v),
              )}
              {numericOption(
                "Spacing",
                o.spacing,
                300,
                (v) => (o.spacing = v),
                1,
                "%",
              )}
            </>
          )}
          {[
            "brush",
            "eraser",
            "clone",
            "recolor",
            "text",
            "line",
            "shapes",
          ].includes(t) && toggle("Antialias", "antialias")}
          {([
            "brush",
            "pencil",
            "clone",
            "recolor",
            "text",
            "bucket",
            "line",
            "shapes",
          ].includes(t) ||
            (t === "gradient" && !o.transparency)) &&
            pick(
              "Blend",
              o.blend,
              [
                "Normal",
                "Multiply",
                "Screen",
                "Darken",
                "Lighten",
                "Difference",
              ],
              (v) => (o.blend = v),
            )}
          {movable && (
            <>
              <button
                disabled={!a.state.selection}
                onClick={() =>
                  a.run(() => {
                    a.doc.crop();
                    a.fit();
                  })
                }
              >
                Crop to selection
              </button>
              {t === "movePixels" && (
                <button onClick={() => a.show("Rotate selection")}>
                  Rotate…
                </button>
              )}
            </>
          )}
          {t === "zoom" && (
            <>
              <button onClick={() => a.fit()}>Fit to window</button>
              <button onClick={() => a.fit(true)}>Actual size</button>
            </>
          )}
          {t === "pan" && <span>Drag the image to pan</span>}
        </>
      )}
    </div>
  );
}
function TextDraft() {
  const t = a.text!,
    o = a.opt,
    d = a.doc,
    z = d.zoom,
    ref = useRef<HTMLTextAreaElement>(null),
    drag = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => ref.current?.focus({ preventScroll: true }), [t]);
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = font(o);
  ctx.letterSpacing = o.tracking + "px";
  const lines = t.value.split("\n"),
    width = Math.max(20, ...lines.map((l) => ctx.measureText(l).width)) + 6;
  const offset =
    o.align === "left" ? 0 : o.align === "right" ? width : width / 2;
  return (
    <div
      class="text-draft"
      style={{
        left: d.panX + (t.x - offset) * z,
        top: d.panY + t.y * z,
        transform: "scale(" + z + ")",
      }}
    >
      <textarea
        aria-label="Text on canvas"
        ref={ref}
        spellcheck={false}
        wrap="off"
        value={t.value}
        style={{
          font: font(o),
          lineHeight: String(o.leading / 100),
          letterSpacing: o.tracking + "px",
          width,
          height: (lines.length * o.fontSize * o.leading) / 100 + 2,
          color: "transparent",
          textAlign: o.align,
        }}
        onInput={(e) => {
          t.value = e.currentTarget.value;
          a.update();
        }}
      />
      <button
        title="Drag text"
        style={{ transform: "scale(" + 1 / z + ")" }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX - t.x * z, y: e.clientY - t.y * z };
          e.preventDefault();
        }}
        onPointerMove={(e) => {
          if (drag.current) {
            t.x = Math.round((e.clientX - drag.current.x) / z);
            t.y = Math.round((e.clientY - drag.current.y) / z);
            a.update();
          }
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <Icon icon={faUpDownLeftRight} />
      </button>
    </div>
  );
}
function Status() {
  const s = a.state.selection;
  const hints: Partial<Record<typeof a.tool, string>> = {
    clone: a.clone
      ? "Drag to clone · Alt-click to reset source"
      : "Alt-click a source, then drag to clone",
    line: a.curve
      ? "Drag handles to edit · Shift-drag away from handles to move · Enter to finish"
      : "Shift snaps to 15° increments",
    gradient: a.gradient
      ? "Drag either dot to adjust the gradient · Enter to finish"
      : "Drag to set the gradient · Shift snaps to 15° increments",
    brush: "Right-drag to paint with the secondary color",
    pencil: "Right-drag to draw with the secondary color",
    bucket: "Click to fill · Adjust tolerance and color · Enter to finish",
    shapes: a.shape
      ? "Drag inside to move · Green dot rotates · Shift snaps · Enter to finish"
      : "Right-drag for secondary color · Shift constrains proportions · Alt draws an ellipse",
    text: "Shift+Enter for a new line · Enter to finish",
    zoom: "Click to zoom in · Right-click to zoom out",
    lasso: "Drag around the area to select",
    moveSelection:
      "Drag the green dot to rotate the outline · Shift snaps to 15°",
    movePixels:
      "Drag corners to scale · Green dot rotates · Shift locks proportions or snaps to 15°",
    eyedropper: "Click for primary · Right-click for secondary",
    wand: "Adjust tolerance to refine the selection · Shift selects matching colors everywhere",
  };
  return (
    <footer class="status">
      <span
        ref={(el) => {
          if (el) a.status = el;
        }}
        class="coords"
      />
      <span class="hint">
        {a.paste
          ? "Drag to move · Enter to place · Esc to cancel"
          : (hints[a.tool] ??
            (a.selectionTool
              ? "Ctrl adds · Alt subtracts · Shift constrains proportions"
              : "Space + drag to pan  ·  Ctrl/⌘ + wheel to zoom"))}
      </span>
      {s && (
        <span>
          Selection {a.measure(s.width)} × {a.measure(s.height)} {a.unit}
        </span>
      )}
      <span>
        {a.measure(a.paper.width)} × {a.measure(a.paper.height)}
      </span>
      <span class="status-units" title="Display units · 96 pixels per inch">
        <Select
          label="Display units"
          value={a.unit}
          options={["px", "in", "cm", "mm"].map((value) => ({
            value,
            label: value,
          }))}
          onChange={(value) => {
            a.unit = value as typeof a.unit;
            a.update();
          }}
        />
      </span>
      <button title="Zoom out" onClick={() => a.zoom(0.8)}>
        <Icon icon={faMagnifyingGlassMinus} />
      </button>
      <input
        aria-label="Zoom"
        type="range"
        min="-7.65"
        max="6"
        step=".01"
        value={Math.log2(a.doc.zoom)}
        onInput={(e) => a.zoom(2 ** e.currentTarget.valueAsNumber / a.doc.zoom)}
      />
      <button title="Zoom in" onClick={() => a.zoom(1.25)}>
        <Icon icon={faMagnifyingGlassPlus} />
      </button>
      <button title="Actual size" onClick={() => a.fit(true)}>
        {Math.round(a.doc.zoom * 1000) / 10}%
      </button>
      <button title="Fit to window" onClick={() => a.fit()}>
        <Icon icon={faExpand} />
        Fit
      </button>
    </footer>
  );
}
function App() {
  const [, setTick] = useState(0);
  const [toolTip, setToolTip] = useState<{
    label: string;
    left: number;
    top: number;
  } | null>(null);
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", a.prefs.dark);
  }, [a.prefs.dark]);
  useEffect(() => {
    library
      .backups()
      .then((rows) => {
        a.backups = rows;
        if (
          a.prefs.recovery &&
          rows.length &&
          !a.modal &&
          !a.drag &&
          !a.doc.dirty
        )
          a.show("Recover projects");
        else a.update();
      })
      .catch(a.storageError);
    const interval = setInterval(a.checkpoint, 2500);
    window.addEventListener("pagehide", a.checkpoint);
    document.addEventListener("visibilitychange", a.checkpoint);
    return () => {
      clearInterval(interval);
      window.removeEventListener("pagehide", a.checkpoint);
      document.removeEventListener("visibilitychange", a.checkpoint);
    };
  }, []);
  a.refresh = () => setTick((v) => v + 1);
  useLayoutEffect(() => {
    const down = (e: KeyboardEvent) => shortcuts(a, e),
      up = (e: KeyboardEvent) => {
        if (e.code === "Space") a.space = false;
      };
    const blur = () => {
      a.space = false;
      a.drag = undefined;
      a.draw();
    };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      if (!a.modal && e.dataTransfer?.files.length)
        void a.open([...e.dataTransfer.files], e.shiftKey);
    };
    const prevent = (e: Event) => e.preventDefault();
    const outside = (e: Event) => {
      if (a.menu && !(e.target as HTMLElement).closest("nav")) {
        a.menu = null;
        a.update();
      }
    };
    const warn = (e: BeforeUnloadEvent) => {
      if (a.docs.some((d) => d.dirty) || a.draft || a.drag?.stroke) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    window.addEventListener("paste", a.onPaste);
    window.addEventListener("drop", drop);
    window.addEventListener("dragover", prevent);
    window.addEventListener("pointerdown", outside);
    a.canvas.addEventListener("wheel", a.wheel, { passive: false });
    a.fit();
    let w = a.canvas.clientWidth,
      h = a.canvas.clientHeight;
    const ro = new ResizeObserver(() => {
      const nw = a.canvas.clientWidth,
        nh = a.canvas.clientHeight;
      for (const doc of a.docs) {
        if (!doc.fitted) {
          doc.panX += (nw - w) / 2;
          doc.panY += (nh - h) / 2;
        }
      }
      w = nw;
      h = nh;
      if (a.doc.fitted) a.fit();
      else a.update();
    });
    ro.observe(a.canvas);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const timer = setInterval(() => {
      if (
        !document.hidden &&
        !motion.matches &&
        (a.state.selection || a.paste) &&
        !a.drag &&
        a.state.width * a.state.height <= 4_000_000
      )
        a.draw();
    }, 95);
    return () => {
      clearInterval(timer);
      ro.disconnect();
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.removeEventListener("paste", a.onPaste);
      window.removeEventListener("drop", drop);
      window.removeEventListener("dragover", prevent);
      window.removeEventListener("pointerdown", outside);
    };
  }, []);
  useEffect(() => {
    document.title =
      (a.doc.dirty ? "* " : "") + a.doc.name + " — paint.net (browser)";
    document
      .querySelector(".tab.active")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [a.doc, a.doc.dirty]);
  return (
    <div class="app-shell">
      <Top menus={commands(a)} />
      <Options />
      <div class="layout">
        {a.showTools && (
          <aside class="tools">
            <div class="tool-grid">
              {tools.map((t) => (
                <button
                  class="tool-button"
                  aria-pressed={a.tool === t.id}
                  aria-label={t.label}
                  onPointerEnter={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setToolTip({
                      label: t.label,
                      left: r.right + 9,
                      top: r.top + r.height / 2,
                    });
                  }}
                  onPointerLeave={() => setToolTip(null)}
                  onFocus={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setToolTip({
                      label: t.label,
                      left: r.right + 9,
                      top: r.top + r.height / 2,
                    });
                  }}
                  onBlur={() => setToolTip(null)}
                  onClick={() => {
                    setToolTip(null);
                    a.run(() => a.choose(t.id));
                  }}
                >
                  <ToolIcon id={t.id} />
                </button>
              ))}
            </div>
            <Wells a={a} />
          </aside>
        )}
        <main class="canvas-area">
          <div class="paper checker" />
          <canvas
            class="viewport"
            ref={(el) => {
              if (el) a.canvas = el;
            }}
            tabIndex={0}
            aria-label={
              a.doc.name +
              ", " +
              a.state.width +
              " by " +
              a.state.height +
              " pixels"
            }
            onPointerDown={a.pointerDown}
            onPointerMove={a.pointerMove}
            onPointerUp={a.pointerUp}
            onPointerCancel={(e) => {
              if (e.pointerId === a.drag?.id) {
                a.drag = undefined;
                a.update();
              }
            }}
            onPointerLeave={() => {
              a.hover = undefined;
              a.status.textContent = "";
              a.draw();
            }}
            onContextMenu={(e) => e.preventDefault()}
          />
          {a.text && <TextDraft />}
          {(a.showLayers || a.showHistory || a.showColors) && (
            <Panels key={a.panelVersion} a={a} />
          )}
        </main>
      </div>
      {toolTip && (
        <div
          class="tool-tooltip"
          role="tooltip"
          style={{
            left: toolTip.left,
            top: toolTip.top,
            transform: "translateY(-50%)",
          }}
        >
          {toolTip.label}
        </div>
      )}
      <Status />
      {[false, true].map((layer) => (
        <input
          hidden
          multiple
          type="file"
          id={layer ? "layer-file" : "image-file"}
          accept={"image/*,.bmp,.tga" + (layer ? "" : ",.rasterproj,.json")}
          onChange={(e) => {
            void a.open(Array.from(e.currentTarget.files ?? []), layer);
            e.currentTarget.value = "";
          }}
        />
      ))}
      {(a.modal || a.error) && <Dialogs key={a.modal ?? "notice"} a={a} />}
    </div>
  );
}
render(<App />, document.getElementById("app")!);
