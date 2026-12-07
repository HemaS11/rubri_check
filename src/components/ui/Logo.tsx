import logoUrl from '../../assets/rubricheck-logo.png';

interface LogoProps {
  collapsed?: boolean;
  compact?: boolean;
  tone?: 'on-mocha' | 'on-ivory';
}

export function Logo({
  collapsed = false,
  compact = false,
  tone = 'on-mocha',
}: LogoProps) {
  const isOnMocha = tone === 'on-mocha';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border p-0.5 transition-colors duration-200 ${
          compact ? 'h-9 w-9' : 'h-10 w-10'
        } ${
          isOnMocha
            ? 'border-ivory/25 bg-ivory shadow-stationery'
            : 'border-border bg-bg shadow-stationery'
        }`}
        aria-hidden="true"
      >
        <img
          src={logoUrl}
          alt=""
          className="h-full w-full object-contain"
          draggable={false}
        />
      </div>

      {!collapsed && (
        <div className="flex min-w-0 flex-col leading-tight">
          <span
            className={`font-heading text-[1.15rem] font-semibold tracking-tight ${
              isOnMocha ? 'text-ivory' : 'text-mocha'
            }`}
          >
            RubriCheck
          </span>
          {!compact && (
            <span
              className={`text-[10px] font-medium tracking-[0.14em] uppercase ${
                isOnMocha ? 'text-ivory/80' : 'text-mocha-muted'
              }`}
            >
              Faculty Atelier
            </span>
          )}
        </div>
      )}
    </div>
  );
}
