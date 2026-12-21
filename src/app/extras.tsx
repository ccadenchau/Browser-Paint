import { useRef, useEffect, useState } from "preact/hooks";
import { composite, type DocumentState } from "../core/raster";
import { bitmapCanvas, encodeImage } from "../core/files";
import { Editor } from "../core/editor";
import { library } from "./library";
import type { Workspace } from "./workspace";

export function Thumbnail({ state }: { state: DocumentState }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      z = 44 / Math.max(state.width, state.height);
    c.width = Math.max(1, Math.round(state.width * z));
    c.height = Math.max(1, Math.round(state.height * z));
    const ctx = c.getContext("2d")!;
    ctx.scale(c.width / state.width, c.height / state.height);
    composite(ctx, state.layers);
  }, [state.layers, state.width, state.height]);
  return <canvas ref={ref} class="checker thumbnail" aria-hidden="true" />;
}

export function Preview({
  state,
  format,
  quality,
}: {
  state: DocumentState;
  format: string;
  quality: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [info, setInfo] = useState("");
  useEffect(() => {
    let cancelled = false;
    setInfo("");
    const timer = setTimeout(async () => {
      try {
        const blob = await encodeImage(state, format, quality / 100);
        if (cancelled) return;
        const image = await bitmapCanvas(blob);
        if (cancelled) return;
        const c = ref.current!,
          z = Math.min(1, 680 / image.width, 320 / image.height);
        c.width = Math.max(1, Math.round(image.width * z));
        c.height = Math.max(1, Math.round(image.height * z));
        c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
        setInfo(blob.size.toLocaleString() + " bytes");
      } catch (error) {
        if (!cancelled) setInfo(String(error));
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [state, format, quality]);
  return (
    <span class="preview">
      <canvas
        class="checker"
        aria-label="Export preview"
        ref={ref}
        style={{ visibility: info.endsWith(" bytes") ? "visible" : "hidden" }}
      />
      {info || "Preparing preview…"}
    </span>
  );
}

const labels = {
  dark: "Dark mode",
  rulers: "Pixel rulers",
  thumbnails: "Document thumbnails",
  recovery: "Automatically back up unsaved projects",
  recent: "Keep recent files on this device",
};
export function LibraryDialog({ a }: { a: Workspace }) {
  const [files, setFiles] = useState<File[]>([]);
  useEffect(() => {
    if (a.modal === "Open Recent")
      library
        .recent()
        .then((rows) => setFiles(rows.reverse()))
        .catch(a.storageError);
  }, []);
  if (a.modal === "Settings")
    return (
      <>
        {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
          <label>
            <input
              type="checkbox"
              checked={a.prefs[key]}
              onChange={() => a.toggle(key)}
            />
            {labels[key]}
          </label>
        ))}
        <p>
          Copies stay in this browser. Turning off recent files clears the list.
          Turning off recovery removes backups of open documents.
        </p>
        <footer>
          <button class="primary-action" onClick={a.dismiss}>
            Done
          </button>
        </footer>
      </>
    );
  if (a.modal === "Open Recent")
    return (
      <>
        <p>
          {!a.prefs.recent
            ? "Recent files are disabled in Settings."
            : files.length
              ? "Open a local copy from the last time you opened or saved a file."
              : "No recent files."}
        </p>
        {files.map((file) => (
          <button
            class="library-file"
            title={file.name}
            onClick={() => {
              a.dismiss();
              void a.open([file]);
            }}
          >
            {file.name}
          </button>
        ))}
        {!!files.length && (
          <footer>
            <button
              onClick={() =>
                a.run(async () => {
                  await library.clear();
                  setFiles([]);
                })
              }
            >
              Clear recent files
            </button>
          </footer>
        )}
      </>
    );
  return (
    <>
      <p>
        {a.backups.length
          ? "Unsaved projects found in this browser."
          : "No projects to recover."}
      </p>
      {a.backups.map((row) => {
        const forget = () => {
          a.backups = a.backups.filter((b) => b !== row);
          if (!a.backups.length) a.dismiss();
          else a.update();
        };
        return (
          <div class="backup">
            <Thumbnail state={row.state} />
            <button
              class="library-file"
              onClick={() =>
                a.run(() => {
                  const doc = new Editor(row.name, row.state);
                  doc.savedVersion = -1;
                  a.add(doc);
                  a.recovery.track(doc, row.id);
                  forget();
                })
              }
            >
              Restore {row.name}
              <br />
              <small>{new Date(row.time).toLocaleString()}</small>
            </button>
            <button
              onClick={() =>
                a.run(async () => {
                  await library.remove(row.id);
                  forget();
                })
              }
            >
              Discard
            </button>
          </div>
        );
      })}
      <footer>
        <button onClick={a.dismiss}>Close</button>
      </footer>
    </>
  );
}
