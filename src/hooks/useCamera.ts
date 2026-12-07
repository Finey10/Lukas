"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CameraFacingMode, CameraStatus } from "@/types/lukas";

export interface CapturedFrame {
  imageBase64: string;
  mimeType: "image/jpeg";
}

interface UseCameraResult {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  facingMode: CameraFacingMode;
  hasMultipleCameras: boolean;
  errorMessage: string | null;
  startCamera: (overrideFacing?: CameraFacingMode) => Promise<void>;
  switchCamera: () => Promise<void>;
  captureFrame: () => CapturedFrame | null;
}

const MAX_CAPTURE_WIDTH = 1024;
const JPEG_QUALITY = 0.82;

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
        "Camera permission was denied. Please allow camera access in your browser settings and select Retry Camera.",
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

export function useCamera(): UseCameraResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [status, setStatus] = useState<CameraStatus>("initializing");
  const [facingMode, setFacingMode] = useState<CameraFacingMode>("environment");
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const acquireCamera = useCallback(
    async (
      targetFacing: CameraFacingMode,
      isCancelled?: () => boolean
    ): Promise<void> => {
      await Promise.resolve();
      if (isCancelled?.()) return;

      if (typeof window === "undefined") return;

      if (!window.isSecureContext) {
        stopStream();
        setStatus("unavailable");
        setErrorMessage(
          "Camera access requires a secure HTTPS connection or localhost."
        );
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        stopStream();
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
            // Autoplay may resolve asynchronously once metadata arrives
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
          // Ignore enumeration failures; camera switching remains optional
        }
      } catch (err) {
        if (isCancelled?.()) return;
        stopStream();
        const mapped = mapCameraError(err);
        setStatus(mapped.status);
        setErrorMessage(mapped.message);
      }
    },
    [stopStream]
  );

  const startCamera = useCallback(
    async (overrideFacing?: CameraFacingMode) => {
      const targetFacing = overrideFacing ?? facingMode;
      setStatus("initializing");
      setErrorMessage(null);
      stopStream();
      await acquireCamera(targetFacing);
    },
    [acquireCamera, facingMode, stopStream]
  );

  const switchCamera = useCallback(async () => {
    const nextFacing: CameraFacingMode =
      facingMode === "environment" ? "user" : "environment";
    await startCamera(nextFacing);
  }, [facingMode, startCamera]);

  const captureFrame = useCallback((): CapturedFrame | null => {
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
    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    const commaIndex = dataUrl.indexOf(",");
    if (commaIndex === -1) return null;

    return {
      imageBase64: dataUrl.slice(commaIndex + 1),
      mimeType: "image/jpeg",
    };
  }, [status]);

  useEffect(() => {
    let cancelled = false;
    const timerId = window.setTimeout(() => {
      void acquireCamera("environment", () => cancelled);
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      stopStream();
    };
  }, [acquireCamera, stopStream]);

  return {
    videoRef,
    status,
    facingMode,
    hasMultipleCameras,
    errorMessage,
    startCamera,
    switchCamera,
    captureFrame,
  };
}
