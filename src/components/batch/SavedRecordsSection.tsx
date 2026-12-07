import {
  AlertTriangle,
  Calendar,
  Check,
  Database,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  HardDrive,
  PencilLine,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { EvaluationRecord } from '../../types/rubricheck';
import { ProviderBadge } from '../ui/ProviderBadge';

interface SavedRecordsSectionProps {
  onOpenRecordsPdf: () => void;
  onDownloadCsvExcel: () => void;
  onImportCsv: () => void;
}

function getRecordStatusKey(
  record: EvaluationRecord,
): 'not_scored' | 'verified' | 'injection' | 'needs_review' | 'ai_draft' {
  if (!record.aiResult) return 'not_scored';
  if (record.facultyStatus === 'verified') return 'verified';
  if (record.aiResult.injection_detected) return 'injection';
  if (record.aiResult.needs_review) return 'needs_review';
  return 'ai_draft';
}

export function SavedRecordsSection({
  onOpenRecordsPdf,
  onDownloadCsvExcel,
  onImportCsv,
}: SavedRecordsSectionProps) {
  const {
    subjects,
    activeSubject,
    evaluations,
    sessions,
    activeSessionId,
    setActiveSessionId,
    startNewSession,
    renameSession,
    batchRuns,
    promptVersions,
    subjectRubrics,
    storageUsage,
    setSelectedEvaluationId,
    moveEvaluationsToSubject,
    clearAllStudentData,
  } = useWorkspace();
  const rubricsHistory = subjectRubrics;
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [questionFilter, setQuestionFilter] = useState<string>('all');
  const [sessionFilter, setSessionFilter] = useState<string>('all');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | '7d' | 'custom'>(
    'all',
  );
  const [customDate, setCustomDate] = useState<string>('');

  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [sessionNameDraft, setSessionNameDraft] = useState('');
  const [historyTab, setHistoryTab] = useState<
    'records' | 'runs' | 'prompts' | 'rubrics'
  >('records');

  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const distinctQuestions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of evaluations) {
      if (!map.has(r.questionId)) map.set(r.questionId, r.question);
    }
    return Array.from(map.entries());
  }, [evaluations]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    return evaluations.filter((rec) => {
      if (sessionFilter !== 'all' && rec.sessionId !== sessionFilter) {
        return false;
      }
      if (questionFilter !== 'all' && rec.questionId !== questionFilter) {
        return false;
      }
      if (statusFilter !== 'all' && getRecordStatusKey(rec) !== statusFilter) {
        return false;
      }

      if (datePreset === 'today') {
        if (rec.createdAt.slice(0, 10) !== todayStr) return false;
      } else if (datePreset === '7d') {
        if (new Date(rec.createdAt).getTime() < sevenDaysAgoMs) return false;
      } else if (datePreset === 'custom' && customDate) {
        if (rec.createdAt.slice(0, 10) !== customDate) return false;
      }

      if (q) {
        const hay = `${rec.rollNo} ${rec.studentName} ${rec.question} ${rec.answer}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    customDate,
    datePreset,
    evaluations,
    questionFilter,
    searchQuery,
    sessionFilter,
    statusFilter,
  ]);

  const groupedBySession = useMemo(() => {
    const map = new Map<string, EvaluationRecord[]>();
    for (const rec of filteredRecords) {
      const list = map.get(rec.sessionId) ?? [];
      list.push(rec);
      map.set(rec.sessionId, list);
    }

    return sessions.map((session) => ({
      session,
      records: map.get(session.id) ?? [],
    }));
  }, [filteredRecords, sessions]);

  const handleConfirmClearData = () => {
    if (deleteConfirmText.trim() !== 'DELETE') return;
    clearAllStudentData();
    setClearModalOpen(false);
    setDeleteConfirmText('');
    showToast({
      title: 'All student data cleared',
      description: 'Started a fresh empty evaluation session.',
      tone: 'info',
    });
  };

  return (
    <section
      aria-label="Saved Records, Sessions, and Backup"
      className="space-y-5 rounded-3xl border border-border bg-paper p-5 shadow-stationery sm:p-6"
    >
      {/* Header + Browser-Only Notice + Storage Meter */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-champagne/75 px-3 py-1 text-xs font-semibold text-mocha">
              <Database className="h-3.5 w-3.5" />
              Saved Records &amp; Permanent History
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1 text-xs font-medium text-mocha tabular-nums">
              <HardDrive className="h-3.5 w-3.5 text-mocha-muted" />
              Storage used: {storageUsage.kb} KB ({storageUsage.quotaPercent}%)
            </span>
          </div>
          <h3 className="mt-2 font-heading text-xl font-semibold text-mocha">
            Sessions, Saved Records &amp; Archival Exports
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-mocha-muted">
            All records, sessions, run history, prompt versions, and rubrics
            live <strong className="text-mocha">in this browser only</strong>{' '}
            (<code className="rounded bg-bg px-1">localStorage</code>).
            Download the <strong className="text-mocha">Records PDF</strong>{' '}
            regularly for reading and printing, and use{' '}
            <strong className="text-mocha">CSV</strong> to re-import data.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const created = startNewSession();
              showToast({
                title: 'New evaluation session started',
                description: created.name,
                tone: 'success',
              });
            }}
            className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-3.5 py-2 text-xs font-semibold text-ivory shadow-stationery"
          >
            <Plus className="h-3.5 w-3.5" />
            Start new session
          </button>

          <button
            type="button"
            onClick={onOpenRecordsPdf}
            className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-mocha/35 bg-champagne/80 px-3.5 py-2 text-xs font-semibold text-mocha hover:bg-champagne"
          >
            <FileText className="h-3.5 w-3.5" />
            Download Records PDF
          </button>

          <button
            type="button"
            onClick={onDownloadCsvExcel}
            disabled={evaluations.length === 0}
            className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-3.5 py-2 text-xs font-semibold text-mocha hover:bg-champagne/45 disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV/Excel
          </button>

          <button
            type="button"
            onClick={onImportCsv}
            className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-3.5 py-2 text-xs font-semibold text-mocha hover:bg-champagne/45"
          >
            <Upload className="h-3.5 w-3.5" />
            Import from CSV
          </button>

          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText('');
              setClearModalOpen(true);
            }}
            className="cursor-pointer rounded-2xl border border-mocha/40 bg-blush/60 px-3.5 py-2 text-xs font-semibold text-mocha hover:bg-blush"
          >
            Clear all student data
          </button>
        </div>
      </div>

      <p className="rounded-2xl border border-border bg-bg px-4 py-2 text-xs text-mocha-muted">
        PDF is for reading and printing. Use CSV to re-import data.
      </p>

      {/* History View Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Saved workspace history tabs"
          className="inline-flex flex-wrap gap-1 rounded-2xl border border-border bg-bg p-1"
        >
          {[
            { id: 'records', label: `Saved Records (${evaluations.length})` },
            { id: 'runs', label: `Run History (${batchRuns.length})` },
            {
              id: 'prompts',
              label: `Prompt Versions (${promptVersions.length})`,
            },
            { id: 'rubrics', label: `Saved Rubrics (${rubricsHistory.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={historyTab === tab.id}
              onClick={() =>
                setHistoryTab(
                  tab.id as 'records' | 'runs' | 'prompts' | 'rubrics',
                )
              }
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                historyTab === tab.id
                  ? 'bg-mocha text-ivory shadow-stationery'
                  : 'text-mocha hover:bg-champagne/45'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {historyTab === 'records' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="grid gap-2.5 rounded-2xl border border-border bg-bg p-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-mocha-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search roll no, name, answer..."
                aria-label="Search saved records"
                className="w-full rounded-xl border border-border bg-paper py-1.5 pr-3 pl-8 text-xs text-mocha placeholder:text-mocha-muted/70"
              />
            </div>

            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              aria-label="Filter saved records by session"
              className="rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-medium text-mocha"
            >
              <option value="all">All sessions ({sessions.length})</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter saved records by status"
              className="rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-medium text-mocha"
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="ai_draft">AI draft</option>
              <option value="needs_review">Needs review</option>
              <option value="injection">Injection flagged</option>
              <option value="not_scored">Not scored</option>
            </select>

            <select
              value={questionFilter}
              onChange={(e) => setQuestionFilter(e.target.value)}
              aria-label="Filter saved records by question"
              className="rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-medium text-mocha"
            >
              <option value="all">All questions</option>
              {distinctQuestions.map(([qId, qText]) => (
                <option key={qId} value={qId}>
                  {qText}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-mocha-muted" />
              <select
                value={datePreset}
                onChange={(e) =>
                  setDatePreset(
                    e.target.value as 'all' | 'today' | '7d' | 'custom',
                  )
                }
                aria-label="Filter saved records by date"
                className="w-full rounded-xl border border-border bg-paper px-2.5 py-1.5 text-xs font-medium text-mocha"
              >
                <option value="all">All dates</option>
                <option value="today">Today</option>
                <option value="7d">Last 7 days</option>
                <option value="custom">Specific date...</option>
              </select>
              {datePreset === 'custom' && (
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  aria-label="Choose custom record date"
                  className="rounded-xl border border-border bg-paper px-2 py-1 text-xs text-mocha"
                />
              )}
            </div>
          </div>

          {/* Session Groups */}
          <div className="space-y-3">
            {groupedBySession.map(({ session, records }) => {
              const isCurrentSession = session.id === activeSessionId;
              const isEditingName = editingSessionId === session.id;
              const verifiedInSession = records.filter(
                (r) => r.facultyStatus === 'verified',
              ).length;

              return (
                <div
                  key={session.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    isCurrentSession
                      ? 'border-mocha/40 bg-champagne/25'
                      : 'border-border bg-bg'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {isEditingName ? (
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
                            onChange={(e) => setSessionNameDraft(e.target.value)}
                            aria-label="Edit session name"
                            className="rounded-xl border border-border bg-paper px-2.5 py-1 text-xs font-semibold text-mocha"
                          />
                          <button
                            type="submit"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-mocha px-2.5 py-1 text-xs font-semibold text-ivory"
                          >
                            <Check className="h-3 w-3" />
                            Save
                          </button>
                        </form>
                      ) : (
                        <>
                          <h4 className="font-heading text-sm font-semibold text-mocha">
                            {session.name}
                          </h4>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSessionId(session.id);
                              setSessionNameDraft(session.name);
                            }}
                            aria-label={`Rename session ${session.name}`}
                            className="cursor-pointer rounded-lg p-1 text-mocha-muted hover:bg-paper hover:text-mocha"
                          >
                            <PencilLine className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}

                      {isCurrentSession && (
                        <span className="rounded-full border border-mocha/35 bg-champagne px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                          Active Session
                        </span>
                      )}

                      <span className="text-[11px] text-mocha-muted tabular-nums">
                        {new Date(session.createdAt).toLocaleDateString()} ·{' '}
                        {records.length} record
                        {records.length === 1 ? '' : 's'} ({verifiedInSession}{' '}
                        verified)
                      </span>
                    </div>

                    {!isCurrentSession && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSessionId(session.id);
                          showToast({
                            title: 'Session opened',
                            description: `Loaded "${session.name}" into Batch Test.`,
                            tone: 'info',
                          });
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-paper px-3 py-1 text-xs font-semibold text-mocha hover:bg-champagne/65"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        Open session
                      </button>
                    )}
                  </div>

                  {records.length === 0 ? (
                    <p className="mt-2.5 text-xs italic text-mocha-muted">
                      No matching records in this session.
                    </p>
                  ) : (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {records.map((rec) => (
                        <div
                          key={rec.id}
                          className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-paper p-3 text-xs"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-mocha">
                                {rec.rollNo} · {rec.studentName}
                              </span>
                              <span className="font-semibold text-mocha tabular-nums">
                                {rec.facultyStatus === 'verified' &&
                                rec.verification
                                  ? `${rec.verification.finalTotal}/5`
                                  : rec.aiResult
                                    ? `${rec.aiResult.total}/5`
                                    : 'Pending'}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-[11px] text-mocha-muted">
                              {rec.answer || '(Blank answer)'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border pt-2">
                            <div className="flex items-center gap-1">
                              {rec.facultyStatus === 'verified' ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-champagne/80 px-2 py-0.5 text-[10px] font-semibold text-mocha">
                                  <ShieldCheck className="h-3 w-3" />
                                  Verified
                                </span>
                              ) : (
                                <span className="rounded-full bg-bg px-2 py-0.5 text-[10px] font-medium text-mocha-muted">
                                  {rec.aiResult ? 'AI draft' : 'Pending'}
                                </span>
                              )}
                              <span className="text-[10px] text-mocha-muted uppercase">
                                {rec.sourceType}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              {subjects.length > 1 && (
                                <select
                                  aria-label={`Move ${rec.rollNo} to another subject`}
                                  defaultValue=""
                                  onChange={(e) => {
                                    const destId = e.target.value;
                                    if (!destId) return;
                                    moveEvaluationsToSubject([rec.id], destId);
                                    const destName =
                                      subjects.find((s) => s.id === destId)
                                        ?.name ?? 'subject';
                                    showToast({
                                      title: `Moved ${rec.rollNo} to "${destName}"`,
                                      tone: 'success',
                                    });
                                  }}
                                  className="rounded-lg border border-border bg-bg px-1.5 py-0.5 text-[10px] font-medium text-mocha"
                                >
                                  <option value="" disabled>
                                    Move to...
                                  </option>
                                  {subjects
                                    .filter(
                                      (s) =>
                                        s.id !== activeSubject.id && !s.archived,
                                    )
                                    .map((s) => (
                                      <option key={s.id} value={s.id}>
                                        {s.name}
                                      </option>
                                    ))}
                                </select>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEvaluationId(rec.id);
                                  navigate('/evaluate');
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-mocha hover:underline"
                              >
                                Open
                                <ExternalLink className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {historyTab === 'runs' && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-bg">
          {batchRuns.length === 0 ? (
            <p className="p-6 text-center text-xs text-mocha-muted">
              No batch calibration runs saved yet.
            </p>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] font-semibold text-mocha-muted uppercase">
                  <th className="px-4 py-2.5">Date &amp; Time</th>
                  <th className="px-4 py-2.5">Prompt</th>
                  <th className="px-4 py-2.5">Provider</th>
                  <th className="px-3 py-2.5 text-right">Marked</th>
                  <th className="px-3 py-2.5 text-right">Exact %</th>
                  <th className="px-3 py-2.5 text-right">Within ±1</th>
                  <th className="px-3 py-2.5 text-right">MAE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-paper">
                {batchRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="px-4 py-2.5 text-mocha-muted tabular-nums">
                      {new Date(run.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-mocha">
                      {run.promptLabel}
                    </td>
                    <td className="px-4 py-2.5">
                      <ProviderBadge provider={run.provider} />
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {run.comparedCount}/{run.scriptsScored}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                      {run.exactMatchPct !== null ? `${run.exactMatchPct}%` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                      {run.withinOnePct !== null ? `${run.withinOnePct}%` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                      {run.mae !== null ? run.mae : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {historyTab === 'prompts' && (
        <div className="space-y-2.5">
          {promptVersions.map((ver) => (
            <div
              key={ver.id}
              className="rounded-2xl border border-border bg-bg p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading font-semibold text-mocha">
                  Prompt v{ver.version}
                </span>
                <span className="text-mocha-muted tabular-nums">
                  {new Date(ver.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 font-medium text-mocha">{ver.changeNote}</p>
            </div>
          ))}
        </div>
      )}

      {historyTab === 'rubrics' && (
        <div className="space-y-2.5">
          {rubricsHistory.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-border bg-bg p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading font-semibold text-mocha">
                  {item.title} — {item.question}
                </span>
                <span className="text-mocha-muted tabular-nums">
                  Updated {new Date(item.updatedAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-mocha-muted">
                {item.criteria.map((c) => `${c.name} (${c.max})`).join(' · ')}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Clear All Student Data Confirmation Modal */}
      {clearModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Clear all student data confirmation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-mocha/35 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-mocha/40 bg-paper p-6 shadow-stationery-lg">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-mocha" />
              <div>
                <h4 className="font-heading text-lg font-semibold text-mocha">
                  Clear all student data?
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-mocha-muted">
                  This clears all saved student evaluations, sessions, and batch
                  runs from this browser. Rubrics and Prompt Lab versions remain
                  preserved.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setClearModalOpen(false);
                onOpenRecordsPdf();
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-border bg-champagne/80 px-4 py-2 text-xs font-semibold text-mocha hover:bg-champagne"
            >
              <FileText className="h-4 w-4" />
              Download Records PDF first
            </button>

            <div>
              <label
                htmlFor="confirm-delete-input"
                className="block text-xs font-semibold text-mocha"
              >
                Type <code>DELETE</code> to confirm
              </label>
              <input
                id="confirm-delete-input"
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="mt-1.5 w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm font-semibold text-mocha"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClearModalOpen(false)}
                className="cursor-pointer rounded-2xl border border-border bg-bg px-4 py-2 text-xs font-semibold text-mocha"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim() !== 'DELETE'}
                onClick={handleConfirmClearData}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear all student data
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
