import { AlertTriangle, CheckCircle2, Repeat } from 'lucide-react';
import { useState } from 'react';
import { useDemoMode } from '../../context/DemoModeContext';
import { useToast } from '../../context/ToastContext';
import { evaluateAnswer } from '../../lib/llm';
import type { EvaluationResult, Rubric } from '../../types/rubricheck';
import { ProviderBadge } from '../ui/ProviderBadge';

interface ConsistencyCheckCardProps {
  rubric: Rubric;
  answerText: string;
  promptText: string;
  disabled: boolean;
}

export function ConsistencyCheckCard({
  rubric,
  answerText,
  promptText,
  disabled,
}: ConsistencyCheckCardProps) {
  const { isDemoMode } = useDemoMode();
  const { showToast } = useToast();

  const [isRunning, setIsRunning] = useState(false);
  const [runs, setRuns] = useState<EvaluationResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleRunConsistency = async () => {
    if (isRunning || disabled) return;
    setIsRunning(true);
    setError(null);
    setRuns([]);

    try {
      const collected: EvaluationResult[] = [];
      for (let i = 0; i < 3; i += 1) {
        const { result } = await evaluateAnswer({
          rubric,
          answer: answerText,
          promptText,
          isDemoMode,
          delayMs: 180,
        });
        collected.push(result);
        setRuns([...collected]);

        if (!isDemoMode && i < 2) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      }

      const totals = collected.map((r) => r.total);
      const spread = Number(
        (Math.max(...totals) - Math.min(...totals)).toFixed(2),
      );
      showToast({
        title:
          spread === 0
            ? 'Consistent across 3 runs'
            : `Score varied by ±${spread} pts`,
        description: `Scores: ${totals.join(', ')} / 5`,
        tone: spread === 0 ? 'success' : 'warning',
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Consistency check failed.',
      );
    } finally {
      setIsRunning(false);
    }
  };

  const spread =
    runs.length === 3
      ? Number(
          (
            Math.max(...runs.map((r) => r.total)) -
            Math.min(...runs.map((r) => r.total))
          ).toFixed(2),
        )
      : null;

  return (
    <div className="no-print rounded-3xl border border-border bg-paper p-5 shadow-stationery sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h4 className="font-heading text-base font-semibold text-mocha">
            Single-Answer Consistency Check (Optional)
          </h4>
          <p className="text-xs text-mocha-muted">
            Run the exact same answer 3 times to check whether the score varies.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRunConsistency()}
          disabled={isRunning || disabled || !answerText.trim()}
          className="btn-lift inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl border border-border bg-champagne/80 px-4 py-2 text-xs font-semibold text-mocha shadow-stationery hover:bg-champagne disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Repeat className={`h-3.5 w-3.5 ${isRunning ? 'animate-spin' : ''}`} />
          {isRunning ? `Running (${runs.length + 1}/3)...` : 'Run 3× Consistency Test'}
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-2xl border border-mocha bg-blush/65 px-3.5 py-2 text-xs text-mocha">
          {error}
        </p>
      )}

      {runs.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {runs.map((run, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-bg p-3.5 text-center"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-mocha-muted uppercase">
                    Run {idx + 1}
                  </span>
                  <ProviderBadge
                    provider={run.provider}
                    modelUsed={run.modelUsed}
                  />
                </div>
                <p className="mt-2 font-heading text-2xl font-semibold text-mocha tabular-nums">
                  {run.total} <span className="text-sm text-mocha-muted">/ 5</span>
                </p>
              </div>
            ))}
          </div>

          {spread !== null && (
            <div
              className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
                spread === 0
                  ? 'border-mocha/25 bg-champagne/65 text-mocha'
                  : 'border-mocha bg-blush/70 text-mocha'
              }`}
            >
              {spread === 0 ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>
                {spread === 0
                  ? `Zero variance across 3 consecutive runs (${runs[0].total} / 5).`
                  : `Score varied by ${spread} pt(s) across 3 runs — consider tightening rubric descriptors in Rubric Builder.`}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
