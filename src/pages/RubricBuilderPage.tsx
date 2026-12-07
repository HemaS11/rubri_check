import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScoreRing } from '../components/ui/ScoreRing';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { createDefaultRubric } from '../lib/storage';
import type { Rubric, RubricCriterion } from '../types/rubricheck';

const TARGET_TOTAL = 5;

export function RubricBuilderPage() {
  const {
    activeSubject,
    rubric,
    subjectRubrics,
    setRubric,
    resetRubricToDefault,
  } = useWorkspace();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [draft, setDraft] = useState<Rubric>(rubric);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraft(rubric);
  }, [rubric]);

  const totalPoints = useMemo(
    () =>
      Number(
        draft.criteria
          .reduce((sum, item) => sum + (Number.isFinite(item.max) ? item.max : 0), 0)
          .toFixed(2),
      ),
    [draft.criteria],
  );

  const isTotalValid = Math.abs(totalPoints - TARGET_TOTAL) < 0.001;
  const hasEmptyFields =
    draft.question.trim().length === 0 ||
    draft.criteria.some((c) => c.name.trim().length === 0);
  const canActivate = isTotalValid && !hasEmptyFields && draft.criteria.length > 0;

  const updateCriterion = (
    id: string,
    patch: Partial<RubricCriterion>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
    setStatusMessage(null);
  };

  const adjustMax = (id: string, delta: number) => {
    setDraft((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => {
        if (c.id !== id) return c;
        const next = Math.max(0.5, Math.min(5, Math.round((c.max + delta) * 2) / 2));
        return { ...c, max: next };
      }),
    }));
    setStatusMessage(null);
  };

  const addCriterion = () => {
    const nextIndex = draft.criteria.length + 1;
    const remaining = Math.max(0.5, Math.min(2, TARGET_TOTAL - totalPoints));
    const newCriterion: RubricCriterion = {
      id: `crit-${Date.now()}-${nextIndex}`,
      name: `Criterion ${nextIndex}`,
      max: remaining > 0 ? remaining : 1,
      fullDescriptor: 'Demonstrates complete, accurate mastery with concrete support.',
      halfDescriptor: 'Covers core idea partially with minor omissions.',
      zeroDescriptor: 'Missing, inaccurate, or unsupported.',
    };
    setDraft((prev) => ({
      ...prev,
      criteria: [...prev.criteria, newCriterion],
    }));
    setStatusMessage(null);
  };

  const removeCriterion = (id: string) => {
    if (draft.criteria.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      criteria: prev.criteria.filter((c) => c.id !== id),
    }));
    setStatusMessage(null);
  };

  const handleSave = () => {
    if (!canActivate) return;
    setRubric({
      ...draft,
      id: draft.id || `rubric-${activeSubject.id}-${Date.now()}`,
      subjectId: activeSubject.id,
    });
    setStatusMessage('Rubric saved and active for Evaluate.');
    showToast({
      title: 'Rubric saved',
      description: `"${draft.question}" (${draft.criteria.length} criteria, 5 pts) is active.`,
      tone: 'success',
    });
  };

  const handleReset = () => {
    resetRubricToDefault();
    setDraft(createDefaultRubric());
    setStatusMessage('Preloaded "Explain polymorphism in Java" rubric restored.');
    showToast({
      title: 'Default rubric restored',
      description: 'Explain polymorphism in Java (Definition 2, Example 2, Use 1).',
      tone: 'info',
    });
  };

  const handleGoToEvaluate = () => {
    if (canActivate) {
      setRubric(draft);
      navigate('/evaluate');
    }
  };

  const delta = Number((TARGET_TOTAL - totalPoints).toFixed(2));

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-6"
    >
      {/* Top summary & live 5-point ring */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-mocha/25 bg-blush/75 px-3 py-1 text-xs font-semibold text-mocha">
                {activeSubject.name}
                {activeSubject.code ? ` (${activeSubject.code})` : ''}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-champagne/75 px-3 py-1 text-xs font-semibold text-mocha">
                Criteria Architecture • Fixed 5-Point Scale
              </span>
            </div>
            <h2 className="mt-3 font-heading text-2xl font-semibold text-mocha sm:text-3xl">
              Design Your Grading Rubric
            </h2>
            {subjectRubrics.length > 1 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-mocha-muted uppercase">
                  Saved questions in {activeSubject.name}:
                </span>
                {subjectRubrics.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setDraft(item);
                      setRubric(item);
                    }}
                    className={`cursor-pointer rounded-xl border px-2.5 py-1 text-xs font-medium transition-colors ${
                      item.id === rubric.id
                        ? 'border-mocha bg-mocha text-ivory'
                        : 'border-border bg-bg text-mocha hover:bg-champagne/55'
                    }`}
                  >
                    {item.question}
                  </button>
                ))}
              </div>
            )}
            <p className="mt-2 text-sm leading-relaxed text-mocha-muted">
              Define the prompt question and dynamic scoring criteria with full,
              partial, and zero-mark descriptors. Total criterion weights must
              equal <span className="font-semibold text-mocha">5 points</span>{' '}
              before running evaluations.
            </p>
          </div>

          {/* Animated Progress Ring + Status */}
          <div className="flex items-center gap-5 rounded-2xl border border-border bg-bg p-4 shadow-stationery">
            <ScoreRing
              value={totalPoints}
              max={TARGET_TOTAL}
              size={104}
              strokeWidth={10}
              label="Total pts"
              tone={isTotalValid ? 'mocha' : 'warning'}
            />

            <div className="min-w-[175px]">
              <p className="text-xs font-semibold tracking-wide text-mocha-muted uppercase">
                Point Budget
              </p>
              <p className="mt-1 font-heading text-lg font-semibold text-mocha tabular-nums">
                {totalPoints} / {TARGET_TOTAL} points
              </p>
              {isTotalValid ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-mocha">
                  <CheckCircle2 className="h-3.5 w-3.5 text-mocha" />
                  Balanced for evaluation
                </p>
              ) : (
                <p className="mt-1 text-xs font-semibold text-mocha">
                  {delta > 0
                    ? `Add ${delta} pt${delta === 1 ? '' : 's'} to reach 5`
                    : `Remove ${Math.abs(delta)} pt${Math.abs(delta) === 1 ? '' : 's'} to equal 5`}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Validation warning banner when total !== 5 */}
        <AnimatePresence>
          {(!isTotalValid || hasEmptyFields) && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              role="alert"
              className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-mocha bg-blush/70 px-4 py-3 text-sm text-mocha sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-2.5 sm:items-center">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-mocha sm:mt-0" />
                <span>
                  {!isTotalValid
                    ? `Rubric total is currently ${totalPoints} / 5. Adjust criterion weights so the total equals exactly 5 points.`
                    : 'Please provide a question and a name for every criterion.'}
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-mocha tabular-nums">
                Target: 5.0 pts
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Question & Course Context */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="md:col-span-1">
            <label
              htmlFor="rubric-title"
              className="block text-xs font-semibold tracking-wide text-mocha-muted uppercase"
            >
              Course / Assessment Label
            </label>
            <input
              id="rubric-title"
              type="text"
              value={draft.title}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, title: e.target.value }));
                setStatusMessage(null);
              }}
              placeholder="e.g. CS204 • Midterm Q2"
              className="mt-2 w-full rounded-2xl border border-border bg-bg px-4 py-2.5 text-sm text-mocha placeholder:text-mocha-muted/65 focus:border-mocha focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="rubric-question"
              className="block text-xs font-semibold tracking-wide text-mocha-muted uppercase"
            >
              Exam / Assignment Question
            </label>
            <input
              id="rubric-question"
              type="text"
              value={draft.question}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, question: e.target.value }));
                setStatusMessage(null);
              }}
              placeholder="Enter the exact question students answered..."
              className="mt-2 w-full rounded-2xl border border-border bg-bg px-4 py-2.5 text-sm font-medium text-mocha placeholder:text-mocha-muted/65 focus:border-mocha focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Dynamic Criteria List */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-xl font-semibold text-mocha">
              Rubric Criteria ({draft.criteria.length})
            </h3>
            <p className="text-xs text-mocha-muted">
              Each criterion defines full, partial (half), and zero-mark anchors.
            </p>
          </div>

          <button
            type="button"
            onClick={addCriterion}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-border bg-champagne/80 px-4 py-2 text-sm font-semibold text-mocha shadow-stationery transition-colors hover:bg-champagne"
          >
            <Plus className="h-4 w-4" />
            Add Criterion
          </button>
        </div>

        <AnimatePresence initial={false}>
          {draft.criteria.map((criterion, index) => (
            <motion.div
              key={criterion.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="rounded-3xl border border-border bg-paper p-5 shadow-stationery sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blush/70 text-xs font-semibold text-mocha tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor={`crit-name-${criterion.id}`}
                      className="sr-only"
                    >
                      Criterion Name
                    </label>
                    <input
                      id={`crit-name-${criterion.id}`}
                      type="text"
                      value={criterion.name}
                      onChange={(e) =>
                        updateCriterion(criterion.id, { name: e.target.value })
                      }
                      placeholder="Criterion name"
                      className="w-full rounded-xl border border-border bg-bg px-3 py-1.5 font-heading text-base font-semibold text-mocha focus:border-mocha focus:outline-none sm:max-w-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <div className="flex items-center gap-2 rounded-2xl border border-border bg-bg px-2.5 py-1">
                    <span className="text-xs font-medium text-mocha-muted">
                      Max pts
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustMax(criterion.id, -0.5)}
                      aria-label={`Decrease max points for ${criterion.name}`}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-border bg-paper text-sm font-semibold text-mocha hover:bg-blush/50"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={0.5}
                      max={5}
                      step={0.5}
                      aria-label={`Max points for ${criterion.name}`}
                      value={criterion.max}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        updateCriterion(criterion.id, {
                          max: Number.isNaN(val) ? 0 : Math.max(0, Math.min(5, val)),
                        });
                      }}
                      className="w-12 bg-transparent text-center text-sm font-semibold text-mocha tabular-nums focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => adjustMax(criterion.id, 0.5)}
                      aria-label={`Increase max points for ${criterion.name}`}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-border bg-paper text-sm font-semibold text-mocha hover:bg-champagne/70"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeCriterion(criterion.id)}
                    disabled={draft.criteria.length <= 1}
                    aria-label={`Remove ${criterion.name}`}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl border border-border bg-bg text-mocha-muted transition-colors hover:bg-blush/65 hover:text-mocha disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-border bg-champagne/35 p-3.5">
                  <label
                    htmlFor={`crit-full-${criterion.id}`}
                    className="flex items-center justify-between text-xs font-semibold text-mocha"
                  >
                    <span>Full Credit Descriptor</span>
                    <span className="tabular-nums">{criterion.max} pts</span>
                  </label>
                  <textarea
                    id={`crit-full-${criterion.id}`}
                    rows={3}
                    value={criterion.fullDescriptor}
                    onChange={(e) =>
                      updateCriterion(criterion.id, {
                        fullDescriptor: e.target.value,
                      })
                    }
                    className="mt-2 w-full resize-none rounded-xl border border-border bg-paper p-2.5 text-xs leading-relaxed text-mocha focus:border-mocha focus:outline-none"
                  />
                </div>

                <div className="rounded-2xl border border-border bg-bg p-3.5">
                  <label
                    htmlFor={`crit-half-${criterion.id}`}
                    className="flex items-center justify-between text-xs font-semibold text-mocha"
                  >
                    <span>Partial / Half Descriptor</span>
                    <span className="tabular-nums">
                      {(Math.round(criterion.max * 0.5 * 2) / 2).toString()} pts
                    </span>
                  </label>
                  <textarea
                    id={`crit-half-${criterion.id}`}
                    rows={3}
                    value={criterion.halfDescriptor}
                    onChange={(e) =>
                      updateCriterion(criterion.id, {
                        halfDescriptor: e.target.value,
                      })
                    }
                    className="mt-2 w-full resize-none rounded-xl border border-border bg-paper p-2.5 text-xs leading-relaxed text-mocha focus:border-mocha focus:outline-none"
                  />
                </div>

                <div className="rounded-2xl border border-border bg-blush/30 p-3.5">
                  <label
                    htmlFor={`crit-zero-${criterion.id}`}
                    className="flex items-center justify-between text-xs font-semibold text-mocha"
                  >
                    <span>Zero Credit Descriptor</span>
                    <span className="tabular-nums">0 pts</span>
                  </label>
                  <textarea
                    id={`crit-zero-${criterion.id}`}
                    rows={3}
                    value={criterion.zeroDescriptor}
                    onChange={(e) =>
                      updateCriterion(criterion.id, {
                        zeroDescriptor: e.target.value,
                      })
                    }
                    className="mt-2 w-full resize-none rounded-xl border border-border bg-paper p-2.5 text-xs leading-relaxed text-mocha focus:border-mocha focus:outline-none"
                  />
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-3xl border border-border bg-paper p-5 shadow-stationery sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-border bg-bg px-4 py-2.5 text-sm font-medium text-mocha transition-colors hover:bg-blush/45"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>

          {statusMessage && (
            <span className="text-xs font-medium text-mocha">
              {statusMessage}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={!canActivate}
            className="cursor-pointer rounded-2xl border border-border bg-champagne px-5 py-2.5 text-sm font-semibold text-mocha shadow-stationery transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Save Rubric
          </button>

          <button
            type="button"
            onClick={handleGoToEvaluate}
            disabled={!canActivate}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Use in Evaluate
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </motion.section>
  );
}
