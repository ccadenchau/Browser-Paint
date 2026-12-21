# paint.net (browser)

paint.net (browser) is a local raster editor inspired by Paint.NET. It runs in a browser with Preact, TypeScript, Canvas 2D and a filter worker. Images stay on the device. Try it out here: https://paint.cadenchau.com

## Run and verify

Use a recent Node.js LTS release.

```sh
npm ci
npm run dev
npm run build
```

Serve the generated `dist/` directory at the root of a static site. Clipboard access works best on HTTPS or localhost.

```sh
npx playwright install chromium firefox webkit
npm test
BROWSER=firefox npm test
BROWSER=webkit npm test
```

The tests start a temporary local Vite server, create disposable images, simulate pointer and keyboard input, inspect pixels and read back downloads. They replace the system clipboard interface with an unavailable one to exercise the internal clipboard. Use `CHANNEL=chrome npm test` to use an installed Chrome browser. Run `npm run format` for source formatting.

## Working with images

- Use File or drop one or more browser-decodable images and editable project files to open separate tabs. Shift-drop an image to import it as a layer. Animated images open as a single frame.
- New images can have a white or transparent background. If permitted, New image reads the clipboard image dimensions. White is an editable raster layer. The checkerboard shows transparency.
- Save project downloads an editable `.rasterproj` file. The blue dot marks changes since the last project save. Save initiates a download and cannot verify that the browser finished writing the file. Export image previews the encoded result and its size. Export makes a separate flattened PNG, JPEG, WebP, BMP or TGA and leaves the project marked as edited. JPEG and BMP fill transparency with white. TGA export uses 32-bit color with alpha. TGA import accepts uncompressed 24-bit and 32-bit true-color images. The browser must support the chosen encoder.
- Each tab has independent pixels, layers, selection, view and history. A tab close prompt and a browser unload warning help prevent accidental loss. Download a project before leaving. File → Settings controls dark mode, pixel rulers, tab thumbnails, recent files and recovery. View → Rulers also toggles the pixel scales.
- File → Open Recent keeps browser-local copies of up to eight opened images or saved projects, replacing entries by filename. Changes on disk do not update these copies.
- Automatic recovery checks for unsaved changes every 2.5 seconds. On startup, choose a project to restore or return later through File → Recover projects. Backups include committed layers and pixels. Undo history, selections, unfinished edits and changes since the last checkpoint can be lost. Saving or explicitly closing a document removes its backup. Clearing browser storage removes both backups and recent files.
- Image → Resize image resamples all layers. Use nearest neighbor for pixel art. Canvas size moves or clips the existing content around one of nine anchor positions. Crop to selection keeps selected pixels within the new bounds.
- Add, duplicate, rename, import, reorder, show, hide, blend or merge layers. Double-click a layer name to rename it. Merge down composites the pair in isolation. For blend modes affected by lower layers, use Flatten to preserve the full visible composite.
- Adjustments and Effects preview the active layer or selection while you drag sliders. Apply creates one history entry. Cancel leaves the image unchanged. Gaussian blur uses three box passes. Ctrl/⌘+F immediately reapplies the last adjustment or effect with its previous settings. Exposure works in stops, with increments of 0.1 EV.
- In Curves, click the graph to add a point, drag to adjust input and output, or right-click an interior point to remove it. Levels shows the same selection histogram. Drag the black, gray and white handles to set the input range and gamma. Set output limits with the sliders or number fields. Both adjustments use a single mapping across RGB channels.
- Highlights and Shadows adjusts bright and dark tones independently. Clarity changes local contrast. Use Reset to restore filter defaults, or drag the angle dial and position pad where available. Positive angles run clockwise. Positions are relative to the layer or selection bounds.
- Open an Effects category by hovering, clicking or pressing the right arrow. Effects → Object → Alignment positions nontransparent pixels within the canvas or selection bounds. Use a transparent layer for objects. An opaque background counts as content for Alignment.
- Drop shadow uses layer transparency or the current selection as its silhouette. The shadow can extend outside the selection on the same layer. On a fully opaque layer without a selection, a color shared by at least three corners is treated as the background. Select the subject first for photos or patterned backgrounds.

## Tools and shortcuts

Tool options, colors, display units, and custom palettes are stored locally in this browser when storage is available. The palette button next to Hex opens the palette manager. Create a palette from the current color or duplicate an existing one, then use Apply to save changes. Import and export use text files with one six-digit RGB hex color per line, up to 96 colors. View → Reset window positions restores the default panel layout.

Rectangle and ellipse selections support free, fixed ratio, and fixed size modes. Click to place a fixed-size selection or drag to position it. Edge handles resize a single dimension. The Color Picker can stay active, return to the previous tool, or switch to Paintbrush.

Shapes includes 29 presets and an adjustable corner radius for rounded rectangles. Line / Curve supports independent flat, round, square, filled arrow, and open arrow endpoints.

Drag the green rotation handle above a selection, shape or pasted image. Hold Shift to snap rotation to 15° or preserve proportions when dragging a corner. Drag inside a shape to move it. Switch a line between Straight and Curve, drag its handles, or Shift-drag away from the handles to move the whole line. Arrow keys nudge drafts.

Scroll the tool options horizontally for more controls. Brush spacing is a percentage of the brush diameter. Smoothing reduces jitter. Antialias controls edge smoothing, and Blend combines new paint with pixels on the active layer. Gradient → Transparency fades existing pixels without changing their color. Right-drag reverses the fade.

Hover over a tool or open View → Keyboard shortcuts to see tool keys. Menu shortcuts use Ctrl or ⌘. Some browsers reserve system shortcuts, so the menus also expose those commands.

| Task                          | Controls                                                                                                                                                                                                                                                              |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Move around                   | Space-drag or middle-drag to pan. Ctrl/⌘ + wheel zooms around the pointer. 0 fits the window and 1 shows actual size.                                                                                                                                                 |
| Draw                          | Left button uses the selected color swatch; right button uses secondary. X swaps the swatches, Shift+D resets them. Brackets change brush size. Pencil draws one pixel.                                                                                               |
| Choose colors                 | Use the wheel, palette, hex field, RGB or HSV controls. Each color has independent alpha. Right-click a palette swatch for the secondary color.                                                                                                                       |
| Select                        | Rectangle, ellipse, lasso and wand support replace, add, subtract, intersection and exclusive-or. Ctrl/⌘ adds and Alt subtracts. Right-drag with those modifiers for exclusive-or or intersection.                                                                    |
| Fill or select similar colors | Adjust tolerance and choose contiguous or global. Bucket fills preview changes to color, opacity and tolerance until Finish. Shift-click temporarily uses global matching on the active layer.                                                                                                                                                   |
| Transform                     | Drag selected pixels or just the outline with the corresponding Move tool. Drag corners to scale and hold Shift to preserve proportions. Ctrl/⌘-drag with Move Selected Pixels moves a copy. Arrow keys nudge, Shift moves ten pixels. Rotate is available in Layers. |
| Edit pixels                   | Delete clears to transparency. Backspace fills with primary. Ctrl/⌘+A selects all, Ctrl/⌘+I inverts, Ctrl/⌘+D deselects.                                                                                                                                              |
| Clipboard                     | Copy and Cut use the active layer. Copy merged uses visible layers. Paste, drag and finish with Enter. Oversize images offer Fit or Expand. If system clipboard access fails, internal copy and paste still work.                                                     |
| Clone or recolor              | Alt-click or Ctrl-click a clone source, then drag to stamp. Recolor samples the initial pixel and replaces matching colors along the stroke.                                                                                                                          |
| Text                          | Click and type. Shift+Enter adds a line. Drag the handle to reposition. Adjust font, style, underline, size, alignment, letter spacing and line height.                                                                                                                                   |
| Shapes and curves             | Choose a shape and style. Both uses primary for the outline and secondary for fill. Shift constrains proportions or snaps a line to 15° increments. Curve mode exposes four draggable Bézier points.                                                                  |
| Finish or cancel              | Enter commits text, shapes, lines, gradients, bucket fills and pasted images as pixels. Escape cancels a pending draft or deselects. Switching tools or saving commits drafts.                                                                                                                                  |
| Panels and history            | F5–F8 toggle tools, history, layers and colors. Click a history entry to jump to it. Ctrl/⌘+Z undoes, Ctrl/⌘+Y or Ctrl/⌘+Shift+Z redoes.                                                                                                                              |

## Storage and limits

- Canonical pixels are straight-alpha RGBA in 256 × 256 tiles. Snapshots share unchanged tiles. Undo targets 128 MiB per document and at most 500 entries, retaining the most recent change even if it exceeds the budget.
- The version 1 JSON project stores ordered layers, names, visibility, opacity, blend modes, active layer ID and Base64 tile bytes. Earlier BPaint background colors and cutout masks are migrated when opening. Selections, history and temporary editing handles are session-only.
- Limits are 12,000 pixels per side, 48 megapixels total, 100 layers and 200 MiB per project file. A large image may fit in memory but exceed the JSON size limit. Bucket and wand operate on images up to 12 megapixels. Freeform selections and filter regions use the same area limit. Browser memory and canvas limits may be lower. Large resizes, fills and project downloads can pause the interface.
- Desktop mouse and keyboard input is the primary target. Some commands require a keyboard or right mouse button. This browser editor does not read or write native Paint.NET `.pdn` files or run Windows plugins.

## Source layout

- `src/core/` contains the tile store, editor and history, selection and drawing algorithms, file conversion and image filters.
- `src/app/` contains the interaction controller, viewport renderer, menus, panels and dialogs. `src/main.tsx` connects those pieces to the browser.
- `tests/browser.mjs` covers the engine and end-to-end editing workflows.

The original [feature outline](paintnet_features.md) and [architecture notes](paintnet_web_architecture.md) describe design goals. The current behavior and limits are documented here.
