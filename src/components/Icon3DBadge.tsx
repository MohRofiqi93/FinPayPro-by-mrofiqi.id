import React from 'react';

interface Icon3DBadgeProps {
  children: React.ReactNode;
  tone?: 'emerald' | 'sky' | 'amber' | 'rose' | 'teal' | 'gold';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  delayIndex?: number;
  className?: string;
}

const TONE_MAP: Record<NonNullable<Icon3DBadgeProps['tone']>, string> = {
  emerald:
    'from-emerald-400 via-emerald-500 to-teal-600 border-emerald-200/80 text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.52),0_3px_0_rgba(5,150,105,0.82),inset_0_1.5px_1px_rgba(255,255,255,0.65)]',
  sky:
    'from-sky-400 via-blue-500 to-cyan-600 border-sky-200/80 text-white shadow-[0_6px_16px_-4px_rgba(14,165,233,0.52),0_3px_0_rgba(3,105,161,0.82),inset_0_1.5px_1px_rgba(255,255,255,0.65)]',
  amber:
    'from-yellow-300 via-amber-400 to-yellow-600 border-yellow-100/90 text-slate-900 shadow-[0_6px_16px_-4px_rgba(245,158,11,0.5),0_3px_0_rgba(180,83,9,0.72),inset_0_1.5px_1px_rgba(255,255,255,0.8)]',
  gold:
    'from-yellow-200 via-amber-400 to-emerald-500 border-yellow-100/90 text-slate-900 shadow-[0_6px_16px_-4px_rgba(234,179,8,0.48),0_3px_0_rgba(161,98,7,0.72),inset_0_1.5px_1px_rgba(255,255,255,0.8)]',
  teal:
    'from-teal-300 via-cyan-500 to-emerald-600 border-teal-200/80 text-white shadow-[0_6px_16px_-4px_rgba(20,184,166,0.5),0_3px_0_rgba(15,118,110,0.82),inset_0_1.5px_1px_rgba(255,255,255,0.65)]',
  rose:
    'from-rose-400 via-rose-500 to-amber-500 border-rose-200/80 text-white shadow-[0_6px_16px_-4px_rgba(244,63,94,0.46),0_3px_0_rgba(190,18,60,0.78),inset_0_1.5px_1px_rgba(255,255,255,0.65)]',
};

const SIZE_MAP: Record<NonNullable<Icon3DBadgeProps['size']>, string> = {
  xs: 'w-6 h-6 rounded-lg',
  sm: 'w-8 h-8 rounded-xl',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-12 h-12 rounded-2xl',
};

/**
 * Symmetrical 3D icon container with continuous living float animation.
 */
export const Icon3DBadge: React.FC<Icon3DBadgeProps> = ({
  children,
  tone = 'emerald',
  size = 'md',
  delayIndex = 0,
  className = '',
}) => {
  return (
    <span
      aria-hidden="true"
      style={{ animationDelay: `${(delayIndex % 6) * 0.45}s` }}
      className={`icon-3d-alive relative inline-flex items-center justify-center shrink-0 border bg-gradient-to-br select-none transition-transform duration-200 ${TONE_MAP[tone]} ${SIZE_MAP[size]} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1 top-0.5 h-1/3 rounded-full bg-white/35 blur-[0.5px]"
      />
      <span className="relative z-10 inline-flex items-center justify-center">
        {children}
      </span>
    </span>
  );
};
