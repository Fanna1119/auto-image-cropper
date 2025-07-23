export interface CroppedPhoto {
  id: string;
  originalFileName: string;
  cropIndex: number;
  canvas: HTMLCanvasElement;
  blob: Blob;
}

export interface ProcessingProgress {
  current: number;
  total: number;
  currentFile: string;
}