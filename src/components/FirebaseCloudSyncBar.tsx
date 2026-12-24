import React, { useRef } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  RefreshCw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { OWNER_VERIFIED_EMAIL } from '../utils/auth';

export type FirestoreSyncConnectionState =
  | 'INITIALIZING'
  | 'DISCONNECTED'
  | 'WRONG_ACCOUNT'
  | 'CONNECTING'
  | 'SYNCING'
  | 'CONNECTED'
  | 'ERROR';

interface FirebaseCloudSyncBarProps {
  state: FirestoreSyncConnectionState;
  connectedEmail: string | null;
  lastCloudSyncedAt: string | null;
  cloudErrorMessage: string | null;
  onConnectGoogle: () => void;
  onDisconnectGoogle: () => void;
  onForceSyncNow: () => void;
  onExportBackupJson: () => void;
  onImportBackupJson: (file: File) => void;
  compact?: boolean;
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Menunggu';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Aktif';
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return 'Aktif';
  }
}

export const FirebaseCloudSyncBar: React.FC<FirebaseCloudSyncBarProps> = ({
  state,
  connectedEmail,
  lastCloudSyncedAt,
  cloudErrorMessage,
  onConnectGoogle,
  onDisconnectGoogle,
  onForceSyncNow,
  onExportBackupJson,
  onImportBackupJson,
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackupJson(file);
    }
    if (e.target) {
      e.target.value = '';
    }
  };

  if (compact) {
    return (
      <div
        data-testid="firebase-sync-status-bar"
        className="flex flex-wrap items-center gap-2 text-xs"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleFileChange}
        />

        {state === 'CONNECTED' || state === 'SYNCING' ? (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200">
            <Cloud className={`w-3.5 h-3.5 text-emerald-400 shrink-0 ${state === 'SYNCING' ? 'animate-pulse' : ''}`} />
            <span className="font-semibold">
              {state === 'SYNCING' ? 'Menyinkronkan Cloud...' : 'Auto-Sync Cloud Aktif'}
            </span>
            <span className="hidden xl:inline text-[11px] font-mono text-emerald-300/80">
              · {formatSyncTime(lastCloudSyncedAt)}
            </span>
            <button
              type="button"
              onClick={onForceSyncNow}
              disabled={state === 'SYNCING'}
              data-testid="firebase-force-sync-btn"
              className="ml-1 px-2 py-0.5 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-100 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${state === 'SYNCING' ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={onDisconnectGoogle}
              data-testid="firebase-disconnect-btn"
              className="px-2 py-0.5 rounded-lg bg-slate-900/70 hover:bg-rose-500/30 text-slate-300 hover:text-rose-200 text-[11px] cursor-pointer"
            >
              Putuskan
            </button>
          </div>
        ) : state === 'WRONG_ACCOUNT' ? (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-[11px]">
              Akun ({connectedEmail}) bukan owner — gunakan {OWNER_VERIFIED_EMAIL}
            </span>
            <button
              type="button"
              onClick={onConnectGoogle}
              data-testid="firebase-switch-account-btn"
              className="px-2 py-0.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-[11px] cursor-pointer"
            >
              Ganti Akun
            </button>
          </div>
        ) : (
          <div className="inline-flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onConnectGoogle}
              disabled={state === 'CONNECTING'}
              data-testid="firebase-connect-google-btn"
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500/25 via-emerald-500/25 to-indigo-500/25 hover:from-cyan-500/40 hover:to-indigo-500/40 border border-cyan-400/50 text-cyan-100 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-60"
            >
              <Cloud className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span>
                {state === 'CONNECTING'
                  ? 'Menghubungkan Google...'
                  : 'Aktifkan Auto-Sync Cloud (Google)'}
              </span>
            </button>
            <button
              type="button"
              onClick={onExportBackupJson}
              title="Unduh Backup JSON Semua Bulan"
              className="px-2 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3 text-emerald-400" />
              <span className="hidden sm:inline">Backup JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Impor Backup JSON ke Perangkat & Cloud"
              className="px-2 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3 text-cyan-400" />
              <span className="hidden sm:inline">Impor JSON</span>
            </button>
          </div>
        )}

        {cloudErrorMessage && (
          <span
            data-testid="firebase-sync-error-text"
            className="text-[11px] text-rose-300 bg-rose-500/15 border border-rose-500/35 px-2.5 py-1 rounded-lg max-w-md"
          >
            {cloudErrorMessage}
          </span>
        )}
      </div>
    );
  }

  return (
    <section
      data-testid="firebase-cloud-sync-card"
      className="rounded-3xl liquid-glass-interactive p-5 border border-cyan-400/25 space-y-4"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
              state === 'CONNECTED' || state === 'SYNCING'
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : state === 'WRONG_ACCOUNT' || state === 'ERROR'
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                : 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
            }`}
          >
            {state === 'DISCONNECTED' || state === 'ERROR' ? (
              <CloudOff className="w-5 h-5" />
            ) : (
              <Cloud className={`w-5 h-5 ${state === 'SYNCING' ? 'animate-pulse' : ''}`} />
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Sinkronisasi Real-Time Cloud (Firebase Firestore)
            </h3>
            <p className="text-xs text-slate-300 mt-0.5 max-w-2xl">
              Menyatukan seluruh data bulan (Oktober, November, Desember 2026, dst.), transaksi, dan notifikasi secara otomatis antara{' '}
              <strong className="text-emerald-300">finpay.mrofiqi.id</strong> dan{' '}
              <strong className="text-cyan-300">Google AI Studio</strong> secara real-time dengan perlindungan akun owner{' '}
              <span className="font-mono text-amber-200">{OWNER_VERIFIED_EMAIL}</span>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state === 'CONNECTED' || state === 'SYNCING' ? (
            <>
              <button
                type="button"
                onClick={onForceSyncNow}
                disabled={state === 'SYNCING'}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${state === 'SYNCING' ? 'animate-spin' : ''}`} />
                <span>{state === 'SYNCING' ? 'Menyinkronkan...' : 'Gabungkan & Sync Cloud'}</span>
              </button>
              <button
                type="button"
                onClick={onDisconnectGoogle}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-rose-500/25 border border-white/10 hover:border-rose-400/40 text-slate-300 hover:text-rose-200 text-xs font-medium cursor-pointer"
              >
                Putuskan Akun
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onConnectGoogle}
              disabled={state === 'CONNECTING'}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Cloud className="w-4 h-4" />
              <span>
                {state === 'CONNECTING'
                  ? 'Menghubungkan Google...'
                  : 'Hubungkan Google Auto-Sync'}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-3 border-t border-white/10">
        <div className="p-3 rounded-2xl bg-slate-950/70 border border-white/10">
          <div className="text-[11px] text-slate-400">Status Koneksi Real-Time</div>
          <div className="mt-1 font-semibold text-white">
            {state === 'CONNECTED' && 'Terhubung & Aktif (2 Arah)'}
            {state === 'SYNCING' && 'Sedang Menyinkronkan Data...'}
            {state === 'CONNECTING' && 'Menunggu Login Google...'}
            {state === 'WRONG_ACCOUNT' && 'Email Bukan Owner'}
            {state === 'ERROR' && 'Perlu Otorisasi / Coba Lagi'}
            {(state === 'DISCONNECTED' || state === 'INITIALIZING') && 'Belum Terhubung'}
          </div>
          {connectedEmail && (
            <div className="mt-0.5 text-[11px] font-mono text-emerald-300 truncate">
              {connectedEmail}
            </div>
          )}
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/70 border border-white/10">
          <div className="text-[11px] text-slate-400">Sinkronisasi Cloud Terakhir</div>
          <div className="mt-1 font-mono font-semibold text-cyan-300">
            {lastCloudSyncedAt
              ? new Date(lastCloudSyncedAt).toLocaleString('id-ID')
              : 'Belum ada sinkronisasi Firestore'}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            Penggabungan otomatis berbasis timestamp terbaru (anti hapus bulan baru)
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/70 border border-white/10 flex flex-col justify-between gap-2">
          <div className="text-[11px] text-slate-400">Cadangan / Pindah Data Manual</div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportBackupJson}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Backup JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Impor JSON</span>
            </button>
          </div>
        </div>
      </div>

      {cloudErrorMessage && (
        <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
          {cloudErrorMessage}
        </div>
      )}
    </section>
  );
};
