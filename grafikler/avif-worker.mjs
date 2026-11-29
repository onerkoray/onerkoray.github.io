import encoder from "../vendor/avif/2.1.1/avif_enc.mjs";

self.onmessage = async ({ data: { width, height, rgba } }) => {
  try {
    const wasm = await encoder({
      locateFile: () => new URL("../vendor/avif/2.1.1/avif_enc.d9f2a95164362af4.wasm", import.meta.url).href
    });
    const bytes = wasm.encode(new Uint8Array(rgba), width, height, {
      quality: 82, qualityAlpha: -1, denoiseLevel: 0, tileColsLog2: 0, tileRowsLog2: 0,
      speed: 8, subsample: 3, chromaDeltaQ: false, sharpness: 0, tune: 0,
      enableSharpYUV: false, bitDepth: 8, lossless: false
    });
    if (!bytes) throw new Error("AVIF kodlanamadı.");
    const result = bytes.slice().buffer;
    self.postMessage(result, [result]);
  } catch {
    self.postMessage(null);
  }
};
