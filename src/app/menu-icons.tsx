import type { ComponentChildren } from "preact";
import type { Filter } from "../core/filters";

const ink = "#395673",
  sky = "#bde8ff",
  blue = "#398cde",
  teal = "#48c9c2",
  green = "#84cf56",
  gold = "#ffd45a",
  orange = "#f69337",
  red = "#f16c68",
  violet = "#aa8ade",
  paper = "#f8fcff";

const shape = (d: string, fill: string, stroke = ink) => (
  <path d={d} fill={fill} stroke={stroke} />
);
const line = (d: string, stroke = ink, width = 1.5) => (
  <path d={d} fill="none" stroke={stroke} stroke-width={width} />
);
const dot = (
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke = "none",
) => <circle cx={cx} cy={cy} r={r} fill={fill} stroke={stroke} />;
const page = (
  <>
    {shape("M2 1H10L14 5V15H2Z", paper)}
    {shape("M10 1V5H14Z", sky)}
    {line("M4 7H9M4 10H8", blue, 1)}
  </>
);
const plus = shape("M9 6H12V9H15V12H12V15H9V12H6V9H9Z", green, "#38743c");
const cross = shape(
  "M7 5L10 8L13 5L15 7L12 10L15 13L13 15L10 12L7 15L5 13L8 10L5 7Z",
  red,
  "#a3393b",
);
const picture = (
  <>
    {shape("M1 2H15V14H1Z", sky)}
    {dot(11, 5, 1.7, gold)}
    {shape("M1 12L6 6L10 11L12 9L15 12V14H1Z", green, "#44855a")}
  </>
);
const clipboard = (
  <>
    {shape("M2 3H14V15H2Z", orange)}
    {shape("M4 5H12V13H4Z", paper)}
    {shape("M5 1H11V5H5Z", sky)}
  </>
);
const marquee = (
  <rect
    x="1.5"
    y="2.5"
    width="13"
    height="11"
    fill="#e1f3ff"
    stroke="#257bca"
    stroke-dasharray="2 2"
    stroke-width="1.5"
  />
);
const arrow = shape("M1 7L7 1V5Q16 5 14 15Q12 9 7 10V13Z", blue);
const glass = (
  <>
    {dot(6, 6, 5, sky)}
    {line("M10 10L14 14", ink, 3)}
    {line("M10 10L14 14", orange)}
  </>
);
const stack = (
  <>
    {shape("M1 10L8 6L15 10L8 15Z", violet)}
    {shape("M1 7L8 3L15 7L8 12Z", teal)}
    {shape("M1 4L8 1L15 4L8 9Z", sky)}
  </>
);
const down = shape("M8 5H12V10H15L10 15L5 10H8Z", green, "#347046");
const turn = shape("M1 9C1 1 10 -1 13 5L15 3V10H8L10 8C8 4 4 5 4 9Z", teal);
const flip = (
  <>
    {shape("M1 2L6 13H1Z", blue)}
    {shape("M15 2L10 13H15Z", gold)}
    {line("M8 1V15", ink, 1)}
  </>
);
const spark = shape(
  "M10 1L11.5 5.5L16 7L11.5 8.5L10 13L8.5 8.5L4 7L8.5 5.5Z",
  gold,
  "#c07d14",
);

const file = {
  "Open Recent": (
    <>
      {page}
      {dot(10.5, 10.5, 5, gold, ink)}
      {line("M10.5 7V11L13 12")}
    </>
  ),
  "Recover projects": (
    <>
      {stack}
      {arrow}
    </>
  ),
  Settings: (
    <>
      {line("M1 3H15M1 8H15M1 13H15")}
      {dot(5, 3, 2, blue, ink)}
      {dot(11, 8, 2, gold, ink)}
      {dot(7, 13, 2, teal, ink)}
    </>
  ),
  "New image": (
    <>
      {page}
      {plus}
    </>
  ),
  "Open…": (
    <>
      {shape("M1 3H6L8 5H14V13H1Z", orange, "#995911")}
      {shape("M1 13L4 7H15L12 13Z", gold, "#ab6919")}
      {line("M5 8H13", paper, 1)}
    </>
  ),
  "Save project": (
    <>
      {shape("M1 1H12L15 4V15H1Z", blue)}
      {shape("M4 1H11V6H4Z", sky)}
      {line("M9 2V5")}
      {shape("M4 9H12V15H4Z", paper)}
      {line("M6 11H10", red)}
    </>
  ),
  "Export image…": (
    <>
      {picture}
      {shape("M6 7H10V4L15 9L10 14V11H6Z", gold, "#8e581d")}
    </>
  ),
  "Export PNG": (
    <>
      {shape("M1 1H13V14H1Z", paper)}
      {shape("M1 1H5V5H1ZM5 5H9V9H5ZM1 9H5V13H1ZM9 1H13V5H9Z", sky, "none")}
      {down}
    </>
  ),
  "Export JPEG": (
    <>
      {picture}
      {shape("M9 6H13V10H16L11 15L6 10H9Z", orange, "#98481b")}
    </>
  ),
  "Print…": (
    <>
      {shape("M4 1H12V8H4Z", paper)}
      {shape("M1 5H15V12H1Z", "#95adbf")}
      {dot(12.5, 7.5, 1, green)}
      {shape("M4 9H12V15H4Z", paper)}
      {line("M6 11H10M6 13H9", blue, 1)}
    </>
  ),
  "Close image": (
    <>
      {picture}
      {cross}
    </>
  ),
};
const edit = {
  Undo: arrow,
  Redo: (
    <g transform="translate(16 0) scale(-1 1)">
      {shape("M1 7L7 1V5Q16 5 14 15Q12 9 7 10V13Z", green)}
    </g>
  ),
  Cut: (
    <>
      {shape("M4 12L14 1L12 6L6 12M12 12L2 1L4 6L10 12", sky)}
      {dot(8, 8, 1.2, gold, ink)}
      {dot(4, 12, 2.6, paper, red)}
      {dot(12, 12, 2.6, paper, red)}
    </>
  ),
  Copy: (
    <>
      {shape("M1 1H10V12H1Z", sky)}
      {shape("M6 4H15V15H6Z", paper)}
      {line("M8 7H13M8 10H12", blue)}
    </>
  ),
  "Copy merged": (
    <>
      {stack}
      {shape("M7 6H15V15H7Z", paper)}
      {line("M9 9H13M9 12H12", blue)}
    </>
  ),
  Paste: (
    <>
      {clipboard}
      {line("M6 8H10M6 10H9", blue, 1)}
    </>
  ),
  "Paste into new layer": (
    <>
      {clipboard}
      <g transform="translate(5 5) scale(.7)">{stack}</g>
    </>
  ),
  "Paste into new image": (
    <>
      {clipboard}
      <g transform="translate(4 5) scale(.75)">{picture}</g>
    </>
  ),
  "Copy selection outline": (
    <>
      {marquee}
      <g transform="translate(5 4) scale(.72)">{page}</g>
    </>
  ),
  "Paste selection outline": (
    <>
      {clipboard}
      <g transform="translate(4 5) scale(.75)">{marquee}</g>
    </>
  ),
  "Delete pixels": (
    <>
      {shape("M1 1H7V7H1ZM8 1H14V7H8ZM1 8H7V14H1Z", sky)}
      {cross}
    </>
  ),
  "Fill selection": (
    <>
      {shape("M1 8L7 2L14 9L8 15Z", sky)}
      {shape("M1 8H14L8 15Z", blue)}
      {line("M6 9L5 1", ink)}
      {dot(14, 13, 1.8, teal)}
    </>
  ),
  "Select all": (
    <>
      {marquee}
      {line("M4 8L7 11L12 5", "#45913e", 2)}
    </>
  ),
  Deselect: (
    <>
      {marquee}
      {line("M2 14L14 2", red, 2.5)}
    </>
  ),
  "Invert selection": (
    <>
      {marquee}
      {shape("M2 3H8V13H2Z", blue, "none")}
      {dot(8, 8, 3, gold, ink)}
    </>
  ),
};

const view = {
  Rulers: (
    <>
      {shape("M1 1H15V6H6V15H1Z", gold)}
      {line("M4 1V4M8 1V3M12 1V4M1 8H3M1 12H4", ink, 1)}
    </>
  ),
  "Zoom in": (
    <>
      {glass}
      {line("M3.5 6H8.5M6 3.5V8.5", "#1476c2", 1.8)}
    </>
  ),
  "Zoom out": (
    <>
      {glass}
      {line("M3.5 6H8.5", "#c9473f", 2)}
    </>
  ),
  "Fit to window": (
    <>
      {line("M1 5V1H5M11 1H15V5M15 11V15H11M5 15H1V11", blue)}
      <g transform="translate(2 2) scale(.75)">{picture}</g>
    </>
  ),
  "Zoom to selection": (
    <>
      {marquee}
      <g transform="translate(3 3) scale(.8)">{glass}</g>
    </>
  ),
  "Actual size": (
    <>
      {shape("M1 2H15V14H1Z", sky)}
      {line("M3 6L5 5V11M10 6L12 5V11")}
      {dot(8, 6, 1, orange)}
      {dot(8, 10, 1, orange)}
    </>
  ),
  "Pixel grid": (
    <>
      {shape("M1 1H15V15H1Z", sky)}
      {shape("M6 6H10V10H6Z", gold, "none")}
      {line("M6 1V15M10 1V15M1 6H15M1 10H15", ink, 1)}
    </>
  ),
  Tools: (
    <>
      {shape("M2 14L11 2L14 5L5 14Z", gold)}
      {shape("M1 2L5 1L7 6L15 12L12 15L4 7Z", blue)}
      {line("M2 3L5 5", paper)}
    </>
  ),
  History: (
    <>
      {dot(8, 8, 6.5, sky, ink)}
      {line("M8 4V8L11 10")}
      {shape("M1 2V8L6 6Z", orange)}
    </>
  ),
  Layers: stack,
  Colors: (
    <>
      {shape("M1 9C0 2 10 -2 14 4C18 11 9 7 10 12C12 17 2 16 1 9Z", "#ffe0a9")}
      {dot(4, 7, 1.7, red)}
      {dot(8, 4, 1.7, blue)}
      {dot(12, 5, 1.4, green)}
      {dot(6, 11, 1.7, violet)}
    </>
  ),
  "Reset window positions": (
    <>
      {shape("M1 2H15V14H1Z", sky)}
      {shape("M3 4H6V10H3ZM9 4H13V7H9ZM9 9H13V12H9Z", blue)}
    </>
  ),
  "Keyboard shortcuts": (
    <>
      {shape("M1 3H15V13H1Z", sky)}
      {line("M4 6H12M4 9H12", ink, 2)}
      {line("M6 5V10M10 5V10", sky, 1.5)}
      {line("M5 11.5H11", orange, 1.5)}
    </>
  ),
};
const image = {
  "Crop to selection": (
    <>
      {shape("M4 4H12V12H4Z", green)}
      {line("M1 4H12V15", ink, 2)}
      {line("M4 1V12H15", blue, 2)}
    </>
  ),
  "Resize image…": (
    <>
      {picture}
      {shape("M4 10L9 5H6V1H15V10H11V7L6 12Z", gold)}
    </>
  ),
  "Canvas size…": (
    <>
      {marquee}
      {shape("M5 5H11V11H5Z", teal)}
      {line("M3 8H13M8 3V13", blue)}
    </>
  ),
  "Flip horizontal": flip,
  "Flip vertical": <g transform="rotate(90 8 8)">{flip}</g>,
  "Rotate 90° clockwise": (
    <>
      {shape("M2 8H9V15H2Z", gold)}
      {turn}
    </>
  ),
  "Rotate 90° counterclockwise": (
    <g transform="translate(16 0) scale(-1 1)">
      {shape("M2 8H9V15H2Z", violet)}
      {turn}
    </g>
  ),
  "Rotate 180°": (
    <>
      {shape("M1 6Q5 -2 12 4L15 2V8H8L10 6Q7 3 3 8Z", blue)}
      {shape("M15 10Q11 18 4 12L1 14V8H8L6 10Q9 13 13 8Z", orange)}
    </>
  ),
  Flatten: (
    <>
      {shape("M1 12H15V15H1Z", blue)}
      {shape("M1 1H15V4H1Z", teal)}
      {shape("M6 4H10V7H13L8 12L3 7H6Z", gold)}
    </>
  ),
};
const layers = {
  "Add layer": (
    <>
      {stack}
      {plus}
    </>
  ),
  "Import from file…": (
    <>
      {page}
      {shape("M15 7H10V4L5 9L10 14V11H15Z", green)}
    </>
  ),
  "Duplicate layer": (
    <>
      {shape("M1 9L6 6L12 9L6 13Z", violet)}
      {shape("M4 5L10 2L15 5L10 9Z", teal)}
    </>
  ),
  "Merge layer down": (
    <>
      {shape("M1 12L8 9L15 12L8 15Z", blue)}
      {shape("M1 4L8 1L15 4L8 7Z", sky)}
      <g transform="translate(-2 -2)">{down}</g>
    </>
  ),
  "Delete layer": (
    <>
      {stack}
      {cross}
    </>
  ),
  "Toggle layer visibility": (
    <>
      {shape("M1 8Q8 -2 15 8Q8 18 1 8Z", paper)}
      {dot(8, 8, 4, blue, ink)}
      {dot(8, 8, 2, ink)}
      {dot(7, 6, 1, paper)}
    </>
  ),
  "Rename layer…": (
    <>
      {stack}
      {shape("M4 15L5 11L13 3L15 5L7 14Z", gold)}
      {line("M12 4L14 6", red, 2)}
    </>
  ),
  "Move layer up": (
    <>
      {stack}
      <g transform="translate(0 16) scale(1 -1)">{down}</g>
    </>
  ),
  "Move layer down": (
    <>
      {stack}
      {down}
    </>
  ),
  "Flip layer horizontally": (
    <>
      {shape("M1 12L8 9L15 12L8 15Z", violet)}
      <g transform="translate(0 -1) scale(1 .85)">{flip}</g>
    </>
  ),
  "Flip layer vertically": (
    <>
      {shape("M4 1L8 8L4 15L1 8Z", violet)}
      <g transform="translate(3 0) scale(.85 1) rotate(90 8 8)">{flip}</g>
    </>
  ),
  "Rotate selected pixels…": (
    <>
      {marquee}
      {turn}
      {shape("M3 11L7 7L11 11L7 15Z", orange)}
    </>
  ),
};

const filters = {
  "Highlights and Shadows": (
    <>
      {dot(6, 6, 5, gold)}
      {dot(10, 10, 5, ink)}
    </>
  ),
  Linocut: (
    <>
      {shape("M1 1H15V15H1Z", ink)}
      {line("M2 7L7 2M3 12L12 3M8 14L14 8", paper)}
    </>
  ),
  Mosaic: (
    <>
      {shape("M1 1H7V7H1ZM9 9H15V15H9Z", blue)}
      {shape("M9 1H15V7H9ZM1 9H7V15H1Z", gold)}
    </>
  ),
  Pointillism: (
    <>
      {dot(4, 5, 3, red)}
      {dot(11, 4, 3, teal)}
      {dot(8, 11, 4, gold)}
    </>
  ),
  "Stained glass": (
    <>
      {shape("M1 1H15L10 10L1 7Z", teal)}
      {shape("M1 7L10 10L15 1V15H1Z", violet)}
    </>
  ),
  "Bokeh blur": (
    <>
      {dot(6, 6, 5, sky)}
      {dot(10, 10, 5, violet)}
      {dot(9, 5, 3, paper)}
    </>
  ),
  "Fragment blur": (
    <>
      {dot(4, 8, 3, teal)}
      {dot(12, 8, 3, blue)}
      {dot(8, 4, 3, sky)}
      {dot(8, 12, 3, sky)}
    </>
  ),
  "Sketch blur": (
    <>
      {line("M2 8L8 2M3 12L13 2M7 14L14 7", sky, 3)}
      {line("M4 11L11 4", ink)}
    </>
  ),
  "Median blur": (
    <>
      {dot(8, 8, 7, sky)}
      {dot(8, 8, 4, blue)}
    </>
  ),
  "Square blur": (
    <>
      {shape("M1 1H15V15H1Z", sky)}
      {shape("M4 4H12V12H4Z", teal)}
    </>
  ),
  "Quantize / Dither": (
    <>
      {line("M3 2V14", red, 4)}
      {line("M8 2V14", green, 4)}
      {line("M13 2V14", blue, 4)}
    </>
  ),
  Crystalize: (
    <>
      {shape("M1 6L7 1L15 6L8 15Z", sky)}
      {shape("M1 6H15L8 15Z", violet)}
    </>
  ),
  Dents: (
    <>
      {shape("M1 2Q9 7 15 2V14Q7 9 1 14Z", teal)}
      {dot(8, 8, 2, paper)}
    </>
  ),
  Morphology: (
    <>
      {dot(6, 8, 5, sky)}
      {dot(10, 8, 6, blue)}
    </>
  ),
  "Polar inversion": (
    <>
      {dot(8, 8, 7, ink)}
      {line("M8 8Q13 3 13 9Q9 17 3 9Q1 3 10 2", sky)}
    </>
  ),
  Spherize: (
    <>
      {dot(8, 8, 7, blue)}
      {dot(6, 5, 3, sky)}
    </>
  ),
  Waves: (
    <>
      {line("M1 5Q5 1 8 5T15 5", blue, 2)}
      {line("M1 11Q5 7 8 11T15 11", teal, 2)}
    </>
  ),
  "Red eye removal": (
    <>
      {shape("M1 8Q8 -2 15 8Q8 18 1 8Z", paper)}
      {dot(8, 8, 4, red)}
    </>
  ),
  Straighten: (
    <>
      {shape("M1 6L13 2L15 10L3 14Z", sky)}
      {line("M1 8H15", orange, 2)}
    </>
  ),
  "Julia fractal": (
    <>
      {dot(8, 8, 5, violet)}
      {dot(4, 4, 3, teal)}
      {dot(12, 12, 3, teal)}
    </>
  ),
  Turbulence: (
    <>
      {line("M2 13Q1 2 10 3T8 13Q3 12 8 7", blue, 3)}
      {dot(8, 7, 2, gold)}
    </>
  ),
  Halftone: (
    <>
      {dot(4, 4, 3, ink)}
      {dot(12, 4, 3, blue)}
      {dot(4, 12, 2, blue)}
      {dot(12, 12, 1, ink)}
    </>
  ),

  Exposure: (
    <>
      {shape("M1 1H15V15H1Z", paper)}
      {shape("M1 15L15 1V15Z", blue)}
      {line("M3 5H7M5 3V7", ink)}
      {line("M9 12H13", paper)}
    </>
  ),
  "Temperature and Tint": (
    <>
      {shape("M1 2H7V14H1Z", sky)}
      {shape("M9 2H15V14H9Z", orange)}
      {dot(8, 8, 3, red, ink)}
    </>
  ),
  "Brightness / Contrast": (
    <>
      {line("M8 1V15M1 8H15M3 3L13 13M3 13L13 3", orange, 2)}
      {dot(8, 8, 4.5, gold, "#b86a12")}
      {shape("M8 3.5A4.5 4.5 0 0 1 8 12.5Z", ink)}
    </>
  ),
  "Hue / Saturation": (
    <>
      {dot(8, 5, 4.5, red, "#ae3a43")}
      {dot(5, 10, 4.5, blue, "#2869a7")}
      {dot(11, 10, 4.5, green, "#478933")}
      {dot(8, 8, 2, gold)}
    </>
  ),
  Levels: (
    <>
      {shape("M1 14V8H5V14Z", blue)}
      {shape("M6 14V2H10V14Z", green)}
      {shape("M11 14V6H15V14Z", red)}
    </>
  ),
  Curves: (
    <>
      {shape("M1 1H15V15H1Z", sky)}
      {line("M2 13C12 13 4 3 14 3", blue, 2)}
      {dot(8, 8, 2, gold, ink)}
    </>
  ),
  "Auto level": (
    <>
      {line("M2 14L9 7", ink, 4)}
      {line("M2 14L6 10", blue, 2)}
      {spark}
      {dot(3, 3, 1.5, orange)}
    </>
  ),
  "Black and white": (
    <>
      {dot(8, 8, 6.7, paper, ink)}
      {shape("M8 1.3A6.7 6.7 0 0 0 8 14.7Z", "#212933")}
      {line("M8 2V14", "#91a0b2", 1)}
    </>
  ),
  "Invert colors": (
    <>
      {shape("M1 1H10V10H1Z", orange)}
      {shape("M6 6H15V15H6Z", blue)}
      {shape("M6 6H10V10H6Z", paper)}
    </>
  ),
  "Invert alpha": (
    <>
      {shape("M8 1Q19 14 8 15Q-3 14 8 1Z", sky)}
      {shape("M8 1Q19 14 8 15Z", blue)}
      {dot(6, 10, 1.5, paper)}
    </>
  ),
  Sepia: (
    <>
      {shape("M1 1H15V15H1Z", "#ffe4aa", "#925e30")}
      {dot(11, 5, 2, "#d78a3d")}
      {shape("M2 12L6 5L10 10L12 8L14 13H2Z", "#976037", "#684426")}
    </>
  ),
  Posterize: (
    <>
      {shape("M1 1H15V15H1Z", gold)}
      {shape("M1 15V9H5V5H10V1H15V15Z", red)}
      {shape("M5 15V12H10V8H15V15Z", violet)}
    </>
  ),
  Alignment: (
    <>
      {line("M8 1V15", red)}
      {shape("M2 3H14V7H2Z", sky)}
      {shape("M4 9H12V13H4Z", blue)}
    </>
  ),
  "Drop shadow": (
    <>
      {shape("M5 5H15V15H5Z", "#8495aa", "none")}
      {shape("M1 1H11V11H1Z", gold)}
    </>
  ),
  "Motion blur": (
    <>
      {line("M1 4H11M3 8H10M1 12H11", sky, 2)}
      {line("M6 5H12M5 11H12", blue, 2)}
      {dot(11, 8, 4, teal, ink)}
    </>
  ),
  "Radial blur": (
    <>
      {line("M2 8A6 6 0 0 1 12 3", blue, 2.5)}
      {line("M14 8A6 6 0 0 1 4 13", teal, 2.5)}
      {dot(8, 8, 3, sky, ink)}
    </>
  ),
  "Zoom blur": (
    <>
      {line("M1 1L5 5M15 1L11 5M1 15L5 11M15 15L11 11", blue, 2)}
      {line("M8 1V4M1 8H4M12 8H15M8 12V15", teal)}
      {dot(8, 8, 3, gold, ink)}
    </>
  ),
  "Surface blur": (
    <>
      {shape("M1 2H15V14H1Z", sky)}
      {shape("M1 11Q5 11 8 7T15 4V14H1Z", teal)}
      {dot(5, 5, 1.7, paper)}
    </>
  ),
  Median: (
    <>
      {shape("M1 2H15V14H1Z", sky)}
      {line("M4 5V11M12 5V11", blue, 2)}
      {shape("M6 3H10V13H6Z", gold)}
    </>
  ),
  "Reduce noise": (
    <>
      {dot(3, 3, 1.5, red)}
      {dot(8, 5, 1.5, blue)}
      {dot(4, 9, 1.5, teal)}
      {shape("M6 11H15V14H6Z", green)}
      {line("M10 8L12 6L14 8", ink)}
    </>
  ),
  Glow: (
    <>
      {dot(8, 8, 7, "#ffdc99")}
      {shape("M8 1L10 6L15 8L10 10L8 15L6 10L1 8L6 6Z", paper, orange)}
    </>
  ),
  "Soften portrait": (
    <>
      {shape("M1 15Q1 9 8 9T15 15Z", violet)}
      {dot(8, 5, 4, "#ffd2aa", ink)}
      {line("M2 2V6M0 4H4", gold)}
    </>
  ),
  "Pencil sketch": (
    <>
      {line("M1 14H10L14 12", blue)}
      {shape("M2 12L4 7L11 1L15 5L8 11Z", gold)}
      {shape("M2 12L4 7L8 11Z", paper)}
      {line("M10 3L13 6", red, 2)}
    </>
  ),
  "Ink sketch": (
    <>
      {shape("M2 14L4 5L10 2L14 6L11 12Z", sky)}
      {line("M2 14L8 8M9 2L14 7", ink, 2)}
      {dot(8, 8, 1.6, ink)}
    </>
  ),
  "Oil painting": (
    <>
      {shape("M2 14Q4 11 3 9Q4 5 9 7L10 10Q9 15 2 14Z", orange)}
      {shape("M7 6L12 1Q15 0 15 4L10 10Z", blue)}
      {line("M2 14L6 12", red, 2)}
    </>
  ),
  Twist: (
    <>
      {dot(8, 8, 7, sky)}
      {line(
        "M2 10C-1 2 12 -2 14 7C16 15 4 17 4 9C4 4 12 4 10 9L8 10",
        violet,
        2,
      )}
    </>
  ),
  Bulge: (
    <>
      {dot(8, 8, 7, teal, ink)}
      {line("M8 1Q1 8 8 15Q15 8 8 1M1 8H15", paper, 1)}
      {dot(5, 4, 1.5, paper)}
    </>
  ),
  "Tile reflection": (
    <>
      {shape("M1 3L7 1L15 3V13L7 15L1 13Z", sky)}
      {shape("M7 1L15 3V13L7 15Z", blue)}
      {line("M1 9L7 7L15 9", paper)}
    </>
  ),
  "Frosted glass": (
    <>
      {shape("M1 1H15V15H1Z", sky)}
      {line("M8 2V14M3 5L13 11M3 11L13 5", blue, 2)}
      {dot(8, 8, 2, paper)}
    </>
  ),
  Outline: (
    <>
      {shape("M1 14L6 2L15 14Z", gold)}
      {shape("M5 12L7 7L11 12Z", paper)}
    </>
  ),
  Relief: (
    <>
      {shape("M1 13L6 2H10L15 13Z", sky)}
      {shape("M6 2L10 2L15 13H11Z", violet)}
      {line("M1 14H15", ink, 2)}
    </>
  ),
  "Ordered dither": (
    <>
      {shape("M1 1H15V15H1Z", sky)}
      {[3, 8, 13].map((x) =>
        [3, 8, 13].map((y) =>
          dot(x, y, x === 3 ? 2 : 1.4, (x + y) % 2 ? blue : ink),
        ),
      )}
    </>
  ),
  Clouds: (
    <>
      {dot(11, 5, 4, gold, orange)}
      {shape("M4 14C0 14 0 8 4 8C4 2 12 3 12 9C16 9 16 14 12 14Z", sky)}
    </>
  ),
  "Mandelbrot fractal": (
    <>
      {shape("M1 1H15V15H1Z", violet)}
      {dot(10, 8, 4.5, ink)}
      {dot(4, 8, 2.5, ink)}
      {dot(8, 3, 1.6, gold)}
      {dot(8, 13, 1.6, teal)}
    </>
  ),
  "Gaussian blur": (
    <>
      {dot(8, 8, 7, "#d9edff")}
      {dot(8, 8, 5.5, "#92d6f7")}
      {dot(8, 8, 3.5, blue)}
      {dot(8, 8, 1.7, "#3058a7")}
    </>
  ),
  "Box blur": (
    <>
      {shape("M1 1H15V15H1Z", "#d2f2ed", "#93d9d2")}
      {shape("M3 3H13V13H3Z", teal, "none")}
      {shape("M6 6H10V10H6Z", "#217c9d", "none")}
    </>
  ),
  Sharpen: (
    <>
      {shape("M1 14L9 1L15 14Z", sky)}
      {shape("M9 1L15 14H7Z", blue)}
      {line("M2 14H14", orange, 2)}
    </>
  ),
  Pixelate: (
    <>
      {shape("M1 1H7V7H1Z", gold)}
      {shape("M9 1H15V7H9Z", red)}
      {shape("M1 9H7V15H1Z", teal)}
      {shape("M9 9H15V15H9Z", violet)}
    </>
  ),
  "Add noise": (
    <>
      {shape("M1 1H15V15H1Z", sky)}
      {line("M3 4H5M10 7H13M6 12H8", ink, 2)}
      {line("M7 6H9M11 12H13M3 9H5", red, 2)}
      {line("M10 3H12M6 9H9", blue, 2)}
    </>
  ),
  Emboss: (
    <>
      {shape("M1 6L8 1L15 6L8 10Z", paper)}
      {shape("M1 6L8 10V15L1 11Z", sky)}
      {shape("M8 10L15 6V11L8 15Z", "#758dab")}
    </>
  ),
  "Edge detect": (
    <>
      {shape("M1 1H15V15H1Z", ink)}
      {line("M3 13V8H7V4H13", teal, 2)}
      {line("M6 13V11H10V7H13", gold)}
    </>
  ),
  Vignette: (
    <>
      {shape("M1 1H15V15H1Z", "#403864")}
      {dot(8, 8, 6, violet)}
      {dot(8, 8, 4, "#ffcd9c")}
      {dot(8, 8, 2, paper)}
    </>
  ),
} satisfies Record<Filter, ComponentChildren>;

const artwork: Record<string, ComponentChildren> = {
  ...file,
  ...edit,
  ...view,
  ...image,
  ...layers,
  ...filters,
  "Last adjustment or effect": (
    <>
      {view.History}
      {spark}
    </>
  ),
};

export function MenuArtwork({ label }: { label: string }) {
  const art = label.startsWith("Repeat ") ? (
    <>
      {artwork[label.slice(7)]}
      <g transform="translate(5 5) scale(.7)">{arrow}</g>
    </>
  ) : (
    artwork[label]
  );
  return (
    <svg
      class="menu-artwork"
      viewBox="0 0 16 16"
      aria-hidden="true"
      stroke-linejoin="round"
      stroke-linecap="round"
    >
      {art}
    </svg>
  );
}
