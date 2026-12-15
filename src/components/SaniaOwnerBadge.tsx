import React from 'react';
import { Sparkles } from 'lucide-react';

interface SaniaOwnerBadgeProps {
  variant?: 'bar' | 'chat' | 'profile';
  suffix?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<SaniaOwnerBadgeProps['variant']>,
  {
    name: string;
    crown: string;
    crownOffset: string;
    sparkle: string;
    ownerTag: string;
    suffix: string;
  }
> = {
  bar: {
    name: 'text-xl sm:text-2xl leading-none',
    crown: 'h-4 w-4',
    crownOffset: '-top-2.5 -left-1.5',
    sparkle: 'h-3 w-3',
    ownerTag: 'text-[11px] sm:text-xs',
    suffix: 'text-xs font-semibold text-pink-200/90',
  },
  chat: {
    name: 'text-2xl leading-none',
    crown: 'h-4 w-4',
    crownOffset: '-top-2.5 -left-1.5',
    sparkle: 'h-3.5 w-3.5',
    ownerTag: 'text-xs',
    suffix: 'text-xs font-bold text-pink-100',
  },
  profile: {
    name: 'text-3xl sm:text-4xl leading-none',
    crown: 'h-5 w-5 sm:h-6 sm:w-6',
    crownOffset: '-top-3 -left-2',
    sparkle: 'h-4 w-4',
    ownerTag: 'text-sm sm:text-base',
    suffix: 'text-base sm:text-lg font-bold text-pink-100/90',
  },
};

export const SaniaOwnerBadge: React.FC<SaniaOwnerBadgeProps> = ({
  variant = 'profile',
  suffix,
}) => {
  const s = SIZE_CLASSES[variant];
  const crownGradId = `sania_crown_${variant}`;

  return (
    <span className="inline-flex flex-wrap items-baseline gap-1.5 pt-2">
      <span className="relative inline-flex items-center pr-0.5">
        {/* Cute slightly tilted pink-gold crown perched above Sania */}
        <svg
          viewBox="0 0 32 24"
          aria-hidden="true"
          className={`pointer-events-none absolute ${s.crownOffset} ${s.crown} -rotate-12 drop-shadow-[0_2px_6px_rgba(251,191,36,0.55)]`}
        >
          <defs>
            <linearGradient id={crownGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="45%" stopColor="#F9A8D4" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          <path
            d="M3 19L1.5 6.5L9.5 12L16 3L22.5 12L30.5 6.5L29 19H3Z"
            fill={`url(#${crownGradId})`}
            stroke="#FEF3C7"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect x="3" y="19.5" width="26" height="2.6" rx="1.2" fill="#FBBF24" />
          <circle cx="16" cy="2.6" r="1.6" fill="#F472B6" />
          <circle cx="9.5" cy="14" r="1.2" fill="#EC4899" />
          <circle cx="16" cy="13.5" r="1.4" fill="#F472B6" />
          <circle cx="22.5" cy="14" r="1.2" fill="#EC4899" />
        </svg>

        <span
          style={{ fontFamily: '"Dancing Script", "Playfair Display", cursive' }}
          className={`${s.name} bg-gradient-to-r from-pink-200 via-pink-400 to-rose-300 bg-clip-text font-bold tracking-wide text-transparent drop-shadow-[0_1px_10px_rgba(244,114,182,0.5)]`}
        >
          Sania
        </span>

        <Sparkles
          aria-hidden="true"
          className={`ml-0.5 -mt-2 shrink-0 text-pink-300 drop-shadow-[0_0_6px_rgba(249,168,212,0.85)] ${s.sparkle}`}
        />
      </span>

      <span
        style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
        className={`${s.ownerTag} italic font-semibold tracking-wide bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-transparent drop-shadow-[0_1px_6px_rgba(251,191,36,0.35)]`}
      >
        (Owner)
      </span>

      {suffix ? <span className={s.suffix}>{suffix}</span> : null}
    </span>
  );
};
