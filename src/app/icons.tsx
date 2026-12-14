export type Tool =
  | "select"
  | "lasso"
  | "ellipseSelect"
  | "wand"
  | "movePixels"
  | "moveSelection"
  | "zoom"
  | "pan"
  | "bucket"
  | "gradient"
  | "brush"
  | "eraser"
  | "pencil"
  | "eyedropper"
  | "clone"
  | "recolor"
  | "text"
  | "line"
  | "shapes";
export const tools: { id: Tool; label: string; key: string }[] = [
  { id: "select", label: "Rectangle Select", key: "M" },
  { id: "movePixels", label: "Move Selected Pixels", key: "V" },
  { id: "lasso", label: "Lasso Select", key: "L" },
  { id: "moveSelection", label: "Move Selection", key: "S" },
  { id: "ellipseSelect", label: "Ellipse Select", key: "O" },
  { id: "zoom", label: "Zoom", key: "Z" },
  { id: "wand", label: "Magic Wand", key: "W" },
  { id: "pan", label: "Pan", key: "H" },
  { id: "bucket", label: "Paint Bucket", key: "G" },
  { id: "gradient", label: "Gradient", key: "D" },
  { id: "brush", label: "Paintbrush", key: "B" },
  { id: "eraser", label: "Eraser", key: "E" },
  { id: "pencil", label: "Pencil", key: "P" },
  { id: "eyedropper", label: "Color Picker", key: "I" },
  { id: "clone", label: "Clone Stamp", key: "C" },
  { id: "recolor", label: "Recolor", key: "R" },
  { id: "text", label: "Text", key: "T" },
  { id: "line", label: "Line / Curve", key: "N" },
  { id: "shapes", label: "Shapes", key: "U" },
];
export function ToolIcon({ id }: { id: Tool }) {
  const stroke = "#344b5d";
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      {id === "select" && (
        <>
          <rect
            x="5"
            y="5"
            width="22"
            height="22"
            rx="1"
            fill="#eaf5ff"
            stroke="#2787d2"
            stroke-width="2"
            stroke-dasharray="2 2"
          />
          <path
            d="M9 9h6M9 9v6M23 9h-6M23 9v6M9 23h6M9 23v-6M23 23h-6M23 23v-6"
            fill="none"
            stroke="#62a8e5"
            stroke-width="2"
          />
        </>
      )}
      {id === "movePixels" && (
        <>
          <path
            d="M16 3v26M3 16h26"
            fill="none"
            stroke="#36a4bd"
            stroke-width="2.5"
          />
          <path
            d="m16 3-4 5h8zM16 29l-4-5h8zM3 16l5-4v8zM29 16l-5-4v8z"
            fill="#64b94c"
            stroke={stroke}
            stroke-width=".8"
          />
          <rect
            x="11"
            y="11"
            width="10"
            height="10"
            rx="1"
            fill="#fff"
            stroke="#4788d5"
            stroke-width="1.5"
          />
        </>
      )}
      {id === "lasso" && (
        <>
          <path
            d="M6 12c2-7 17-9 21-2 4 7-6 12-13 12-8 0-12-5-8-10Z"
            fill="#dff3ff"
            stroke="#3289c5"
            stroke-width="2.2"
            stroke-dasharray="2.5 1.4"
          />
          <path d="M8 22v4" stroke="#557c96" stroke-width="2" />
          <circle cx="8" cy="27" r="2" fill="#f0a04b" stroke={stroke} />
        </>
      )}
      {id === "moveSelection" && (
        <>
          <path
            d="M7 10 16 3l9 7M7 22l9 7 9-7M10 7 3 16l7 9M22 7l7 9-7 9"
            fill="#f7f9fb"
            stroke="#4b91c9"
            stroke-width="2.2"
          />
          <rect
            x="11"
            y="11"
            width="10"
            height="10"
            fill="#dcecff"
            stroke="#3f6e9d"
            stroke-width="1.5"
          />
        </>
      )}
      {id === "ellipseSelect" && (
        <>
          <ellipse
            cx="16"
            cy="16"
            rx="11"
            ry="10"
            fill="#e4f3ff"
            stroke="#3589cf"
            stroke-width="2"
            stroke-dasharray="2 2"
          />
          <circle cx="16" cy="16" r="3" fill="#73b8ed" />
        </>
      )}
      {id === "zoom" && (
        <>
          <circle
            cx="13"
            cy="13"
            r="8"
            fill="#dff5ff"
            stroke="#4784b2"
            stroke-width="2.5"
          />
          <path d="m19 19 8 8" stroke="#55636d" stroke-width="4" />
          <path d="M9 13h8m-4-4v8" stroke="#338bd2" stroke-width="1.5" />
        </>
      )}
      {id === "wand" && (
        <>
          <path
            d="m7 24 13-13 5 5-13 13z"
            fill="#555b66"
            stroke="#344455"
            stroke-width="1.5"
          />
          <path d="m8 23 4 4" stroke="#f7d456" stroke-width="3" />
          <path
            d="m22 4 1.5 4.5L28 10l-4.5 1.5L22 16l-1.5-4.5L16 10l4.5-1.5zM8 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"
            fill="#f6d349"
            stroke="#d9932b"
            stroke-width=".8"
          />
        </>
      )}
      {id === "pan" && (
        <>
          <path
            d="M11 15V7a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-6a2 2 0 0 1 4 0v7-3a2 2 0 0 1 4 0v8c0 6-3 10-9 10h-2c-3 0-5-2-7-5l-4-5a2 2 0 0 1 3-3l3 3"
            fill="#ffd4a8"
            stroke="#9d693f"
            stroke-width="1.8"
          />
        </>
      )}
      {id === "bucket" && (
        <>
          <path
            d="m8 14 8-8 11 11-8 8z"
            fill="#c5d4df"
            stroke="#536879"
            stroke-width="1.8"
          />
          <path
            d="m5 17 10 10-4 3H5l-2-3z"
            fill="#84b9e2"
            stroke="#466c88"
            stroke-width="1.5"
          />
          <path d="M20 6c0-2 2-4 2-4s2 2 2 4a2 2 0 0 1-4 0" fill="#43badd" />
        </>
      )}
      {id === "gradient" && (
        <>
          <defs>
            <linearGradient id="tool-gradient" x1="0" x2="1" y1="1" y2="0">
              <stop stop-color="#1679db" />
              <stop offset=".5" stop-color="#31d4e4" />
              <stop offset="1" stop-color="#ffe45a" />
            </linearGradient>
          </defs>
          <rect
            x="4"
            y="5"
            width="24"
            height="22"
            rx="2"
            fill="url(#tool-gradient)"
            stroke="#3f6685"
            stroke-width="2"
          />
          <path
            d="M7 23 24 8"
            stroke="#fff"
            stroke-opacity=".7"
            stroke-width="1.5"
          />
        </>
      )}
      {id === "brush" && (
        <>
          <path
            d="m6 25 13-16 5 4L10 29l-5 1z"
            fill="#b97a46"
            stroke="#694d38"
            stroke-width="1.5"
          />
          <path
            d="m19 9 3-4c2-2 5 1 3 3l-3 5z"
            fill="#e9c34d"
            stroke="#755c31"
            stroke-width="1.5"
          />
          <path d="m6 25 4 4" stroke="#f4d48b" stroke-width="1.5" />
        </>
      )}
      {id === "eraser" && (
        <>
          <path
            d="m5 21 13-15a3 3 0 0 1 4 0l5 4a3 3 0 0 1 0 4L14 28H9l-4-4a3 3 0 0 1 0-3"
            fill="#f29bb2"
            stroke="#87566a"
            stroke-width="1.8"
          />
          <path d="m12 27 11-13" stroke="#fff" stroke-width="2" />
          <path d="M5 29h22" stroke="#497387" stroke-width="2" />
        </>
      )}
      {id === "pencil" && (
        <>
          <path
            d="m5 23 17-17 6 6-17 17-7 1z"
            fill="#ffd84c"
            stroke="#806531"
            stroke-width="1.5"
          />
          <path d="m5 23 6 6" stroke="#e77c46" stroke-width="2" />
          <path
            d="m22 6 2-2 6 6-2 2"
            fill="#e8eff3"
            stroke="#6a747a"
            stroke-width="1.2"
          />
          <path d="m5 30 2-7 5 5z" fill="#4b4f52" />
        </>
      )}
      {id === "eyedropper" && (
        <>
          <path
            d="m20 5 7 7-4 4-7-7z"
            fill="#8bc96b"
            stroke="#4e7847"
            stroke-width="1.5"
          />
          <path
            d="m17 9-9 9 6 6 9-9"
            fill="#b9d9e4"
            stroke="#506f7b"
            stroke-width="2"
          />
          <path
            d="m8 18-4 8 8-3"
            fill="#e6f0f2"
            stroke="#506f7b"
            stroke-width="1.5"
          />
          <path d="M5 27c2-2 4-3 7-4" stroke="#51a25c" stroke-width="2" />
        </>
      )}
      {id === "clone" && (
        <>
          <path
            d="M8 18h16l3 5v4H5v-4z"
            fill="#c2875a"
            stroke="#6d4a33"
            stroke-width="1.6"
          />
          <path
            d="M12 18v-7a4 4 0 0 1 8 0v7"
            fill="#deb18b"
            stroke="#765239"
            stroke-width="1.6"
          />
          <path d="M10 27h12" stroke="#ffe3bd" stroke-width="1.5" />
        </>
      )}
      {id === "recolor" && (
        <>
          <path
            d="m7 24 13-15 5 4-13 15H7z"
            fill="#72a5da"
            stroke="#395d7f"
            stroke-width="1.6"
          />
          <path
            d="m20 9 3-4c2-2 5 1 3 3l-3 5"
            fill="#ed78a2"
            stroke="#8b4e68"
            stroke-width="1.5"
          />
          <path d="M6 27c3-2 6-2 9 0" stroke="#f3d34b" stroke-width="2" />
        </>
      )}
      {id === "text" && (
        <>
          <path
            d="M6 6h20v5h-2l-1-2h-5v15h3v3H11v-3h3V9H9l-1 2H6z"
            fill="#fff"
            stroke="#526f87"
            stroke-width="1.6"
          />
          <path d="M14 10h4m-2 0v14" stroke="#4aa0d8" stroke-width="1.4" />
        </>
      )}
      {id === "line" && (
        <>
          <path d="M6 25 25 7" stroke="#4d6577" stroke-width="3" />
          <circle cx="6" cy="25" r="3" fill="#5da6df" stroke="#355f82" />
          <circle cx="25" cy="7" r="3" fill="#f1a552" stroke="#815d39" />
          <path
            d="M10 22c7 1 8-10 14-11"
            fill="none"
            stroke="#63b8c5"
            stroke-width="1.5"
            stroke-dasharray="2 2"
          />
        </>
      )}
      {id === "shapes" && (
        <>
          <rect
            x="3"
            y="15"
            width="11"
            height="12"
            fill="#b9e2f5"
            stroke="#4e8bb4"
            stroke-width="1.5"
          />
          <circle
            cx="17"
            cy="19"
            r="7"
            fill="#dfc4ee"
            stroke="#825fa1"
            stroke-width="1.5"
          />
          <path
            d="m22 28 5-12 5 12z"
            fill="#f3d274"
            stroke="#a47c30"
            stroke-width="1.5"
          />
        </>
      )}
    </svg>
  );
}
