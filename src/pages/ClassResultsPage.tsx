import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  ShieldCheck,
  Sparkles,
  Stamp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { escapeCsvCell } from '../lib/batchCsv';
import {
  getEffectiveCriteria,
  getEffectiveScore,
} from '../lib/unifiedStore';
import type { EvaluationRecord } from '../types/rubricheck';

type SheetDisplayMode = 'both' | 'summary' | 'individual';

function getKeyImprovementLine(record: EvaluationRecord): string {
  if (!record.aiResult && !record.verification) {
    return 'Not yet scored';
  }
  if (record.facultyStatus !== 'verified') {
    return 'Pending faculty review';
  }
  const criteria = getEffectiveCriteria(record);
  const firstCorrection = criteria.find(
    (c) => c.awarded < c.max && c.correction?.what_was_missing,
  );
  if (firstCorrection?.correction) {
    return `${firstCorrection.correction.criterion}: ${firstCorrection.correction.what_was_missing}`;
  }
  const lostMarks = criteria.some((c) => c.awarded < c.max);
  return lostMarks
    ? 'Reviewed by faculty (no correction note attached)'
    : 'Full marks — no corrections needed';
}

function getCriterionScoreForRecord(
  record: EvaluationRecord,
  criterionName: string,
  index: number,
): string {
  const criteria = getEffectiveCriteria(record);
  if (criteria.length === 0) return '—';
  const match =
    criteria.find(
      (c) => c.name.toLowerCase() === criterionName.toLowerCase(),
    ) ?? criteria[index];
  return match ? String(match.awarded) : '—';
}

export function ClassResultsPage() {
  const {
    rubric,
    subjects,
    activeSubject,
    allEvaluations,
    allSessions,
    activeSessionId,
    classMeta,
    setClassMeta,
  } = useWorkspace();
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams] = useSearchParams();

  const paramSubjectId = searchParams.get('subjectId');
  const paramSessionId = searchParams.get('sessionId');

  const chosenSubject = useMemo(
    () =>
      (paramSubjectId && subjects.find((s) => s.id === paramSubjectId)) ||
      activeSubject,
    [activeSubject, paramSubjectId, subjects],
  );

  const subjectSessions = useMemo(
    () => allSessions.filter((s) => s.subjectId === chosenSubject.id),
    [allSessions, chosenSubject.id],
  );

  const [selectedSessionId, setSelectedSessionId] = useState(
    () => paramSessionId || subjectSessions[0]?.id || activeSessionId,
  );
  const [includeUnverified, setIncludeUnverified] = useState(false);
  const [displayMode, setDisplayMode] = useState<SheetDisplayMode>('both');

  const chosenSession = useMemo(
    () =>
      subjectSessions.find((s) => s.id === selectedSessionId) ??
      allSessions.find((s) => s.id === selectedSessionId) ??
      subjectSessions[0],
    [allSessions, selectedSessionId, subjectSessions],
  );

  const sessionRecords = useMemo(
    () =>
      allEvaluations.filter(
        (rec) =>
          rec.subjectId === chosenSubject.id &&
          (!chosenSession || rec.sessionId === chosenSession.id),
      ),
    [allEvaluations, chosenSession, chosenSubject.id],
  );

  const scoredSessionRecords = useMemo(
    () =>
      sessionRecords.filter(
        (rec) => rec.aiResult !== null || rec.verification !== null,
      ),
    [sessionRecords],
  );

  const verifiedRecords = useMemo(
    () =>
      scoredSessionRecords.filter((rec) => rec.facultyStatus === 'verified'),
    [scoredSessionRecords],
  );

  const visibleRecords = useMemo(
    () => (includeUnverified ? scoredSessionRecords : verifiedRecords),
    [includeUnverified, scoredSessionRecords, verifiedRecords],
  );

  const activeRubric =
    visibleRecords[0]?.rubricSnapshot ??
    scoredSessionRecords[0]?.rubricSnapshot ??
    rubric;

  const maxTotal = useMemo(
    () =>
      Number(
        activeRubric.criteria.reduce((sum, item) => sum + item.max, 0).toFixed(2),
      ) || 5,
    [activeRubric.criteria],
  );

  const hasDemoResults = useMemo(
    () => visibleRecords.some((rec) => rec.provider === 'demo'),
    [visibleRecords],
  );

  const stats = useMemo(() => {
    const scores = visibleRecords
      .map((rec) => getEffectiveScore(rec))
      .filter((s): s is number => s !== null);

    if (scores.length === 0) {
      return {
        evaluatedCount: scoredSessionRecords.length,
        verifiedCount: verifiedRecords.length,
        average: null as number | null,
        highest: null as number | null,
        lowest: null as number | null,
      };
    }

    const sum = scores.reduce((acc, val) => acc + val, 0);
    return {
      evaluatedCount: scoredSessionRecords.length,
      verifiedCount: verifiedRecords.length,
      average: Number((sum / scores.length).toFixed(2)),
      highest: Math.max(...scores),
      lowest: Math.min(...scores),
    };
  }, [scoredSessionRecords.length, verifiedRecords.length, visibleRecords]);

  const distributionData = useMemo(() => {
    const buckets = [
      { band: '0–1', count: 0 },
      { band: '1.5–2', count: 0 },
      { band: '2.5–3', count: 0 },
      { band: '3.5–4', count: 0 },
      { band: '4.5–5', count: 0 },
    ];
    for (const rec of visibleRecords) {
      const score = getEffectiveScore(rec);
      if (score === null) continue;
      if (score <= 1) buckets[0].count += 1;
      else if (score <= 2) buckets[1].count += 1;
      else if (score <= 3) buckets[2].count += 1;
      else if (score <= 4) buckets[3].count += 1;
      else buckets[4].count += 1;
    }
    return buckets;
  }, [visibleRecords]);

  const handleExportCsvExcel = () => {
    const criterionHeaders = activeRubric.criteria.map(
      (c) => `${c.name} (/${c.max})`,
    );
    const header = [
      'Subject',
      'Roll No',
      'Name',
      ...criterionHeaders,
      `Total (/${maxTotal})`,
      'Status',
      'Key improvement',
      'Faculty comment',
    ];

    const dataRows = visibleRecords.map((rec) => {
      const isVerified = rec.facultyStatus === 'verified';
      const total = getEffectiveScore(rec);
      const criterionCells = activeRubric.criteria.map((c, idx) =>
        getCriterionScoreForRecord(rec, c.name, idx),
      );
      return [
        chosenSubject.name,
        rec.rollNo,
        rec.studentName,
        ...criterionCells,
        total !== null ? total : 'Pending',
        isVerified ? 'Verified' : 'AI draft - not verified',
        getKeyImprovementLine(rec),
        isVerified ? (rec.verification?.comment ?? '') : '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    // UTF-8 BOM ensures Excel opens Unicode cleanly
    const csvContent = `\uFEFF${[header.map(escapeCsvCell).join(','), ...dataRows].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rubricheck-class-results-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    showToast({
      title: `Exported ${visibleRecords.length} rows for Excel/CSV`,
      tone: 'success',
    });
  };

  const showSummary = displayMode === 'both' || displayMode === 'summary';
  const showIndividual =
    displayMode === 'both' || displayMode === 'individual';

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Print & Filter Toolbar */}
      <div className="no-print space-y-4 rounded-3xl border border-border bg-paper p-5 shadow-stationery sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/batch"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne/45"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Batch Test
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-champagne/70 px-3 py-1 text-xs font-semibold text-mocha tabular-nums">
                <FileText className="h-3.5 w-3.5" />
                {stats.verifiedCount} / {stats.evaluatedCount} Verified
              </span>
            </div>
            <h2 className="mt-2.5 font-heading text-2xl font-semibold text-mocha">
              Class Results &amp; Student Feedback PDF
            </h2>
            <p className="mt-1 text-xs text-mocha-muted">
              Only faculty-approved marks and corrections are included unless
              &ldquo;Include unverified&rdquo; is selected.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsvExcel}
              disabled={visibleRecords.length === 0}
              className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-border bg-champagne/80 px-4 py-2.5 text-xs font-semibold text-mocha shadow-stationery hover:bg-champagne disabled:opacity-45"
            >
              <Download className="h-4 w-4" />
              Export CSV/Excel
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery"
            >
              <Printer className="h-4 w-4" />
              Generate Class Results PDF
            </button>
          </div>
        </div>

        {/* Session, Display Mode, Faculty Name, Class/Section Controls */}
        <div className="grid gap-3 rounded-2xl border border-border bg-bg p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="class-results-session"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Session
            </label>
            <select
              id="class-results-session"
              value={chosenSession?.id ?? ''}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-semibold text-mocha"
            >
              {subjectSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="class-results-faculty"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Faculty Name
            </label>
            <input
              id="class-results-faculty"
              type="text"
              value={classMeta.facultyName}
              onChange={(e) =>
                setClassMeta({ ...classMeta, facultyName: e.target.value })
              }
              placeholder="e.g. Dr. Ananya Rao"
              className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs text-mocha"
            />
          </div>

          <div>
            <label
              htmlFor="class-results-section"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Class / Section
            </label>
            <input
              id="class-results-section"
              type="text"
              value={classMeta.classSection}
              onChange={(e) =>
                setClassMeta({ ...classMeta, classSection: e.target.value })
              }
              placeholder="e.g. B.Tech CSE • Section A"
              className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs text-mocha"
            />
          </div>

          <div className="flex flex-col justify-end">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-paper px-3 py-2 text-xs font-semibold text-mocha">
              <input
                type="checkbox"
                checked={includeUnverified}
                onChange={(e) => setIncludeUnverified(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-mocha"
              />
              Include unverified
            </label>
          </div>
        </div>

        {/* Display Mode 3-way Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="PDF section display mode"
            className="inline-flex flex-wrap gap-1 rounded-2xl border border-border bg-bg p-1"
          >
            {[
              { id: 'summary', label: 'Summary only' },
              { id: 'both', label: 'Summary + Individual sheets' },
              { id: 'individual', label: 'Individual sheets only' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDisplayMode(opt.id as SheetDisplayMode)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  displayMode === opt.id
                    ? 'bg-mocha text-ivory shadow-stationery'
                    : 'text-mocha hover:bg-champagne/45'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-mocha-muted">
            Showing <strong>{visibleRecords.length}</strong> record
            {visibleRecords.length === 1 ? '' : 's'} (
            {includeUnverified ? 'Verified + AI drafts' : 'Verified only'})
          </span>
        </div>
      </div>

      {hasDemoResults && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-3xl border border-mocha/45 bg-blush/55 px-5 py-4 text-mocha shadow-stationery"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-mocha" />
          <div>
            <p className="text-sm font-semibold text-mocha">
              Demo results are not real AI evaluation.
            </p>
            <p className="mt-0.5 text-xs text-mocha">
              One or more scripts in this class sheet were scored in Demo (mock)
              mode. Switch to Live (Gemini) mode and re-run before distributing
              official student feedback.
            </p>
          </div>
        </div>
      )}

      {/* Printable Header (always shown on print & top of summary) */}
      <article className="print-allow-break space-y-6 rounded-3xl border border-border bg-paper p-6 shadow-stationery sm:p-8">
        <header className="border-b border-border pb-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1 text-[11px] font-semibold text-mocha uppercase">
                Class Assessment Report • {chosenSubject.name}
                {chosenSubject.code ? ` (${chosenSubject.code})` : ''}
              </span>
              <h1 className="mt-2.5 font-heading text-2xl font-semibold text-mocha">
                {activeRubric.question}
              </h1>
              <p className="mt-1 text-xs text-mocha-muted">
                Rubric:{' '}
                {activeRubric.criteria
                  .map((c) => `${c.name} (${c.max})`)
                  .join(' · ')}{' '}
                • Total: {maxTotal} marks
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mocha">
                <span>
                  <strong>Subject:</strong> {chosenSubject.name}
                  {chosenSubject.code ? ` (${chosenSubject.code})` : ''}
                </span>
                <span>
                  <strong>Date:</strong>{' '}
                  {new Date(
                    chosenSession?.createdAt ?? Date.now(),
                  ).toLocaleDateString()}
                </span>
                <span>
                  <strong>Session:</strong> {chosenSession?.name ?? 'Current'}
                </span>
                {(chosenSubject.facultyName || classMeta.facultyName) && (
                  <span>
                    <strong>Faculty:</strong>{' '}
                    {chosenSubject.facultyName || classMeta.facultyName}
                  </span>
                )}
                {(chosenSubject.classSection || classMeta.classSection) && (
                  <span>
                    <strong>Class / Section:</strong>{' '}
                    {chosenSubject.classSection || classMeta.classSection}
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-bg px-4 py-3 text-right">
              <p className="text-[11px] font-semibold tracking-wider text-mocha-muted uppercase">
                Faculty Verification
              </p>
              <p className="mt-1 font-heading text-xl font-semibold text-mocha tabular-nums">
                {stats.verifiedCount} / {stats.evaluatedCount} Verified
              </p>
            </div>
          </div>
        </header>

        {/* Summary KPIs & Distribution Chart */}
        {showSummary && (
          <>
            <div className="grid gap-3 sm:grid-cols-5">
              <div className="rounded-2xl border border-border bg-bg p-3.5">
                <p className="text-[11px] font-semibold text-mocha-muted uppercase">
                  Evaluated
                </p>
                <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
                  {stats.evaluatedCount}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-champagne/60 p-3.5">
                <p className="text-[11px] font-semibold text-mocha uppercase">
                  Verified
                </p>
                <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
                  {stats.verifiedCount}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-blush/55 p-3.5">
                <p className="text-[11px] font-semibold text-mocha uppercase">
                  Average
                </p>
                <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
                  {stats.average !== null ? `${stats.average} / ${maxTotal}` : '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-bg p-3.5">
                <p className="text-[11px] font-semibold text-mocha-muted uppercase">
                  Highest
                </p>
                <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
                  {stats.highest !== null ? `${stats.highest} / ${maxTotal}` : '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-bg p-3.5">
                <p className="text-[11px] font-semibold text-mocha-muted uppercase">
                  Lowest
                </p>
                <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
                  {stats.lowest !== null ? `${stats.lowest} / ${maxTotal}` : '—'}
                </p>
              </div>
            </div>

            {visibleRecords.length > 0 && (
              <div className="rounded-2xl border border-border bg-bg p-4">
                <h2 className="font-heading text-base font-semibold text-mocha">
                  Score Distribution
                </h2>
                <div className="mt-3 h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={distributionData}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="#EBD5D0"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="band"
                        tick={{ fill: '#5A3E36', fontSize: 11 }}
                        axisLine={{ stroke: '#EBD5D0' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#5A3E36', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFDFB',
                          borderColor: '#EBD5D0',
                          borderRadius: '14px',
                          color: '#5A3E36',
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="count"
                        name="Students"
                        fill="#F4C3C4"
                        stroke="#5A3E36"
                        strokeWidth={1}
                        radius={[8, 8, 0, 0]}
                        isAnimationActive={!prefersReducedMotion}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Class Summary Table */}
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-semibold text-mocha">
                  Class Summary Table
                </h2>
                <p className="text-xs text-mocha-muted">
                  {visibleRecords.length} student row
                  {visibleRecords.length === 1 ? '' : 's'} shown
                </p>
              </div>

              {visibleRecords.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-bg p-8 text-center">
                  <p className="font-heading text-base font-semibold text-mocha">
                    {scoredSessionRecords.length === 0
                      ? 'No evaluated scripts in this session yet'
                      : 'No verified scripts yet'}
                  </p>
                  <p className="mt-1 text-xs text-mocha-muted">
                    {scoredSessionRecords.length === 0
                      ? 'Evaluate answers or run Batch Test first.'
                      : 'Verify student marks in Evaluate or Batch Test, or enable "Include unverified" above to preview AI drafts.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-border">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border bg-bg text-[11px] font-semibold tracking-wide text-mocha uppercase">
                        <th className="px-3 py-3">Roll No</th>
                        <th className="px-3 py-3">Name</th>
                        {activeRubric.criteria.map((c) => (
                          <th key={c.id} className="px-2.5 py-3 text-center">
                            {c.name} ({c.max})
                          </th>
                        ))}
                        <th className="px-3 py-3 text-center">
                          Total /{maxTotal}
                        </th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3">Key improvement</th>
                        <th className="px-3 py-3">Faculty comment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {visibleRecords.map((rec) => {
                        const isVerified = rec.facultyStatus === 'verified';
                        const total = getEffectiveScore(rec);
                        const keyImprovement = getKeyImprovementLine(rec);

                        return (
                          <tr key={rec.id} className="align-top">
                            <td className="px-3 py-3 font-semibold text-mocha tabular-nums">
                              {rec.rollNo}
                            </td>
                            <td className="px-3 py-3 font-medium text-mocha">
                              {rec.studentName}
                            </td>
                            {activeRubric.criteria.map((c, idx) => (
                              <td
                                key={c.id}
                                className="px-2.5 py-3 text-center font-medium text-mocha tabular-nums"
                              >
                                {getCriterionScoreForRecord(rec, c.name, idx)}
                              </td>
                            ))}
                            <td className="px-3 py-3 text-center font-semibold text-mocha tabular-nums">
                              {total !== null ? `${total} / ${maxTotal}` : '—'}
                            </td>
                            <td className="px-3 py-3">
                              {isVerified ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-mocha/40 bg-champagne/80 px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                                  <ShieldCheck className="h-3 w-3" />
                                  Verified
                                </span>
                              ) : (
                                <span className="inline-block rounded-full border border-mocha/40 bg-blush/65 px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                                  AI draft - not verified
                                </span>
                              )}
                            </td>
                            <td className="max-w-xs px-3 py-3 leading-relaxed text-mocha">
                              {isVerified ? (
                                keyImprovement
                              ) : (
                                <span className="italic text-mocha-muted">
                                  Pending faculty review
                                </span>
                              )}
                            </td>
                            <td className="max-w-xs px-3 py-3 text-mocha-muted">
                              {isVerified && rec.verification?.comment
                                ? rec.verification.comment
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </article>

      {/* Individual Feedback Sheets (1 page per student on print) */}
      {showIndividual && (
        <section aria-label="Individual Feedback Sheets" className="space-y-6">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="font-heading text-xl font-semibold text-mocha">
                Individual Feedback Sheets
              </h2>
              <p className="text-xs text-mocha-muted">
                Each student sheet automatically begins on a fresh PDF page when
                saved or printed.
              </p>
            </div>
            <span className="rounded-full border border-border bg-paper px-3 py-1 text-xs font-semibold text-mocha tabular-nums">
              {visibleRecords.length} student sheet
              {visibleRecords.length === 1 ? '' : 's'}
            </span>
          </div>

          {visibleRecords.length === 0 ? (
            <div className="rounded-3xl border border-border bg-paper p-8 text-center shadow-stationery">
              <p className="font-heading text-lg font-semibold text-mocha">
                No student sheets to display
              </p>
              <p className="mt-1 text-xs text-mocha-muted">
                {scoredSessionRecords.length === 0
                  ? 'Evaluate student answers or run Batch Test first.'
                  : 'Approve rows in Evaluate or Batch Test, or turn on "Include unverified" above.'}
              </p>
            </div>
          ) : (
            visibleRecords.map((rec, idx) => {
              const isVerified = rec.facultyStatus === 'verified';
              const criteria = getEffectiveCriteria(rec);
              const effectiveTotal = getEffectiveScore(rec) ?? 0;
              const lostCriteria = criteria.filter((c) => c.awarded < c.max);
              const fullMarkCriteria = criteria.filter(
                (c) => c.awarded >= c.max,
              );
              const hasLowLegibility =
                rec.transcriptionMeta?.legibility === 'low' ||
                (rec.transcriptionMeta?.illegible_count ?? 0) > 0;

              return (
                <article
                  key={rec.id}
                  className={`${
                    displayMode === 'individual' && idx === 0
                      ? ''
                      : 'print-page-break'
                  } space-y-5 rounded-3xl border border-border bg-paper p-6 shadow-stationery sm:p-8`}
                >
                  {/* Student Sheet Header */}
                  <header className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-start">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-mocha-muted">
                        <span className="rounded-lg border border-border bg-bg px-2.5 py-0.5 text-mocha tabular-nums">
                          Roll No: {rec.rollNo}
                        </span>
                        <span className="text-mocha">{rec.studentName}</span>
                        {classMeta.classSection && (
                          <span>• {classMeta.classSection}</span>
                        )}
                      </div>
                      <h3 className="pt-1 font-heading text-xl font-semibold text-mocha">
                        {rec.question}
                      </h3>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="rounded-2xl border border-border bg-bg px-4 py-2 text-center">
                        <p className="text-[10px] font-semibold tracking-wider text-mocha-muted uppercase">
                          Total Score
                        </p>
                        <p className="font-heading text-2xl font-semibold text-mocha tabular-nums">
                          {effectiveTotal} / {maxTotal}
                        </p>
                      </div>

                      {isVerified ? (
                        <div className="inline-flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-mocha bg-champagne/55 px-3.5 py-2 text-center">
                          <div className="flex items-center gap-1.5 text-mocha">
                            <Stamp className="h-4 w-4" />
                            <span className="font-heading text-xs font-bold tracking-wide uppercase">
                              Verified by faculty
                            </span>
                          </div>
                          {rec.verification?.verifiedAt && (
                            <span className="mt-0.5 text-[10px] text-mocha-muted tabular-nums">
                              {new Date(
                                rec.verification.verifiedAt,
                              ).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="inline-flex flex-col items-center justify-center rounded-2xl border border-mocha/40 bg-blush/65 px-3.5 py-2 text-center">
                          <span className="text-xs font-semibold text-mocha">
                            AI draft - not verified
                          </span>
                        </div>
                      )}
                    </div>
                  </header>

                  {/* Low legibility warning banner on handwritten/scanned sheet */}
                  {hasLowLegibility && (
                    <div
                      role="note"
                      className="flex items-start gap-2 rounded-2xl border border-mocha/40 bg-blush/55 px-4 py-3 text-xs font-medium text-mocha"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-mocha" />
                      <span>
                        Some words were unclear in the scan; marks may change
                        after faculty review.
                      </span>
                    </div>
                  )}

                  {/* Criterion Table */}
                  <section>
                    <h4 className="mb-2.5 text-xs font-semibold tracking-wider text-mocha-muted uppercase">
                      Criterion Breakdown
                    </h4>
                    <div className="overflow-x-auto rounded-2xl border border-border">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-border bg-bg text-[11px] font-semibold text-mocha uppercase">
                            <th className="px-3.5 py-2.5">Criterion</th>
                            <th className="px-3 py-2.5 text-center">Max</th>
                            <th className="px-3 py-2.5 text-center">Awarded</th>
                            <th className="px-3.5 py-2.5">Reason</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {criteria.map((c) => (
                            <tr key={c.name} className="align-top">
                              <td className="px-3.5 py-2.5 font-semibold text-mocha">
                                {c.name}
                              </td>
                              <td className="px-3 py-2.5 text-center text-mocha-muted tabular-nums">
                                {c.max}
                              </td>
                              <td className="px-3 py-2.5 text-center font-semibold text-mocha tabular-nums">
                                {c.awarded}
                              </td>
                              <td className="px-3.5 py-2.5 leading-relaxed text-mocha">
                                {c.reason}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* What to correct */}
                  <section className="rounded-2xl border border-border bg-bg p-4 sm:p-5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-mocha" />
                      <h4 className="font-heading text-base font-semibold text-mocha">
                        What to correct
                      </h4>
                    </div>

                    {!isVerified ? (
                      <p className="mt-2 text-xs italic text-mocha-muted">
                        Pending faculty review — self-correction guidance is
                        withheld until faculty approves this student&apos;s
                        feedback.
                      </p>
                    ) : lostCriteria.length === 0 ? (
                      <p className="mt-2 text-xs text-mocha">
                        No marks were lost across the rubric criteria. Keep up
                        the clear, rubric-aligned explanation!
                      </p>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {lostCriteria.map((criterion) => (
                          <div
                            key={criterion.name}
                            className="rounded-2xl border border-border bg-paper p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-mocha">
                                {criterion.correction?.criterion ??
                                  criterion.name}
                              </span>
                              <span className="text-[11px] font-semibold text-mocha-muted tabular-nums">
                                {criterion.awarded} / {criterion.max}
                              </span>
                            </div>

                            {criterion.correction ? (
                              <dl className="mt-2 space-y-1.5 text-xs leading-relaxed text-mocha">
                                <div>
                                  <dt className="inline font-semibold">
                                    What was missing:{' '}
                                  </dt>
                                  <dd className="inline">
                                    {criterion.correction.what_was_missing}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="inline font-semibold">
                                    How to fix:{' '}
                                  </dt>
                                  <dd className="inline">
                                    {criterion.correction.how_to_fix}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="inline font-semibold">
                                    Example hint:{' '}
                                  </dt>
                                  <dd className="inline italic">
                                    {criterion.correction.example_hint}
                                  </dd>
                                </div>
                              </dl>
                            ) : (
                              <p className="mt-1.5 text-xs italic text-mocha-muted">
                                No extra correction note attached for this
                                criterion.
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Strengths */}
                  <section className="rounded-2xl border border-border bg-champagne/35 p-4 sm:p-5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-mocha" />
                      <h4 className="font-heading text-base font-semibold text-mocha">
                        Strengths
                      </h4>
                    </div>

                    {!isVerified ? (
                      <p className="mt-2 text-xs italic text-mocha-muted">
                        Pending faculty review
                      </p>
                    ) : fullMarkCriteria.length === 0 ? (
                      <p className="mt-2 text-xs text-mocha-muted">
                        Review the correction steps above to build toward full
                        rubric marks on each criterion.
                      </p>
                    ) : (
                      <ul className="mt-2.5 space-y-1.5 text-xs text-mocha">
                        {fullMarkCriteria.map((criterion) => (
                          <li key={criterion.name} className="leading-relaxed">
                            <span className="font-semibold">
                              {criterion.name} ({criterion.awarded}/
                              {criterion.max}):{' '}
                            </span>
                            {criterion.well_done ||
                              'Well done — rubric criterion met in full.'}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Faculty Comment */}
                  {isVerified && rec.verification?.comment && (
                    <section className="rounded-2xl border border-border bg-bg px-4 py-3 text-xs text-mocha">
                      <span className="font-semibold">Faculty comment: </span>
                      {rec.verification.comment}
                    </section>
                  )}

                  {/* Per-Sheet Footer */}
                  <footer className="border-t border-border pt-3 text-[11px] text-mocha-muted">
                    <p className="font-semibold text-mocha">
                      Marks suggested by AI and verified by faculty.
                    </p>
                    <p className="mt-0.5">
                      Responsible AI note: Rubric scores and self-correction
                      guidance are generated solely from rubric criteria and
                      reviewed by the course instructor before release.
                    </p>
                  </footer>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* Report Footer (visible on summary-only or bottom of page) */}
      <footer className="rounded-3xl border border-border bg-champagne/40 p-5 text-xs text-mocha shadow-stationery">
        <p className="font-semibold">
          Marks suggested by AI and verified by faculty.
        </p>
        <p className="mt-1 text-mocha-muted">
          Responsible AI note: RubriCheck never replaces instructor judgement.
          Original student scans and PDFs are not stored; only confirmed text,
          rubric marks, and faculty-approved corrections are persisted locally
          in this browser.
        </p>
      </footer>
    </motion.section>
  );
}
