import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Edit3,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { MonthlyPeriodData, PeriodFinancialSummary } from '../types/finance';
import { formatIDR } from '../utils/calculations';

export interface ActionPopupData {
  isOpen: boolean;
  status: 'SUCCESS' | 'REVISED' | 'DELETED' | 'CANCELLED' | 'ERROR';
  commandLabel: string;
  title: string;
  message: string;
  timestamp: string;
}

interface ActionFeedbackPopupModalProps {
  popup: ActionPopupData | null;
  onClose: () => void;
}

export const ActionFeedbackPopupModal: React.FC<ActionFeedbackPopupModalProps> = ({
  popup,
  onClose,
}) => {
  if (!popup || !popup.isOpen) return null;

  const styleConfig =
    popup.status === 'SUCCESS'
      ? {
          border: 'border-emerald-300 dark:border-emerald-400/50',
          bar: 'from-emerald-500 via-teal-400 to-sky-500',
          badgeBg:
            'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/40',
          msgBg:
            'bg-emerald-50/70 border-emerald-200/80 text-slate-800 dark:bg-slate-950/80 dark:border-white/10 dark:text-slate-100',
          btnClass: 'btn-3d-emerald',
          icon: <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />,
        }
      : popup.status === 'REVISED'
      ? {
          border: 'border-sky-300 dark:border-sky-400/50',
          bar: 'from-sky-500 via-cyan-400 to-emerald-500',
          badgeBg:
            'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-400/40',
          msgBg:
            'bg-sky-50/70 border-sky-200/80 text-slate-800 dark:bg-slate-950/80 dark:border-white/10 dark:text-slate-100',
          btnClass: 'btn-3d-sky',
          icon: <Edit3 className="w-6 h-6 text-sky-600 dark:text-sky-400" />,
        }
      : popup.status === 'DELETED'
      ? {
          border: 'border-rose-300 dark:border-rose-400/50',
          bar: 'from-rose-500 via-pink-500 to-amber-500',
          badgeBg:
            'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-400/40',
          msgBg:
            'bg-rose-50/70 border-rose-200/80 text-slate-800 dark:bg-slate-950/80 dark:border-white/10 dark:text-slate-100',
          btnClass:
            'bg-rose-600 hover:bg-rose-500 text-white shadow-[0_4px_0_0_#9f1239] active:translate-y-0.5',
          icon: <Trash2 className="w-6 h-6 text-rose-600 dark:text-rose-400" />,
        }
      : popup.status === 'CANCELLED'
      ? {
          border: 'border-amber-300 dark:border-amber-400/50',
          bar: 'from-yellow-400 via-amber-400 to-orange-400',
          badgeBg:
            'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400/40',
          msgBg:
            'bg-amber-50/75 border-amber-200/80 text-slate-800 dark:bg-slate-950/80 dark:border-white/10 dark:text-slate-100',
          btnClass: 'btn-3d-amber',
          icon: <RotateCcw className="w-6 h-6 text-amber-600 dark:text-amber-400" />,
        }
      : {
          border: 'border-rose-400 dark:border-rose-500/60',
          bar: 'from-rose-600 via-red-500 to-orange-500',
          badgeBg:
            'bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-500/25 dark:text-rose-200 dark:border-rose-400/50',
          msgBg:
            'bg-rose-50/80 border-rose-200 text-rose-900 dark:bg-slate-950/80 dark:border-rose-500/30 dark:text-rose-100',
          btnClass:
            'bg-rose-600 hover:bg-rose-500 text-white shadow-[0_4px_0_0_#9f1239] active:translate-y-0.5',
          icon: <AlertTriangle className="w-6 h-6 text-rose-600 dark:text-rose-400" />,
        };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-feedback-popup-title"
      data-testid="action-feedback-popup"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/45 dark:bg-black/70 backdrop-blur-sm"
    >
      <div
        className={`w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border ${styleConfig.border} p-6 shadow-[0_28px_64px_-16px_rgba(15,23,42,0.32)] space-y-4 relative overflow-hidden animate-popover-in`}
      >
        <div
          aria-hidden="true"
          className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${styleConfig.bar}`}
        />

        <div className="flex items-start justify-between gap-3 pt-1">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`p-3 rounded-2xl border ${styleConfig.badgeBg} shrink-0 shadow-sm`}>
              {styleConfig.icon}
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 block truncate">
                STATUS · {popup.commandLabel}
              </span>
              <h3
                id="action-feedback-popup-title"
                className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5 leading-snug"
              >
                {popup.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pesan popup"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className={`p-4 rounded-2xl border ${styleConfig.msgBg} text-xs leading-relaxed font-medium`}
        >
          {popup.message}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
            Waktu: {popup.timestamp}
          </span>
          <button
            type="button"
            onClick={onClose}
            data-testid="action-popup-close-btn"
            data-preserve-white="true"
            className={`px-5 py-2.5 rounded-2xl font-bold text-xs liquid-btn cursor-pointer ${styleConfig.btnClass}`}
          >
            OK, Mengerti
          </button>
        </div>
      </div>
    </div>
  );
};

interface ReviseBalanceModalProps {
  isOpen: boolean;
  period: MonthlyPeriodData;
  summary: PeriodFinancialSummary;
  onClose: () => void;
  onCancel?: () => void;
  onSaveRevision: (newBalance: number, reason: string) => void;
}

export const ReviseBalanceModal: React.FC<ReviseBalanceModalProps> = ({
  isOpen,
  period,
  summary,
  onClose,
  onCancel,
  onSaveRevision,
}) => {
  const [balanceInput, setBalanceInput] = useState<string>(String(summary.openingBalance));
  const [reasonInput, setReasonInput] = useState<string>(period.openingBalanceRevisionNote || '');

  useEffect(() => {
    if (isOpen) {
      setBalanceInput(String(summary.openingBalance));
      setReasonInput(period.openingBalanceRevisionNote || '');
    }
  }, [isOpen, period.periodId, summary.openingBalance, period.openingBalanceRevisionNote]);

  if (!isOpen) return null;

  const previewNewOpening = Number(balanceInput) || 0;
  const previewClosing = previewNewOpening + summary.netMonthlyCashflow;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveRevision(
      previewNewOpening,
      reasonInput.trim() || 'Rekonsiliasi saldo awal manual via aplikasi'
    );
    onClose();
  };

  const handleCancelClick = () => {
    onClose();
    if (onCancel) onCancel();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="revise-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/45 dark:bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 p-6 shadow-[0_28px_64px_-16px_rgba(15,23,42,0.32)] space-y-5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-yellow-400 via-emerald-500 to-sky-500"
        />

        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 pt-1">
          <div className="flex items-center gap-2.5">
            <Edit3 className="w-5 h-5 text-amber-500" />
            <h2 id="revise-modal-title" className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              Revisi Saldo Awal ({period.monthLabel})
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCancelClick}
            aria-label="Tutup modal revisi saldo"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Carry-Over Bulan Lalu:</span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-200">
                {formatIDR(period.openingBalanceCarryOver)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Total Kas Bank Saat Ini:</span>
              <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatIDR(summary.totalBankBalance)}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="revise-balance-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Nominal Saldo Awal Baru (Rp)
            </label>
            <input
              id="revise-balance-input"
              type="number"
              required
              value={balanceInput}
              onChange={(e) => setBalanceInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 text-sm font-mono font-bold text-amber-600 dark:text-amber-300 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setBalanceInput(String(summary.totalBankBalance));
                  setReasonInput('Disamakan dengan total kas riil Bank BCA + BRI + BSI');
                }}
                className="btn-3d-glass px-2.5 py-1 rounded-xl text-[11px] text-emerald-700 dark:text-emerald-400 font-mono font-bold cursor-pointer"
              >
                Gunakan Kas Bank ({formatIDR(summary.totalBankBalance)})
              </button>
              <button
                type="button"
                onClick={() => {
                  setBalanceInput(String(period.openingBalanceCarryOver));
                  setReasonInput('Kembali ke nilai rollover otomatis');
                }}
                className="btn-3d-glass px-2.5 py-1 rounded-xl text-[11px] text-slate-700 dark:text-slate-300 font-mono font-semibold cursor-pointer"
              >
                Reset Rollover ({formatIDR(period.openingBalanceCarryOver)})
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="revise-reason-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Catatan Revisi
            </label>
            <input
              id="revise-reason-input"
              type="text"
              required
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder="Contoh: Penyesuaian selisih kas tunai & rekening BRI"
              className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center justify-between text-xs">
            <span className="text-slate-700 dark:text-slate-300 font-medium">
              Proyeksi Sisa Uang Bulan Ini:
            </span>
            <strong
              className={`font-mono font-extrabold tabular-nums text-sm ${
                previewClosing >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatIDR(previewClosing, true)}
            </strong>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleCancelClick}
              className="btn-3d-glass px-4 py-2 rounded-2xl text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              data-preserve-white="true"
              className="btn-3d-emerald px-4 py-2 rounded-2xl font-bold text-xs cursor-pointer"
            >
              Simpan Revisi Saldo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CreateNewMonthModalProps {
  isOpen: boolean;
  sourcePeriod: MonthlyPeriodData;
  sourceSummary: PeriodFinancialSummary;
  existingPeriods: MonthlyPeriodData[];
  onClose: () => void;
  onCancel?: () => void;
  onCreateMonth: (newPeriodId: string, newMonthLabel: string) => void;
}

const SUGGESTED_MONTHS = [
  { id: '2026-12', label: 'Desember 2026' },
  { id: '2027-01', label: 'Januari 2027' },
  { id: '2027-02', label: 'Februari 2027' },
  { id: '2027-03', label: 'Maret 2027' },
];

export const CreateNewMonthModal: React.FC<CreateNewMonthModalProps> = ({
  isOpen,
  sourcePeriod,
  sourceSummary,
  existingPeriods,
  onClose,
  onCancel,
  onCreateMonth,
}) => {
  const existingIds = new Set(existingPeriods.map((p) => p.periodId));
  const nextDefault =
    SUGGESTED_MONTHS.find((m) => !existingIds.has(m.id)) || {
      id: `2027-0${existingPeriods.length}`,
      label: `Bulan Baru ${existingPeriods.length + 1}`,
    };

  const [periodId, setPeriodId] = useState(nextDefault.id);
  const [monthLabel, setMonthLabel] = useState(nextDefault.label);

  useEffect(() => {
    if (isOpen) {
      setPeriodId(nextDefault.id);
      setMonthLabel(nextDefault.label);
    }
  }, [isOpen, nextDefault.id, nextDefault.label]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!periodId.trim() || !monthLabel.trim()) return;
    onCreateMonth(periodId.trim(), monthLabel.trim());
    onClose();
  };

  const handleCancelClick = () => {
    onClose();
    if (onCancel) onCancel();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-month-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/45 dark:bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 p-6 shadow-[0_28px_64px_-16px_rgba(15,23,42,0.32)] space-y-5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-sky-500 to-yellow-400"
        />

        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 pt-1">
          <div className="flex items-center gap-2.5">
            <CalendarPlus className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h2 id="new-month-modal-title" className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              Buat Periode Bulan Baru
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCancelClick}
            aria-label="Tutup modal bulan baru"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-950 border border-sky-200 dark:border-slate-800 space-y-2 text-xs">
            <p className="text-slate-800 dark:text-slate-300 font-semibold">
              Rollover Otomatis dari{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {sourcePeriod.monthLabel}
              </strong>
              :
            </p>
            <ul className="space-y-1 text-slate-600 dark:text-slate-400 list-disc list-inside">
              <li>
                Saldo Akhir <strong>{formatIDR(sourceSummary.closingBalance)}</strong> menjadi Saldo
                Awal bulan baru.
              </li>
              <li>
                Kategori rutin ({sourcePeriod.fixedCosts.length} Fixed Cost,{' '}
                {sourcePeriod.subscriptionsAndDebts.length} Langganan/Hutang,{' '}
                {sourcePeriod.savings.length} Tabungan) disalin otomatis.
              </li>
              <li>Realisasi aktual dan Tracker Harian di-reset ke Rp 0.</li>
            </ul>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-month-id"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Kode Periode (YYYY-MM)
              </label>
              <input
                id="new-month-id"
                type="text"
                required
                value={periodId}
                onChange={(e) => setPeriodId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
            <div>
              <label
                htmlFor="new-month-label"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Nama Bulan / Sheet
              </label>
              <input
                id="new-month-label"
                type="text"
                required
                value={monthLabel}
                onChange={(e) => setMonthLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleCancelClick}
              className="btn-3d-glass px-4 py-2 rounded-2xl text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              data-preserve-white="true"
              className="btn-3d-emerald px-4 py-2 rounded-2xl font-bold text-xs cursor-pointer"
            >
              + Buat Bulan Baru
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
