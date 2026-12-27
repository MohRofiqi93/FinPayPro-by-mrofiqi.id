import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, ChevronDown } from 'lucide-react';
import { MonthlyPeriodData } from '../types/finance';

interface PeriodSelectorDropdownProps {
  periods: MonthlyPeriodData[];
  activePeriodId: string;
  onSelectPeriod: (periodId: string) => void;
}

export const PeriodSelectorDropdown: React.FC<PeriodSelectorDropdownProps> = ({
  periods,
  activePeriodId,
  onSelectPeriod,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 240,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const sortedPeriodsDesc = useMemo(
    () => [...periods].sort((a, b) => b.periodId.localeCompare(a.periodId)),
    [periods]
  );

  const latestPeriodId = sortedPeriodsDesc[0]?.periodId;
  const activePeriod =
    periods.find((p) => p.periodId === activePeriodId) || sortedPeriodsDesc[0];

  const updateMenuPosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = Math.max(230, rect.width);
    const maxLeft = Math.max(12, window.innerWidth - menuWidth - 12);
    const clampedLeft = Math.min(Math.max(12, rect.left), maxLeft);
    const estimatedHeight = Math.min(320, sortedPeriodsDesc.length * 46 + 56);
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= estimatedHeight || rect.top < estimatedHeight
        ? rect.bottom + 8
        : Math.max(12, rect.top - estimatedHeight - 8);
    setCoords({ top, left: clampedLeft, width: menuWidth });
  };

  useEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    const handleReposition = () => updateMenuPosition();

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, sortedPeriodsDesc.length]);

  const isViewingLatest = activePeriod?.periodId === latestPeriodId;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-testid="period-selector-trigger"
        data-preserve-white="true"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Pilih periode bulan. Saat ini: ${activePeriod?.monthLabel || '-'}`}
        onClick={() => setIsOpen((prev) => !prev)}
        className="btn-3d-emerald px-3.5 py-1.5 rounded-2xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
      >
        <Calendar className="w-3.5 h-3.5 shrink-0" />
        <span>{activePeriod?.monthLabel || 'Pilih Bulan'}</span>
        {isViewingLatest && (
          <span className="hidden sm:inline text-[10px] font-mono bg-white/20 px-1.5 py-0.5 rounded-md">
            Terbaru
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label="Daftar Periode Bulan"
            data-testid="period-selector-menu"
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 9999,
            }}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl shadow-slate-900/20 dark:shadow-black/60 p-2 overflow-hidden"
          >
            <div className="px-2.5 py-1.5 mb-1 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Pilih Periode ({sortedPeriodsDesc.length})</span>
              <span>Terbaru di Atas</span>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1">
              {sortedPeriodsDesc.map((p) => {
                const isSelected = p.periodId === activePeriod?.periodId;
                const isNewest = p.periodId === latestPeriodId;
                return (
                  <button
                    key={p.periodId}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelectPeriod(p.periodId);
                      setIsOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/40'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate">{p.monthLabel}</span>
                      {isNewest && (
                        <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/20 px-1.5 py-0.5 rounded-md shrink-0">
                          Terbaru
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
