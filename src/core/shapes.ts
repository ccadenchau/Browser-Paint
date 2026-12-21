// A single 100 × 100 coordinate system keeps menu previews and raster paths in sync.
function polygon(sides: number, star = false) {
  const count = star ? sides * 2 : sides;
  const points = Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count,
      r = star && i % 2 ? 0.44 : 1;
    return [Math.sin(angle) * r, -Math.cos(angle) * r];
  });
  const axes = [0, 1].map((axis) => {
    const values = points.map((p) => p[axis]),
      min = Math.min(...values);
    return values.map((v) => (100 * (v - min)) / (Math.max(...values) - min));
  });
  return (
    "M" + points.map((_, i) => axes[0][i] + "," + axes[1][i]).join("L") + "Z"
  );
}

function gear() {
  const points = Array.from({ length: 32 }, (_, i) => {
    const t = ((i - 0.5) * Math.PI) / 16,
      r = i % 4 < 2 ? 50 : 38;
    return [50 + r * Math.cos(t), 50 + r * Math.sin(t)].join(",");
  });
  return (
    "M" + points.join("L") + "Z M67 50A17 17 0 1 0 33 50A17 17 0 1 0 67 50Z"
  );
}
export const shapePaths: Record<string, string> = {
  Rectangle: "M0 0H100V100H0Z",
  "Rounded rectangle":
    "M20 0H80Q100 0 100 20V80Q100 100 80 100H20Q0 100 0 80V20Q0 0 20 0Z",
  Ellipse: "M100 50A50 50 0 1 0 0 50A50 50 0 1 0 100 50Z",
  Diamond: polygon(4),
  Trapezoid: "M20 0H80L100 100H0Z",
  Parallelogram: "M25 0H100L75 100H0Z",
  Triangle: polygon(3),
  "Right triangle": "M0 0L100 100H0Z",
  Pentagon: polygon(5),
  Hexagon: polygon(6),
  Heptagon: polygon(7),
  Octagon: polygon(8),
  "Three-point star": polygon(3, true),
  "Four-point star": polygon(4, true),
  "Five-point star": polygon(5, true),
  "Six-point star": polygon(6, true),
  Arrow: "M0 30H55V0L100 50L55 100V70H0Z",
  "Notched arrow": "M0 25H55V0L100 50L55 100V75H0L16 50Z",
  "Pentagon arrow": "M0 0H60L100 50L60 100H0Z",
  "Chevron arrow": "M0 0H60L100 50L60 100H0L40 50Z",
  "Rectangular callout": "M0 0H100V74H48L18 100L25 74H0Z",
  "Rounded rectangle callout":
    "M15 0H85Q100 0 100 15V59Q100 74 85 74H48L18 100L25 74H15Q0 74 0 59V15Q0 0 15 0Z",
  "Ellipse callout": "M24 72C-19 51 -2 0 50 0C115 0 118 80 50 80L15 100Z",
  "Cloud callout":
    "M22 66C0 68 -7 39 11 34C2 11 27 3 37 12C45 -6 74 -2 76 15C95 10 103 25 95 39C109 56 90 73 74 65C66 81 41 78 37 68Q29 74 22 66Z M29 82A7 7 0 1 0 15 82A7 7 0 1 0 29 82Z M15 96A4 4 0 1 0 7 96A4 4 0 1 0 15 96Z",
  "Lightning bolt": "M47 0H96L57 40H100L13 100L38 55H0Z",
  "Check mark": "M0 53L15 36L39 62L85 0L100 15L39 100Z",
  Multiply:
    "M0 19L19 0L50 31L81 0L100 19L69 50L100 81L81 100L50 69L19 100L0 81L31 50Z",
  Gear: gear(),
  Heart:
    "M50 100C41 87 0 58 0 29C0 -4 35 -10 50 17C65 -10 100 -4 100 29C100 58 59 87 50 100Z",
};
