"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  CameraFacingMode,
  CameraStatus,
  CapturedImage,
} from "@backend/types";

interface UseCameraResult {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  facingMode: CameraFacingMode;
  hasMultipleCameras: boolean;
  errorMessage: string | null;
  capturedImage: CapturedImage | null;
  isCapturing: boolean;
  startCamera: (overrideFacing?: CameraFacingMode) => Promise<void>;
  stopCamera: () => void;
  switchCamera: () => Promise<void>;
  captureImage: () => Promise<CapturedImage | null>;
  retakeImage: () => Promise<void>;
}

const MAX_CAPTURE_WIDTH = 1024;
const JPEG_QUALITY = 0.78;

function mapCameraError(err: unknown): {
  status: CameraStatus;
  message: string;
} {
  const domErr = err as DOMException | undefined;
  const name = domErr?.name ?? "";

  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return {
      status: "denied",
      message:
        "Camera permission was denied. Please allow camera access in your browser settings and select Start Camera.",
    };
  }

  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    name === "OverconstrainedError"
  ) {
    return {
      status: "unavailable",
      message:
        "No usable camera was found on this device. Connect a camera and try again.",
    };
  }

  if (name === "NotReadableError" || name === "TrackStartError") {
    return {
      status: "error",
      message: "Your camera is currently in use by another application.",
    };
  }

  return {
    status: "error",
    message:
      "Unable to start the camera. Check device permissions and try again.",
  };
}

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}

export function useCamera(): UseCameraResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [status, setStatus] = useState<CameraStatus>("initializing");
  const [facingMode, setFacingMode] = useState<CameraFacingMode>("environment");
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<CapturedImage | null>(
    null
  );
  const [isCapturing, setIsCapturing] = useState(false);

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopTracks();
    setStatus("stopped");
    setErrorMessage(null);
  }, [stopTracks]);

  const acquireCamera = useCallback(
    async (
      targetFacing: CameraFacingMode,
      isCancelled?: () => boolean
    ): Promise<void> => {
      await Promise.resolve();
      if (isCancelled?.()) return;

      if (typeof window === "undefined") return;

      if (!window.isSecureContext) {
        stopTracks();
        setStatus("unavailable");
        setErrorMessage(
          "Camera access requires a secure HTTPS connection or localhost."
        );
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        stopTracks();
        setStatus("unavailable");
        setErrorMessage(
          "This browser does not support camera access via MediaDevices."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (isCancelled?.()) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {
            // Autoplay may settle once video metadata loads
          });
        }

        setFacingMode(targetFacing);
        setStatus("ready");
        setErrorMessage(null);

        try {
          if (navigator.mediaDevices?.enumerateDevices) {
            const devices = await navigator.mediaDevices.enumerateDevices();
            if (!isCancelled?.()) {
              const videoInputs = devices.filter(
                (d) => d.kind === "videoinput"
              );
              setHasMultipleCameras(videoInputs.length > 1);
            }
          }
        } catch {
          // Device enumeration is optional
        }
      } catch (err) {
        if (isCancelled?.()) return;
        stopTracks();
        const mapped = mapCameraError(err);
        setStatus(mapped.status);
        setErrorMessage(mapped.message);
      }
    },
    [stopTracks]
  );

  const startCamera = useCallback(
    async (overrideFacing?: CameraFacingMode) => {
      const targetFacing = overrideFacing ?? facingMode;
      setStatus("initializing");
      setErrorMessage(null);
      stopTracks();
      await acquireCamera(targetFacing);
    },
    [acquireCamera, facingMode, stopTracks]
  );

  const switchCamera = useCallback(async () => {
    const nextFacing: CameraFacingMode =
      facingMode === "environment" ? "user" : "environment";
    revokePreviewUrl();
    setCapturedImage(null);
    await startCamera(nextFacing);
  }, [facingMode, revokePreviewUrl, startCamera]);

  const captureImage = useCallback(async (): Promise<CapturedImage | null> => {
    const video = videoRef.current;
    if (
      !video ||
      status !== "ready" ||
      video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      return null;
    }

    setIsCapturing(true);
    try {
      if (!canvasRef.current) {
        canvasRef.current = document.createElement("canvas");
      }

      const canvas = canvasRef.current;
      const scale = Math.min(1, MAX_CAPTURE_WIDTH / video.videoWidth);
      const width = Math.max(1, Math.round(video.videoWidth * scale));
      const height = Math.max(1, Math.round(video.videoHeight * scale));

      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext("2d");
      if (!context) return null;

      context.drawImage(video, 0, 0, width, height);
      const blob = await canvasToJpegBlob(canvas, JPEG_QUALITY);
      if (!blob) return null;

      revokePreviewUrl();
      const previewUrl = URL.createObjectURL(blob);
      previewUrlRef.current = previewUrl;

      const captured: CapturedImage = {
        blob,
        previewUrl,
        mimeType: "image/jpeg",
        width,
        height,
        sizeBytes: blob.size,
        capturedAt: new Date().toISOString(),
      };

      setCapturedImage(captured);
      return captured;
    } finally {
      setIsCapturing(false);
    }
  }, [revokePreviewUrl, status]);

  const retakeImage = useCallback(async () => {
    revokePreviewUrl();
    setCapturedImage(null);
    if (status !== "ready") {
      await startCamera();
    }
  }, [revokePreviewUrl, startCamera, status]);

  useEffect(() => {
    let cancelled = false;
    const timerId = window.setTimeout(() => {
      void acquireCamera("environment", () => cancelled);
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      stopTracks();
      revokePreviewUrl();
    };
  }, [acquireCamera, revokePreviewUrl, stopTracks]);

  return {
    videoRef,
    status,
    facingMode,
    hasMultipleCameras,
    errorMessage,
    capturedImage,
    isCapturing,
    startCamera,
    stopCamera,
    switchCamera,
    captureImage,
    retakeImage,
  };
}
