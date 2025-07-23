import {
  initializeImageMagick,
  MagickImage,
  Percentage,
} from "@imagemagick/magick-wasm";

let initialized = false;

export async function detectAndCropPhotos(
  imageElement: HTMLImageElement
): Promise<HTMLCanvasElement[]> {
  if (!initialized) {
    const wasmBytes = await fetch("/magick.wasm").then((res) =>
      res.arrayBuffer()
    );
    await initializeImageMagick(wasmBytes);
    initialized = true;
  }

  // Step 1: Render imageElement to PNG Uint8Array
  const canvas = document.createElement("canvas");
  canvas.width = imageElement.naturalWidth;
  canvas.height = imageElement.naturalHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(imageElement, 0, 0);

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/png")
  );
  const arrbuff = await blob.arrayBuffer();

  // Step 2: Read it into Magick
  const image: MagickImage = await new Promise((resolve) => {
    const img = MagickImage.create();
    img.read(new Uint8Array(arrbuff));
    resolve(img);
  });

  image.blur(0, 0.5); // Optional: light blur to reduce scanner noise
  image.normalize(); // Spread histogram for better contrast
  image.threshold(new Percentage(80)); // Aggressive B&W separation

  const width = image.width;
  const height = image.height;

  // Step 4: Get pixels and identify dark clusters
  const boxes: { x1: number; y1: number; x2: number; y2: number }[] = [];

  image.getPixels((pixels) => {
    // console.log("Pixels length:", pixels.toByteArray);
    const data = pixels.toByteArray(0, 0, width, height, "RGBA");
    const visited = new Uint8Array(width * height); // Track visited pixels

    const isDark = (i: number) => data[i] < 100;

    const index = (x: number, y: number) => (y * width + x) * 4;

    // Flood fill to group dark areas
    function floodFill(x: number, y: number) {
      const queue = [[x, y]];
      let x1 = x,
        y1 = y,
        x2 = x,
        y2 = y;

      while (queue.length > 0) {
        const [cx, cy] = queue.pop()!;
        if (
          cx < 0 ||
          cy < 0 ||
          cx >= width ||
          cy >= height ||
          visited[cy * width + cx]
        )
          continue;

        const i = index(cx, cy);
        if (!isDark(i)) continue;

        visited[cy * width + cx] = 1;

        x1 = Math.min(x1, cx);
        y1 = Math.min(y1, cy);
        x2 = Math.max(x2, cx);
        y2 = Math.max(y2, cy);

        queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }

      const area = (x2 - x1) * (y2 - y1);
      if (area > 10000) {
        boxes.push({ x1, y1, x2, y2 });
      }
    }

    for (let y = 0; y < height; y += 4) {
      for (let x = 0; x < width; x += 4) {
        const i = index(x, y);
        if (!visited[y * width + x] && isDark(i)) {
          floodFill(x, y);
        }
      }
    }
  });

  image.dispose();

  // Step 5: Draw original image and overlay boxes
  const outCanvas = document.createElement("canvas");
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext("2d")!;
  outCtx.drawImage(imageElement, 0, 0);

  outCtx.strokeStyle = "red";
  outCtx.lineWidth = 4;
  boxes.forEach(({ x1, y1, x2, y2 }) => {
    outCtx.strokeRect(x1, y1, x2 - x1, y2 - y1);
  });

  return [outCanvas];
}
