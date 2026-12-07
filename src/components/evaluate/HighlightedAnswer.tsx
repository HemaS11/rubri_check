import { Fragment } from 'react';
import type { CriterionScore } from '../../types/rubricheck';

interface HighlightedAnswerProps {
  answer: string;
  criteria: CriterionScore[];
  activeCriterionName: string | null;
}

interface TextSegment {
  text: string;
  criterionName: string | null;
}

function buildHighlightedSegments(
  answer: string,
  criteria: CriterionScore[],
): TextSegment[] {
  if (!answer) return [];

  interface MatchSpan {
    start: number;
    end: number;
    criterionName: string;
  }

  const lowerAnswer = answer.toLowerCase();
  const spans: MatchSpan[] = [];

  for (const criterion of criteria) {
    const quote = criterion.evidence.trim();
    if (quote.length < 3) continue;

    let idx = answer.indexOf(quote);
    if (idx === -1) {
      idx = lowerAnswer.indexOf(quote.toLowerCase());
    }
    if (idx === -1) continue;

    const end = idx + quote.length;
    const overlaps = spans.some(
      (existing) => idx < existing.end && end > existing.start,
    );
    if (!overlaps) {
      spans.push({ start: idx, end, criterionName: criterion.name });
    }
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({
        text: answer.slice(cursor, span.start),
        criterionName: null,
      });
    }
    segments.push({
      text: answer.slice(span.start, span.end),
      criterionName: span.criterionName,
    });
    cursor = span.end;
  }

  if (cursor < answer.length) {
    segments.push({
      text: answer.slice(cursor),
      criterionName: null,
    });
  }

  return segments;
}

export function HighlightedAnswer({
  answer,
  criteria,
  activeCriterionName,
}: HighlightedAnswerProps) {
  const segments = buildHighlightedSegments(answer, criteria);
  const matchCount = segments.filter((s) => s.criterionName !== null).length;

  return (
    <div className="space-y-3">
      <div className="min-h-[200px] rounded-2xl border border-border bg-bg p-4 text-sm leading-7 whitespace-pre-wrap text-mocha">
        {segments.length === 0 ? (
          <span className="text-mocha-muted italic">No answer text provided.</span>
        ) : (
          segments.map((segment, index) => {
            if (!segment.criterionName) {
              return <Fragment key={index}>{segment.text}</Fragment>;
            }

            const isFocused = activeCriterionName === segment.criterionName;

            return (
              <mark
                key={index}
                title={`Evidence for ${segment.criterionName}`}
                className={`inline rounded-lg border px-1.5 py-0.5 text-mocha transition-colors duration-150 ${
                  isFocused
                    ? 'border-mocha bg-blush shadow-stationery'
                    : 'border-border bg-champagne/80'
                }`}
              >
                {segment.text}
                <span className="ml-1.5 inline-block rounded-md bg-mocha px-1.5 py-0.5 align-middle text-[10px] font-semibold leading-none text-ivory">
                  {segment.criterionName}
                </span>
              </mark>
            );
          })
        )}
      </div>

      <p className="text-xs text-mocha-muted">
        {matchCount > 0
          ? `${matchCount} quoted evidence segment${matchCount === 1 ? '' : 's'} highlighted directly from the student answer.`
          : 'No verbatim evidence quotes matched inside the answer text.'}
      </p>
    </div>
  );
}
