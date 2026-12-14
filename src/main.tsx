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
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import { Workspace } from "./app/workspace";
import { commands, invoke, shortcuts, type Menus } from "./app/commands";
import { tools, ToolIcon } from "./app/icons";
import { itemIcon, menuAccent, menuColor } from "./app/menu-icons";
import { Icon, Panels, Wells } from "./app/panels";
import { Dialogs } from "./app/dialogs";
import { css, font } from "./core/drawing";
import "./styles.css";

const a = new Workspace();
function MenuArtwork({
  icon,
  section,
  label,
}: {
  icon: IconDefinition;
  section: string;
  label: string;
}) {
  const [width, height, , , path] = icon.icon;
  const paths = Array.isArray(path) ? path : [path];
  const id = "menu-art-" + section + "-" + label.replace(/[^a-z0-9]/gi, "-");
  const base = menuColor(section);
  return (
    <svg
      class="menu-artwork"
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color={menuAccent(section)} />
          <stop offset=".55" stop-color={base} />
          <stop offset="1" stop-color={menuAccent(section)} />
        </linearGradient>
        <clipPath id={id + "-clip"}>
          {paths.map((d) => (
            <path d={d} />
          ))}
        </clipPath>
      </defs>
      {paths.map((d) => (
        <path
          d={d}
          fill={`url(#${id})`}
          stroke="#344b5d"
          stroke-width={width * 0.025}
          paint-order="stroke"
        />
      ))}
      <rect
        width={width}
        height={height * 0.36}
        fill="#fff"
        opacity=".2"
        clip-path={`url(#${id}-clip)`}
      />
    </svg>
  );
}
function Menu({ menus }: { menus: Menus }) {
  return (
    <nav aria-label="Main menu">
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
                    e.currentTarget.querySelectorAll<HTMLButtonElement>(
                      "button:enabled",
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
              {menus[name].map((item) => (
                <button
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => invoke(a, item)}
                >
                  <span class="menu-item-icon">
                    <MenuArtwork
                      icon={itemIcon(name, item.label)}
                      section={name}
                      label={item.label}
                    />
                  </span>
                  <span class="menu-check">{item.checked ? "✓" : ""}</span>
                  {item.label}
                  <kbd>{item.key}</kbd>
                </button>
              ))}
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
function Options() {
  const o = a.opt,
    t = a.tool;
  const pick = (
    label: string,
    value: string,
    items: string[],
    action: (v: string) => void,
  ) => (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          action(e.currentTarget.value);
          e.currentTarget.blur();
          a.update();
        }}
      >
        {items.map((v) => (
          <option>{v}</option>
        ))}
      </select>
    </label>
  );
  const slide = (
    label: string,
    n: number,
    max: number,
    change: (v: number) => void,
    min = 0,
  ) => (
    <label>
      {label}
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
      <input
        type="number"
        aria-label={label + " value"}
        min={min}
        max={max}
        value={n}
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
      {min ? "px" : "%"}
    </label>
  );
  const choices = (
    label: string,
    items: string[],
    k: "shape" | "style" | "gradient" | "font" | "line" | "dash",
  ) => pick(label, o[k], items, (v) => (o[k] = v));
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
        <span>Drag to position the pasted image</span>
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
            slide("Tolerance", o.tolerance, 100, (v) => (o.tolerance = v))}
          {["wand", "bucket"].includes(t) &&
            pick(
              "Area",
              o.global ? "Global" : "Contiguous",
              ["Contiguous", "Global"],
              (v) => (o.global = v === "Global"),
            )}
          {t === "gradient" &&
            choices("Type", ["Linear", "Radial", "Conical"], "gradient")}
          {t === "shapes" && (
            <>
              {choices(
                "Shape",
                [
                  "Rectangle",
                  "Rounded rectangle",
                  "Ellipse",
                  "Triangle",
                  "Diamond",
                  "Pentagon",
                  "Hexagon",
                  "Star",
                ],
                "shape",
              )}
              {choices("Style", ["Outline", "Fill", "Both"], "style")}
            </>
          )}
          {t === "line" && choices("Type", ["Straight", "Curve"], "line")}
          {["line", "shapes"].includes(t) &&
            choices("Stroke", ["Solid", "Dashed", "Dotted"], "dash")}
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
              {slide("Size", o.fontSize, 500, (v) => (o.fontSize = v), 1)}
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
          ) && slide("Size", o.size, 500, (v) => (o.size = v), 1)}
          {["brush", "clone", "eraser"].includes(t) &&
            slide("Hardness", o.hardness, 100, (v) => (o.hardness = v))}
          {(a.stroke || ["line", "shapes", "text", "bucket"].includes(t)) &&
            slide(
              "Opacity",
              o.primary.alpha,
              100,
              (v) => (o.primary.alpha = v),
            )}
          {t === "eyedropper" &&
            pick(
              "Sample",
              o.merged ? "All layers" : "Active layer",
              ["All layers", "Active layer"],
              (v) => (o.merged = v === "All layers"),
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
          lineHeight: "1.25",
          width,
          height: lines.length * o.fontSize * 1.25 + 2,
          color: css(t.reverse ? o.secondary : o.primary),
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
      ? "Drag the handles to bend the curve · Enter to finish"
      : "Shift snaps to 15° increments",
    gradient: a.gradient
      ? "Drag either dot to adjust the gradient · Enter to finish"
      : "Drag to set the gradient · Shift snaps to 15° increments",
    shapes: "Shift constrains proportions · Alt draws an ellipse",
    text: "Shift+Enter for a new line · Enter to finish",
    zoom: "Click to zoom in · Right-click to zoom out",
    lasso: "Drag around the area to select",
    movePixels:
      "Drag to move · Drag corners to scale · Shift locks proportions",
    eyedropper: "Click for primary · Right-click for secondary",
    wand: "Shift selects matching colors everywhere",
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
          Selection {s.width} × {s.height}
        </span>
      )}
      <span>
        {a.paper.width} × {a.paper.height} px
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
          {(a.showLayers || a.showHistory || a.showColors) && <Panels a={a} />}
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
          accept={"image/*" + (layer ? "" : ",.rasterproj,.json")}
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
