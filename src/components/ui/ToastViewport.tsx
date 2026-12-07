import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';

export function ToastViewport() {
  const { toasts, dismissToast } = useToast();

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="no-print pointer-events-none fixed top-20 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-2 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const toneClasses =
            toast.tone === 'warning'
              ? 'border-mocha bg-blush/95'
              : toast.tone === 'success'
                ? 'border-mocha/25 bg-champagne/95'
                : 'border-border bg-paper/95';

          const Icon =
            toast.tone === 'warning'
              ? AlertTriangle
              : toast.tone === 'success'
                ? CheckCircle2
                : Sparkles;

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 text-mocha shadow-stationery-md backdrop-blur-md ${toneClasses}`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-mocha" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug text-mocha">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-mocha/85">
                    {toast.description}
                  </p>
                )}
                {toast.action && (
                  <div className="mt-2">
                    {toast.action.to ? (
                      <Link
                        to={toast.action.to}
                        onClick={() => dismissToast(toast.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-mocha/30 bg-paper px-2.5 py-1 text-xs font-semibold text-mocha hover:bg-champagne/65"
                      >
                        {toast.action.label}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          toast.action?.onClick?.();
                          dismissToast(toast.id);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-mocha/30 bg-paper px-2.5 py-1 text-xs font-semibold text-mocha hover:bg-champagne/65"
                      >
                        {toast.action.label}
                      </button>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-mocha/75 hover:bg-mocha/10 hover:text-mocha"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
