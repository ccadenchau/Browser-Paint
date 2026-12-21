import { useEffect, useRef, useState } from "preact/hooks";
import {
  faEye,
  faEyeSlash,
  faPlus,
  faTrashCan,
  faClone,
  faArrowUp,
  faArrowDown,
  faLayerGroup,
  faClockRotateLeft,
  faPalette,
  faChevronDown,
  faChevronRight,
  faPen,
  faArrowRightArrowLeft,
  faDownLong,
  faGripVertical,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import { blends, drawLayer, type Layer } from "../core/raster";
import type { Workspace } from "./workspace";
import { commands, invoke } from "./commands";
import { Select } from "./select";

export function Icon({ icon }: { icon: IconDefinition }) {
  const [width, height, , , path] = icon.icon;
  return (
    <svg
      class="icon"
      viewBox={"0 0 " + width + " " + height}
      aria-hidden="true"
    >
      {(Array.isArray(path) ? path : [path]).map((p) => (
        <path d={p} />
      ))}
    </svg>
  );
}
type Props = { a: Workspace };
function Title({
  a,
  label,
  icon,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onClick,
}: {
  a: Workspace;
  label: "Colors" | "Layers" | "History";
  icon: IconDefinition;
  onPointerDown?: (e: PointerEvent) => void;
  onPointerMove?: (e: PointerEvent) => void;
  onPointerUp?: (e: PointerEvent) => void;
  onPointerCancel?: () => void;
  onClick?: () => boolean;
}) {
  const prop = ("show" + label) as "showColors" | "showLayers" | "showHistory";
  return (
    <button
      class="panel-title"
      title={"Drag " + label + " to a corner"}
      aria-expanded={a[prop]}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={() => {
        if (onClick?.()) return;
        a[prop] = !a[prop];
        a.update();
      }}
    >
      <Icon icon={icon} />
      {label}
      <span class="panel-grip" aria-hidden="true">
        <Icon icon={faGripVertical} />
      </span>
      <Icon icon={a[prop] ? faChevronDown : faChevronRight} />
    </button>
  );
}
function thumbnail(canvas: HTMLCanvasElement, l: Layer, a: Workspace) {
  const ctx = canvas.getContext("2d")!,
    { width, height } = a.state,
    s = Math.min(canvas.width / width, canvas.height / height);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(
    (canvas.width - width * s) / 2,
    (canvas.height - height * s) / 2,
  );
  ctx.scale(s, s);
  drawLayer(ctx, l);
  ctx.restore();
}
function Row({ a, l, index }: { a: Workspace; l: Layer; index: number }) {
  const ref = useRef<HTMLCanvasElement>(null),
    [over, setOver] = useState(false);
  useEffect(() => {
    thumbnail(ref.current!, l, a);
  }, [l.tiles, a.state.width, a.state.height]);
  const select = () => {
    a.finish();
    a.doc.activate(l.id);
    a.update();
  };
  const rename = () => {
    select();
    a.show("Rename layer");
  };
  return (
    <div
      class={
        "layer-row " +
        (a.doc.active === l ? "active " : "") +
        (over ? "over" : "")
      }
      draggable
      onDragStart={(e) => {
        e.dataTransfer!.setData("application/x-bpaint-layer", l.id);
        e.dataTransfer!.effectAllowed = "move";
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        const id = e.dataTransfer?.getData("application/x-bpaint-layer");
        if (!id) return;
        e.preventDefault();
        a.finish();
        a.doc.reorder(
          a.state.layers.findIndex((t) => t.id === id),
          index,
        );
        a.update();
      }}
    >
      <button
        title="Toggle visibility"
        aria-label={"Toggle visibility of " + l.name}
        aria-pressed={l.visible}
        onClick={() => {
          a.finish();
          a.doc.setLayer(l.id, { visible: !l.visible });
          a.update();
        }}
      >
        <Icon icon={l.visible ? faEye : faEyeSlash} />
      </button>
      <button
        class="layer-select"
        onClick={select}
        onDblClick={rename}
        aria-pressed={a.doc.active === l}
      >
        <canvas class="layer-thumb checker" ref={ref} width={88} height={64} />
        <span class="layer-name">{l.name}</span>
      </button>
      <button title="Rename layer" onClick={rename}>
        <Icon icon={faPen} />
      </button>
    </div>
  );
}
function Layers({ a }: Props) {
  const d = a.doc,
    l = d.active;
  const [opacity, setOpacity] = useState<number | null>(null);
  const actions = commands(a).Layers;
  const buttons = [
    ["Add layer", faPlus],
    ["Duplicate layer", faClone],
    ["Merge layer down", faDownLong],
    ["Move layer up", faArrowUp],
    ["Move layer down", faArrowDown],
    ["Delete layer", faTrashCan],
  ] as const;
  return (
    <>
      <div class="layer-props">
        <Select
          label="Blend mode"
          value={l.blend}
          options={Object.entries(blends).map(([value, label]) => ({
            value,
            label,
          }))}
          onChange={(value) => {
            a.finish();
            d.setLayer(l.id, {
              blend: value as Layer["blend"],
            });
            a.update();
          }}
        />
        <label>
          Opacity{" "}
          <input
            aria-label="Layer opacity"
            type="range"
            min="0"
            max="100"
            value={opacity ?? Math.round(l.opacity * 100)}
            onInput={(e) => {
              const n = e.currentTarget.valueAsNumber;
              setOpacity(n);
              a.preview = { ...l, opacity: n / 100 };
              a.draw();
            }}
            onChange={(e) => {
              a.finish();
              a.preview = undefined;
              setOpacity(null);
              d.setLayer(l.id, {
                opacity: e.currentTarget.valueAsNumber / 100,
              });
              a.update();
            }}
          />
          <output>{opacity ?? Math.round(l.opacity * 100)}%</output>
        </label>
      </div>
      <div class="layer-list">
        {d.state.layers
          .map((layer, i) => <Row key={layer.id} a={a} l={layer} index={i} />)
          .reverse()}
      </div>
      <div class="layer-toolbar">
        {buttons.map(([label, icon]) => {
          const c = actions.find((cmd) => cmd.label === label)!;
          return (
            <button
              title={label}
              aria-label={label}
              disabled={c.disabled}
              onClick={() => invoke(a, c)}
            >
              <Icon icon={icon} />
            </button>
          );
        })}
      </div>
    </>
  );
}
function History({ a }: Props) {
  const d = a.doc,
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = ref.current,
      item = list?.querySelector<HTMLElement>(".current");
    if (list && item)
      list.scrollTop = item.offsetTop - list.clientHeight + item.offsetHeight;
  }, [d, d.cursor]);
  return (
    <div class="history-list" ref={ref}>
      {[d.baseLabel, ...d.history.map((e) => e.label)].map((name, i) => (
        <button
          class={i === d.cursor ? "current" : i > d.cursor ? "future" : ""}
          onClick={() => {
            a.cancel();
            const old = d.state;
            d.jump(i);
            if (old.width !== d.state.width || old.height !== d.state.height)
              a.fit();
            a.update();
          }}
        >
          <span>{i === d.cursor ? "●" : i}</span>
          {name}
        </button>
      ))}
    </div>
  );
}
export const hex = (values: number[]) =>
  "#" + values.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
function hsv(h: number, s: number, v: number) {
  return hex(
    [5, 3, 1].map((n) => {
      const k = (n + h / 60) % 6;
      return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
    }),
  );
}
export const defaultPalette = Array.from({ length: 96 }, (_, i) => {
  const row = Math.floor(i / 16),
    col = i % 16;
  return row === 0
    ? hex([col * 17, col * 17, col * 17])
    : hsv(
        col * 22.5,
        [0, 0.35, 0.7, 1, 1, 1][row],
        [0, 1, 1, 1, 0.72, 0.45][row],
      );
});
export function Wells({ a }: Props) {
  return (
    <div class="wells">
      {(["primary", "secondary"] as const).map((key) => (
        <button
          title={key === "primary" ? "Primary color" : "Secondary color"}
          class={key + " checker"}
          aria-pressed={key === a.target}
          onClick={() => {
            a.target = key;
            a.showColors = true;
            a.update();
          }}
        >
          <span
            style={{
              background: a.opt[key].hex,
              opacity: a.opt[key].alpha / 100,
            }}
          />
        </button>
      ))}
      <button title="Swap colors (X)" onClick={a.swap}>
        <Icon icon={faArrowRightArrowLeft} />
      </button>
      <button
        title="Reset colors (Shift+D)"
        onClick={() => {
          a.opt.primary = { hex: "#000000", alpha: 100 };
          a.opt.secondary = { hex: "#ffffff", alpha: 100 };
          a.update();
        }}
      >
        ◩
      </button>
    </div>
  );
}
function Colors({ a }: Props) {
  const [model, setModel] = useState("RGB"),
    [draft, setDraft] = useState<string | null>(null);
  const hue = useRef(0),
    sat = useRef(0),
    ink = a.ink;
  const rgb = [1, 3, 5].map((i) => parseInt(ink.hex.slice(i, i + 2), 16)),
    [r, g, b] = rgb,
    v = Math.max(...rgb),
    delta = v - Math.min(...rgb);
  if (delta)
    hue.current =
      ((r === v
        ? (g - b) / delta
        : g === v
          ? (b - r) / delta + 2
          : (r - g) / delta + 4) *
        60 +
        360) %
      360;
  if (v) sat.current = delta / v;
  const h = hue.current,
    s = sat.current;
  const set = (value: string) => {
    ink.hex = value;
    a.update();
  };
  const wheel = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const box = el.getBoundingClientRect(),
      x = (e.clientX - box.left) / box.width - 0.5,
      y = (e.clientY - box.top) / box.height - 0.5;
    const angle = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
    set(
      hsv(
        e.shiftKey ? Math.round(angle / 15) * 15 : angle,
        e.ctrlKey || e.metaKey ? s : Math.min(1, 2 * Math.hypot(x, y)),
        1,
      ),
    );
  };
  const values = model === "RGB" ? rgb : [h, s * 100, v / 2.55];
  const channels = (index: number, value: number) => {
    const arr = [...values];
    arr[index] = value;
    if (model === "RGB") return hex(arr);
    return hsv(arr[0], arr[1] / 100, arr[2] / 100);
  };
  return (
    <div class="colors">
      <div class="color-top">
        <div class="color-targets" role="group" aria-label="Color to edit">
          {(["primary", "secondary"] as const).map((key) => (
            <button
              class={"color-target " + key + " checker"}
              title={key === "primary" ? "Primary color" : "Secondary color"}
              aria-label={
                key === "primary"
                  ? "Edit primary color"
                  : "Edit secondary color"
              }
              aria-pressed={a.target === key}
              onClick={() => {
                a.target = key;
                a.update();
              }}
            >
              <span
                style={{
                  background: a.opt[key].hex,
                  opacity: a.opt[key].alpha / 100,
                }}
              />
            </button>
          ))}
        </div>
        <label>
          Hex{" "}
          <input
            aria-label="Hex color"
            value={draft ?? ink.hex.toUpperCase()}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => setDraft(null)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onInput={(e) => {
              const str = e.currentTarget.value;
              setDraft(str);
              if (/^#?[0-9a-f]{6}$/i.test(str)) set("#" + str.slice(-6));
            }}
          />
        </label>
        <button
          title="Manage palettes"
          aria-label="Manage palettes"
          onClick={() => a.show("Palettes")}
        >
          <Icon icon={faPalette} />
        </button>
      </div>
      <div class="color-body">
        <div
          class="color-wheel"
          title="Hue and saturation"
          onPointerDown={wheel}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) wheel(e);
          }}
        >
          <span
            style={{
              left: 50 + 48 * s * Math.sin((h * Math.PI) / 180) + "%",
              top: 50 - 48 * s * Math.cos((h * Math.PI) / 180) + "%",
            }}
          />
        </div>
        <div class="channels">
          <div class="models">
            {["RGB", "HSV"].map((m) => (
              <button aria-pressed={m === model} onClick={() => setModel(m)}>
                {m}
              </button>
            ))}
          </div>
          {[...model, "α"].map((label, i) => {
            const max =
                i === 3 ? 100 : model === "RGB" ? 255 : i === 0 ? 360 : 100,
              n = i === 3 ? ink.alpha : Math.round(values[i]);
            const track =
              i === 3
                ? "transparent," + ink.hex
                : model === "HSV" && !i
                  ? "red,yellow,lime,cyan,blue,magenta,red"
                  : channels(i, 0) + "," + channels(i, max);
            const change = (value: number) => {
              if (isNaN(value)) return;
              value = Math.max(0, Math.min(max, value));
              if (i === 3) {
                ink.alpha = value;
                a.update();
                return;
              }
              if (model === "HSV") {
                if (!i) hue.current = value;
                if (i === 1) sat.current = value / 100;
              }
              set(channels(i, value));
            };
            return (
              <label class="channel">
                <span>{label}</span>
                <input
                  aria-label={i === 3 ? "Color alpha" : label + " channel"}
                  type="range"
                  min="0"
                  max={max}
                  value={n}
                  style={{
                    "--range-track": "linear-gradient(90deg," + track + ")",
                  }}
                  onInput={(e) => change(e.currentTarget.valueAsNumber)}
                />
                <input
                  aria-label={i === 3 ? "Alpha value" : label + " value"}
                  type="number"
                  min="0"
                  max={max}
                  value={n}
                  onChange={(e) => {
                    change(e.currentTarget.valueAsNumber);
                    e.currentTarget.value = String(
                      Math.min(
                        max,
                        Math.max(0, e.currentTarget.valueAsNumber || 0),
                      ),
                    );
                  }}
                />
              </label>
            );
          })}
        </div>
      </div>
      <div class="palette">
        {(
          a.palettes.items[a.palettes.active - 1]?.colors ?? defaultPalette
        ).map((c) => (
          <button
            style={{ background: c }}
            title={c.toUpperCase()}
            onClick={() => set(c)}
            onContextMenu={(e) => {
              e.preventDefault();
              a.opt.secondary.hex = c;
              a.update();
            }}
          />
        ))}
      </div>
    </div>
  );
}
export function Panels({ a }: Props) {
  type Name = "Colors" | "Layers" | "History";
  type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
  const names: Name[] = ["Colors", "Layers", "History"];
  const corners: Corner[] = [
    "top-left",
    "top-right",
    "bottom-left",
    "bottom-right",
  ];
  const [locations, setLocations] = useState<Record<Name, Corner>>(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("bpaint-floating-panels-v2") || "{}",
      );
      const defaults: Record<Name, Corner> = {
        Colors: "bottom-left",
        Layers: "bottom-right",
        History: "top-right",
      };
      return Object.fromEntries(
        names.map((name) => [
          name,
          corners.includes(saved[name]) ? saved[name] : defaults[name],
        ]),
      ) as Record<Name, Corner>;
    } catch {
      return {
        Colors: "bottom-left",
        Layers: "bottom-right",
        History: "top-right",
      };
    }
  });
  const drag = useRef<{
    name: Name;
    id: number;
    x: number;
    y: number;
    dx: number;
    dy: number;
    left: number;
    top: number;
    width: number;
    moved: boolean;
  } | null>(null);
  const [offset, setOffset] = useState<{
    name: Name;
    left: number;
    top: number;
    width: number;
    corner: Corner;
  } | null>(null);
  const suppressClick = useRef(false);
  const cornerAt = (e: PointerEvent): Corner => {
    const rect = (e.currentTarget as HTMLElement)
      .closest(".canvas-area")!
      .getBoundingClientRect();
    return `${e.clientY < rect.top + rect.height / 2 ? "top" : "bottom"}-${e.clientX < rect.left + rect.width / 2 ? "left" : "right"}` as Corner;
  };
  const titleEvents = (name: Name) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const panel = (e.currentTarget as HTMLElement).closest("section")!;
      const box = panel.getBoundingClientRect();
      drag.current = {
        name,
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        dx: 0,
        dy: 0,
        left: box.left,
        top: box.top,
        width: box.width,
        moved: false,
      };
    },
    onPointerMove: (e: PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId || d.name !== name) return;
      d.dx = e.clientX - d.x;
      d.dy = e.clientY - d.y;
      if (Math.hypot(d.dx, d.dy) > 5) d.moved = true;
      if (d.moved)
        setOffset({
          name,
          left: d.left + d.dx,
          top: d.top + d.dy,
          width: d.width,
          corner: cornerAt(e),
        });
    },
    onPointerUp: (e: PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId || d.name !== name) return;
      drag.current = null;
      setOffset(null);
      if (!d.moved) return;
      suppressClick.current = true;
      const corner = cornerAt(e);
      const next = { ...locations, [name]: corner };
      setLocations(next);
      try {
        localStorage.setItem("bpaint-floating-panels-v2", JSON.stringify(next));
      } catch {
        /* storage can be unavailable */
      }
    },
    onPointerCancel: () => {
      drag.current = null;
      setOffset(null);
    },
    onClick: () => {
      const suppressed = suppressClick.current;
      suppressClick.current = false;
      return suppressed;
    },
  });
  const panel = (name: Name) => {
    const props = { a, label: name, ...titleEvents(name) };
    const style =
      offset?.name === name
        ? {
            position: "fixed" as const,
            left: offset.left,
            top: offset.top,
            width: offset.width,
            zIndex: 10,
          }
        : undefined;
    return name === "Colors" ? (
      <section class="color-panel" style={style} key={name}>
        <Title {...props} icon={faPalette} />
        {a.showColors && <Colors a={a} />}
      </section>
    ) : name === "Layers" ? (
      <section
        class={"layer-panel " + (a.showLayers ? "open" : "")}
        style={style}
        key={name}
      >
        <Title {...props} icon={faLayerGroup} />
        {a.showLayers && <Layers a={a} key={a.doc.active.id} />}
      </section>
    ) : (
      <section
        class={"history-panel " + (a.showHistory ? "open" : "")}
        style={style}
        key={name}
      >
        <Title {...props} icon={faClockRotateLeft} />
        {a.showHistory && <History a={a} />}
      </section>
    );
  };
  return (
    <aside class="panels floating-panels" aria-label="Editor panels">
      {corners.map((corner) => (
        <div
          class={
            "panel-dock " +
            corner +
            (offset?.corner === corner ? " target" : "")
          }
          data-corner={corner}
        >
          {names.filter((name) => locations[name] === corner).map(panel)}
        </div>
      ))}
    </aside>
  );
}
