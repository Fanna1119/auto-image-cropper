import React from 'react';
import { FixedSizeGrid as Grid } from 'react-window';
import { Download } from 'lucide-react';
import { CroppedPhoto } from '../types';
import { downloadPhoto } from '../utils/fileUtils';

interface PhotoGridProps {
  photos: CroppedPhoto[];
  containerWidth: number;
  containerHeight: number;
}

const ITEM_WIDTH = 250;
const ITEM_HEIGHT = 280;
const GAP = 16;

const PhotoGrid: React.FC<PhotoGridProps> = ({ photos, containerWidth, containerHeight }) => {
  const columnCount = Math.floor((containerWidth + GAP) / (ITEM_WIDTH + GAP));
  const rowCount = Math.ceil(photos.length / columnCount);
  
  const Cell = ({ columnIndex, rowIndex, style }: any) => {
    const index = rowIndex * columnCount + columnIndex;
    const photo = photos[index];
    
    if (!photo) return null;
    
    return (
      <div 
        style={{
          ...style,
          left: (style.left as number) + GAP / 2,
          top: (style.top as number) + GAP / 2,
          width: (style.width as number) - GAP,
          height: (style.height as number) - GAP,
        }}
      >
        <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow h-full flex flex-col">
          <div className="flex-1 p-3">
            <img
              src={photo.canvas.toDataURL()}
              alt={`Crop ${photo.cropIndex + 1} from ${photo.originalFileName}`}
              className="w-full h-40 object-contain rounded-md bg-gray-50"
            />
          </div>
          
          <div className="p-3 border-t border-gray-100">
            <p className="text-xs text-gray-600 truncate mb-2">
              {photo.originalFileName} (#{photo.cropIndex + 1})
            </p>
            
            <button
              onClick={() => downloadPhoto(photo)}
              className="w-full inline-flex items-center justify-center px-3 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
            >
              <Download className="mr-2 h-4 w-4" />
              Download
            </button>
          </div>
        </div>
      </div>
    );
  };
  
  if (photos.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No photos detected. Try selecting a folder with scanned images.
      </div>
    );
  }
  
  return (
    <Grid
      columnCount={columnCount}
      columnWidth={ITEM_WIDTH + GAP}
      height={containerHeight}
      rowCount={rowCount}
      rowHeight={ITEM_HEIGHT + GAP}
      width={containerWidth}
    >
      {Cell}
    </Grid>
  );
};

export default PhotoGrid;