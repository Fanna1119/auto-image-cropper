import React from "react";
import { Download } from "lucide-react";
import { CroppedPhoto } from "../types";
import { downloadPhoto } from "../utils/fileUtils";

interface PhotoGridProps {
  photos: CroppedPhoto[];
  onRotate: (id: string) => void;
  onDelete: (id: string) => void;
}

const PhotoGrid: React.FC<PhotoGridProps> = ({
  photos,
  onRotate,
  onDelete,
}) => {
  if (photos.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No photos detected. Try selecting a folder with scanned images.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {photos.map((photo) => (
        <div
          key={photo.id}
          className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow flex flex-col"
        >
          <div className="flex-1 p-3">
            <img
              src={photo.thumbnail || photo.canvas.toDataURL()}
              alt={`Crop ${photo.cropIndex + 1} from ${photo.originalFileName}`}
              className="w-full h-40 object-contain rounded-md bg-gray-50"
            />
          </div>

          <div className="p-3 border-t border-gray-100 flex gap-2">
            <button
              onClick={() => downloadPhoto(photo)}
              className="flex-1 inline-flex items-center justify-center px-3 py-1 text-xs font-medium rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
            >
              <Download className="mr-1 h-4 w-4" />
              Download
            </button>
            <button
              onClick={() => onRotate(photo.id)}
              className="px-2 py-1 text-xs text-blue-600 hover:underline"
            >
              Rotate
            </button>
            <button
              onClick={() => onDelete(photo.id)}
              className="px-2 py-1 text-xs text-red-500 hover:underline"
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default PhotoGrid;
