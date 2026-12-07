import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Download,
  Edit3,
  FileText,
  FolderOpen,
  Lock,
  PencilLine,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getSubjectColorMeta } from '../components/subjects/SubjectFormModal';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { buildBatchExportCsv } from '../lib/batchCsv';
import { getEffectiveScore } from '../lib/unifiedStore';

export function SubjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { showToast } = useToast();
  const {
    subjects,
    activeSubjectId,
    setActiveSubjectId,
    archiveSubject,
    allSessions,
    allEvaluations,
    setActiveSessionId,
    startNewSession,
    renameSession,
    deleteSession,
  } = useWorkspace();

  const subject = useMemo(
    () => subjects.find((s) => s.id === id) ?? null,
    [id, subjects],
  );

  const isCurrentActive = Boolean(
    subject && subject.id === activeSubjectId && !subject.archived,
  );
  const [unlockedEdit, setUnlockedEdit] = useState(false);
  const isReadOnly = !isCurrentActive && !unlockedEdit;

  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [sessionNameDraft, setSessionNameDraft] = useState('');
  const [pendingDeleteSessionId, setPendingDeleteSessionId] = useState<
    string | null
  >(null);

  const subjectSessions = useMemo(() => {
    if (!subject) return [];
    return allSessions
      .filter((s) => s.subjectId === subject.id)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, [allSessions, subject]);

  const subjectEvaluations = useMemo(() => {
    if (!subject) return [];
    return allEvaluations.filter((e) => e.subjectId === subject.id);
  }, [allEvaluations, subject]);

  const sessionStats = useMemo(() => {
    return subjectSessions.map((session) => {
      const rows = subjectEvaluations.filter((e) => e.sessionId === session.id);
      const verified = rows.filter(
        (e) => e.facultyStatus === 'verified',
      ).length;
      const scores = rows
        .map((r) => getEffectiveScore(r))
        .filter((s): s is number => s !== null);
      const avg =
        scores.length > 0
          ? Number(
              (scores.reduce((acc, v) => acc + v, 0) / scores.length).toFixed(
                2,
              ),
            )
          : null;

      return {
        session,
        studentCount: rows.length,
        verifiedCount: verified,
        average: avg,
        records: rows,
      };
    });
  }, [subjectEvaluations, subjectSessions]);

  const overallStats = useMemo(() => {
    const scores = subjectEvaluations
      .map((r) => getEffectiveScore(r))
      .filter((s): s is number => s !== null);
    const avg =
      scores.length > 0
        ? Number(
            (scores.reduce((acc, v) => acc + v, 0) / scores.length).toFixed(2),
          )
        : null;
    const verifiedCount = subjectEvaluations.filter(
      (r) => r.facultyStatus === 'verified',
    ).length;
    const verifiedPct =
      subjectEvaluations.length > 0
        ? Math.round((verifiedCount / subjectEvaluations.length) * 100)
        : 0;

    return {
      sessionsCount: subjectSessions.length,
      studentsCount: subjectEvaluations.length,
      average: avg,
      verifiedPct,
    };
  }, [subjectEvaluations, subjectSessions.length]);

  const trendData = useMemo(() => {
    return [...sessionStats]
      .reverse()
      .map((item) => ({
        name:
          item.session.name.length > 18
            ? `${item.session.name.slice(0, 16)}…`
            : item.session.name,
        Average: item.average ?? 0,
      }));
  }, [sessionStats]);

  if (!subject) {
    return (
      <div className="rounded-3xl border border-border bg-paper p-10 text-center shadow-stationery">
        <h2 className="font-heading text-xl font-semibold text-mocha">
          Subject not found
        </h2>
        <p className="mt-1 text-xs text-mocha-muted">
          This subject may have been deleted.
        </p>
        <Link
          to="/subjects"
          className="btn-lift mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Subjects
        </Link>
      </div>
    );
  }

  const colorMeta = getSubjectColorMeta(subject.colorTag);

  const handleEditOrContinueSubject = () => {
    if (subject.archived) {
      archiveSubject(subject.id, false);
    }
    setActiveSubjectId(subject.id);
    setUnlockedEdit(true);
    showToast({
      title: `Activated "${subject.name}"`,
      description: 'You can now edit sessions or evaluate new scripts.',
      tone: 'success',
    });
  };

  const handleExportSessionCsv = (
    sessionName: string,
    rows: typeof subjectEvaluations,
  ) => {
    const csv = `\uFEFF${buildBatchExportCsv(rows, subjects)}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rubricheck-${subject.name.toLowerCase().replace(/\s+/g, '-')}-${sessionName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast({
      title: `Exported CSV (${rows.length} rows)`,
      tone: 'success',
    });
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-6"
    >
      {/* Read-only Guard Banner for Past / Inactive Subjects */}
      {isReadOnly && (
        <div
          role="status"
          className="flex flex-col justify-between gap-3 rounded-3xl border border-mocha/35 bg-champagne/55 px-5 py-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5 text-xs text-mocha">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                Read-only view (past or inactive subject)
              </p>
              <p className="mt-0.5 text-mocha-muted">
                Editing and deletion are locked to prevent accidental changes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleEditOrContinueSubject}
            className="btn-lift inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory shadow-stationery"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit / Continue this subject
          </button>
        </div>
      )}

      {/* Subject Info Header + KPIs */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/subjects"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne/45"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All Subjects
              </Link>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-semibold text-mocha ${colorMeta.cardBgClass}`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full border ${colorMeta.swatchClass}`}
                />
                {subject.code || 'Subject Archive'}
              </span>
              {subject.archived && (
                <span className="rounded-full border border-border bg-bg px-2.5 py-1 text-xs font-semibold text-mocha-muted">
                  Archived
                </span>
              )}
            </div>

            <h2 className="mt-3 font-heading text-2xl font-semibold text-mocha sm:text-3xl">
              {subject.name}
            </h2>
            <p className="mt-1 text-xs text-mocha-muted">
              {[subject.classSection, subject.semester, subject.facultyName]
                .filter(Boolean)
                .join(' • ') || 'No class or semester metadata'}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5">
            <Link
              to={`/records-pdf?scope=subject&subjectId=${encodeURIComponent(subject.id)}&answers=1&corrections=1&unverified=1`}
              className="btn-lift inline-flex items-center gap-2 rounded-2xl border border-mocha/35 bg-champagne/80 px-4 py-2.5 text-xs font-semibold text-mocha shadow-stationery hover:bg-champagne"
            >
              <FileText className="h-4 w-4" />
              Download all sessions of this subject
            </Link>

            {!isReadOnly && (
              <button
                type="button"
                onClick={() => {
                  setActiveSubjectId(subject.id);
                  const created = startNewSession();
                  showToast({
                    title: 'Started new session',
                    description: created.name,
                    tone: 'success',
                  });
                  navigate('/evaluate');
                }}
                className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2.5 text-xs font-semibold text-ivory shadow-stationery"
              >
                <Plus className="h-4 w-4" />
                New Session
              </button>
            )}
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-bg p-4">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Exams / Sessions
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {overallStats.sessionsCount}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-blush/55 p-4">
            <p className="text-[11px] font-semibold text-mocha uppercase">
              Students Evaluated
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {overallStats.studentsCount}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-champagne/65 p-4">
            <p className="text-[11px] font-semibold text-mocha uppercase">
              Average Score
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {overallStats.average !== null
                ? `${overallStats.average} / 5`
                : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-4">
            <p className="text-[11px] font-semibold text-mocha-muted uppercase">
              Verified Rate
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold text-mocha tabular-nums">
              {overallStats.verifiedPct}%
            </p>
          </div>
        </div>
      </div>

      {/* Average Score Per Session Trend Chart */}
      {trendData.length > 0 && (
        <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
          <h3 className="font-heading text-lg font-semibold text-mocha">
            Average Score Per Session Over Time
          </h3>
          <p className="mt-0.5 text-xs text-mocha-muted">
            Tracks cohort rubric performance across {subject.name} exams and
            sessions
          </p>
          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={trendData}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="#EBD5D0"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#5A3E36', fontSize: 11 }}
                  axisLine={{ stroke: '#EBD5D0' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 5]}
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
                  dataKey="Average"
                  fill="#F0DD9D"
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

      {/* Exams / Sessions Timeline Table */}
      <div className="overflow-hidden rounded-3xl border border-border bg-paper shadow-stationery">
        <div className="border-b border-border px-6 py-4">
          <h3 className="font-heading text-lg font-semibold text-mocha">
            Exams &amp; Sessions ({sessionStats.length})
          </h3>
          <p className="text-xs text-mocha-muted">
            Each session preserves its question, rubric snapshot, evaluations,
            and downloadable reports.
          </p>
        </div>

        {sessionStats.length === 0 ? (
          <div className="p-8 text-center text-xs text-mocha-muted">
            No sessions recorded for this subject yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-bg text-[11px] font-semibold tracking-wide text-mocha-muted uppercase">
                  <th className="px-4 py-3">Session Name</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-4 py-3">Question</th>
                  <th className="px-3 py-3 text-center">Students</th>
                  <th className="px-3 py-3 text-center">Verified</th>
                  <th className="px-3 py-3 text-center">Average</th>
                  <th className="no-print px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sessionStats.map(
                  ({
                    session,
                    studentCount,
                    verifiedCount,
                    average,
                    records,
                  }) => {
                    const isEditing = editingSessionId === session.id;
                    return (
                      <tr key={session.id} className="hover:bg-champagne/20">
                        <td className="px-4 py-3.5 align-top font-semibold text-mocha">
                          {isEditing ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                renameSession(session.id, sessionNameDraft);
                                setEditingSessionId(null);
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                value={sessionNameDraft}
                                onChange={(e) =>
                                  setSessionNameDraft(e.target.value)
                                }
                                aria-label="Rename session"
                                className="rounded-lg border border-border bg-bg px-2 py-1 text-xs"
                              />
                              <button
                                type="submit"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-mocha px-2 py-1 text-[11px] text-ivory"
                              >
                                <Check className="h-3 w-3" />
                              </button>
                            </form>
                          ) : (
                            <span>{session.name}</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 align-top text-mocha-muted tabular-nums">
                          {new Date(session.createdAt).toLocaleDateString()}
                        </td>
                        <td className="max-w-xs px-4 py-3.5 align-top text-mocha">
                          {session.question}
                        </td>
                        <td className="px-3 py-3.5 text-center align-top font-semibold text-mocha tabular-nums">
                          {studentCount}
                        </td>
                        <td className="px-3 py-3.5 text-center align-top text-mocha tabular-nums">
                          {verifiedCount}
                        </td>
                        <td className="px-3 py-3.5 text-center align-top font-semibold text-mocha tabular-nums">
                          {average !== null ? `${average} / 5` : '—'}
                        </td>
                        <td className="no-print px-4 py-3.5 text-right align-top">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveSessionId(session.id);
                                navigate('/batch');
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-paper px-2.5 py-1 text-[11px] font-semibold text-mocha hover:bg-champagne/65"
                            >
                              <FolderOpen className="h-3 w-3" />
                              Open session
                            </button>

                            <Link
                              to={`/class-results?subjectId=${encodeURIComponent(subject.id)}&sessionId=${encodeURIComponent(session.id)}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg px-2.5 py-1 text-[11px] font-semibold text-mocha hover:bg-champagne/55"
                            >
                              Class Results PDF
                            </Link>

                            <Link
                              to={`/records-pdf?scope=past&subjectId=${encodeURIComponent(subject.id)}&sessionId=${encodeURIComponent(session.id)}&answers=1&corrections=1&unverified=1`}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg px-2.5 py-1 text-[11px] font-semibold text-mocha hover:bg-champagne/55"
                            >
                              Records PDF
                            </Link>

                            <button
                              type="button"
                              disabled={records.length === 0}
                              onClick={() =>
                                handleExportSessionCsv(session.name, records)
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-bg px-2 py-1 text-[11px] font-semibold text-mocha hover:bg-champagne/55 disabled:opacity-40"
                            >
                              <Download className="h-3 w-3" />
                              CSV
                            </button>

                            {!isReadOnly && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSessionId(session.id);
                                    setSessionNameDraft(session.name);
                                  }}
                                  aria-label={`Rename ${session.name}`}
                                  title="Rename session"
                                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-mocha hover:bg-champagne/55"
                                >
                                  <PencilLine className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingDeleteSessionId(session.id)
                                  }
                                  aria-label={`Delete ${session.name}`}
                                  title="Delete session"
                                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-mocha-muted hover:bg-blush/65 hover:text-mocha"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  },
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Session Confirmation Modal */}
      {pendingDeleteSessionId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete session"
          className="fixed inset-0 z-50 flex items-center justify-center bg-mocha/35 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-border bg-paper p-6 shadow-stationery-lg">
            <h4 className="font-heading text-lg font-semibold text-mocha">
              Delete this session?
            </h4>
            <p className="text-xs leading-relaxed text-mocha-muted">
              This removes the selected session and all student evaluation
              records stored in it.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteSessionId(null)}
                className="cursor-pointer rounded-2xl border border-border bg-bg px-4 py-2 text-xs font-semibold text-mocha"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteSession(pendingDeleteSessionId);
                  setPendingDeleteSessionId(null);
                  showToast({ title: 'Session deleted', tone: 'info' });
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory shadow-stationery"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Session
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
}
