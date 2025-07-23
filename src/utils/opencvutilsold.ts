import cvReadyPromise from "@techstark/opencv-js";

const MIN_AREA_RATIO = 0.05;
const PADDING_RATIO = 0.05; // 10% padding around the detected photo

export const detectAndCropPhotos = async (
  imageElement: HTMLImageElement
): Promise<HTMLCanvasElement[]> => {
  const cv = await cvReadyPromise;
  const original = cv.imread(imageElement);
  const canvasList: HTMLCanvasElement[] = [];

  try {
    const imH = original.rows;
    const imW = original.cols;
    const imArea = imW * imH;

    const blur = new cv.Mat();
    const gray = new cv.Mat();
    const thresh = new cv.Mat();
    const contours = new cv.MatVector();
    const hierarchy = new cv.Mat();

    cv.medianBlur(original, blur, 5);
    cv.cvtColor(blur, gray, cv.COLOR_RGBA2GRAY);
    cv.threshold(gray, thresh, 120, 255, cv.THRESH_BINARY_INV);

    cv.findContours(
      thresh,
      contours,
      hierarchy,
      cv.RETR_EXTERNAL,
      cv.CHAIN_APPROX_SIMPLE
    );

    for (let i = 0; i < contours.size(); i++) {
      const cnt = contours.get(i);
      const area = cv.contourArea(cnt);

      if (area < imArea * MIN_AREA_RATIO) {
        cnt.delete();
        continue;
      }

      const rotatedRect = cv.minAreaRect(cnt);
      const vertices = cv.RotatedRect.points(rotatedRect);
      const box = cv.matFromArray(
        4,
        1,
        cv.CV_32FC2,
        vertices.flatMap((p) => [p.x, p.y])
      );
      const center = new cv.Point(rotatedRect.center.x, rotatedRect.center.y);

      let angle = rotatedRect.angle;
      if (rotatedRect.size.width < rotatedRect.size.height) {
        angle += 90;
      }

      const rotMat = cv.getRotationMatrix2D(center, angle, 1.0);
      const rotated = new cv.Mat();
      cv.warpAffine(
        original,
        rotated,
        rotMat,
        new cv.Size(imW, imH),
        cv.INTER_LINEAR
      );

      const transformedBox = vertices.map((p) => {
        const x =
          rotMat.data64F[0] * p.x + rotMat.data64F[1] * p.y + rotMat.data64F[2];
        const y =
          rotMat.data64F[3] * p.x + rotMat.data64F[4] * p.y + rotMat.data64F[5];
        return new cv.Point(x, y);
      });

      const xVals = transformedBox.map((p) => p.x);
      const yVals = transformedBox.map((p) => p.y);
      let xMin = Math.floor(Math.min(...xVals));
      let xMax = Math.ceil(Math.max(...xVals));
      let yMin = Math.floor(Math.min(...yVals));
      let yMax = Math.ceil(Math.max(...yVals));

      // Add smart padding
      const padX = Math.floor((xMax - xMin) * PADDING_RATIO);
      const padY = Math.floor((yMax - yMin) * PADDING_RATIO);

      xMin = Math.max(0, xMin - padX);
      yMin = Math.max(0, yMin - padY);
      xMax = Math.min(imW, xMax + padX);
      yMax = Math.min(imH, yMax + padY);

      const roi = rotated.roi(
        new cv.Rect(xMin, yMin, xMax - xMin, yMax - yMin)
      );

      const canvas = document.createElement("canvas");
      canvas.width = roi.cols;
      canvas.height = roi.rows;
      cv.imshow(canvas, roi);
      canvasList.push(canvas);

      cnt.delete();
      rotated.delete();
      rotMat.delete();
      roi.delete();
      box.delete();
    }

    // Cleanup
    blur.delete();
    gray.delete();
    thresh.delete();
    contours.delete();
    hierarchy.delete();
    original.delete();

    return canvasList;
  } catch (err) {
    console.error("Photo detection error:", err);
    original.delete();
    return [];
  }
};
