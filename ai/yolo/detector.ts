"use client";

import * as ort from "onnxruntime-web";
import {
  computeLetterboxMetrics,
  decodeYoloOutput,
  DEFAULT_CONFIDENCE_THRESHOLD,
  rgbaBufferToNchwFloat32,
  YOLO_INPUT_SIZE,
} from "@ai/yolo/postprocess";
import type { YoloDetection } from "@backend/types";

let sessionPromise: Promise<ort.InferenceSession> | null = null;
let loadedModelPath: string | null = null;

function configureOrtEnvironment() {
  ort.env.wasm.wasmPaths = "/ort/";
  // Single-threaded WASM works reliably without Cross-Origin-Opener-Policy headers
  ort.env.wasm.numThreads = 1;
}

export function getYoloModelPath(): string {
  return (
    process.env.NEXT_PUBLIC_YOLO_MODEL_PATH?.trim() || "/models/yolov8n.onnx"
  );
}

export function getYoloConfidenceThreshold(): number {
  const parsed = Number(process.env.NEXT_PUBLIC_YOLO_CONFIDENCE_THRESHOLD);
  if (Number.isFinite(parsed) && parsed > 0 && parsed < 1) {
    return parsed;
  }
  return DEFAULT_CONFIDENCE_THRESHOLD;
}

export async function loadYoloSession(
  modelPath = getYoloModelPath()
): Promise<ort.InferenceSession> {
  if (sessionPromise && loadedModelPath === modelPath) {
    return sessionPromise;
  }

  configureOrtEnvironment();
  loadedModelPath = modelPath;

  sessionPromise = ort.InferenceSession.create(modelPath, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  }).catch((error) => {
    sessionPromise = null;
    loadedModelPath = null;
    throw error;
  });

  return sessionPromise;
}

function loadBitmapOrImage(
  blob: Blob
): Promise<{
  width: number;
  height: number;
  drawTo: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        drawTo: (ctx, x, y, w, h) => ctx.drawImage(img, x, y, w, h),
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Unable to decode image for YOLO object detection."));
    };
    img.src = objectUrl;
  });
}

export async function detectObjectsWithYolo(
  imageBlob: Blob,
  confidenceThreshold = getYoloConfidenceThreshold()
): Promise<YoloDetection[]> {
  const session = await loadYoloSession();
  const decoded = await loadBitmapOrImage(imageBlob);

  try {
    const letterbox = computeLetterboxMetrics(
      decoded.width,
      decoded.height,
      YOLO_INPUT_SIZE
    );

    const canvas = document.createElement("canvas");
    canvas.width = YOLO_INPUT_SIZE;
    canvas.height = YOLO_INPUT_SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable for YOLO preprocessing.");
    }

    // Standard Ultralytics grey letterbox fill (114, 114, 114)
    ctx.fillStyle = "rgb(114, 114, 114)";
    ctx.fillRect(0, 0, YOLO_INPUT_SIZE, YOLO_INPUT_SIZE);
    decoded.drawTo(
      ctx,
      letterbox.padX,
      letterbox.padY,
      letterbox.scaledWidth,
      letterbox.scaledHeight
    );

    const imageData = ctx.getImageData(0, 0, YOLO_INPUT_SIZE, YOLO_INPUT_SIZE);
    const floatInput = rgbaBufferToNchwFloat32(
      imageData.data,
      YOLO_INPUT_SIZE,
      YOLO_INPUT_SIZE
    );

    const inputName = session.inputNames[0] || "images";
    const outputName = session.outputNames[0] || "predictions";
    const inputTensor = new ort.Tensor("float32", floatInput, [
      1,
      3,
      YOLO_INPUT_SIZE,
      YOLO_INPUT_SIZE,
    ]);

    const outputMap = await session.run({ [inputName]: inputTensor });
    const outputTensor = outputMap[outputName];
    if (!outputTensor) {
      throw new Error("YOLO model returned no prediction tensor.");
    }

    const outputData = outputTensor.data as Float32Array;
    return decodeYoloOutput(outputData, outputTensor.dims, {
      originalWidth: decoded.width,
      originalHeight: decoded.height,
      letterbox,
      confidenceThreshold,
    });
  } finally {
    decoded.cleanup();
  }
}
