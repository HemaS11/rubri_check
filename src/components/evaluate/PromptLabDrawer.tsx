import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  History,
  PlugZap,
  RotateCcw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  DEFAULT_SCORING_PROMPT,
  FEW_SHOT_EXAMPLES,
  GEMINI_PRIMARY_MODEL,
  testGeminiConnection,
} from '../../lib/llm';

interface PromptLabDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function PromptLabDrawer({ open, onClose }: PromptLabDrawerProps) {
  const {
    promptVersions,
    activePromptVersion,
    saveNewPromptVersion,
    restorePromptVersion,
  } = useWorkspace();
  const { showToast } = useToast();

  const [promptDraft, setPromptDraft] = useState(activePromptVersion.promptText);
  const [changeNote, setChangeNote] = useState('');
  const [showExamples, setShowExamples] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [testingApi, setTestingApi] = useState(false);

  const handleTestApi = async () => {
    if (testingApi) return;
    setTestingApi(true);
    try {
      const check = await testGeminiConnection();
      showToast({
        title: check.title,
        description: check.fix,
        tone: check.status === 'connected' ? 'success' : 'warning',
      });
    } finally {
      setTestingApi(false);
    }
  };

  useEffect(() => {
    setPromptDraft(activePromptVersion.promptText);
  }, [activePromptVersion]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const hasChanges = promptDraft.trim() !== activePromptVersion.promptText.trim();

  const handleSaveVersion = () => {
    if (!promptDraft.trim()) return;
    const saved = saveNewPromptVersion(
      promptDraft,
      changeNote.trim() || 'Refined examiner prompt instructions.',
    );
    setChangeNote('');
    setSavedFeedback(`Saved as v${saved.version}`);
    showToast({
      title: `Prompt v${saved.version} saved`,
      description: saved.changeNote,
      tone: 'success',
    });
    setTimeout(() => setSavedFeedback(null), 2500);
  };

  const handleResetDefault = () => {
    setPromptDraft(DEFAULT_SCORING_PROMPT);
    setChangeNote('Restored baseline strict examiner prompt.');
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-mocha/35 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Prompt Lab"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-dvh w-full max-w-xl flex-col border-l border-border bg-bg shadow-stationery-lg"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border bg-paper px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-mocha text-ivory shadow-stationery">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-heading text-lg font-semibold text-mocha">
                      Prompt Lab
                    </h2>
                    <span className="rounded-full border border-border bg-champagne px-2.5 py-0.5 text-[11px] font-semibold text-mocha tabular-nums">
                      v{activePromptVersion.version}
                    </span>
                  </div>
                  <p className="text-xs text-mocha-muted">
                    Model: {GEMINI_PRIMARY_MODEL} • Rationale audit trail
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleTestApi()}
                  disabled={testingApi}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-champagne/45 disabled:opacity-55"
                >
                  <PlugZap className="h-3.5 w-3.5" />
                  {testingApi ? 'Testing...' : 'Test API'}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Prompt Lab"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl border border-border bg-bg text-mocha hover:bg-blush/50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Editor */}
              <div className="rounded-3xl border border-border bg-paper p-5 shadow-stationery">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="prompt-lab-editor"
                    className="text-xs font-semibold tracking-wide text-mocha-muted uppercase"
                  >
                    Active Examiner Prompt
                  </label>
                  <button
                    type="button"
                    onClick={handleResetDefault}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-mocha hover:underline"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Load Default
                  </button>
                </div>

                <textarea
                  id="prompt-lab-editor"
                  rows={7}
                  value={promptDraft}
                  onChange={(e) => setPromptDraft(e.target.value)}
                  className="mt-3 w-full rounded-2xl border border-border bg-bg p-3.5 font-mono text-xs leading-relaxed text-mocha focus:border-mocha focus:outline-none"
                />

                <div className="mt-4">
                  <label
                    htmlFor="prompt-change-note"
                    className="block text-xs font-semibold tracking-wide text-mocha-muted uppercase"
                  >
                    What changed and why
                  </label>
                  <input
                    id="prompt-change-note"
                    type="text"
                    value={changeNote}
                    onChange={(e) => setChangeNote(e.target.value)}
                    placeholder="e.g. Clarified partial credit rule for interface references..."
                    className="mt-2 w-full rounded-2xl border border-border bg-bg px-3.5 py-2.5 text-sm text-mocha placeholder:text-mocha-muted/65 focus:border-mocha focus:outline-none"
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-mocha-muted">
                    {savedFeedback ? (
                      <span className="font-semibold text-mocha">
                        {savedFeedback}
                      </span>
                    ) : hasChanges ? (
                      'Unsaved edits ready to snapshot'
                    ) : (
                      `Synced with v${activePromptVersion.version}`
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={handleSaveVersion}
                    disabled={!promptDraft.trim()}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-4 py-2 text-sm font-semibold text-ivory shadow-stationery transition-opacity hover:opacity-95 disabled:opacity-45"
                  >
                    <Save className="h-4 w-4" />
                    Save Version
                  </button>
                </div>
              </div>

              {/* Few-shot calibration examples */}
              <div className="rounded-3xl border border-border bg-paper p-5 shadow-stationery">
                <button
                  type="button"
                  onClick={() => setShowExamples((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center justify-between text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="h-4 w-4 text-mocha" />
                    <span className="font-heading text-base font-semibold text-mocha">
                      Few-Shot Calibration Anchors (5/5 & 2/5)
                    </span>
                  </div>
                  {showExamples ? (
                    <ChevronUp className="h-4 w-4 text-mocha-muted" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-mocha-muted" />
                  )}
                </button>

                {showExamples && (
                  <div className="mt-4 space-y-3">
                    {FEW_SHOT_EXAMPLES.map((example) => (
                      <div
                        key={example.label}
                        className="rounded-2xl border border-border bg-bg p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-mocha">
                            {example.label}
                          </span>
                          <span className="rounded-full bg-blush/70 px-2.5 py-0.5 font-semibold text-mocha tabular-nums">
                            {example.scoreLabel}
                          </span>
                        </div>
                        <p className="mt-2 leading-relaxed text-mocha-muted">
                          &ldquo;{example.answer}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Version History */}
              <div className="rounded-3xl border border-border bg-paper p-5 shadow-stationery">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-mocha" />
                  <h3 className="font-heading text-base font-semibold text-mocha">
                    Version History ({promptVersions.length})
                  </h3>
                </div>

                <div className="mt-4 space-y-3">
                  {promptVersions.map((entry, idx) => {
                    const isCurrent = idx === 0;
                    return (
                      <div
                        key={entry.id}
                        className={`rounded-2xl border p-4 ${
                          isCurrent
                            ? 'border-mocha/35 bg-champagne/40'
                            : 'border-border bg-bg'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-heading text-sm font-semibold text-mocha tabular-nums">
                                v{entry.version}
                              </span>
                              {isCurrent && (
                                <span className="rounded-full bg-mocha px-2 py-0.5 text-[10px] font-semibold text-ivory">
                                  Active
                                </span>
                              )}
                              <span className="text-[11px] text-mocha-muted tabular-nums">
                                {new Date(entry.createdAt).toLocaleString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs font-medium text-mocha">
                              {entry.changeNote}
                            </p>
                          </div>

                          {!isCurrent && (
                            <button
                              type="button"
                              onClick={() => restorePromptVersion(entry.id)}
                              className="shrink-0 cursor-pointer rounded-xl border border-border bg-paper px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-blush/55"
                            >
                              Restore
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
