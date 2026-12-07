import { FileText, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { EvaluationSession } from '../../types/rubricheck';

export type RecordsPdfScope = 'subject' | 'current' | 'past' | 'all';

interface RecordsPdfOptionsModalProps {
  open: boolean;
  onClose: () => void;
  sessions: EvaluationSession[];
  activeSessionId: string;
  activeSubjectId?: string;
}

export function RecordsPdfOptionsModal({
  open,
  onClose,
  sessions,
  activeSessionId,
  activeSubjectId,
}: RecordsPdfOptionsModalProps) {
  const navigate = useNavigate();

  const pastSessions = sessions.filter((s) => s.id !== activeSessionId);
  const [scope, setScope] = useState<RecordsPdfScope>('subject');
  const [pastSessionId, setPastSessionId] = useState<string>(
    pastSessions[0]?.id ?? activeSessionId,
  );
  const [includeAnswers, setIncludeAnswers] = useState(true);
  const [includeCorrections, setIncludeCorrections] = useState(true);
  const [includeUnverified, setIncludeUnverified] = useState(true);

  if (!open) return null;

  const handleOpenPdf = () => {
    const resolvedSessionId =
      scope === 'current'
        ? activeSessionId
        : scope === 'past'
          ? pastSessionId || pastSessions[0]?.id || activeSessionId
          : 'all';

    const params = new URLSearchParams({
      scope,
      sessionId: resolvedSessionId,
      answers: includeAnswers ? '1' : '0',
      corrections: includeCorrections ? '1' : '0',
      unverified: includeUnverified ? '1' : '0',
    });
    if (activeSubjectId) {
      params.set('subjectId', activeSubjectId);
    }
    onClose();
    navigate(`/records-pdf?${params.toString()}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Download Records PDF Options"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-mocha/35 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg space-y-4 rounded-3xl border border-border bg-paper p-6 shadow-stationery-lg">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-champagne text-mocha">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-heading text-lg font-semibold text-mocha">
                Download Records PDF
              </h3>
              <p className="text-xs text-mocha-muted">
                Choose what to include in your readable A4 PDF archive.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Records PDF options"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-mocha-muted hover:bg-bg hover:text-mocha"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scope selection */}
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-mocha-muted uppercase">
            Records Scope
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { id: 'subject', label: 'This subject' },
              {
                id: 'past',
                label: 'A past session',
                disabled: pastSessions.length === 0,
              },
              { id: 'all', label: 'All subjects' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => setScope(item.id as RecordsPdfScope)}
                className={`cursor-pointer rounded-2xl border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  scope === item.id
                    ? 'border-mocha bg-mocha text-ivory shadow-stationery'
                    : 'border-border bg-bg text-mocha hover:bg-champagne/45'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {scope === 'past' && pastSessions.length > 0 && (
            <div className="pt-1">
              <label
                htmlFor="records-pdf-past-session"
                className="block text-[11px] font-semibold text-mocha-muted uppercase"
              >
                Choose Past Session
              </label>
              <select
                id="records-pdf-past-session"
                value={pastSessionId}
                onChange={(e) => setPastSessionId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs font-semibold text-mocha"
              >
                {pastSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Toggle Options */}
        <div className="space-y-2 rounded-2xl border border-border bg-bg p-4">
          <p className="text-[11px] font-semibold tracking-wide text-mocha-muted uppercase">
            Content Options
          </p>

          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2 text-xs font-medium text-mocha">
            <span>Include student answer text</span>
            <input
              type="checkbox"
              checked={includeAnswers}
              onChange={(e) => setIncludeAnswers(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-mocha"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2 text-xs font-medium text-mocha">
            <span>Include self-correction guidance &amp; strengths</span>
            <input
              type="checkbox"
              checked={includeCorrections}
              onChange={(e) => setIncludeCorrections(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-mocha"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2 text-xs font-medium text-mocha">
            <span>Include unverified rows (AI drafts)</span>
            <input
              type="checkbox"
              checked={includeUnverified}
              onChange={(e) => setIncludeUnverified(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-mocha"
            />
          </label>
        </div>

        <p className="rounded-xl border border-border bg-champagne/40 px-3 py-2 text-xs text-mocha">
          PDF is for reading and printing. Use CSV to re-import data.
        </p>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-2xl border border-border bg-bg px-4 py-2 text-xs font-semibold text-mocha"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleOpenPdf}
            className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory shadow-stationery"
          >
            <FileText className="h-3.5 w-3.5" />
            Open Printable Records PDF
          </button>
        </div>
      </div>
    </div>
  );
}
