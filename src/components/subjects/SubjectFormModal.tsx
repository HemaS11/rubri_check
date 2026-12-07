import { BookOpen, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Subject, SubjectColorTag } from '../../types/rubricheck';

export const SUBJECT_COLOR_OPTIONS: Array<{
  id: SubjectColorTag;
  label: string;
  swatchClass: string;
  cardBgClass: string;
}> = [
  {
    id: 'blush',
    label: 'Blush',
    swatchClass: 'bg-blush border-mocha/40',
    cardBgClass: 'bg-blush/35',
  },
  {
    id: 'champagne',
    label: 'Champagne',
    swatchClass: 'bg-champagne border-mocha/40',
    cardBgClass: 'bg-champagne/40',
  },
  {
    id: 'ivory',
    label: 'Ivory',
    swatchClass: 'bg-bg border-mocha/40',
    cardBgClass: 'bg-bg',
  },
  {
    id: 'rose',
    label: 'Soft Rose',
    swatchClass: 'bg-blush/55 border-mocha/40',
    cardBgClass: 'bg-blush/20',
  },
  {
    id: 'sand',
    label: 'Warm Sand',
    swatchClass: 'bg-champagne/55 border-mocha/40',
    cardBgClass: 'bg-champagne/25',
  },
];

export function getSubjectColorMeta(tag?: SubjectColorTag) {
  return (
    SUBJECT_COLOR_OPTIONS.find((item) => item.id === tag) ??
    SUBJECT_COLOR_OPTIONS[1]
  );
}

interface SubjectFormModalProps {
  open: boolean;
  initialSubject?: Subject | null;
  onClose: () => void;
  onSubmit: (values: {
    name: string;
    code: string;
    classSection: string;
    semester: string;
    facultyName: string;
    colorTag: SubjectColorTag;
  }) => void;
}

export function SubjectFormModal({
  open,
  initialSubject,
  onClose,
  onSubmit,
}: SubjectFormModalProps) {
  const [name, setName] = useState(initialSubject?.name ?? '');
  const [code, setCode] = useState(initialSubject?.code ?? '');
  const [classSection, setClassSection] = useState(
    initialSubject?.classSection ?? '',
  );
  const [semester, setSemester] = useState(
    initialSubject?.semester ?? 'Fall 2026',
  );
  const [facultyName, setFacultyName] = useState(
    initialSubject?.facultyName ?? '',
  );
  const [colorTag, setColorTag] = useState<SubjectColorTag>(
    initialSubject?.colorTag ?? 'blush',
  );

  useEffect(() => {
    if (!open) return;
    setName(initialSubject?.name ?? '');
    setCode(initialSubject?.code ?? '');
    setClassSection(initialSubject?.classSection ?? '');
    setSemester(initialSubject?.semester ?? 'Fall 2026');
    setFacultyName(initialSubject?.facultyName ?? '');
    setColorTag(initialSubject?.colorTag ?? 'blush');
  }, [initialSubject, open]);

  if (!open) return null;

  const isEditing = Boolean(initialSubject);
  const canSubmit = name.trim().length > 0;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      name: name.trim(),
      code: code.trim(),
      classSection: classSection.trim(),
      semester: semester.trim(),
      facultyName: facultyName.trim(),
      colorTag,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit subject' : 'Create new subject'}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-mocha/35 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleFormSubmit}
        className="w-full max-w-lg space-y-4 rounded-3xl border border-border bg-paper p-6 shadow-stationery-lg"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-champagne text-mocha">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-heading text-lg font-semibold text-mocha">
                {isEditing ? 'Edit Subject Details' : 'Create New Subject'}
              </h3>
              <p className="text-xs text-mocha-muted">
                {isEditing
                  ? 'Update subject details without changing existing evaluations.'
                  : 'New subjects start clean with the default 5-point rubric template.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close subject dialog"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-mocha-muted hover:bg-bg hover:text-mocha"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="subject-name-input"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Subject Name *
            </label>
            <input
              id="subject-name-input"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Java, AI/ML, DBMS"
              className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm font-medium text-mocha"
            />
          </div>

          <div>
            <label
              htmlFor="subject-code-input"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Course Code (Optional)
            </label>
            <input
              id="subject-code-input"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. BCS403"
              className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs text-mocha"
            />
          </div>

          <div>
            <label
              htmlFor="subject-class-input"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Class / Section
            </label>
            <input
              id="subject-class-input"
              type="text"
              value={classSection}
              onChange={(e) => setClassSection(e.target.value)}
              placeholder="e.g. B.Tech CSE • Sec A"
              className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs text-mocha"
            />
          </div>

          <div>
            <label
              htmlFor="subject-semester-input"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Semester / Academic Year
            </label>
            <input
              id="subject-semester-input"
              type="text"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="e.g. Sem 4 • 2026–27"
              className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs text-mocha"
            />
          </div>

          <div>
            <label
              htmlFor="subject-faculty-input"
              className="block text-[11px] font-semibold text-mocha-muted uppercase"
            >
              Faculty Name
            </label>
            <input
              id="subject-faculty-input"
              type="text"
              value={facultyName}
              onChange={(e) => setFacultyName(e.target.value)}
              placeholder="e.g. Dr. Ananya Rao"
              className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs text-mocha"
            />
          </div>
        </div>

        <div>
          <span className="block text-[11px] font-semibold text-mocha-muted uppercase">
            Palette Color Tag
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUBJECT_COLOR_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setColorTag(opt.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold text-mocha transition-all ${
                  colorTag === opt.id
                    ? 'border-mocha bg-paper ring-2 ring-mocha/20'
                    : 'border-border bg-bg hover:bg-paper'
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full border ${opt.swatchClass}`}
                />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-2xl border border-border bg-bg px-4 py-2 text-xs font-semibold text-mocha"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="btn-lift cursor-pointer rounded-2xl bg-mocha px-5 py-2 text-xs font-semibold text-ivory shadow-stationery disabled:opacity-45"
          >
            {isEditing ? 'Save Subject' : 'Create Subject'}
          </button>
        </div>
      </form>
    </div>
  );
}
