import { motion } from 'framer-motion';
import { PlugZap, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { NavItem } from '../../config/navigation';
import { useDemoMode } from '../../context/DemoModeContext';
import { useToast } from '../../context/ToastContext';
import { testGeminiConnection } from '../../lib/llm';
import { Logo } from '../ui/Logo';
import { SubjectSwitcher } from './SubjectSwitcher';

interface TopBarProps {
  activeNav: NavItem;
}

export function TopBar({ activeNav }: TopBarProps) {
  const { isDemoMode, toggleDemoMode } = useDemoMode();
  const { showToast } = useToast();
  const [isTestingApi, setIsTestingApi] = useState(false);

  const handleTestApiConnection = async () => {
    if (isTestingApi) return;
    setIsTestingApi(true);
    try {
      const result = await testGeminiConnection();
      showToast({
        title: result.title,
        description: result.fix,
        tone: result.status === 'connected' ? 'success' : 'warning',
      });
    } finally {
      setIsTestingApi(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-bg/92 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between gap-2.5 px-4 sm:px-8">
        {/* Left: mobile emblem + title / desktop breadcrumb + title */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="md:hidden">
            <Logo collapsed compact tone="on-ivory" />
          </div>

          <div className="min-w-0">
            <p className="hidden truncate text-[11px] font-medium tracking-[0.12em] text-mocha-muted uppercase sm:block">
              RubriCheck Workspace • {activeNav.eyebrow}
            </p>
            <h1 className="truncate font-heading text-[15px] font-semibold text-mocha sm:text-xl">
              {activeNav.label}
            </h1>
          </div>
        </div>

        {/* Right: Active Subject Switcher + Test API Connection + Demo-mode switch */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <SubjectSwitcher />

          <button
            type="button"
            onClick={() => void handleTestApiConnection()}
            disabled={isTestingApi}
            aria-label="Test API connection"
            title="Test Gemini API connection"
            className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-paper px-2 py-1.5 text-[11px] font-semibold text-mocha shadow-stationery hover:bg-champagne/45 disabled:opacity-60 sm:px-3 sm:py-2 sm:text-xs"
          >
            <PlugZap className="h-3.5 w-3.5 shrink-0 text-mocha" />
            <span className="hidden lg:inline">
              {isTestingApi ? 'Testing...' : 'Test API connection'}
            </span>
            <span className="hidden sm:inline lg:hidden">
              {isTestingApi ? '...' : 'Test API'}
            </span>
          </button>

          <div className="flex items-center gap-2 rounded-2xl border border-border bg-paper px-2.5 py-1.5 shadow-stationery sm:gap-3 sm:px-3.5 sm:py-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="hidden h-3.5 w-3.5 text-mocha sm:block" />
              <span className="text-xs font-medium text-mocha sm:text-sm">
                Demo
                <span className="hidden sm:inline"> Mode</span>
              </span>
            </div>

            <span
              className={`hidden rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline-flex ${
                isDemoMode
                  ? 'bg-champagne text-mocha'
                  : 'bg-blush/70 text-mocha'
              }`}
            >
              {isDemoMode ? 'Sample Data' : 'Live'}
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={isDemoMode}
              aria-label="Toggle Demo Mode"
              onClick={toggleDemoMode}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-200 ${
                isDemoMode
                  ? 'border-mocha bg-mocha justify-end'
                  : 'border-border bg-bg justify-start'
              }`}
            >
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                className={`h-4 w-4 rounded-full shadow-sm ${
                  isDemoMode ? 'bg-ivory' : 'bg-mocha'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
