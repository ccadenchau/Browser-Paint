import { shapePaths } from "../core/shapes";
export function ShapePreview({ shape }: { shape: string }) {
  return (
    <svg class="shape-preview" viewBox="-10 -10 120 120" aria-hidden="true">
      <path
        d={shapePaths[shape]}
        fill-rule="evenodd"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  );
}
