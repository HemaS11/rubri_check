import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { BatchRunSnapshot } from '../lib/batchStorage';
import { createDemoSeedEvaluations } from '../lib/storage';
import {
  buildSampleSetRecords,
  createDefaultGeneralSubject,
  createDefaultRubric,
  createDefaultSession,
  createDefaultSessionName,
  createInitialPromptVersions,
  loadActiveRubric,
  loadActiveSessionId,
  loadActiveSubjectId,
  loadClassMetadata,
  loadPromptVersions,
  loadRubricsHistory,
  loadSessions,
  loadSubjects,
  loadUnifiedBatchRuns,
  loadUnifiedEvaluations,
  measureLocalStorageBytes,
  normalizeEvaluationRecord,
  registerStorageQuotaListener,
  runSafeMigration,
  runSubjectMigration,
  saveActiveRubric,
  saveActiveSessionId,
  saveActiveSubjectId,
  saveClassMetadata,
  savePromptVersions,
  saveRubricsHistory,
  saveSessions,
  saveSubjects,
  saveUnifiedBatchRuns,
  saveUnifiedEvaluations,
} from '../lib/unifiedStore';
import type {
  ClassMetadata,
  EvaluationRecord,
  EvaluationSession,
  FacultyVerification,
  MigrationResult,
  PromptVersion,
  Rubric,
  Subject,
  SubjectColorTag,
} from '../types/rubricheck';
import { useDemoMode } from './DemoModeContext';
import { useToast } from './ToastContext';

interface StorageUsageInfo {
  bytes: number;
  kb: number;
  quotaPercent: number;
}

export interface CreateSubjectInput {
  name: string;
  code: string;
  classSection: string;
  semester: string;
  facultyName: string;
  colorTag: SubjectColorTag;
}

interface WorkspaceContextValue {
  subjects: Subject[];
  activeSubjectId: string;
  activeSubject: Subject;
  setActiveSubjectId: (id: string) => void;
  createSubject: (input: CreateSubjectInput) => Subject;
  updateSubject: (id: string, patch: Partial<Subject>) => void;
  archiveSubject: (id: string, archived: boolean) => void;
  deleteSubject: (id: string) => void;

  rubric: Rubric;
  rubricsHistory: Rubric[];
  subjectRubrics: Rubric[];
  setRubric: (next: Rubric) => void;
  resetRubricToDefault: () => void;

  promptVersions: PromptVersion[];
  activePromptVersion: PromptVersion;
  saveNewPromptVersion: (promptText: string, changeNote: string) => PromptVersion;
  restorePromptVersion: (versionId: string) => void;

  allSessions: EvaluationSession[];
  sessions: EvaluationSession[];
  activeSessionId: string;
  activeSession: EvaluationSession;
  setActiveSessionId: (id: string) => void;
  startNewSession: (name?: string) => EvaluationSession;
  renameSession: (id: string, name: string) => void;
  deleteSession: (id: string) => void;

  allEvaluations: EvaluationRecord[];
  evaluations: EvaluationRecord[];
  activeSessionEvaluations: EvaluationRecord[];
  selectedEvaluationId: string | null;
  setSelectedEvaluationId: (id: string | null) => void;
  addEvaluation: (record: EvaluationRecord) => EvaluationRecord;
  upsertEvaluation: (record: EvaluationRecord) => EvaluationRecord;
  updateEvaluation: (
    id: string,
    updater: (prev: EvaluationRecord) => EvaluationRecord,
  ) => void;
  verifyEvaluation: (id: string, verification: FacultyVerification) => void;
  deleteEvaluations: (ids: string[]) => void;
  moveEvaluationsToSubject: (
    ids: string[],
    targetSubjectId: string,
  ) => number;
  importEvaluationRecords: (records: EvaluationRecord[]) => void;
  loadSampleSet15: () => number;
  removeSampleRows: () => number;

  allBatchRuns: BatchRunSnapshot[];
  batchRuns: BatchRunSnapshot[];
  addBatchRun: (snapshot: BatchRunSnapshot) => void;
  clearBatchRuns: () => void;

  classMeta: ClassMetadata;
  setClassMeta: (meta: ClassMetadata) => void;

  clearAllStudentData: () => void;
  loadDemoData: () => void;

  storageUsage: StorageUsageInfo;
  migrationResult: MigrationResult;
  retryMigration: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(
  undefined,
);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { isDemoMode, setDemoMode } = useDemoMode();
  const { showToast } = useToast();

  const [migrationResult, setMigrationResult] = useState<MigrationResult>(() => {
    const res = runSafeMigration();
    runSubjectMigration();
    return res;
  });

  const [subjects, setSubjects] = useState<Subject[]>(() => loadSubjects());
  const [activeSubjectId, setActiveSubjectIdState] = useState<string>(() =>
    loadActiveSubjectId(loadSubjects()),
  );
  const [rubric, setRubricState] = useState<Rubric>(() => loadActiveRubric());
  const [rubricsHistory, setRubricsHistory] = useState<Rubric[]>(() =>
    loadRubricsHistory(),
  );
  const [promptVersions, setPromptVersions] = useState<PromptVersion[]>(() =>
    loadPromptVersions(),
  );
  const [allSessions, setAllSessions] = useState<EvaluationSession[]>(() =>
    loadSessions(loadActiveRubric()),
  );
  const [activeSessionId, setActiveSessionIdState] = useState<string>(() =>
    loadActiveSessionId(loadSessions(loadActiveRubric())),
  );
  const [allEvaluations, setAllEvaluations] = useState<EvaluationRecord[]>(() => {
    const initialRubric = loadActiveRubric();
    const initialSessions = loadSessions(initialRubric);
    const initialSessionId = loadActiveSessionId(initialSessions);
    return loadUnifiedEvaluations(initialSessionId, initialRubric);
  });
  const [allBatchRuns, setAllBatchRuns] = useState<BatchRunSnapshot[]>(() =>
    loadUnifiedBatchRuns(),
  );
  const [classMeta, setClassMetaState] = useState<ClassMetadata>(() =>
    loadClassMetadata(),
  );
  const [selectedEvaluationId, setSelectedEvaluationId] = useState<
    string | null
  >(null);
  const [storageUsage, setStorageUsage] = useState<StorageUsageInfo>(() =>
    measureLocalStorageBytes(),
  );

  const refreshStorageUsage = useCallback(() => {
    setStorageUsage(measureLocalStorageBytes());
  }, []);

  const retryMigration = useCallback(() => {
    const res = runSafeMigration();
    runSubjectMigration();
    setMigrationResult(res);
    if (res.status === 'failed') {
      showToast({
        title: 'Migration failed',
        description:
          res.error ?? 'Previous browser data could not be migrated safely.',
        tone: 'warning',
        action: {
          label: 'Retry migration',
          onClick: () => retryMigration(),
        },
      });
      return;
    }

    const latestSubjects = loadSubjects();
    const latestSubjectId = loadActiveSubjectId(latestSubjects);
    const latestRubric = loadActiveRubric();
    const latestSessions = loadSessions(latestRubric, latestSubjectId);
    const latestSessionId = loadActiveSessionId(latestSessions);
    setSubjects(latestSubjects);
    setActiveSubjectIdState(latestSubjectId);
    setRubricState(latestRubric);
    setRubricsHistory(loadRubricsHistory());
    setPromptVersions(loadPromptVersions());
    setAllSessions(latestSessions);
    setActiveSessionIdState(latestSessionId);
    setAllEvaluations(loadUnifiedEvaluations(latestSessionId, latestRubric));
    setAllBatchRuns(loadUnifiedBatchRuns());
    refreshStorageUsage();

    showToast({
      title: 'Migration succeeded',
      description: `Merged ${res.migratedCount} saved record${res.migratedCount === 1 ? '' : 's'} into General subject.`,
      tone: 'success',
    });
  }, [refreshStorageUsage, showToast]);

  useEffect(() => {
    registerStorageQuotaListener((message) => {
      showToast({
        title: 'Storage limit warning',
        description: message,
        tone: 'warning',
      });
    });
    return () => registerStorageQuotaListener(null);
  }, [showToast]);

  useEffect(() => {
    if (migrationResult.status === 'failed') {
      showToast({
        title: 'Data migration paused',
        description:
          migrationResult.error ??
          'Your previous records are intact. Click Retry migration to try again.',
        tone: 'warning',
        action: {
          label: 'Retry migration',
          onClick: () => retryMigration(),
        },
      });
    } else if (
      migrationResult.status === 'migrated' &&
      migrationResult.migratedCount > 0
    ) {
      showToast({
        title: 'Previous records preserved in "General"',
        description: `Safely migrated ${migrationResult.migratedCount} record${migrationResult.migratedCount === 1 ? '' : 's'} into the General subject.`,
        tone: 'info',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem('rubricheck:onboarding-dismissed');
    } catch {
      // Ignore storage failures.
    }
  }, []);

  useEffect(() => {
    saveSubjects(subjects);
    refreshStorageUsage();
  }, [subjects, refreshStorageUsage]);

  useEffect(() => {
    if (activeSubjectId) {
      saveActiveSubjectId(activeSubjectId);
    }
  }, [activeSubjectId]);

  useEffect(() => {
    saveActiveRubric(rubric);
    setRubricsHistory(loadRubricsHistory());
    refreshStorageUsage();
  }, [rubric, refreshStorageUsage]);

  useEffect(() => {
    savePromptVersions(promptVersions);
    refreshStorageUsage();
  }, [promptVersions, refreshStorageUsage]);

  useEffect(() => {
    saveSessions(allSessions);
    refreshStorageUsage();
  }, [allSessions, refreshStorageUsage]);

  useEffect(() => {
    if (activeSessionId) {
      saveActiveSessionId(activeSessionId);
    }
  }, [activeSessionId]);

  useEffect(() => {
    saveUnifiedEvaluations(allEvaluations);
    refreshStorageUsage();
  }, [allEvaluations, refreshStorageUsage]);

  useEffect(() => {
    saveUnifiedBatchRuns(allBatchRuns);
    refreshStorageUsage();
  }, [allBatchRuns, refreshStorageUsage]);

  useEffect(() => {
    saveClassMetadata(classMeta);
    refreshStorageUsage();
  }, [classMeta, refreshStorageUsage]);

  const activeSubject = useMemo(
    () =>
      subjects.find((s) => s.id === activeSubjectId) ??
      subjects[0] ??
      createDefaultGeneralSubject(classMeta),
    [activeSubjectId, classMeta, subjects],
  );

  const sessions = useMemo(
    () => allSessions.filter((s) => s.subjectId === activeSubject.id),
    [activeSubject.id, allSessions],
  );

  const activeSession = useMemo(() => {
    const match = sessions.find((s) => s.id === activeSessionId);
    if (match) return match;
    if (sessions[0]) return sessions[0];
    return {
      id: `session-${activeSubject.id}-init`,
      subjectId: activeSubject.id,
      name: createDefaultSessionName(),
      createdAt: new Date().toISOString(),
      questionId: rubric.id,
      question: rubric.question,
      rubricSnapshot: rubric,
    };
  }, [activeSessionId, activeSubject.id, rubric, sessions]);

  const subjectEvaluations = useMemo(
    () => allEvaluations.filter((e) => e.subjectId === activeSubject.id),
    [activeSubject.id, allEvaluations],
  );

  const activeSessionEvaluations = useMemo(
    () => subjectEvaluations.filter((e) => e.sessionId === activeSession.id),
    [activeSession.id, subjectEvaluations],
  );

  const subjectRubrics = useMemo(
    () =>
      rubricsHistory.filter(
        (r) => !r.subjectId || r.subjectId === activeSubject.id,
      ),
    [activeSubject.id, rubricsHistory],
  );

  const batchRuns = useMemo(
    () =>
      allBatchRuns.filter(
        (r) => !r.subjectId || r.subjectId === activeSubject.id,
      ),
    [activeSubject.id, allBatchRuns],
  );

  const setActiveSubjectId = useCallback(
    (subjectId: string) => {
      const targetSubject = subjects.find((s) => s.id === subjectId);
      if (!targetSubject) return;

      setActiveSubjectIdState(subjectId);
      setSelectedEvaluationId(null);

      const subjSessions = allSessions.filter((s) => s.subjectId === subjectId);
      if (subjSessions.length > 0) {
        const latest = subjSessions[0];
        setActiveSessionIdState(latest.id);
        if (latest.rubricSnapshot?.criteria?.length) {
          setRubricState(latest.rubricSnapshot);
          return;
        }
      } else {
        const defaultRub = createDefaultRubric();
        const freshRubric: Rubric = {
          ...defaultRub,
          id: `rubric-${subjectId}-${Date.now()}`,
          subjectId,
          title: targetSubject.code
            ? `${targetSubject.code} • ${targetSubject.name}`
            : targetSubject.name,
          updatedAt: new Date().toISOString(),
        };
        const freshSession = createDefaultSession(freshRubric, subjectId);
        setAllSessions((prev) => [freshSession, ...prev]);
        setActiveSessionIdState(freshSession.id);
        setRubricState(freshRubric);
        return;
      }

      const matchingRubric = rubricsHistory.find(
        (r) => r.subjectId === subjectId,
      );
      if (matchingRubric) {
        setRubricState(matchingRubric);
      }
    },
    [allSessions, rubricsHistory, subjects],
  );

  const createSubject = useCallback((input: CreateSubjectInput): Subject => {
    const id = `subject-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newSubject: Subject = {
      id,
      name: input.name.trim(),
      code: input.code.trim(),
      classSection: input.classSection.trim(),
      semester: input.semester.trim(),
      facultyName: input.facultyName.trim(),
      colorTag: input.colorTag,
      createdAt: new Date().toISOString(),
      archived: false,
      isDefaultGeneral: false,
    };

    const defaultRubric = createDefaultRubric();
    const initialRubric: Rubric = {
      ...defaultRubric,
      id: `rubric-${id}-${Date.now()}`,
      subjectId: id,
      title: newSubject.code
        ? `${newSubject.code} • ${newSubject.name}`
        : newSubject.name,
      updatedAt: new Date().toISOString(),
    };

    const initialSession = createDefaultSession(initialRubric, id);

    setSubjects((prev) => [newSubject, ...prev]);
    setAllSessions((prev) => [initialSession, ...prev]);
    setActiveSubjectIdState(id);
    setActiveSessionIdState(initialSession.id);
    setRubricState(initialRubric);
    setSelectedEvaluationId(null);

    return newSubject;
  }, []);

  const updateSubject = useCallback((id: string, patch: Partial<Subject>) => {
    setSubjects((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const nextName = patch.name !== undefined ? patch.name.trim() : s.name;
        const stillDefault =
          patch.isDefaultGeneral !== undefined
            ? patch.isDefaultGeneral
            : s.isDefaultGeneral && nextName.toLowerCase() === 'general';
        return {
          ...s,
          ...patch,
          name: nextName,
          isDefaultGeneral: stillDefault,
        };
      }),
    );
  }, []);

  const archiveSubject = useCallback(
    (id: string, archived: boolean) => {
      setSubjects((prev) =>
        prev.map((s) => (s.id === id ? { ...s, archived } : s)),
      );
      if (archived && activeSubjectId === id) {
        const nextActive = subjects.find((s) => s.id !== id && !s.archived);
        if (nextActive) {
          setActiveSubjectId(nextActive.id);
        }
      }
    },
    [activeSubjectId, setActiveSubjectId, subjects],
  );

  const deleteSubject = useCallback(
    (id: string) => {
      const remaining = subjects.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fallbackSubject = createDefaultGeneralSubject(classMeta);
        const fallbackRubric = createDefaultRubric();
        const fallbackSession = createDefaultSession(
          fallbackRubric,
          fallbackSubject.id,
        );
        setSubjects([fallbackSubject]);
        setAllSessions([fallbackSession]);
        setAllEvaluations([]);
        setAllBatchRuns([]);
        setActiveSubjectIdState(fallbackSubject.id);
        setActiveSessionIdState(fallbackSession.id);
        setRubricState(fallbackRubric);
        setSelectedEvaluationId(null);
        return;
      }

      setSubjects(remaining);
      setAllSessions((prev) => prev.filter((s) => s.subjectId !== id));
      setAllEvaluations((prev) => prev.filter((e) => e.subjectId !== id));
      setAllBatchRuns((prev) => prev.filter((r) => r.subjectId !== id));
      const nextRubrics = rubricsHistory.filter((r) => r.subjectId !== id);
      setRubricsHistory(nextRubrics);
      saveRubricsHistory(nextRubrics);

      if (activeSubjectId === id) {
        const nextSubject =
          remaining.find((s) => !s.archived) ?? remaining[0];
        setActiveSubjectIdState(nextSubject.id);
        const nextSessions = allSessions.filter(
          (s) => s.subjectId === nextSubject.id,
        );
        if (nextSessions[0]) {
          setActiveSessionIdState(nextSessions[0].id);
          if (nextSessions[0].rubricSnapshot) {
            setRubricState(nextSessions[0].rubricSnapshot);
          }
        }
        setSelectedEvaluationId(null);
      }
    },
    [activeSubjectId, allSessions, classMeta, rubricsHistory, subjects],
  );

  const setRubric = useCallback(
    (next: Rubric) => {
      const stamped: Rubric = {
        ...next,
        id: next.id || `rubric-${activeSubject.id}-${Date.now()}`,
        subjectId: activeSubject.id,
        updatedAt: new Date().toISOString(),
      };
      setRubricState(stamped);
      setAllSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? {
                ...s,
                questionId: stamped.id,
                question: stamped.question,
                rubricSnapshot: stamped,
              }
            : s,
        ),
      );
    },
    [activeSession.id, activeSubject.id],
  );

  const resetRubricToDefault = useCallback(() => {
    const def = createDefaultRubric();
    setRubric({
      ...def,
      id: `rubric-${activeSubject.id}-default`,
      subjectId: activeSubject.id,
      title: activeSubject.code
        ? `${activeSubject.code} • ${activeSubject.name}`
        : activeSubject.name,
    });
  }, [activeSubject.code, activeSubject.id, activeSubject.name, setRubric]);

  const activePromptVersion = useMemo(
    () => promptVersions[0] ?? createInitialPromptVersions()[0],
    [promptVersions],
  );

  const saveNewPromptVersion = useCallback(
    (promptText: string, changeNote: string) => {
      const nextVersionNumber =
        promptVersions.reduce((max, item) => Math.max(max, item.version), 0) + 1;
      const entry: PromptVersion = {
        id: `prompt-v${nextVersionNumber}-${Date.now()}`,
        version: nextVersionNumber,
        promptText: promptText.trim(),
        changeNote:
          changeNote.trim() || 'Updated scoring instructions in Prompt Lab.',
        createdAt: new Date().toISOString(),
      };
      setPromptVersions((prev) => [entry, ...prev]);
      return entry;
    },
    [promptVersions],
  );

  const restorePromptVersion = useCallback(
    (versionId: string) => {
      const target = promptVersions.find((v) => v.id === versionId);
      if (!target) return;
      saveNewPromptVersion(
        target.promptText,
        `Restored from v${target.version}: ${target.changeNote}`,
      );
    },
    [promptVersions, saveNewPromptVersion],
  );

  const setActiveSessionId = useCallback(
    (id: string) => {
      const target = allSessions.find((s) => s.id === id);
      if (target) {
        if (target.subjectId !== activeSubject.id) {
          setActiveSubjectIdState(target.subjectId);
        }
        if (target.rubricSnapshot?.criteria?.length) {
          setRubricState(target.rubricSnapshot);
        }
      }
      setActiveSessionIdState(id);
      setSelectedEvaluationId(null);
    },
    [activeSubject.id, allSessions],
  );

  const startNewSession = useCallback(
    (customName?: string) => {
      const existingNames = sessions.map((s) => s.name);
      const created: EvaluationSession = {
        id: `session-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        subjectId: activeSubject.id,
        name:
          customName?.trim() || createDefaultSessionName(existingNames),
        createdAt: new Date().toISOString(),
        questionId: rubric.id,
        question: rubric.question,
        rubricSnapshot: rubric,
      };
      setAllSessions((prev) => [created, ...prev]);
      setActiveSessionIdState(created.id);
      setSelectedEvaluationId(null);
      return created;
    },
    [activeSubject.id, rubric, sessions],
  );

  const renameSession = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setAllSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, name: trimmed } : s)),
    );
  }, []);

  const deleteSession = useCallback(
    (id: string) => {
      const target = allSessions.find((s) => s.id === id);
      if (!target) return;
      const remainingSubjectSessions = allSessions.filter(
        (s) => s.subjectId === target.subjectId && s.id !== id,
      );

      setAllEvaluations((prev) => prev.filter((e) => e.sessionId !== id));

      if (remainingSubjectSessions.length === 0) {
        const fresh = createDefaultSession(rubric, target.subjectId);
        setAllSessions((prev) => [
          fresh,
          ...prev.filter((s) => s.id !== id),
        ]);
        if (activeSessionId === id) {
          setActiveSessionIdState(fresh.id);
        }
      } else {
        setAllSessions((prev) => prev.filter((s) => s.id !== id));
        if (activeSessionId === id) {
          setActiveSessionIdState(remainingSubjectSessions[0].id);
        }
      }
      setSelectedEvaluationId(null);
    },
    [activeSessionId, allSessions, rubric],
  );

  const upsertEvaluation = useCallback(
    (record: EvaluationRecord): EvaluationRecord => {
      // Ensure active session exists in allSessions
      const resolvedSubjectId = record.subjectId || activeSubject.id;
      const resolvedSessionId = record.sessionId || activeSession.id;
      const sessionExists = allSessions.some((s) => s.id === resolvedSessionId);
      if (!sessionExists) {
        setAllSessions((prev) => [
          {
            ...activeSession,
            id: resolvedSessionId,
            subjectId: resolvedSubjectId,
          },
          ...prev,
        ]);
      }

      const normalized = normalizeEvaluationRecord(
        {
          ...record,
          subjectId: resolvedSubjectId,
          sessionId: resolvedSessionId,
        },
        resolvedSessionId,
        rubric,
        resolvedSubjectId,
      );
      setAllEvaluations((prev) => {
        const exists = prev.some((item) => item.id === normalized.id);
        if (exists) {
          return prev.map((item) =>
            item.id === normalized.id
              ? { ...normalized, updatedAt: new Date().toISOString() }
              : item,
          );
        }
        return [normalized, ...prev];
      });
      setSelectedEvaluationId(normalized.id);
      return normalized;
    },
    [activeSession, activeSubject.id, allSessions, rubric],
  );

  const updateEvaluation = useCallback(
    (id: string, updater: (prev: EvaluationRecord) => EvaluationRecord) => {
      setAllEvaluations((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const updated = updater(item);
          return normalizeEvaluationRecord(
            { ...updated, updatedAt: new Date().toISOString() },
            item.sessionId,
            item.rubricSnapshot,
            item.subjectId,
          );
        }),
      );
    },
    [],
  );

  const verifyEvaluation = useCallback(
    (id: string, verification: FacultyVerification) => {
      setAllEvaluations((prev) =>
        prev.map((item) =>
          item.id === id
            ? normalizeEvaluationRecord(
                {
                  ...item,
                  verification,
                  facultyStatus: 'verified',
                  teacherMark: verification.finalTotal,
                  updatedAt: new Date().toISOString(),
                },
                item.sessionId,
                item.rubricSnapshot,
                item.subjectId,
              )
            : item,
        ),
      );
    },
    [],
  );

  const deleteEvaluations = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const toDelete = new Set(ids);
    setAllEvaluations((prev) => prev.filter((item) => !toDelete.has(item.id)));
    setSelectedEvaluationId((prev) =>
      prev && toDelete.has(prev) ? null : prev,
    );
  }, []);

  const moveEvaluationsToSubject = useCallback(
    (ids: string[], targetSubjectId: string): number => {
      if (ids.length === 0) return 0;
      const targetSubject = subjects.find((s) => s.id === targetSubjectId);
      if (!targetSubject) return 0;

      const targetSessions = allSessions.filter(
        (s) => s.subjectId === targetSubjectId,
      );
      let destinationSessionId = targetSessions[0]?.id;
      if (!destinationSessionId) {
        const fresh = createDefaultSession(rubric, targetSubjectId);
        setAllSessions((prev) => [fresh, ...prev]);
        destinationSessionId = fresh.id;
      }

      const idSet = new Set(ids);
      let movedCount = 0;
      setAllEvaluations((prev) =>
        prev.map((item) => {
          if (!idSet.has(item.id)) return item;
          movedCount += 1;
          return {
            ...item,
            subjectId: targetSubjectId,
            sessionId: destinationSessionId!,
            updatedAt: new Date().toISOString(),
          };
        }),
      );
      setSelectedEvaluationId((prev) =>
        prev && idSet.has(prev) ? null : prev,
      );
      return movedCount;
    },
    [allSessions, rubric, subjects],
  );

  const importEvaluationRecords = useCallback(
    (incoming: EvaluationRecord[]) => {
      if (incoming.length === 0) return;
      const sessionExists = allSessions.some((s) => s.id === activeSession.id);
      if (!sessionExists) {
        setAllSessions((prev) => [activeSession, ...prev]);
      }
      setAllEvaluations((prev) => {
        const normalizedIncoming = incoming.map((r) =>
          normalizeEvaluationRecord(
            {
              ...r,
              subjectId: r.subjectId || activeSubject.id,
              sessionId: r.sessionId || activeSession.id,
            },
            r.sessionId || activeSession.id,
            r.rubricSnapshot || rubric,
            r.subjectId || activeSubject.id,
          ),
        );
        const incomingIds = new Set(normalizedIncoming.map((r) => r.id));
        const kept = prev.filter((old) => !incomingIds.has(old.id));
        return [...normalizedIncoming, ...kept];
      });
    },
    [activeSession, activeSubject.id, allSessions, rubric],
  );

  const loadSampleSet15 = useCallback(() => {
    const samples = buildSampleSetRecords(
      activeSession.id,
      rubric,
      activePromptVersion.version,
      isDemoMode ? 'demo' : 'live',
      activeSubject.id,
    );
    setAllEvaluations((prev) => [...samples, ...prev]);
    return samples.length;
  }, [
    activePromptVersion.version,
    activeSession.id,
    activeSubject.id,
    isDemoMode,
    rubric,
  ]);

  const removeSampleRows = useCallback(() => {
    let removedCount = 0;
    setAllEvaluations((prev) =>
      prev.filter((item) => {
        const isSampleInActive =
          item.sessionId === activeSession.id && item.tag === 'Sample';
        if (isSampleInActive) removedCount += 1;
        return !isSampleInActive;
      }),
    );
    return removedCount;
  }, [activeSession.id]);

  const addBatchRun = useCallback(
    (snapshot: BatchRunSnapshot) => {
      const tagged: BatchRunSnapshot = {
        ...snapshot,
        subjectId: snapshot.subjectId ?? activeSubject.id,
        sessionId: snapshot.sessionId ?? activeSession.id,
      };
      setAllBatchRuns((prev) => [tagged, ...prev.slice(0, 39)]);
    },
    [activeSession.id, activeSubject.id],
  );

  const clearBatchRuns = useCallback(() => {
    setAllBatchRuns((prev) =>
      prev.filter((r) => r.subjectId && r.subjectId !== activeSubject.id),
    );
  }, [activeSubject.id]);

  const setClassMeta = useCallback((meta: ClassMetadata) => {
    setClassMetaState(meta);
  }, []);

  const clearAllStudentData = useCallback(() => {
    const freshSession: EvaluationSession = {
      id: `session-${Date.now()}`,
      subjectId: activeSubject.id,
      name: createDefaultSessionName(),
      createdAt: new Date().toISOString(),
      questionId: rubric.id,
      question: rubric.question,
      rubricSnapshot: rubric,
    };
    setAllEvaluations([]);
    setAllSessions([freshSession]);
    setActiveSessionIdState(freshSession.id);
    setSelectedEvaluationId(null);
    setAllBatchRuns([]);
  }, [activeSubject.id, rubric]);

  const loadDemoData = useCallback(() => {
    setDemoMode(true);
    const defaultRubric = createDefaultRubric();
    const subjRubric: Rubric = {
      ...defaultRubric,
      subjectId: activeSubject.id,
      title: activeSubject.code
        ? `${activeSubject.code} • ${activeSubject.name}`
        : activeSubject.name,
    };
    setRubricState(subjRubric);
    const seeds = createDemoSeedEvaluations(activeSession.id).map((seed) => ({
      ...seed,
      id: `${seed.id}-${activeSubject.id}`,
      subjectId: activeSubject.id,
      sessionId: activeSession.id,
      rubricSnapshot: subjRubric,
    }));
    setAllEvaluations((prev) => {
      const map = new Map(prev.map((e) => [e.id, e]));
      for (const seed of seeds) {
        map.set(seed.id, seed);
      }
      return Array.from(map.values()).sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    });
    setSelectedEvaluationId(null);
  }, [activeSession.id, activeSubject.code, activeSubject.id, activeSubject.name, setDemoMode]);

  return (
    <WorkspaceContext.Provider
      value={{
        subjects,
        activeSubjectId: activeSubject.id,
        activeSubject,
        setActiveSubjectId,
        createSubject,
        updateSubject,
        archiveSubject,
        deleteSubject,
        rubric,
        rubricsHistory,
        subjectRubrics,
        setRubric,
        resetRubricToDefault,
        promptVersions,
        activePromptVersion,
        saveNewPromptVersion,
        restorePromptVersion,
        allSessions,
        sessions,
        activeSessionId: activeSession.id,
        activeSession,
        setActiveSessionId,
        startNewSession,
        renameSession,
        deleteSession,
        allEvaluations,
        evaluations: subjectEvaluations,
        activeSessionEvaluations,
        selectedEvaluationId,
        setSelectedEvaluationId,
        addEvaluation: upsertEvaluation,
        upsertEvaluation,
        updateEvaluation,
        verifyEvaluation,
        deleteEvaluations,
        moveEvaluationsToSubject,
        importEvaluationRecords,
        loadSampleSet15,
        removeSampleRows,
        allBatchRuns,
        batchRuns,
        addBatchRun,
        clearBatchRuns,
        classMeta,
        setClassMeta,
        clearAllStudentData,
        loadDemoData,
        storageUsage,
        migrationResult,
        retryMigration,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
}
