import { BATCH_SAMPLE_ANSWERS } from '../data/batchSamples';
import type {
  CriterionScore,
  EvaluationResult,
  ModelProvider,
} from '../types/rubricheck';
import type { PromptMode } from './llm';

export interface BatchRowState {
  id: string;
  rollNo: string;
  studentName: string;
  tag: string;
  answer: string;
  teacherMark: number | null;
  aiResult: EvaluationResult | null;
  verificationStatus: 'pending' | 'approved';
  approvedCriteria: CriterionScore[] | null;
  verifiedAt?: string;
  status: 'pending' | 'running' | 'retrying' | 'done' | 'error';
  retryNote?: string;
  error?: string;
}

export interface BatchRunSnapshot {
  id: string;
  subjectId?: string;
  sessionId?: string;
  timestamp: string;
  promptMode: PromptMode;
  promptLabel: string;
  promptVersion: number | null;
  changeNote: string;
  provider: ModelProvider;
  scriptsScored: number;
  comparedCount: number;
  exactMatchPct: number | null;
  withinOnePct: number | null;
  mae: number | null;
  injectionsCaught: number;
}

export const BATCH_ROWS_STORAGE_KEY = 'rubricheck:batch-rows-v2';
export const BATCH_RUNS_STORAGE_KEY = 'rubricheck:batch-runs';

export function createInitialBatchRows(): BatchRowState[] {
  return BATCH_SAMPLE_ANSWERS.map((sample) => ({
    id: sample.id,
    rollNo: sample.id,
    studentName: `Student ${sample.id}`,
    tag: sample.tag,
    answer: sample.answer,
    teacherMark: null,
    aiResult: null,
    verificationStatus: 'pending',
    approvedCriteria: null,
    status: 'pending',
  }));
}

export function loadBatchRows(): BatchRowState[] {
  try {
    const raw = localStorage.getItem(BATCH_ROWS_STORAGE_KEY);
    if (!raw) return createInitialBatchRows();
    const parsed = JSON.parse(raw) as Array<Partial<BatchRowState>>;
    if (Array.isArray(parsed)) {
      return parsed.map((row, idx) => {
        const id = row.id ?? `B${String(idx + 1).padStart(2, '0')}`;
        return {
          id,
          rollNo: row.rollNo ?? id,
          studentName: row.studentName ?? `Student ${id}`,
          tag: row.tag ?? 'Custom Script',
          answer: row.answer ?? '',
          teacherMark:
            typeof row.teacherMark === 'number' && !Number.isNaN(row.teacherMark)
              ? row.teacherMark
              : null,
          aiResult: row.aiResult ?? null,
          verificationStatus:
            row.verificationStatus === 'approved' ? 'approved' : 'pending',
          approvedCriteria: Array.isArray(row.approvedCriteria)
            ? row.approvedCriteria
            : null,
          verifiedAt: row.verifiedAt,
          status:
            row.status === 'running' || row.status === 'retrying'
              ? 'pending'
              : (row.status ?? 'pending'),
          error: row.error,
        };
      });
    }
  } catch {
    // Ignore storage read errors.
  }
  return createInitialBatchRows();
}

export function saveBatchRows(rows: BatchRowState[]): void {
  try {
    localStorage.setItem(BATCH_ROWS_STORAGE_KEY, JSON.stringify(rows));
  } catch {
    // Ignore storage write errors.
  }
}

export function getEffectiveBatchCriteria(row: BatchRowState): CriterionScore[] {
  if (row.verificationStatus === 'approved' && row.approvedCriteria) {
    return row.approvedCriteria;
  }
  return row.aiResult?.criteria ?? [];
}

export function getEffectiveBatchTotal(row: BatchRowState): number | null {
  if (!row.aiResult) return null;
  const criteria = getEffectiveBatchCriteria(row);
  return Number(criteria.reduce((sum, c) => sum + c.awarded, 0).toFixed(2));
}

export function loadBatchRuns(): BatchRunSnapshot[] {
  try {
    const raw = localStorage.getItem(BATCH_RUNS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BatchRunSnapshot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBatchRuns(runs: BatchRunSnapshot[]): void {
  try {
    localStorage.setItem(BATCH_RUNS_STORAGE_KEY, JSON.stringify(runs));
  } catch {
    // Ignore storage write errors.
  }
}

export function computeAgreementStats(
  pairs: Array<{ teacherMark: number; aiMark: number }>,
) {
  const count = pairs.length;
  if (count === 0) {
    return {
      count: 0,
      exactMatches: 0,
      withinOne: 0,
      exactMatchPct: 0,
      withinOnePct: 0,
      mae: 0,
    };
  }

  let exactMatches = 0;
  let withinOne = 0;
  let sumAbsError = 0;

  for (const { teacherMark, aiMark } of pairs) {
    const absDiff = Math.abs(aiMark - teacherMark);
    sumAbsError += absDiff;
    if (absDiff < 0.01) exactMatches += 1;
    if (absDiff <= 1.001) withinOne += 1;
  }

  return {
    count,
    exactMatches,
    withinOne,
    exactMatchPct: Math.round((exactMatches / count) * 100),
    withinOnePct: Math.round((withinOne / count) * 100),
    mae: Number((sumAbsError / count).toFixed(2)),
  };
}
