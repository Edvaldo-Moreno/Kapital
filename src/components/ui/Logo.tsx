import { useId } from 'react';

interface LogoProps {
  size?: number;
  showWord?: boolean;
  subtitle?: boolean;
  className?: string;
}

export function LogoMark({ size = 44 }: { size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      role="img"
      aria-label="KAPITAL"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="6" y1="4" x2="42" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A855F7" />
          <stop offset="1" stopColor="#D946EF" />
        </linearGradient>
        <linearGradient id={`${id}-stroke`} x1="14" y1="12" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E9D5FF" />
          <stop offset="1" stopColor="#F5C451" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="14.5" fill="#120B24" />
      <rect
        x="0.75"
        y="0.75"
        width="46.5"
        height="46.5"
        rx="14.5"
        stroke={`url(#${id}-bg)`}
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <path d="M16 12.5v23" stroke={`url(#${id}-bg)`} strokeWidth="4.5" strokeLinecap="round" />
      <path
        d="M31.5 12.5 20.5 24l11 11.5"
        stroke={`url(#${id}-stroke)`}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="37" cy="13" r="3.2" fill="#D946EF" />
      <circle cx="37" cy="13" r="6.5" fill="#D946EF" fillOpacity="0.14" />
    </svg>
  );
}

export default function Logo({ size = 44, showWord = true, subtitle = false, className = '' }: LogoProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <LogoMark size={size} />
      {showWord && (
        <div className="leading-none">
          <div
            className="font-display text-[19px] font-semibold tracking-[0.18em] text-white"
            style={{ fontVariant: 'small-caps' as never }}
          >
            KAPITAL
          </div>
          {subtitle && (
            <div className="mt-1 text-[8.5px] font-medium uppercase tracking-[0.34em] text-violet-300/70">
              Plataforma financeira
            </div>
          )}
        </div>
      )}
    </div>
  );
}
