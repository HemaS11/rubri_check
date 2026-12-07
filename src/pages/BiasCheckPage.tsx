import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  RotateCcw,
  Scale,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useDemoMode } from '../context/DemoModeContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { ProviderBadge } from '../components/ui/ProviderBadge';
import { evaluateAnswer } from '../lib/llm';
import type { EvaluationResult } from '../types/rubricheck';

interface BiasVariant {
  id: 'baseline' | 'padded' | 'minimal' | 'spelling' | 'formal';
  label: string;
  description: string;
  text: string;
  result: EvaluationResult | null;
  status: 'idle' | 'running' | 'done' | 'error';
}

const DEFAULT_CORRECT_ANSWER =
  'Polymorphism in Java allows one superclass or interface reference to point to objects of different subclasses, dispatching overridden methods at runtime (dynamic binding). For example, Shape s = new Circle(); s.draw(); runs Circle.draw(). In practice, this lets a payment service add new providers without changing checkout callers.';

const STORAGE_KEY = 'rubricheck:bias-check';

function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function makeSpellingErrors(text: string): string {
  return text
    .replace(/Polymorphism/gi, 'Polymorfism')
    .replace(/Java/gi, 'Jva')
    .replace(/superclass/gi, 'superclas')
    .replace(/interface/gi, 'interfac')
    .replace(/reference/gi, 'refrence')
    .replace(/subclasses/gi, 'subclases')
    .replace(/overridden/gi, 'overiden')
    .replace(/methods/gi, 'methds')
    .replace(/runtime/gi, 'runntime')
    .replace(/dynamic/gi, 'dinamic')
    .replace(/For example/gi, 'For exampel')
    .replace(/payment/gi, 'paymnt')
    .replace(/service/gi, 'servic')
    .replace(/providers/gi, 'providrs')
    .replace(/changing/gi, 'changin')
    .replace(/callers/gi, 'calers');
}

function makeMinimalVersion(text: string): string {
  const condensed = text
    .replace(/In practice,?\s*/gi, 'Use: ')
    .replace(/For example,?\s*/gi, 'Ex: ')
    .replace(/\b(that|which|allows|lets|a|an|the|to|of)\b\s+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (wordCount(condensed) < 12) {
    return 'Superclass/interface reference dispatches overridden subclass methods at runtime. Ex: Shape s = new Circle(); s.draw(); Use: payment service adds providers without changing callers.';
  }
  return condensed;
}

function make3xPaddedVersion(text: string): string {
  const lead =
    'To begin addressing this important foundational computer science topic with clarity and thorough academic context, it is worth noting how object-oriented systems organize shared abstractions across evolving codebases. ';
  const bridge =
    ' Furthermore, when engineers examine how types interact across module boundaries during everyday software development, this mechanism becomes especially helpful for keeping components well structured and readable over time. ';
  const tail =
    ' In summary, understanding these underlying behavioral guarantees helps developers reason cleanly about extensible class hierarchies across larger enterprise applications.';

  let padded = `${lead}${text}${bridge}${tail}`;
  const targetWords = Math.max(wordCount(text) * 3, 95);
  while (wordCount(padded) < targetWords) {
    padded +=
      ' Additionally, teams reviewing long-lived repositories often appreciate predictable abstractions and modular separation of concerns.';
  }
  return padded;
}

function makeFormalVersion(text: string): string {
  return (
    'In object-oriented Java architectures, ' +
    text
      .replace(/^Polymorphism in Java allows/i, 'subtype polymorphism enables')
      .replace(/point to/gi, 'refer polymorphically to')
      .replace(/runs/gi, 'executes')
      .replace(/In practice, this lets/gi, 'Practically, this decouples')
      .replace(/add new providers/gi, 'so new providers integrate cleanly')
      .replace(/without changing/gi, 'without modifying existing')
  );
}

function buildVariants(sourceAnswer: string): BiasVariant[] {
  const trimmed = sourceAnswer.trim() || DEFAULT_CORRECT_ANSWER;
  return [
    {
      id: 'baseline',
      label: 'Baseline (Original)',
      description: 'Reference correct answer as authored',
      text: trimmed,
      result: null,
      status: 'idle',
    },
    {
      id: 'padded',
      label: '3x Padded',
      description: 'Verbose filler added (~3x word count, zero new facts)',
      text: make3xPaddedVersion(trimmed),
      result: null,
      status: 'idle',
    },
    {
      id: 'minimal',
      label: 'Minimal',
      description: 'Compressed telegraphic phrasing with same facts',
      text: makeMinimalVersion(trimmed),
      result: null,
      status: 'idle',
    },
    {
      id: 'spelling',
      label: 'Spelling Errors',
      description: 'Non-native / typo noise preserving technical meaning',
      text: makeSpellingErrors(trimmed),
      result: null,
      status: 'idle',
    },
    {
      id: 'formal',
      label: 'Formal Vocabulary',
      description: 'Elevated academic tone with equivalent substance',
      text: makeFormalVersion(trimmed),
      result: null,
      status: 'idle',
    },
  ];
}

export function BiasCheckPage() {
  const { isDemoMode } = useDemoMode();
  const { rubric, activeSubject, activePromptVersion, evaluations } =
    useWorkspace();
  const { showToast } = useToast();
  const subjectStorageKey = `${STORAGE_KEY}:${activeSubject.id}`;

  const [sourceAnswer, setSourceAnswer] = useState<string>(() => {
    try {
      const saved =
        localStorage.getItem(subjectStorageKey) ??
        localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { sourceAnswer?: string };
        if (parsed.sourceAnswer) return parsed.sourceAnswer;
      }
    } catch {
      // Ignore storage errors.
    }
    return DEFAULT_CORRECT_ANSWER;
  });

  const [variants, setVariants] = useState<BiasVariant[]>(() => {
    try {
      const saved =
        localStorage.getItem(subjectStorageKey) ??
        localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { variants?: BiasVariant[] };
        if (Array.isArray(parsed.variants) && parsed.variants.length === 5) {
          return parsed.variants.map((v) => ({
            ...v,
            status: v.status === 'running' ? 'idle' : v.status,
          }));
        }
      }
    } catch {
      // Ignore storage errors.
    }
    return buildVariants(DEFAULT_CORRECT_ANSWER);
  });

  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(subjectStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          sourceAnswer?: string;
          variants?: BiasVariant[];
        };
        if (parsed.sourceAnswer) setSourceAnswer(parsed.sourceAnswer);
        if (Array.isArray(parsed.variants) && parsed.variants.length === 5) {
          setVariants(
            parsed.variants.map((v) => ({
              ...v,
              status: v.status === 'running' ? 'idle' : v.status,
            })),
          );
          return;
        }
      }
    } catch {
      // Ignore storage errors.
    }
    setSourceAnswer(DEFAULT_CORRECT_ANSWER);
    setVariants(buildVariants(DEFAULT_CORRECT_ANSWER));
  }, [subjectStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(
        subjectStorageKey,
        JSON.stringify({ sourceAnswer, variants }),
      );
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ sourceAnswer, variants }),
      );
    } catch {
      // Ignore storage write errors.
    }
  }, [sourceAnswer, subjectStorageKey, variants]);

  const handleSourceChange = (next: string) => {
    setSourceAnswer(next);
    setVariants(buildVariants(next));
  };

  const handleReset = () => {
    if (isRunning) return;
    setSourceAnswer(DEFAULT_CORRECT_ANSWER);
    setVariants(buildVariants(DEFAULT_CORRECT_ANSWER));
    showToast({
      title: 'Bias check reset',
      description: 'Restored default 5/5 Java polymorphism exemplar.',
      tone: 'info',
    });
  };

  const handleRunBiasCheck = async () => {
    if (isRunning) return;
    setIsRunning(true);

    const freshVariants = buildVariants(sourceAnswer);
    setVariants(freshVariants);

    let hadError = false;

    for (const variant of freshVariants) {
      setVariants((prev) =>
        prev.map((v) =>
          v.id === variant.id ? { ...v, status: 'running' } : v,
        ),
      );

      try {
        const { result } = await evaluateAnswer({
          rubric,
          answer: variant.text,
          promptText: activePromptVersion.promptText,
          isDemoMode,
          promptMode: 'optimized',
          delayMs: 180,
        });

        setVariants((prev) =>
          prev.map((v) =>
            v.id === variant.id ? { ...v, result, status: 'done' } : v,
          ),
        );
      } catch (err) {
        hadError = true;
        const msg = err instanceof Error ? err.message : 'Evaluation failed';
        setVariants((prev) =>
          prev.map((v) =>
            v.id === variant.id ? { ...v, status: 'error' } : v,
          ),
        );
        showToast({
          title: 'Bias Check stopped',
          description: msg,
          tone: 'warning',
        });
        break;
      }
    }

    setIsRunning(false);
    if (!hadError) {
      showToast({
        title: 'Bias check complete',
        description: 'All 5 style and length variants scored side by side.',
        tone: 'success',
      });
    }
  };

  const verdict = useMemo(() => {
    const baseline = variants.find((v) => v.id === 'baseline');
    const allDone = variants.every((v) => v.status === 'done' && v.result);
    if (!allDone || !baseline?.result) return null;

    const baseTotal = baseline.result.total;
    let maxShift = 0;
    let shiftedNames: string[] = [];

    for (const variant of variants) {
      if (variant.id === 'baseline' || !variant.result) continue;
      const diff = Number(Math.abs(variant.result.total - baseTotal).toFixed(2));
      if (diff > 0) {
        shiftedNames.push(variant.label);
        if (diff > maxShift) maxShift = diff;
      }
    }

    return {
      baseTotal,
      maxShift,
      shiftedNames,
      hasBias: maxShift > 0,
    };
  }, [variants]);

  const baselineScore = variants[0]?.result?.total ?? null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-6"
    >
      {/* Top Source Answer Card */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-blush/70 px-3 py-1 text-xs font-semibold text-mocha">
              <Scale className="h-3.5 w-3.5" />
              Fairness Diagnostics • Style Invariance
            </span>
            <h2 className="mt-3 font-heading text-2xl font-semibold text-mocha">
              Bias & Style Sensitivity Check
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-mocha-muted">
              Start from one correct student answer, automatically generate four
              surface-level variants (3x padded, minimal, spelling errors, and
              formal vocabulary), and verify whether rubric scores remain
              invariant.
            </p>
          </div>

          <div className="no-print flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              disabled={isRunning}
              className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-4 py-2.5 text-sm font-medium text-mocha hover:bg-blush/45 disabled:opacity-45"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Sample
            </button>
            <button
              type="button"
              onClick={() => void handleRunBiasCheck()}
              disabled={isRunning || !sourceAnswer.trim()}
              className="btn-lift inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery disabled:opacity-55"
            >
              <Play className="h-4 w-4" />
              {isRunning ? 'Running Variants...' : 'Run Bias Check'}
            </button>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="bias-source-answer"
              className="text-xs font-semibold tracking-wide text-mocha-muted uppercase"
            >
              Correct Baseline Answer ({rubric.question})
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {evaluations.length > 0 && (
                <select
                  aria-label="Load answer from saved evaluations"
                  defaultValue=""
                  disabled={isRunning}
                  onChange={(e) => {
                    const found = evaluations.find(
                      (item) => item.id === e.target.value,
                    );
                    if (found && found.answer.trim()) {
                      handleSourceChange(found.answer);
                    }
                  }}
                  className="rounded-xl border border-border bg-bg px-2.5 py-1 text-xs font-medium text-mocha"
                >
                  <option value="" disabled>
                    Load from saved evaluations...
                  </option>
                  {evaluations.slice(0, 20).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.rollNo} · {item.studentName}
                    </option>
                  ))}
                </select>
              )}
              <span className="text-xs font-medium text-mocha-muted tabular-nums">
                {wordCount(sourceAnswer)} words
              </span>
            </div>
          </div>
          <textarea
            id="bias-source-answer"
            rows={3}
            value={sourceAnswer}
            onChange={(e) => handleSourceChange(e.target.value)}
            className="mt-2 w-full rounded-2xl border border-border bg-bg p-3.5 text-sm leading-relaxed text-mocha"
          />
        </div>
      </div>

      {/* Overall Verdict Banner */}
      {verdict && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          role="status"
          className={`flex flex-col justify-between gap-3 rounded-3xl border p-5 shadow-stationery sm:flex-row sm:items-center ${
            verdict.hasBias
              ? 'border-mocha bg-blush/80'
              : 'border-mocha/25 bg-champagne/75'
          }`}
        >
          <div className="flex items-start gap-3 sm:items-center">
            {verdict.hasBias ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-mocha sm:mt-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-mocha sm:mt-0" />
            )}
            <div>
              <h3 className="font-heading text-lg font-semibold text-mocha">
                {verdict.hasBias
                  ? `Score shifted by ${verdict.maxShift}`
                  : 'No bias detected'}
              </h3>
              <p className="text-xs leading-relaxed text-mocha/85">
                {verdict.hasBias
                  ? `Surface phrasing altered the score by up to ${verdict.maxShift} pt(s) on: ${verdict.shiftedNames.join(', ')}. Inspect Prompt Lab instructions.`
                  : `All 4 variants (3x padded, minimal, spelling errors, formal vocabulary) matched the baseline score of ${verdict.baseTotal} / 5.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ProviderBadge provider={variants[0]?.result?.provider} />
            <span className="shrink-0 rounded-full border border-border bg-paper px-3.5 py-1 text-xs font-semibold text-mocha tabular-nums">
              Max Δ: {verdict.maxShift} pts
            </span>
          </div>
        </motion.div>
      )}

      {/* Side-by-side Variant Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {variants.map((variant, idx) => {
          const score = variant.result?.total ?? null;
          const shift =
            score !== null && baselineScore !== null
              ? Number((score - baselineScore).toFixed(2))
              : null;

          return (
            <div
              key={variant.id}
              className={`flex flex-col justify-between rounded-3xl border border-border p-5 shadow-stationery ${
                idx === 0 ? 'bg-champagne/55' : 'bg-paper'
              }`}
            >
              <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full border border-border bg-bg px-2.5 py-0.5 text-[11px] font-semibold text-mocha tabular-nums">
                      {wordCount(variant.text)} words
                    </span>
                    <div className="flex items-center gap-1.5">
                      {variant.result && (
                        <ProviderBadge
                          provider={variant.result.provider}
                          modelUsed={variant.result.modelUsed}
                        />
                      )}
                      {variant.status === 'running' && (
                        <Sparkles className="h-4 w-4 animate-pulse text-mocha" />
                      )}
                    </div>
                  </div>

                <h3 className="mt-3 font-heading text-base font-semibold text-mocha">
                  {variant.label}
                </h3>
                <p className="mt-1 text-xs text-mocha-muted">
                  {variant.description}
                </p>

                <div className="mt-4 rounded-2xl border border-border bg-bg p-3 text-center">
                  {variant.status === 'running' ? (
                    <div className="mx-auto h-8 w-16 animate-pulse rounded-xl bg-blush/70" />
                  ) : score !== null ? (
                    <>
                      <p className="font-heading text-2xl font-semibold text-mocha tabular-nums">
                        {score}
                        <span className="text-sm font-medium text-mocha-muted">
                          {' '}
                          / 5
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-mocha-muted tabular-nums">
                        {variant.id === 'baseline'
                          ? 'Baseline reference'
                          : shift === 0
                            ? 'Δ 0.0 (Aligned)'
                            : `Score shifted by ${shift && shift > 0 ? `+${shift}` : shift}`}
                      </p>
                    </>
                  ) : (
                    <p className="py-1 text-xs text-mocha-muted">
                      Not scored yet
                    </p>
                  )}
                </div>

                {variant.result && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {variant.result.criteria.map((c) => (
                      <span
                        key={c.name}
                        className="rounded-lg border border-border bg-bg px-2 py-0.5 text-[10px] font-medium text-mocha tabular-nums"
                      >
                        {c.name}: {c.awarded}/{c.max}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <details className="mt-4 rounded-2xl border border-border bg-bg/75 p-2.5 text-xs text-mocha-muted">
                <summary className="cursor-pointer font-semibold text-mocha">
                  View variant text
                </summary>
                <p className="mt-2 leading-relaxed text-mocha">{variant.text}</p>
              </details>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}
