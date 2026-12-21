import { LibraryDialog, Preview } from "./extras";
import { shadowRegion } from "../core/shadow";
import { Angle, Position, TonePlot, histogramPath } from "./filter-controls";
import { PaletteDialog } from "./palettes";
import { defaultPalette } from "./panels";
import { useLayoutEffect, useEffect, useRef, useState } from "preact/hooks";
import { alignments, filters } from "../core/filters";
import { Patch, readRegion } from "../core/raster";
import { tools } from "./icons";
import { Select } from "./select";
import type { Workspace } from "./workspace";
type Props = { a: Workspace };
function Size({ a }: Props) {
  const create = a.modal === "New image",
    resize = a.modal === "Resize image";
  const [w, setW] = useState(create ? 1200 : a.state.width),
    [h, setH] = useState(create ? 800 : a.state.height);
  const [locked, lock] = useState(resize),
    [white, setWhite] = useState(true),
    [smooth, setSmooth] = useState(true),
    [anchor, setAnchor] = useState(4);
  const touched = useRef(false),
    ratio = a.state.width / a.state.height;
  useEffect(() => {
    if (!create) return;
    let live = true;
    a.clipboardImage().then((c) => {
      if (c && live && !touched.current) {
        setW(c.width);
        setH(c.height);
      }
    });
    return () => {
      live = false;
    };
  }, []);
  const submit = () => {
    if (create) a.create(w, h, white);
    else {
      a.doc.resize(
        w,
        h,
        resize ? (smooth ? "smooth" : "nearest") : "canvas",
        (anchor % 3) / 2,
        Math.floor(anchor / 3) / 2,
      );
      a.fit();
      a.dismiss();
    }
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        a.run(submit);
      }}
    >
      <div class="dimensions">
        <label>
          Width (px)
          <input
            id={create ? "new-width" : "resize-width"}
            type="number"
            required
            min="1"
            max="12000"
            value={w || ""}
            onInput={(e) => {
              touched.current = true;
              const n = Number(e.currentTarget.value);
              setW(n);
              if (locked) setH(Math.max(1, Math.round(n / ratio)));
            }}
          />
        </label>
        <label>
          Height (px)
          <input
            id={create ? "new-height" : "resize-height"}
            type="number"
            required
            min="1"
            max="12000"
            value={h || ""}
            onInput={(e) => {
              touched.current = true;
              const n = Number(e.currentTarget.value);
              setH(n);
              if (locked) setW(Math.max(1, Math.round(n * ratio)));
            }}
          />
        </label>
      </div>
      {create ? (
        <label>
          Background
          <Select
            label="Background"
            value={white ? "white" : "transparent"}
            onChange={(value) => setWhite(value === "white")}
            options={[
              { value: "white", label: "White" },
              { value: "transparent", label: "Transparent" },
            ]}
          />
        </label>
      ) : resize ? (
        <>
          <label>
            <input
              type="checkbox"
              checked={locked}
              onChange={() => {
                if (!locked) setH(Math.max(1, Math.round(w / ratio)));
                lock(!locked);
              }}
            />{" "}
            Maintain aspect ratio
          </label>
          <label>
            Resampling
            <Select
              label="Resampling"
              value={smooth ? "smooth" : "nearest"}
              onChange={(value) => setSmooth(value === "smooth")}
              options={[
                { value: "smooth", label: "Smooth" },
                { value: "nearest", label: "Nearest neighbor" },
              ]}
            />
          </label>
        </>
      ) : (
        <>
          <p>
            Choose where to anchor the image. New space is transparent. Pixels
            beyond the canvas will be clipped.
          </p>
          <div class="anchors">
            {[
              "Top left",
              "Top",
              "Top right",
              "Left",
              "Center",
              "Right",
              "Bottom left",
              "Bottom",
              "Bottom right",
            ].map((name, i) => (
              <button
                type="button"
                title={name}
                aria-pressed={i === anchor}
                onClick={() => setAnchor(i)}
              >
                {i === anchor ? "●" : "·"}
              </button>
            ))}
          </div>
        </>
      )}
      <Actions a={a} label={create ? "Create image" : "Resize"} />
    </form>
  );
}
function Actions({
  a,
  label = "Apply",
  disabled = false,
}: Props & { label?: string; disabled?: boolean }) {
  return (
    <footer>
      <button type="button" onClick={a.dismiss}>
        Cancel
      </button>
      <button disabled={disabled} type="submit" class="primary-action">
        {label}
      </button>
    </footer>
  );
}
function FilterDialog({ a }: Props) {
  const kind = a.filter,
    params = filters[kind];
  const [values, set] = useState(
      a.lastFilter?.kind === kind
        ? a.lastFilter.values
        : params.map((p) => p[3]),
    ),
    [preview, toggle] = useState(true),
    [frame, result] = useState<{ patch: Patch; values: number[] } | null>(null);
  const [histogram, setHistogram] = useState("");
  const angle = params.findIndex(([name]) => name === "Angle"),
    position = params.findIndex(
      ([name]) => name === "Center X (%)" || name === "Offset X",
    );
  const invalid = kind === "Levels" && values[0] >= values[1];
  const ready = !invalid && frame?.values === values ? frame.patch : null;
  const request = useRef<(values: number[]) => void>(() => {});
  useLayoutEffect(() => {
    const layer = a.doc.active,
      selection = a.state.selection;
    const { bounds: b, mask } =
      kind === "Drop shadow"
        ? shadowRegion(a.doc.bounds, a.state, selection)
        : { bounds: a.doc.bounds, mask: selection?.bits };
    if (b.width * b.height > 12_000_000) {
      a.notify(
        "Filters support up to 12 megapixels. Select a smaller area to continue.",
      );
      a.dismiss();
      return;
    }
    const worker = new Worker(
      new URL("../core/filter.worker.ts", import.meta.url),
      { type: "module" },
    );
    const original = readRegion(layer, b);
    if (kind === "Curves" || kind === "Levels")
      setHistogram(histogramPath(original, selection?.bits));
    let first = true;
    // Keep one render in flight and coalesce input to the latest pending settings.
    let busy = false,
      pending: number[] | undefined;
    request.current = (settings) => {
      if (busy) {
        pending = settings;
        return;
      }
      busy = true;
      worker.onmessage = ({ data }) => {
        if (!pending) {
          const patch = new Patch(layer);
          patch.write(b, data, kind === "Drop shadow" ? null : selection);
          result({ patch, values: settings });
        }
        busy = false;
        if (pending) {
          const next = pending;
          pending = undefined;
          request.current(next);
        }
      };
      if (first) {
        worker.postMessage(
          {
            image: original,
            values: settings,
            kind,
            mask,
            preview: true,
          },
          [original.data.buffer],
        );
        first = false;
      } else worker.postMessage({ values: settings, kind, preview: true });
    };
    worker.onerror = () => {
      a.dismiss();
      a.notify("Could not calculate this preview.");
    };
    return () => {
      worker.terminate();
      a.preview = undefined;
      a.draw();
    };
  }, [kind]);
  useLayoutEffect(() => {
    if (!invalid) request.current(values);
  }, [values]);
  useLayoutEffect(() => {
    a.preview = preview ? frame?.patch.layer : undefined;
    a.draw();
  }, [frame, preview]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) {
          a.doc.apply(ready, kind);
          a.lastFilter = { kind, values };
          a.dismiss();
        }
      }}
    >
      {(kind === "Curves" || kind === "Levels") && (
        <TonePlot
          values={values}
          set={set}
          levels={kind === "Levels"}
          histogram={histogram}
        />
      )}
      {(angle >= 0 || position >= 0) && (
        <div class="filter-pads">
          {angle >= 0 && (
            <Angle
              values={values}
              set={set}
              index={angle}
              min={params[angle][1]}
              max={params[angle][2]}
            />
          )}
          {position >= 0 && (
            <Position values={values} set={set} index={position} kind={kind} />
          )}
        </div>
      )}
      {kind === "Drop shadow" && (
        <p>
          {a.state.selection
            ? "The selection casts a shadow onto the surrounding layer."
            : "Use a transparent layer or a solid background. For photos, select the object first."}
        </p>
      )}
      {kind === "Alignment" ? (
        <label>
          Position
          <Select
            label="Position"
            value={String(values[0])}
            options={alignments.map((label, i) => ({
              label,
              value: String(i),
            }))}
            onChange={(v) => set([Number(v)])}
          />
        </label>
      ) : (
        kind !== "Curves" &&
        params.map(([name, min, max], i) => (
          <div class="filter-slider">
            <label for={"filter-" + i}>{name}</label>
            <input
              id={"filter-" + i}
              type="range"
              min={min}
              max={max}
              step={kind === "Exposure" || kind === "Straighten" ? 0.1 : 1}
              value={values[i]}
              onInput={(e) => {
                const n = e.currentTarget.valueAsNumber;

                set(values.map((v, k) => (k === i ? n : v)));
              }}
            />
            <input
              type="number"
              aria-label={name + " value"}
              min={min}
              max={max}
              step={kind === "Exposure" || kind === "Straighten" ? 0.1 : 1}
              value={values[i]}
              onInput={(e) => {
                const el = e.currentTarget;
                if (el.validity.valid && Number.isFinite(el.valueAsNumber))
                  set(values.map((v, k) => (i === k ? el.valueAsNumber : v)));
              }}
              onBlur={(e) => (e.currentTarget.value = String(values[i]))}
            />
          </div>
        ))
      )}
      {params.length > 0 && (
        <button
          class="filter-reset"
          type="button"
          onClick={() => set(params.map((p) => p[3]))}
        >
          Reset
        </button>
      )}
      <label>
        <input
          type="checkbox"
          checked={preview}
          onChange={() => toggle(!preview)}
        />{" "}
        Preview
      </label>
      {invalid && <p role="alert">White point must exceed black point.</p>}
      <Actions a={a} disabled={!ready} />
    </form>
  );
}
function Other({ a }: Props) {
  const [name, setName] = useState(
      a.modal === "Rename layer" ? a.doc.active.name : a.doc.name,
    ),
    [angle, setAngle] = useState(90),
    [format, setFormat] = useState("png"),
    [quality, setQuality] = useState(92);
  const submit = () => {
    if (a.modal === "Rename layer")
      a.doc.setLayer(a.doc.active.id, { name: name.trim() });
    if (a.modal === "Rotate selection") a.doc.rotateSelection(angle);
    if (a.modal === "Export image")
      a.run(() => a.export(format, quality / 100, name.trim()));
    a.dismiss();
  };
  switch (a.modal) {
    case "Paste size":
      return (
        <>
          <p>
            The image is larger than the canvas. Scale it down or expand the
            canvas to keep its original size.
          </p>
          <footer>
            <button onClick={a.dismiss}>Cancel</button>
            <button onClick={() => a.run(() => a.fitPaste(false))}>
              Fit to canvas
            </button>
            <button
              class="primary-action"
              onClick={() => a.run(() => a.fitPaste(true))}
            >
              Expand canvas
            </button>
          </footer>
        </>
      );
    case "Close image":
      return (
        <>
          <p>Save changes to {a.doc.name} before closing?</p>
          <footer>
            <button onClick={a.dismiss}>Cancel</button>
            <button
              onClick={() => {
                a.dismiss();
                a.close(true);
              }}
            >
              Discard
            </button>
            <button
              class="primary-action"
              onClick={() =>
                a.run(() => {
                  a.save();
                  a.dismiss();
                  a.close(true);
                })
              }
            >
              Save project
            </button>
          </footer>
        </>
      );
    case "Shortcuts":
      return (
        <>
          <p>
            Use Ctrl or ⌘ for menu shortcuts. Hold Space or the middle mouse
            button to pan. Use Ctrl or ⌘ and the wheel to zoom.
          </p>
          <div class="key-list">
            {[
              ...tools,
              { key: "Ctrl+F", label: "Repeat filter" },
              { key: "X", label: "Swap colors" },
              { key: "[ ]", label: "Brush size" },
              { key: "Esc", label: "Cancel draft" },
              { key: "Enter", label: "Finish draft" },
              { key: "Shift+D", label: "Reset colors" },
            ].map((t) => (
              <div>
                <kbd>{t.key}</kbd>
                {t.label}
              </div>
            ))}
          </div>
        </>
      );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        a.run(submit);
      }}
    >
      {a.modal === "Rotate selection" ? (
        <label>
          Clockwise angle (degrees)
          <input
            type="number"
            min="-360"
            max="360"
            step="any"
            required
            value={angle}
            onInput={(e) => setAngle(e.currentTarget.valueAsNumber)}
          />
        </label>
      ) : (
        <label>
          {a.modal === "Rename layer" ? "Layer name" : "File name"}
          <input
            type="text"
            required
            value={name}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </label>
      )}
      {a.modal === "Export image" && (
        <>
          <label>
            Format
            <Select
              label="Format"
              value={format}
              onChange={setFormat}
              options={[
                { value: "png", label: "PNG" },
                { value: "jpeg", label: "JPEG" },
                { value: "webp", label: "WebP" },
                { value: "bmp", label: "BMP" },
                { value: "tga", label: "TGA" },
              ]}
            />
          </label>
          {["jpeg", "webp"].includes(format) && (
            <label>
              Quality{" "}
              <input
                type="range"
                min="1"
                max="100"
                value={quality}
                onInput={(e) => setQuality(e.currentTarget.valueAsNumber)}
              />
              {quality}%
            </label>
          )}
          <p>
            <Preview state={a.state} format={format} quality={quality} />{" "}
            {a.state.width} × {a.state.height} px ·{" "}
            {["jpeg", "bmp"].includes(format)
              ? "Transparency will be filled with white."
              : "Preserves transparency."}
          </p>
        </>
      )}
      <Actions
        a={a}
        label={
          a.modal === "Export image"
            ? "Export"
            : a.modal === "Rename layer"
              ? "Save name"
              : "Rotate"
        }
        disabled={!name.trim() && a.modal !== "Rotate selection"}
      />
    </form>
  );
}
export function Dialogs({ a }: Props) {
  const ref = useRef<HTMLDialogElement>(null),
    title = a.modal === "Filter" ? a.filter : a.modal;
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const close = () => {
    if (a.modal && a.error) {
      a.error = "";
      a.update();
    } else a.dismiss();
  };
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    const input = d.querySelector<HTMLInputElement>(
      "input[type=text],input[type=number]",
    );
    input?.focus();
    input?.select();
    const clamp = () => {
      const { width, height } = d.getBoundingClientRect();
      setPosition(
        (pos) =>
          pos && {
            left: Math.max(0, Math.min(pos.left, innerWidth - width)),
            top: Math.max(0, Math.min(pos.top, innerHeight - height)),
          },
      );
    };
    const observer = new ResizeObserver(clamp);
    observer.observe(d);
    window.addEventListener("resize", clamp);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", clamp);
      d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      class={a.modal === "Filter" ? "filter-dialog" : ""}
      style={
        position
          ? {
              position: "fixed",
              inset: "auto",
              margin: 0,
              left: position.left,
              top: position.top,
            }
          : undefined
      }
      aria-label={title ?? "paint.net (browser)"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div
        class="dialog-content"
        onPointerDown={(e) => {
          if (
            e.button !== 0 ||
            (e.target as HTMLElement).closest(
              "button,input,select,textarea,label,a,.curve-plot,.angle-pad,.position-pad,[contenteditable]",
            )
          )
            return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          const rect = ref.current!.getBoundingClientRect();
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            left: rect.left,
            top: rect.top,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const rect = ref.current!.getBoundingClientRect();
          setPosition({
            left: Math.max(
              0,
              Math.min(innerWidth - rect.width, d.left + e.clientX - d.x),
            ),
            top: Math.max(
              0,
              Math.min(innerHeight - rect.height, d.top + e.clientY - d.y),
            ),
          });
        }}
        onPointerUp={(e) => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        }}
        onLostPointerCapture={(e) => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        }}
      >
        <header class="dialog-titlebar" title="Drag to move">
          <h2>{title ?? "paint.net (browser)"}</h2>
          <button aria-label="Close" onClick={close}>
            ×
          </button>
        </header>
        {a.error && <p role="alert">{a.error}</p>}
        {!a.modal ? (
          <footer>
            <button class="primary-action" onClick={close}>
              OK
            </button>
          </footer>
        ) : ["Settings", "Recover projects", "Open Recent"].includes(
            a.modal,
          ) ? (
          <LibraryDialog a={a} />
        ) : a.modal === "Palettes" ? (
          <PaletteDialog a={a} defaults={defaultPalette} />
        ) : a.modal === "Filter" ? (
          <FilterDialog a={a} />
        ) : ["New image", "Canvas size", "Resize image"].includes(a.modal) ? (
          <Size a={a} />
        ) : (
          <Other a={a} />
        )}
      </div>
    </dialog>
  );
}
