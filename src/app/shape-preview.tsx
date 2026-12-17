const paths: Record<string, string> = {
  Rectangle: "M2 3H14V13H2Z",
  "Rounded rectangle":
    "M5 3H11Q14 3 14 6V10Q14 13 11 13H5Q2 13 2 10V6Q2 3 5 3Z",
  Triangle: "M8 2L14 13H2Z",
  Diamond: "M8 2L14 8L8 14L2 8Z",
  Pentagon: "M8 2L14 6.4L11.7 14H4.3L2 6.4Z",
  Hexagon: "M5 2H11L15 8L11 14H5L1 8Z",
  Star: "M8 1.5L9.6 5.9L14.5 6.1L10.6 9.2L12 14L8 11.2L4 14L5.4 9.2L1.5 6.1L6.4 5.9Z",
};

export function ShapePreview({ shape }: { shape: string }) {
  return (
    <svg class="shape-preview" viewBox="0 0 16 16" aria-hidden="true">
      {shape === "Ellipse" ? (
        <ellipse cx="8" cy="8" rx="6" ry="5" />
      ) : (
        <path d={paths[shape]} />
      )}
    </svg>
  );
}
