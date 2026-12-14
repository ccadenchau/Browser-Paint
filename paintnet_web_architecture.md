# Architecture: Static Browser Image Editor

## 1. Goal and constraints

Build a Paint.NET-inspired raster editor that runs entirely in the browser from static hosting. No backend, account, upload, or server-side image processing is required. Opening, editing, undo, autosave, and export happen on the user's device. The initial target is desktop browsers with mouse, keyboard, and optional pen input. Prioritize predictable memory use and responsiveness over matching every Paint.NET feature.

This is an original editor, not a promise of `.pdn` compatibility. Its native editable project format should have a distinct extension (for example `.rasterproj`) unless a separately validated `.pdn` importer/exporter is built.

### Release scope

| Stage | Capabilities |
| --- | --- |
| MVP | Create/open PNG and JPEG; one document; brush, eraser, eyedropper, rectangle selection, crop, move, zoom/pan; raster layers with opacity and visibility; undo/redo; flattened PNG/JPEG export; editable project save/open. |
| Next | Multiple documents, bucket fill, gradient, lasso and magic wand, text, shapes, transforms, layer blend modes, clipboard, basic adjustments and previews. |
| Later | Advanced filters, wider format support, plugin API, richer color handling, tablet refinements, optional offline installation. |

## 2. Stack

- **Vite + TypeScript:** development/build tools; `vite build` emits static HTML, CSS, JS, and optional worker assets.
- **Preact:** toolbar, menus, side panels, dialogs, tabs, and status indicators. Keep pixel buffers outside component state.
- **Plain TypeScript editor engine:** document model, tools, commands, history, render scheduling, import/export. No UI-framework dependency.
- **Canvas 2D first:** compositing and drawing, with one visible display canvas and offscreen layer surfaces. Measure before adding a GPU renderer. WebGL2 can be an alternate compositor for many layers and filters, but increases complexity and GPU memory use.
- **Dedicated worker for expensive jobs:** flood fill, magic wand, filters, thumbnail generation, and project encoding/decoding where the relevant browser APIs work. Feature-detect OffscreenCanvas and provide a main-thread fallback scheduled in chunks where practical.
- **Browser storage:** explicit project downloads; optional IndexedDB or origin-private file system for recovery snapshots. Never treat browser storage as the sole durable copy.

No Next.js, SSR, database server, or runtime API is needed. Dependencies should be added for a measured need; in particular, avoid general-purpose canvas scene graphs that duplicate the document model.

## 3. Component boundaries

```text
Preact UI ──actions──> EditorController ──commands──> Document + History
   │                       │                           │
   │                       ├── ToolController           └── Raster layers
   │                       ├── RenderScheduler ───────────> Canvas viewport
   │                       ├── WorkerClient ──jobs───────> Processing worker
   │                       └── FileService ──────────────> Browser files/storage
   └────small state/events<─┘
```

The controller owns document lifetime and emits small immutable UI snapshots (active tool, layer IDs/names, selection bounds, zoom, dirty flag, history labels). Preact renders that metadata. Pixel edits never pass through a component rerender or a general-purpose reactive store.

### Suggested source layout

```text
src/
  app/             App, toolbar, panels, dialogs, keyboard shortcuts
  core/document/   document, layers, tiles, selection, coordinates
  core/tools/      brush, eraser, move, select, crop, fill, text
  core/history/    commands, pixel patches, transactions, budget
  core/render/     viewport, compositor, dirty regions, thumbnails
  core/io/         import, export, native project format, autosave
  core/workers/    worker protocol, image processing jobs
  core/math/       transforms, rectangles, color, blend operations
  styles/
```

## 4. Document and pixel model

A `Document` has `{id, width, height, colorSpace, layers[], activeLayerId, selection, revision}`. A raster layer has `{id, name, visible, opacity, blendMode, pixels, bounds, revision}`. The MVP uses sRGB 8-bit RGBA pixels; document and export color behavior should be explicit. For pixel correctness, define whether stored RGBA is straight alpha and handle premultiplied-alpha conversions at Canvas boundaries. An opaque JPEG import becomes an opaque raster layer. A selection mask is separate from layer pixels; it limits edits but is never exported as image content.

Use **fixed-size tiles**, initially 256 × 256 pixels, for canonical layer pixel storage. Allocate blank tiles lazily and store only tiles that contain non-default pixels. At 8-bit RGBA, a full tile is 256 KiB. Tile bounds and sparse allocation reduce cost for large mostly empty images; they also make dirty rendering and undo patches natural. Keep a small cache of Canvas surfaces or ImageBitmaps for changed tiles, rather than one permanent full-resolution canvas per layer. This is a design target to validate with benchmarks: for small documents, a simpler whole-layer canvas implementation may be faster to ship, but tile-based interfaces should still be defined early.

Separate the **canonical pixel store** from disposable display caches. Source tiles are authoritative. GPU textures, previews, thumbnails, flattened composites, and scaled views can be rebuilt after memory pressure or context loss. Avoid holding full-resolution copies for every intermediate operation.

Memory estimate: a 4000 × 3000 RGBA image is roughly 48 MB (decimal) for one uncompressed full layer. Ten fully populated layers alone approach 480 MB before history, previews, browser copies, or GPU textures. Set configurable document dimensions and a memory budget; show a clear error before allocation likely to fail.

## 5. Viewport and rendering

The visible canvas occupies the editor workspace. Store pan and zoom as a viewport transform independent of the image; convert pointer coordinates through its inverse. Match canvas backing resolution to CSS size × device-pixel ratio, with a sensible cap for very large/high-DPI displays. Use requestAnimationFrame to coalesce redraw requests. Draw only changed visible tiles or dirty regions, clipped to the viewport. Composite layers bottom-to-top with visibility, opacity, and blend mode; show checkerboard transparency and a separate selection/tool overlay. Keep overlays transient so moving a selection border does not rewrite image pixels.

Brush strokes should render a responsive preview while a pointer is down. Commit affected pixels to canonical tiles in a transaction; recomposite only the changed bounds. Cache clean visible tiles and invalidate a cache entry when its source layer revision or compositing inputs change. Structural changes such as reordering layers may invalidate the entire visible composite. Avoid per-pointer-event full-image `getImageData`/`putImageData` calls; read or write only affected regions.

Start with Canvas 2D for normal/supported blend modes. If measured layer compositing is too slow, provide an optional WebGL2 compositor behind the same renderer interface; keep CPU pixels authoritative and account for texture upload cost. WebGPU is an optional future backend, not a baseline dependency.

## 6. Input and tool lifecycle

`ToolController` receives normalized pointer and keyboard events plus document coordinates. Each tool implements `begin`, `update`, `commit`, `cancel`, and optional `renderOverlay`. Use pointer capture and Pointer Events for mouse/pen; interpolate stamps between sampled points for a continuous brush. Pressure can affect size/opacity when available. Pointer moves update previews quickly; a command is committed once per stroke or completed action, not once per event. Escape cancels an uncommitted action. Text and shapes may be editable in a temporary overlay and rasterized on commit, matching a pixel editor rather than maintaining a vector object tree.

A shared operation pipeline applies the current selection mask and layer constraints to a tool's affected tiles. Fill and magic wand should use bounded or chunked algorithms and support cancellation. Long filters should run off the UI thread with progress and a revision token; discard results if the source document changed before completion.

## 7. Commands, undo, and redo

All committed mutations use commands with a label and `apply`/`undo` semantics. For pixel commands, retain **before/after patches only for changed tile regions**, or a before patch plus a deterministic redo payload. Group a brush stroke into one transaction. Structural commands store metadata and references; costly operations can use checkpoints. Deduplicate unmodified tiles and compress older history entries when useful.

Maintain an explicit memory budget for undo (initially configurable, for example 256 MB), evict the oldest reversible entries when exceeded, and explain the reduced undo depth in the UI. Do not claim unlimited undo. Redo history is cleared when a new edit follows undo. Every command updates document revision and marks affected regions dirty. Autosave snapshots are separate from undo history.

## 8. Worker protocol and ownership

Send workers job metadata such as `{jobId, documentId, sourceRevision, operation, bounds, tileIds, parameters}` with transferable buffers where ownership can move. Never accidentally transfer the only authoritative buffer: copy the limited input region, or design ownership handoff and return explicitly. Return changed pixels or a preview with affected bounds; validate document and revision before applying. Provide abort/cancel messages and clean up buffers, ImageBitmaps, and worker resources after completion.

Keep short brush operations on a low-latency path; moving all pointer events through a worker can add avoidable round trips. Profile actual devices before moving rendering or editing ownership to a worker.

## 9. File import, save, and export

- **Import:** browser file picker, drag and drop, and clipboard images. Decode into pixel tiles, check dimensions/memory first, and preserve an understandable filename. JPEG is flattened; PNG transparency is retained.
- **Editable project:** versioned manifest containing dimensions, ordered layer metadata, IDs, tile coordinates, and encoded pixel payloads. Package as a ZIP or another documented binary container; put a schema version and validation limits in the manifest. On load, reject unsupported versions or malformed/unreasonably large entries safely. Use atomic download semantics where possible; never assume a browser download overwrites an existing file.
- **Export:** composite the full document at original resolution, then encode PNG or JPEG; flatten transparency against a chosen background for JPEG. For huge documents, avoid a single canvas exceeding browser limits by tiling/streaming where the encoder allows, or present a supported-size limit.
- **Autosave/recovery:** debounce snapshots to browser storage after committed edits, retain only a small bounded set, and restore on the next visit after an interrupted session. Storage quotas and private browsing can prevent recovery; notify users and keep explicit project download prominent.

`.pdn` support is out of scope for the initial format. Browser file-system access APIs can offer a convenient save workflow where available, with downloads as the cross-browser fallback. No image data leaves the device unless an explicit future feature introduces uploads.

## 10. UI state and accessibility

The shell contains a menu/toolbar, tool options, layer list, history list, canvas viewport, color controls, and status bar. Preact stores only lightweight UI state and subscribes to controller snapshots; throttle rapidly changing status updates. Provide keyboard shortcuts with focus checks so typing in text controls does not trigger editing tools. Give controls labels, focus styles, and accessible dialog navigation. The canvas needs an accessible document name and status descriptions even though pixel editing itself is primarily visual.

## 11. Performance rules and measurements

1. Never rerender the whole Preact tree or recomposite the full document on every pointer move.
2. Bound allocations, history, thumbnail size, autosave count, worker concurrency, and GPU caches.
3. Treat export, document resize, and broad filters as potentially full-image work with progress/cancellation.
4. Benchmark representative documents: 1024² with 3 layers, 4000 × 3000 with 10 layers, and a sparse 8000² canvas. Measure brush latency, pan/zoom frame time, filter time, peak JS heap/total process memory where available, project load/save, and export.
5. Profile first; add WASM/SIMD or a GPU compositor only for demonstrated bottlenecks. Bundle size is useful, but resident pixel buffers and duplicate image copies dominate large-document resource use.

Acceptance targets to refine on target hardware: pointer preview at roughly 60 fps for typical documents, no long main-thread pauses during filters, bounded undo memory, and recovery from graphics-context loss without changing pixels. Performance varies by browser, GPU, image size, and active layers; test Chrome, Firefox, and Safari rather than promising identical behavior.

## 12. Delivery and implementation order

Deploy the Vite `dist/` directory to any static host over HTTPS. Use content-hashed assets; optional service worker can cache the shell for offline use, with careful update handling. Keep assets local to the build and avoid remote runtime dependencies. A basic CSP and safe decoding of untrusted project files matter even for a local-only app.

Recommended sequence:

1. Document model, viewport coordinates, and a single-layer Canvas 2D prototype.
2. Tile storage and dirty-region renderer; measure brush and pan behavior.
3. Multiple layers, controller/UI snapshots, and structural commands.
4. Pixel commands with bounded undo/redo and selections.
5. Import/export and a versioned editable project format.
6. Worker-backed fill/filters and recovery snapshots.
7. More tools, accessibility polish, cross-browser profiling, and optional GPU acceleration.

The central boundary is simple: **Preact owns controls; the TypeScript engine owns pixels; the renderer displays the document; workers handle long operations; browser files provide persistence.**
