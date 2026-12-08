"use client";

import { useCallback, useEffect, useState } from "react";
import {
  detectObjectsWithYolo,
  getYoloConfidenceThreshold,
  loadYoloSession,
} from "@ai/yolo/detector";
import type { YoloDetection, YoloStatus } from "@backend/types";

interface UseYoloDetectorResult {
  status: YoloStatus;
  errorMessage: string | null;
  confidenceThreshold: number;
  detectFromBlob: (
    blob: Blob
  ) => Promise<{ yoloUsed: boolean; detections: YoloDetection[] }>;
}

export function useYoloDetector(): UseYoloDetectorResult {
  const [status, setStatus] = useState<YoloStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const confidenceThreshold = getYoloConfidenceThreshold();

  useEffect(() => {
    let cancelled = false;

    // Defer model load slightly so initial UI paint and camera startup never block
    const timerId = window.setTimeout(() => {
      void loadYoloSession()
        .then(() => {
          if (!cancelled) {
            setStatus("ready");
            setErrorMessage(null);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setStatus("error");
            setErrorMessage(
              "Local YOLO object detector could not load; using Groq-only fallback."
            );
          }
        });
    }, 50);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, []);

  const detectFromBlob = useCallback(
    async (
      blob: Blob
    ): Promise<{ yoloUsed: boolean; detections: YoloDetection[] }> => {
      // Never block user scans if YOLO is still loading or failed to load
      if (status !== "ready") {
        return { yoloUsed: false, detections: [] };
      }

      try {
        const detections = await detectObjectsWithYolo(
          blob,
          confidenceThreshold
        );
        return { yoloUsed: true, detections };
      } catch {
        setStatus("error");
        setErrorMessage(
          "Local YOLO inference failed for this frame; using Groq-only fallback."
        );
        return { yoloUsed: false, detections: [] };
      }
    },
    [confidenceThreshold, status]
  );

  return {
    status,
    errorMessage,
    confidenceThreshold,
    detectFromBlob,
  };
}
