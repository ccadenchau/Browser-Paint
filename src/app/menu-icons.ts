import * as fa from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";

export const sectionIcons: Record<string, IconDefinition> = {
  File: fa.faFileLines,
  Edit: fa.faPenToSquare,
  View: fa.faEye,
  Image: fa.faImage,
  Layers: fa.faLayerGroup,
  Adjustments: fa.faSliders,
  Effects: fa.faWandMagicSparkles,
};

const itemIcons: Record<string, IconDefinition> = {
  "New image": fa.faFileCirclePlus,
  "Open…": fa.faFolderOpen,
  "Save project": fa.faFloppyDisk,
  "Export image…": fa.faFileExport,
  "Export PNG": fa.faFileImage,
  "Export JPEG": fa.faDownload,
  "Print…": fa.faPrint,
  "Close image": fa.faXmark,
  Undo: fa.faRotateLeft,
  Redo: fa.faRotateRight,
  Cut: fa.faScissors,
  Copy: fa.faCopy,
  "Copy merged": fa.faClone,
  Paste: fa.faPaste,
  "Paste into new layer": fa.faLayerGroup,
  "Paste into new image": fa.faFileCirclePlus,
  "Copy selection outline": fa.faObjectGroup,
  "Paste selection outline": fa.faObjectUngroup,
  "Delete pixels": fa.faTrashCan,
  "Fill selection": fa.faFillDrip,
  "Select all": fa.faObjectGroup,
  Deselect: fa.faObjectUngroup,
  "Invert selection": fa.faCircleHalfStroke,
  "Zoom in": fa.faMagnifyingGlassPlus,
  "Zoom out": fa.faMagnifyingGlassMinus,
  "Fit to window": fa.faExpand,
  "Zoom to selection": fa.faMagnifyingGlass,
  "Actual size": fa.faMaximize,
  "Pixel grid": fa.faBorderAll,
  Tools: fa.faToolbox,
  History: fa.faClockRotateLeft,
  Layers: fa.faLayerGroup,
  Colors: fa.faPalette,
  "Keyboard shortcuts": fa.faKeyboard,
  "Crop to selection": fa.faCropSimple,
  "Resize image…": fa.faUpRightAndDownLeftFromCenter,
  "Canvas size…": fa.faExpand,
  "Flip horizontal": fa.faArrowsLeftRight,
  "Flip vertical": fa.faArrowsUpDown,
  "Rotate 90° clockwise": fa.faRotateRight,
  "Rotate 90° counterclockwise": fa.faRotateLeft,
  "Rotate 180°": fa.faRotate,
  Flatten: fa.faCompress,
  "Add layer": fa.faPlus,
  "Import from file…": fa.faFileImport,
  "Duplicate layer": fa.faClone,
  "Merge layer down": fa.faArrowDown,
  "Delete layer": fa.faTrashCan,
  "Toggle layer visibility": fa.faEye,
  "Rename layer…": fa.faPen,
  "Move layer up": fa.faArrowUp,
  "Move layer down": fa.faArrowDown,
  "Flip layer horizontally": fa.faArrowsLeftRight,
  "Flip layer vertically": fa.faArrowsUpDown,
  "Rotate selected pixels…": fa.faRotate,
  "Brightness / Contrast": fa.faSun,
  "Hue / Saturation": fa.faPalette,
  Levels: fa.faSliders,
  Curves: fa.faChartLine,
  "Auto level": fa.faWandMagicSparkles,
  "Black and white": fa.faCircleHalfStroke,
  "Invert colors": fa.faArrowRightArrowLeft,
  "Invert alpha": fa.faDroplet,
  Sepia: fa.faMoon,
  Posterize: fa.faTableCells,
  "Last adjustment or effect": fa.faClockRotateLeft,
  "Gaussian blur": fa.faCloud,
  "Box blur": fa.faBox,
  Sharpen: fa.faBolt,
  Pixelate: fa.faTableCellsLarge,
  "Add noise": fa.faDice,
  Emboss: fa.faMountain,
  "Edge detect": fa.faWaveSquare,
  Vignette: fa.faCircleDot,
};

const colors: Record<string, string> = {
  File: "#1769bb",
  Edit: "#bd5c20",
  View: "#16828c",
  Image: "#6555b8",
  Layers: "#4964ae",
  Adjustments: "#af437c",
  Effects: "#247eaa",
};
const accents: Record<string, string> = {
  File: "#6dd8e7",
  Edit: "#f3ca57",
  View: "#73c76b",
  Image: "#d995e8",
  Layers: "#85b7ef",
  Adjustments: "#f0a668",
  Effects: "#e7c849",
};

export function itemIcon(section: string, label: string) {
  return (
    itemIcons[label] ??
    (label.startsWith("Reopen ") ? fa.faClockRotateLeft : sectionIcons[section])
  );
}

export function menuColor(section: string) {
  return colors[section] ?? "#1769bb";
}

export function menuAccent(section: string) {
  return accents[section] ?? "#6dd8e7";
}
