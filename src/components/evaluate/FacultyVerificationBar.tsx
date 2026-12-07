import { motion } from 'framer-motion';
import {
  Check,
  Edit3,
  MessageSquareText,
  Plus,
  ShieldCheck,
  Stamp,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  CriterionCorrection,
  CriterionScore,
  EvaluationResult,
  FacultyVerification,
} from '../../types/rubricheck';

interface FacultyVerificationBarProps {
  aiResult: EvaluationResult;
  verification: FacultyVerification | null;
  onVerify: (verification: FacultyVerification) => void;
}

function cloneCriteria(criteria: CriterionScore[]): CriterionScore[] {
  return criteria.map((c) => ({
    ...c,
    correction: c.correction ? { ...c.correction } : null,
  }));
}

function sanitizeCriterion(criterion: CriterionScore): CriterionScore {
  const wellDone = criterion.well_done?.trim() || undefined;
  if (criterion.awarded >= criterion.max) {
    return {
      ...criterion,
      correction: null,
      well_done: wellDone || 'Well done — rubric criterion met in full.',
    };
  }
  const c = criterion.correction;
  if (
    !c ||
    (!c.what_was_missing.trim() &&
      !c.how_to_fix.trim() &&
      !c.example_hint.trim())
  ) {
    return { ...criterion, correction: null, well_done: undefined };
  }
  return {
    ...criterion,
    well_done: undefined,
    correction: {
      criterion: c.criterion || criterion.name,
      what_was_missing: c.what_was_missing.trim(),
      how_to_fix: c.how_to_fix.trim(),
      example_hint: c.example_hint.trim(),
    },
  };
}

export function FacultyVerificationBar({
  aiResult,
  verification,
  onVerify,
}: FacultyVerificationBarProps) {
  const [isOverriding, setIsOverriding] = useState(false);
  const [showCorrectionsEditor, setShowCorrectionsEditor] = useState(true);
  const [draftCriteria, setDraftCriteria] = useState<CriterionScore[]>(() =>
    cloneCriteria(verification?.finalCriteria ?? aiResult.criteria),
  );
  const [comment, setComment] = useState(verification?.comment ?? '');
  const [isEditingExisting, setIsEditingExisting] = useState(false);

  useEffect(() => {
    setDraftCriteria(
      cloneCriteria(verification?.finalCriteria ?? aiResult.criteria),
    );
    setComment(verification?.comment ?? '');
    setIsOverriding(verification?.status === 'overridden');
    setIsEditingExisting(false);
  }, [aiResult, verification]);

  const overrideTotal = Number(
    draftCriteria.reduce((sum, c) => sum + c.awarded, 0).toFixed(2),
  );
  const maxTotal = Number(
    aiResult.criteria.reduce((sum, c) => sum + c.max, 0).toFixed(2),
  );

  const handleAdjustMark = (index: number, delta: number) => {
    setDraftCriteria((prev) =>
      prev.map((criterion, i) => {
        if (i !== index) return criterion;
        const nextAwarded = Math.max(
          0,
          Math.min(
            criterion.max,
            Math.round((criterion.awarded + delta) * 2) / 2,
          ),
        );
        return {
          ...criterion,
          awarded: nextAwarded,
          well_done:
            nextAwarded >= criterion.max
              ? criterion.well_done ||
                'Well done — rubric criterion met in full.'
              : criterion.well_done,
        };
      }),
    );
  };

  const handleUpdateCorrectionField = (
    index: number,
    field: keyof Omit<CriterionCorrection, 'criterion'>,
    value: string,
  ) => {
    setDraftCriteria((prev) =>
      prev.map((criterion, i) => {
        if (i !== index) return criterion;
        const base: CriterionCorrection = criterion.correction ?? {
          criterion: criterion.name,
          what_was_missing: '',
          how_to_fix: '',
          example_hint: '',
        };
        return {
          ...criterion,
          correction: { ...base, [field]: value },
        };
      }),
    );
  };

  const handleDeleteCorrection = (index: number) => {
    setDraftCriteria((prev) =>
      prev.map((criterion, i) =>
        i === index ? { ...criterion, correction: null } : criterion,
      ),
    );
  };

  const handleAddCorrection = (index: number) => {
    setDraftCriteria((prev) =>
      prev.map((criterion, i) =>
        i === index
          ? {
              ...criterion,
              correction: {
                criterion: criterion.name,
                what_was_missing: '',
                how_to_fix: '',
                example_hint: '',
              },
            }
          : criterion,
      ),
    );
  };

  const handleUpdateWellDone = (index: number, value: string) => {
    setDraftCriteria((prev) =>
      prev.map((criterion, i) =>
        i === index ? { ...criterion, well_done: value } : criterion,
      ),
    );
  };

  const buildSanitizedDecision = (preserveAiMarks: boolean) => {
    const finalCriteria = draftCriteria.map((criterion, idx) =>
      sanitizeCriterion(
        preserveAiMarks
          ? { ...criterion, awarded: aiResult.criteria[idx]?.awarded ?? criterion.awarded }
          : criterion,
      ),
    );
    const finalTotal = Number(
      finalCriteria.reduce((sum, c) => sum + c.awarded, 0).toFixed(2),
    );
    const changed = finalCriteria.some(
      (c, idx) => c.awarded !== aiResult.criteria[idx]?.awarded,
    );
    return {
      status: changed ? ('overridden' as const) : ('approved' as const),
      finalCriteria,
      finalTotal,
      comment: comment.trim(),
      verifiedAt: new Date().toISOString(),
    };
  };

  const handleApprove = () => {
    onVerify(buildSanitizedDecision(true));
    setIsEditingExisting(false);
  };

  const handleConfirmOverride = () => {
    onVerify(buildSanitizedDecision(false));
    setIsEditingExisting(false);
  };

  if (verification && !isEditingExisting) {
    const approvedCorrectionCount = verification.finalCriteria.filter(
      (c) => c.awarded < c.max && c.correction,
    ).length;
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl border border-mocha/30 bg-champagne/50 p-5 shadow-stationery sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-mocha" />
              <h4 className="font-heading text-lg font-semibold text-mocha">
                Final Faculty Decision Recorded
              </h4>
            </div>
            <p className="mt-1 text-sm text-mocha">
              Final Score:{' '}
              <span className="font-heading text-lg font-semibold tabular-nums">
                {verification.finalTotal} / {maxTotal}
              </span>{' '}
              <span className="ml-1 rounded-full border border-border bg-paper px-2.5 py-0.5 text-xs font-semibold text-mocha">
                {verification.status === 'overridden'
                  ? 'Faculty Overridden'
                  : 'AI Draft Approved'}
              </span>
              <span className="ml-1.5 rounded-full border border-border bg-paper px-2.5 py-0.5 text-xs font-medium text-mocha-muted">
                {approvedCorrectionCount} correction
                {approvedCorrectionCount === 1 ? '' : 's'} approved
              </span>
            </p>
            {verification.comment && (
              <p className="mt-2 rounded-2xl border border-border bg-paper/85 px-3.5 py-2 text-xs leading-relaxed text-mocha">
                <span className="font-semibold">Faculty note: </span>
                {verification.comment}
              </p>
            )}
          </div>

          {/* Animated "Verified by faculty" ink stamp */}
          <motion.div
            initial={{ scale: 1.5, opacity: 0, rotate: -10 }}
            animate={{ scale: 1, opacity: 1, rotate: -3 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            className="inline-flex shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-mocha bg-paper px-4 py-2.5 text-center shadow-stationery"
          >
            <div className="flex items-center gap-1.5 text-mocha">
              <Stamp className="h-4 w-4" />
              <span className="font-heading text-sm font-bold tracking-wide uppercase">
                Verified by faculty
              </span>
            </div>
            <span className="mt-0.5 text-[10px] font-medium text-mocha-muted tabular-nums">
              {new Date(verification.verifiedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </motion.div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setIsEditingExisting(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-blush/45"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Amend Verification
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="rounded-3xl border border-border bg-paper p-5 shadow-stationery sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5">
        <div>
          <h4 className="font-heading text-base font-semibold text-mocha">
            Faculty Verification Bar
          </h4>
          <p className="text-xs text-mocha-muted">
            AI marks and self-corrections are drafts only. Edit corrections,
            approve, or override marks before finalizing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCorrectionsEditor((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-3.5 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne/45"
          >
            {showCorrectionsEditor ? 'Hide Corrections' : 'Edit Corrections'}
          </button>
          <button
            type="button"
            onClick={() => setIsOverriding((prev) => !prev)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              isOverriding
                ? 'border-mocha bg-mocha text-ivory'
                : 'border-border bg-champagne/70 text-mocha hover:bg-champagne'
            }`}
          >
            <Edit3 className="h-3.5 w-3.5" />
            {isOverriding ? 'Hide Mark Overrides' : 'Override Marks'}
          </button>
        </div>
      </div>

      {isOverriding && (
        <div className="mt-4 space-y-2.5 rounded-2xl border border-border bg-bg p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-mocha-muted uppercase">
            <span>Per-Criterion Faculty Marks</span>
            <span className="text-mocha tabular-nums">
              New Total: {overrideTotal} / {maxTotal}
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {draftCriteria.map((criterion, idx) => (
              <div
                key={criterion.name}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-paper px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-mocha">
                    {criterion.name}
                  </p>
                  <p className="text-[11px] text-mocha-muted tabular-nums">
                    AI: {aiResult.criteria[idx]?.awarded ?? criterion.awarded} /{' '}
                    {criterion.max}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAdjustMark(idx, -0.5)}
                    aria-label={`Decrease ${criterion.name} override`}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-sm font-semibold text-mocha hover:bg-blush/55"
                  >
                    -
                  </button>
                  <span className="w-10 text-center text-sm font-semibold text-mocha tabular-nums">
                    {criterion.awarded}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAdjustMark(idx, 0.5)}
                    aria-label={`Increase ${criterion.name} override`}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-sm font-semibold text-mocha hover:bg-champagne/75"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showCorrectionsEditor && (
        <div className="mt-4 space-y-2.5 rounded-2xl border border-border bg-bg p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-mocha-muted uppercase">
              Student Self-Correction Guidance (Faculty Editable)
            </span>
            <span className="text-[11px] text-mocha-muted">
              Only approved notes appear in student feedback
            </span>
          </div>

          <div className="space-y-3">
            {draftCriteria.map((criterion, idx) => (
              <div
                key={criterion.name}
                className="rounded-2xl border border-border bg-paper p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-mocha">
                    {criterion.name}{' '}
                    <span className="font-normal text-mocha-muted tabular-nums">
                      ({criterion.awarded} / {criterion.max})
                    </span>
                  </span>

                  {criterion.awarded < criterion.max ? (
                    criterion.correction ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteCorrection(idx)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-bg px-2.5 py-1 text-[11px] font-semibold text-mocha hover:bg-blush/45"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete Correction
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddCorrection(idx)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-champagne/65 px-2.5 py-1 text-[11px] font-semibold text-mocha hover:bg-champagne"
                      >
                        <Plus className="h-3 w-3" />
                        Add Correction
                      </button>
                    )
                  ) : (
                    <span className="rounded-full bg-champagne/65 px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                      Full Marks — Strength Note
                    </span>
                  )}
                </div>

                {criterion.awarded >= criterion.max ? (
                  <div className="mt-2">
                    <label className="block text-[11px] font-semibold text-mocha-muted">
                      Well Done Note
                    </label>
                    <input
                      type="text"
                      value={criterion.well_done ?? ''}
                      onChange={(e) =>
                        handleUpdateWellDone(idx, e.target.value)
                      }
                      placeholder="Short encouraging note on what the student got right..."
                      className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-1.5 text-xs text-mocha focus:border-mocha focus:outline-none"
                    />
                  </div>
                ) : criterion.correction ? (
                  <div className="mt-2.5 grid gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-mocha-muted">
                        What was missing (1 sentence)
                      </label>
                      <input
                        type="text"
                        value={criterion.correction.what_was_missing}
                        onChange={(e) =>
                          handleUpdateCorrectionField(
                            idx,
                            'what_was_missing',
                            e.target.value,
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-1.5 text-xs text-mocha focus:border-mocha focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-mocha-muted">
                        How to fix (1–2 concrete steps)
                      </label>
                      <textarea
                        rows={2}
                        value={criterion.correction.how_to_fix}
                        onChange={(e) =>
                          handleUpdateCorrectionField(
                            idx,
                            'how_to_fix',
                            e.target.value,
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-1.5 text-xs text-mocha focus:border-mocha focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-mocha-muted">
                        Example hint / sentence starter
                      </label>
                      <input
                        type="text"
                        value={criterion.correction.example_hint}
                        onChange={(e) =>
                          handleUpdateCorrectionField(
                            idx,
                            'example_hint',
                            e.target.value,
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-1.5 text-xs text-mocha focus:border-mocha focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-xs italic text-mocha-muted">
                    No correction note attached. Click &ldquo;Add Correction&rdquo; to
                    write guidance for this student.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4">
        <label
          htmlFor="faculty-comment"
          className="flex items-center gap-1.5 text-xs font-semibold text-mocha-muted uppercase"
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          Faculty Comment (Optional)
        </label>
        <textarea
          id="faculty-comment"
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add constructive faculty rationale or feedback note..."
          className="mt-2 w-full rounded-2xl border border-border bg-bg px-3.5 py-2.5 text-sm text-mocha placeholder:text-mocha-muted/65 focus:border-mocha focus:outline-none"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        {!isOverriding ? (
          <button
            type="button"
            onClick={handleApprove}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery transition-opacity hover:opacity-95"
          >
            <Check className="h-4 w-4" />
            Approve Draft ({aiResult.total}/{maxTotal})
          </button>
        ) : (
          <button
            type="button"
            onClick={handleConfirmOverride}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery transition-opacity hover:opacity-95"
          >
            <Stamp className="h-4 w-4" />
            Save Verified Marks ({overrideTotal}/{maxTotal})
          </button>
        )}
      </div>
    </div>
  );
}
