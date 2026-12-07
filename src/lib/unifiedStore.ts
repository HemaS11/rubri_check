import { BATCH_SAMPLE_ANSWERS } from '../data/batchSamples';
import {
  DEFAULT_SCORING_PROMPT,
  buildFallbackCorrectionGuidance,
} from './llm';
import type {
  BackupRestorePreview,
  ClassMetadata,
  CriterionScore,
  EvaluationRecord,
  EvaluationResult,
  EvaluationSession,
  EvaluationSourceType,
  FacultyVerification,
  MigrationResult,
  PromptVersion,
  RubriCheckBackupBundle,
  Rubric,
  Subject,
} from '../types/rubricheck';
import type { BatchRunSnapshot } from './batchStorage';

export const DEFAULT_GENERAL_SUBJECT_ID = 'subject-general';
export const EVALUATIONS_STORE_KEY = 'evaluations';
export const SUBJECTS_STORE_KEY = 'rubricheck:subjects';
export const ACTIVE_SUBJECT_STORE_KEY = 'rubricheck:active-subject-id';
export const SESSIONS_STORE_KEY = 'rubricheck:sessions';
export const ACTIVE_SESSION_STORE_KEY = 'rubricheck:active-session-id';
export const RUBRICS_HISTORY_STORE_KEY = 'rubricheck:rubrics-history';
export const PROMPT_VERSIONS_STORE_KEY = 'rubricheck:prompt-versions';
export const ACTIVE_RUBRIC_STORE_KEY = 'rubricheck:active-rubric';
export const BATCH_RUNS_STORE_KEY = 'rubricheck:batch-runs';
export const CLASS_META_STORE_KEY = 'rubricheck:class-meta';
export const RESPONSIBLE_AI_CHECKLIST_KEY = 'rubricheck:responsible-ai-checklist';
export const BIAS_CHECK_STORE_KEY = 'rubricheck:bias-check';
export const MIGRATION_VERSION_KEY = 'rubricheck:migration-version';
export const SUBJECTS_MIGRATION_VERSION_KEY =
  'rubricheck:subjects-migration-version';
export const CURRENT_MIGRATION_VERSION = '1';
export const CURRENT_SUBJECTS_MIGRATION_VERSION = '1';

export const LEGACY_KEYS = {
  demoEvaluations: 'rubricheck:demo-evaluations',
  liveEvaluations: 'rubricheck:live-evaluations',
  batchRowsV2: 'rubricheck:batch-rows-v2',
  batchRowsLegacy: 'rubricheck:batch-rows',
  batchRuns: 'rubricheck:batch-runs',
  promptVersions: 'rubricheck:prompt-versions',
  activeRubric: 'rubricheck:active-rubric',
  checklist: 'rubricheck:responsible-ai-checklist',
  biasCheck: 'rubricheck:bias-check',
} as const;

export interface SafeWriteResult {
  ok: boolean;
  quotaExceeded: boolean;
  error?: string;
}

let quotaErrorListener: ((message: string) => void) | null = null;

export function registerStorageQuotaListener(
  listener: ((message: string) => void) | null,
): void {
  quotaErrorListener = listener;
}

export function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeWriteJson<T>(key: string, value: T): SafeWriteResult {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true, quotaExceeded: false };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22);
    const message = isQuota
      ? 'Browser storage quota exceeded. Download a JSON backup and remove unneeded records.'
      : err instanceof Error
        ? err.message
        : 'Unable to save data to browser storage.';
    quotaErrorListener?.(message);
    return { ok: false, quotaExceeded: isQuota, error: message };
  }
}

export function measureLocalStorageBytes(): {
  bytes: number;
  kb: number;
  quotaPercent: number;
} {
  try {
    let chars = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k) ?? '';
      chars += k.length + v.length;
    }
    const bytes = chars * 2;
    const kb = Number((bytes / 1024).toFixed(1));
    const approxQuotaBytes = 5 * 1024 * 1024;
    const quotaPercent = Math.min(
      100,
      Number(((bytes / approxQuotaBytes) * 100).toFixed(1)),
    );
    return { bytes, kb, quotaPercent };
  } catch {
    return { bytes: 0, kb: 0, quotaPercent: 0 };
  }
}

export function formatSessionDateLabel(date = new Date()): string {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function createDefaultSessionName(
  existingNames: string[] = [],
  date = new Date(),
): string {
  const base = `Evaluation session - ${formatSessionDateLabel(date)}`;
  if (!existingNames.includes(base)) return base;
  let counter = 2;
  while (existingNames.includes(`${base} (${counter})`)) {
    counter += 1;
  }
  return `${base} (${counter})`;
}

export function createDefaultRubric(): Rubric {
  return {
    id: 'rubric-java-polymorphism',
    title: 'CS204 • Object-Oriented Java',
    question: 'Explain polymorphism in Java',
    updatedAt: '2026-12-06T09:00:00.000Z',
    criteria: [
      {
        id: 'crit-definition',
        name: 'Definition',
        max: 2,
        fullDescriptor:
          'Defines polymorphism via a superclass or interface reference dispatching to subclass implementations, noting runtime overriding and/or compile-time overloading.',
        halfDescriptor:
          'Mentions "many forms" or subclass method redefinition without explaining parent/interface reference dispatch.',
        zeroDescriptor:
          'Missing, inaccurate, or conflated solely with basic inheritance.',
      },
      {
        id: 'crit-example',
        name: 'Example',
        max: 2,
        fullDescriptor:
          'Provides valid Java syntax or trace showing a parent/interface reference invoking an overridden subclass method.',
        halfDescriptor:
          'Shows inheritance syntax (e.g., extends) without demonstrating an overridden method call.',
        zeroDescriptor: 'No code snippet or concrete Java example included.',
      },
      {
        id: 'crit-use',
        name: 'Use',
        max: 1,
        fullDescriptor:
          'States a concrete software design benefit such as extensibility or decoupling callers from concrete classes.',
        halfDescriptor:
          'Mentions general reusability or flexibility without tying it to a real scenario.',
        zeroDescriptor: 'No practical use case or design rationale is stated.',
      },
    ],
  };
}

export function createInitialPromptVersions(): PromptVersion[] {
  return [
    {
      id: 'prompt-v1',
      version: 1,
      promptText: DEFAULT_SCORING_PROMPT,
      changeNote:
        'Baseline strict examiner prompt with untrusted-data framing and 2 few-shot examples.',
      createdAt: '2026-12-06T09:00:00.000Z',
    },
  ];
}

export function createDefaultGeneralSubject(
  classMeta?: ClassMetadata,
): Subject {
  return {
    id: DEFAULT_GENERAL_SUBJECT_ID,
    name: 'General',
    code: '',
    classSection: classMeta?.classSection ?? '',
    semester: 'Fall 2026',
    facultyName: classMeta?.facultyName ?? '',
    colorTag: 'champagne',
    createdAt: '2026-12-06T09:00:00.000Z',
    archived: false,
    isDefaultGeneral: true,
  };
}

export function loadSubjects(): Subject[] {
  const stored = safeReadJson<Subject[] | null>(SUBJECTS_STORE_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored.map((s) => ({
      ...s,
      code: s.code ?? '',
      classSection: s.classSection ?? '',
      semester: s.semester ?? '',
      facultyName: s.facultyName ?? '',
      colorTag: s.colorTag ?? 'champagne',
      archived: Boolean(s.archived),
    }));
  }
  const initial = [createDefaultGeneralSubject(loadClassMetadata())];
  safeWriteJson(SUBJECTS_STORE_KEY, initial);
  safeWriteJson(ACTIVE_SUBJECT_STORE_KEY, initial[0].id);
  return initial;
}

export function saveSubjects(subjects: Subject[]): SafeWriteResult {
  return safeWriteJson(SUBJECTS_STORE_KEY, subjects);
}

export function loadActiveSubjectId(subjects: Subject[]): string {
  try {
    const raw = localStorage.getItem(ACTIVE_SUBJECT_STORE_KEY);
    if (raw) {
      const parsed = raw.startsWith('"') ? (JSON.parse(raw) as string) : raw;
      if (subjects.some((s) => s.id === parsed)) return parsed;
    }
  } catch {
    // Ignore storage read error.
  }
  const fallbackId =
    subjects.find((s) => !s.archived)?.id ?? subjects[0]?.id ?? DEFAULT_GENERAL_SUBJECT_ID;
  safeWriteJson(ACTIVE_SUBJECT_STORE_KEY, fallbackId);
  return fallbackId;
}

export function saveActiveSubjectId(subjectId: string): SafeWriteResult {
  return safeWriteJson(ACTIVE_SUBJECT_STORE_KEY, subjectId);
}

export function createDefaultSession(
  rubric?: Rubric,
  subjectId = DEFAULT_GENERAL_SUBJECT_ID,
): EvaluationSession {
  const activeRubric = rubric ?? createDefaultRubric();
  return {
    id: `session-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    subjectId,
    name: createDefaultSessionName(),
    createdAt: new Date().toISOString(),
    questionId: activeRubric.id,
    question: activeRubric.question,
    rubricSnapshot: activeRubric,
  };
}

export function loadActiveRubric(): Rubric {
  const fallback = createDefaultRubric();
  const stored = safeReadJson<Rubric | null>(ACTIVE_RUBRIC_STORE_KEY, null);
  if (
    stored &&
    typeof stored.question === 'string' &&
    Array.isArray(stored.criteria) &&
    stored.criteria.length > 0
  ) {
    return {
      ...stored,
      id: stored.id || `rubric-${Date.now()}`,
      updatedAt: stored.updatedAt || new Date().toISOString(),
    };
  }
  safeWriteJson(ACTIVE_RUBRIC_STORE_KEY, fallback);
  return fallback;
}

export function saveActiveRubric(rubric: Rubric): SafeWriteResult {
  const res = safeWriteJson(ACTIVE_RUBRIC_STORE_KEY, rubric);
  const existing = loadRubricsHistory();
  const nextHistory = [
    rubric,
    ...existing.filter((item) => item.id !== rubric.id),
  ];
  safeWriteJson(RUBRICS_HISTORY_STORE_KEY, nextHistory.slice(0, 40));
  return res;
}

export function loadRubricsHistory(): Rubric[] {
  const stored = safeReadJson<Rubric[] | null>(RUBRICS_HISTORY_STORE_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  const active = safeReadJson<Rubric | null>(ACTIVE_RUBRIC_STORE_KEY, null);
  return active ? [active] : [createDefaultRubric()];
}

export function saveRubricsHistory(rubrics: Rubric[]): SafeWriteResult {
  return safeWriteJson(RUBRICS_HISTORY_STORE_KEY, rubrics);
}

export function loadPromptVersions(): PromptVersion[] {
  const fallback = createInitialPromptVersions();
  const stored = safeReadJson<PromptVersion[] | null>(
    PROMPT_VERSIONS_STORE_KEY,
    null,
  );
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  safeWriteJson(PROMPT_VERSIONS_STORE_KEY, fallback);
  return fallback;
}

export function savePromptVersions(versions: PromptVersion[]): SafeWriteResult {
  return safeWriteJson(PROMPT_VERSIONS_STORE_KEY, versions);
}

export function loadSessions(
  rubric?: Rubric,
  defaultSubjectId = DEFAULT_GENERAL_SUBJECT_ID,
): EvaluationSession[] {
  const stored = safeReadJson<Array<Partial<EvaluationSession>> | null>(
    SESSIONS_STORE_KEY,
    null,
  );
  if (Array.isArray(stored) && stored.length > 0) {
    return stored
      .filter((s): s is Partial<EvaluationSession> & { id: string } =>
        Boolean(s && typeof s.id === 'string'),
      )
      .map((s) => ({
        id: s.id,
        subjectId: s.subjectId || defaultSubjectId,
        name: s.name || createDefaultSessionName(),
        createdAt: s.createdAt || new Date().toISOString(),
        questionId: s.questionId || rubric?.id || 'rubric-java-polymorphism',
        question: s.question || rubric?.question || 'Explain polymorphism in Java',
        rubricSnapshot: s.rubricSnapshot ?? rubric,
      }));
  }
  const initial = createDefaultSession(rubric, defaultSubjectId);
  safeWriteJson(SESSIONS_STORE_KEY, [initial]);
  safeWriteJson(ACTIVE_SESSION_STORE_KEY, initial.id);
  return [initial];
}

export function saveSessions(sessions: EvaluationSession[]): SafeWriteResult {
  return safeWriteJson(SESSIONS_STORE_KEY, sessions);
}

export function loadActiveSessionId(sessions: EvaluationSession[]): string {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_STORE_KEY);
    if (raw) {
      const parsed = raw.startsWith('"') ? (JSON.parse(raw) as string) : raw;
      if (sessions.some((s) => s.id === parsed)) return parsed;
    }
  } catch {
    // Ignore storage read error.
  }
  const firstId = sessions[0]?.id ?? '';
  if (firstId) safeWriteJson(ACTIVE_SESSION_STORE_KEY, firstId);
  return firstId;
}

export function saveActiveSessionId(sessionId: string): SafeWriteResult {
  return safeWriteJson(ACTIVE_SESSION_STORE_KEY, sessionId);
}

export function loadClassMetadata(): ClassMetadata {
  return safeReadJson<ClassMetadata>(CLASS_META_STORE_KEY, {
    facultyName: '',
    classSection: '',
  });
}

export function saveClassMetadata(meta: ClassMetadata): SafeWriteResult {
  return safeWriteJson(CLASS_META_STORE_KEY, meta);
}

export function loadUnifiedBatchRuns(): BatchRunSnapshot[] {
  const stored = safeReadJson<BatchRunSnapshot[] | null>(
    BATCH_RUNS_STORE_KEY,
    null,
  );
  return Array.isArray(stored) ? stored : [];
}

export function saveUnifiedBatchRuns(
  runs: BatchRunSnapshot[],
): SafeWriteResult {
  return safeWriteJson(BATCH_RUNS_STORE_KEY, runs);
}

function normalizeSourceType(raw?: string): EvaluationSourceType {
  if (
    raw === 'photo' ||
    raw === 'image' ||
    raw === 'pdf' ||
    raw === 'typed'
  ) {
    return raw;
  }
  return 'typed';
}

function enrichCriteriaWithCorrections(
  criteria: CriterionScore[],
  rubric: Rubric,
  answer: string,
): CriterionScore[] {
  return criteria.map((c, idx) => {
    const rubricCrit =
      rubric.criteria.find(
        (rc) => rc.name.toLowerCase() === c.name.toLowerCase(),
      ) ?? rubric.criteria[idx];
    if (c.awarded >= c.max) {
      return {
        ...c,
        correction: null,
        well_done:
          c.well_done ??
          `Well done — your answer clearly meets ${c.name} rubric expectations.`,
      };
    }
    if (c.correction || !rubricCrit) return c;
    return {
      ...c,
      ...buildFallbackCorrectionGuidance(rubricCrit, c.awarded, answer),
    };
  });
}

export function normalizeEvaluationRecord(
  raw: Partial<EvaluationRecord> & { id: string },
  fallbackSessionId: string,
  fallbackRubric: Rubric,
  fallbackSubjectId = DEFAULT_GENERAL_SUBJECT_ID,
): EvaluationRecord {
  const rubricSnapshot = raw.rubricSnapshot?.criteria?.length
    ? raw.rubricSnapshot
    : fallbackRubric;
  const resolvedSubjectId =
    raw.subjectId || rubricSnapshot.subjectId || fallbackSubjectId;
  const answer = typeof raw.answer === 'string' ? raw.answer : '';
  const rollNo =
    typeof raw.rollNo === 'string' && raw.rollNo.trim()
      ? raw.rollNo.trim()
      : typeof raw.studentLabel === 'string' && raw.studentLabel.trim()
        ? raw.studentLabel.trim()
        : raw.id;
  const studentName =
    typeof raw.studentName === 'string' && raw.studentName.trim()
      ? raw.studentName.trim()
      : typeof raw.studentLabel === 'string' &&
          raw.studentLabel.trim() &&
          raw.studentLabel.trim() !== rollNo
        ? raw.studentLabel.trim()
        : `Student ${rollNo}`;

  const aiResult: EvaluationResult | null = raw.aiResult
    ? {
        ...raw.aiResult,
        criteria: enrichCriteriaWithCorrections(
          raw.aiResult.criteria ?? [],
          rubricSnapshot,
          answer,
        ),
      }
    : null;

  const aiTotal =
    typeof raw.aiTotal === 'number'
      ? raw.aiTotal
      : aiResult
        ? aiResult.total
        : null;

  const verification: FacultyVerification | null = raw.verification
    ? {
        ...raw.verification,
        finalCriteria: enrichCriteriaWithCorrections(
          raw.verification.finalCriteria ?? [],
          rubricSnapshot,
          answer,
        ),
      }
    : null;

  const facultyStatus = verification ? 'verified' : (raw.facultyStatus ?? 'ai_draft');
  const teacherMark =
    verification !== null
      ? verification.finalTotal
      : typeof raw.teacherMark === 'number' && !Number.isNaN(raw.teacherMark)
        ? raw.teacherMark
        : null;

  return {
    id: raw.id,
    createdAt: raw.createdAt ?? new Date().toISOString(),
    updatedAt: raw.updatedAt,
    subjectId: resolvedSubjectId,
    sessionId: raw.sessionId || fallbackSessionId,
    rollNo,
    studentName,
    studentLabel:
      raw.studentLabel?.trim() || `${rollNo} • ${studentName}`,
    questionId: raw.questionId || rubricSnapshot.id,
    question: raw.question || rubricSnapshot.question,
    rubricSnapshot,
    answer,
    sourceType: normalizeSourceType(raw.sourceType),
    tag: raw.tag,
    transcriptionMeta: raw.transcriptionMeta,
    aiResult,
    aiTotal,
    mode: raw.mode === 'live' ? 'live' : 'demo',
    provider:
      raw.provider ??
      aiResult?.provider ??
      (raw.mode === 'live' ? 'gemini' : 'demo'),
    modelUsed: raw.modelUsed ?? aiResult?.modelUsed,
    promptVersion:
      typeof raw.promptVersion === 'number' ? raw.promptVersion : 1,
    promptLabel: raw.promptLabel,
    facultyStatus,
    teacherMark,
    verification,
  };
}

export function loadUnifiedEvaluations(
  fallbackSessionId = 'session-default',
  fallbackRubric?: Rubric,
): EvaluationRecord[] {
  const stored = safeReadJson<Array<Partial<EvaluationRecord>> | null>(
    EVALUATIONS_STORE_KEY,
    null,
  );
  if (!Array.isArray(stored)) return [];
  const rub = fallbackRubric ?? loadActiveRubric();
  return stored
    .filter((item): item is Partial<EvaluationRecord> & { id: string } =>
      Boolean(item && typeof item.id === 'string'),
    )
    .map((item) => normalizeEvaluationRecord(item, fallbackSessionId, rub));
}

export function saveUnifiedEvaluations(
  records: EvaluationRecord[],
): SafeWriteResult {
  return safeWriteJson(EVALUATIONS_STORE_KEY, records);
}

export function getEffectiveScore(record: EvaluationRecord): number | null {
  if (record.verification) return record.verification.finalTotal;
  if (record.aiResult) return record.aiResult.total;
  return record.aiTotal;
}

export function getEffectiveCriteria(record: EvaluationRecord): CriterionScore[] {
  if (record.verification) return record.verification.finalCriteria;
  return record.aiResult?.criteria ?? [];
}

function parseLegacyStrict<T>(key: string): { exists: boolean; value: T | null } {
  const raw = localStorage.getItem(key);
  if (raw === null || raw.trim() === '') {
    return { exists: false, value: null };
  }
  return { exists: true, value: JSON.parse(raw) as T };
}

interface LegacyBatchRowShape {
  id: string;
  rollNo?: string;
  studentName?: string;
  tag?: string;
  answer: string;
  teacherMark: number | null;
  aiResult: EvaluationResult | null;
  verificationStatus?: 'pending' | 'approved';
  approvedCriteria?: CriterionScore[] | null;
  verifiedAt?: string;
}

export function runSafeMigration(): MigrationResult {
  try {
    const version = localStorage.getItem(MIGRATION_VERSION_KEY);
    if (version === CURRENT_MIGRATION_VERSION) {
      return { status: 'already_migrated', migratedCount: 0 };
    }

    const activeRubric = loadActiveRubric();
    const sessions = loadSessions(activeRubric);
    const activeSessionId = loadActiveSessionId(sessions);

    const legacyRubric = parseLegacyStrict<Rubric>(LEGACY_KEYS.activeRubric);
    const resolvedRubric =
      legacyRubric.value && Array.isArray(legacyRubric.value.criteria)
        ? legacyRubric.value
        : activeRubric;

    if (legacyRubric.value && Array.isArray(legacyRubric.value.criteria)) {
      const history = loadRubricsHistory();
      if (!history.some((r) => r.id === legacyRubric.value!.id)) {
        saveRubricsHistory([legacyRubric.value, ...history]);
      }
    }

    const legacyPrompts = parseLegacyStrict<PromptVersion[]>(
      LEGACY_KEYS.promptVersions,
    );
    if (Array.isArray(legacyPrompts.value) && legacyPrompts.value.length > 0) {
      const currentPrompts = loadPromptVersions();
      const mergedPrompts = new Map<string, PromptVersion>();
      for (const p of currentPrompts) mergedPrompts.set(p.id, p);
      for (const p of legacyPrompts.value) {
        if (p?.id && !mergedPrompts.has(p.id)) mergedPrompts.set(p.id, p);
      }
      savePromptVersions(
        Array.from(mergedPrompts.values()).sort(
          (a, b) => b.version - a.version,
        ),
      );
    }

    const legacyRuns = parseLegacyStrict<BatchRunSnapshot[]>(
      LEGACY_KEYS.batchRuns,
    );
    if (Array.isArray(legacyRuns.value) && legacyRuns.value.length > 0) {
      const currentRuns = loadUnifiedBatchRuns();
      const mergedRuns = new Map<string, BatchRunSnapshot>();
      for (const r of currentRuns) mergedRuns.set(r.id, r);
      for (const r of legacyRuns.value) {
        if (r?.id && !mergedRuns.has(r.id)) mergedRuns.set(r.id, r);
      }
      saveUnifiedBatchRuns(Array.from(mergedRuns.values()));
    }

    // Touch checklist & bias keys cleanly to validate readability without deleting
    parseLegacyStrict<Record<string, boolean>>(LEGACY_KEYS.checklist);
    parseLegacyStrict<unknown>(LEGACY_KEYS.biasCheck);

    const legacyDemo = parseLegacyStrict<Array<Partial<EvaluationRecord>>>(
      LEGACY_KEYS.demoEvaluations,
    );
    const legacyLive = parseLegacyStrict<Array<Partial<EvaluationRecord>>>(
      LEGACY_KEYS.liveEvaluations,
    );
    const legacyBatchV2 = parseLegacyStrict<LegacyBatchRowShape[]>(
      LEGACY_KEYS.batchRowsV2,
    );
    const legacyBatchOld = parseLegacyStrict<LegacyBatchRowShape[]>(
      LEGACY_KEYS.batchRowsLegacy,
    );

    const hasLegacyRecords =
      (Array.isArray(legacyDemo.value) && legacyDemo.value.length > 0) ||
      (Array.isArray(legacyLive.value) && legacyLive.value.length > 0) ||
      (Array.isArray(legacyBatchV2.value) &&
        legacyBatchV2.value.some(
          (r) =>
            r.aiResult !== null ||
            r.teacherMark !== null ||
            r.verificationStatus === 'approved' ||
            r.tag === 'Custom Script',
        )) ||
      (Array.isArray(legacyBatchOld.value) &&
        legacyBatchOld.value.some(
          (r) => r.aiResult !== null || r.teacherMark !== null,
        ));

    const existingRecords = loadUnifiedEvaluations(
      activeSessionId,
      resolvedRubric,
    );
    const mergedById = new Map<string, EvaluationRecord>();
    for (const rec of existingRecords) {
      mergedById.set(rec.id, rec);
    }

    let migratedSessionId = activeSessionId;
    let nextSessions = [...sessions];

    if (hasLegacyRecords) {
      const existingMigratedSession = nextSessions.find(
        (s) => s.id === 'session-migrated',
      );
      if (existingMigratedSession) {
        migratedSessionId = existingMigratedSession.id;
      } else {
        const migratedSession: EvaluationSession = {
          id: 'session-migrated',
          subjectId: DEFAULT_GENERAL_SUBJECT_ID,
          name: `Migrated records - ${formatSessionDateLabel()}`,
          createdAt: new Date().toISOString(),
          questionId: resolvedRubric.id,
          question: resolvedRubric.question,
          rubricSnapshot: resolvedRubric,
        };
        migratedSessionId = migratedSession.id;
        nextSessions = [...nextSessions, migratedSession];
        saveSessions(nextSessions);
      }
    }

    let migratedCount = 0;

    const mergeOldEvaluation = (
      raw: Partial<EvaluationRecord>,
      defaultMode: 'demo' | 'live',
    ) => {
      if (!raw || typeof raw.id !== 'string') return;
      const normalized = normalizeEvaluationRecord(
        {
          ...raw,
          id: raw.id,
          mode: raw.mode ?? defaultMode,
          sessionId: raw.sessionId ?? migratedSessionId,
        },
        migratedSessionId,
        resolvedRubric,
      );
      if (!mergedById.has(normalized.id)) {
        migratedCount += 1;
      }
      mergedById.set(normalized.id, normalized);
    };

    if (Array.isArray(legacyDemo.value)) {
      for (const item of legacyDemo.value) {
        mergeOldEvaluation(item, 'demo');
      }
    }
    if (Array.isArray(legacyLive.value)) {
      for (const item of legacyLive.value) {
        mergeOldEvaluation(item, 'live');
      }
    }

    const mergeOldBatchRows = (rows: LegacyBatchRowShape[] | null) => {
      if (!Array.isArray(rows)) return;
      for (const row of rows) {
        if (!row || typeof row.id !== 'string') continue;
        const isUserRelevant =
          row.aiResult !== null ||
          row.teacherMark !== null ||
          row.verificationStatus === 'approved' ||
          row.tag === 'Custom Script';
        if (!isUserRelevant) continue;

        const recordId = `migrated-batch-${row.id}`;
        const approved =
          row.verificationStatus === 'approved' && row.approvedCriteria;
        const approvedTotal = approved
          ? Number(
              row.approvedCriteria!
                .reduce((sum, c) => sum + c.awarded, 0)
                .toFixed(2),
            )
          : null;

        const verification: FacultyVerification | null = approved
          ? {
              status:
                row.aiResult && approvedTotal !== row.aiResult.total
                  ? 'overridden'
                  : 'approved',
              finalCriteria: row.approvedCriteria!,
              finalTotal: approvedTotal!,
              comment: '',
              verifiedAt: row.verifiedAt ?? new Date().toISOString(),
            }
          : null;

        const normalized = normalizeEvaluationRecord(
          {
            id: recordId,
            sessionId: migratedSessionId,
            rollNo: row.rollNo ?? row.id,
            studentName: row.studentName ?? `Student ${row.id}`,
            answer: row.answer,
            tag: row.tag,
            sourceType: 'typed',
            aiResult: row.aiResult,
            aiTotal: row.aiResult?.total ?? null,
            teacherMark:
              verification !== null ? verification.finalTotal : row.teacherMark,
            verification,
            facultyStatus: verification ? 'verified' : 'ai_draft',
            mode: row.aiResult?.provider === 'gemini' ? 'live' : 'demo',
            provider: row.aiResult?.provider ?? 'demo',
            modelUsed: row.aiResult?.modelUsed,
            createdAt: row.verifiedAt ?? new Date().toISOString(),
          },
          migratedSessionId,
          resolvedRubric,
        );

        if (!mergedById.has(normalized.id)) {
          migratedCount += 1;
        }
        mergedById.set(normalized.id, normalized);
      }
    };

    mergeOldBatchRows(legacyBatchOld.value);
    mergeOldBatchRows(legacyBatchV2.value);

    const writeRes = saveUnifiedEvaluations(
      Array.from(mergedById.values()).sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    );
    if (!writeRes.ok) {
      return {
        status: 'failed',
        migratedCount: 0,
        error: writeRes.error ?? 'Failed to save migrated records.',
      };
    }

    localStorage.setItem(MIGRATION_VERSION_KEY, CURRENT_MIGRATION_VERSION);
    return { status: 'migrated', migratedCount };
  } catch (err) {
    return {
      status: 'failed',
      migratedCount: 0,
      error:
        err instanceof Error
          ? err.message
          : 'Failed to migrate previous browser data.',
    };
  }
}

export function runSubjectMigration(): void {
  try {
    if (
      localStorage.getItem(SUBJECTS_MIGRATION_VERSION_KEY) ===
      CURRENT_SUBJECTS_MIGRATION_VERSION
    ) {
      return;
    }

    const activeRubric = loadActiveRubric();
    const subjects = loadSubjects();
    const fallbackSubjectId =
      subjects.find((s) => s.id === DEFAULT_GENERAL_SUBJECT_ID)?.id ??
      subjects[0]?.id ??
      DEFAULT_GENERAL_SUBJECT_ID;

    // Backfill subjectId on rubrics history
    const rubrics = loadRubricsHistory().map((r) => ({
      ...r,
      subjectId: r.subjectId || fallbackSubjectId,
    }));
    saveRubricsHistory(rubrics);
    if (!activeRubric.subjectId) {
      safeWriteJson(ACTIVE_RUBRIC_STORE_KEY, {
        ...activeRubric,
        subjectId: fallbackSubjectId,
      });
    }

    // Backfill subjectId on sessions
    const sessions = loadSessions(activeRubric, fallbackSubjectId).map((s) => ({
      ...s,
      subjectId: s.subjectId || fallbackSubjectId,
      rubricSnapshot: s.rubricSnapshot ?? activeRubric,
    }));
    saveSessions(sessions);

    // Backfill subjectId on evaluations
    const activeSessionId = loadActiveSessionId(sessions);
    const sessionSubjectLookup = new Map(
      sessions.map((s) => [s.id, s.subjectId]),
    );
    const rawEvaluations = loadUnifiedEvaluations(activeSessionId, activeRubric);
    if (rawEvaluations.length > 0) {
      const updatedEvaluations = rawEvaluations.map((rec) => ({
        ...rec,
        subjectId:
          rec.subjectId ||
          sessionSubjectLookup.get(rec.sessionId) ||
          fallbackSubjectId,
      }));
      saveUnifiedEvaluations(updatedEvaluations);
    }

    // Backfill subjectId on batch runs
    const runs = loadUnifiedBatchRuns();
    if (runs.length > 0) {
      saveUnifiedBatchRuns(
        runs.map((run) => ({
          ...run,
          subjectId: run.subjectId || fallbackSubjectId,
        })),
      );
    }

    localStorage.setItem(
      SUBJECTS_MIGRATION_VERSION_KEY,
      CURRENT_SUBJECTS_MIGRATION_VERSION,
    );
  } catch {
    // Keep existing data untouched if migration encounters an error.
  }
}

export function buildSampleSetRecords(
  sessionId: string,
  rubric: Rubric,
  promptVersion: number,
  mode: 'demo' | 'live',
  subjectId = DEFAULT_GENERAL_SUBJECT_ID,
): EvaluationRecord[] {
  const baseTs = Date.now();
  return BATCH_SAMPLE_ANSWERS.map((sample, idx) =>
    normalizeEvaluationRecord(
      {
        id: `sample-${sample.id}-${baseTs + idx}`,
        createdAt: new Date(baseTs + idx).toISOString(),
        subjectId,
        sessionId,
        rollNo: sample.id,
        studentName: `Student ${sample.id}`,
        studentLabel: `${sample.id} • Student ${sample.id}`,
        questionId: rubric.id,
        question: rubric.question,
        rubricSnapshot: rubric,
        answer: sample.answer,
        sourceType: 'typed',
        tag: 'Sample',
        aiResult: null,
        aiTotal: null,
        mode,
        provider: mode === 'demo' ? 'demo' : 'gemini',
        promptVersion,
        facultyStatus: 'ai_draft',
        teacherMark: null,
        verification: null,
      },
      sessionId,
      rubric,
    ),
  );
}

export function exportFullBackupJson(): string {
  const activeRubric = loadActiveRubric();
  const sessions = loadSessions(activeRubric);
  const activeSessionId = loadActiveSessionId(sessions);
  const bundle: RubriCheckBackupBundle = {
    version: 1,
    exportedAt: new Date().toISOString(),
    evaluations: loadUnifiedEvaluations(activeSessionId, activeRubric),
    sessions,
    activeSessionId,
    batchRuns: loadUnifiedBatchRuns(),
    promptVersions: loadPromptVersions(),
    activeRubric,
    rubricsHistory: loadRubricsHistory(),
    responsibleAiChecklist: safeReadJson<Record<string, boolean>>(
      RESPONSIBLE_AI_CHECKLIST_KEY,
      {},
    ),
    biasCheck: safeReadJson<unknown>(BIAS_CHECK_STORE_KEY, null),
    classMeta: loadClassMetadata(),
  };
  return JSON.stringify(bundle, null, 2);
}

export function previewBackupRestore(jsonText: string): BackupRestorePreview {
  const parsed = JSON.parse(jsonText) as Partial<RubriCheckBackupBundle>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.evaluations)) {
    throw new Error(
      'Invalid RubriCheck backup file. Expected JSON containing an "evaluations" array.',
    );
  }

  const activeRubric = parsed.activeRubric ?? loadActiveRubric();
  const currentSessions = loadSessions(activeRubric);
  const activeSessionId = loadActiveSessionId(currentSessions);
  const currentEvaluations = loadUnifiedEvaluations(activeSessionId, activeRubric);
  const currentRuns = loadUnifiedBatchRuns();
  const currentPrompts = loadPromptVersions();
  const currentRubrics = loadRubricsHistory();

  const existingEvalIds = new Set(currentEvaluations.map((e) => e.id));
  const existingSessionIds = new Set(currentSessions.map((s) => s.id));
  const existingRunIds = new Set(currentRuns.map((r) => r.id));
  const existingPromptIds = new Set(currentPrompts.map((p) => p.id));
  const existingRubricIds = new Set(currentRubrics.map((r) => r.id));

  let evaluationsToAdd = 0;
  let evaluationsToUpdate = 0;
  for (const item of parsed.evaluations) {
    if (!item?.id) continue;
    if (existingEvalIds.has(item.id)) evaluationsToUpdate += 1;
    else evaluationsToAdd += 1;
  }

  const incomingSessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
  let sessionsToAdd = 0;
  let sessionsToUpdate = 0;
  for (const s of incomingSessions) {
    if (!s?.id) continue;
    if (existingSessionIds.has(s.id)) sessionsToUpdate += 1;
    else sessionsToAdd += 1;
  }

  const incomingRuns = Array.isArray(parsed.batchRuns)
    ? (parsed.batchRuns as BatchRunSnapshot[])
    : [];
  const runsToAdd = incomingRuns.filter(
    (r) => r?.id && !existingRunIds.has(r.id),
  ).length;

  const incomingPrompts = Array.isArray(parsed.promptVersions)
    ? parsed.promptVersions
    : [];
  const promptsToAdd = incomingPrompts.filter(
    (p) => p?.id && !existingPromptIds.has(p.id),
  ).length;

  const incomingRubrics = Array.isArray(parsed.rubricsHistory)
    ? parsed.rubricsHistory
    : [];
  const rubricsToAdd = incomingRubrics.filter(
    (r) => r?.id && !existingRubricIds.has(r.id),
  ).length;

  const bundle: RubriCheckBackupBundle = {
    version: 1,
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    evaluations: parsed.evaluations,
    sessions: incomingSessions,
    activeSessionId: parsed.activeSessionId ?? activeSessionId,
    batchRuns: incomingRuns,
    promptVersions: incomingPrompts,
    activeRubric,
    rubricsHistory: incomingRubrics,
    responsibleAiChecklist: parsed.responsibleAiChecklist,
    biasCheck: parsed.biasCheck,
    classMeta: parsed.classMeta,
  };

  return {
    bundle,
    evaluationsToAdd,
    evaluationsToUpdate,
    sessionsToAdd,
    sessionsToUpdate,
    runsToAdd,
    promptsToAdd,
    rubricsToAdd,
  };
}
