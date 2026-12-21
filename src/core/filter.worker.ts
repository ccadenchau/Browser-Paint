import { processImage, type Filter } from "./filters";
// Preview requests after the first one send only settings.
let original: ImageData, selection: Uint8Array | undefined;
self.onmessage = ({
  data,
}: {
  data: {
    image?: ImageData;
    kind: Filter;
    values: number[];
    mask?: Uint8Array;
    preview?: boolean;
  };
}) => {
  if (data.image) {
    original = data.image;
    selection = data.mask;
  }
  const input = data.preview
    ? new ImageData(original.data.slice(), original.width, original.height)
    : original;
  const result = processImage(input, data.kind, data.values, selection);
  self.postMessage(result, { transfer: [result.data.buffer] });
};
