import { useMemo } from 'react';
import { computeAgreementStats } from '../../lib/batchStorage';

const BANDS = [
  { label: '0–1', min: 0, max: 1 },
  { label: '1.5–2', min: 1.01, max: 2 },
  { label: '2.5–3', min: 2.01, max: 3 },
  { label: '3.5–4', min: 3.01, max: 4 },
  { label: '4.5–5', min: 4.01, max: 5 },
];

function getBandIndex(score: number): number {
  if (score <= 1) return 0;
  if (score <= 2) return 1;
  if (score <= 3) return 2;
  if (score <= 4) return 3;
  return 4;
}

interface AgreementMatrixProps {
  pairs: Array<{ teacherMark: number; aiMark: number }>;
  emptyHint?: string;
}

export function AgreementMatrix({
  pairs,
  emptyHint = 'Run Batch Test and enter or import teacher marks to populate the Teacher-vs-AI agreement matrix.',
}: AgreementMatrixProps) {
  const stats = useMemo(() => computeAgreementStats(pairs), [pairs]);

  const matrix = useMemo(() => {
    const grid = BANDS.map(() => BANDS.map(() => 0));
    for (const { teacherMark, aiMark } of pairs) {
      const tIdx = getBandIndex(teacherMark);
      const aIdx = getBandIndex(aiMark);
      grid[tIdx][aIdx] += 1;
    }
    return grid;
  }, [pairs]);

  return (
    <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-heading text-lg font-semibold text-mocha">
            Teacher-vs-AI Agreement Matrix
          </h3>
          <p className="text-xs text-mocha-muted">
            Score-band confusion matrix (Rows: Teacher band • Columns: AI band)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
          <span className="rounded-full border border-border bg-champagne/80 px-3 py-1 text-mocha">
            Exact Match: {stats.count > 0 ? `${stats.exactMatchPct}%` : '—'}
          </span>
          <span className="rounded-full border border-border bg-bg px-3 py-1 text-mocha">
            Within ±1: {stats.count > 0 ? `${stats.withinOnePct}%` : '—'}
          </span>
          <span className="rounded-full border border-border bg-blush/70 px-3 py-1 text-mocha">
            MAE: {stats.count > 0 ? `${stats.mae} pts` : '—'}
          </span>
        </div>
      </div>

      {stats.count === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border bg-bg p-6 text-center text-sm text-mocha-muted">
          {emptyHint}
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-center text-xs">
            <thead>
              <tr className="border-b border-border bg-bg text-[11px] font-semibold text-mocha-muted uppercase">
                <th className="px-3 py-2.5 text-left">Teacher \ AI</th>
                {BANDS.map((band) => (
                  <th key={band.label} className="px-3 py-2.5 tabular-nums">
                    AI {band.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {BANDS.map((rowBand, tIdx) => (
                <tr key={rowBand.label}>
                  <th className="bg-bg px-3 py-2.5 text-left font-semibold text-mocha tabular-nums">
                    Teacher {rowBand.label}
                  </th>
                  {BANDS.map((colBand, aIdx) => {
                    const count = matrix[tIdx][aIdx];
                    const isDiagonal = tIdx === aIdx;
                    return (
                      <td
                        key={`${rowBand.label}-${colBand.label}`}
                        className={`px-3 py-2.5 font-semibold tabular-nums ${
                          count === 0
                            ? 'bg-paper text-mocha/75'
                            : isDiagonal
                              ? 'bg-champagne/80 text-mocha'
                              : 'bg-blush/65 text-mocha'
                        }`}
                      >
                        {count}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2.5 text-[11px] text-mocha-muted tabular-nums">
            Diagonal Champagne cells represent same-band agreement across{' '}
            {stats.count} compared script{stats.count === 1 ? '' : 's'}.
          </p>
        </div>
      )}
    </div>
  );
}
