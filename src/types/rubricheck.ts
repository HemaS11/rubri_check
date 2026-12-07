export type ConfidenceLevel = 'High' | 'Medium' | 'Low';
export type LegibilityLevel = 'high' | 'medium' | 'low';
export type EvaluationSourceType = 'typed' | 'photo' | 'image' | 'pdf';
export type ModelProvider = 'demo' | 'gemini';

export interface TranscriptionResult {
  text: string;
  legibility: LegibilityLevel;
  illegible_count: number;
  provider?: ModelProvider;
  modelUsed?: string;
}

export interface RubricCriterion {
  id: string;
  name: string;
  max: number;
  fullDescriptor: string;
  halfDescriptor: string;
  zeroDescriptor: string;
}

export type SubjectColorTag = 'blush' | 'champagne' | 'ivory' | 'rose' | 'sand';

export interface Subject {
  id: string;
  name: string;
  code: string;
  classSection: string;
  semester: string;
  facultyName: string;
  colorTag: SubjectColorTag;
  createdAt: string;
  archived: boolean;
  isDefaultGeneral?: boolean;
}

export interface Rubric {
  id: string;
  subjectId?: string;
  title: string;
  question: string;
  criteria: RubricCriterion[];
  updatedAt: string;
}

export interface PromptVersion {
  id: string;
  version: number;
  promptText: string;
  changeNote: string;
  createdAt: string;
}

export interface CriterionCorrection {
  criterion: string;
  what_was_missing: string;
  how_to_fix: string;
  example_hint: string;
}

export interface CriterionScore {
  name: string;
  max: number;
  awarded: number;
  evidence: string;
  reason: string;
  correction?: CriterionCorrection | null;
  well_done?: string;
}

export interface EvaluationResult {
  criteria: CriterionScore[];
  total: number;
  tips: [string, string];
  confidence: ConfidenceLevel;
  needs_review: boolean;
  injection_detected: boolean;
  provider?: ModelProvider;
  modelUsed?: string;
}

export interface FacultyVerification {
  status: 'approved' | 'overridden';
  finalCriteria: CriterionScore[];
  finalTotal: number;
  comment: string;
  verifiedAt: string;
}

export type FacultyStatus = 'ai_draft' | 'verified';

export interface EvaluationSession {
  id: string;
  subjectId: string;
  name: string;
  createdAt: string;
  questionId: string;
  question: string;
  rubricSnapshot?: Rubric;
}

export interface ClassMetadata {
  facultyName: string;
  classSection: string;
}

export interface EvaluationRecord {
  id: string;
  createdAt: string;
  updatedAt?: string;
  subjectId: string;
  sessionId: string;
  rollNo: string;
  studentName: string;
  studentLabel: string;
  questionId: string;
  question: string;
  rubricSnapshot: Rubric;
  answer: string;
  sourceType: EvaluationSourceType;
  tag?: string;
  transcriptionMeta?: {
    legibility: LegibilityLevel;
    illegible_count: number;
  };
  aiResult: EvaluationResult | null;
  aiTotal: number | null;
  mode: 'demo' | 'live';
  provider?: ModelProvider;
  modelUsed?: string;
  promptVersion: number;
  promptLabel?: string;
  facultyStatus: FacultyStatus;
  teacherMark: number | null;
  verification: FacultyVerification | null;
}

export interface RubriCheckBackupBundle {
  version: 1;
  exportedAt: string;
  evaluations: EvaluationRecord[];
  sessions: EvaluationSession[];
  activeSessionId: string;
  batchRuns: unknown[];
  promptVersions: PromptVersion[];
  activeRubric: Rubric;
  rubricsHistory: Rubric[];
  responsibleAiChecklist?: Record<string, boolean>;
  biasCheck?: unknown;
  classMeta?: ClassMetadata;
}

export interface BackupRestorePreview {
  bundle: RubriCheckBackupBundle;
  evaluationsToAdd: number;
  evaluationsToUpdate: number;
  sessionsToAdd: number;
  sessionsToUpdate: number;
  runsToAdd: number;
  promptsToAdd: number;
  rubricsToAdd: number;
}

export interface MigrationResult {
  status: 'already_migrated' | 'migrated' | 'failed';
  migratedCount: number;
  error?: string;
}
