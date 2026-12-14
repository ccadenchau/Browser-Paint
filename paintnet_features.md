# Paint.NET: Basic Feature Outline

Paint.NET is a Windows raster image editor. Its interface is approachable, but a comparable editor still needs a solid pixel engine, layer compositing, and undo system.

## 1. Documents and files

- Create a blank image with chosen dimensions; open multiple images in separate tabs.
- Resize an image or canvas, rotate, flip, and crop.
- Import common image formats and save or export finished images.
- Save an editable project in Paint.NET's native `.pdn` format to retain layers.

## 2. Drawing tools

- Paintbrush, pencil, eraser, paint bucket, gradient, and clone stamp.
- Draw lines, curves, and preset shapes with adjustable color, width, and style.
- Add text and choose fonts, sizes, and formatting.
- Pick colors from the image; set primary and secondary colors and transparency.

## 3. Selections and transformations

- Rectangle, ellipse, lasso, and magic wand selections.
- Add to, subtract from, invert, or clear a selection.
- Cut, copy, paste, move, resize, and rotate selected pixels.
- Zoom and pan for detailed work.

## 4. Layers

- Add, duplicate, delete, reorder, merge, and hide raster layers.
- Adjust each layer's opacity and blend mode.
- Composite transparent layers into the displayed image.

## 5. Adjustments and effects

- Basic adjustments such as brightness/contrast, hue/saturation, levels, and curves.
- Effects such as blur, sharpen, distortion, noise, and stylization.
- Preview an effect before committing it; apply it to the active layer or selection.

## 6. Editing workflow

- Undo and redo through a visible history list.
- Keyboard shortcuts, drag and drop, clipboard support, and configurable tool settings.
- Optional third-party plugins for additional effects, tools, and file formats.

## Practical scope for a web version

For a first release, prioritize opening and exporting PNG/JPEG, a canvas with zoom/pan, brush and eraser, basic selections, layers, undo/redo, crop/resize, text, and a few adjustments. Add native project saving, advanced effects, blend modes, and plugins after the core editing workflow is reliable.

**Implementation note:** A Paint.NET-style editor is primarily pixel based. Text, shapes, and transformed selections can become pixels when committed, so they need not behave like permanently editable vector objects.
