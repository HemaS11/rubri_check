import type { EvaluationRecord, Subject } from '../types/rubricheck';

export function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTeacherTemplateCsv(
  records: Array<{
    id: string;
    subjectId?: string;
    rollNo: string;
    studentName: string;
    answer: string;
    teacherMark: number | null;
  }>,
  subjects: Subject[] = [],
  defaultSubjectName = 'General',
): string {
  const subjectNameById = new Map(subjects.map((s) => [s.id, s.name]));
  const header = ['Subject', 'Roll No', 'Name', 'Answer', 'Teacher Mark'].join(
    ',',
  );
  if (records.length === 0) {
    return [
      header,
      [
        defaultSubjectName,
        'CS-201',
        'Asha Verma',
        'Polymorphism lets a superclass reference invoke overridden subclass methods at runtime.',
        '',
      ]
        .map(escapeCsvCell)
        .join(','),
    ].join('\n');
  }

  const lines = records.map((row) =>
    [
      (row.subjectId ? subjectNameById.get(row.subjectId) : undefined) ??
        defaultSubjectName,
      row.rollNo,
      row.studentName,
      row.answer,
      row.teacherMark ?? '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [header, ...lines].join('\n');
}

export function buildBatchExportCsv(
  records: EvaluationRecord[],
  subjects: Subject[] = [],
): string {
  const subjectNameById = new Map(subjects.map((s) => [s.id, s.name]));
  const header = [
    'Subject',
    'Roll No',
    'Name',
    'Answer',
    'AI Mark',
    'Teacher Mark',
    'Difference (AI - Teacher)',
    'Status',
    'Source',
    'Prompt Version',
    'Provider',
    'Injection Detected',
    'Created At',
  ];

  const rows = records.map((rec) => {
    const aiMark = rec.aiResult ? rec.aiResult.total : '';
    const teacherMark = rec.teacherMark ?? '';
    const diff =
      rec.aiResult && rec.teacherMark !== null
        ? Number((rec.aiResult.total - rec.teacherMark).toFixed(2))
        : '';
    const statusLabel = !rec.aiResult
      ? 'Not scored'
      : rec.facultyStatus === 'verified'
        ? 'Verified'
        : rec.aiResult.injection_detected
          ? 'Injection flagged'
          : rec.aiResult.needs_review
            ? 'Needs review'
            : 'AI draft';

    return [
      subjectNameById.get(rec.subjectId) ?? 'General',
      rec.rollNo,
      rec.studentName,
      rec.answer,
      aiMark,
      teacherMark,
      diff,
      statusLabel,
      rec.sourceType,
      `v${rec.promptVersion}`,
      rec.provider ?? (rec.mode === 'live' ? 'gemini' : 'demo'),
      rec.aiResult?.injection_detected ? 'Yes' : 'No',
      rec.createdAt,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [header.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const normalized = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell);
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim().length > 0));
}

export interface ImportedCsvStudentRow {
  subjectName?: string;
  rollNo: string;
  studentName: string;
  answer: string;
  teacherMark: number | null;
}

export type ParsedBatchCsvResult =
  | {
      kind: 'student_rows';
      rows: ImportedCsvStudentRow[];
      skippedCount: number;
    }
  | {
      kind: 'teacher_marks';
      marksByKey: Record<string, number>;
      importedCount: number;
      skippedCount: number;
    };

function parseMarkValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const numeric = Number.parseFloat(trimmed);
  if (Number.isNaN(numeric)) return null;
  return Math.max(0, Math.min(5, Math.round(numeric * 2) / 2));
}

export function parseStudentBatchCsv(csvText: string): ParsedBatchCsvResult {
  const parsed = parseCsvRows(csvText);
  if (parsed.length < 2) {
    throw new Error(
      'CSV file must include a header row and at least one data row.',
    );
  }

  const headers = parsed[0].map((h) => h.trim().toLowerCase());
  const subjectCol = headers.findIndex(
    (h) => h === 'subject' || h === 'course' || h === 'subject name',
  );
  const rollCol = headers.findIndex(
    (h) =>
      h === 'roll no' ||
      h === 'roll_no' ||
      h === 'rollno' ||
      h === 'id' ||
      h === 'script id' ||
      h === 'student id',
  );
  const nameCol = headers.findIndex(
    (h) =>
      h === 'name' ||
      h === 'student name' ||
      h === 'student_name' ||
      h === 'student',
  );
  const answerCol = headers.findIndex(
    (h) => h === 'answer' || h === 'response' || h === 'student answer',
  );
  const markCol = headers.findIndex(
    (h) =>
      h === 'teacher mark' ||
      h === 'teacher' ||
      h === 'mark' ||
      h === 'teacher_mark' ||
      h === 'score',
  );

  // Full student rows import (optional Subject, Roll No, Name, Answer, optional Teacher Mark)
  if (answerCol !== -1) {
    const rows: ImportedCsvStudentRow[] = [];
    let skippedCount = 0;

    for (let i = 1; i < parsed.length; i += 1) {
      const line = parsed[i];
      const subjectName =
        subjectCol !== -1 ? (line[subjectCol] ?? '').trim() || undefined : undefined;
      const answer = (line[answerCol] ?? '').trim();
      const rawRoll = rollCol !== -1 ? (line[rollCol] ?? '').trim() : '';
      const rawName = nameCol !== -1 ? (line[nameCol] ?? '').trim() : '';
      const teacherMark =
        markCol !== -1 ? parseMarkValue(line[markCol] ?? '') : null;

      if (!answer && !rawRoll && !rawName) {
        skippedCount += 1;
        continue;
      }

      const fallbackRoll = `CSV-${String(i).padStart(2, '0')}`;
      const rollNo = rawRoll || fallbackRoll;
      const studentName = rawName || `Student ${rollNo}`;
      rows.push({ subjectName, rollNo, studentName, answer, teacherMark });
    }

    return { kind: 'student_rows', rows, skippedCount };
  }

  // Marks-only CSV update
  if (rollCol === -1 || markCol === -1) {
    throw new Error(
      'CSV must include "Roll No, Name, Answer, Teacher Mark" (with optional "Subject" column).',
    );
  }

  const marksByKey: Record<string, number> = {};
  let importedCount = 0;
  let skippedCount = 0;

  for (let i = 1; i < parsed.length; i += 1) {
    const line = parsed[i];
    const key = (line[rollCol] ?? '').trim();
    const mark = parseMarkValue(line[markCol] ?? '');
    if (!key || mark === null) {
      skippedCount += 1;
      continue;
    }
    marksByKey[key] = mark;
    importedCount += 1;
  }

  return { kind: 'teacher_marks', marksByKey, importedCount, skippedCount };
}
