export interface CroppedPhoto {
  id: string;
  originalFileName: string;
  cropIndex: number;
  canvas: HTMLCanvasElement;
  blob: Blob;
  rotation?: number;
  thumbnail?: string; // Small thumbnail for fast display
}

export interface ProcessingProgress {
  current: number;
  total: number;
  currentFile: string;
}
