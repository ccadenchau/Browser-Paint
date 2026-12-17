import { useEffect, useRef, useState } from "preact/hooks";
import { filters } from "../core/filters";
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
    [ready, result] = useState<Patch | null>(null);
  const invalid = kind === "Levels" && values[0] >= values[1];
  useEffect(() => {
    if (invalid) return;
    const b = a.doc.bounds,
      layer = a.doc.active;
    if (b.width * b.height > 12_000_000) {
      a.notify(
        "Filters support up to 12 megapixels. Select a smaller area to continue.",
      );
      a.modal = null;
      return;
    }
    let worker: Worker | undefined;
    const timer = setTimeout(() => {
      worker = new Worker(
        new URL("../core/filter.worker.ts", import.meta.url),
        { type: "module" },
      );
      worker.onmessage = ({ data }) => {
        const patch = new Patch(layer);
        patch.write(b, data, a.state.selection);
        result(patch);
        worker?.terminate();
      };
      worker.onerror = () => {
        a.dismiss();
        a.notify("Could not calculate this preview.");
      };
      const image = readRegion(layer, b);
      worker.postMessage(
        { image, values, kind, mask: a.state.selection?.bits },
        [image.data.buffer],
      );
    }, 60);
    return () => {
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [values]);
  useEffect(() => {
    a.preview = preview ? ready?.layer : undefined;
    a.draw();
    return () => {
      a.preview = undefined;
      a.draw();
    };
  }, [ready, preview]);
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
      {kind === "Curves" && (
        <svg class="curve-plot" viewBox="0 0 256 256" aria-label="Tone curve">
          <path
            stroke="#ccd7e4"
            fill="none"
            d="M0 0H256V256H0Z M64 0V256 M128 0V256 M192 0V256 M0 64H256 M0 128H256 M0 192H256 M0 255L255 0"
          />
          <polyline
            fill="none"
            stroke="#196bd5"
            stroke-width="3"
            points={
              "0,255 " +
              values.map((v, i) => (i + 1) * 64 + "," + (255 - v)).join(" ") +
              " 255,0"
            }
          />
          {values.map((v, i) => (
            <circle cx={(i + 1) * 64} cy={255 - v} r="6" fill="#196bd5" />
          ))}
        </svg>
      )}
      {params.map(([name, min, max], i) => (
        <label class="filter-slider">
          {name}
          <input
            type="range"
            min={min}
            max={max}
            value={values[i]}
            onInput={(e) => {
              const n = e.currentTarget.valueAsNumber;
              result(null);
              set(values.map((v, k) => (k === i ? n : v)));
            }}
          />
          <output>{values[i]}</output>
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={preview}
          onChange={() => toggle(!preview)}
        />{" "}
        Preview
      </label>
      <p>
        {invalid
          ? "White point must exceed black point."
          : ready
            ? (a.state.selection ? "Selected pixels on " : "Active layer · ") +
              a.doc.active.name
            : "Preparing preview…"}
      </p>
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
              ]}
            />
          </label>
          {format !== "png" && (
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
            {a.state.width} × {a.state.height} px ·{" "}
            {format === "jpeg"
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
    return () => d.close();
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
      <div class="dialog-content">
        <header
          class="dialog-titlebar"
          onPointerDown={(e) => {
            if (e.button !== 0 || (e.target as HTMLElement).closest("button"))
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
          onPointerCancel={() => (drag.current = null)}
        >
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
