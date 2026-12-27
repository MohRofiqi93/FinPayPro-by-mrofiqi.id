import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CreditCard,
  Database,
  Download,
  Edit3,
  Printer,
} from 'lucide-react';
import {
  AccountBalanceItem,
  CloudSyncConfig,
  MonthlyPeriodData,
  PeriodFinancialSummary,
  SyncQueueItem,
} from '../types/finance';
import { formatCompactIDR, formatIDR } from '../utils/calculations';
import { ActionPopupData } from './Modals';
import {
  FirebaseCloudSyncBar,
  FirestoreSyncConnectionState,
} from './FirebaseCloudSyncBar';

interface AccountsAndSyncViewProps {
  period: MonthlyPeriodData;
  summary: PeriodFinancialSummary;
  syncQueue: SyncQueueItem[];
  syncConfig: CloudSyncConfig;
  isSyncing: boolean;
  onUpdateSyncConfig: (partial: Partial<CloudSyncConfig>) => void;
  onTriggerSyncNow: () => void;
  onOpenReviseOpeningBalance: () => void;
  onReviseAccountBalance: (accountId: string, newBalance: number, reason: string) => void;
  onExportCSV: () => void;
  onPrintPDF: () => void;
  onTriggerPopup?: (
    status: ActionPopupData['status'],
    commandLabel: string,
    title: string,
    message: string
  ) => void;
  onOpenAdminDatabase?: () => void;
  firebaseSyncProps?: {
    state: FirestoreSyncConnectionState;
    connectedEmail: string | null;
    lastCloudSyncedAt: string | null;
    cloudErrorMessage: string | null;
    onConnectGoogle: () => void;
    onDisconnectGoogle: () => void;
    onForceSyncNow: () => void;
    onExportBackupJson: () => void;
    onImportBackupJson: (file: File) => void;
  };
}

export const AccountsAndSyncView: React.FC<AccountsAndSyncViewProps> = ({
  period,
  summary,
  syncQueue,
  onOpenReviseOpeningBalance,
  onReviseAccountBalance,
  onExportCSV,
  onPrintPDF,
  onTriggerPopup,
  onOpenAdminDatabase,
  firebaseSyncProps,
}) => {
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [newAccBalance, setNewAccBalance] = useState<string>('');
  const [accReason, setAccReason] = useState<string>('');

  // 3D Animated Traffic & Comparison State
  const [animateBars, setAnimateBars] = useState(false);
  const [trafficFilter, setTrafficFilter] = useState<'ALL' | 'BANK' | 'EWALLET'>('ALL');
  const [hoveredTrafficIdx, setHoveredTrafficIdx] = useState<number | null>(null);
  const [tilt3D, setTilt3D] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  useEffect(() => {
    setAnimateBars(false);
    const timer = setTimeout(() => setAnimateBars(true), 60);
    return () => clearTimeout(timer);
  }, [period.periodId, summary.totalAllAccountsBalance, trafficFilter]);

  const pendingQueueCount = syncQueue.filter((q) => !q.isSynced).length;

  const filteredTrafficAccounts = period.accounts.filter((a) =>
    trafficFilter === 'ALL' ? true : a.category === trafficFilter
  );

  const totalPlannedAccounts = period.accounts.reduce(
    (acc, item) => acc + (item.plannedAllocation || 0),
    0
  );
  const maxAccountBarVal = Math.max(
    1,
    summary.totalAllAccountsBalance,
    totalPlannedAccounts,
    ...period.accounts.flatMap((a) => [a.balance, a.plannedAllocation])
  );

  const startEditAccount = (acc: AccountBalanceItem) => {
    setEditingAccId(acc.id);
    setNewAccBalance(String(acc.balance));
    setAccReason(acc.reconciliationNote || '');
  };

  const handleCancelAccount = (acc: AccountBalanceItem) => {
    setEditingAccId(null);
    onTriggerPopup?.(
      'CANCELLED',
      'BATAL REVISI REKENING (CANCEL)',
      'Revisi Saldo Rekening Dibatalkan',
      `Perubahan saldo pada rekening "${acc.name}" telah dibatalkan. Saldo tetap menggunakan nilai semula (${formatIDR(
        acc.balance
      )}).`
    );
  };

  const handleSaveAccount = (accountId: string) => {
    const targetAcc = period.accounts.find((a) => a.id === accountId);
    const val = Number(newAccBalance);
    if (!Number.isFinite(val) || val < 0) {
      onTriggerPopup?.(
        'ERROR',
        'SIMPAN SALDO REKENING',
        'Gagal Menyimpan Saldo',
        'Nominal saldo rekening harus berupa angka yang valid.'
      );
      return;
    }
    const reasonText = accReason.trim() || 'Penyesuaian saldo rekening via Rekonsiliasi Manual';
    onReviseAccountBalance(accountId, val, reasonText);
    setEditingAccId(null);
    onTriggerPopup?.(
      'REVISED',
      'SIMPAN REVISI SALDO',
      `Saldo ${targetAcc?.name || 'Rekening'} Berhasil Direvisi`,
      `Saldo aktual "${targetAcc?.name || accountId}" berhasil diperbarui menjadi ${formatIDR(
        val
      )} dengan catatan: "${reasonText}".`
    );
  };

  return (
    <div className="space-y-6">
      {firebaseSyncProps && (
        <FirebaseCloudSyncBar {...firebaseSyncProps} />
      )}

      {/* SECTION 1: PANEL SALDO REKENING BANK & E-WALLET + FITUR REVISI SALDO */}
      <section className="rounded-3xl liquid-glass-interactive p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <CreditCard className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-white">
                Panel Saldo Rekening Bank & E-Wallet ({period.monthLabel})
              </h2>
              <p className="text-xs text-slate-300">
                Rekonsiliasi saldo riil di Bank BSI, BRI, BCA, GoPay & DANA kapan saja (Offline maupun Online)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenReviseOpeningBalance}
              className="px-3.5 py-2 rounded-2xl bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 text-xs font-medium flex items-center gap-1.5 liquid-btn whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Revisi Saldo Awal Bulan ({formatIDR(summary.openingBalance)})</span>
            </button>
            <button
              type="button"
              onClick={onExportCSV}
              className="px-3.5 py-2 rounded-2xl liquid-glass-inset hover:border-emerald-400/40 text-slate-100 text-xs font-medium flex items-center gap-1.5 liquid-btn whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={onPrintPDF}
              className="px-3.5 py-2 rounded-2xl liquid-glass-inset hover:border-emerald-400/40 text-slate-100 text-xs font-medium flex items-center gap-1.5 liquid-btn whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        {/* Account Cards Grid */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {period.accounts.map((acc) => {
            const isEditing = editingAccId === acc.id;
            return (
              <div
                key={acc.id}
                className="rounded-2xl liquid-glass-inset hover:border-emerald-400/30 transition-all p-4 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono text-slate-400">
                        {acc.category} · {acc.code}
                      </span>
                      <h3 className="text-sm font-semibold text-slate-100 mt-0.5">{acc.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditAccount(acc)}
                      aria-label={`Sesuaikan saldo ${acc.name}`}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-emerald-400 font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Revisi</span>
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{acc.holderNote}</p>
                </div>

                {isEditing ? (
                  <div className="space-y-2.5 pt-2 border-t border-slate-800">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Saldo Aktual Baru (Rp)
                      </label>
                      <input
                        type="number"
                        value={newAccBalance}
                        onChange={(e) => setNewAccBalance(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-emerald-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Catatan Rekonsiliasi
                      </label>
                      <input
                        type="text"
                        value={accReason}
                        onChange={(e) => setAccReason(e.target.value)}
                        placeholder="Contoh: Sesuai mutasi m-Banking"
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleCancelAccount(acc)}
                        className="px-2.5 py-1 rounded-lg text-xs text-slate-400 hover:text-amber-300 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveAccount(acc.id)}
                        className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer"
                      >
                        Simpan Saldo
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-800/80 flex items-baseline justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 block">SALDO RIIL SAAT INI</span>
                      <span className="text-lg font-bold font-mono tabular-nums text-slate-100">
                        {formatIDR(acc.balance)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">RENCANA POS</span>
                      <span className="text-xs font-mono tabular-nums text-slate-300">
                        {formatIDR(acc.plannedAllocation)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* 6th Card: Ringkasan Likuiditas & Cadangan Tabungan */}
          <div className="rounded-xl bg-slate-950 border border-emerald-500/30 p-4 flex flex-col justify-between gap-4">
            <div>
              <span className="text-[11px] font-mono text-emerald-400">
                REKAP LIKUIDITAS · 5 KANAL AKTIF
              </span>
              <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                Total Kas Rekening & E-Wallet
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Gabungan seluruh saldo Bank (BSI, BRI, BCA) dan dompet digital (GoPay, DANA)
              </p>
            </div>
            <div className="pt-3 border-t border-slate-800/80 flex items-baseline justify-between">
              <div>
                <span className="text-[10px] text-slate-400 block">TOTAL LIKUIDITAS</span>
                <span className="text-lg font-bold font-mono tabular-nums text-emerald-400">
                  {formatIDR(summary.totalAllAccountsBalance)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">ALOKASI TABUNGAN</span>
                <span className="text-xs font-mono tabular-nums text-amber-300">
                  {formatIDR(summary.savingActual)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================
            NEW: 3D ANIMATED TRAFFIC & PERBANDINGAN RENCANA VS SALDO AKTUAL REKENING
            ======================================================================== */}
        <div
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / rect.width - 0.5;
            const ny = 0.5 - (e.clientY - rect.top) / rect.height;
            setTilt3D({ rx: ny * 5, ry: nx * 5 });
          }}
          onMouseLeave={() => setTilt3D({ rx: 0, ry: 0 })}
          style={{
            transform: `perspective(1200px) rotateX(${tilt3D.rx}deg) rotateY(${tilt3D.ry}deg)`,
            transition: 'transform 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          data-testid="accounts-3d-traffic-panel"
          className="mt-6 rounded-3xl liquid-glass-inset border border-emerald-400/25 p-5 sm:p-6 space-y-5 relative overflow-hidden shadow-2xl"
        >
          {/* Ambient 3D Traffic Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-cyan-500/10 blur-3xl"
          />

          {/* Header & Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10 relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500/25 via-cyan-500/20 to-indigo-500/25 border border-emerald-400/35 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Trafik Likuiditas 3D &amp; Perbandingan Rencana vs Saldo Aktual Rekening
                </h3>
                <p className="text-xs text-slate-300">
                  Visualisasi trafik bar bergerak 3D untuk membandingkan Rencana Pos vs Saldo Riil ({period.monthLabel})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
                {(['ALL', 'BANK', 'EWALLET'] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTrafficFilter(tf)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                      trafficFilter === tf
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tf === 'ALL' ? 'Semua Kanal (5)' : tf === 'BANK' ? 'Bank (3)' : 'E-Wallet (2)'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3D Animated Total Traffic Wave & Distribution Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch relative z-10">
            {/* Left 7 Cols: Animated Dual Bar Comparison (Rencana Pos vs Saldo Aktual) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="font-semibold text-white">
                  Grafik Trafik Rencana Pos vs Saldo Aktual
                </span>
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-500 inline-block" />
                    <span>Rencana Pos</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" />
                    <span>Saldo Aktual</span>
                  </span>
                </div>
              </div>

              <div className="space-y-3.5">
                {filteredTrafficAccounts.map((acc, idx) => {
                  const plannedPct = animateBars
                    ? Math.min(100, Math.max(4, Math.round((acc.plannedAllocation / maxAccountBarVal) * 100)))
                    : 0;
                  const actualPct = animateBars
                    ? Math.min(100, Math.max(4, Math.round((acc.balance / maxAccountBarVal) * 100)))
                    : 0;
                  const ratioPct =
                    acc.plannedAllocation > 0
                      ? Math.round((acc.balance / acc.plannedAllocation) * 100)
                      : acc.balance > 0
                      ? 100
                      : 0;
                  const shareOfTotal =
                    summary.totalAllAccountsBalance > 0
                      ? Math.round((acc.balance / summary.totalAllAccountsBalance) * 100)
                      : 0;
                  const isSurplusAcc = acc.balance >= acc.plannedAllocation;

                  return (
                    <div
                      key={acc.id}
                      onMouseEnter={() => setHoveredTrafficIdx(idx)}
                      onMouseLeave={() => setHoveredTrafficIdx(null)}
                      className={`p-3.5 rounded-2xl transition-all ${
                        hoveredTrafficIdx === idx
                          ? 'bg-slate-900/90 border border-emerald-400/40 translate-x-1'
                          : 'bg-slate-950/65 border border-white/10'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white">{acc.name}</span>
                          <span className="font-mono text-[11px] text-emerald-400">
                            ({ratioPct}% dari Rencana · {shareOfTotal}% Trafik Kas)
                          </span>
                        </div>
                        <div className="font-mono tabular-nums text-xs">
                          <span className="text-slate-400">
                            Rencana: {formatCompactIDR(acc.plannedAllocation)}
                          </span>
                          <span className="mx-1.5 text-slate-600">·</span>
                          <strong className={isSurplusAcc ? 'text-emerald-400' : 'text-amber-300'}>
                            Aktual: {formatIDR(acc.balance)}
                          </strong>
                        </div>
                      </div>

                      {/* Dual Animated 3D Bars */}
                      <div className="space-y-1.5">
                        <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                          <div
                            style={{ width: `${plannedPct}%` }}
                            className="h-full rounded-full bg-slate-500/80 transition-all duration-700"
                          />
                        </div>
                        <div className="w-full h-3 rounded-full bg-slate-900 overflow-hidden shadow-inner">
                          <div
                            style={{ width: `${actualPct}%` }}
                            className={`h-full rounded-full liquid-bar-fill bg-gradient-to-r ${
                              acc.category === 'BANK'
                                ? 'from-emerald-500 via-teal-400 to-cyan-400'
                                : 'from-sky-500 via-cyan-400 to-indigo-400'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right 5 Cols: 3D Total Animated Wave & Grand Total Comparison */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-950/85 border border-white/10 p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-emerald-400 font-mono">
                  <span className="flex items-center gap-1.5">
                    <Activity className="w-4 h-4" />
                    <span>TOTAL TRAFIK LIKUIDITAS 3D</span>
                  </span>
                  <span>100% REAL-TIME</span>
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums bg-gradient-to-r from-white via-emerald-300 to-cyan-300 bg-clip-text text-transparent pt-1">
                  {formatIDR(summary.totalAllAccountsBalance)}
                </p>
                <p className="text-xs text-slate-400">
                  Total Rencana Alokasi Rekening: {formatIDR(totalPlannedAccounts)} (
                  {totalPlannedAccounts > 0
                    ? Math.round((summary.totalAllAccountsBalance / totalPlannedAccounts) * 100)
                    : 100}
                  % Terpenuhi)
                </p>
              </div>

              {/* Animated 3D SVG Traffic Wave */}
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                <svg
                  viewBox="0 0 360 110"
                  className="w-full h-24 overflow-visible"
                  role="img"
                  aria-label="Grafik Gelombang 3D Trafik Saldo Rekening"
                >
                  <defs>
                    <linearGradient id="trafficWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="50%" stopColor="#06b6d4" />
                      <stop offset="100%" stopColor="#6366f1" />
                    </linearGradient>
                    <linearGradient id="trafficAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="rgba(16, 185, 129, 0.38)" />
                      <stop offset="100%" stopColor="rgba(6, 182, 212, 0.0)" />
                    </linearGradient>
                  </defs>

                  <path
                    d="M 10 92 Q 55 18, 100 45 T 190 35 T 280 55 T 350 24 L 350 100 L 10 100 Z"
                    fill="url(#trafficAreaGrad)"
                  />
                  <path
                    d="M 10 92 Q 55 18, 100 45 T 190 35 T 280 55 T 350 24"
                    fill="none"
                    stroke="url(#trafficWaveGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {period.accounts.map((acc, i) => {
                    const cx = 20 + i * 78;
                    const cy =
                      90 -
                      Math.min(
                        68,
                        Math.round((acc.balance / Math.max(1, maxAccountBarVal)) * 68)
                      );
                    return (
                      <g key={acc.id}>
                        <circle cx={cx} cy={cy} r="5" fill="#10b981" />
                        <text
                          x={cx}
                          y={104}
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          {acc.code}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Distribution Breakdown */}
              <div className="space-y-2.5 pt-2 border-t border-white/10 text-xs font-mono tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Trafik Kas Bank (BSI + BRI + BCA)</span>
                  <strong className="text-emerald-400">{formatIDR(summary.totalBankBalance)}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Trafik E-Wallet (GoPay + DANA)</span>
                  <strong className="text-sky-400">{formatIDR(summary.totalEwalletBalance)}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Cadangan Tabungan Masa Depan</span>
                  <strong className="text-amber-300">{formatIDR(summary.savingActual)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
          <div>
            <span className="text-slate-400">Total Kas Bank (BCA + BRI + BSI): </span>
            <strong className="text-emerald-400">{formatIDR(summary.totalBankBalance)}</strong>
          </div>
          <div>
            <span className="text-slate-400">Total Saldo E-Wallet (GoPay + DANA): </span>
            <strong className="text-sky-400">{formatIDR(summary.totalEwalletBalance)}</strong>
          </div>
          <div>
            <span className="text-slate-400">Total Gabungan Seluruh Rekening: </span>
            <strong className="text-amber-300 text-sm">{formatIDR(summary.totalAllAccountsBalance)}</strong>
          </div>
        </div>
      </section>

      {/* COMPACT REDIRECT CARD: Database location, blueprints & APK guides live in Admin, 2FA & API */}
      <section className="rounded-3xl liquid-glass-interactive p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 border border-cyan-400/30 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Lokasi Database, Antrean Sync, Blueprint Kode &amp; Panduan APK
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Seluruh panduan teknis telah dipindahkan ke menu <strong>Admin, 2FA &amp; API</strong> agar halaman rekening tetap rapi.
              {pendingQueueCount > 0 ? ` (${pendingQueueCount} antrean lokal tertunda)` : ''}
            </p>
          </div>
        </div>

        {onOpenAdminDatabase && (
          <button
            type="button"
            onClick={onOpenAdminDatabase}
            className="btn-3d-glass px-4 py-2 rounded-2xl text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Buka di Admin, 2FA &amp; API</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </section>
    </div>
  );
};
