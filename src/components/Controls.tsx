import React from 'react';
import { Download, RotateCcw, Package } from 'lucide-react';
import { CroppedPhoto } from '../types';
import { downloadAllPhotos } from '../utils/fileUtils';

interface ControlsProps {
  photos: CroppedPhoto[];
  onReset: () => void;
  isProcessing: boolean;
}

const Controls: React.FC<ControlsProps> = ({ photos, onReset, isProcessing }) => {
  const handleDownloadAll = async () => {
    if (photos.length === 0) return;
    await downloadAllPhotos(photos);
  };
  
  return (
    <div className="bg-white shadow-md border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-semibold text-gray-800">
            Photo Cropper
          </h1>
          {photos.length > 0 && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
              <Package className="mr-1 h-4 w-4" />
              {photos.length} photos detected
            </span>
          )}
        </div>
        
        <div className="flex items-center space-x-3">
          {photos.length > 0 && (
            <button
              onClick={handleDownloadAll}
              disabled={isProcessing}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="mr-2 h-4 w-4" />
              Download All as ZIP
            </button>
          )}
          
          <button
            onClick={onReset}
            disabled={isProcessing}
            className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Start Over
          </button>
        </div>
      </div>
    </div>
  );
};

export default Controls;