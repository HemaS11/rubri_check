import {
  FileText,
  ImagePlus,
  ShieldAlert,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { formatBytes, type ProcessedPdfAsset } from '../../lib/media';

export interface UploadedImageState {
  kind: 'image';
  fileName: string;
  sizeBytes: number;
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
}

export interface UploadedPdfState {
  kind: 'pdf';
  fileName: string;
  sizeBytes: number;
  asset: ProcessedPdfAsset;
  splitMode: 'all-pages' | 'per-page';
}

export type UploadedMediaState = UploadedImageState | UploadedPdfState;

interface MediaUploadZoneProps {
  mode: 'image' | 'pdf';
  media: UploadedMediaState | null;
  uploadProgress: number | null;
  uploadError: string | null;
  onSelectFile: (file: File) => void;
  onChangePdfSplitMode: (splitMode: 'all-pages' | 'per-page') => void;
  onDeleteMedia: () => void;
}

export function MediaUploadZone({
  mode,
  media,
  uploadProgress,
  uploadError,
  onSelectFile,
  onChangePdfSplitMode,
  onDeleteMedia,
}: MediaUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const acceptAttr =
    mode === 'pdf'
      ? 'application/pdf,.pdf'
      : 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onSelectFile(file);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onSelectFile(file);
  };

  return (
    <div className="space-y-3">
      {!media ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? 'border-mocha bg-champagne/45'
              : 'border-border bg-bg hover:bg-champagne/20'
          }`}
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-paper text-mocha shadow-stationery">
            {mode === 'pdf' ? (
              <FileText className="h-5 w-5" />
            ) : (
              <ImagePlus className="h-5 w-5" />
            )}
          </div>

          <p className="mt-3 font-heading text-base font-semibold text-mocha">
            {mode === 'pdf'
              ? 'Drop student PDF script here'
              : 'Drop answer photo or scan here'}
          </p>
          <p className="mt-1 text-xs text-mocha-muted">
            {mode === 'pdf'
              ? 'PDF up to 10 MB • Supports single or multi-page scripts'
              : 'JPG, PNG, or WEBP up to 10 MB • Compressed to ≤1600px'}
          </p>

          <input
            ref={inputRef}
            type="file"
            accept={acceptAttr}
            onChange={handleInputChange}
            className="sr-only"
            aria-label={mode === 'pdf' ? 'Choose PDF file' : 'Choose image file'}
          />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="btn-lift mt-4 inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory shadow-stationery"
          >
            <UploadCloud className="h-4 w-4" />
            {mode === 'pdf' ? 'Choose PDF' : 'Choose Image'}
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-bg p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-mocha">
                {media.fileName}
              </p>
              <p className="text-[11px] text-mocha-muted tabular-nums">
                {media.kind === 'image'
                  ? `${media.width}×${media.height}px • Compressed ${formatBytes(media.sizeBytes)}`
                  : `${media.asset.pageCount} ${media.asset.pageCount === 1 ? 'page' : 'pages'} • ${formatBytes(media.sizeBytes)}`}
              </p>
            </div>

            <button
              type="button"
              onClick={onDeleteMedia}
              aria-label="Delete uploaded file"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-mocha/40 bg-blush/65 px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-blush"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete uploaded file
            </button>
          </div>

          {/* Multi-page PDF mode selector */}
          {media.kind === 'pdf' && media.asset.pageCount > 1 && (
            <div className="mt-3 rounded-xl border border-border bg-paper p-3">
              <p className="text-[11px] font-semibold tracking-wide text-mocha-muted uppercase">
                Multi-Page PDF Handling ({media.asset.pageCount} pages)
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onChangePdfSplitMode('all-pages')}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    media.splitMode === 'all-pages'
                      ? 'border-mocha bg-mocha text-ivory'
                      : 'border-border bg-bg text-mocha hover:bg-champagne/40'
                  }`}
                >
                  One answer (all pages)
                </button>
                <button
                  type="button"
                  onClick={() => onChangePdfSplitMode('per-page')}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    media.splitMode === 'per-page'
                      ? 'border-mocha bg-mocha text-ivory'
                      : 'border-border bg-bg text-mocha hover:bg-champagne/40'
                  }`}
                >
                  One answer per page
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upload / processing progress bar */}
      {uploadProgress !== null && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-mocha-muted tabular-nums">
            <span>Preparing file...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="File preparation progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={uploadProgress}
            className="h-2 w-full overflow-hidden rounded-full border border-border bg-bg"
          >
            <div
              className="h-full rounded-full bg-mocha transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-mocha/40 bg-blush/65 px-3.5 py-2.5 text-xs text-mocha"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Privacy notice */}
      <p className="text-[11px] leading-relaxed text-mocha-muted">
        Use sample answers only. Files are sent to the Gemini API for
        transcription.
      </p>
    </div>
  );
}
