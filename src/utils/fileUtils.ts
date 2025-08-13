import JSZip from "jszip";
import { saveAs } from "file-saver";
import { CroppedPhoto } from "../types";
import { initializeImageMagick, MagickImage } from "@imagemagick/magick-wasm";

let magickInitialized = false;

const initializeMagick = async () => {
  if (!magickInitialized) {
    const wasmBytes = await fetch("/magick.wasm").then((res) =>
      res.arrayBuffer()
    );
    await initializeImageMagick(wasmBytes);
    magickInitialized = true;
  }
};

// Create thumbnail from canvas (fast, small version for UI)
export const createThumbnail = (
  canvas: HTMLCanvasElement,
  maxSize: number = 200
): string => {
  const thumbnailCanvas = document.createElement("canvas");
  const ctx = thumbnailCanvas.getContext("2d")!;

  // Calculate thumbnail dimensions maintaining aspect ratio
  const { width, height } = canvas;
  const aspectRatio = width / height;

  if (width > height) {
    thumbnailCanvas.width = Math.min(maxSize, width);
    thumbnailCanvas.height = thumbnailCanvas.width / aspectRatio;
  } else {
    thumbnailCanvas.height = Math.min(maxSize, height);
    thumbnailCanvas.width = thumbnailCanvas.height * aspectRatio;
  }

  // Draw scaled down version
  ctx.drawImage(canvas, 0, 0, thumbnailCanvas.width, thumbnailCanvas.height);

  return thumbnailCanvas.toDataURL("image/png", 0.7); // Compressed thumbnail
};

// Fast thumbnail rotation (for immediate UI feedback)
export const rotateThumbnail = (
  thumbnailDataUrl: string,
  degrees: number
): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d")!;

      const angleRad = (degrees * Math.PI) / 180;

      // Set canvas dimensions based on rotation
      if (degrees % 180 === 0) {
        canvas.width = img.width;
        canvas.height = img.height;
      } else {
        canvas.width = img.height;
        canvas.height = img.width;
      }

      // Rotate and draw
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(angleRad);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);

      resolve(canvas.toDataURL("image/png", 0.7));
    };
    img.src = thumbnailDataUrl;
  });
};

// Rotate full image using canvas (for downloads) - reliable approach
export const rotateImageInWorker = (
  blob: Blob,
  degrees: number
): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;

        const angleRad = (degrees * Math.PI) / 180;

        // Calculate new dimensions
        if (degrees % 180 === 0) {
          canvas.width = img.width;
          canvas.height = img.height;
        } else {
          canvas.width = img.height;
          canvas.height = img.width;
        }

        // Rotate and draw
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(angleRad);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);

        // Convert to blob
        canvas.toBlob((rotatedBlob) => {
          if (rotatedBlob) {
            console.log(`Successfully rotated image by ${degrees} degrees`);
            resolve(rotatedBlob);
          } else {
            reject(new Error("Failed to create rotated blob"));
          }
        }, "image/png");
      } catch (error) {
        console.error("Canvas rotation error:", error);
        reject(error);
      }
    };

    img.onerror = () => reject(new Error("Failed to load image for rotation"));
    img.src = URL.createObjectURL(blob);
  });
};

export const rotateImageBlob = async (
  blob: Blob,
  degrees: number
): Promise<Blob> => {
  await initializeMagick();

  const arrayBuffer = await blob.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);

  const image = MagickImage.create();
  image.read(uint8Array);

  // Rotate the image
  image.rotate(degrees);

  // Write back to blob
  const rotatedData = image.write((data) => new Uint8Array(data));
  image.dispose();

  return new Blob([rotatedData], { type: "image/png" });
};

export const generateCachedDataUrl = (canvas: HTMLCanvasElement): string => {
  return canvas.toDataURL("image/png", 0.8); // Slightly compressed for performance
};

export const selectFolder = async (): Promise<File[]> => {
  // Try File System Access API first (Chrome/Edge)
  if ("showDirectoryPicker" in window) {
    try {
      const dirHandle = await (window as any).showDirectoryPicker({
        mode: "read",
      });

      const files: File[] = [];
      for await (const [, fileHandle] of dirHandle.entries()) {
        if (fileHandle.kind === "file") {
          const file = await fileHandle.getFile();
          if (file.type.startsWith("image/")) {
            files.push(file);
          }
        }
      }
      return files;
    } catch (error) {
      console.error("Directory picker failed:", error);
    }
  }

  // Fallback to input with webkitdirectory
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.webkitdirectory = true;
    input.accept = "image/*";

    input.onchange = (e) => {
      const files = Array.from((e.target as HTMLInputElement).files || []);
      resolve(files.filter((file) => file.type.startsWith("image/")));
    };

    input.click();
  });
};

export const downloadPhoto = async (photo: CroppedPhoto) => {
  const fileName = `${photo.originalFileName}_crop_${photo.cropIndex + 1}.png`;

  // If the photo has rotation, apply it to the blob before download
  if (photo.rotation && photo.rotation % 360 !== 0) {
    console.log(
      `Applying rotation of ${photo.rotation} degrees to ${fileName}`
    );
    try {
      const rotatedBlob = await rotateImageInWorker(photo.blob, photo.rotation);
      console.log(`Successfully rotated ${fileName}`);
      saveAs(rotatedBlob, fileName);
    } catch (error) {
      console.error("Failed to rotate image for download:", error);
      // Fallback to original blob
      saveAs(photo.blob, fileName);
    }
  } else {
    console.log(`No rotation needed for ${fileName}`);
    saveAs(photo.blob, fileName);
  }
};

export const downloadAllPhotos = async (photos: CroppedPhoto[]) => {
  const zip = new JSZip();

  console.log(`Processing ${photos.length} photos for zip download`);

  // Process photos with rotation if needed
  const promises = photos.map(async (photo) => {
    const fileName = `${photo.originalFileName}_crop_${
      photo.cropIndex + 1
    }.png`;

    if (photo.rotation && photo.rotation % 360 !== 0) {
      console.log(
        `Applying rotation of ${photo.rotation} degrees to ${fileName} for zip`
      );
      try {
        const rotatedBlob = await rotateImageInWorker(
          photo.blob,
          photo.rotation
        );
        console.log(`Successfully rotated ${fileName} for zip`);
        return { fileName, blob: rotatedBlob };
      } catch (error) {
        console.error(`Failed to rotate ${fileName}:`, error);
        return { fileName, blob: photo.blob };
      }
    } else {
      console.log(`No rotation needed for ${fileName} in zip`);
      return { fileName, blob: photo.blob };
    }
  });

  const processedPhotos = await Promise.all(promises);

  processedPhotos.forEach(({ fileName, blob }) => {
    zip.file(fileName, blob);
  });

  const zipBlob = await zip.generateAsync({ type: "blob" });
  saveAs(zipBlob, "cropped_photos.zip");
};

export const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> => {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob!);
    }, "image/png");
  });
};
