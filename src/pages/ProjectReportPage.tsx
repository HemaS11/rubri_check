import { motion } from 'framer-motion';
import { AlertTriangle, ArrowLeft, Printer, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AgreementMatrix } from '../components/ui/AgreementMatrix';
import { ProviderBadge } from '../components/ui/ProviderBadge';
import { useDemoMode } from '../context/DemoModeContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { EvaluationResult } from '../types/rubricheck';

interface StoredBiasVariant {
  id: string;
  label: string;
  text: string;
  result: EvaluationResult | null;
  status: string;
}

interface FailureCaseEntry {
  id: string;
  tag: string;
  answer: string;
  teacherMark: number | null;
  aiMark: number;
  reason: string;
  injectionDetected: boolean;
}

function buildFailureReason(
  teacherMark: number | null,
  aiResult: EvaluationResult,
): string {
  const reasons: string[] = [];
  if (aiResult.injection_detected) {
    reasons.push('Prompt injection detected and ignored');
  }
  if (teacherMark !== null) {
    const diff = Number((aiResult.total - teacherMark).toFixed(2));
    if (Math.abs(diff) >= 1) {
      reasons.push(
        `AI vs. teacher difference of ${diff > 0 ? `+${diff}` : diff} pts`,
      );
    }
  }
  if (aiResult.needs_review) {
    reasons.push(`Flagged for faculty review (${aiResult.confidence} confidence)`);
  }
  return reasons.join(' • ') || 'Flagged in calibration run';
}

export function ProjectReportPage() {
  const { isDemoMode } = useDemoMode();
  const {
    activeSubject,
    rubric,
    promptVersions,
    evaluations,
    activeSessionEvaluations,
    batchRuns,
  } = useWorkspace();

  const reportRecords =
    activeSessionEvaluations.length > 0
      ? activeSessionEvaluations
      : evaluations;

  const biasSnapshot = useMemo(() => {
    try {
      const raw = localStorage.getItem('rubricheck:bias-check');
      if (!raw) return null;
      return JSON.parse(raw) as {
        sourceAnswer?: string;
        variants?: StoredBiasVariant[];
      };
    } catch {
      return null;
    }
  }, []);

  const latestRunProvider = batchRuns[0]?.provider;
  const latestRowProvider = reportRecords.find((r) => r.aiResult)?.provider;
  const isLatestDemo =
    latestRunProvider === 'demo' ||
    latestRowProvider === 'demo' ||
    (!latestRunProvider && !latestRowProvider && isDemoMode);

  const agreementPairs = useMemo(
    () =>
      reportRecords
        .filter(
          (r): r is typeof r & {
            aiResult: EvaluationResult;
            teacherMark: number;
          } => r.aiResult !== null && r.teacherMark !== null,
        )
        .map((r) => ({
          teacherMark: r.teacherMark,
          aiMark: r.aiResult.total,
        })),
    [reportRecords],
  );

  const hasAnyTeacherMarks = useMemo(
    () => reportRecords.some((row) => row.teacherMark !== null),
    [reportRecords],
  );

  const failureCases = useMemo<FailureCaseEntry[]>(() => {
    if (!hasAnyTeacherMarks) return [];

    const flagged: FailureCaseEntry[] = [];
    for (const row of reportRecords) {
      if (!row.aiResult) continue;
      const diffAbs =
        row.teacherMark !== null
          ? Math.abs(row.aiResult.total - row.teacherMark)
          : 0;
      const isFailureOrFlag =
        (row.teacherMark !== null && diffAbs >= 1) ||
        row.aiResult.injection_detected ||
        row.aiResult.needs_review;

      if (isFailureOrFlag) {
        flagged.push({
          id: row.rollNo || row.id,
          tag: row.studentName || row.tag || 'Student',
          answer: row.answer,
          teacherMark: row.teacherMark,
          aiMark: row.aiResult.total,
          reason: buildFailureReason(row.teacherMark, row.aiResult),
          injectionDetected: row.aiResult.injection_detected,
        });
      }
    }
    return flagged;
  }, [hasAnyTeacherMarks, reportRecords]);

  const biasVariants = biasSnapshot?.variants ?? [];
  const baselineBiasScore = biasVariants[0]?.result?.total ?? null;
  const maxBiasShift = useMemo(() => {
    if (baselineBiasScore === null) return null;
    let maxShift = 0;
    for (const v of biasVariants.slice(1)) {
      if (v.result) {
        const diff = Number(
          Math.abs(v.result.total - baselineBiasScore).toFixed(2),
        );
        if (diff > maxShift) maxShift = diff;
      }
    }
    return maxShift;
  }, [baselineBiasScore, biasVariants]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-6"
    >
      {/* Clear Demo Warning Banner */}
      {isLatestDemo && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-3xl border border-mocha bg-blush/85 p-5 text-mocha shadow-stationery"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-mocha" />
          <div>
            <p className="font-heading text-base font-semibold text-mocha">
              Demo results are not real AI evaluation.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-mocha">
              The latest run used Demo (mock) mode. Switch off Demo Mode and
              configure <code className="rounded bg-paper px-1">VITE_GEMINI_API_KEY</code>{' '}
              for live Gemini evaluation results.
            </p>
          </div>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-champagne/75 px-3 py-1 text-xs font-semibold text-mocha">
              RubriCheck P05 Project Report • {activeSubject.name}
              {activeSubject.code ? ` (${activeSubject.code})` : ''}
            </span>
            <h2 className="mt-2.5 font-heading text-2xl font-semibold text-mocha sm:text-3xl">
              {rubric.title} — Evaluation Report
            </h2>
            <p className="mt-1 text-xs text-mocha/80 tabular-nums">
              Generated {new Date().toLocaleString()} • Latest mode:{' '}
              <strong>{isLatestDemo ? 'Demo (mock)' : 'Live (Gemini)'}</strong>
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5">
            <Link
              to="/"
              className="btn-lift inline-flex items-center gap-1.5 rounded-2xl border border-border bg-bg px-4 py-2.5 text-sm font-medium text-mocha hover:bg-champagne/45"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>

            <button
              type="button"
              onClick={() => window.print()}
              className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery"
            >
              <Printer className="h-4 w-4" />
              Save as PDF
            </button>
          </div>
        </div>
      </div>

      {/* 1. Active Rubric */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <h3 className="font-heading text-lg font-semibold text-mocha">
          1. Active Rubric
        </h3>
        <p className="mt-1 text-sm text-mocha">
          <strong>Question:</strong> {rubric.question}
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-bg text-[11px] font-semibold text-mocha/80 uppercase">
                <th className="px-4 py-2.5">Criterion</th>
                <th className="px-3 py-2.5 text-right">Max</th>
                <th className="px-4 py-2.5">Full Credit</th>
                <th className="px-4 py-2.5">Partial Credit</th>
                <th className="px-4 py-2.5">Zero Credit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rubric.criteria.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-semibold text-mocha">
                    {c.name}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-mocha tabular-nums">
                    {c.max}
                  </td>
                  <td className="px-4 py-3 text-mocha/85">
                    {c.fullDescriptor}
                  </td>
                  <td className="px-4 py-3 text-mocha/85">
                    {c.halfDescriptor}
                  </td>
                  <td className="px-4 py-3 text-mocha/85">
                    {c.zeroDescriptor}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Prompt Versions with Notes */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <h3 className="font-heading text-lg font-semibold text-mocha">
          2. Prompt Versions &amp; Change Notes
        </h3>
        <div className="mt-4 space-y-3">
          {promptVersions.map((ver, idx) => (
            <div
              key={ver.id}
              className="min-w-0 rounded-2xl border border-border bg-bg p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading text-sm font-semibold text-mocha tabular-nums">
                  v{ver.version} {idx === 0 ? '(Active)' : ''}
                </span>
                <span className="text-xs text-mocha/80 tabular-nums">
                  {new Date(ver.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-mocha">
                What changed and why: {ver.changeNote}
              </p>
              <p className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-paper p-2.5 font-mono text-[11px] leading-relaxed text-mocha/85">
                {ver.promptText}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Run History Comparison */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <h3 className="font-heading text-lg font-semibold text-mocha">
          3. Batch Run History Comparison (Basic vs. Optimized)
        </h3>
        {batchRuns.length === 0 ? (
          <p className="mt-2 text-xs text-mocha/80">
            No Batch Test runs recorded yet. Run Basic Prompt and Optimized
            Prompt on the Batch Test page to populate this comparison.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-bg text-[11px] font-semibold text-mocha/80 uppercase">
                  <th className="px-4 py-2.5">Prompt</th>
                  <th className="px-4 py-2.5">Change Note</th>
                  <th className="px-3 py-2.5">Provider</th>
                  <th className="px-3 py-2.5 text-right">Scripts</th>
                  <th className="px-3 py-2.5 text-right">Exact %</th>
                  <th className="px-3 py-2.5 text-right">Within ±1 %</th>
                  <th className="px-3 py-2.5 text-right">MAE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {batchRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="px-4 py-2.5 font-semibold text-mocha">
                      {run.promptLabel}
                    </td>
                    <td className="min-w-[180px] px-4 py-2.5 text-mocha/85">
                      {run.changeNote}
                    </td>
                    <td className="px-3 py-2.5">
                      <ProviderBadge provider={run.provider} />
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {run.scriptsScored}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-mocha tabular-nums">
                      {run.exactMatchPct !== null ? `${run.exactMatchPct}%` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-mocha tabular-nums">
                      {run.withinOnePct !== null ? `${run.withinOnePct}%` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-mocha tabular-nums">
                      {run.mae !== null ? run.mae : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. Teacher-vs-AI Agreement Matrix */}
      <AgreementMatrix
        pairs={agreementPairs}
        emptyHint="Enter or import teacher marks on Batch Test (or verify answers on Evaluate) to populate the Agreement Matrix."
      />

      {/* 5. Bias Check Summary */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-lg font-semibold text-mocha">
            5. Bias Check Summary
          </h3>
          {maxBiasShift !== null && (
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold text-mocha ${
                maxBiasShift === 0
                  ? 'border-border bg-champagne'
                  : 'border-mocha bg-blush'
              }`}
            >
              {maxBiasShift === 0
                ? 'No bias detected'
                : `Score shifted by ${maxBiasShift}`}
            </span>
          )}
        </div>

        {biasVariants.every((v) => !v.result) ? (
          <p className="mt-2 text-xs text-mocha/80">
            Run Bias Check to include style-invariance results in this report.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-5">
            {biasVariants.map((v) => (
              <div
                key={v.id}
                className="rounded-2xl border border-border bg-bg p-3 text-center"
              >
                <p className="text-xs font-semibold text-mocha">{v.label}</p>
                <p className="mt-1 font-heading text-xl font-semibold text-mocha tabular-nums">
                  {v.result ? `${v.result.total} / 5` : '—'}
                </p>
                {v.result && (
                  <div className="mt-1 flex justify-center">
                    <ProviderBadge provider={v.result.provider} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 6. Dynamic Failure Cases */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <h3 className="font-heading text-lg font-semibold text-mocha">
          6. Failure Cases (|AI mark − teacher mark| ≥ 1, Injection, or Review Flag)
        </h3>

        {!hasAnyTeacherMarks ? (
          <div className="mt-4 rounded-2xl border border-dashed border-border bg-bg p-6 text-center text-sm font-medium text-mocha">
            Enter teacher marks to see failure cases
          </div>
        ) : failureCases.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-border bg-champagne/55 p-5 text-sm text-mocha">
            No failure cases detected in the latest batch run — every marked
            script agreed within &lt; 1 pt with no injection or review flags.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-bg text-[11px] font-semibold text-mocha/80 uppercase">
                  <th className="px-4 py-2.5">ID</th>
                  <th className="px-4 py-2.5">Answer Excerpt</th>
                  <th className="px-3 py-2.5 text-right">Teacher Mark</th>
                  <th className="px-3 py-2.5 text-right">AI Mark</th>
                  <th className="px-4 py-2.5">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {failureCases.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2.5 font-semibold text-mocha tabular-nums">
                      {item.id}
                      <span className="block text-[10px] font-normal text-mocha/80">
                        {item.tag}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-mocha/85">
                      {item.answer.trim() || '(Blank answer)'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-mocha tabular-nums">
                      {item.teacherMark !== null ? `${item.teacherMark}/5` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-mocha tabular-nums">
                      {item.aiMark}/5
                    </td>
                    <td className="px-4 py-2.5 text-mocha">{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 7. Responsible AI Note */}
      <div className="rounded-3xl border border-border bg-champagne/55 p-6 shadow-stationery">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-mocha" />
          <h3 className="font-heading text-lg font-semibold text-mocha">
            7. Responsible AI Note
          </h3>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-mocha">
          RubriCheck uses sample answers only; original uploaded images and PDFs
          are never stored in{' '}
          <code className="rounded bg-paper px-1">localStorage</code>. AI marks
          are evidence-linked drafts and never final without faculty
          verification. Handwriting recognition can misread words; faculty must
          verify transcription before marking, audit prompt-injection or
          low-legibility flags, and issue final marks.
        </p>
      </div>
    </motion.section>
  );
}
