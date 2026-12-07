import { motion } from 'framer-motion';
import { PanelLeftClose, PanelLeftOpen, Sparkles } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '../../config/navigation';
import { useDemoMode } from '../../context/DemoModeContext';
import { Logo } from '../ui/Logo';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { isDemoMode } = useDemoMode();

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 84 : 264 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-30 hidden h-dvh shrink-0 flex-col justify-between overflow-hidden border-r border-mocha/90 bg-mocha text-ivory shadow-stationery-md md:flex"
      aria-label="Sidebar"
    >
      {/* Top brand + collapse control */}
      <div className="flex flex-col gap-6 p-4">
        <div
          className={`flex items-center ${
            collapsed ? 'flex-col gap-3' : 'justify-between gap-2'
          }`}
        >
          <Logo collapsed={collapsed} tone="on-mocha" />

          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-ivory/15 bg-ivory/10 text-ivory transition-colors duration-150 hover:bg-ivory/20"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-[18px] w-[18px]" />
            ) : (
              <PanelLeftClose className="h-[18px] w-[18px]" />
            )}
          </button>
        </div>

        {/* Navigation links */}
        <nav aria-label="Primary navigation" className="flex flex-col gap-1.5">
          {!collapsed && (
            <span className="px-3 pb-1 text-[11px] font-medium tracking-[0.14em] text-ivory/75 uppercase">
              Workspace
            </span>
          )}

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === '/'}
                title={collapsed ? item.label : undefined}
                aria-label={item.label}
                className="group relative block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
              >
                {({ isActive }) => (
                  <div
                    className={`relative flex items-center rounded-2xl px-3 py-2.5 transition-colors duration-150 ${
                      collapsed ? 'justify-center' : 'justify-between'
                    } ${
                      isActive
                        ? 'text-mocha'
                        : 'text-ivory/85 hover:bg-ivory/10 hover:text-ivory'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{
                          type: 'spring',
                          stiffness: 380,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-2xl bg-ivory shadow-stationery"
                      />
                    )}

                    <span className="relative z-10 flex min-w-0 items-center gap-3">
                      <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={1.9} />
                      {!collapsed && (
                        <span className="truncate text-[14px] font-medium tracking-[-0.005em]">
                          {item.label}
                        </span>
                      )}
                    </span>

                    {!collapsed && isActive && (
                      <span
                        className="relative z-10 h-2 w-2 shrink-0 rounded-full bg-blush ring-2 ring-mocha/15"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom stationery footer */}
      <div className="p-4">
        {collapsed ? (
          <div
            title={isDemoMode ? 'Demo Mode Active' : 'Live Workspace'}
            className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl border border-ivory/15 bg-ivory/10 text-ivory"
          >
            <Sparkles className="h-4 w-4 text-champagne" />
          </div>
        ) : (
          <div className="rounded-2xl border border-ivory/15 bg-ivory/10 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium tracking-[0.12em] text-ivory/80 uppercase">
                Academic Term
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isDemoMode
                    ? 'bg-champagne text-mocha'
                    : 'bg-blush text-mocha'
                }`}
              >
                {isDemoMode ? 'Demo' : 'Live'}
              </span>
            </div>
            <p className="mt-1.5 font-heading text-sm font-medium text-ivory">
              Fall 2026 Studio
            </p>
            <p className="mt-0.5 text-xs text-ivory/80">
              Calm, rubric-aligned feedback
            </p>
          </div>
        )}
      </div>
    </motion.aside>
  );
}
