import { motion } from 'framer-motion';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '../../config/navigation';

export function MobileNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-mocha/20 bg-mocha text-ivory shadow-stationery-lg md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid grid-cols-7 gap-0.5 px-1 py-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.id}
              to={item.path}
              end={item.path === '/'}
              aria-label={item.label}
              className="relative flex min-h-[52px] items-center justify-center rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ivory"
            >
              {({ isActive }) => (
                <div
                  className={`relative flex w-full flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition-colors duration-150 ${
                    isActive ? 'text-mocha' : 'text-ivory/85'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="mobile-active-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-2xl bg-ivory shadow-stationery"
                    />
                  )}

                  <Icon
                    className="relative z-10 h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.9}
                  />
                  <span className="relative z-10 text-[9.5px] font-medium leading-none tracking-tight whitespace-nowrap">
                    {item.mobileLabel}
                  </span>
                </div>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
