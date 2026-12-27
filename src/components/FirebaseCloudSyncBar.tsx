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
import { Icon3DBadge } from './Icon3DBadge';
import { InfoStarTooltip } from './InfoStarTooltip';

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
    if (file) onImportBackupJson(file);
    if (e.target) e.target.value = '';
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
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-emerald-50/95 dark:bg-emerald-500/15 border border-emerald-300/80 dark:border-emerald-400/40 text-emerald-800 dark:text-emerald-200 shadow-sm">
            <Cloud className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 ${state === 'SYNCING' ? 'animate-pulse' : ''}`} />
            <span className="font-bold">
              {state === 'SYNCING' ? 'Sync...' : 'Cloud Aktif'}
            </span>
            <span className="hidden xl:inline text-[11px] font-mono text-emerald-700/80 dark:text-emerald-300/80">
              · {formatSyncTime(lastCloudSyncedAt)}
            </span>
            <button
              type="button"
              onClick={onForceSyncNow}
              disabled={state === 'SYNCING'}
              data-testid="firebase-force-sync-btn"
              data-preserve-white="true"
              className="btn-3d-emerald px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${state === 'SYNCING' ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={onDisconnectGoogle}
              data-testid="firebase-disconnect-btn"
              className="btn-3d-glass px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer hover:text-rose-600"
            >
              Putus
            </button>
          </div>
        ) : state === 'WRONG_ACCOUNT' ? (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-400/40 text-amber-800 dark:text-amber-200">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-[11px] font-medium truncate max-w-[200px]">
              {connectedEmail} bukan owner
            </span>
            <button
              type="button"
              onClick={onConnectGoogle}
              data-testid="firebase-switch-account-btn"
              className="btn-3d-amber px-2.5 py-1 rounded-xl font-bold text-[11px] cursor-pointer"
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
              data-preserve-white="true"
              className="btn-3d-sky px-3.5 py-1.5 rounded-2xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 min-h-[36px]"
            >
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span>
                {state === 'CONNECTING'
                  ? 'Menghubungkan...'
                  : 'Auto-Sync Cloud'}
              </span>
            </button>
            <button
              type="button"
              onClick={onExportBackupJson}
              title="Backup JSON"
              className="btn-3d-glass px-3 py-1.5 rounded-2xl text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[36px]"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">Backup</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Impor JSON"
              className="btn-3d-glass px-3 py-1.5 rounded-2xl text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[36px]"
            >
              <Upload className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="hidden sm:inline">Impor</span>
            </button>
            <InfoStarTooltip
              tone="sky"
              size="xs"
              title="Sinkronisasi Real-Time Cloud"
              ariaLabel="Info sinkronisasi cloud"
              content={
                <span>
                  Hubungkan akun Google <strong>{OWNER_VERIFIED_EMAIL}</strong> agar seluruh data
                  bulan &amp; transaksi otomatis tersinkronisasi 2 arah secara real-time antara AI
                  Studio dan <strong>finpay.mrofiqi.id</strong>.
                </span>
              }
            />
          </div>
        )}

        {cloudErrorMessage && (
          <InfoStarTooltip
            tone="amber"
            size="xs"
            title="Status Sinkronisasi"
            ariaLabel="Detail pesan sinkronisasi"
            content={cloudErrorMessage}
          />
        )}
      </div>
    );
  }

  return (
    <section
      data-testid="firebase-cloud-sync-card"
      className="rounded-3xl liquid-glass-interactive p-5 space-y-4"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Icon3DBadge
            tone={
              state === 'CONNECTED' || state === 'SYNCING'
                ? 'emerald'
                : state === 'WRONG_ACCOUNT' || state === 'ERROR'
                ? 'amber'
                : 'sky'
            }
            size="md"
          >
            {state === 'DISCONNECTED' || state === 'ERROR' ? (
              <CloudOff className="w-5 h-5" />
            ) : (
              <Cloud className={`w-5 h-5 ${state === 'SYNCING' ? 'animate-pulse' : ''}`} />
            )}
          </Icon3DBadge>

          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Cloud Auto-Sync (Firestore)
            </h3>
            <InfoStarTooltip
              tone="sky"
              size="xs"
              title="Sinkronisasi Real-Time 2 Arah"
              ariaLabel="Info sinkronisasi cloud"
              content={
                <span>
                  Menyatukan data bulan, transaksi, dan notifikasi secara real-time antara{' '}
                  <strong>finpay.mrofiqi.id</strong> dan <strong>Google AI Studio</strong> untuk
                  owner <strong>{OWNER_VERIFIED_EMAIL}</strong>.
                </span>
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state === 'CONNECTED' || state === 'SYNCING' ? (
            <>
              <button
                type="button"
                onClick={onForceSyncNow}
                disabled={state === 'SYNCING'}
                data-preserve-white="true"
                className="btn-3d-emerald px-4 py-2 rounded-2xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${state === 'SYNCING' ? 'animate-spin' : ''}`} />
                <span>{state === 'SYNCING' ? 'Menyinkronkan...' : 'Sync Sekarang'}</span>
              </button>
              <button
                type="button"
                onClick={onDisconnectGoogle}
                className="btn-3d-glass px-3.5 py-2 rounded-2xl text-xs font-semibold cursor-pointer hover:text-rose-600"
              >
                Putuskan
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onConnectGoogle}
              disabled={state === 'CONNECTING'}
              data-preserve-white="true"
              className="btn-3d-emerald px-4 py-2 rounded-2xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Cloud className="w-4 h-4" />
              <span>
                {state === 'CONNECTING' ? 'Menghubungkan...' : 'Hubungkan Google'}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-3 border-t border-slate-200/75 dark:border-slate-700/70">
        <div className="p-3.5 rounded-2xl liquid-glass-inset">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Status</div>
          <div className="mt-1 font-bold text-slate-900 dark:text-white">
            {state === 'CONNECTED' && 'Terhubung (Real-Time)'}
            {state === 'SYNCING' && 'Menyinkronkan...'}
            {state === 'CONNECTING' && 'Menunggu Login...'}
            {state === 'WRONG_ACCOUNT' && 'Email Bukan Owner'}
            {state === 'ERROR' && 'Perlu Otorisasi'}
            {(state === 'DISCONNECTED' || state === 'INITIALIZING') && 'Belum Terhubung'}
          </div>
          {connectedEmail && (
            <div className="mt-0.5 text-[11px] font-mono text-emerald-700 dark:text-emerald-300 truncate">
              {connectedEmail}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-2xl liquid-glass-inset">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Sync Terakhir
          </div>
          <div className="mt-1 font-mono font-bold text-sky-700 dark:text-sky-300">
            {lastCloudSyncedAt
              ? new Date(lastCloudSyncedAt).toLocaleString('id-ID')
              : 'Belum sinkron'}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl liquid-glass-inset flex flex-col justify-between gap-2">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Backup Manual
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportBackupJson}
              className="btn-3d-glass px-3 py-1.5 rounded-xl font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer text-emerald-700 dark:text-emerald-300"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-3d-glass px-3 py-1.5 rounded-xl font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer text-sky-700 dark:text-sky-300"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Impor JSON</span>
            </button>
          </div>
        </div>
      </div>

      {cloudErrorMessage && (
        <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-400/40 text-xs text-rose-700 dark:text-rose-200">
          {cloudErrorMessage}
        </div>
      )}
    </section>
  );
};
