import { useRef } from "preact/hooks";
import type { JSX } from "preact";
import { filters, type Filter } from "../core/filters";

type Settings = { values: number[]; set: (v: number[]) => void };
const clamp = (v: number, min = 0, max = 255) =>
  Math.min(max, Math.max(min, Math.round(v)));
function drag(update: (x: number, y: number, start: boolean) => void) {
  function move(e: JSX.TargetedPointerEvent<SVGSVGElement>) {
    const el = e.currentTarget,
      start = e.type === "pointerdown";
    if (start) {
      if (e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
    } else if (!el.hasPointerCapture(e.pointerId) || !e.buttons) return;
    const b = el.getBoundingClientRect();
    update(
      (e.clientX - b.left) / b.width,
      (e.clientY - b.top) / b.height,
      start,
    );
  }
  return { onPointerDown: move, onPointerMove: move };
}
export function Angle({
  values,
  set,
  index,
  min,
  max,
}: Settings & { index: number; min: number; max: number }) {
  const a = (values[index] * Math.PI) / 180;
  return (
    <svg
      class="angle-pad"
      aria-label="Angle dial"
      viewBox="0 0 100 100"
      {...drag((x, y) => {
        const degrees = (Math.atan2(y - 0.5, x - 0.5) * 180) / Math.PI;
        const next = values.slice();
        next[index] = clamp(degrees, min, max);
        set(next);
      })}
    >
      <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" />
      <path d="M3 50H97M50 3V97" stroke="#a6b6ca" />
      <line
        x1="50"
        y1="50"
        x2={50 + 44 * Math.cos(a)}
        y2={50 + 44 * Math.sin(a)}
        stroke="#196bd5"
        stroke-width="4"
      />
      <circle
        cx={50 + 44 * Math.cos(a)}
        cy={50 + 44 * Math.sin(a)}
        r="6"
        fill="#196bd5"
      />
    </svg>
  );
}
export function Position({
  values,
  set,
  index,
  kind,
}: Settings & { index: number; kind: Filter }) {
  const params = filters[kind];
  const coords = [index, index + 1].map(
    (i) => (100 * (values[i] - params[i][1])) / (params[i][2] - params[i][1]),
  );
  return (
    <svg
      class="position-pad"
      aria-label="Position pad"
      viewBox="0 0 100 100"
      {...drag((x, y) => {
        const next = values.slice();
        [x, y].forEach((n, j) => {
          const [, min, max] = params[index + j];
          next[index + j] = clamp(min + n * (max - min), min, max);
        });
        set(next);
      })}
    >
      <path
        d="M0 0H100V100H0Z M50 0V100 M0 50H100"
        fill="none"
        stroke="#a6b6ca"
      />
      <path d={`M0 ${coords[1]}H100M${coords[0]} 0V100`} stroke="#196bd5" />
      <circle cx={coords[0]} cy={coords[1]} r="4" fill="#196bd5" />
    </svg>
  );
}
export function TonePlot({
  values: v,
  set,
  levels,
  histogram,
}: Settings & { levels: boolean; histogram: string }) {
  const active = useRef(0);
  const [lo, hi, gamma] = v;
  const mid = lo + (hi - lo) * 0.5 ** (gamma / 100);
  const handles = [lo, mid, hi];
  return (
    <>
      <svg
        class="curve-plot"
        viewBox="0 0 255 255"
        aria-label={levels ? "Input levels" : "Tone curve"}
        onContextMenu={(e) => {
          e.preventDefault();
          if (levels) return;
          const b = e.currentTarget.getBoundingClientRect();
          const x = (255 * (e.clientX - b.left)) / b.width,
            y = 255 - (255 * (e.clientY - b.top)) / b.height;
          for (let i = 2; i < v.length - 2; i += 2)
            if (Math.hypot(x - v[i], y - v[i + 1]) < 12) {
              set([...v.slice(0, i), ...v.slice(i + 2)]);
              break;
            }
        }}
        {...drag((a, b, start) => {
          const x = clamp(a * 255),
            y = clamp((1 - b) * 255),
            next = v.slice();
          if (levels) {
            if (start)
              active.current = handles.reduce(
                (best, n, i) =>
                  Math.abs(n - x) < Math.abs(handles[best] - x) ? i : best,
                0,
              );
            if (active.current === 0) next[0] = Math.min(x, hi - 1);
            else if (active.current === 2) next[1] = Math.max(x, lo + 1);
            else
              next[2] = clamp(
                -100 * Math.log2(Math.max(0.001, (x - lo) / (hi - lo))),
                10,
                300,
              );
          } else {
            if (start) {
              let i = 0;
              while (i < v.length - 2 && v[i] < x) i += 2;
              if (i && x - v[i - 2] < v[i] - x) i -= 2;
              if (Math.abs(v[i] - x) > 7) {
                if (v[i] < x) i += 2;
                next.splice(i, 0, x, y);
              }
              active.current = i;
            }
            const i = active.current;
            if (i > 0 && i < next.length - 2)
              next[i] = clamp(x, next[i - 2] + 1, next[i + 2] - 1);
            next[i + 1] = y;
          }
          set(next);
        })}
      >
        <path d={histogram} fill="#a3bbd3" opacity=".55" />
        <path
          stroke="#ccd7e4"
          fill="none"
          d="M0 0H255V255H0Z M64 0V255 M128 0V255 M192 0V255 M0 64H255 M0 128H255 M0 192H255 M0 255L255 0"
        />
        {levels ? (
          <>
            <polyline
              fill="none"
              stroke="#196bd5"
              stroke-width="2"
              points={Array.from(
                { length: 256 },
                (_, x) =>
                  x +
                  "," +
                  (255 -
                    v[3] -
                    (v[4] - v[3]) *
                      Math.min(
                        1,
                        Math.max(0, (x - lo) / Math.max(1, hi - lo)),
                      ) **
                        (100 / gamma)),
              ).join(" ")}
            />
            {handles.map((x, i) => (
              <g>
                <path
                  d={`M${x} 0V255`}
                  stroke="#196bd5"
                  stroke-dasharray="5 4"
                />
                <path
                  d={`M${x} 239l-8 16h16Z`}
                  fill={["black", "gray", "white"][i]}
                  stroke="#196bd5"
                />
              </g>
            ))}
          </>
        ) : (
          <>
            <polyline
              fill="none"
              stroke="#196bd5"
              stroke-width="3"
              points={v.map((n, i) => (i % 2 ? 255 - n : n)).join(" ")}
            />
            {v.map((n, i) =>
              i % 2 ? null : (
                <circle cx={n} cy={255 - v[i + 1]} r="6" fill="#196bd5" />
              ),
            )}
          </>
        )}
      </svg>
      <small>
        {levels
          ? "Drag the black, gray or white point."
          : "Click to add a point. Drag to move it. Right-click an interior point to remove it."}
      </small>
    </>
  );
}
export function histogramPath({ data }: ImageData, mask?: Uint8Array) {
  const bins = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3] && (!mask || mask[i / 4]))
      bins[Math.round((data[i] + 2 * data[i + 1] + data[i + 2]) / 4)]++;
  const peak = Math.log1p(Math.max(1, ...bins));
  return (
    "M0 255 " +
    Array.from(
      bins,
      (count, i) => "L" + i + " " + (255 - (245 * Math.log1p(count)) / peak),
    ).join(" ") +
    " L255 255Z"
  );
}
