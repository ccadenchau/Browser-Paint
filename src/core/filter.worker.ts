import { processImage } from "./filters";
self.onmessage = ({ data: { image, kind, values, mask } }) => {
  const result = processImage(image, kind, values, mask);
  self.postMessage(result, { transfer: [result.data.buffer] });
};
