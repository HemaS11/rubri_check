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
import { Logo } from '../components/ui/Logo';
import { useDemoMode } from '../context/DemoModeContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { buildBatchExportCsv } from '../lib/batchCsv';
import {
  getEffectiveCriteria,
  getEffectiveScore,
} from '../lib/unifiedStore';
import type { EvaluationRecord } from '../types/rubricheck';
import type { RecordsPdfScope } from '../components/batch/RecordsPdfOptionsModal';

function formatSourceLabel(source: EvaluationRecord['sourceType']): string {
  if (source === 'pdf') return 'PDF';
  if (source === 'photo') return 'Photo';
  if (source === 'image') return 'Image';
  return 'Typed';
}

function getStatusText(rec: EvaluationRecord): string {
  if (!rec.aiResult && !rec.verification) return 'Not scored';
  if (rec.facultyStatus === 'verified') return 'Verified';
  if (rec.aiResult?.injection_detected) return 'Injection flagged';
  if (rec.aiResult?.needs_review) return 'Needs review';
  return 'AI draft';
}

export function RecordsPdfPage() {
  const { isDemoMode } = useDemoMode();
  const {
    subjects,
    activeSubject,
    allEvaluations,
    allSessions,
    sessions,
    activeSessionId,
    classMeta,
    setClassMeta,
  } = useWorkspace();
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams] = useSearchParams();

  const initialScopeParam = searchParams.get('scope');
  const initialScope: RecordsPdfScope =
    initialScopeParam === 'all' ||
    initialScopeParam === 'past' ||
    initialScopeParam === 'current' ||
    initialScopeParam === 'subject'
      ? initialScopeParam
      : 'subject';

  const paramSubjectId = searchParams.get('subjectId');
  const targetSubject = useMemo(
    () =>
      (paramSubjectId && subjects.find((s) => s.id === paramSubjectId)) ||
      activeSubject,
    [activeSubject, paramSubjectId, subjects],
  );

  const subjectSessions = useMemo(
    () => allSessions.filter((s) => s.subjectId === targetSubject.id),
    [allSessions, targetSubject.id],
  );

  const pastSessions = useMemo(
    () => subjectSessions.filter((s) => s.id !== activeSessionId),
    [activeSessionId, subjectSessions],
  );

  const [scope, setScope] = useState<RecordsPdfScope>(initialScope);
  const [selectedPastSessionId, setSelectedPastSessionId] = useState<string>(
    () => {
      const paramId = searchParams.get('sessionId');
      if (
        paramId &&
        paramId !== 'all' &&
        allSessions.some((s) => s.id === paramId)
      ) {
        return paramId;
      }
      return pastSessions[0]?.id ?? subjectSessions[0]?.id ?? activeSessionId;
    },
  );
  const [includeAnswers, setIncludeAnswers] = useState(
    searchParams.get('answers') !== '0',
  );
  const [includeCorrections, setIncludeCorrections] = useState(
    searchParams.get('corrections') !== '0',
  );
  const [includeUnverified, setIncludeUnverified] = useState(
    searchParams.get('unverified') !== '0',
  );

  const targetSession = useMemo(() => {
    if (scope === 'current') {
      return (
        subjectSessions.find((s) => s.id === activeSessionId) ??
        subjectSessions[0] ??
        sessions[0]
      );
    }
    if (scope === 'past') {
      return (
        allSessions.find((s) => s.id === selectedPastSessionId) ??
        pastSessions[0] ??
        subjectSessions[0]
      );
    }
    return null;
  }, [
    activeSessionId,
    allSessions,
    pastSessions,
    scope,
    selectedPastSessionId,
    sessions,
    subjectSessions,
  ]);

  const scopedRecords = useMemo(() => {
    const base =
      scope === 'all'
        ? allEvaluations
        : scope === 'subject'
          ? allEvaluations.filter((rec) => rec.subjectId === targetSubject.id)
          : allEvaluations.filter(
              (rec) => !targetSession || rec.sessionId === targetSession.id,
            );
    if (includeUnverified) return base;
    return base.filter((rec) => rec.facultyStatus === 'verified');
  }, [
    allEvaluations,
    includeUnverified,
    scope,
    targetSession,
    targetSubject.id,
  ]);

  const generatedAtLabel = useMemo(() => new Date().toLocaleString(), []);

  const dateRangeLabel = useMemo(() => {
    if (scopedRecords.length === 0) {
      return targetSession
        ? new Date(targetSession.createdAt).toLocaleDateString()
        : new Date().toLocaleDateString();
    }
    const timestamps = scopedRecords
      .map((r) => new Date(r.createdAt).getTime())
      .filter((t) => !Number.isNaN(t));
    if (timestamps.length === 0) return new Date().toLocaleDateString();
    const minStr = new Date(Math.min(...timestamps)).toLocaleDateString();
    const maxStr = new Date(Math.max(...timestamps)).toLocaleDateString();
    return minStr === maxStr ? minStr : `${minStr} – ${maxStr}`;
  }, [scopedRecords, targetSession]);

  const summary = useMemo(() => {
    const verifiedCount = scopedRecords.filter(
      (r) => r.facultyStatus === 'verified',
    ).length;
    const unverifiedCount = scopedRecords.length - verifiedCount;
    const scores = scopedRecords
      .map((r) => getEffectiveScore(r))
      .filter((s): s is number => s !== null);

    const average =
      scores.length > 0
        ? Number(
            (scores.reduce((acc, v) => acc + v, 0) / scores.length).toFixed(2),
          )
        : null;
    const highest = scores.length > 0 ? Math.max(...scores) : null;
    const lowest = scores.length > 0 ? Math.min(...scores) : null;

    return {
      totalStudents: scopedRecords.length,
      evaluatedCount: scores.length,
      verifiedCount,
      unverifiedCount,
      average,
      highest,
      lowest,
    };
  }, [scopedRecords]);

  const distributionData = useMemo(() => {
    const buckets = [
      { band: '0–1', count: 0 },
      { band: '1.5–2', count: 0 },
      { band: '2.5–3', count: 0 },
      { band: '3.5–4', count: 0 },
      { band: '4.5–5', count: 0 },
    ];
    for (const rec of scopedRecords) {
      const score = getEffectiveScore(rec);
      if (score === null) continue;
      if (score <= 1) buckets[0].count += 1;
      else if (score <= 2) buckets[1].count += 1;
      else if (score <= 3) buckets[2].count += 1;
      else if (score <= 4) buckets[3].count += 1;
      else buckets[4].count += 1;
    }
    return buckets;
  }, [scopedRecords]);

  const hasDemoResults = useMemo(
    () =>
      scopedRecords.some((rec) => rec.provider === 'demo') ||
      (scopedRecords.length === 0 && isDemoMode),
    [isDemoMode, scopedRecords],
  );

  const handleDownloadCsv = () => {
    const csv = `\uFEFF${buildBatchExportCsv(scopedRecords, subjects)}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rubricheck-records-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast({
      title: `Downloaded CSV/Excel (${scopedRecords.length} rows)`,
      tone: 'success',
    });
  };

  const showStudentDetails = includeAnswers || includeCorrections;

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Interactive Toolbar (hidden when printing) */}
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
                {scopedRecords.length} record
                {scopedRecords.length === 1 ? '' : 's'} in PDF
              </span>
            </div>
            <h2 className="mt-2.5 font-heading text-2xl font-semibold text-mocha">
              Evaluation Records PDF
            </h2>
            <p className="mt-1 text-xs text-mocha-muted">
              PDF is for reading and printing. Use CSV to re-import data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={scopedRecords.length === 0}
              className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-border bg-champagne/80 px-4 py-2.5 text-xs font-semibold text-mocha shadow-stationery hover:bg-champagne disabled:opacity-45"
            >
              <Download className="h-4 w-4" />
              Download CSV/Excel
            </button>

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

        {/* Options Grid */}
        <div className="grid gap-3 rounded-2xl border border-border bg-bg p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="records-scope-select"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Scope
            </label>
            <select
              id="records-scope-select"
              value={scope}
              onChange={(e) => setScope(e.target.value as RecordsPdfScope)}
              className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-semibold text-mocha"
            >
              <option value="subject">This subject ({targetSubject.name})</option>
              <option value="current">This session</option>
              <option
                value="past"
                disabled={subjectSessions.length === 0}
              >
                A past session
              </option>
              <option value="all">All subjects</option>
            </select>
          </div>

          {scope === 'past' && subjectSessions.length > 0 ? (
            <div>
              <label
                htmlFor="records-past-select"
                className="block text-[11px] font-semibold text-mocha-muted uppercase"
              >
                Session
              </label>
              <select
                id="records-past-select"
                value={selectedPastSessionId}
                onChange={(e) => setSelectedPastSessionId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-semibold text-mocha"
              >
                {subjectSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label
                htmlFor="records-faculty-name"
                className="block text-[11px] font-semibold text-mocha-muted uppercase"
              >
                Faculty Name
              </label>
              <input
                id="records-faculty-name"
                type="text"
                value={classMeta.facultyName}
                onChange={(e) =>
                  setClassMeta({ ...classMeta, facultyName: e.target.value })
                }
                placeholder="e.g. Dr. Ananya Rao"
                className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs text-mocha"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="records-class-section"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Class / Section
            </label>
            <input
              id="records-class-section"
              type="text"
              value={classMeta.classSection}
              onChange={(e) =>
                setClassMeta({ ...classMeta, classSection: e.target.value })
              }
              placeholder="e.g. B.Tech CSE • Section A"
              className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-1.5 text-xs text-mocha"
            />
          </div>

          <div className="flex flex-col justify-end gap-1.5 text-xs font-semibold text-mocha">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeAnswers}
                onChange={(e) => setIncludeAnswers(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-mocha"
              />
              Include answers
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeCorrections}
                onChange={(e) => setIncludeCorrections(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-mocha"
              />
              Include corrections
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeUnverified}
                onChange={(e) => setIncludeUnverified(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-mocha"
              />
              Include unverified rows
            </label>
          </div>
        </div>
      </div>

      {/* Demo Warning */}
      {hasDemoResults && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-3xl border border-mocha/45 bg-blush/55 px-5 py-4 text-mocha shadow-stationery"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-mocha" />
          <div>
            <p className="text-sm font-semibold text-mocha">
              Demo results - not real AI evaluation.
            </p>
            <p className="mt-0.5 text-xs text-mocha">
              These records include scores produced in Demo (mock) mode rather
              than Live Gemini evaluation.
            </p>
          </div>
        </div>
      )}

      {/* COVER SECTION */}
      <article className="space-y-5 rounded-3xl border border-border bg-paper p-6 shadow-stationery sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div className="space-y-2">
            <Logo tone="on-ivory" compact />
            <h1 className="font-heading text-3xl font-semibold text-mocha">
              Evaluation Records
            </h1>
            <p className="text-xs text-mocha-muted">
              Generated: <strong className="text-mocha">{generatedAtLabel}</strong>
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-bg px-4 py-3 text-right">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Verified / Total Students
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {summary.verifiedCount} / {summary.totalStudents}
            </p>
          </div>
        </div>

        <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-border bg-bg p-3.5">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Subject &amp; Code
            </p>
            <p className="mt-1 font-semibold text-mocha">
              {scope === 'all'
                ? `All Subjects (${subjects.length})`
                : targetSubject.code
                  ? `${targetSubject.name} (${targetSubject.code})`
                  : targetSubject.name}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-3.5">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Faculty Name
            </p>
            <p className="mt-1 font-semibold text-mocha">
              {targetSubject.facultyName || classMeta.facultyName || 'Not specified'}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-3.5">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Class / Section
            </p>
            <p className="mt-1 font-semibold text-mocha">
              {targetSubject.classSection ||
                classMeta.classSection ||
                'Not specified'}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-3.5">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Session Scope
            </p>
            <p className="mt-1 font-semibold text-mocha">
              {scope === 'all'
                ? `All subjects (${allSessions.length} sessions)`
                : scope === 'subject'
                  ? `This subject (${subjectSessions.length} sessions)`
                  : (targetSession?.name ?? 'Current session')}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-3.5">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Date Range
            </p>
            <p className="mt-1 font-semibold text-mocha tabular-nums">
              {dateRangeLabel}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-champagne/40 px-4 py-3 text-xs text-mocha">
          <strong>Storage Note:</strong> Records are stored in this browser
          only. Download this Records PDF regularly for archival reading and use{' '}
          <strong>Download CSV/Excel</strong> to re-import marks or rows.
        </div>

        <p className="border-t border-border pt-3 text-[11px] font-medium text-mocha-muted">
          Marks suggested by AI and verified by faculty. Unverified rows are AI
          drafts.
        </p>
      </article>

      {/* SUMMARY & RECORDS TABLE */}
      <article className="print-allow-break space-y-6 rounded-3xl border border-border bg-paper p-6 shadow-stationery sm:p-8">
        <div className="border-b border-border pb-4">
          <h2 className="font-heading text-xl font-semibold text-mocha">
            Summary Metrics &amp; Score Distribution
          </h2>
          <p className="mt-0.5 text-xs text-mocha-muted">
            {summary.evaluatedCount} scored student scripts ({summary.verifiedCount}{' '}
            verified, {summary.unverifiedCount} unverified)
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-5">
          <div className="rounded-2xl border border-border bg-bg p-3.5">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Evaluated
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {summary.evaluatedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-champagne/65 p-3.5">
            <p className="text-[11px] font-semibold text-mocha uppercase">
              Verified / Draft
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {summary.verifiedCount} / {summary.unverifiedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-blush/60 p-3.5">
            <p className="text-[11px] font-semibold text-mocha uppercase">
              Average
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {summary.average !== null ? `${summary.average} / 5` : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-3.5">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Highest
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {summary.highest !== null ? `${summary.highest} / 5` : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-3.5">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Lowest
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {summary.lowest !== null ? `${summary.lowest} / 5` : '—'}
            </p>
          </div>
        </div>

        {scopedRecords.length > 0 && (
          <div className="rounded-2xl border border-border bg-bg p-4">
            <h3 className="font-heading text-sm font-semibold text-mocha">
              Score Distribution
            </h3>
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

        {/* Records Table */}
        <section>
          <h3 className="mb-3 font-heading text-lg font-semibold text-mocha">
            Records Table
          </h3>
          {scopedRecords.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-bg p-8 text-center text-xs text-mocha-muted">
              No evaluation records match the selected scope and filter options.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-bg text-[11px] font-semibold tracking-wide text-mocha uppercase">
                    <th className="px-3 py-3">Roll No</th>
                    <th className="px-3 py-3">Name</th>
                    <th className="px-3 py-3 text-center">AI mark</th>
                    <th className="px-3 py-3 text-center">Faculty mark</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Source</th>
                    <th className="px-3 py-3">Prompt version</th>
                    <th className="px-3 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {scopedRecords.map((rec) => {
                    const isVerified = rec.facultyStatus === 'verified';
                    return (
                      <tr key={rec.id} className="align-top">
                        <td className="px-3 py-2.5 font-semibold text-mocha tabular-nums">
                          {rec.rollNo}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-mocha">
                          {rec.studentName}
                        </td>
                        <td className="px-3 py-2.5 text-center font-semibold text-mocha tabular-nums">
                          {rec.aiResult ? `${rec.aiResult.total} / 5` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center font-semibold text-mocha tabular-nums">
                          {rec.teacherMark !== null
                            ? `${rec.teacherMark} / 5`
                            : '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          {isVerified ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-mocha/40 bg-champagne/80 px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                              <ShieldCheck className="h-3 w-3" />
                              Verified
                            </span>
                          ) : (
                            <span className="rounded-full border border-border bg-bg px-2.5 py-0.5 text-[11px] font-medium text-mocha">
                              {getStatusText(rec)}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-mocha">
                          {formatSourceLabel(rec.sourceType)}
                        </td>
                        <td className="px-3 py-2.5 text-mocha tabular-nums">
                          {rec.promptVersion === 0
                            ? 'Basic'
                            : `v${rec.promptVersion}`}
                        </td>
                        <td className="px-3 py-2.5 text-mocha-muted tabular-nums">
                          {new Date(rec.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="border-t border-border pt-3 text-[11px] font-medium text-mocha-muted">
          Marks suggested by AI and verified by faculty. Unverified rows are AI
          drafts.
        </p>
      </article>

      {/* PER-STUDENT DETAILED SHEETS (Page break between students) */}
      {showStudentDetails && scopedRecords.length > 0 && (
        <section aria-label="Per-Student Detailed Records" className="space-y-6">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="font-heading text-xl font-semibold text-mocha">
                Per-Student Records
              </h2>
              <p className="text-xs text-mocha-muted">
                Each student starts on a fresh A4 page when saved as PDF.
              </p>
            </div>
          </div>

          {scopedRecords.map((rec) => {
            const isVerified = rec.facultyStatus === 'verified';
            const criteria = getEffectiveCriteria(rec);
            const effectiveScore = getEffectiveScore(rec);
            const lostCriteria = criteria.filter((c) => c.awarded < c.max);
            const fullCriteria = criteria.filter((c) => c.awarded >= c.max);

            return (
              <article
                key={rec.id}
                className="print-page-break space-y-4 rounded-3xl border border-border bg-paper p-6 shadow-stationery sm:p-8"
              >
                <header className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-mocha-muted">
                      <span className="rounded-lg border border-border bg-bg px-2.5 py-0.5 text-mocha tabular-nums">
                        Roll No: {rec.rollNo}
                      </span>
                      <span className="text-mocha">{rec.studentName}</span>
                      <span>· {formatSourceLabel(rec.sourceType)}</span>
                      <span className="tabular-nums">
                        · {new Date(rec.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="pt-1.5 font-heading text-xl font-semibold text-mocha">
                      {rec.question}
                    </h3>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="rounded-2xl border border-border bg-bg px-4 py-2 text-center">
                      <p className="text-[10px] font-semibold text-mocha-muted uppercase">
                        Score
                      </p>
                      <p className="font-heading text-2xl font-semibold text-mocha tabular-nums">
                        {effectiveScore !== null ? `${effectiveScore} / 5` : '—'}
                      </p>
                    </div>

                    {isVerified ? (
                      <div className="inline-flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-mocha bg-champagne/55 px-3 py-2 text-center">
                        <div className="flex items-center gap-1.5 text-mocha">
                          <Stamp className="h-3.5 w-3.5" />
                          <span className="font-heading text-[11px] font-bold uppercase">
                            Verified by faculty
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="inline-flex rounded-2xl border border-mocha/40 bg-blush/60 px-3 py-2 text-xs font-semibold text-mocha">
                        AI draft - not verified
                      </div>
                    )}
                  </div>
                </header>

                {includeAnswers && (
                  <section className="rounded-2xl border border-border bg-bg p-4">
                    <h4 className="text-[11px] font-semibold tracking-wider text-mocha-muted uppercase">
                      Student Answer
                    </h4>
                    <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-mocha">
                      {rec.answer.trim() || '(Blank answer)'}
                    </p>
                  </section>
                )}

                {criteria.length > 0 && (
                  <section>
                    <h4 className="mb-2 text-[11px] font-semibold tracking-wider text-mocha-muted uppercase">
                      Criterion Marks &amp; Reasons
                    </h4>
                    <div className="overflow-x-auto rounded-2xl border border-border">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-border bg-bg text-[11px] font-semibold text-mocha uppercase">
                            <th className="px-3.5 py-2">Criterion</th>
                            <th className="px-3 py-2 text-center">Max</th>
                            <th className="px-3 py-2 text-center">Awarded</th>
                            <th className="px-3.5 py-2">Reason</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {criteria.map((c) => (
                            <tr key={c.name} className="align-top">
                              <td className="px-3.5 py-2 font-semibold text-mocha">
                                {c.name}
                              </td>
                              <td className="px-3 py-2 text-center text-mocha-muted tabular-nums">
                                {c.max}
                              </td>
                              <td className="px-3 py-2 text-center font-semibold text-mocha tabular-nums">
                                {c.awarded}
                              </td>
                              <td className="px-3.5 py-2 leading-relaxed text-mocha">
                                {c.reason}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {includeCorrections && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <section className="rounded-2xl border border-border bg-bg p-4">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-mocha" />
                        <h4 className="font-heading text-sm font-semibold text-mocha">
                          What to correct
                        </h4>
                      </div>
                      {!isVerified ? (
                        <p className="mt-2 text-xs italic text-mocha-muted">
                          Pending faculty review
                        </p>
                      ) : lostCriteria.length === 0 ? (
                        <p className="mt-2 text-xs text-mocha">
                          Full marks earned across all criteria.
                        </p>
                      ) : (
                        <div className="mt-2 space-y-2 text-xs text-mocha">
                          {lostCriteria.map((c) => (
                            <div
                              key={c.name}
                              className="rounded-xl border border-border bg-paper p-2.5"
                            >
                              <p className="font-semibold">
                                {c.correction?.criterion ?? c.name} ({c.awarded}/
                                {c.max})
                              </p>
                              {c.correction ? (
                                <ul className="mt-1 space-y-1 text-[11px] leading-relaxed">
                                  <li>
                                    <strong>Missing:</strong>{' '}
                                    {c.correction.what_was_missing}
                                  </li>
                                  <li>
                                    <strong>How to fix:</strong>{' '}
                                    {c.correction.how_to_fix}
                                  </li>
                                  <li className="italic">
                                    <strong>Hint:</strong>{' '}
                                    {c.correction.example_hint}
                                  </li>
                                </ul>
                              ) : (
                                <p className="mt-1 text-[11px] italic text-mocha-muted">
                                  No extra note attached.
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className="rounded-2xl border border-border bg-champagne/35 p-4">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-mocha" />
                        <h4 className="font-heading text-sm font-semibold text-mocha">
                          Strengths
                        </h4>
                      </div>
                      {!isVerified ? (
                        <p className="mt-2 text-xs italic text-mocha-muted">
                          Pending faculty review
                        </p>
                      ) : fullCriteria.length === 0 ? (
                        <p className="mt-2 text-xs text-mocha-muted">
                          Review correction guidance to reach full marks.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1.5 text-xs text-mocha">
                          {fullCriteria.map((c) => (
                            <li key={c.name}>
                              <strong>
                                {c.name} ({c.awarded}/{c.max}):
                              </strong>{' '}
                              {c.well_done ||
                                'Well done — rubric criterion met in full.'}
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </div>
                )}

                {isVerified && rec.verification?.comment && (
                  <section className="rounded-2xl border border-border bg-bg px-4 py-2.5 text-xs text-mocha">
                    <strong>Faculty comment:</strong> {rec.verification.comment}
                  </section>
                )}

                <footer className="border-t border-border pt-2.5 text-[11px] text-mocha-muted">
                  Marks suggested by AI and verified by faculty. Unverified rows
                  are AI drafts.
                </footer>
              </article>
            );
          })}
        </section>
      )}
    </motion.section>
  );
}
