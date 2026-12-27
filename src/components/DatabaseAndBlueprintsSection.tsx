import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Code2,
  Copy,
  Database,
  Download,
  Eye,
  FolderOpen,
  History,
  Lock,
  RefreshCw,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  CloudSyncConfig,
  MonthlyPeriodData,
  PeriodFinancialSummary,
  SyncQueueItem,
} from '../types/finance';
import { formatIDR } from '../utils/calculations';
import {
  GAS_INDEX_HTML_CODE,
  GOOGLE_APPS_SCRIPT_CODE,
  KOTLIN_CLEAN_ARCH_CODE,
  SWAGGER_OPENAPI_SPEC,
} from '../data/architectureBlueprints';
import { AndroidAndHostingGuide } from './AndroidAndHostingGuide';
import { ActionPopupData } from './Modals';

interface DatabaseAndBlueprintsSectionProps {
  period: MonthlyPeriodData;
  summary: PeriodFinancialSummary;
  syncQueue: SyncQueueItem[];
  syncConfig: CloudSyncConfig;
  isSyncing: boolean;
  onUpdateSyncConfig: (partial: Partial<CloudSyncConfig>) => void;
  onTriggerSyncNow: () => void;
  onTriggerPopup?: (
    status: ActionPopupData['status'],
    commandLabel: string,
    title: string,
    message: string
  ) => void;
}

export const DatabaseAndBlueprintsSection: React.FC<DatabaseAndBlueprintsSectionProps> = ({
  period,
  summary,
  syncQueue,
  syncConfig,
  isSyncing,
  onUpdateSyncConfig,
  onTriggerSyncNow,
  onTriggerPopup,
}) => {
  const [activeCodeTab, setActiveCodeTab] = useState<'GAS' | 'HTML' | 'KOTLIN' | 'SWAGGER'>('GAS');
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  const [showRawDbPreview, setShowRawDbPreview] = useState(false);

  const pendingQueueCount = syncQueue.filter((q) => !q.isSynced).length;

  const handleDownloadJsonVault = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      ownerEmail: 'itptgaramofficial@gmail.com',
      googleDriveAppsScriptEndpoint: syncConfig.appsScriptUrl,
      activePeriod: period,
      summary,
      syncQueue,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `DATABASE_VAULT_${period.periodId}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onTriggerPopup?.(
      'SUCCESS',
      'UNDUH DATABASE MANUAL',
      'Database JSON Cloud Vault Berhasil Diunduh',
      `Salinan lengkap database (${period.monthLabel}) telah diunduh sebagai berkas "DATABASE_VAULT_${period.periodId}.json".`
    );
  };

  const handleCopyCode = (code: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
    }
    setCopiedTab(label);
    setTimeout(() => setCopiedTab(null), 2000);
  };

  const currentCodeContent =
    activeCodeTab === 'GAS'
      ? GOOGLE_APPS_SCRIPT_CODE
      : activeCodeTab === 'HTML'
      ? GAS_INDEX_HTML_CODE
      : activeCodeTab === 'KOTLIN'
      ? KOTLIN_CLEAN_ARCH_CODE
      : SWAGGER_OPENAPI_SPEC;

  return (
    <div className="space-y-6">
      {/* SECTION 1: LOKASI DATABASE MANUAL (GOOGLE DRIVE SPREADSHEET & CLOUD VAULT INSPECTOR) */}
      <section
        data-testid="database-location-panel"
        className="rounded-3xl liquid-glass-interactive p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Lokasi Penyimpanan Database &amp; Akses Pemeriksaan Manual (Google Drive &amp; Cloud Vault)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Panduan lokasi fisik database Anda untuk dilihat secara manual di Google Drive (itptgaramofficial@gmail.com) maupun diunduh langsung
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRawDbPreview((prev) => !prev)}
              className="btn-3d-glass px-3.5 py-2 rounded-2xl text-cyan-700 dark:text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{showRawDbPreview ? 'Sembunyikan Isi Database' : 'Lihat Isi Database Manual'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJsonVault}
              className="btn-3d-emerald px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Database (.JSON)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl liquid-glass-inset space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold">
              <FolderOpen className="w-4 h-4" />
              <span>1. Di Google Drive Anda (Cloud)</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              Login ke <strong>drive.google.com</strong> dengan akun{' '}
              <span className="font-mono text-emerald-700 dark:text-emerald-300">
                itptgaramofficial@gmail.com
              </span>
              , lalu buka file Google Sheets <strong>FINANCIAL PLANNER</strong> &amp;{' '}
              <strong>DATA UPROVE LOG IN</strong> yang terhubung ke Apps Script Web App.
            </p>
          </div>

          <div className="p-4 rounded-2xl liquid-glass-inset space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-400 font-bold">
              <Database className="w-4 h-4" />
              <span>2. Di Cloud Firestore &amp; Server Vault</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              Tersinkronisasi otomatis ke <strong>Firebase Firestore</strong> (koleksi{' '}
              <span className="font-mono text-cyan-700 dark:text-cyan-300">finpay_periods</span>),
              file server{' '}
              <span className="font-mono text-cyan-700 dark:text-cyan-300">
                /.data/finplanner-cloud-vault.json
              </span>
              , dan master CSV.
            </p>
          </div>

          <div className="p-4 rounded-2xl liquid-glass-inset space-y-1.5">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-bold">
              <Download className="w-4 h-4" />
              <span>3. Di Perangkat Anda (Local &amp; Excel)</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              Tersimpan di LocalStorage browser (<span className="font-mono">aurelia_finplanner_periods_v2</span>) dan dapat
              dibuka manual di Microsoft Excel menggunakan tombol <strong>Ekspor CSV / .XLSX</strong>.
            </p>
          </div>
        </div>

        {showRawDbPreview && (
          <div className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/30 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-cyan-300">
              <span>LIVE INSPECTOR: /.data/finplanner-cloud-vault.json ({period.monthLabel})</span>
              <span>
                {period.dailyExpenses.length} Transaksi · {period.accounts.length} Rekening
              </span>
            </div>
            <pre className="text-[11px] font-mono text-slate-200 max-h-64 overflow-y-auto leading-relaxed">
              {JSON.stringify(
                {
                  periodId: period.periodId,
                  monthLabel: period.monthLabel,
                  summary: {
                    totalIncome: summary.totalIncome,
                    totalExpenseActual: summary.totalExpenseActual,
                    savingActual: summary.savingActual,
                    closingBalance: summary.closingBalance,
                    totalAllAccountsBalance: summary.totalAllAccountsBalance,
                  },
                  accounts: period.accounts,
                  dailyExpensesSample: period.dailyExpenses.slice(0, 5),
                },
                null,
                2
              )}
            </pre>
          </div>
        )}
      </section>

      {/* SECTION 2: KONFIGURASI AUTO-SYNC GOOGLE DRIVE & ANTREAN SINKRONISASI OFFLINE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Konfigurasi Endpoint Google Apps Script & Network Simulator */}
        <section className="lg:col-span-5 rounded-3xl liquid-glass-interactive p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Koneksi Google Sheets &amp; Offline Engine
                </h2>
              </div>
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>

            <div className="p-4 rounded-2xl liquid-glass-inset flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {syncConfig.simulateOfflineMode ? (
                  <WifiOff className="w-5 h-5 text-amber-500 shrink-0" />
                ) : (
                  <Wifi className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {syncConfig.simulateOfflineMode
                      ? 'Mode Offline Aktif (Tanpa Internet)'
                      : 'Terhubung ke Jaringan (Auto-Sync Aktif)'}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {syncConfig.simulateOfflineMode
                      ? 'Perubahan disimpan di LocalDB & masuk ke Sync Queue'
                      : 'Begitu online, antrean otomatis dikirim ke Google Sheets'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateSyncConfig({ simulateOfflineMode: !syncConfig.simulateOfflineMode })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  syncConfig.simulateOfflineMode
                    ? 'btn-3d-emerald'
                    : 'btn-3d-glass text-amber-700 dark:text-amber-300'
                }`}
              >
                {syncConfig.simulateOfflineMode ? 'Hubungkan Online' : 'Uji Mode Offline'}
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl liquid-glass-inset space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Status Database Cloud:</span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                    Terhubung Otomatis (Aktif)
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400 shrink-0">Endpoint Apps Script:</span>
                  <span
                    className="font-mono text-emerald-700 dark:text-emerald-300 truncate max-w-[200px]"
                    title={syncConfig.appsScriptUrl}
                  >
                    {syncConfig.appsScriptUrl}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Admin Email:</span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-300">
                    itptgaramofficial@gmail.com
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="gas-token-input-admin"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Enkripsi Keamanan Cloud Vault
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="gas-token-input-admin"
                    type="text"
                    readOnly
                    value={syncConfig.apiSecretToken}
                    className="w-full pl-8 pr-3 py-2 rounded-xl liquid-glass-inset text-xs font-mono text-emerald-700 dark:text-emerald-400 cursor-default"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              <span>Antrean Tertunda: </span>
              <strong className="font-mono text-amber-700 dark:text-amber-300">
                {pendingQueueCount} item
              </strong>
            </div>

            <button
              type="button"
              disabled={isSyncing || syncConfig.simulateOfflineMode}
              onClick={onTriggerSyncNow}
              className="btn-3d-emerald px-4 py-2 rounded-xl disabled:opacity-50 font-bold text-xs flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Menyinkronkan...' : 'Sync Sekarang ke Cloud'}</span>
            </button>
          </div>
        </section>

        {/* Right: Tabel Antrean Sinkronisasi (Sync Queue) & Log Revisi Saldo */}
        <section className="lg:col-span-7 rounded-3xl liquid-glass-interactive p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/10">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Antrean Sinkronisasi Lokal (Offline Sync Queue)
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Setiap perubahan data dicatat dengan timestamp, SHA-256 Checksum &amp; enkripsi AES-256-GCM
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-slate-600 dark:text-slate-300">
                Total Log: {syncQueue.length} Operasi
              </span>
            </div>

            {syncQueue.length === 0 ? (
              <div className="my-8 text-center py-8 border border-dashed border-slate-300 dark:border-white/15 rounded-2xl">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Belum ada aktivitas perubahan baru. Semua data awal telah tersinkronisasi.
                </p>
              </div>
            ) : (
              <div className="mt-4 max-h-72 overflow-y-auto divide-y divide-slate-200/70 dark:divide-white/10 pr-1">
                {syncQueue.map((q) => (
                  <div
                    key={q.queueId}
                    className="py-3 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                          {q.operation}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 dark:text-slate-400">{q.monthLabel}</span>
                      </div>
                      <p className="text-slate-900 dark:text-slate-100 font-semibold truncate">
                        {q.summary}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 truncate">
                        {q.checksumSha256} · {q.encryptedPayloadPreview}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`text-[11px] font-mono font-bold ${
                          q.isSynced
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {q.isSynced ? 'isSynced = true' : 'isSynced = false'}
                      </span>
                      <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                        {new Date(q.timestamp).toLocaleTimeString('id-ID')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Riwayat Revisi Saldo */}
          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-white/10">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
              Riwayat Rekonsiliasi &amp; Revisi Saldo ({period.revisionHistory.length})
            </p>
            <div className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
              {period.revisionHistory.slice(0, 4).map((rev) => (
                <div
                  key={rev.id}
                  className="flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-300 py-1 border-b border-slate-200/60 dark:border-white/5 last:border-b-0"
                >
                  <span className="truncate">
                    <strong className="text-slate-900 dark:text-white">{rev.targetName}:</strong>{' '}
                    {rev.reason}
                  </span>
                  <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300 shrink-0">
                    {formatIDR(rev.newBalance)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* SECTION 3: KODE BACKEND GOOGLE APPS SCRIPT (`Code.gs`), KOTLIN ANDROID & SWAGGER */}
      <section className="rounded-3xl liquid-glass-interactive p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Code2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Blueprint Kode Backend Google Apps Script (Code.gs), Kotlin Android &amp; OpenAPI
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Salin skrip Code.gs ke menu Extensions → Apps Script di Google Sheets Anda, lalu jalankan setupDatabase()
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 flex-wrap">
              {(
                [
                  { id: 'GAS', label: '1. Backend (Code.gs)' },
                  { id: 'HTML', label: '2. Frontend (index.html)' },
                  { id: 'KOTLIN', label: '3. Kotlin Android' },
                  { id: 'SWAGGER', label: '4. OpenAPI' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCodeTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCodeTab === tab.id
                      ? 'btn-3d-emerald'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleCopyCode(currentCodeContent, activeCodeTab)}
              className="btn-3d-glass px-3.5 py-2 rounded-xl text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedTab === activeCodeTab ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Kode</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Step-by-step Setup Guide */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="font-bold text-emerald-700 dark:text-emerald-400">
              Langkah 1: Pasang Code.gs
            </p>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Buka Google Sheets Anda di Google Drive → klik{' '}
              <strong>Extensions &gt; Apps Script</strong> → tempel kode Code.gs di bawah lalu
              jalankan fungsi setupDatabase().
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="font-bold text-amber-700 dark:text-amber-300">
              Langkah 2: Deploy Web App
            </p>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Klik <strong>Deploy &gt; New Deployment</strong> → pilih jenis{' '}
              <strong>Web App</strong>, atur <em>Execute as: Me</em> dan{' '}
              <em>Who has access: Anyone</em>.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="font-bold text-sky-700 dark:text-sky-400">Langkah 3: Hubungkan URL</p>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Salin URL Web App (https://script.google.com/macros/s/.../exec) ke konfigurasi di atas
              untuk mengaktifkan Auto-Sync 2 arah.
            </p>
          </div>
        </div>

        <pre className="mt-4 p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto max-h-96 leading-relaxed">
          <code>{currentCodeContent}</code>
        </pre>
      </section>

      {/* SECTION 4: ANDROID (.APK / .AAB) & RUMAHWEB (mrofiqi.id) HOSTING GUIDE */}
      <AndroidAndHostingGuide />
    </div>
  );
};
