import {
  CheckCircle2,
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
  EvaluationRecord,
} from '../../types/rubricheck';

interface BatchRowReviewPanelProps {
  record: EvaluationRecord;
  onApprove: (
    recordId: string,
    payload: {
      rollNo: string;
      studentName: string;
      approvedCriteria: CriterionScore[];
      comment: string;
    },
  ) => void;
  onUnverify: (recordId: string) => void;
}

function cloneCriteria(criteria: CriterionScore[]): CriterionScore[] {
  return criteria.map((c) => ({
    ...c,
    correction: c.correction ? { ...c.correction } : null,
  }));
}

export function BatchRowReviewPanel({
  record,
  onApprove,
  onUnverify,
}: BatchRowReviewPanelProps) {
  const sourceCriteria =
    record.facultyStatus === 'verified' && record.verification
      ? record.verification.finalCriteria
      : (record.aiResult?.criteria ?? []);

  const [rollNo, setRollNo] = useState(record.rollNo);
  const [studentName, setStudentName] = useState(record.studentName);
  const [comment, setComment] = useState(record.verification?.comment ?? '');
  const [draftCriteria, setDraftCriteria] = useState<CriterionScore[]>(() =>
    cloneCriteria(sourceCriteria),
  );

  useEffect(() => {
    setRollNo(record.rollNo);
    setStudentName(record.studentName);
    setComment(record.verification?.comment ?? '');
    setDraftCriteria(cloneCriteria(sourceCriteria));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    record.id,
    record.rollNo,
    record.studentName,
    record.facultyStatus,
    record.verification,
    record.aiResult,
  ]);

  const recomputedTotal = Number(
    draftCriteria.reduce((sum, c) => sum + c.awarded, 0).toFixed(2),
  );
  const maxTotal =
    Number(draftCriteria.reduce((sum, c) => sum + c.max, 0).toFixed(2)) || 5;

  const adjustAwarded = (idx: number, delta: number) => {
    setDraftCriteria((prev) =>
      prev.map((c, i) => {
        if (i !== idx) return c;
        const nextAwarded = Math.max(
          0,
          Math.min(c.max, Math.round((c.awarded + delta) * 2) / 2),
        );
        if (nextAwarded >= c.max) {
          return {
            ...c,
            awarded: nextAwarded,
            correction: null,
            well_done:
              c.well_done ??
              `Well done — your response clearly meets ${c.name} rubric expectations.`,
          };
        }
        return {
          ...c,
          awarded: nextAwarded,
          correction: c.correction ?? {
            criterion: c.name,
            what_was_missing: `Part of the ${c.name} rubric expectation was missing.`,
            how_to_fix: `1. Check the ${c.name} rubric descriptor and expand your written explanation.`,
            example_hint: `Sentence starter: "Regarding ${c.name}, ..."`,
          },
        };
      }),
    );
  };

  const updateCorrectionField = (
    idx: number,
    field: keyof CriterionCorrection,
    value: string,
  ) => {
    setDraftCriteria((prev) =>
      prev.map((c, i) => {
        if (i !== idx) return c;
        const base: CriterionCorrection = c.correction ?? {
          criterion: c.name,
          what_was_missing: '',
          how_to_fix: '',
          example_hint: '',
        };
        return {
          ...c,
          correction: {
            ...base,
            [field]: value,
          },
        };
      }),
    );
  };

  const updateWellDone = (idx: number, value: string) => {
    setDraftCriteria((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, well_done: value } : c)),
    );
  };

  const deleteCorrection = (idx: number) => {
    setDraftCriteria((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, correction: null } : c)),
    );
  };

  const addCorrection = (idx: number) => {
    setDraftCriteria((prev) =>
      prev.map((c, i) =>
        i === idx
          ? {
              ...c,
              correction: {
                criterion: c.name,
                what_was_missing: '',
                how_to_fix: '',
                example_hint: '',
              },
            }
          : c,
      ),
    );
  };

  const isApproved = record.facultyStatus === 'verified';

  return (
    <div className="space-y-4 rounded-2xl border border-mocha/30 bg-bg p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-heading text-base font-semibold text-mocha">
              Faculty Review &amp; Self-Correction Guidance
            </h4>
            {isApproved ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-mocha/40 bg-champagne/80 px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                <ShieldCheck className="h-3 w-3" />
                Verified by faculty
              </span>
            ) : (
              <span className="rounded-full border border-border bg-blush/70 px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                Pending faculty review
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-mocha-muted">
            Edit, delete, or add self-correction guidance per criterion. Only
            faculty-approved corrections appear in the Class Results PDF.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-semibold text-mocha tabular-nums">
            Total: {recomputedTotal} / {maxTotal}
          </span>
        </div>
      </div>

      {/* Student Roll No & Name */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`roll-${record.id}`}
            className="block text-[11px] font-semibold text-mocha-muted uppercase"
          >
            Roll No
          </label>
          <input
            id={`roll-${record.id}`}
            type="text"
            value={rollNo}
            onChange={(e) => setRollNo(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-medium text-mocha"
          />
        </div>
        <div>
          <label
            htmlFor={`name-${record.id}`}
            className="block text-[11px] font-semibold text-mocha-muted uppercase"
          >
            Student Name
          </label>
          <input
            id={`name-${record.id}`}
            type="text"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-medium text-mocha"
          />
        </div>
      </div>

      {/* Per-Criterion Editable Corrections */}
      <div className="space-y-3">
        {draftCriteria.map((criterion, idx) => {
          const isFullMarks = criterion.awarded >= criterion.max;

          return (
            <div
              key={criterion.name}
              className="rounded-2xl border border-border bg-paper p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                <div>
                  <span className="font-heading text-sm font-semibold text-mocha">
                    {criterion.name}
                  </span>
                  <span className="ml-2 text-xs text-mocha-muted">
                    {criterion.reason}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustAwarded(idx, -0.5)}
                    aria-label={`Decrease ${criterion.name} mark`}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-xs font-semibold text-mocha hover:bg-blush/50"
                  >
                    -
                  </button>
                  <span className="min-w-[46px] text-center text-xs font-semibold text-mocha tabular-nums">
                    {criterion.awarded} / {criterion.max}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustAwarded(idx, 0.5)}
                    aria-label={`Increase ${criterion.name} mark`}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-xs font-semibold text-mocha hover:bg-champagne/65"
                  >
                    +
                  </button>
                </div>
              </div>

              {isFullMarks ? (
                <div className="mt-3">
                  <label
                    htmlFor={`welldone-${record.id}-${idx}`}
                    className="block text-[11px] font-semibold text-mocha-muted uppercase"
                  >
                    Strength (&ldquo;Well done&rdquo; note)
                  </label>
                  <input
                    id={`welldone-${record.id}-${idx}`}
                    type="text"
                    value={criterion.well_done ?? ''}
                    onChange={(e) => updateWellDone(idx, e.target.value)}
                    placeholder="Well done — ..."
                    className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-1.5 text-xs text-mocha"
                  />
                </div>
              ) : criterion.correction ? (
                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-mocha-muted uppercase">
                      Self-Correction Guidance
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteCorrection(idx)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-blush/55 px-2 py-0.5 text-[11px] font-semibold text-mocha hover:bg-blush"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete correction
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor={`missing-${record.id}-${idx}`}
                      className="block text-[11px] font-medium text-mocha-muted"
                    >
                      What was missing (1 sentence)
                    </label>
                    <input
                      id={`missing-${record.id}-${idx}`}
                      type="text"
                      value={criterion.correction.what_was_missing}
                      onChange={(e) =>
                        updateCorrectionField(
                          idx,
                          'what_was_missing',
                          e.target.value,
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-1.5 text-xs text-mocha"
                    />
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`howtofix-${record.id}-${idx}`}
                        className="block text-[11px] font-medium text-mocha-muted"
                      >
                        How to fix (1–2 steps)
                      </label>
                      <textarea
                        id={`howtofix-${record.id}-${idx}`}
                        rows={2}
                        value={criterion.correction.how_to_fix}
                        onChange={(e) =>
                          updateCorrectionField(
                            idx,
                            'how_to_fix',
                            e.target.value,
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-bg p-2 text-xs text-mocha"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`hint-${record.id}-${idx}`}
                        className="block text-[11px] font-medium text-mocha-muted"
                      >
                        Example hint / sentence starter
                      </label>
                      <textarea
                        id={`hint-${record.id}-${idx}`}
                        rows={2}
                        value={criterion.correction.example_hint}
                        onChange={(e) =>
                          updateCorrectionField(
                            idx,
                            'example_hint',
                            e.target.value,
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-bg p-2 text-xs text-mocha"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-dashed border-border bg-bg px-3 py-2">
                  <span className="text-xs text-mocha-muted">
                    No correction attached for this criterion.
                  </span>
                  <button
                    type="button"
                    onClick={() => addCorrection(idx)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-champagne/80 px-2.5 py-1 text-[11px] font-semibold text-mocha hover:bg-champagne"
                  >
                    <Plus className="h-3 w-3" />
                    Add correction
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Faculty Comment */}
      <div>
        <label
          htmlFor={`comment-${record.id}`}
          className="flex items-center gap-1.5 text-[11px] font-semibold text-mocha-muted uppercase"
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          Faculty Comment (Optional)
        </label>
        <input
          id={`comment-${record.id}`}
          type="text"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Optional note printed on summary & student feedback sheet..."
          className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs text-mocha"
        />
      </div>

      {/* Approval Action */}
      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
        {isApproved && (
          <button
            type="button"
            onClick={() => onUnverify(record.id)}
            className="cursor-pointer rounded-2xl border border-border bg-paper px-3.5 py-2 text-xs font-medium text-mocha hover:bg-blush/45"
          >
            Mark Unverified
          </button>
        )}

        <button
          type="button"
          onClick={() =>
            onApprove(record.id, {
              rollNo: rollNo.trim() || record.rollNo,
              studentName: studentName.trim() || record.studentName,
              approvedCriteria: draftCriteria,
              comment: comment.trim(),
            })
          }
          className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory shadow-stationery"
        >
          {isApproved ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Update Approved Corrections
            </>
          ) : (
            <>
              <Stamp className="h-3.5 w-3.5" />
              Approve &amp; Verify Row
            </>
          )}
        </button>
      </div>
    </div>
  );
}
