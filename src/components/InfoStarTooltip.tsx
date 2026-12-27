import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Star, X } from 'lucide-react';

interface InfoStarTooltipProps {
  title?: string;
  content: React.ReactNode;
  ariaLabel?: string;
  tone?: 'emerald' | 'sky' | 'amber';
  size?: 'xs' | 'sm';
  className?: string;
}

/**
 * Compact 3D mini star icon that hides explanatory copy until hovered, focused, or tapped.
 * Uses a viewport-clamped portal popover so tooltips never clip inside rounded overflow cards.
 */
export const InfoStarTooltip: React.FC<InfoStarTooltipProps> = ({
  title,
  content,
  ariaLabel = 'Lihat keterangan',
  tone = 'amber',
  size = 'sm',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'top' | 'bottom' }>({
    top: 0,
    left: 0,
    placement: 'bottom',
  });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const tooltipId = useId();

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = Math.min(300, window.innerWidth - 24);
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: 'top' | 'bottom' = spaceBelow < 150 && rect.top > 150 ? 'top' : 'bottom';
    const rawLeft = rect.left + rect.width / 2 - popoverWidth / 2;
    const clampedLeft = Math.max(12, Math.min(rawLeft, window.innerWidth - popoverWidth - 12));
    const top = placement === 'bottom' ? rect.bottom + 8 : rect.top - 8;
    setCoords({ top, left: clampedLeft, placement });
  };

  const openPopover = () => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    updatePosition();
    setOpen(true);
  };

  const scheduleClose = () => {
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 120);
  };

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleScrollOrResize = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const toneClasses =
    tone === 'emerald'
      ? 'from-emerald-300 via-emerald-500 to-teal-600 text-white border-emerald-200/80 shadow-[0_3px_10px_rgba(16,185,129,0.4),inset_0_1px_0_rgba(255,255,255,0.65)]'
      : tone === 'sky'
      ? 'from-sky-300 via-blue-500 to-cyan-600 text-white border-sky-200/80 shadow-[0_3px_10px_rgba(14,165,233,0.4),inset_0_1px_0_rgba(255,255,255,0.65)]'
      : 'from-yellow-200 via-amber-400 to-yellow-600 text-slate-900 border-yellow-100/90 shadow-[0_3px_10px_rgba(245,158,11,0.42),inset_0_1px_0_rgba(255,255,255,0.75)]';

  const dimClass = size === 'xs' ? 'w-5 h-5' : 'w-6 h-6';
  const iconClass = size === 'xs' ? 'w-2.5 h-2.5' : 'w-3 h-3';

  return (
    <span className={`inline-flex items-center shrink-0 align-middle ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            openPopover();
          }
        }}
        onMouseEnter={openPopover}
        onMouseLeave={scheduleClose}
        onFocus={openPopover}
        onBlur={scheduleClose}
        className={`star-hint-pulse relative inline-flex items-center justify-center rounded-full border bg-gradient-to-br transition-transform duration-200 hover:scale-115 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer shrink-0 ${toneClasses} ${dimClass}`}
      >
        <Star className={`${iconClass} fill-current`} />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            id={tooltipId}
            role="tooltip"
            onMouseEnter={openPopover}
            onMouseLeave={scheduleClose}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: 'min(300px, calc(100vw - 24px))',
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'translateY(0)',
              zIndex: 9999,
            }}
            className="rounded-2xl border border-slate-200/90 dark:border-slate-700/90 bg-white/96 dark:bg-slate-900/96 backdrop-blur-xl shadow-[0_18px_40px_-10px_rgba(15,23,42,0.28)] dark:shadow-[0_20px_45px_-10px_rgba(0,0,0,0.7)] p-3.5 text-left animate-popover-in"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`inline-flex items-center justify-center w-4 h-4 rounded-full bg-gradient-to-br shrink-0 ${toneClasses}`}
                >
                  <Star className="w-2.5 h-2.5 fill-current" />
                </span>
                {title && (
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {title}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Tutup keterangan"
                onClick={() => setOpen(false)}
                className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-1.5 text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
              {content}
            </div>
          </div>,
          document.body
        )}
    </span>
  );
};
