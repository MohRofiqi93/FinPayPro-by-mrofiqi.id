import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTH_NAMES_FULL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const DAY_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function parseDDMMYY(raw: string): { day: number; month: number; year: number } | null {
  const m = raw.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) return null;
  return { day, month, year };
}

function formatDDMMYY(day: number, month: number, year: number): string {
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  const yy = String(year).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function daysInMonth(year: number, month1to12: number): number {
  return new Date(year, month1to12, 0).getDate();
}

interface DateCalendarPickerProps {
  id?: string;
  value: string;
  onChange: (formattedDDMMYY: string, parts: { day: string; month: string; year: string }) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Interactive DD/MM/YY manual input paired with a full portal-rendered
 * Calendar & Month/Year picker popover (never clipped by parent cards).
 */
export const DateCalendarPicker: React.FC<DateCalendarPickerProps> = ({
  id,
  value,
  onChange,
  placeholder = 'DD/MM/YY',
  ariaLabel = 'Pilih tanggal',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'DAY' | 'MONTH'>('DAY');
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const now = useMemo(() => new Date(), []);
  const parsed = parseDDMMYY(value);

  const [viewYear, setViewYear] = useState<number>(parsed?.year || now.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(parsed?.month || now.getMonth() + 1);

  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  useEffect(() => {
    if (isOpen) {
      const p = parseDDMMYY(value);
      if (p) {
        setViewYear(p.year);
        setViewMonth(p.month);
      } else {
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth() + 1);
      }
      setViewMode('DAY');
    }
  }, [isOpen, value, now]);

  const updatePosition = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popW = 296;
    const popH = 332;
    const gap = 8;

    let top = rect.bottom + gap;
    if (top + popH > window.innerHeight - 12 && rect.top - popH - gap > 12) {
      top = rect.top - popH - gap;
    }
    top = Math.max(12, Math.min(top, window.innerHeight - popH - 12));

    let left = rect.left;
    if (left + popW > window.innerWidth - 12) {
      left = window.innerWidth - popW - 12;
    }
    left = Math.max(12, left);
    setCoords({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        anchorRef.current &&
        !anchorRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('touchstart', onOutside);
    window.addEventListener('keydown', onEsc);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('touchstart', onOutside);
      window.removeEventListener('keydown', onEsc);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  const emitSelection = (d: number, m: number, y: number) => {
    const safeDay = Math.min(d, daysInMonth(y, m));
    onChange(formatDDMMYY(safeDay, m, y), {
      day: String(safeDay).padStart(2, '0'),
      month: String(m).padStart(2, '0'),
      year: String(y),
    });
  };

  const handleManualChange = (raw: string) => {
    const p = parseDDMMYY(raw);
    onChange(raw, {
      day: p ? String(p.day).padStart(2, '0') : '01',
      month: p ? String(p.month).padStart(2, '0') : String(now.getMonth() + 1).padStart(2, '0'),
      year: p ? String(p.year) : String(now.getFullYear()),
    });
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectToday = () => {
    const t = new Date();
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth() + 1);
    emitSelection(t.getDate(), t.getMonth() + 1, t.getFullYear());
    setIsOpen(false);
  };

  const totalDays = daysInMonth(viewYear, viewMonth);
  const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay(); // 0 = Sun
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];

  const todayD = now.getDate();
  const todayM = now.getMonth() + 1;
  const todayY = now.getFullYear();

  return (
    <div ref={anchorRef} className={`relative flex items-center ${className}`}>
      <input
        id={id}
        type="text"
        value={value}
        aria-label={ariaLabel}
        onClick={() => setIsOpen(true)}
        onChange={(e) => handleManualChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-3 pr-9 py-2 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 cursor-pointer"
      />
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Buka kalender tanggal"
        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-sm hover:brightness-110 active:scale-95 transition-all cursor-pointer"
      >
        <Calendar className="w-3.5 h-3.5" />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Kalender Pemilih Tanggal"
            data-testid="date-calendar-popover"
            style={{ top: coords.top, left: coords.left }}
            className="fixed z-[9999] w-[296px] rounded-2xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.28)] p-3.5 text-slate-900 dark:text-slate-100 animate-popover-in"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-1 pb-2.5 mb-2.5 border-b border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Bulan sebelumnya"
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'DAY' ? 'MONTH' : 'DAY'))}
                className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                {MONTH_NAMES_FULL[viewMonth - 1]} {viewYear}
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Bulan berikutnya"
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Tutup kalender"
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {viewMode === 'MONTH' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-2">
                  {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setViewYear(yr)}
                      className={`px-1.5 py-1 rounded-lg text-[10px] font-mono font-bold cursor-pointer ${
                        viewYear === yr
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {String(yr).slice(-2)}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {MONTH_NAMES_SHORT.map((label, idx) => {
                    const mNum = idx + 1;
                    const active = viewMonth === mNum;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => {
                          setViewMonth(mNum);
                          setViewMode('DAY');
                        }}
                        className={`py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div>
                <div className="grid grid-cols-7 gap-1 mb-1">
                  {DAY_HEADERS.map((dh) => (
                    <div
                      key={dh}
                      className="text-center text-[10px] font-bold text-slate-400 dark:text-slate-500 py-0.5"
                    >
                      {dh}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {cells.map((dayNum, idx) => {
                    if (dayNum === null) {
                      return <div key={`empty-${idx}`} />;
                    }
                    const isSelected =
                      parsed?.day === dayNum &&
                      parsed?.month === viewMonth &&
                      parsed?.year === viewYear;
                    const isToday =
                      dayNum === todayD && viewMonth === todayM && viewYear === todayY;
                    return (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() => {
                          emitSelection(dayNum, viewMonth, viewYear);
                          setIsOpen(false);
                        }}
                        className={`h-8 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-br from-emerald-500 to-sky-600 text-white shadow-sm scale-105'
                            : isToday
                            ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-400/60'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleSelectToday}
                className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-[11px] font-bold shadow-sm hover:brightness-105 cursor-pointer"
              >
                Hari Ini ({formatDDMMYY(todayD, todayM, todayY)})
              </button>
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'DAY' ? 'MONTH' : 'DAY'))}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                {viewMode === 'DAY' ? 'Pilih Bulan' : 'Kalender'}
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
