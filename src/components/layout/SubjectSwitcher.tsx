import { BookOpen, Check, ChevronDown, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  SubjectFormModal,
  getSubjectColorMeta,
} from '../subjects/SubjectFormModal';

export function SubjectSwitcher() {
  const {
    subjects,
    activeSubject,
    allEvaluations,
    setActiveSubjectId,
    createSubject,
  } = useWorkspace();
  const { showToast } = useToast();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const countsBySubject = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of allEvaluations) {
      counts.set(ev.subjectId, (counts.get(ev.subjectId) ?? 0) + 1);
    }
    return counts;
  }, [allEvaluations]);

  const visibleSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjects.filter((s) => {
      if (s.archived && s.id !== activeSubject.id) return false;
      if (!q) return true;
      return `${s.name} ${s.code} ${s.classSection}`.toLowerCase().includes(q);
    });
  }, [activeSubject.id, search, subjects]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Active subject: ${activeSubject.name}`}
        className="btn-lift inline-flex max-w-[100px] cursor-pointer items-center gap-1.5 rounded-2xl border border-mocha/25 bg-blush/85 px-2 py-1.5 text-[11px] font-semibold text-mocha shadow-stationery transition-colors hover:bg-blush sm:max-w-[200px] sm:px-3 sm:py-2 sm:text-xs"
      >
        <BookOpen className="h-3.5 w-3.5 shrink-0 text-mocha" />
        <span className="truncate">{activeSubject.name}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-mocha-muted" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Switch active subject"
          className="absolute right-0 mt-2 w-72 rounded-2xl border border-border bg-paper p-2.5 shadow-stationery-lg"
        >
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-mocha-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subjects..."
              aria-label="Search subjects in switcher"
              className="w-full rounded-xl border border-border bg-bg py-1.5 pr-2.5 pl-8 text-xs text-mocha placeholder:text-mocha-muted/70"
            />
          </div>

          <div className="max-h-60 space-y-1 overflow-y-auto">
            {visibleSubjects.length === 0 ? (
              <p className="px-2 py-3 text-center text-xs text-mocha-muted">
                No matching subjects
              </p>
            ) : (
              visibleSubjects.map((subj) => {
                const isSelected = subj.id === activeSubject.id;
                const colorMeta = getSubjectColorMeta(subj.colorTag);
                const count = countsBySubject.get(subj.id) ?? 0;

                return (
                  <button
                    key={subj.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setActiveSubjectId(subj.id);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-champagne/75 font-semibold text-mocha'
                        : 'text-mocha hover:bg-bg'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full border ${colorMeta.swatchClass}`}
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{subj.name}</p>
                        {(subj.code || subj.classSection) && (
                          <p className="truncate text-[10px] text-mocha-muted">
                            {[subj.code, subj.classSection]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="rounded-full border border-border bg-paper px-1.5 py-0.5 text-[10px] text-mocha-muted tabular-nums">
                        {count}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-mocha" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-2 border-t border-border pt-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setCreateModalOpen(true);
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-mocha px-3 py-2 text-xs font-semibold text-ivory shadow-stationery hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              + New subject
            </button>
          </div>
        </div>
      )}

      <SubjectFormModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={(values) => {
          const created = createSubject(values);
          showToast({
            title: `Subject "${created.name}" created`,
            description: 'Started empty with the default rubric template.',
            tone: 'success',
          });
        }}
      />
    </div>
  );
}
