import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  BookOpen,
  ExternalLink,
  FileText,
  FolderOpen,
  PencilLine,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  SubjectFormModal,
  getSubjectColorMeta,
} from '../components/subjects/SubjectFormModal';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { getEffectiveScore } from '../lib/unifiedStore';
import type { Subject } from '../types/rubricheck';

export function SubjectsPage() {
  const {
    subjects,
    activeSubjectId,
    allSessions,
    allEvaluations,
    setActiveSubjectId,
    createSubject,
    updateSubject,
    archiveSubject,
    deleteSubject,
  } = useWorkspace();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [archiveFilter, setArchiveFilter] = useState<'active' | 'archived' | 'all'>(
    'active',
  );
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'students'>('recent');
  const [formOpen, setFormOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');

  const statsBySubject = useMemo(() => {
    const map = new Map<
      string,
      {
        sessionsCount: number;
        studentsEvaluated: number;
        avgScore: number | null;
        verifiedPct: number;
        lastActivity: string;
      }
    >();

    for (const subj of subjects) {
      const subjSessions = allSessions.filter((s) => s.subjectId === subj.id);
      const subjEvals = allEvaluations.filter((e) => e.subjectId === subj.id);
      const scored = subjEvals
        .map((e) => getEffectiveScore(e))
        .filter((v): v is number => v !== null);
      const avgScore =
        scored.length > 0
          ? Number(
              (scored.reduce((acc, v) => acc + v, 0) / scored.length).toFixed(
                2,
              ),
            )
          : null;
      const verifiedCount = subjEvals.filter(
        (e) => e.facultyStatus === 'verified',
      ).length;
      const verifiedPct =
        subjEvals.length > 0
          ? Math.round((verifiedCount / subjEvals.length) * 100)
          : 0;

      const timestamps = [
        subj.createdAt,
        ...subjSessions.map((s) => s.createdAt),
        ...subjEvals.map((e) => e.updatedAt || e.createdAt),
      ]
        .map((ts) => new Date(ts).getTime())
        .filter((n) => !Number.isNaN(n));

      const lastActivity =
        timestamps.length > 0
          ? new Date(Math.max(...timestamps)).toISOString()
          : subj.createdAt;

      map.set(subj.id, {
        sessionsCount: subjSessions.length,
        studentsEvaluated: subjEvals.length,
        avgScore,
        verifiedPct,
        lastActivity,
      });
    }

    return map;
  }, [allEvaluations, allSessions, subjects]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = subjects.filter((subj) => {
      if (archiveFilter === 'active' && subj.archived) return false;
      if (archiveFilter === 'archived' && !subj.archived) return false;
      if (q) {
        const hay = `${subj.name} ${subj.code} ${subj.classSection} ${subj.semester} ${subj.facultyName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const statA = statsBySubject.get(a.id);
      const statB = statsBySubject.get(b.id);
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'students') {
        return (statB?.studentsEvaluated ?? 0) - (statA?.studentsEvaluated ?? 0);
      }
      return (
        new Date(statB?.lastActivity ?? b.createdAt).getTime() -
        new Date(statA?.lastActivity ?? a.createdAt).getTime()
      );
    });
  }, [archiveFilter, searchQuery, sortBy, statsBySubject, subjects]);

  const defaultGeneralSubject = useMemo(
    () => subjects.find((s) => s.isDefaultGeneral && !s.archived) ?? null,
    [subjects],
  );

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteConfirmInput.trim() !== deleteTarget.name.trim()) return;
    const deletedName = deleteTarget.name;
    deleteSubject(deleteTarget.id);
    setDeleteTarget(null);
    setDeleteConfirmInput('');
    showToast({
      title: `Deleted subject "${deletedName}"`,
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
      {/* Top Bar */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-champagne/75 px-3 py-1 text-xs font-semibold text-mocha">
              <BookOpen className="h-3.5 w-3.5" />
              {subjects.filter((s) => !s.archived).length} Active Subject
              {subjects.filter((s) => !s.archived).length === 1 ? '' : 's'}
            </span>
            <h2 className="mt-2.5 font-heading text-2xl font-semibold text-mocha">
              Subjects &amp; Course History
            </h2>
            <p className="mt-1 text-sm text-mocha-muted">
              Every course keeps its own rubrics, exam sessions, student
              evaluations, and PDF reports strictly separated.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingSubject(null);
              setFormOpen(true);
            }}
            className="btn-lift inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery"
          >
            <Plus className="h-4 w-4" />
            + New subject
          </button>
        </div>

        {/* Controls */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-mocha-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subjects..."
                aria-label="Search subjects"
                className="w-56 rounded-xl border border-border bg-bg py-1.5 pr-3 pl-8 text-xs text-mocha placeholder:text-mocha-muted/70"
              />
            </div>

            <div
              role="group"
              aria-label="Filter subjects"
              className="inline-flex rounded-xl border border-border bg-bg p-0.5"
            >
              {[
                { id: 'active', label: 'Active' },
                { id: 'archived', label: 'Archived' },
                { id: 'all', label: 'All' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setArchiveFilter(tab.id as 'active' | 'archived' | 'all')
                  }
                  className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                    archiveFilter === tab.id
                      ? 'bg-mocha text-ivory'
                      : 'text-mocha hover:bg-champagne/45'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="subjects-sort"
              className="text-xs font-medium text-mocha-muted"
            >
              Sort by
            </label>
            <select
              id="subjects-sort"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'recent' | 'name' | 'students')
              }
              className="rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-mocha"
            >
              <option value="recent">Recent activity</option>
              <option value="name">Subject name</option>
              <option value="students">Most students</option>
            </select>
          </div>
        </div>
      </div>

      {/* Gentle Banner for Migrated "General" Subject */}
      {defaultGeneralSubject &&
        (statsBySubject.get(defaultGeneralSubject.id)?.studentsEvaluated ?? 0) >
          0 && (
          <div className="flex flex-col justify-between gap-3 rounded-3xl border border-mocha/30 bg-champagne/45 px-5 py-4 sm:flex-row sm:items-center">
            <p className="text-xs leading-relaxed text-mocha">
              <strong>Migrated records placed under &ldquo;General&rdquo;:</strong>{' '}
              You can rename <strong>General</strong> (for example, to{' '}
              <em>Java</em>) or move individual records to another subject in
              Batch Test.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingSubject(defaultGeneralSubject);
                setFormOpen(true);
              }}
              className="shrink-0 cursor-pointer rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne/75"
            >
              Rename General
            </button>
          </div>
        )}

      {/* Subject Cards Grid */}
      {filteredAndSorted.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-paper p-10 text-center shadow-stationery">
          <p className="font-heading text-lg font-semibold text-mocha">
            No matching subjects
          </p>
          <p className="mt-1 text-xs text-mocha-muted">
            Create a new subject or clear your search/archive filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingSubject(null);
              setFormOpen(true);
            }}
            className="btn-lift mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory"
          >
            <Plus className="h-3.5 w-3.5" />
            + New subject
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredAndSorted.map((subj) => {
            const isActive = subj.id === activeSubjectId;
            const colorMeta = getSubjectColorMeta(subj.colorTag);
            const stat = statsBySubject.get(subj.id) ?? {
              sessionsCount: 0,
              studentsEvaluated: 0,
              avgScore: null,
              verifiedPct: 0,
              lastActivity: subj.createdAt,
            };

            return (
              <article
                key={subj.id}
                className={`flex flex-col justify-between gap-4 rounded-3xl border p-5 shadow-stationery transition-shadow hover:shadow-stationery-md ${
                  isActive ? 'border-mocha bg-paper' : 'border-border bg-paper'
                }`}
              >
                <div className="space-y-3">
                  <div
                    className={`rounded-2xl border border-border p-4 ${colorMeta.cardBgClass}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`h-2.5 w-2.5 rounded-full border ${colorMeta.swatchClass}`}
                          />
                          {subj.code && (
                            <span className="rounded-md bg-paper/90 px-2 py-0.5 text-[10px] font-semibold text-mocha">
                              {subj.code}
                            </span>
                          )}
                          {isActive && (
                            <span className="rounded-full bg-mocha px-2 py-0.5 text-[10px] font-semibold text-ivory">
                              Active
                            </span>
                          )}
                          {subj.archived && (
                            <span className="rounded-full border border-border bg-paper px-2 py-0.5 text-[10px] font-semibold text-mocha-muted">
                              Archived
                            </span>
                          )}
                        </div>
                        <Link
                          to={`/subjects/${subj.id}`}
                          className="mt-1.5 block font-heading text-xl font-semibold text-mocha hover:underline"
                        >
                          {subj.name}
                        </Link>
                      </div>
                    </div>

                    <p className="mt-1 text-xs text-mocha-muted">
                      {[subj.classSection, subj.semester, subj.facultyName]
                        .filter(Boolean)
                        .join(' · ') || 'No class or semester set yet'}
                    </p>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-border bg-bg p-2.5">
                      <p className="text-[10px] font-semibold text-mocha-muted uppercase">
                        Sessions
                      </p>
                      <p className="mt-0.5 font-heading text-lg font-semibold text-mocha tabular-nums">
                        {stat.sessionsCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-bg p-2.5">
                      <p className="text-[10px] font-semibold text-mocha-muted uppercase">
                        Students
                      </p>
                      <p className="mt-0.5 font-heading text-lg font-semibold text-mocha tabular-nums">
                        {stat.studentsEvaluated}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-bg p-2.5">
                      <p className="text-[10px] font-semibold text-mocha-muted uppercase">
                        Avg Score
                      </p>
                      <p className="mt-0.5 font-heading text-lg font-semibold text-mocha tabular-nums">
                        {stat.avgScore !== null ? `${stat.avgScore} / 5` : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-bg p-2.5">
                      <p className="text-[10px] font-semibold text-mocha-muted uppercase">
                        Verified
                      </p>
                      <p className="mt-0.5 font-heading text-lg font-semibold text-mocha tabular-nums">
                        {stat.verifiedPct}%
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] text-mocha-muted tabular-nums">
                    Last activity:{' '}
                    {new Date(stat.lastActivity).toLocaleDateString()}
                  </p>
                </div>

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSubjectId(subj.id);
                        showToast({
                          title: `Switched active subject to "${subj.name}"`,
                          tone: 'success',
                        });
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isActive
                          ? 'border border-border bg-champagne text-mocha'
                          : 'bg-mocha text-ivory shadow-stationery hover:opacity-95'
                      }`}
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      {isActive ? 'Active' : 'Open'}
                    </button>

                    <Link
                      to={`/subjects/${subj.id}`}
                      aria-label={`Open ${subj.name} details`}
                      className="inline-flex items-center gap-1 rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne/45"
                    >
                      Sessions
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSubject(subj);
                        setFormOpen(true);
                      }}
                      aria-label={`Edit ${subj.name}`}
                      title="Edit subject"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-mocha hover:bg-champagne/55"
                    >
                      <PencilLine className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        archiveSubject(subj.id, !subj.archived);
                        showToast({
                          title: subj.archived
                            ? `Restored "${subj.name}"`
                            : `Archived "${subj.name}"`,
                          tone: 'info',
                        });
                      }}
                      aria-label={
                        subj.archived
                          ? `Restore ${subj.name}`
                          : `Archive ${subj.name}`
                      }
                      title={subj.archived ? 'Restore subject' : 'Archive subject'}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-mocha hover:bg-champagne/55"
                    >
                      {subj.archived ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeleteTarget(subj);
                        setDeleteConfirmInput('');
                      }}
                      aria-label={`Delete ${subj.name}`}
                      title="Delete subject"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-mocha-muted hover:bg-blush/65 hover:text-mocha"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Subject Modal */}
      <SubjectFormModal
        open={formOpen}
        initialSubject={editingSubject}
        onClose={() => {
          setFormOpen(false);
          setEditingSubject(null);
        }}
        onSubmit={(values) => {
          if (editingSubject) {
            updateSubject(editingSubject.id, values);
            showToast({
              title: `Updated "${values.name}"`,
              tone: 'success',
            });
          } else {
            const created = createSubject(values);
            showToast({
              title: `Subject "${created.name}" created`,
              description: 'Started empty with the default rubric template.',
              tone: 'success',
            });
          }
        }}
      />

      {/* Delete Subject Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Delete subject ${deleteTarget.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-mocha/35 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-mocha/40 bg-paper p-6 shadow-stationery-lg">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-mocha" />
              <div>
                <h4 className="font-heading text-lg font-semibold text-mocha">
                  Delete &ldquo;{deleteTarget.name}&rdquo;?
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-mocha-muted">
                  This permanently removes this subject along with its{' '}
                  {statsBySubject.get(deleteTarget.id)?.sessionsCount ?? 0}{' '}
                  sessions and{' '}
                  {statsBySubject.get(deleteTarget.id)?.studentsEvaluated ?? 0}{' '}
                  evaluation records.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const id = deleteTarget.id;
                setDeleteTarget(null);
                navigate(
                  `/records-pdf?scope=subject&subjectId=${encodeURIComponent(id)}&answers=1&corrections=1&unverified=1`,
                );
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-border bg-champagne/80 px-4 py-2 text-xs font-semibold text-mocha hover:bg-champagne"
            >
              <FileText className="h-4 w-4" />
              Download Records PDF first
            </button>

            <div>
              <label
                htmlFor="confirm-delete-subject"
                className="block text-xs font-semibold text-mocha"
              >
                Type <code>{deleteTarget.name}</code> to confirm deletion
              </label>
              <input
                id="confirm-delete-subject"
                type="text"
                value={deleteConfirmInput}
                onChange={(e) => setDeleteConfirmInput(e.target.value)}
                placeholder={deleteTarget.name}
                className="mt-1.5 w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm font-semibold text-mocha"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="cursor-pointer rounded-2xl border border-border bg-bg px-4 py-2 text-xs font-semibold text-mocha"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  deleteConfirmInput.trim() !== deleteTarget.name.trim()
                }
                onClick={handleConfirmDelete}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Subject
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
}
