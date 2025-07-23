import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { CroppedPhoto } from '../types';

export const selectFolder = async (): Promise<File[]> => {
  // Try File System Access API first (Chrome/Edge)
  if ('showDirectoryPicker' in window) {
    try {
      const dirHandle = await (window as any).showDirectoryPicker({
        mode: 'read'
      });
      
      const files: File[] = [];
      for await (const [name, fileHandle] of dirHandle.entries()) {
        if (fileHandle.kind === 'file') {
          const file = await fileHandle.getFile();
          if (file.type.startsWith('image/')) {
            files.push(file);
          }
        }
      }
      return files;
    } catch (error) {
      console.error('Directory picker failed:', error);
    }
  }
  
  // Fallback to input with webkitdirectory
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.webkitdirectory = true;
    input.accept = 'image/*';
    
    input.onchange = (e) => {
      const files = Array.from((e.target as HTMLInputElement).files || []);
      resolve(files.filter(file => file.type.startsWith('image/')));
    };
    
    input.click();
  });
};

export const downloadPhoto = (photo: CroppedPhoto) => {
  const fileName = `${photo.originalFileName}_crop_${photo.cropIndex + 1}.png`;
  saveAs(photo.blob, fileName);
};

export const downloadAllPhotos = async (photos: CroppedPhoto[]) => {
  const zip = new JSZip();
  
  photos.forEach((photo, index) => {
    const fileName = `${photo.originalFileName}_crop_${photo.cropIndex + 1}.png`;
    zip.file(fileName, photo.blob);
  });
  
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  saveAs(zipBlob, 'cropped_photos.zip');
};

export const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> => {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob!);
    }, 'image/png');
  });
};