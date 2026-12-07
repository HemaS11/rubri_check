import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_DIMENSION = 1600;

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ACCEPTED_PDF_TYPE = 'application/pdf';

export interface CompressedImageAsset {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeBytes: number;
}

export interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
}

export interface ProcessedPdfAsset {
  pageCount: number;
  pages: RenderedPdfPage[];
  pdfBase64: string;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateUploadFile(
  file: File,
  mode: 'image' | 'pdf' | 'any' = 'any',
): { valid: true; kind: 'image' | 'pdf' } | { valid: false; error: string } {
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: `File "${file.name}" is ${formatBytes(file.size)}, which exceeds the 10 MB maximum.`,
    };
  }

  const lowerName = file.name.toLowerCase();
  const isPdf =
    file.type === ACCEPTED_PDF_TYPE || lowerName.endsWith('.pdf');
  const isImage =
    ACCEPTED_IMAGE_TYPES.includes(file.type) ||
    /\.(jpe?g|png|webp)$/i.test(lowerName);

  if (mode === 'pdf') {
    if (!isPdf) {
      return {
        valid: false,
        error: 'Please upload a valid PDF document (.pdf, max 10 MB).',
      };
    }
    return { valid: true, kind: 'pdf' };
  }

  if (mode === 'image') {
    if (!isImage) {
      return {
        valid: false,
        error: 'Please upload a JPG, PNG, or WEBP image (max 10 MB).',
      };
    }
    return { valid: true, kind: 'image' };
  }

  if (isPdf) return { valid: true, kind: 'pdf' };
  if (isImage) return { valid: true, kind: 'image' };

  return {
    valid: false,
    error: 'Unsupported file type. Allowed formats: JPG, PNG, WEBP, or PDF (max 10 MB).',
  };
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file bytes.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

/**
 * Compresses an image Blob/File client-side via canvas so its longest side is at most 1600px.
 */
export async function compressImageBlob(
  blob: Blob,
  maxDimension: number = MAX_IMAGE_DIMENSION,
  onProgress?: (pct: number) => void,
): Promise<CompressedImageAsset> {
  onProgress?.(20);
  const objectUrl = URL.createObjectURL(blob);

  try {
    const img = await loadImageElement(objectUrl);
    onProgress?.(55);

    const scale = Math.min(
      1,
      maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas 2D context is unavailable.');
    }

    // Fill warm white/ivory base before drawing so transparent PNGs compress cleanly as JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    onProgress?.(85);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const approxBytes = Math.round((base64.length * 3) / 4);

    onProgress?.(100);
    return {
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
      width,
      height,
      sizeBytes: approxBytes,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Renders every PDF page client-side (max 1600px per page) for previews and per-page transcription.
 */
export async function processPdfFile(
  file: File,
  onProgress?: (pct: number) => void,
): Promise<ProcessedPdfAsset> {
  onProgress?.(10);
  const [arrayBuffer, pdfBase64] = await Promise.all([
    file.arrayBuffer(),
    blobToBase64(file),
  ]);

  onProgress?.(25);
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const pages: RenderedPdfPage[] = [];

  for (let pageNum = 1; pageNum <= pageCount; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetScale = Math.min(
      2,
      MAX_IMAGE_DIMENSION /
        Math.max(baseViewport.width || 1, baseViewport.height || 1),
    );
    const viewport = page.getViewport({ scale: Math.max(1, targetScale) });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize canvas for PDF rendering.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);

    pages.push({
      pageNumber: pageNum,
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
      width: canvas.width,
      height: canvas.height,
    });

    const pct = 25 + Math.round((pageNum / pageCount) * 75);
    onProgress?.(pct);
  }

  return {
    pageCount,
    pages,
    pdfBase64,
  };
}
