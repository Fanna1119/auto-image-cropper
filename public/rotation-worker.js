// Service Worker for background image rotation
// Canvas-based rotation function (faster than ImageMagick for simple rotations)
const rotateImageBlob = async (blob, degrees) => {
  return new Promise((resolve, reject) => {
    try {
      const img = new Image();
      img.onload = () => {
        const canvas = new OffscreenCanvas(img.width, img.height);
        const ctx = canvas.getContext("2d");

        const angleRad = (degrees * Math.PI) / 180;

        // Calculate new dimensions
        if (degrees % 180 === 0) {
          canvas.width = img.width;
          canvas.height = img.height;
        } else {
          canvas.width = img.height;
          canvas.height = img.width;
        }

        // Rotate
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(angleRad);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);

        // Convert back to blob
        canvas.convertToBlob({ type: "image/png" }).then(resolve).catch(reject);
      };

      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = URL.createObjectURL(blob);
    } catch (error) {
      reject(error);
    }
  });
};

// Listen for messages from main thread
self.addEventListener("message", async (event) => {
  const { type, data, id } = event.data;

  try {
    switch (type) {
      case "ROTATE_IMAGE":
        const { blob, degrees } = data;
        const rotatedBlob = await rotateImageBlob(blob, degrees);

        self.postMessage({
          type: "ROTATION_COMPLETE",
          id,
          data: { rotatedBlob },
        });
        break;

      default:
        console.warn("Unknown message type:", type);
    }
  } catch (error) {
    self.postMessage({
      type: "ROTATION_ERROR",
      id,
      error: error.message,
    });
  }
});
