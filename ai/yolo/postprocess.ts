import { getCocoLabel } from "@ai/yolo/labels";
import type { ObjectPosition, YoloDetection } from "@backend/types";

export const YOLO_INPUT_SIZE = 640;
export const DEFAULT_CONFIDENCE_THRESHOLD = 0.45;
export const DEFAULT_IOU_THRESHOLD = 0.45;
export const DEFAULT_MAX_DETECTIONS = 15;

export interface LetterboxMetrics {
  scale: number;
  padX: number;
  padY: number;
  scaledWidth: number;
  scaledHeight: number;
}

export function computeLetterboxMetrics(
  srcWidth: number,
  srcHeight: number,
  targetSize = YOLO_INPUT_SIZE
): LetterboxMetrics {
  const safeW = Math.max(1, srcWidth);
  const safeH = Math.max(1, srcHeight);
  const scale = Math.min(targetSize / safeW, targetSize / safeH);
  const scaledWidth = Math.round(safeW * scale);
  const scaledHeight = Math.round(safeH * scale);
  const padX = Math.floor((targetSize - scaledWidth) / 2);
  const padY = Math.floor((targetSize - scaledHeight) / 2);
  return { scale, padX, padY, scaledWidth, scaledHeight };
}

export function rgbaBufferToNchwFloat32(
  rgbaData: Uint8ClampedArray,
  width = YOLO_INPUT_SIZE,
  height = YOLO_INPUT_SIZE
): Float32Array {
  const pixelCount = width * height;
  const tensor = new Float32Array(3 * pixelCount);
  const greenOffset = pixelCount;
  const blueOffset = pixelCount * 2;

  for (let i = 0; i < pixelCount; i += 1) {
    const srcIdx = i * 4;
    tensor[i] = rgbaData[srcIdx] / 255;
    tensor[greenOffset + i] = rgbaData[srcIdx + 1] / 255;
    tensor[blueOffset + i] = rgbaData[srcIdx + 2] / 255;
  }

  return tensor;
}

export function computeHorizontalPosition(
  centerX: number,
  imageWidth: number
): ObjectPosition {
  if (imageWidth <= 0) return "unknown";
  const ratio = centerX / imageWidth;
  if (ratio < 0.35) return "left";
  if (ratio > 0.65) return "right";
  return "center";
}

interface RawCandidate {
  classId: number;
  confidence: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function calculateIoU(a: RawCandidate, b: RawCandidate): number {
  const interX1 = Math.max(a.x1, b.x1);
  const interY1 = Math.max(a.y1, b.y1);
  const interX2 = Math.min(a.x2, b.x2);
  const interY2 = Math.min(a.y2, b.y2);
  const interArea =
    Math.max(0, interX2 - interX1) * Math.max(0, interY2 - interY1);
  if (interArea <= 0) return 0;

  const areaA = Math.max(0, a.x2 - a.x1) * Math.max(0, a.y2 - a.y1);
  const areaB = Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
  const unionArea = areaA + areaB - interArea;
  return unionArea > 0 ? interArea / unionArea : 0;
}

function applyClassNms(
  candidates: RawCandidate[],
  iouThreshold: number,
  maxDetections: number
): RawCandidate[] {
  const sorted = [...candidates].sort((a, b) => b.confidence - a.confidence);
  const selected: RawCandidate[] = [];

  for (const candidate of sorted) {
    let suppressed = false;
    for (const kept of selected) {
      if (
        kept.classId === candidate.classId &&
        calculateIoU(kept, candidate) > iouThreshold
      ) {
        suppressed = true;
        break;
      }
    }
    if (!suppressed) {
      selected.push(candidate);
      if (selected.length >= maxDetections) break;
    }
  }

  return selected;
}

export function decodeYoloOutput(
  outputData: Float32Array,
  dims: readonly number[],
  options: {
    originalWidth: number;
    originalHeight: number;
    letterbox: LetterboxMetrics;
    confidenceThreshold?: number;
    iouThreshold?: number;
    maxDetections?: number;
  }
): YoloDetection[] {
  const confidenceThreshold =
    options.confidenceThreshold ?? DEFAULT_CONFIDENCE_THRESHOLD;
  const iouThreshold = options.iouThreshold ?? DEFAULT_IOU_THRESHOLD;
  const maxDetections = options.maxDetections ?? DEFAULT_MAX_DETECTIONS;

  // Standard YOLOv8 ONNX export shape is [1, 84, 8400]
  const numChannels = dims[1] ?? 84;
  const numBoxes = dims[2] ?? 8400;
  const numClasses = numChannels - 4;
  if (numClasses <= 0 || numBoxes <= 0) return [];

  const candidates: RawCandidate[] = [];
  const { scale, padX, padY } = options.letterbox;

  for (let boxIdx = 0; boxIdx < numBoxes; boxIdx += 1) {
    let bestClassId = -1;
    let bestScore = confidenceThreshold;

    for (let cls = 0; cls < numClasses; cls += 1) {
      const score = outputData[(4 + cls) * numBoxes + boxIdx];
      if (score >= bestScore) {
        bestScore = score;
        bestClassId = cls;
      }
    }

    if (bestClassId === -1) continue;

    const cx = outputData[boxIdx];
    const cy = outputData[numBoxes + boxIdx];
    const bw = outputData[2 * numBoxes + boxIdx];
    const bh = outputData[3 * numBoxes + boxIdx];

    const x1Model = cx - bw / 2;
    const y1Model = cy - bh / 2;
    const x2Model = cx + bw / 2;
    const y2Model = cy + bh / 2;

    const x1 = Math.max(
      0,
      Math.min(options.originalWidth, (x1Model - padX) / scale)
    );
    const y1 = Math.max(
      0,
      Math.min(options.originalHeight, (y1Model - padY) / scale)
    );
    const x2 = Math.max(
      0,
      Math.min(options.originalWidth, (x2Model - padX) / scale)
    );
    const y2 = Math.max(
      0,
      Math.min(options.originalHeight, (y2Model - padY) / scale)
    );

    if (x2 - x1 < 2 || y2 - y1 < 2) continue;

    candidates.push({
      classId: bestClassId,
      confidence: bestScore,
      x1,
      y1,
      x2,
      y2,
    });
  }

  const kept = applyClassNms(candidates, iouThreshold, maxDetections);

  return kept.map((det) => {
    const centerX = (det.x1 + det.x2) / 2;
    return {
      name: getCocoLabel(det.classId),
      position: computeHorizontalPosition(centerX, options.originalWidth),
      confidence: Number(det.confidence.toFixed(3)),
      source: "yolo" as const,
      bbox: [
        Math.round(det.x1),
        Math.round(det.y1),
        Math.round(det.x2),
        Math.round(det.y2),
      ],
    };
  });
}
