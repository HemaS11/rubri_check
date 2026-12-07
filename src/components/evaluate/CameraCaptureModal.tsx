import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Camera,
  Check,
  RefreshCw,
  Upload,
  VideoOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  compressImageBlob,
  validateUploadFile,
  type CompressedImageAsset,
} from '../../lib/media';

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onUsePhoto: (asset: CompressedImageAsset, fileName: string) => void;
}

export function CameraCaptureModal({
  open,
  onClose,
  onUsePhoto,
}: CameraCaptureModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileFallbackRef = useRef<HTMLInputElement>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(
    null,
  );
  const [isProcessing, setIsProcessing] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const clearCaptured = useCallback(() => {
    setCapturedBlob(null);
    setCapturedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  const startCamera = useCallback(async () => {
    stopStream();
    clearCaptured();
    setCameraError(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        'Live camera preview is unavailable in this browser. Use the camera file picker below instead.',
      );
      return;
    }

    setIsStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1600 },
          height: { ideal: 1200 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access or capture a photo using the fallback picker below.'
          : 'No rear/active camera was detected. You can still take or choose a photo using your device picker below.';
      setCameraError(message);
    } finally {
      setIsStarting(false);
    }
  }, [clearCaptured, stopStream]);

  useEffect(() => {
    if (open) {
      void startCamera();
    } else {
      stopStream();
      clearCaptured();
    }
    return () => {
      stopStream();
    };
  }, [open, startCamera, stopStream, clearCaptured]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const preview = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setCapturedPreviewUrl(preview);
      },
      'image/jpeg',
      0.9,
    );
  };

  const handleRetake = () => {
    clearCaptured();
    if (!streamRef.current) {
      void startCamera();
    }
  };

  const handleUsePhoto = async () => {
    if (!capturedBlob || isProcessing) return;
    setIsProcessing(true);
    try {
      const compressed = await compressImageBlob(capturedBlob);
      stopStream();
      clearCaptured();
      onUsePhoto(compressed, `camera-capture-${Date.now()}.jpg`);
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFallbackFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validation = validateUploadFile(file, 'image');
    if (!validation.valid) {
      setCameraError(validation.error);
      return;
    }

    setIsProcessing(true);
    try {
      const compressed = await compressImageBlob(file);
      stopStream();
      clearCaptured();
      onUsePhoto(compressed, file.name);
      onClose();
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : 'Unable to process captured image.',
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="no-print fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-mocha/45 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Take photo of student answer"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 40, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 40, scale: 0.98 }
            }
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-t-3xl border border-border bg-paper shadow-stationery-lg sm:rounded-3xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-mocha text-ivory">
                  <Camera className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-heading text-base font-semibold text-mocha">
                    Capture Student Script
                  </h3>
                  <p className="text-xs text-mocha-muted">
                    Rear camera preferred • Compressed to ≤1600px before send
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close camera modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-border bg-bg text-mocha hover:bg-blush/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Viewport / Preview */}
            <div className="p-5">
              {cameraError ? (
                <div className="rounded-2xl border border-border bg-blush/45 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-mocha shadow-stationery">
                    <VideoOff className="h-5 w-5" />
                  </div>
                  <p className="mt-3 font-heading text-base font-semibold text-mocha">
                    Camera Unavailable
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-mocha">
                    {cameraError}
                  </p>

                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => fileFallbackRef.current?.click()}
                      disabled={isProcessing}
                      className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-4 py-2.5 text-xs font-semibold text-ivory shadow-stationery"
                    >
                      <Upload className="h-4 w-4" />
                      {isProcessing ? 'Processing...' : 'Use Device Camera / Image'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-paper px-4 py-2.5 text-xs font-semibold text-mocha"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry Camera
                    </button>
                  </div>
                </div>
              ) : (
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-mocha">
                  {capturedPreviewUrl ? (
                    <img
                      src={capturedPreviewUrl}
                      alt="Captured student answer preview"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="h-full w-full object-cover"
                      />

                      {/* Animated scan-frame overlay */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-4"
                      >
                        <span className="absolute top-0 left-0 h-6 w-6 rounded-tl-xl border-t-2 border-l-2 border-champagne" />
                        <span className="absolute top-0 right-0 h-6 w-6 rounded-tr-xl border-t-2 border-r-2 border-champagne" />
                        <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-xl border-b-2 border-l-2 border-champagne" />
                        <span className="absolute right-0 bottom-0 h-6 w-6 rounded-br-xl border-r-2 border-b-2 border-champagne" />

                        {!prefersReducedMotion && !isStarting && (
                          <motion.div
                            className="absolute inset-x-2 h-0.5 bg-blush/85 shadow-[0_0_8px_rgba(244,195,196,0.9)]"
                            animate={{ top: ['10%', '88%', '10%'] }}
                            transition={{
                              duration: 2.8,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                          />
                        )}
                      </div>
                    </>
                  )}

                  {isStarting && (
                    <div className="absolute inset-0 flex items-center justify-center bg-mocha/75 text-xs font-medium text-ivory">
                      Starting camera preview...
                    </div>
                  )}
                </div>
              )}

              <input
                ref={fileFallbackRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleFallbackFile(e)}
                className="sr-only"
                aria-label="Fallback camera file capture"
              />

              {/* Controls */}
              {!cameraError && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileFallbackRef.current?.click()}
                    className="cursor-pointer rounded-2xl border border-border bg-bg px-3.5 py-2 text-xs font-medium text-mocha hover:bg-champagne/45"
                  >
                    Choose File Instead
                  </button>

                  {capturedPreviewUrl ? (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleRetake}
                        className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-4 py-2 text-xs font-semibold text-mocha"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retake
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleUsePhoto()}
                        disabled={isProcessing}
                        className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory shadow-stationery"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {isProcessing ? 'Compressing...' : 'Use photo'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCapture}
                      disabled={isStarting}
                      className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery disabled:opacity-50"
                    >
                      <Camera className="h-4 w-4" />
                      Capture
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
