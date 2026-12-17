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
  const art = label.startsWith("Reopen ") ? (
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
