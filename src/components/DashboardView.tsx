import React, { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Edit3,
  Landmark,
  LineChart,
  PieChart as PieChartIcon,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { MonthlyPeriodData, PeriodFinancialSummary } from '../types/finance';
import {
  formatCompactIDR,
  formatIDR,
  sortDailyExpensesChronologically,
} from '../utils/calculations';
import { Icon3DBadge } from './Icon3DBadge';
import { InfoStarTooltip } from './InfoStarTooltip';
import { Payment3DIcon } from './Payment3DIcon';

interface DashboardViewProps {
  period: MonthlyPeriodData;
  summary: PeriodFinancialSummary;
  onOpenReviseOpeningBalance: () => void;
  onNavigateTab: (tab: 'dashboard' | 'budget' | 'tracker' | 'accounts') => void;
  onQuickAddDailyExpense: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  period,
  summary,
  onOpenReviseOpeningBalance,
  onNavigateTab,
  onQuickAddDailyExpense,
}) => {
  const [selectedDonutTab, setSelectedDonutTab] = useState<'EXPENSE' | 'INCOME' | 'SAVING'>('EXPENSE');
  const [activeDonutIndex, setActiveDonutIndex] = useState<number | null>(null);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const [activeTrendIndex, setActiveTrendIndex] = useState<number | null>(null);
  const [animateReady, setAnimateReady] = useState(false);
  const [accountTilt3D, setAccountTilt3D] = useState<{ rotateX: number; rotateY: number }>({
    rotateX: 0,
    rotateY: 0,
  });
  const [hoveredAccountIndex, setHoveredAccountIndex] = useState<number | null>(null);

  const handleAccountMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setAccountTilt3D({
      rotateX: Number((-y * 7).toFixed(2)),
      rotateY: Number((x * 7).toFixed(2)),
    });
  };

  useEffect(() => {
    setAnimateReady(false);
    const frame = requestAnimationFrame(() => {
      const timer = setTimeout(() => setAnimateReady(true), 40);
      return () => clearTimeout(timer);
    });
    return () => cancelAnimationFrame(frame);
  }, [
    period.periodId,
    summary.totalAllocationActual,
    summary.totalAllocationPlanned,
    summary.dailyTrackerTotal,
    selectedDonutTab,
  ]);

  const isSurplus = summary.closingBalance >= 0;

  // 1. Bar Chart Categories: Rencana vs Aktual Bulanan (Harmonized Emerald · Sky · Amber · Teal)
  const barCategories = [
    {
      label: 'Operasional / Fixed Cost',
      planned: summary.fixedCostPlanned,
      actual: summary.fixedCostActual,
      accent: 'from-emerald-500 via-teal-400 to-cyan-400',
    },
    {
      label: 'Langganan & Hutang',
      planned: summary.subDebtPlanned,
      actual: summary.subDebtActual,
      accent: 'from-sky-500 via-blue-400 to-cyan-300',
    },
    {
      label: 'Variable / Tracker Harian',
      planned: summary.variablePlanned,
      actual: summary.variableActual,
      accent: 'from-amber-400 via-yellow-400 to-emerald-400',
    },
    {
      label: 'Tabungan Masa Depan',
      planned: summary.savingPlanned,
      actual: summary.savingActual,
      accent: 'from-emerald-500 via-emerald-400 to-yellow-300',
    },
  ];

  const maxBarValue = Math.max(1, ...barCategories.flatMap((c) => [c.planned, c.actual]));

  // 2. Donut Chart Segments (Harmonized Green · Blue · Yellow palette)
  const donutSegments =
    selectedDonutTab === 'EXPENSE'
      ? [
          {
            label: 'Pengeluaran Harian',
            value: summary.dailyTrackerOperationalTotal,
            color: '#10b981',
          },
          {
            label: 'Jajan & Tabung Aira',
            value: summary.dailyTrackerAiraSavingTotal,
            color: '#eab308',
          },
          {
            label: 'Fixed Cost / Rumah',
            value: summary.fixedCostActual,
            color: '#0ea5e9',
          },
          {
            label: 'Langganan & Hutang',
            value: summary.subDebtActual,
            color: '#2563eb',
          },
          {
            label: 'Jajan & Nongkrong',
            value: summary.hangoutTrackerTotal,
            color: '#14b8a6',
          },
        ]
      : selectedDonutTab === 'INCOME'
      ? [
          {
            label: 'Pendapatan Utama',
            value: summary.primaryIncome,
            color: '#10b981',
          },
          {
            label: 'Pendapatan Sampingan',
            value: summary.sideIncome,
            color: '#eab308',
          },
        ]
      : [
          {
            label: 'Investasi Saham',
            value:
              period.savings.find((s) => s.title.toLowerCase().includes('saham'))?.actual ||
              3_000_000,
            color: '#10b981',
          },
          {
            label: 'Dana Darurat',
            value:
              period.savings.find((s) => s.title.toLowerCase().includes('darurat'))?.actual ||
              1_441_000,
            color: '#0ea5e9',
          },
          {
            label: 'Saldo Bank BSI',
            value: period.accounts.find((a) => a.code === 'BSI')?.balance || 0,
            color: '#eab308',
          },
        ];

  const donutTotal = Math.max(
    1,
    donutSegments.reduce((acc, s) => acc + s.value, 0)
  );

  const focusedSegment =
    activeDonutIndex !== null && donutSegments[activeDonutIndex]
      ? donutSegments[activeDonutIndex]
      : null;

  // 3. Daily trend points
  const dateGroupMap = new Map<string, number>();
  sortDailyExpensesChronologically(period.dailyExpenses, 'ASC').forEach((item) => {
    const prev = dateGroupMap.get(item.date) || 0;
    dateGroupMap.set(item.date, prev + item.total);
  });
  const dailyTrendPoints = Array.from(dateGroupMap.entries())
    .slice(0, 12)
    .map(([date, total]) => ({ date, total }));

  const maxTrendVal = Math.max(1, ...dailyTrendPoints.map((p) => p.total));
  const activeTrendPoint =
    activeTrendIndex !== null && dailyTrendPoints[activeTrendIndex]
      ? dailyTrendPoints[activeTrendIndex]
      : dailyTrendPoints[0] || null;

  const svgWidth = 520;
  const svgHeight = 140;
  const trendCoords = dailyTrendPoints.map((pt, idx) => {
    const x =
      dailyTrendPoints.length === 1
        ? svgWidth / 2
        : (idx / (dailyTrendPoints.length - 1)) * (svgWidth - 36) + 18;
    const ratio = animateReady ? pt.total / maxTrendVal : 0.08;
    const y = svgHeight - 18 - ratio * (svgHeight - 38);
    return { x, y, date: pt.date, total: pt.total };
  });

  const linePath =
    trendCoords.length > 0
      ? trendCoords
          .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
          .join(' ')
      : '';

  const areaPath =
    trendCoords.length > 1
      ? `${linePath} L ${trendCoords[trendCoords.length - 1].x.toFixed(1)} ${svgHeight} L ${trendCoords[0].x.toFixed(1)} ${svgHeight} Z`
      : '';

  const savingRatio =
    summary.totalIncome > 0 ? Math.round((summary.savingActual / summary.totalIncome) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* SECTION A: HERO WEALTH & SUMMARY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Dominant Focal Anchor */}
        <div className="lg:col-span-7 rounded-3xl liquid-glass-interactive p-6 flex flex-col justify-between relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-gradient-to-br from-emerald-300/30 via-sky-300/25 to-yellow-200/35 blur-3xl ambient-orb"
          />

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Saldo Akhir · {period.monthLabel}
                </span>
                <InfoStarTooltip
                  tone="amber"
                  title="Rumus Dinamis Saldo Akhir"
                  ariaLabel="Lihat rumus saldo akhir"
                  content={
                    <span>
                      Saldo Awal (<strong>{formatCompactIDR(summary.openingBalance)}</strong>) +
                      Pendapatan (<strong>{formatCompactIDR(summary.totalIncome)}</strong>) − Total
                      Pengeluaran (<strong>{formatCompactIDR(summary.totalExpenseActual)}</strong>) −
                      Tabungan (<strong>{formatCompactIDR(summary.savingActual)}</strong>).
                    </span>
                  }
                />
              </div>

              <div className="mt-2.5 flex items-baseline gap-3 flex-wrap">
                <h2
                  data-testid="closing-balance-value"
                  className={`text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight ${
                    isSurplus
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatIDR(summary.closingBalance, true)}
                </h2>
                <span
                  className={`text-xs font-semibold ${
                    isSurplus
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {isSurplus ? 'Surplus' : 'Defisit'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onQuickAddDailyExpense}
              data-preserve-white="true"
              className="btn-3d-emerald px-4 py-2.5 rounded-2xl font-bold text-xs flex items-center gap-2 liquid-btn whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Catat Transaksi</span>
            </button>
          </div>

          <div className="relative z-10 mt-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span>Rasio Alokasi Kas Keluar</span>
              <span className="font-mono font-bold tabular-nums text-slate-700 dark:text-slate-200">
                {summary.totalIncome > 0
                  ? Math.min(
                      999,
                      Math.round(
                        ((summary.totalExpenseActual + summary.savingActual) /
                          summary.totalIncome) *
                          100
                      )
                    )
                  : 0}
                %
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-emerald-100/80 dark:bg-slate-800/80 overflow-hidden p-[1px] shadow-inner">
              <div
                className={`h-full rounded-full liquid-bar-fill ${
                  isSurplus
                    ? 'bg-gradient-to-r from-emerald-500 via-sky-500 to-yellow-400'
                    : 'bg-gradient-to-r from-rose-500 via-amber-400 to-yellow-400'
                }`}
                style={{
                  width: `${
                    summary.totalIncome > 0
                      ? Math.min(
                          100,
                          Math.max(
                            8,
                            Math.round(
                              ((summary.totalExpenseActual + summary.savingActual) /
                                summary.totalIncome) *
                                100
                            )
                          )
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="relative z-10 mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-medium">Saldo Awal</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-600 dark:text-amber-300">
                  {summary.isOpeningBalanceRevised ? 'Direvisi' : 'Rollover'}
                </span>
                <InfoStarTooltip
                  tone="sky"
                  size="xs"
                  title="Catatan Saldo Awal"
                  ariaLabel="Lihat catatan saldo awal"
                  content={
                    <div className="space-y-1">
                      <p>{period.openingBalanceRevisionNote || 'Rollover otomatis bulan sebelumnya.'}</p>
                      {summary.isOpeningBalanceRevised && (
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          Carry-over asli: {formatIDR(period.openingBalanceCarryOver)}
                        </p>
                      )}
                    </div>
                  }
                />
              </div>

              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span
                  data-testid="opening-balance-value"
                  className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white whitespace-nowrap"
                >
                  {formatIDR(summary.openingBalance)}
                </span>
                {summary.isOpeningBalanceRevised && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
                    (Asli: {formatCompactIDR(period.openingBalanceCarryOver)})
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenReviseOpeningBalance}
              className="btn-3d-amber px-4 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 liquid-btn whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer min-h-[40px]"
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" />
              <span>Revisi Saldo</span>
            </button>
          </div>
        </div>

        {/* Right Column: Master Recap Card */}
        <div className="lg:col-span-5 rounded-3xl liquid-glass-interactive p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon3DBadge tone="sky" size="sm" delayIndex={1}>
                  <Wallet className="w-4 h-4" />
                </Icon3DBadge>
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  Rekapitulasi Utama
                </span>
                <InfoStarTooltip
                  tone="emerald"
                  size="xs"
                  title="Rekapitulasi Master Spreadsheet"
                  ariaLabel="Info rekapitulasi utama"
                  content="Perbandingan total alokasi rencana vs aktual beserta agregat saldo Bank (BCA, BRI, BSI) dan E-Wallet (GoPay, DANA) secara real-time."
                />
              </div>
            </div>

            <div className="mt-4 divide-y divide-slate-200/75 dark:divide-slate-700/70">
              <div className="flex items-center justify-between py-2.5 gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-300">Total Rencana</span>
                <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatIDR(summary.totalAllocationPlanned)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-300">Total Aktual</span>
                <span className="text-sm font-bold font-mono tabular-nums text-amber-600 dark:text-amber-300">
                  {formatIDR(summary.totalAllocationActual)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-300">Saldo Bank</span>
                <span className="text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatIDR(summary.totalBankBalance)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-300">Saldo E-Wallet</span>
                <span className="text-sm font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
                  {formatIDR(summary.totalEwalletBalance)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-200/75 dark:border-slate-700/70 flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">Tagihan Rumah</span>
            <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
              {summary.paidFixedCount} / {summary.totalFixedCount} Lunas
            </span>
          </div>
        </div>
      </div>

      {/* SECTION A2: 4-COLUMN SYMMETRICAL 3D KPI STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigateTab('budget')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigateTab('budget');
            }
          }}
          className="text-left rounded-3xl liquid-glass-interactive p-5 flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-400"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                Pendapatan
              </span>
              <InfoStarTooltip
                tone="emerald"
                size="xs"
                title="Rincian Pendapatan"
                ariaLabel="Info pendapatan"
                content={`Utama: ${formatIDR(summary.primaryIncome)} · Sampingan: ${formatIDR(summary.sideIncome)}.`}
              />
            </div>
            <Icon3DBadge tone="emerald" size="sm" delayIndex={0}>
              <ArrowUpRight className="w-4 h-4" />
            </Icon3DBadge>
          </div>
          <p
            data-testid="kpi-income"
            className="mt-3 text-xl xl:text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white"
          >
            {formatIDR(summary.totalIncome)}
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-200/75 dark:border-slate-700/70 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>Utama {formatCompactIDR(summary.primaryIncome)}</span>
            <span>·</span>
            <span>Samping {formatCompactIDR(summary.sideIncome)}</span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigateTab('budget')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigateTab('budget');
            }
          }}
          className="text-left rounded-3xl liquid-glass-interactive p-5 flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-rose-400"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                Pengeluaran
              </span>
              <InfoStarTooltip
                tone="amber"
                size="xs"
                title="Rincian Pengeluaran"
                ariaLabel="Info pengeluaran"
                content={`Fixed Cost: ${formatIDR(summary.fixedCostActual)} · Harian/Variable: ${formatIDR(summary.variableActual)}.`}
              />
            </div>
            <Icon3DBadge tone="rose" size="sm" delayIndex={1}>
              <ArrowDownRight className="w-4 h-4" />
            </Icon3DBadge>
          </div>
          <p
            data-testid="kpi-expense"
            className="mt-3 text-xl xl:text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white"
          >
            {formatIDR(summary.totalExpenseActual)}
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-200/75 dark:border-slate-700/70 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>Fixed {formatCompactIDR(summary.fixedCostActual)}</span>
            <span>·</span>
            <span>Harian {formatCompactIDR(summary.variableActual)}</span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigateTab('budget')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigateTab('budget');
            }
          }}
          className="text-left rounded-3xl liquid-glass-interactive p-5 flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                Tabungan
              </span>
              <InfoStarTooltip
                tone="amber"
                size="xs"
                title="Target & Rasio Tabungan"
                ariaLabel="Info tabungan"
                content={`Rasio tabungan ${savingRatio}% dari total pendapatan. Rencana target bulan ini: ${formatIDR(summary.savingPlanned)}.`}
              />
            </div>
            <Icon3DBadge tone="amber" size="sm" delayIndex={2}>
              <TrendingUp className="w-4 h-4" />
            </Icon3DBadge>
          </div>
          <p
            data-testid="kpi-saving"
            className="mt-3 text-xl xl:text-2xl font-extrabold font-mono tabular-nums text-amber-600 dark:text-amber-300"
          >
            {formatIDR(summary.savingActual)}
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-200/75 dark:border-slate-700/70 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>Rasio {savingRatio}%</span>
            <span>·</span>
            <span>Target {formatCompactIDR(summary.savingPlanned)}</span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigateTab('tracker')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigateTab('tracker');
            }
          }}
          className="text-left rounded-3xl liquid-glass-interactive p-5 flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-400"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                Tracker Harian
              </span>
              <InfoStarTooltip
                tone="sky"
                size="xs"
                title="Aktivitas Tracker Harian"
                ariaLabel="Info tracker harian"
                content={`${summary.dailyTrackerCount} transaksi harian tercatat. Jajan & nongkrong: ${formatIDR(summary.hangoutTrackerTotal)} (${summary.hangoutTrackerCount}x).`}
              />
            </div>
            <Icon3DBadge tone="sky" size="sm" delayIndex={3}>
              <TrendingDown className="w-4 h-4" />
            </Icon3DBadge>
          </div>
          <p
            data-testid="kpi-daily-tracker"
            className="mt-3 text-xl xl:text-2xl font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-300"
          >
            {formatIDR(summary.dailyTrackerTotal)}
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-200/75 dark:border-slate-700/70 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>{summary.dailyTrackerCount} Trx</span>
            <span>·</span>
            <span>Jajan {formatCompactIDR(summary.hangoutTrackerTotal)}</span>
          </div>
        </div>
      </div>

      {/* SECTION B: CONTINUOUS LIVING 3D CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Continuous 3D Animated Dual Bar Chart */}
        <div className="lg:col-span-7 rounded-3xl liquid-glass-interactive p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon3DBadge tone="emerald" size="sm" delayIndex={0}>
                <BarChart3 className="w-4 h-4" />
              </Icon3DBadge>
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Rencana vs Aktual
              </h3>
              <InfoStarTooltip
                tone="amber"
                size="xs"
                title="Grafik 3D Real-Time"
                ariaLabel="Info grafik rencana vs aktual"
                content={`Grafik bar 3D bergerak otomatis dan menyesuaikan proporsi nominal Rupiah (${period.monthLabel}) setiap kali database diperbarui.`}
              />
            </div>

            <div className="flex items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-200 dark:bg-slate-500 border border-sky-400/50 inline-block" />
                <span>Rencana</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                <span>Aktual</span>
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-3.5">
            {barCategories.map((cat, idx) => {
              const plannedPct = animateReady
                ? Math.min(100, Math.max(6, Math.round((cat.planned / maxBarValue) * 100)))
                : 4;
              const actualPct = animateReady
                ? Math.min(100, Math.max(6, Math.round((cat.actual / maxBarValue) * 100)))
                : 4;
              const isOverBudget = cat.actual > cat.planned && cat.planned > 0;
              const ratioToPlanned =
                cat.planned > 0 ? Math.round((cat.actual / cat.planned) * 100) : 0;
              const isHovered = hoveredBarIndex === idx;

              return (
                <div
                  key={cat.label}
                  onMouseEnter={() => setHoveredBarIndex(idx)}
                  onMouseLeave={() => setHoveredBarIndex(null)}
                  onClick={() => setHoveredBarIndex(isHovered ? null : idx)}
                  className={`p-3 rounded-2xl border transition-all duration-200 cursor-pointer ${
                    isHovered
                      ? 'liquid-glass-inset border-emerald-400/50 scale-[1.01]'
                      : 'bg-slate-50/70 dark:bg-slate-950/35 border-slate-200/70 dark:border-slate-700/60 hover:border-sky-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between text-xs gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        {cat.label}
                      </span>
                      <span
                        className={`text-[11px] font-mono font-bold tabular-nums ${
                          isOverBudget
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {ratioToPlanned}%
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[11px] sm:text-xs flex items-center gap-2">
                      <span className="text-slate-500 dark:text-slate-400">
                        {formatCompactIDR(cat.planned)}
                      </span>
                      <span className="text-slate-400">→</span>
                      <span
                        className={
                          isOverBudget
                            ? 'text-rose-600 dark:text-rose-400 font-bold'
                            : 'text-emerald-600 dark:text-emerald-400 font-bold'
                        }
                      >
                        {formatIDR(cat.actual)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="w-full h-2.5 bg-sky-100/80 dark:bg-slate-800/80 rounded-full overflow-hidden p-0.5 shadow-inner">
                      <div
                        className="h-full bg-gradient-to-r from-sky-300 to-blue-400 dark:from-slate-500 dark:to-slate-400 rounded-full liquid-bar-fill"
                        style={{
                          width: `${plannedPct}%`,
                          animationDelay: `${idx * 0.35}s`,
                        }}
                      />
                    </div>
                    <div className="w-full h-3 bg-emerald-100/70 dark:bg-slate-800/90 rounded-full overflow-hidden p-0.5 shadow-inner">
                      <div
                        className={`h-full rounded-full liquid-bar-fill bg-gradient-to-r ${
                          isOverBudget ? 'from-rose-500 via-amber-400 to-yellow-400' : cat.accent
                        }`}
                        style={{
                          width: `${actualPct}%`,
                          animationDelay: `${idx * 0.45 + 0.15}s`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 pt-3.5 border-t border-slate-200/75 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>
              Rencana:{' '}
              <strong className="font-mono text-slate-900 dark:text-white">
                {formatIDR(summary.totalAllocationPlanned)}
              </strong>
            </span>
            <span>
              Selisih:{' '}
              <strong
                className={`font-mono ${
                  summary.totalAllocationActual - summary.totalAllocationPlanned > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {formatIDR(summary.totalAllocationActual - summary.totalAllocationPlanned, true)}
              </strong>
            </span>
          </div>
        </div>

        {/* Continuous Living 3D Donut Chart */}
        <div className="lg:col-span-5 rounded-3xl liquid-glass-interactive p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon3DBadge tone="amber" size="sm" delayIndex={2}>
                  <PieChartIcon className="w-4 h-4" />
                </Icon3DBadge>
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  Proporsi Dana
                </h3>
                <InfoStarTooltip
                  tone="sky"
                  size="xs"
                  title="Interaksi Grafik Cincin 3D"
                  ariaLabel="Info proporsi dana"
                  content="Cincin 3D bergerak lembut secara kontinu. Arahkan kursor atau sentuh segmen/daftar untuk melihat rincian nominal dan persentase."
                />
              </div>

              <div className="flex items-center gap-1 p-1 liquid-glass-inset rounded-xl">
                {(
                  [
                    { key: 'EXPENSE', label: 'Keluar' },
                    { key: 'INCOME', label: 'Masuk' },
                    { key: 'SAVING', label: 'Tabung' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    data-preserve-white={selectedDonutTab === item.key ? 'true' : undefined}
                    onClick={() => {
                      setSelectedDonutTab(item.key);
                      setActiveDonutIndex(null);
                    }}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedDonutTab === item.key
                        ? 'btn-3d-emerald'
                        : 'text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row items-center gap-5">
              <div className="relative w-40 h-40 shrink-0 flex items-center justify-center donut-3d-alive">
                <svg
                  viewBox="0 0 100 100"
                  className="w-full h-full -rotate-90 overflow-visible drop-shadow-[0_12px_18px_rgba(14,165,233,0.22)]"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth="12"
                  />
                  {(() => {
                    let accumulatedPercent = 0;
                    const radius = 38;
                    const circumference = 2 * Math.PI * radius;
                    return donutSegments.map((seg, idx) => {
                      const pct = animateReady ? seg.value / donutTotal : 0;
                      const strokeDasharray = `${Math.max(0, pct * circumference - 2)} ${circumference}`;
                      const strokeDashoffset = -accumulatedPercent * circumference;
                      accumulatedPercent += seg.value / donutTotal;
                      const isSelected = activeDonutIndex === idx;

                      return (
                        <circle
                          key={seg.label}
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="transparent"
                          stroke={seg.color}
                          strokeWidth={isSelected ? '15.5' : '12.5'}
                          strokeLinecap="round"
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={strokeDashoffset}
                          onMouseEnter={() => setActiveDonutIndex(idx)}
                          onMouseLeave={() => setActiveDonutIndex(null)}
                          onClick={() => setActiveDonutIndex(isSelected ? null : idx)}
                          className="cursor-pointer transition-all duration-500 ease-out"
                        />
                      );
                    });
                  })()}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-300 truncate max-w-[92px]">
                    {focusedSegment ? focusedSegment.label : 'Total'}
                  </span>
                  <span className="text-xs font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {formatCompactIDR(focusedSegment ? focusedSegment.value : donutTotal)}
                  </span>
                  {focusedSegment && (
                    <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {Math.round((focusedSegment.value / donutTotal) * 100)}%
                    </span>
                  )}
                </div>
              </div>

              <div className="w-full space-y-1.5 min-w-0">
                {donutSegments.map((seg, idx) => {
                  const pct = Math.round((seg.value / donutTotal) * 100);
                  const isSelected = activeDonutIndex === idx;
                  return (
                    <button
                      type="button"
                      key={seg.label}
                      onMouseEnter={() => setActiveDonutIndex(idx)}
                      onMouseLeave={() => setActiveDonutIndex(null)}
                      onClick={() => setActiveDonutIndex(isSelected ? null : idx)}
                      className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-xs gap-2 transition-all cursor-pointer border ${
                        isSelected
                          ? 'liquid-glass-inset border-sky-400/50 scale-[1.02]'
                          : 'border-transparent hover:bg-emerald-50/70 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-md shrink-0 shadow-sm"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                          {seg.label}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-slate-900 dark:text-white font-semibold shrink-0">
                        {formatCompactIDR(seg.value)}{' '}
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          {pct}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3.5 border-t border-slate-200/75 dark:border-slate-700/70 flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
              COD {formatCompactIDR(summary.totalCodExpenses)} · TF{' '}
              {formatCompactIDR(summary.totalTfExpenses)}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('budget')}
              className="text-sky-600 dark:text-sky-400 hover:underline font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Anggaran →
            </button>
          </div>
        </div>
      </div>

      {/* SECTION B2: LIVE FLOWING WAVE TREND & 3D ACCOUNTS TRAFFIC */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 rounded-3xl liquid-glass-interactive p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon3DBadge tone="teal" size="sm" delayIndex={3}>
                <LineChart className="w-4 h-4" />
              </Icon3DBadge>
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Tren Harian
              </h3>
              <InfoStarTooltip
                tone="emerald"
                size="xs"
                title="Kurva Gelombang Real-Time"
                ariaLabel="Info tren harian"
                content={`Arus gelombang bergerak kontinu mengikuti transaksi harian (${period.monthLabel}). Sentuh titik atau batang untuk melihat detail tanggal.`}
              />
            </div>

            <div className="flex items-center gap-2.5">
              {activeTrendPoint && (
                <div className="px-3 py-1 rounded-xl liquid-glass-inset text-xs font-mono tabular-nums flex items-center gap-1.5">
                  <span className="text-slate-500 dark:text-slate-400">
                    {activeTrendPoint.date}
                  </span>
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {formatIDR(activeTrendPoint.total)}
                  </strong>
                </div>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('tracker')}
                className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Tracker →
              </button>
            </div>
          </div>

          {dailyTrendPoints.length === 0 ? (
            <div className="my-8 text-center py-8 border border-dashed border-sky-300/70 dark:border-slate-700 rounded-2xl">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada transaksi harian.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              <div className="relative w-full h-36 rounded-2xl liquid-glass-inset p-3 overflow-hidden">
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="w-full h-full overflow-visible"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="freshTrendArea" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.34" />
                      <stop offset="55%" stopColor="#0ea5e9" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#facc15" stopOpacity="0.16" />
                    </linearGradient>
                    <linearGradient id="freshTrendStroke" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#059669" />
                      <stop offset="50%" stopColor="#0284c7" />
                      <stop offset="100%" stopColor="#eab308" />
                    </linearGradient>
                  </defs>
                  {areaPath && (
                    <path
                      d={areaPath}
                      fill="url(#freshTrendArea)"
                      className="transition-all duration-700 ease-out"
                    />
                  )}
                  {linePath && (
                    <>
                      <path
                        d={linePath}
                        fill="none"
                        stroke="url(#freshTrendStroke)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="transition-all duration-700 ease-out"
                      />
                      <path
                        d={linePath}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2.2"
                        strokeOpacity="0.72"
                        strokeLinecap="round"
                        className="wave-stroke-alive"
                      />
                    </>
                  )}
                  {trendCoords.map((pt, idx) => {
                    const isFocused = activeTrendIndex === idx;
                    return (
                      <g
                        key={pt.date}
                        onMouseEnter={() => setActiveTrendIndex(idx)}
                        onClick={() => setActiveTrendIndex(idx)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isFocused ? 6.5 : 4.2}
                          fill={isFocused ? '#eab308' : '#10b981'}
                          stroke="#ffffff"
                          strokeWidth="2"
                          className="transition-all duration-300"
                        />
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Continuously Breathing 3D Vertical Bars */}
              <div className="h-24 flex items-end gap-2 pt-2 pb-1 px-2 border-b border-slate-200/80 dark:border-slate-700/70">
                {dailyTrendPoints.map((pt, idx) => {
                  const heightPct = animateReady
                    ? Math.max(14, Math.round((pt.total / maxTrendVal) * 100))
                    : 10;
                  const isFocused = activeTrendIndex === idx;
                  return (
                    <button
                      type="button"
                      key={pt.date}
                      onMouseEnter={() => setActiveTrendIndex(idx)}
                      onClick={() => setActiveTrendIndex(idx)}
                      className="flex-1 flex flex-col items-center justify-end h-full group relative cursor-pointer"
                      title={`${pt.date}: ${formatIDR(pt.total)}`}
                    >
                      <div
                        className={`w-full max-w-[30px] rounded-t-xl vertical-bar-3d-alive transition-all duration-500 ${
                          isFocused
                            ? 'bg-gradient-to-t from-emerald-500 via-sky-400 to-yellow-300'
                            : 'bg-gradient-to-t from-sky-500 via-teal-400 to-emerald-400 group-hover:from-emerald-500 group-hover:to-yellow-300'
                        }`}
                        style={{
                          height: `${heightPct}%`,
                          animationDelay: `${idx * 0.28}s`,
                        }}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400 overflow-x-auto px-1">
                {dailyTrendPoints.map((pt, idx) => (
                  <button
                    type="button"
                    key={pt.date}
                    onClick={() => setActiveTrendIndex(idx)}
                    className={`truncate cursor-pointer px-1.5 py-0.5 rounded-md transition-colors ${
                      activeTrendIndex === idx
                        ? 'text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-100/90 dark:bg-emerald-500/20'
                        : 'hover:text-sky-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {pt.date.slice(0, 5)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-200/75 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>
              Operasional:{' '}
              <strong className="font-mono text-slate-900 dark:text-white">
                {formatIDR(summary.dailyTrackerOperationalTotal)}
              </strong>
            </span>
            <span>
              Aira &amp; Nabung:{' '}
              <strong className="font-mono text-amber-600 dark:text-amber-300">
                {formatIDR(summary.dailyTrackerAiraSavingTotal)}
              </strong>
            </span>
          </div>
        </div>

        {/* Interactive 3D Accounts Traffic */}
        <div
          data-testid="dashboard-accounts-3d-traffic"
          onMouseMove={handleAccountMouseMove}
          onMouseLeave={() => {
            setAccountTilt3D({ rotateX: 0, rotateY: 0 });
            setHoveredAccountIndex(null);
          }}
          style={{
            transform: `perspective(1100px) rotateX(${accountTilt3D.rotateX}deg) rotateY(${accountTilt3D.rotateY}deg)`,
            transition: 'transform 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className="lg:col-span-5 rounded-3xl liquid-glass-interactive p-6 flex flex-col justify-between relative overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-gradient-to-br from-sky-300/25 via-emerald-300/25 to-yellow-200/25 blur-3xl ambient-orb"
          />

          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon3DBadge tone="gold" size="sm" delayIndex={4}>
                  <Landmark className="w-4 h-4" />
                </Icon3DBadge>
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  Rekening &amp; E-Wallet
                </h3>
                <InfoStarTooltip
                  tone="amber"
                  size="xs"
                  title="Grafik Trafik 3D Rekening"
                  ariaLabel="Info distribusi rekening"
                  content="Perbandingan Rencana Pos (biru) vs Saldo Aktual (hijau/kuning) dengan efek perspektif 3D dan shimmer hidup."
                />
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('accounts')}
                className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Kelola →
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 pb-2 border-b border-slate-200/75 dark:border-slate-700/70">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-sky-300 dark:bg-slate-500 inline-block" />
                  <span>Rencana</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                  <span>Aktual</span>
                </span>
              </div>
              <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                {formatCompactIDR(summary.totalAllAccountsBalance)}
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {(() => {
                const maxAccVal = Math.max(
                  1,
                  ...period.accounts.flatMap((a) => [a.plannedAllocation, a.balance])
                );

                return period.accounts.map((acc, idx) => {
                  const plannedPct = animateReady
                    ? Math.min(100, Math.max(6, Math.round((acc.plannedAllocation / maxAccVal) * 100)))
                    : 4;
                  const actualPct = animateReady
                    ? Math.min(100, Math.max(6, Math.round((acc.balance / maxAccVal) * 100)))
                    : 4;
                  const ratioPct =
                    acc.plannedAllocation > 0
                      ? Math.round((acc.balance / acc.plannedAllocation) * 100)
                      : acc.balance > 0
                      ? 100
                      : 0;
                  const isSurplusAcc = acc.balance >= acc.plannedAllocation;
                  const isHoveredAcc = hoveredAccountIndex === idx;

                  return (
                    <button
                      type="button"
                      key={acc.id}
                      onMouseEnter={() => setHoveredAccountIndex(idx)}
                      onMouseLeave={() => setHoveredAccountIndex(null)}
                      onClick={() => onNavigateTab('accounts')}
                      style={{
                        transform: isHoveredAcc ? 'translateZ(10px) scale(1.015)' : 'translateZ(0px)',
                        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                      className={`w-full text-left p-2.5 rounded-2xl border transition-all cursor-pointer ${
                        isHoveredAcc
                          ? 'liquid-glass-inset border-emerald-400/55 shadow-md'
                          : 'bg-white/65 dark:bg-slate-950/45 border-slate-200/75 dark:border-slate-700/60 hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <Payment3DIcon kind={acc.code} size="xs" />
                          <span className="font-bold text-slate-900 dark:text-white truncate">
                            {acc.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-[11px]">
                          <span
                            className={`font-bold ${
                              isSurplusAcc
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-300'
                            }`}
                          >
                            {ratioPct}%
                          </span>
                          <span className="text-slate-900 dark:text-white font-bold">
                            {formatCompactIDR(acc.balance)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="w-full h-1.5 bg-sky-100/80 dark:bg-slate-800/80 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-300 to-blue-400 dark:from-slate-500 dark:to-slate-400 liquid-bar-fill"
                            style={{
                              width: `${plannedPct}%`,
                              animationDelay: `${idx * 0.3}s`,
                            }}
                          />
                        </div>
                        <div className="w-full h-2 bg-emerald-100/75 dark:bg-slate-800/90 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full liquid-bar-fill bg-gradient-to-r ${
                              acc.category === 'BANK'
                                ? 'from-emerald-500 via-teal-400 to-sky-400'
                                : 'from-sky-500 via-cyan-400 to-yellow-300'
                            }`}
                            style={{
                              width: `${actualPct}%`,
                              animationDelay: `${idx * 0.4 + 0.1}s`,
                            }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                });
              })()}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200/75 dark:border-slate-700/70 flex items-center justify-between text-xs relative z-10">
            <span className="text-slate-600 dark:text-slate-300 font-medium">Hutang Khusus</span>
            <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-bold">
              {formatIDR(summary.totalSpecialLiabilities)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
