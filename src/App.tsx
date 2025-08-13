import React, { useState } from "react";
import FolderSelector from "./components/FolderSelector";
import ProgressBar from "./components/ProgressBar";
import PhotoGrid from "./components/PhotoGrid";
import Controls from "./components/Controls";
import { useWindowSize } from "./hooks/useWindowSize";
import { detectAndCropPhotos } from "./utils/opencvUtils";
import {
  canvasToBlob,
  createThumbnail,
  rotateThumbnail,
} from "./utils/fileUtils";
import { CroppedPhoto, ProcessingProgress } from "./types";

function App() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [photos, setPhotos] = useState<CroppedPhoto[]>([]);
  const [progress, setProgress] = useState<ProcessingProgress>({
    current: 0,
    total: 0,
    currentFile: "",
  });

  const { width, height } = useWindowSize();

  const handleRotate = async (id: string) => {
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;

        const newRotation = ((p.rotation ?? 0) + 90) % 360;

        // Fast thumbnail rotation for immediate UI feedback
        if (p.thumbnail) {
          rotateThumbnail(p.thumbnail, 90).then((newThumbnail) => {
            setPhotos((currentPhotos) =>
              currentPhotos.map((photo) =>
                photo.id === id ? { ...photo, thumbnail: newThumbnail } : photo
              )
            );
          });
        }

        return {
          ...p,
          rotation: newRotation,
        };
      })
    );
  };

  const handleDelete = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const handleFolderSelect = async (files: File[]) => {
    setIsProcessing(true);
    setPhotos([]);
    setProgress({
      current: 0,
      total: files.length,
      currentFile: "",
    });

    const allCroppedPhotos: CroppedPhoto[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setProgress({
        current: i + 1,
        total: files.length,
        currentFile: file.name,
      });

      try {
        // Create image element for OpenCV processing
        const img = new Image();
        const imageUrl = URL.createObjectURL(file);

        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () =>
            reject(new Error(`Failed to load image: ${file.name}`));
          img.src = imageUrl;
        });

        // Detect and crop photos from the scanned image
        const croppedCanvases = await detectAndCropPhotos(img);

        // Convert canvases to blobs and create CroppedPhoto objects
        for (let j = 0; j < croppedCanvases.length; j++) {
          const canvas = croppedCanvases[j];
          const blob = await canvasToBlob(canvas);
          const thumbnail = createThumbnail(canvas);

          const croppedPhoto: CroppedPhoto = {
            id: `${file.name}-${j}`,
            originalFileName: file.name.replace(/\.[^/.]+$/, ""), // Remove extension
            cropIndex: j,
            canvas,
            blob,
            thumbnail,
          };

          allCroppedPhotos.push(croppedPhoto);
        }

        // Clean up
        URL.revokeObjectURL(imageUrl);

        // Update photos state incrementally for better UX
        setPhotos([...allCroppedPhotos]);
      } catch (error) {
        console.error(`Error processing ${file.name}:`, error);
      }
    }

    setIsProcessing(false);
  };

  const handleReset = () => {
    setPhotos([]);
    setProgress({ current: 0, total: 0, currentFile: "" });
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Controls
        photos={photos}
        onReset={handleReset}
        isProcessing={isProcessing}
      />

      <div className="flex-1 flex flex-col">
        {photos.length === 0 && !isProcessing && (
          <FolderSelector
            onFolderSelect={handleFolderSelect}
            isProcessing={isProcessing}
          />
        )}

        {isProcessing && (
          <div className="p-6">
            <ProgressBar progress={progress} />
          </div>
        )}

        {photos.length > 0 && (
          <div className="flex-1 p-6">
            <div className="mb-4">
              <h2 className="text-lg font-medium text-gray-800">
                Detected Photos ({photos.length})
              </h2>
              <p className="text-sm text-gray-600">
                Click "Download" on individual photos or use "Download All as
                ZIP" above.
              </p>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
              <PhotoGrid
                photos={photos}
                containerWidth={width - 80} // Account for padding
                containerHeight={height - 250} // Account for header and controls
                onRotate={handleRotate}
                onDelete={handleDelete}
              />
            </div>
          </div>
        )}
      </div>

      <div className="fixed bottom-4 right-4">
        <a
          href="https://x.com/Stephanlangveld"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-gray-500 hover:text-blue-500 transition-colors bg-white p-2 rounded-lg shadow-sm"
          title="Follow on X"
        >
          Follow me on
          <img
            className="h-5 w-5"
            src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNTEiIGhlaWdodD0iMjU2IiB2aWV3Qm94PSIwIDAgMjUxIDI1NiI+PHBhdGggZD0iTTE0OS4wNzkgMTA4LjM5OUwyNDIuMzMgMGgtMjIuMDk4bC04MC45NyA5NC4xMkw3NC41OSAwSDBsOTcuNzk2IDE0Mi4zMjhMMCAyNTZoMjIuMWw4NS41MDctOTkuMzk1TDE3NS45MDUgMjU2aDc0LjU5TDE0OS4wNzMgMTA4LjM5OXpNMTE4LjgxIDE0My41OGwtOS45MDktMTQuMTcybC03OC44NC0xMTIuNzczaDMzLjk0M2w2My42MjUgOTEuMDExbDkuOTA5IDE0LjE3M2w4Mi43MDUgMTE4LjNIMTg2LjNsLTY3LjQ5LTk2LjUzM3oiLz48L3N2Zz4="
          />
        </a>
      </div>
    </div>
  );
}

export default App;
