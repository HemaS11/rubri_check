import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckSquare,
  Database,
  HeartHandshake,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useDemoMode } from '../context/DemoModeContext';

const CHECKLIST_STORAGE_KEY = 'rubricheck:responsible-ai-checklist';

const VERIFICATION_DUTIES = [
  {
    id: 'verify-evidence',
    title: 'Inspect highlighted quoted evidence',
    detail:
      'Confirm that every awarded mark maps to an actual statement written by the student, rather than inferred intent.',
  },
  {
    id: 'verify-flags',
    title: 'Audit "Needs faculty review" and injection alerts',
    detail:
      'Manually grade any script flagged for prompt injection, low confidence, or zero-evidence discrepancies.',
  },
  {
    id: 'verify-partial',
    title: 'Calibrate partial credit & edge cases',
    detail:
      'Use per-criterion overrides when a student expresses a valid concept using unconventional examples or diagrams.',
  },
  {
    id: 'verify-tone',
    title: 'Review AI self-corrections before student release',
    detail:
      'What-to-correct and Strengths notes are AI suggestions—edit, delete, or add guidance before verifying and generating the Class Results PDF.',
  },
  {
    id: 'verify-backup',
    title: 'Download Records PDF regularly',
    detail:
      'All records live in this browser only. Download a readable Records PDF regularly for archival reading, and use CSV to re-import data.',
  },
];

export function ResponsibleAIPage() {
  const { isDemoMode } = useDemoMode();

  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // Ignore storage failures.
    }
  }, [checkedIds]);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const completedCount = VERIFICATION_DUTIES.filter(
    (d) => checkedIds[d.id],
  ).length;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-6"
    >
      {/* Top Banner */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-champagne/75 px-3 py-1 text-xs font-semibold text-mocha">
              <ShieldCheck className="h-3.5 w-3.5" />
              Governance & Academic Integrity
            </span>
            <h2 className="mt-3 font-heading text-2xl font-semibold text-mocha sm:text-3xl">
              Responsible AI Charter
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-mocha-muted">
              RubriCheck is built on a single principle:{' '}
              <strong className="text-mocha">
                AI prepares evidence-linked drafts; faculty hold final grading
                authority.
              </strong>
            </p>
          </div>
        </div>
      </div>

      {/* 2-Column Pillars: Data Used & Limitations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-border bg-blush/55 p-6 shadow-stationery">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-paper text-mocha shadow-stationery">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading text-lg font-semibold text-mocha">
                Data Used (Sample Answers Only)
              </h3>
              <p className="text-xs text-mocha/85">
                Current workspace mode:{' '}
                <strong>{isDemoMode ? 'Demo Mode (Offline)' : 'Live Gemini API'}</strong>
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-mocha">
            <li className="rounded-2xl border border-border bg-paper p-3.5">
              <strong>Sample data only &amp; media privacy:</strong>{' '}
              Uploaded images and PDFs are never saved in{' '}
              <code className="rounded bg-bg px-1.5 py-0.5 text-xs">
                localStorage
              </code>
              . Only confirmed answer text, marks, and faculty-approved
              corrections are stored.
            </li>
            <li className="rounded-2xl border border-border bg-paper p-3.5">
              <strong>Stored in this browser only (scoped by subject):</strong>{' '}
              All subjects, rubrics, exam sessions, evaluations, and prompt
              versions live exclusively in this browser&apos;s{' '}
              <code className="rounded bg-bg px-1.5 py-0.5 text-xs">
                localStorage
              </code>
              . Each subject keeps its data isolated, past subjects open
              read-only by default, and downloading the{' '}
              <strong>Records PDF</strong> regularly ensures readable archival
              copies (use <strong>CSV</strong> to re-import data).
            </li>
            <li className="rounded-2xl border border-border bg-paper p-3.5">
              <strong>Gemini API disclosure:</strong> In Demo Mode, zero data
              leaves your device. In Live Mode, confirmed text and uploaded
              files are sent to the Gemini API for transcription and draft
              scoring using your own{' '}
              <code className="rounded bg-bg px-1.5 py-0.5 text-xs">
                VITE_GEMINI_API_KEY
              </code>
              .
            </li>
          </ul>
        </div>

        <div className="rounded-3xl border border-border bg-champagne/60 p-6 shadow-stationery">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-paper text-mocha shadow-stationery">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading text-lg font-semibold text-mocha">
                Known Limitations
              </h3>
              <p className="text-xs text-mocha/85">
                Where automated rubric drafting can fall short
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-mocha">
            <li className="rounded-2xl border border-border bg-paper p-3.5">
              <strong>Unconventional &amp; visual answers:</strong> ASCII
              diagrams, terse pseudocode, or novel analogies may earn conservative
              partial marks that merit human review.
            </li>
            <li className="rounded-2xl border border-border bg-paper p-3.5">
              <strong>No unwritten inference:</strong> By design, the prompt
              forbids assuming unstated knowledge; terse answers that rely on
              implicit context can be underscored until checked by faculty.
            </li>
            <li className="rounded-2xl border border-border bg-paper p-3.5">
              <strong>Heuristic confidence &amp; injection guards:</strong>{' '}
              Confidence labels and prompt-injection detectors reduce risk, not
              replace judgment—adversarial phrasing should always be audited.
            </li>
            <li className="rounded-2xl border border-border bg-paper p-3.5">
              <strong>Handwriting &amp; OCR accuracy:</strong> Handwriting
              recognition can misread words; faculty must verify transcription
              before marking.
            </li>
          </ul>
        </div>
      </div>

      {/* What Humans Must Verify (Interactive Checklist) */}
      <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h3 className="font-heading text-xl font-semibold text-mocha">
              What Humans Must Verify
            </h3>
            <p className="mt-1 text-xs text-mocha-muted">
              Faculty pre-release checklist before publishing any marks or
              feedback
            </p>
          </div>
          <span className="rounded-full border border-border bg-champagne px-3 py-1 text-xs font-semibold text-mocha tabular-nums">
            {completedCount} / {VERIFICATION_DUTIES.length} reviewed
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {VERIFICATION_DUTIES.map((duty) => {
            const checked = Boolean(checkedIds[duty.id]);
            return (
              <button
                key={duty.id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggleItem(duty.id)}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                  checked
                    ? 'border-mocha/35 bg-champagne/45'
                    : 'border-border bg-bg hover:bg-blush/25'
                }`}
              >
                {checked ? (
                  <CheckSquare className="mt-0.5 h-5 w-5 shrink-0 text-mocha" />
                ) : (
                  <Square className="mt-0.5 h-5 w-5 shrink-0 text-mocha-muted" />
                )}
                <div>
                  <p className="font-semibold text-mocha">{duty.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-mocha-muted">
                    {duty.detail}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ethical-Use Commitments */}
      <div className="rounded-3xl border border-border bg-mocha p-6 text-ivory shadow-stationery-md sm:p-8">
        <div className="flex items-center gap-3">
          <HeartHandshake className="h-6 w-6 text-blush" />
          <h3 className="font-heading text-xl font-semibold text-ivory">
            Ethical-Use Commitments
          </h3>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: 'Faculty-Approved Corrections',
              body: 'AI marks and self-corrections are draft suggestions that faculty must review before sharing with students.',
            },
            {
              title: 'Content Over Style',
              body: 'Rubrics and Bias Check test against length padding, grammar noise, and vocabulary register bias.',
            },
            {
              title: 'Full Prompt Auditability',
              body: 'Every prompt tweak is versioned in Prompt Lab with a required "what changed and why" rationale.',
            },
            {
              title: 'Local-Only & Printable Archives',
              body: 'Original scans are never stored; records stay in this browser only with readable Records PDF and CSV exports.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-ivory/15 bg-ivory/10 p-4"
            >
              <h4 className="font-heading text-base font-semibold text-ivory">
                {item.title}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-ivory/85">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
