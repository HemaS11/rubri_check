import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { getNavItemByPath } from '../../config/navigation';
import { LiveKeyBanner } from '../ui/LiveKeyBanner';
import { ToastViewport } from '../ui/ToastViewport';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

const SIDEBAR_STORAGE_KEY = 'rubricheck:sidebar-collapsed';

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const activeNav =
    location.pathname === '/report'
      ? {
          id: 'report',
          label: 'Project Report',
          mobileLabel: 'Report',
          path: '/report',
          icon: getNavItemByPath('/').icon,
          eyebrow: 'P05 Printable Summary',
          description: 'Unified print-ready evaluation report.',
          accentTone: 'champagne' as const,
        }
      : location.pathname === '/class-results'
        ? {
            id: 'class-results',
            label: 'Class Results PDF',
            mobileLabel: 'Results',
            path: '/class-results',
            icon: getNavItemByPath('/batch').icon,
            eyebrow: 'Faculty-Verified Export',
            description:
              'Class summary table with optional individual student self-correction sheets.',
            accentTone: 'blush' as const,
          }
        : location.pathname === '/records-pdf'
          ? {
              id: 'records-pdf',
              label: 'Evaluation Records PDF',
              mobileLabel: 'Records',
              path: '/records-pdf',
              icon: getNavItemByPath('/batch').icon,
              eyebrow: 'Readable A4 Archive',
              description:
                'Printable evaluation archive covering session summary, records table, and student details.',
              accentTone: 'champagne' as const,
            }
          : getNavItemByPath(location.pathname);

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore storage errors.
    }
  }, [collapsed]);

  return (
    <div className="flex min-h-dvh bg-bg text-mocha">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((prev) => !prev)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar activeNav={activeNav} />

        <LiveKeyBanner />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-8 sm:pt-8 md:pb-12">
          {children}
        </main>
      </div>

      <MobileNav />
      <ToastViewport />
    </div>
  );
}
