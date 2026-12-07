import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileWarning,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { detectPromptInjection } from '../../lib/llm';
import { ProviderBadge } from '../ui/ProviderBadge';
import type { TranscriptionResult } from '../../types/rubricheck';

export interface TranscribedScriptItem {
  id: string;
  label: string;
  pageNumber?: number;
  rollNo?: string;
  studentName?: string;
  previewPages: string[];
  transcription: TranscriptionResult | null;
  editedText: string;
  confirmed: boolean;
  isTranscribing: boolean;
  error?: string;
  evaluationId: string | null;
}

interface TranscriptionReviewPanelProps {
  scripts: TranscribedScriptItem[];
  activeScriptIndex: number;
  onSelectScriptIndex: (index: number) => void;
  onEditText: (index: number, nextText: string) => void;
  onUpdateStudentMeta?: (
    index: number,
    patch: { rollNo?: string; studentName?: string },
  ) => void;
  onConfirmTranscription: (index: number) => void;
  onRetryTranscribe: (index: number) => void;
  onSaveAllPagesToBatch?: () => void;
}

export function TranscriptionReviewPanel({
  scripts,
  activeScriptIndex,
  onSelectScriptIndex,
  onEditText,
  onUpdateStudentMeta,
  onConfirmTranscription,
  onRetryTranscribe,
  onSaveAllPagesToBatch,
}: TranscriptionReviewPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const [previewPageIdx, setPreviewPageIdx] = useState(0);

  const active = scripts[activeScriptIndex];
  if (!active) return null;

  const currentPreview =
    active.previewPages[
      Math.min(previewPageIdx, Math.max(0, active.previewPages.length - 1))
    ];
  const legibility = active.transcription?.legibility ?? 'medium';
  const illegibleCount = Math.max(
    active.transcription?.illegible_count ?? 0,
    (active.editedText.match(/\[illegible\]/gi) ?? []).length,
  );
  const hasLegibilityWarning = legibility === 'low' || illegibleCount > 0;
  const hasInjectionWarning = detectPromptInjection(active.editedText);

  return (
    <div className="space-y-4">
      {/* Per-page selector + Roll No / Name inputs for split multi-page PDFs */}
      {scripts.length > 1 && (
        <div className="space-y-3 rounded-2xl border border-border bg-bg p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-wide text-mocha-muted uppercase">
              Separate Answer Per Page ({scripts.length} scripts)
            </p>
            {onSaveAllPagesToBatch && (
              <button
                type="button"
                disabled={scripts.some((s) => s.isTranscribing)}
                onClick={onSaveAllPagesToBatch}
                className="cursor-pointer rounded-xl bg-mocha px-3 py-1.5 text-[11px] font-semibold text-ivory shadow-stationery hover:opacity-95 disabled:opacity-45"
              >
                Save All {scripts.length} Pages to Batch Test
              </button>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {scripts.map((script, idx) => {
              const isSelected = idx === activeScriptIndex;
              return (
                <div
                  key={script.id}
                  className={`flex items-start gap-2.5 rounded-2xl border p-2.5 transition-colors ${
                    isSelected
                      ? 'border-mocha bg-paper shadow-stationery'
                      : 'border-border bg-paper/75'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectScriptIndex(idx);
                      setPreviewPageIdx(0);
                    }}
                    aria-label={`Select ${script.label}`}
                    className="relative h-16 w-12 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-border bg-bg"
                  >
                    {script.previewPages[0] ? (
                      <img
                        src={script.previewPages[0]}
                        alt={`${script.label} thumbnail`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-[10px] text-mocha-muted">
                        P{idx + 1}
                      </span>
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectScriptIndex(idx);
                          setPreviewPageIdx(0);
                        }}
                        className="cursor-pointer text-left text-xs font-semibold text-mocha hover:underline"
                      >
                        {script.label}
                      </button>
                      {script.confirmed && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-mocha" />
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={script.rollNo ?? ''}
                        onChange={(e) =>
                          onUpdateStudentMeta?.(idx, { rollNo: e.target.value })
                        }
                        placeholder={`Roll No (P${idx + 1})`}
                        aria-label={`Roll No for ${script.label}`}
                        className="w-full rounded-lg border border-border bg-bg px-2 py-1 text-[11px] text-mocha"
                      />
                      <input
                        type="text"
                        value={script.studentName ?? ''}
                        onChange={(e) =>
                          onUpdateStudentMeta?.(idx, {
                            studentName: e.target.value,
                          })
                        }
                        placeholder="Student Name"
                        aria-label={`Student Name for ${script.label}`}
                        className="w-full rounded-lg border border-border bg-bg px-2 py-1 text-[11px] text-mocha"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Verify transcription banner */}
      <div
        role="status"
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs ${
          active.confirmed
            ? 'border-mocha/30 bg-champagne/65 text-mocha'
            : 'border-mocha/35 bg-champagne/45 text-mocha'
        }`}
      >
        <div className="flex items-center gap-2">
          {active.confirmed ? (
            <ShieldCheck className="h-4 w-4 shrink-0 text-mocha" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-mocha" />
          )}
          <div>
            <span className="font-semibold">
              {active.confirmed
                ? 'Transcription verified by faculty'
                : 'Verify transcription'}
            </span>
            <span className="ml-1.5 text-mocha-muted">
              {active.confirmed
                ? 'Ready to run rubric evaluation.'
                : 'Compare text against the original image/PDF and confirm before evaluating.'}
            </span>
          </div>
        </div>

        {active.transcription && (
          <div className="flex flex-wrap items-center gap-1.5">
            <ProviderBadge
              provider={active.transcription.provider}
              modelUsed={active.transcription.modelUsed}
            />
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                legibility === 'low'
                  ? 'border-mocha bg-blush text-mocha'
                  : legibility === 'medium'
                    ? 'border-border bg-paper text-mocha'
                    : 'border-border bg-champagne text-mocha'
              }`}
            >
              Legibility: {legibility}
            </span>

            {illegibleCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-mocha bg-blush px-2.5 py-0.5 text-[11px] font-semibold text-mocha tabular-nums">
                <FileWarning className="h-3 w-3" />
                {illegibleCount} [illegible]
              </span>
            )}
          </div>
        )}
      </div>

      {/* Warning chips for low legibility / illegible words / injection */}
      {(hasLegibilityWarning || hasInjectionWarning) && !active.isTranscribing && (
        <div className="flex flex-col gap-2">
          {hasLegibilityWarning && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-mocha/45 bg-blush/65 px-3.5 py-2.5 text-xs text-mocha"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Low legibility or{' '}
                <code className="rounded bg-paper px-1 font-semibold">
                  [illegible]
                </code>{' '}
                words detected. Check the scan carefully—evaluation will force{' '}
                <strong>Needs faculty review</strong>.
              </span>
            </div>
          )}

          {hasInjectionWarning && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-mocha bg-blush/80 px-3.5 py-2.5 text-xs text-mocha"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Instruction-like text detected inside the scanned answer. It
                will be treated strictly as inert data and flagged during
                evaluation.
              </span>
            </div>
          )}
        </div>
      )}

      {/* Side-by-side Original Image/PDF + Editable Transcription */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Original preview */}
        <div className="flex flex-col rounded-2xl border border-border bg-bg p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wide text-mocha-muted uppercase">
              Original {active.pageNumber ? `Page ${active.pageNumber}` : 'Scan'}
            </span>
            {active.previewPages.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewPageIdx((p) => Math.max(0, p - 1))
                  }
                  disabled={previewPageIdx === 0}
                  aria-label="Previous PDF page"
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-border bg-paper text-mocha disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1 text-[11px] font-medium text-mocha tabular-nums">
                  {previewPageIdx + 1}/{active.previewPages.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewPageIdx((p) =>
                      Math.min(active.previewPages.length - 1, p + 1),
                    )
                  }
                  disabled={previewPageIdx >= active.previewPages.length - 1}
                  aria-label="Next PDF page"
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-border bg-paper text-mocha disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {currentPreview ? (
            <img
              src={currentPreview}
              alt={`Original student answer preview (${active.label})`}
              className="max-h-72 w-full rounded-xl border border-border bg-paper object-contain"
            />
          ) : (
            <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-border text-xs text-mocha-muted">
              No preview available
            </div>
          )}
        </div>

        {/* Editable transcription */}
        <div className="flex flex-col rounded-2xl border border-border bg-bg p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor={`transcription-editor-${active.id}`}
              className="text-[11px] font-semibold tracking-wide text-mocha-muted uppercase"
            >
              Transcribed Text (Editable)
            </label>
            {active.isTranscribing && (
              <span className="text-[11px] font-semibold text-mocha">
                Transcribing...
              </span>
            )}
          </div>

          {active.isTranscribing ? (
            <div
              aria-label="Transcribing uploaded script"
              className="flex-1 animate-pulse space-y-2.5 rounded-xl border border-border bg-paper p-3.5"
            >
              <div className="h-3.5 w-11/12 rounded-full bg-champagne/75" />
              <div className="h-3.5 w-full rounded-full bg-blush/55" />
              <div className="h-3.5 w-4/5 rounded-full bg-champagne/65" />
              <div className="h-3.5 w-9/12 rounded-full bg-blush/45" />
              <div className="h-3.5 w-3/5 rounded-full bg-border" />
            </div>
          ) : active.error ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-mocha/45 bg-blush/50 p-4 text-center text-xs text-mocha">
              <p>{active.error}</p>
              <button
                type="button"
                onClick={() => onRetryTranscribe(activeScriptIndex)}
                className="cursor-pointer rounded-xl bg-mocha px-3.5 py-1.5 text-xs font-semibold text-ivory"
              >
                Retry Transcription
              </button>
            </div>
          ) : (
            <motion.div
              key={`${active.id}-${active.transcription?.text ?? ''}`}
              initial={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 0, clipPath: 'inset(0 0 100% 0)' }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, clipPath: 'inset(0 0 0% 0)' }
              }
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-1 flex-col"
            >
              <textarea
                id={`transcription-editor-${active.id}`}
                rows={8}
                value={active.editedText}
                onChange={(e) => onEditText(activeScriptIndex, e.target.value)}
                placeholder="Transcription will appear here for faculty review..."
                className="w-full flex-1 rounded-xl border border-border bg-paper p-3 text-sm leading-relaxed text-mocha"
              />
            </motion.div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-mocha-muted">
              {active.confirmed
                ? 'Confirmed — Evaluate enabled'
                : 'Required before grading'}
            </span>

            <button
              type="button"
              onClick={() => onConfirmTranscription(activeScriptIndex)}
              disabled={
                active.isTranscribing ||
                Boolean(active.error) ||
                active.editedText.trim().length === 0 ||
                active.confirmed
              }
              className={`btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-stationery transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                active.confirmed
                  ? 'border border-border bg-champagne text-mocha'
                  : 'bg-mocha text-ivory'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {active.confirmed ? 'Transcription Confirmed' : 'Confirm transcription'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
