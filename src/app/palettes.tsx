import { useRef, useState } from "preact/hooks";
import { download } from "../core/files";
import type { Workspace } from "./workspace";
import { Select } from "./select";

type Palette = { name: string; colors: string[] };
type Library = { items: Palette[]; active: number };
const key = "bpaint-palettes-v1";
const validColor = /^#[0-9a-f]{6}$/i;
export function loadPalettes(): Library {
  try {
    const library = JSON.parse(localStorage.getItem(key) || "null");
    if (
      library &&
      Array.isArray(library.items) &&
      Number.isInteger(library.active) &&
      library.active >= 0 &&
      library.active <= library.items.length &&
      library.items.every(
        (p: Palette) =>
          typeof p.name === "string" &&
          Array.isArray(p.colors) &&
          p.colors.length > 0 &&
          p.colors.length <= 96 &&
          p.colors.every((c) => validColor.test(c)),
      )
    )
      return library;
  } catch {
    /* Use the built-in palette. */
  }
  return { items: [], active: 0 };
}

export function PaletteDialog({
  a,
  defaults,
}: {
  a: Workspace;
  defaults: string[];
}) {
  const [items, setItems] = useState([
    { name: "Default", colors: defaults },
    ...a.palettes.items,
  ]);
  const [index, select] = useState(a.palettes.active);
  const [slot, focus] = useState(0);
  const [color, pick] = useState(a.ink.hex);
  const [error, warn] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const current = items[index],
    colors = current.colors;
  const change = (patch: Partial<Palette>) =>
    setItems(items.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  const activate = (i: number) => {
    select(i);
    focus(0);
    warn("");
  };
  const add = (colors: string[], base = "Palette") => {
    let name = base,
      n = 2;
    while (items.some((p) => p.name === name)) name = base + " " + n++;
    setItems([...items, { name, colors }]);
    activate(items.length);
  };
  const invalid = items.some(
    (p, i) =>
      !p.name.trim() ||
      items.some(
        (other, j) =>
          i !== j &&
          p.name.trim().toLowerCase() === other.name.trim().toLowerCase(),
      ),
  );
  return (
    <form
      class="palette-editor"
      onSubmit={(e) => {
        e.preventDefault();
        if (invalid) return;
        const library = {
          items: items.slice(1).map((p) => ({ ...p, name: p.name.trim() })),
          active: index,
        };
        try {
          localStorage.setItem(key, JSON.stringify(library));
        } catch {
          warn("Browser storage unavailable. Export your palette to keep it.");
          return;
        }
        a.palettes = library;
        a.dismiss();
      }}
    >
      <label>
        Palette
        <Select
          label="Palette"
          options={items.map((p, i) => ({
            value: String(i),
            label: p.name || "Untitled",
          }))}
          value={String(index)}
          onChange={(v) => activate(Number(v))}
        />
      </label>
      <div class="palette-actions">
        <button type="button" onClick={() => add([a.ink.hex])}>
          New
        </button>
        <button
          type="button"
          onClick={() => add([...colors], current.name + " copy")}
        >
          Duplicate
        </button>
        <button
          type="button"
          disabled={!index}
          onClick={() => {
            setItems(items.filter((_, i) => i !== index));
            activate(0);
          }}
        >
          Delete
        </button>
        <button type="button" onClick={() => file.current?.click()}>
          Import
        </button>
        <button
          type="button"
          onClick={() =>
            download(
              new Blob([colors.join("\n") + "\n"], { type: "text/plain" }),
              current.name + ".txt",
            )
          }
        >
          Export
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept=".txt,text/plain"
          onChange={async (e) => {
            const input = e.currentTarget,
              f = input.files?.[0];
            input.value = "";
            if (!f) return;
            try {
              if (f.size > 65536) throw Error();
              const lines = (await f.text())
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter((l) => l && !l.startsWith(";"));
              if (
                !lines.length ||
                lines.length > 96 ||
                !lines.every((l) => /^#?[a-f0-9]{6}$/i.test(l))
              )
                throw Error();
              add(
                lines.map((l) => "#" + l.slice(-6)),
                f.name.replace(/\.txt$/i, ""),
              );
            } catch {
              warn(
                "Use a text file with 1–96 six-digit hex colors, one per line.",
              );
            }
          }}
        />
      </div>
      {index > 0 ? (
        <label>
          Name
          <input
            type="text"
            value={current.name}
            maxLength={40}
            onInput={(e) => change({ name: e.currentTarget.value })}
          />
        </label>
      ) : (
        <p>Duplicate the default palette to edit its colors.</p>
      )}
      <div class="palette">
        {colors.map((c, i) => (
          <button
            type="button"
            title={c.toUpperCase()}
            aria-pressed={slot === i}
            style={{ background: c }}
            onClick={() => {
              focus(i);
              pick(c);
            }}
          />
        ))}
      </div>
      {index > 0 && (
        <div class="palette-actions">
          <input
            type="color"
            aria-label="Swatch color"
            value={color}
            onInput={(e) => pick(e.currentTarget.value)}
          />
          <button type="button" onClick={() => pick(a.ink.hex)}>
            Current color
          </button>
          <button
            type="button"
            disabled={colors.length >= 96}
            onClick={() => {
              change({ colors: [...colors, color] });
              focus(colors.length);
            }}
          >
            Add
          </button>
          <button
            type="button"
            onClick={() =>
              change({ colors: colors.map((c, i) => (i === slot ? color : c)) })
            }
          >
            Replace
          </button>
          <button
            type="button"
            disabled={colors.length === 1}
            onClick={() => {
              change({ colors: colors.filter((_, i) => i !== slot) });
              focus(Math.max(0, slot - 1));
            }}
          >
            Remove
          </button>
        </div>
      )}
      {(invalid || error) && (
        <p role="alert">
          {invalid ? "Give each palette a unique name." : error}
        </p>
      )}
      <footer>
        <button type="button" onClick={a.dismiss}>
          Cancel
        </button>
        <button class="primary-action" disabled={invalid}>
          Apply
        </button>
      </footer>
    </form>
  );
}
