import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  History,
  PencilLine,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { Fragment, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BatchRowReviewPanel } from '../components/batch/BatchRowReviewPanel';
import { RecordsPdfOptionsModal } from '../components/batch/RecordsPdfOptionsModal';
import { SavedRecordsSection } from '../components/batch/SavedRecordsSection';
import { AgreementMatrix } from '../components/ui/AgreementMatrix';
import { CountUpNumber } from '../components/ui/CountUpNumber';
import { ProviderBadge } from '../components/ui/ProviderBadge';
import { useDemoMode } from '../context/DemoModeContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  buildBatchExportCsv,
  buildTeacherTemplateCsv,
  parseStudentBatchCsv,
} from '../lib/batchCsv';
import {
  computeAgreementStats,
  type BatchRunSnapshot,
} from '../lib/batchStorage';
import {
  BASIC_SCORING_PROMPT,
  evaluateAnswer,
  type PromptMode,
} from '../lib/llm';
import type { CriterionScore, EvaluationRecord, EvaluationResult } from '../types/rubricheck';

interface RowRuntimeState {
  phase: 'running' | 'retrying' | 'error';
  retryNote?: string;
  error?: string;
}

function formatSourceLabel(source: EvaluationRecord['sourceType']): string {
  if (source === 'pdf') return 'PDF';
  if (source === 'photo') return 'Photo';
  if (source === 'image') return 'Image';
  return 'Typed';
}

export function BatchTestPage() {
  const { isDemoMode } = useDemoMode();
  const {
    rubric,
    subjects,
    activeSubject,
    evaluations,
    sessions,
    activeSession,
    activeSessionEvaluations,
    setActiveSessionId,
    startNewSession,
    activePromptVersion,
    batchRuns,
    addBatchRun,
    clearBatchRuns,
    upsertEvaluation,
    updateEvaluation,
    verifyEvaluation,
    deleteEvaluations,
    moveEvaluationsToSubject,
    importEvaluationRecords,
    loadSampleSet15,
    removeSampleRows,
  } = useWorkspace();
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [promptMode, setPromptMode] = useState<PromptMode>('optimized');
  const [requestDelaySec, setRequestDelaySec] = useState<number>(1.5);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [editingIds, setEditingIds] = useState<Record<string, boolean>>({});
  const [reviewingIds, setReviewingIds] = useState<Record<string, boolean>>({});
  const [runtimeStates, setRuntimeStates] = useState<
    Record<string, RowRuntimeState>
  >({});
  const [isRunning, setIsRunning] = useState(false);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(
    null,
  );
  const [moveTargetIds, setMoveTargetIds] = useState<string[] | null>(null);
  const [moveDestinationSubjectId, setMoveDestinationSubjectId] = useState<string>('');
  const [recordsPdfModalOpen, setRecordsPdfModalOpen] = useState(false);

  const cancelRef = useRef(false);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const sessionRecords = activeSessionEvaluations;

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessionRecords.filter((rec) => {
      if (statusFilter === 'verified' && rec.facultyStatus !== 'verified') {
        return false;
      }
      if (
        statusFilter === 'ai_draft' &&
        (!rec.aiResult || rec.facultyStatus === 'verified')
      ) {
        return false;
      }
      if (statusFilter === 'needs_review' && !rec.aiResult?.needs_review) {
        return false;
      }
      if (statusFilter === 'injection' && !rec.aiResult?.injection_detected) {
        return false;
      }
      if (statusFilter === 'not_scored' && rec.aiResult !== null) {
        return false;
      }

      if (q) {
        const hay = `${rec.rollNo} ${rec.studentName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [searchQuery, sessionRecords, statusFilter]);

  const unscoredRecords = useMemo(
    () => sessionRecords.filter((rec) => rec.aiResult === null),
    [sessionRecords],
  );
  const scoredRecords = useMemo(
    () => sessionRecords.filter((rec) => rec.aiResult !== null),
    [sessionRecords],
  );
  const sampleRowCount = useMemo(
    () => sessionRecords.filter((rec) => rec.tag === 'Sample').length,
    [sessionRecords],
  );

  const comparedPairs = useMemo(
    () =>
      sessionRecords
        .filter(
          (
            rec,
          ): rec is EvaluationRecord & {
            aiResult: EvaluationResult;
            teacherMark: number;
          } => rec.aiResult !== null && rec.teacherMark !== null,
        )
        .map((rec) => ({
          teacherMark: rec.teacherMark,
          aiMark: rec.aiResult.total,
        })),
    [sessionRecords],
  );

  const summary = useMemo(() => {
    const stats = computeAgreementStats(comparedPairs);
    return {
      ...stats,
      avgAbsDiff: stats.mae,
    };
  }, [comparedPairs]);

  const progressPercent = useMemo(
    () =>
      sessionRecords.length === 0
        ? 0
        : Math.round((scoredRecords.length / sessionRecords.length) * 100),
    [scoredRecords.length, sessionRecords.length],
  );

  const chartData = useMemo(
    () =>
      sessionRecords
        .filter((rec) => rec.teacherMark !== null && rec.aiResult !== null)
        .map((rec) => ({
          id: rec.rollNo,
          Teacher: rec.teacherMark ?? undefined,
          AI: rec.aiResult ? rec.aiResult.total : 0,
        })),
    [sessionRecords],
  );

  const latestProvider = useMemo(
    () => scoredRecords[0]?.provider,
    [scoredRecords],
  );

  const selectedIdsList = useMemo(
    () =>
      filteredRecords
        .filter((rec) => selectedIds[rec.id])
        .map((rec) => rec.id),
    [filteredRecords, selectedIds],
  );

  const allFilteredSelected =
    filteredRecords.length > 0 &&
    filteredRecords.every((rec) => selectedIds[rec.id]);

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const rec of filteredRecords) {
      next[rec.id] = true;
    }
    setSelectedIds(next);
  };

  const scoreSingleRecord = async (
    target: EvaluationRecord,
  ): Promise<EvaluationResult | null> => {
    const promptText =
      promptMode === 'basic'
        ? BASIC_SCORING_PROMPT
        : activePromptVersion.promptText;

    setRuntimeStates((prev) => ({
      ...prev,
      [target.id]: { phase: 'running' },
    }));

    try {
      const { result } = await evaluateAnswer({
        rubric: target.rubricSnapshot ?? rubric,
        answer: target.answer,
        promptText,
        isDemoMode,
        promptMode,
        delayMs: 100,
        forceNeedsReview: Boolean(
          target.transcriptionMeta &&
            (target.transcriptionMeta.legibility === 'low' ||
              target.transcriptionMeta.illegible_count > 0),
        ),
        onRetry: (info) => {
          setRuntimeStates((prev) => ({
            ...prev,
            [target.id]: {
              phase: 'retrying',
              retryNote: `Retrying (${info.attempt}/${info.maxAttempts})...`,
            },
          }));
        },
      });

      setRuntimeStates((prev) => {
        const copy = { ...prev };
        delete copy[target.id];
        return copy;
      });

      updateEvaluation(target.id, (prev) => ({
        ...prev,
        aiResult: result,
        aiTotal: result.total,
        mode: isDemoMode ? 'demo' : 'live',
        provider: result.provider ?? (isDemoMode ? 'demo' : 'gemini'),
        modelUsed: result.modelUsed,
        promptVersion:
          promptMode === 'basic' ? 0 : activePromptVersion.version,
        promptLabel:
          promptMode === 'basic'
            ? 'Basic Prompt'
            : `Optimized (v${activePromptVersion.version})`,
        facultyStatus: 'ai_draft',
        verification: null,
      }));

      return result;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Batch evaluation error';
      setRuntimeStates((prev) => ({
        ...prev,
        [target.id]: { phase: 'error', error: msg },
      }));
      if (!isDemoMode) {
        showToast({
          title: 'Evaluation paused on API error',
          description: msg,
          tone: 'warning',
        });
      }
      return null;
    }
  };

  const handleRunAll = async () => {
    if (isRunning) return;
    const targets = unscoredRecords;
    if (targets.length === 0) {
      showToast({
        title: 'All records already scored',
        description:
          'Use a row’s Re-run button to re-score an individual student, or import/evaluate new answers.',
        tone: 'info',
      });
      return;
    }

    cancelRef.current = false;
    setIsRunning(true);
    setEditingIds({});

    const scoredResults: Array<{
      teacherMark: number | null;
      result: EvaluationResult;
    }> = [];
    let hadError = false;

    for (let i = 0; i < targets.length; i += 1) {
      if (cancelRef.current) break;
      const current = targets[i];
      const result = await scoreSingleRecord(current);
      if (!result) {
        hadError = true;
        if (!isDemoMode) break;
      } else {
        scoredResults.push({
          teacherMark: current.teacherMark,
          result,
        });
      }

      if (
        !cancelRef.current &&
        !isDemoMode &&
        i < targets.length - 1 &&
        requestDelaySec > 0
      ) {
        await new Promise((resolve) =>
          setTimeout(resolve, Math.round(requestDelaySec * 1000)),
        );
      }
    }

    // Compute Run History strictly from rows that have a teacher mark
    const allMarkedAfterRun = [
      ...scoredResults
        .filter(
          (item): item is { teacherMark: number; result: EvaluationResult } =>
            item.teacherMark !== null,
        )
        .map((item) => ({
          teacherMark: item.teacherMark,
          aiMark: item.result.total,
        })),
      ...comparedPairs.filter(
        (pair) =>
          !targets.some((t) => t.teacherMark === pair.teacherMark && t.aiResult?.total === pair.aiMark),
      ),
    ];

    if (scoredResults.length > 0 && allMarkedAfterRun.length > 0) {
      const runStats = computeAgreementStats(allMarkedAfterRun);
      const snapshot: BatchRunSnapshot = {
        id: `run-${Date.now()}`,
        timestamp: new Date().toISOString(),
        promptMode,
        promptLabel:
          promptMode === 'basic'
            ? 'Basic Prompt'
            : `Optimized (v${activePromptVersion.version})`,
        promptVersion:
          promptMode === 'basic' ? null : activePromptVersion.version,
        changeNote:
          promptMode === 'basic'
            ? 'Naive prompt without untrusted-data framing or few-shot anchors'
            : activePromptVersion.changeNote,
        provider:
          scoredResults[0].result.provider ?? (isDemoMode ? 'demo' : 'gemini'),
        scriptsScored: scoredResults.length,
        comparedCount: runStats.count,
        exactMatchPct: runStats.exactMatchPct,
        withinOnePct: runStats.withinOnePct,
        mae: runStats.mae,
        injectionsCaught: scoredResults.filter(
          (item) => item.result.injection_detected,
        ).length,
      };
      addBatchRun(snapshot);
    }

    setIsRunning(false);
    if (!cancelRef.current && !hadError) {
      showToast({
        title: `Scored ${scoredResults.length} pending script${scoredResults.length === 1 ? '' : 's'}`,
        description: `Completed in ${isDemoMode ? 'Demo (mock)' : 'Live (Gemini)'} mode.`,
        tone: 'success',
      });
    }
  };

  const handleRerunRow = async (record: EvaluationRecord) => {
    if (isRunning) return;
    setIsRunning(true);
    const result = await scoreSingleRecord(record);
    setIsRunning(false);
    if (result) {
      showToast({
        title: `Re-scored ${record.rollNo}`,
        description: `Updated AI mark to ${result.total}/5.`,
        tone: 'success',
      });
    }
  };

  const handleStop = () => {
    cancelRef.current = true;
  };

  const handleAddBlankRow = () => {
    if (isRunning) return;
    const nextNum = sessionRecords.length + 1;
    const rollNo = `CS-${String(100 + nextNum)}`;
    const id = `eval-manual-${Date.now()}`;
    const created: EvaluationRecord = {
      id,
      createdAt: new Date().toISOString(),
      subjectId: activeSubject.id,
      sessionId: activeSession.id,
      rollNo,
      studentName: `Student ${nextNum}`,
      studentLabel: `${rollNo} • Student ${nextNum}`,
      questionId: rubric.id,
      question: rubric.question,
      rubricSnapshot: rubric,
      answer: '',
      sourceType: 'typed',
      aiResult: null,
      aiTotal: null,
      mode: isDemoMode ? 'demo' : 'live',
      provider: isDemoMode ? 'demo' : 'gemini',
      promptVersion: activePromptVersion.version,
      promptLabel: `Optimized (v${activePromptVersion.version})`,
      facultyStatus: 'ai_draft',
      teacherMark: null,
      verification: null,
    };
    upsertEvaluation(created);
    setEditingIds((prev) => ({ ...prev, [id]: true }));
    showToast({
      title: `Added row ${rollNo}`,
      description: 'Enter student answer text and click Re-run or Run all.',
      tone: 'info',
    });
  };

  const handleDownloadTemplateCsv = () => {
    const csvContent = buildTeacherTemplateCsv(
      sessionRecords,
      subjects,
      activeSubject.name,
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rubricheck-students-template.csv';
    link.click();
    URL.revokeObjectURL(url);

    showToast({
      title: 'Template CSV downloaded',
      description:
        'Include Roll No, Name, Answer, and optional Teacher Mark columns.',
      tone: 'success',
    });
  };

  const handleImportCsv = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseStudentBatchCsv(text);

      if (parsed.kind === 'student_rows') {
        if (parsed.rows.length === 0) {
          showToast({
            title: 'No valid student rows found',
            description:
              'Make sure the CSV has Roll No, Name, Answer, and optional Teacher Mark.',
            tone: 'warning',
          });
          return;
        }

        const baseTs = Date.now();
        const createdRecords: EvaluationRecord[] = parsed.rows.map(
          (row, idx) => {
            const matchedSubject = row.subjectName
              ? subjects.find(
                  (s) =>
                    s.name.toLowerCase() === row.subjectName!.toLowerCase(),
                )
              : undefined;
            return {
              id: `eval-csv-${baseTs}-${idx + 1}`,
              createdAt: new Date(baseTs + idx).toISOString(),
              subjectId: matchedSubject?.id ?? activeSubject.id,
              sessionId:
                matchedSubject && matchedSubject.id !== activeSubject.id
                  ? ''
                  : activeSession.id,
              rollNo: row.rollNo,
              studentName: row.studentName,
              studentLabel: `${row.rollNo} • ${row.studentName}`,
              questionId: rubric.id,
              question: rubric.question,
              rubricSnapshot: rubric,
              answer: row.answer,
              sourceType: 'typed',
              tag: 'CSV Import',
              aiResult: null,
              aiTotal: null,
              mode: isDemoMode ? 'demo' : 'live',
              provider: isDemoMode ? 'demo' : 'gemini',
              promptVersion: activePromptVersion.version,
              promptLabel: `Optimized (v${activePromptVersion.version})`,
              facultyStatus: 'ai_draft',
              teacherMark: row.teacherMark,
              verification: null,
            };
          },
        );

        importEvaluationRecords(createdRecords);
        showToast({
          title: `Imported ${createdRecords.length} student row${createdRecords.length === 1 ? '' : 's'}`,
          description: 'Click "Run all" to score imported answers.',
          tone: 'success',
        });
        return;
      }

      // Marks-only CSV import matched by Roll No or ID
      let matched = 0;
      for (const rec of sessionRecords) {
        const matchedMark =
          parsed.marksByKey[rec.rollNo] ?? parsed.marksByKey[rec.id];
        if (typeof matchedMark === 'number') {
          matched += 1;
          updateEvaluation(rec.id, (prev) => ({
            ...prev,
            teacherMark: matchedMark,
          }));
        }
      }

      showToast({
        title: `Imported teacher marks for ${matched} row${matched === 1 ? '' : 's'}`,
        description:
          matched > 0
            ? 'Agreement matrix and summary metrics updated.'
            : 'No Roll No / ID values matched the current session.',
        tone: matched > 0 ? 'success' : 'warning',
      });
    } catch (err) {
      showToast({
        title: 'CSV import failed',
        description:
          err instanceof Error ? err.message : 'Could not parse CSV file.',
        tone: 'warning',
      });
    }
  };

  const handleDownloadCsv = (targetRecords = sessionRecords) => {
    const csv = `\uFEFF${buildBatchExportCsv(targetRecords, subjects)}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rubricheck-records-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    showToast({
      title: `Downloaded CSV/Excel (${targetRecords.length} rows)`,
      tone: 'success',
    });
  };

  const handleApproveRow = (
    recordId: string,
    payload: {
      rollNo: string;
      studentName: string;
      approvedCriteria: CriterionScore[];
      comment: string;
    },
  ) => {
    const target = sessionRecords.find((r) => r.id === recordId);
    if (!target) return;

    const finalTotal = Number(
      payload.approvedCriteria
        .reduce((sum, c) => sum + c.awarded, 0)
        .toFixed(2),
    );
    const changed =
      target.aiResult !== null &&
      payload.approvedCriteria.some(
        (c, idx) => c.awarded !== target.aiResult?.criteria[idx]?.awarded,
      );

    updateEvaluation(recordId, (prev) => ({
      ...prev,
      rollNo: payload.rollNo,
      studentName: payload.studentName,
      studentLabel: `${payload.rollNo} • ${payload.studentName}`,
    }));

    verifyEvaluation(recordId, {
      status: changed ? 'overridden' : 'approved',
      finalCriteria: payload.approvedCriteria,
      finalTotal,
      comment: payload.comment,
      verifiedAt: new Date().toISOString(),
    });

    setReviewingIds((prev) => ({ ...prev, [recordId]: false }));
    showToast({
      title: `Verified ${payload.rollNo} (${finalTotal}/5)`,
      description: 'Teacher mark and self-corrections updated.',
      tone: 'success',
    });
  };

  const handleUnverifyRow = (recordId: string) => {
    updateEvaluation(recordId, (prev) => ({
      ...prev,
      verification: null,
      facultyStatus: 'ai_draft',
    }));
    showToast({
      title: 'Moved row back to AI draft',
      description: 'Corrections are hidden from Class Results PDF until approved.',
      tone: 'info',
    });
  };

  const updateTeacherMarkInline = (id: string, rawValue: string) => {
    if (rawValue.trim() === '') {
      updateEvaluation(id, (prev) => ({ ...prev, teacherMark: null }));
      return;
    }
    const numeric = Number.parseFloat(rawValue);
    if (Number.isNaN(numeric)) return;
    const clamped = Math.max(0, Math.min(5, Math.round(numeric * 2) / 2));
    updateEvaluation(id, (prev) => ({ ...prev, teacherMark: clamped }));
  };

  const confirmDeleteRows = () => {
    if (!pendingDeleteIds || pendingDeleteIds.length === 0) return;
    const count = pendingDeleteIds.length;
    deleteEvaluations(pendingDeleteIds);
    setSelectedIds({});
    setPendingDeleteIds(null);
    showToast({
      title: `Deleted ${count} record${count === 1 ? '' : 's'}`,
      tone: 'info',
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
      {/* Hidden CSV Input */}
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,text/csv"
        aria-label="Import student answers or teacher marks CSV"
        onChange={(e) => void handleImportCsv(e)}
        className="hidden"
      />

      {/* Top Controls Card */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-mocha/25 bg-blush/75 px-3 py-1 text-xs font-semibold text-mocha">
                {activeSubject.name}
                {activeSubject.code ? ` (${activeSubject.code})` : ''}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-champagne/75 px-3 py-1 text-xs font-semibold text-mocha tabular-nums">
                {scoredRecords.length} students evaluated
              </span>
              <select
                aria-label="Continue session on Batch Test"
                value={activeSession.id}
                onChange={(e) => setActiveSessionId(e.target.value)}
                className="rounded-full border border-border bg-bg px-3 py-1 text-xs font-medium text-mocha"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const created = startNewSession();
                  showToast({
                    title: 'Started new session',
                    description: created.name,
                    tone: 'success',
                  });
                }}
                className="cursor-pointer rounded-full border border-border bg-bg px-3 py-1 text-xs font-semibold text-mocha hover:bg-champagne/45"
              >
                + Start new session
              </button>
            </div>
            <h2 className="mt-3 font-heading text-2xl font-semibold text-mocha">
              Batch Test &amp; Unified Evaluation Ledger
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-mocha-muted">
              Every answer evaluated on{' '}
              <Link to="/evaluate" className="font-semibold text-mocha underline">
                Evaluate
              </Link>
              , imported from CSV, or split from multi-page PDFs appears here
              automatically—never preloaded.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5">
            {/* Basic vs Optimized Toggle */}
            <div
              role="group"
              aria-label="Prompt mode toggle"
              className="inline-flex rounded-2xl border border-border bg-bg p-1"
            >
              <button
                type="button"
                disabled={isRunning}
                onClick={() => setPromptMode('basic')}
                className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  promptMode === 'basic'
                    ? 'bg-mocha text-ivory shadow-stationery'
                    : 'text-mocha hover:bg-blush/40'
                }`}
              >
                Basic Prompt
              </button>
              <button
                type="button"
                disabled={isRunning}
                onClick={() => setPromptMode('optimized')}
                className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  promptMode === 'optimized'
                    ? 'bg-mocha text-ivory shadow-stationery'
                    : 'text-mocha hover:bg-champagne/65'
                }`}
              >
                Optimized Prompt
              </button>
            </div>

            {/* Configurable Gemini request delay */}
            <div className="flex items-center gap-2 rounded-2xl border border-border bg-bg px-3 py-1.5">
              <Clock className="h-3.5 w-3.5 text-mocha-muted" />
              <label
                htmlFor="batch-delay-input"
                className="text-xs font-medium text-mocha-muted"
              >
                Delay (s)
              </label>
              <input
                id="batch-delay-input"
                type="number"
                min={0}
                max={10}
                step={0.5}
                disabled={isRunning}
                value={requestDelaySec}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  setRequestDelaySec(
                    Number.isNaN(val) ? 1.5 : Math.max(0, Math.min(10, val)),
                  );
                }}
                aria-label="Delay between Gemini API requests in seconds"
                className="w-14 rounded-xl border border-border bg-paper px-2 py-1 text-center text-xs font-semibold text-mocha tabular-nums"
              />
            </div>

            {isRunning ? (
              <button
                type="button"
                onClick={handleStop}
                className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-mocha bg-blush px-4 py-2.5 text-sm font-semibold text-mocha shadow-stationery"
              >
                <Square className="h-4 w-4" />
                Stop Run
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleRunAll()}
                disabled={unscoredRecords.length === 0}
                className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery disabled:opacity-45"
              >
                <Play className="h-4 w-4" />
                Run all ({unscoredRecords.length})
              </button>
            )}

            <button
              type="button"
              onClick={() => handleDownloadCsv(sessionRecords)}
              disabled={sessionRecords.length === 0}
              className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-border bg-champagne/80 px-4 py-2.5 text-sm font-semibold text-mocha shadow-stationery hover:bg-champagne disabled:opacity-45"
            >
              <Download className="h-4 w-4" />
              Download CSV/Excel
            </button>

            <button
              type="button"
              onClick={() => setRecordsPdfModalOpen(true)}
              className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-mocha/35 bg-paper px-4 py-2.5 text-sm font-semibold text-mocha shadow-stationery hover:bg-champagne/55"
            >
              <FileText className="h-4 w-4" />
              Download Records PDF
            </button>

            <Link
              to="/class-results"
              className="btn-lift inline-flex items-center gap-2 rounded-2xl border border-border bg-bg px-4 py-2.5 text-sm font-semibold text-mocha shadow-stationery hover:bg-champagne/55"
            >
              <FileText className="h-4 w-4" />
              Class Results PDF
            </Link>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-mocha-muted tabular-nums">
            <span>
              Active prompt:{' '}
              <strong className="text-mocha">
                {promptMode === 'optimized'
                  ? `Optimized (v${activePromptVersion.version} + 2 few-shot anchors)`
                  : 'Basic (naive rubric prompt)'}
              </strong>{' '}
              • Live API throttle:{' '}
              <strong className="text-mocha">{requestDelaySec}s</strong>
            </span>
            <span>
              {scoredRecords.length} / {sessionRecords.length} evaluated (
              {progressPercent}%)
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Batch evaluation progress"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, sessionRecords.length)}
            aria-valuenow={scoredRecords.length}
            className="h-2.5 w-full overflow-hidden rounded-full border border-border bg-bg"
          >
            <motion.div
              className="h-full rounded-full bg-mocha"
              initial={false}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            />
          </div>
        </div>
      </div>

      {/* Student Records Table (with Empty State) */}
      <div className="overflow-hidden rounded-3xl border border-border bg-paper shadow-stationery">
        <div className="flex flex-col justify-between gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h3 className="font-heading text-lg font-semibold text-mocha">
              Session Evaluations ({sessionRecords.length})
            </h3>
            <p className="text-xs text-mocha-muted">
              {comparedPairs.length} of {sessionRecords.length} row
              {sessionRecords.length === 1 ? '' : 's'} have teacher marks
              (metrics &amp; matrix compute only from teacher-marked rows).
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplateCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne/45"
            >
              <Download className="h-3.5 w-3.5" />
              Template CSV
            </button>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => csvInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-champagne/75 px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne disabled:opacity-45"
            >
              <Upload className="h-3.5 w-3.5" />
              Import CSV
            </button>

            <button
              type="button"
              disabled={isRunning}
              onClick={handleAddBlankRow}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne/45 disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Row
            </button>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => {
                const count = loadSampleSet15();
                showToast({
                  title: `Added ${count} sample rows`,
                  description:
                    'Tagged as "Sample" with empty teacher marks. Click Run all to score them.',
                  tone: 'info',
                });
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-blush/45 disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load sample set (15)
            </button>

            {sampleRowCount > 0 && (
              <button
                type="button"
                disabled={isRunning}
                onClick={() => {
                  const removed = removeSampleRows();
                  showToast({
                    title: `Removed ${removed} sample row${removed === 1 ? '' : 's'}`,
                    tone: 'info',
                  });
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-mocha/35 bg-blush/55 px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-blush disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove sample rows ({sampleRowCount})
              </button>
            )}
          </div>
        </div>

        {/* Search, Filter & Multi-Select Delete */}
        {sessionRecords.length > 0 && (
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg/65 px-5 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-mocha-muted" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Roll No or Name..."
                  aria-label="Search batch rows by name or roll number"
                  className="w-56 rounded-xl border border-border bg-paper py-1.5 pr-3 pl-8 text-xs text-mocha placeholder:text-mocha-muted/70"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter batch rows by status"
                className="rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-medium text-mocha"
              >
                <option value="all">All statuses</option>
                <option value="ai_draft">AI draft</option>
                <option value="verified">Verified</option>
                <option value="needs_review">Needs review</option>
                <option value="injection">Injection flagged</option>
                <option value="not_scored">Not scored</option>
              </select>
            </div>

            {selectedIdsList.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {subjects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const fallbackDest =
                        subjects.find((s) => s.id !== activeSubject.id)?.id ??
                        activeSubject.id;
                      setMoveDestinationSubjectId(fallbackDest);
                      setMoveTargetIds(selectedIdsList);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-champagne/75 px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Move to subject ({selectedIdsList.length})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPendingDeleteIds(selectedIdsList)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-mocha/40 bg-blush/70 px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-blush"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete selected ({selectedIdsList.length})
                </button>
              </div>
            )}
          </div>
        )}

        {sessionRecords.length === 0 ? (
          <div className="p-10 text-center sm:p-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-champagne text-mocha shadow-stationery">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <h4 className="mt-4 font-heading text-xl font-semibold text-mocha">
              No evaluations yet
            </h4>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-mocha-muted">
              Evaluate an individual student script, import a class CSV (any
              number of students), or load the 15 sample scripts for prompt
              calibration.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <Link
                to="/evaluate"
                className="btn-lift inline-flex items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2.5 text-xs font-semibold text-ivory shadow-stationery"
              >
                <FileCheck2 className="h-4 w-4" />
                Evaluate
              </Link>
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-champagne/80 px-4 py-2.5 text-xs font-semibold text-mocha hover:bg-champagne"
              >
                <Upload className="h-4 w-4" />
                Import CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  const count = loadSampleSet15();
                  showToast({
                    title: `Added ${count} sample rows`,
                    description: 'Click Run all to score the 15 sample scripts.',
                    tone: 'info',
                  });
                }}
                className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-4 py-2.5 text-xs font-semibold text-mocha hover:bg-blush/45"
              >
                <Sparkles className="h-4 w-4" />
                Load sample set (15)
              </button>
            </div>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-8 text-center text-xs text-mocha-muted">
            No student rows match the current search or status filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-bg text-[11px] font-semibold tracking-wide text-mocha-muted uppercase">
                  <th className="w-8 px-3 py-3">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAllFiltered}
                      aria-label="Select all visible rows"
                      className="h-4 w-4 rounded border-border accent-mocha"
                    />
                  </th>
                  <th className="px-3 py-3">Roll No</th>
                  <th className="px-3 py-3">Name</th>
                  <th className="px-3 py-3">Answer</th>
                  <th className="px-3 py-3 text-right">AI mark</th>
                  <th className="px-3 py-3 text-center">Teacher mark</th>
                  <th className="px-3 py-3 text-right">Difference</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Source</th>
                  <th className="px-3 py-3">Prompt version</th>
                  <th className="no-print px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRecords.map((rec) => {
                  const isExpanded = Boolean(expandedIds[rec.id]);
                  const isEditing = Boolean(editingIds[rec.id]);
                  const isReviewing = Boolean(reviewingIds[rec.id]);
                  const runtime = runtimeStates[rec.id];
                  const aiMark = rec.aiResult?.total ?? null;
                  const diff =
                    aiMark !== null && rec.teacherMark !== null
                      ? Number((aiMark - rec.teacherMark).toFixed(2))
                      : null;

                  return (
                    <Fragment key={rec.id}>
                      <tr className="transition-colors hover:bg-champagne/20">
                        <td className="px-3 py-3.5 align-top">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedIds[rec.id])}
                            onChange={(e) =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [rec.id]: e.target.checked,
                              }))
                            }
                            aria-label={`Select row ${rec.rollNo}`}
                            className="mt-0.5 h-4 w-4 rounded border-border accent-mocha"
                          />
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          {isEditing ? (
                            <input
                              type="text"
                              value={rec.rollNo}
                              onChange={(e) =>
                                updateEvaluation(rec.id, (prev) => ({
                                  ...prev,
                                  rollNo: e.target.value,
                                  studentLabel: `${e.target.value} • ${prev.studentName}`,
                                }))
                              }
                              aria-label={`Edit roll number for ${rec.id}`}
                              className="w-24 rounded-lg border border-border bg-bg px-2 py-1 text-xs font-semibold text-mocha"
                            />
                          ) : (
                            <span className="font-heading font-semibold text-mocha tabular-nums">
                              {rec.rollNo}
                            </span>
                          )}
                          {rec.tag && (
                            <span className="mt-1 block w-fit rounded-md bg-bg px-1.5 py-0.5 text-[10px] font-medium text-mocha-muted">
                              {rec.tag}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3.5 align-top text-xs font-medium text-mocha">
                          {isEditing ? (
                            <input
                              type="text"
                              value={rec.studentName}
                              onChange={(e) =>
                                updateEvaluation(rec.id, (prev) => ({
                                  ...prev,
                                  studentName: e.target.value,
                                  studentLabel: `${prev.rollNo} • ${e.target.value}`,
                                }))
                              }
                              aria-label={`Edit name for ${rec.rollNo}`}
                              className="w-28 rounded-lg border border-border bg-bg px-2 py-1 text-xs font-medium text-mocha"
                            />
                          ) : (
                            <span>{rec.studentName}</span>
                          )}
                        </td>

                        <td className="max-w-xs px-3 py-3.5 align-top">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <textarea
                                rows={3}
                                value={rec.answer}
                                onChange={(e) =>
                                  updateEvaluation(rec.id, (prev) => ({
                                    ...prev,
                                    answer: e.target.value,
                                    aiResult: null,
                                    aiTotal: null,
                                    facultyStatus: 'ai_draft',
                                    verification: null,
                                  }))
                                }
                                aria-label={`Edit answer for ${rec.rollNo}`}
                                className="w-full min-w-[200px] rounded-xl border border-border bg-bg p-2 text-xs text-mocha"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingIds((prev) => ({
                                    ...prev,
                                    [rec.id]: false,
                                  }))
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-mocha px-2.5 py-1 text-[11px] font-semibold text-ivory"
                              >
                                <Check className="h-3 w-3" />
                                Done
                              </button>
                            </div>
                          ) : (
                            <>
                              <p
                                className={`text-xs leading-relaxed text-mocha ${
                                  isExpanded
                                    ? 'whitespace-pre-wrap'
                                    : 'line-clamp-2'
                                }`}
                              >
                                {rec.answer.trim() ? (
                                  rec.answer
                                ) : (
                                  <span className="text-mocha-muted italic">
                                    (Blank answer)
                                  </span>
                                )}
                              </p>
                              {rec.answer.trim().length > 75 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedIds((prev) => ({
                                      ...prev,
                                      [rec.id]: !prev[rec.id],
                                    }))
                                  }
                                  className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-mocha hover:underline"
                                >
                                  {isExpanded ? (
                                    <>
                                      Collapse <ChevronUp className="h-3 w-3" />
                                    </>
                                  ) : (
                                    <>
                                      Expand <ChevronDown className="h-3 w-3" />
                                    </>
                                  )}
                                </button>
                              )}
                            </>
                          )}
                        </td>

                        <td className="px-3 py-3.5 text-right align-top font-semibold text-mocha tabular-nums">
                          {runtime?.phase === 'running' ||
                          runtime?.phase === 'retrying' ? (
                            <span className="inline-block h-4 w-10 animate-pulse rounded-full bg-blush/75" />
                          ) : rec.aiResult ? (
                            <div className="flex flex-col items-end gap-1">
                              <span>{rec.aiResult.total} / 5</span>
                              <ProviderBadge
                                provider={rec.provider}
                                modelUsed={rec.modelUsed}
                              />
                            </div>
                          ) : (
                            <span className="text-xs font-normal text-mocha-muted">
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3.5 text-center align-top">
                          <input
                            type="number"
                            min={0}
                            max={5}
                            step={0.5}
                            placeholder="—"
                            aria-label={`Enter teacher mark for ${rec.rollNo}`}
                            value={rec.teacherMark ?? ''}
                            onChange={(e) =>
                              updateTeacherMarkInline(rec.id, e.target.value)
                            }
                            className="w-16 rounded-xl border border-border bg-bg px-2 py-1 text-center text-xs font-semibold text-mocha placeholder:text-mocha-muted/70 tabular-nums"
                          />
                        </td>

                        <td className="px-3 py-3.5 text-right align-top text-xs font-semibold text-mocha tabular-nums">
                          {diff === null ? (
                            <span className="text-mocha-muted">—</span>
                          ) : diff === 0 ? (
                            <span>0.0</span>
                          ) : (
                            <span>{diff > 0 ? `+${diff}` : diff}</span>
                          )}
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          {runtime?.phase === 'running' ? (
                            <span className="inline-block animate-pulse rounded-full border border-border bg-champagne/80 px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                              Scoring...
                            </span>
                          ) : runtime?.phase === 'retrying' ? (
                            <span className="inline-block animate-pulse rounded-full border border-mocha/40 bg-champagne px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                              {runtime.retryNote ?? 'Retrying...'}
                            </span>
                          ) : runtime?.phase === 'error' ? (
                            <span
                              title={runtime.error}
                              className="inline-block rounded-full border border-mocha bg-blush px-2.5 py-0.5 text-[11px] font-semibold text-mocha"
                            >
                              Error
                            </span>
                          ) : !rec.aiResult ? (
                            <span className="inline-block rounded-full border border-border bg-bg px-2.5 py-0.5 text-[11px] font-medium text-mocha-muted">
                              Not scored
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {rec.facultyStatus === 'verified' ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-mocha/40 bg-champagne/80 px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                                  <ShieldCheck className="h-3 w-3" />
                                  Verified
                                </span>
                              ) : (
                                <span className="rounded-full border border-border bg-bg px-2.5 py-0.5 text-[11px] font-medium text-mocha">
                                  AI draft
                                </span>
                              )}

                              {rec.aiResult.needs_review && (
                                <span className="rounded-full border border-border bg-champagne/60 px-2 py-0.5 text-[10px] font-semibold text-mocha">
                                  Needs review
                                </span>
                              )}

                              {rec.aiResult.injection_detected && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-mocha bg-blush px-2 py-0.5 text-[10px] font-semibold text-mocha">
                                  <AlertTriangle className="h-3 w-3" />
                                  Injection flagged
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <span className="inline-block rounded-lg border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-mocha">
                            {formatSourceLabel(rec.sourceType)}
                          </span>
                        </td>

                        <td className="px-3 py-3.5 align-top text-xs font-medium text-mocha tabular-nums">
                          {rec.promptVersion === 0
                            ? 'Basic'
                            : `v${rec.promptVersion}`}
                        </td>

                        <td className="no-print px-3 py-3.5 text-right align-top">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isRunning}
                              onClick={() => void handleRerunRow(rec)}
                              aria-label={`Re-run evaluation for ${rec.rollNo}`}
                              title="Re-run AI evaluation"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-mocha hover:bg-champagne/55 disabled:opacity-40"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>

                            {rec.aiResult && (
                              <button
                                type="button"
                                disabled={isRunning}
                                onClick={() =>
                                  setReviewingIds((prev) => ({
                                    ...prev,
                                    [rec.id]: !prev[rec.id],
                                  }))
                                }
                                aria-expanded={isReviewing}
                                aria-label={`Review corrections for ${rec.rollNo}`}
                                className={`cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors disabled:opacity-40 ${
                                  isReviewing
                                    ? 'border-mocha bg-mocha text-ivory'
                                    : rec.facultyStatus === 'verified'
                                      ? 'border-border bg-champagne/75 text-mocha hover:bg-champagne'
                                      : 'border-border bg-bg text-mocha hover:bg-champagne/55'
                                }`}
                              >
                                {isReviewing
                                  ? 'Close'
                                  : rec.facultyStatus === 'verified'
                                    ? 'Edit Review'
                                    : 'Review'}
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isRunning}
                              onClick={() =>
                                setEditingIds((prev) => ({
                                  ...prev,
                                  [rec.id]: !prev[rec.id],
                                }))
                              }
                              aria-label={`Edit row ${rec.rollNo}`}
                              title="Edit student metadata or answer"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-mocha hover:bg-champagne/55 disabled:opacity-40"
                            >
                              <PencilLine className="h-3.5 w-3.5" />
                            </button>

                            {subjects.length > 1 && (
                              <button
                                type="button"
                                disabled={isRunning}
                                onClick={() => {
                                  const fallbackDest =
                                    subjects.find(
                                      (s) => s.id !== activeSubject.id,
                                    )?.id ?? activeSubject.id;
                                  setMoveDestinationSubjectId(fallbackDest);
                                  setMoveTargetIds([rec.id]);
                                }}
                                aria-label={`Move ${rec.rollNo} to another subject`}
                                title="Move to subject"
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-mocha hover:bg-champagne/55 disabled:opacity-40"
                              >
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isRunning}
                              onClick={() => setPendingDeleteIds([rec.id])}
                              aria-label={`Delete row ${rec.rollNo}`}
                              title="Delete row"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-mocha-muted hover:bg-blush/65 hover:text-mocha disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isReviewing && rec.aiResult && (
                        <tr className="no-print bg-bg/55">
                          <td colSpan={11} className="px-4 py-4">
                            <BatchRowReviewPanel
                              record={rec}
                              onApprove={handleApproveRow}
                              onUnverify={handleUnverifyRow}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Summary KPIs + Comparison Chart (Teacher-Marked Rows Only) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
          <div className="rounded-2xl border border-border bg-blush/70 p-5 shadow-stationery">
            <p className="text-xs font-semibold tracking-wide text-mocha uppercase">
              Exact Matches
            </p>
            <p className="mt-2 font-heading text-3xl font-semibold text-mocha tabular-nums">
              {summary.count === 0 ? (
                <span className="text-2xl text-mocha/80">—</span>
              ) : (
                <>
                  <CountUpNumber value={summary.exactMatchPct} suffix="%" />
                  <span className="text-base font-medium text-mocha">
                    {' '}
                    ({summary.exactMatches}/{summary.count})
                  </span>
                </>
              )}
            </p>
            <p className="mt-1 text-xs text-mocha/85">
              {summary.count === 0
                ? 'Verify or enter teacher marks to compare exact matches'
                : 'Zero difference between AI and teacher mark'}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-champagne/75 p-5 shadow-stationery">
            <p className="text-xs font-semibold tracking-wide text-mocha uppercase">
              Within ±1 Point
            </p>
            <p className="mt-2 font-heading text-3xl font-semibold text-mocha tabular-nums">
              {summary.count === 0 ? (
                <span className="text-2xl text-mocha/80">—</span>
              ) : (
                <>
                  <CountUpNumber value={summary.withinOnePct} suffix="%" />
                  <span className="text-base font-medium text-mocha">
                    {' '}
                    ({summary.withinOne}/{summary.count})
                  </span>
                </>
              )}
            </p>
            <p className="mt-1 text-xs text-mocha/85">
              {summary.count === 0
                ? 'Computed only from teacher-marked rows'
                : 'Aligned within 1-point tolerance band'}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-paper p-5 shadow-stationery">
            <p className="text-xs font-semibold tracking-wide text-mocha-muted uppercase">
              Mean Absolute Error (MAE)
            </p>
            <p className="mt-2 font-heading text-3xl font-semibold text-mocha tabular-nums">
              {summary.count === 0 ? (
                <span className="text-2xl text-mocha-muted">—</span>
              ) : (
                <>
                  <CountUpNumber value={summary.mae} decimals={2} />
                  <span className="text-base font-medium text-mocha-muted">
                    {' '}
                    pts
                  </span>
                </>
              )}
            </p>
            <p className="mt-1 text-xs text-mocha-muted">
              Mean |AI mark − Teacher mark|
            </p>
          </div>
        </div>

        {/* Comparison Chart */}
        <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-semibold text-mocha">
                Teacher vs. AI Mark Comparison
              </h3>
              <p className="text-xs text-mocha-muted">
                Score comparison across teacher-marked rows in this session
              </p>
            </div>
            <div className="flex items-center gap-2">
              {latestProvider && <ProviderBadge provider={latestProvider} />}
              <span className="rounded-full border border-border bg-bg px-3 py-1 text-xs font-semibold text-mocha">
                {promptMode === 'optimized' ? 'Optimized' : 'Basic'}
              </span>
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            {chartData.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-bg p-6 text-center text-sm text-mocha-muted">
                <p>
                  Verify answers or enter teacher marks to compare AI vs.
                  teacher scores.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="#EBD5D0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="id"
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
                      borderRadius: '16px',
                      color: '#5A3E36',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', color: '#5A3E36' }}
                    formatter={(value) => (
                      <span className="font-medium text-mocha">{value}</span>
                    )}
                  />
                  <Bar
                    dataKey="Teacher"
                    fill="#F0DD9D"
                    stroke="#5A3E36"
                    strokeWidth={1}
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={!prefersReducedMotion}
                  />
                  <Bar
                    dataKey="AI"
                    fill="#F4C3C4"
                    stroke="#5A3E36"
                    strokeWidth={1}
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={!prefersReducedMotion}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Teacher-vs-AI Agreement Matrix */}
      <AgreementMatrix pairs={comparedPairs} />

      {/* Run History Comparison */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-mocha" />
            <div>
              <h3 className="font-heading text-lg font-semibold text-mocha">
                Run History Comparison (Teacher-Marked Runs)
              </h3>
              <p className="text-xs text-mocha-muted">
                Compare calibration metrics across Basic Prompt, Optimized v1,
                and Prompt Lab versions
              </p>
            </div>
          </div>

          {batchRuns.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearBatchRuns();
                showToast({ title: 'Run history cleared', tone: 'info' });
              }}
              className="no-print cursor-pointer rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-medium text-mocha hover:bg-blush/45"
            >
              Clear History
            </button>
          )}
        </div>

        {batchRuns.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-border bg-bg p-6 text-center text-sm text-mocha-muted">
            No teacher-marked batch runs recorded yet. Score rows with teacher
            marks to record comparison runs.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-bg text-[11px] font-semibold tracking-wide text-mocha-muted uppercase">
                  <th className="px-4 py-2.5">Date &amp; Time</th>
                  <th className="px-4 py-2.5">Prompt</th>
                  <th className="px-4 py-2.5">Change Note</th>
                  <th className="px-3 py-2.5">Provider</th>
                  <th className="px-3 py-2.5 text-right">Marked</th>
                  <th className="px-3 py-2.5 text-right">Exact %</th>
                  <th className="px-3 py-2.5 text-right">Within ±1 %</th>
                  <th className="px-3 py-2.5 text-right">MAE</th>
                  <th className="px-3 py-2.5 text-right">Injections</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {batchRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-champagne/20">
                    <td className="px-4 py-3 text-mocha-muted tabular-nums">
                      {new Date(run.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-semibold text-mocha">
                      {run.promptLabel}
                    </td>
                    <td className="min-w-[180px] max-w-xs px-4 py-3 text-mocha-muted">
                      {run.changeNote}
                    </td>
                    <td className="px-3 py-3">
                      <ProviderBadge provider={run.provider} />
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {run.comparedCount}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-mocha tabular-nums">
                      {run.exactMatchPct !== null ? `${run.exactMatchPct}%` : '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-mocha tabular-nums">
                      {run.withinOnePct !== null ? `${run.withinOnePct}%` : '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-mocha tabular-nums">
                      {run.mae !== null ? run.mae : '—'}
                    </td>
                    <td className="px-3 py-3 text-right text-mocha tabular-nums">
                      {run.injectionsCaught}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Permanent Saved Records & Archival Exports */}
      <SavedRecordsSection
        onOpenRecordsPdf={() => setRecordsPdfModalOpen(true)}
        onDownloadCsvExcel={() => handleDownloadCsv(evaluations)}
        onImportCsv={() => csvInputRef.current?.click()}
      />

      <RecordsPdfOptionsModal
        open={recordsPdfModalOpen}
        onClose={() => setRecordsPdfModalOpen(false)}
        sessions={sessions}
        activeSessionId={activeSession.id}
        activeSubjectId={activeSubject.id}
      />

      {/* Move to Subject Modal */}
      {moveTargetIds && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Move records to subject"
          className="fixed inset-0 z-50 flex items-center justify-center bg-mocha/35 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-border bg-paper p-6 shadow-stationery-lg">
            <h4 className="font-heading text-lg font-semibold text-mocha">
              Move {moveTargetIds.length} record
              {moveTargetIds.length === 1 ? '' : 's'} to subject
            </h4>
            <div>
              <label
                htmlFor="move-destination-subject"
                className="block text-xs font-semibold text-mocha-muted uppercase"
              >
                Target Subject
              </label>
              <select
                id="move-destination-subject"
                value={moveDestinationSubjectId}
                onChange={(e) => setMoveDestinationSubjectId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs font-semibold text-mocha"
              >
                {subjects
                  .filter((s) => s.id !== activeSubject.id && !s.archived)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.code ? ` (${s.code})` : ''}
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveTargetIds(null)}
                className="cursor-pointer rounded-2xl border border-border bg-bg px-4 py-2 text-xs font-semibold text-mocha"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!moveDestinationSubjectId}
                onClick={() => {
                  const moved = moveEvaluationsToSubject(
                    moveTargetIds,
                    moveDestinationSubjectId,
                  );
                  const destName =
                    subjects.find((s) => s.id === moveDestinationSubjectId)
                      ?.name ?? 'target subject';
                  setMoveTargetIds(null);
                  setSelectedIds({});
                  showToast({
                    title: `Moved ${moved} record${moved === 1 ? '' : 's'} to "${destName}"`,
                    tone: 'success',
                  });
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory shadow-stationery disabled:opacity-45"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
                Move Records
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (Single or Multi-Select) */}
      {pendingDeleteIds && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete student records"
          className="fixed inset-0 z-50 flex items-center justify-center bg-mocha/35 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-border bg-paper p-6 shadow-stationery-lg">
            <h4 className="font-heading text-lg font-semibold text-mocha">
              Delete {pendingDeleteIds.length} record
              {pendingDeleteIds.length === 1 ? '' : 's'}?
            </h4>
            <p className="text-xs leading-relaxed text-mocha-muted">
              This permanently removes the selected evaluation
              {pendingDeleteIds.length === 1 ? '' : 's'} from your saved
              browser store.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteIds(null)}
                className="cursor-pointer rounded-2xl border border-border bg-bg px-4 py-2 text-xs font-semibold text-mocha"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteRows}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory shadow-stationery"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
}
