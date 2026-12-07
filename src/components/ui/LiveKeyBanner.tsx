import { AlertTriangle, PlugZap, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useDemoMode } from '../../context/DemoModeContext';
import { useToast } from '../../context/ToastContext';
import { hasGeminiApiKey, testGeminiConnection } from '../../lib/llm';

export function LiveKeyBanner() {
  const { isDemoMode, setDemoMode } = useDemoMode();
  const { showToast } = useToast();
  const [testing, setTesting] = useState(false);

  if (isDemoMode || hasGeminiApiKey()) {
    return null;
  }

  const handleTest = async () => {
    setTesting(true);
    try {
      const check = await testGeminiConnection();
      showToast({
        title: check.title,
        description: check.fix,
        tone: check.status === 'connected' ? 'success' : 'warning',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="no-print mx-auto mt-4 w-full max-w-6xl px-4 sm:px-8">
      <div
        role="alert"
        className="flex flex-col justify-between gap-4 rounded-3xl border border-mocha bg-blush/70 p-4 text-mocha shadow-stationery sm:flex-row sm:items-center sm:p-5"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-mocha" />
          <div className="text-xs leading-relaxed sm:text-sm">
            <p className="font-heading text-base font-semibold text-mocha">
              Live Mode is enabled, but VITE_GEMINI_API_KEY is missing
            </p>
            <p className="mt-1 text-mocha">
              To run real Gemini evaluations: (1) run{' '}
              <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-xs">
                cp .env.example .env
              </code>
              , (2) set{' '}
              <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-xs">
                VITE_GEMINI_API_KEY=your_key
              </code>
              , and (3) restart{' '}
              <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-xs">
                npm run dev
              </code>
              .
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleTest()}
            disabled={testing}
            className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-paper px-3.5 py-2 text-xs font-semibold text-mocha"
          >
            <PlugZap className="h-3.5 w-3.5" />
            {testing ? 'Testing...' : 'Test API connection'}
          </button>

          <button
            type="button"
            onClick={() => {
              setDemoMode(true);
              showToast({
                title: 'Switched to Demo Mode',
                description: 'Offline mock evaluator is active.',
                tone: 'info',
              });
            }}
            className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-mocha px-3.5 py-2 text-xs font-semibold text-ivory"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Switch to Demo Mode
          </button>
        </div>
      </div>
    </div>
  );
}
