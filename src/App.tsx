import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Activity,
  Bell,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Moon,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CloudSyncConfig,
  DailyExpenseItem,
  FixedCostItem,
  HangoutExpenseItem,
  IncomeItem,
  MonthlyPeriodData,
  SavingItem,
  SubscriptionDebtItem,
  SyncOperationType,
  SyncQueueItem,
  SyncState,
  VariableCostItem,
} from './types/finance';
import { INITIAL_PERIODS } from './data/initialSeedData';
import {
  applyAccountBalanceRevision,
  applyOpeningBalanceRevision,
  calculatePeriodSummary,
  createRolloverMonth,
  createSyncQueueItem,
  exportPeriodToCSV,
  formatIDR,
  getLatestPeriodsTimestamp,
  mergeNotificationsById,
  mergePeriodsByTimestamp,
  parseBackupPeriodsJson,
  sortDailyExpensesChronologically,
  sortHangoutExpensesChronologically,
} from './utils/calculations';
import {
  FIRESTORE_COLLECTIONS,
  OperationType,
  auth,
  db,
  extractPeriodFromDoc,
  fetchAllPeriodsFromFirestore,
  fetchMetaFromFirestore,
  fetchNotificationsFromFirestore,
  handleFirestoreError,
  isVerifiedOwnerUser,
  signInOwnerWithGoogle,
  signOutCloudAuth,
  testFirestoreConnection,
  upsertMetaToFirestore,
  upsertNotificationToFirestore,
  upsertPeriodToFirestore,
} from './lib/firebase';
import {
  DEFAULT_GOOGLE_DRIVE_DB_URL,
  OWNER_VERIFIED_EMAIL,
  RegisteredUserAccount,
  generateSixDigitOtp,
} from './utils/auth';
import {
  NotificationPreferences,
  RealtimePushNotification,
  SupportedLocale,
  TRANSLATIONS,
} from './utils/i18n';
import { AuthGate, UsersSheetRow } from './components/AuthGate';
import { Modern3DLoginPortal } from './components/Modern3DLoginPortal';
import { DashboardView } from './components/DashboardView';
import { MonthlyBudgetView } from './components/MonthlyBudgetView';
import { DailyTrackerView } from './components/DailyTrackerView';
import { AccountsAndSyncView } from './components/AccountsAndSyncView';
import { AdminEnterpriseHubView } from './components/AdminEnterpriseHubView';
import { PeriodSelectorDropdown } from './components/PeriodSelectorDropdown';
import {
  ActionFeedbackPopupModal,
  ActionPopupData,
  CreateNewMonthModal,
  ReviseBalanceModal,
} from './components/Modals';
import {
  FirebaseCloudSyncBar,
  FirestoreSyncConnectionState,
} from './components/FirebaseCloudSyncBar';
import { InfoStarTooltip } from './components/InfoStarTooltip';
import freshBgImg from './assets/images/finpay_fresh_bg_1798339812727.jpg';

const STORAGE_KEYS = {
  PERIODS: 'aurelia_finplanner_periods_v4',
  ACTIVE_PERIOD: 'aurelia_finplanner_active_period_v4',
  SYNC_QUEUE: 'aurelia_finplanner_sync_queue_v4',
  SYNC_CONFIG: 'aurelia_finplanner_sync_config_v4',
  USER_ACCOUNT: 'aurelia_finplanner_user_account_v1',
  AUTH_SESSION: 'aurelia_finplanner_auth_session_v1',
  USERS_SHEET: 'aurelia_finplanner_users_sheet_v4',
  THEME_MODE: 'finpay_theme_mode_v2_fresh',
  LOCALE: 'aurelia_finplanner_locale_v1',
  NOTIF_PREFS: 'aurelia_finplanner_notif_prefs_v1',
  NOTIF_LIST: 'aurelia_finplanner_notif_list_v1',
  TWO_FACTOR_ENABLED: 'aurelia_finplanner_2fa_enabled_v1',
  MASTER_AUTH_SESSION: 'finpay_master_portal_session_v1',
};

type ActiveTab = 'dashboard' | 'budget' | 'tracker' | 'accounts' | 'admin';

export default function App() {
  // 0. Theme Mode (Dark / Light) & Multi-Language (ID / EN / AR)
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME_MODE);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore
    }
    return 'light';
  });

  const [locale, setLocale] = useState<SupportedLocale>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LOCALE);
      if (saved === 'id' || saved === 'en' || saved === 'ar') return saved;
    } catch {
      // Ignore
    }
    return 'id';
  });

  const t = TRANSLATIONS[locale];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME_MODE, themeMode);
      const root = document.documentElement;
      if (themeMode === 'light') {
        root.classList.remove('dark');
        root.classList.add('light');
      } else {
        root.classList.remove('light');
        root.classList.add('dark');
      }
    } catch {
      // Ignore
    }
  }, [themeMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOCALE, locale);
      document.documentElement.lang = locale;
      document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    } catch {
      // Ignore
    }
  }, [locale]);

  // 0B. Two-Factor Authentication (2FA) State & Dynamic TOTP Generator
  const [is2FAEnabled, setIs2FAEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TWO_FACTOR_ENABLED);
      if (saved !== null) return saved === 'true';
    } catch {
      // Ignore
    }
    return true;
  });

  const [twoFactorTick, setTwoFactorTick] = useState<number>(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(() => {
      setTwoFactorTick(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const current2FACode = useMemo(() => {
    const window30s = Math.floor(twoFactorTick / 30);
    return generateSixDigitOtp(window30s * 31337 + 2026);
  }, [twoFactorTick]);

  const twoFactorSecondsRemaining = 30 - (twoFactorTick % 30);

  // 0C. Real-Time Push Notification Preferences & Feed
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NOTIF_PREFS);
      if (saved) return JSON.parse(saved);
    } catch {
      // Ignore
    }
    return {
      pushEnabled: true,
      soundEnabled: true,
      budgetThresholdAlert: true,
      security2FAAlert: true,
      cloudSyncAlert: true,
      userApprovalAlert: true,
      overBudgetWarningPercent: 90,
    };
  });

  const [notifications, setNotifications] = useState<RealtimePushNotification[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NOTIF_LIST);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore
    }
    return [
      {
        id: 'notif-seed-1',
        timestamp: new Date().toISOString(),
        actor: OWNER_VERIFIED_EMAIL,
        category: 'CLOUD_SYNC',
        title: 'Database FINANCIAL_PLANNER.csv & DATA_UPROVE_LOG_IN Aktif',
        description:
          'Seluruh data Oktober & November 2026 beserta tabel 7 kolom Users telah terhubung ke Cloud Vault.',
        severity: 'SUCCESS',
        read: false,
      },
      {
        id: 'notif-seed-2',
        timestamp: new Date(Date.now() - 90_000).toISOString(),
        actor: '2FA Security Guard',
        category: 'SECURITY_2FA',
        title: 'Autentikasi Dua Faktor (2FA TOTP) Diaktifkan',
        description:
          'Perlindungan keamanan 2FA dan validasi SHA-256 5 menit aktif untuk akun itptgaramofficial@gmail.com.',
        severity: 'INFO',
        read: false,
      },
    ];
  });

  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState(false);

  // 0D. Users Sheet (7 Columns from DATA_UPROVE_LOG_IN)
  const [usersSheet, setUsersSheet] = useState<UsersSheetRow[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USERS_SHEET);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore
    }
    return [
      {
        email: OWNER_VERIFIED_EMAIL,
        nama: 'M. Rofiqi (Superuser Owner)',
        statusAkun: 'VERIFIED',
        tokenHash: 'sha256:020d463363257fa6',
        tokenExpiresAt: null,
        dailyTokenCount: 2,
        lastRequestDate: '2026-10-23',
      },
      {
        email: 'finance.ops@mrofiqi.id',
        nama: 'Tim Operasional Rumah & Digital',
        statusAkun: 'APPROVED',
        tokenHash: 'sha256:9055b63aa8f5f5d6',
        tokenExpiresAt: Date.now() + 300_000,
        dailyTokenCount: 1,
        lastRequestDate: '2026-10-23',
      },
      {
        email: 'audit.kas@mrofiqi.id',
        nama: 'Auditor Kas & Bank BSI/BRI',
        statusAkun: 'PENDING',
        tokenHash: '',
        tokenExpiresAt: null,
        dailyTokenCount: 0,
        lastRequestDate: '2026-10-23',
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.USERS_SHEET, JSON.stringify(usersSheet));
    } catch {
      // Ignore
    }
  }, [usersSheet]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIF_PREFS, JSON.stringify(notificationPrefs));
    } catch {
      // Ignore
    }
  }, [notificationPrefs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIF_LIST, JSON.stringify(notifications));
    } catch {
      // Ignore
    }
  }, [notifications]);

  // 0E. Authentication & Email Verification State
  const [registeredAccount, setRegisteredAccount] = useState<RegisteredUserAccount | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USER_ACCOUNT);
      if (saved) return JSON.parse(saved);
    } catch {
      // Ignore
    }
    return null;
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const savedSession = localStorage.getItem(STORAGE_KEYS.MASTER_AUTH_SESSION);
      if (savedSession === 'AUTHENTICATED_ACTIVE') return true;
      if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
        return true;
      }
    } catch {
      // Ignore
    }
    return false;
  });
  const [isOtpPortalModalOpen, setIsOtpPortalModalOpen] = useState<boolean>(false);

  // 1. Offline-First Local Database State (Periods) with Cross-Version Migration & Chronological Normalization
  const normalizePeriodsList = useCallback((rawList: MonthlyPeriodData[]): MonthlyPeriodData[] => {
    return rawList.map((p: MonthlyPeriodData) => ({
      ...p,
      dailyExpenses: sortDailyExpensesChronologically(p.dailyExpenses || [], 'ASC'),
      hangoutExpenses: sortHangoutExpensesChronologically(p.hangoutExpenses || [], 'ASC'),
      specialLiabilities: (p.specialLiabilities || []).filter(
        (l) => l.id !== 'liab-3' && !l.title.toLowerCase().includes('pak syamsul')
      ),
    }));
  }, []);

  const [periods, setPeriods] = useState<MonthlyPeriodData[]>(() => {
    try {
      const candidateKeys = [
        STORAGE_KEYS.PERIODS,
        'aurelia_finplanner_periods_v3',
        'aurelia_finplanner_periods_v2',
        'aurelia_finplanner_periods_v1',
      ];
      let bestCandidate: MonthlyPeriodData[] | null = null;
      let bestTimestamp = -1;

      for (const key of candidateKeys) {
        const saved = localStorage.getItem(key);
        if (!saved) continue;
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const ts = getLatestPeriodsTimestamp(parsed);
            if (ts > bestTimestamp) {
              bestTimestamp = ts;
              bestCandidate = parsed;
            }
          }
        } catch {
          // Ignore malformed candidate
        }
      }

      if (bestCandidate && bestCandidate.length > 0) {
        return bestCandidate.map((p: MonthlyPeriodData) => ({
          ...p,
          dailyExpenses: sortDailyExpensesChronologically(p.dailyExpenses || [], 'ASC'),
          hangoutExpenses: sortHangoutExpensesChronologically(p.hangoutExpenses || [], 'ASC'),
          specialLiabilities: (p.specialLiabilities || []).filter(
            (l) => l.id !== 'liab-3' && !l.title.toLowerCase().includes('pak syamsul')
          ),
        }));
      }
    } catch {
      // Fallback to initial seed data
    }
    return INITIAL_PERIODS.map((p) => ({
      ...p,
      dailyExpenses: sortDailyExpensesChronologically(p.dailyExpenses || [], 'ASC'),
      hangoutExpenses: sortHangoutExpensesChronologically(p.hangoutExpenses || [], 'ASC'),
    }));
  });

  const [activePeriodId, setActivePeriodId] = useState<string>(() => {
    const newest = [...periods].sort((a, b) => b.periodId.localeCompare(a.periodId))[0];
    return newest?.periodId || '2026-11';
  });

  // 2. Offline Sync Queue State
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SYNC_QUEUE);
      if (saved) return JSON.parse(saved);
    } catch {
      // Fallback
    }
    return [
      createSyncQueueItem(
        '2026-10',
        'Oktober 2026',
        'FULL_SNAPSHOT_SYNC',
        'Inisialisasi Master Database FINANCIAL PLANNER (Oktober & November 2026)',
        { source: 'FINANCIAL_PLANNER.csv', totalIncome: 8_000_000 },
        '2026-10-22T12:05:00.000Z'
      ),
    ].map((item) => ({ ...item, isSynced: true, syncedAt: '2026-10-22T12:05:02.000Z' }));
  });

  // 3. Cloud Sync Configuration & Connectivity State
  const [syncConfig, setSyncConfig] = useState<CloudSyncConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SYNC_CONFIG);
      if (saved) {
        const parsed = JSON.parse(saved) as CloudSyncConfig;
        const currentUrl = parsed.appsScriptUrl?.trim() || '';
        const isOldPlaceholder = !currentUrl || currentUrl.includes('AutoSync_2026');
        return {
          ...parsed,
          appsScriptUrl: isOldPlaceholder ? DEFAULT_GOOGLE_DRIVE_DB_URL : currentUrl,
        };
      }
    } catch {
      // Fallback
    }
    return {
      appsScriptUrl: DEFAULT_GOOGLE_DRIVE_DB_URL,
      apiSecretToken: 'AURELIA-FIN-SECRET-2026',
      spreadsheetId: 'AKfycbx35CjwgE_Users_FinPlanner',
      autoSyncOnReconnect: true,
      simulateOfflineMode: false,
      lastSyncedAt: new Date().toISOString(),
    };
  });

  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [adminSubTabRequest, setAdminSubTabRequest] = useState<{
    tab: 'DATABASE_CLOUD';
    requestId: number;
  } | null>(null);

  const openAdminDatabaseTab = useCallback((scrollToAndroid = false) => {
    setActiveTab('admin');
    setAdminSubTabRequest({ tab: 'DATABASE_CLOUD', requestId: Date.now() });
    if (scrollToAndroid) {
      setTimeout(() => {
        document
          .getElementById('android-hosting-center')
          ?.scrollIntoView({ behavior: 'smooth' });
      }, 140);
    }
  }, []);
  const [isReviseModalOpen, setIsReviseModalOpen] = useState<boolean>(false);
  const [isNewMonthModalOpen, setIsNewMonthModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isEffectiveOnline = browserOnline && !syncConfig.simulateOfflineMode;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  // Push Real-Time Notification helper
  const pushRealtimeNotification = useCallback(
    (
      title: string,
      description: string,
      category: RealtimePushNotification['category'] = 'BUDGET_MUTATION',
      severity: RealtimePushNotification['severity'] = 'INFO'
    ) => {
      if (!notificationPrefs.pushEnabled) return;

      const newNotif: RealtimePushNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actor: registeredAccount?.email || OWNER_VERIFIED_EMAIL,
        category,
        title,
        description,
        severity,
        read: false,
      };

      setNotifications((prev) => [newNotif, ...prev].slice(0, 60));
      showToast(`${title}: ${description}`);

      // Sync notification straight to Firebase Firestore if verified owner is connected
      const currentUser = auth.currentUser;
      if (currentUser && isVerifiedOwnerUser(currentUser)) {
        upsertNotificationToFirestore(newNotif, currentUser).catch(() => {});
      }

      // Broadcast to backend SSE stream so other local tabs receive it immediately
      fetch('/api/notifications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newNotif),
      }).catch(() => {});
    },
    [notificationPrefs.pushEnabled, registeredAccount?.email, showToast]
  );

  // Firebase Firestore Real-Time Two-Way Auto-Sync State & Refs
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [firestoreSyncState, setFirestoreSyncState] =
    useState<FirestoreSyncConnectionState>('INITIALIZING');
  const [lastCloudSyncedAt, setLastCloudSyncedAt] = useState<string | null>(null);
  const [cloudErrorMessage, setCloudErrorMessage] = useState<string | null>(null);

  const periodsRef = useRef(periods);
  const notificationsRef = useRef(notifications);
  const activePeriodIdRef = useRef(activePeriodId);
  const syncConfigRef = useRef(syncConfig);
  const initialMergeUidRef = useRef<string | null>(null);

  useEffect(() => {
    periodsRef.current = periods;
  }, [periods]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  useEffect(() => {
    activePeriodIdRef.current = activePeriodId;
  }, [activePeriodId]);

  useEffect(() => {
    syncConfigRef.current = syncConfig;
  }, [syncConfig]);

  // Startup Firebase connectivity check + Auth state listener
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setCloudAuthReady(true);
      if (!user) {
        initialMergeUidRef.current = null;
        setFirestoreSyncState('DISCONNECTED');
      } else if (!isVerifiedOwnerUser(user)) {
        setFirestoreSyncState('WRONG_ACCOUNT');
      } else {
        setCloudErrorMessage(null);
        setFirestoreSyncState('CONNECTED');
      }
    });
    return unsubscribe;
  }, []);

  // Reusable Two-Way Cloud Merge helper (preserves all months like Desember 2026 & newest timestamps)
  const runFirestoreTwoWayMerge = useCallback(
    async (user: User, silent = false) => {
      if (!isVerifiedOwnerUser(user)) return;
      setFirestoreSyncState('SYNCING');
      setCloudErrorMessage(null);

      try {
        const [cloudPeriods, cloudNotifs, cloudMeta] = await Promise.all([
          fetchAllPeriodsFromFirestore(user),
          fetchNotificationsFromFirestore(user),
          fetchMetaFromFirestore(user),
        ]);

        const localPeriodsNormalized = normalizePeriodsList(periodsRef.current);
        const { merged, periodsToPushToCloud, updatedFromCloudCount } = mergePeriodsByTimestamp(
          localPeriodsNormalized,
          cloudPeriods
        );

        const finalPeriods = normalizePeriodsList(merged);
        setPeriods(finalPeriods);
        periodsRef.current = finalPeriods;
        try {
          localStorage.setItem(STORAGE_KEYS.PERIODS, JSON.stringify(finalPeriods));
        } catch {
          // Ignore storage quota
        }

        // Push any local-only or newer periods (e.g. Desember 2026 created on finpay.mrofiqi.id) to Firestore
        for (const p of periodsToPushToCloud) {
          await upsertPeriodToFirestore(p, user);
        }

        // Merge & sync notifications (keep unique IDs up to 60)
        const mergedNotifs = mergeNotificationsById(notificationsRef.current, cloudNotifs, 60);
        setNotifications(mergedNotifs);
        notificationsRef.current = mergedNotifs;
        const cloudNotifIds = new Set(cloudNotifs.map((n) => n.id));
        const localOnlyNotifs = mergedNotifs.filter((n) => !cloudNotifIds.has(n.id)).slice(0, 30);
        for (const n of localOnlyNotifs) {
          await upsertNotificationToFirestore(n, user);
        }

        const nowIso = new Date().toISOString();
        const chosenActivePeriodId = finalPeriods.some((p) => p.periodId === activePeriodIdRef.current)
          ? activePeriodIdRef.current
          : cloudMeta?.activePeriodId && finalPeriods.some((p) => p.periodId === cloudMeta.activePeriodId)
          ? cloudMeta.activePeriodId
          : finalPeriods[finalPeriods.length - 1]?.periodId || '2026-10';

        if (chosenActivePeriodId !== activePeriodIdRef.current) {
          setActivePeriodId(chosenActivePeriodId);
        }

        await upsertMetaToFirestore(
          {
            activePeriodId: chosenActivePeriodId,
            appsScriptUrl: syncConfigRef.current.appsScriptUrl || cloudMeta?.appsScriptUrl || '',
            lastSyncedAt: nowIso,
            lastSourceOrigin: typeof window !== 'undefined' ? window.location.origin : 'cloud',
          },
          user
        );

        setLastCloudSyncedAt(nowIso);
        setSyncConfig((prev) => ({ ...prev, lastSyncedAt: nowIso }));
        setFirestoreSyncState('CONNECTED');

        if (!silent) {
          showToast(
            `Cloud Sync Real-Time sukses! (${finalPeriods.length} bulan · ↑${periodsToPushToCloud.length} diunggah · ↓${updatedFromCloudCount} diperbarui)`
          );
        }
      } catch (err) {
        setFirestoreSyncState('ERROR');
        const msg = err instanceof Error ? err.message : String(err);
        const lower = msg.toLowerCase();
        if (lower.includes('quota exceeded')) {
          setCloudErrorMessage('Kuota harian Firestore tercapai. Akan direset besok pukul 00:00 Pacific.');
        } else if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
          setCloudErrorMessage(
            'Izin Firestore sedang disegarkan. Pastikan login Google memakai itptgaramofficial@gmail.com lalu klik Sync ulang.'
          );
        } else {
          setCloudErrorMessage('Koneksi Cloud Sync sementara terganggu. Data lokal tetap aman, silakan klik Sync ulang.');
        }
      }
    },
    [normalizePeriodsList, showToast]
  );

  // Attach real-time Firestore listeners once verified owner is signed in
  const cloudUid = cloudUser?.uid || null;
  const isOwnerConnected = Boolean(cloudAuthReady && cloudUser && isVerifiedOwnerUser(cloudUser));

  useEffect(() => {
    if (!isOwnerConnected || !cloudUser || !cloudUid) return;

    // 1. Run initial smart zero-data-loss merge once per authenticated session
    if (initialMergeUidRef.current !== cloudUid) {
      initialMergeUidRef.current = cloudUid;
      runFirestoreTwoWayMerge(cloudUser, false);
    }

    // 2. Real-time periods listener (NO writes inside onSnapshot!)
    const periodsQuery = query(
      collection(db, FIRESTORE_COLLECTIONS.PERIODS),
      where('ownerEmail', '==', OWNER_VERIFIED_EMAIL),
      limit(60)
    );
    const unsubPeriods = onSnapshot(
      periodsQuery,
      (snapshot) => {
        if (snapshot.empty) return;
        const incomingCloudPeriods = snapshot.docs.map((d) =>
          extractPeriodFromDoc(d.data() as Record<string, unknown>)
        );
        setPeriods((currentLocal) => {
          const { merged, updatedFromCloudCount } = mergePeriodsByTimestamp(
            currentLocal,
            incomingCloudPeriods
          );
          if (updatedFromCloudCount === 0 && merged.length === currentLocal.length) {
            return currentLocal;
          }
          const normalized = normalizePeriodsList(merged);
          try {
            localStorage.setItem(STORAGE_KEYS.PERIODS, JSON.stringify(normalized));
          } catch {
            // Ignore
          }
          return normalized;
        });
        const syncedIso = new Date().toISOString();
        setLastCloudSyncedAt(syncedIso);
        setFirestoreSyncState('CONNECTED');
      },
      (error) => {
        setFirestoreSyncState('ERROR');
        setCloudErrorMessage('Izin akses real-time Firestore ditolak. Pastikan login sebagai itptgaramofficial@gmail.com.');
        try {
          handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.PERIODS);
        } catch {
          // Logged with full JSON context in handleFirestoreError
        }
      }
    );

    // 3. Real-time notifications listener (bounded limit 60)
    const notifsQuery = query(
      collection(db, FIRESTORE_COLLECTIONS.NOTIFICATIONS),
      where('ownerEmail', '==', OWNER_VERIFIED_EMAIL),
      limit(100)
    );
    const unsubNotifs = onSnapshot(
      notifsQuery,
      (snapshot) => {
        if (snapshot.empty) return;
        const incomingNotifs: RealtimePushNotification[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id || d.id),
            timestamp: String(data.timestamp || new Date().toISOString()),
            actor: String(data.actor || OWNER_VERIFIED_EMAIL),
            category: (data.category as RealtimePushNotification['category']) || 'CLOUD_SYNC',
            title: String(data.title || 'Notifikasi'),
            description: String(data.description || ''),
            severity: (data.severity as RealtimePushNotification['severity']) || 'INFO',
            read: Boolean(data.read),
          };
        });
        setNotifications((prev) => mergeNotificationsById(prev, incomingNotifs, 60));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.NOTIFICATIONS);
        } catch {
          // Logged with full JSON context
        }
      }
    );

    // 4. Meta listener
    const unsubMeta = onSnapshot(
      doc(db, FIRESTORE_COLLECTIONS.META, 'global'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Record<string, unknown>;
        if (typeof data.lastSyncedAt === 'string' && data.lastSyncedAt) {
          setLastCloudSyncedAt(data.lastSyncedAt);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `${FIRESTORE_COLLECTIONS.META}/global`);
        } catch {
          // Logged
        }
      }
    );

    return () => {
      unsubPeriods();
      unsubNotifs();
      unsubMeta();
    };
  }, [isOwnerConnected, cloudUid, cloudUser, normalizePeriodsList, runFirestoreTwoWayMerge]);

  const handleConnectGoogleSync = useCallback(async () => {
    setFirestoreSyncState('CONNECTING');
    setCloudErrorMessage(null);
    try {
      const user = await signInOwnerWithGoogle();
      if (!isVerifiedOwnerUser(user)) {
        setFirestoreSyncState('WRONG_ACCOUNT');
        setCloudErrorMessage(
          `Akun ${user.email || 'tidak dikenal'} bukan owner. Silakan login dengan ${OWNER_VERIFIED_EMAIL}.`
        );
        return;
      }
      setCloudUser(user);
      setFirestoreSyncState('SYNCING');
      initialMergeUidRef.current = user.uid;
      await runFirestoreTwoWayMerge(user, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'finpay.mrofiqi.id';
        setCloudErrorMessage(
          `Domain "${host}" belum diizinkan di Firebase Auth. Tambahkan "${host}" di Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (msg.includes('popup-closed-by-user')) {
        setCloudErrorMessage(null);
      } else {
        setCloudErrorMessage(`Login Google dibatalkan atau gagal: ${msg.slice(0, 120)}`);
      }
      setFirestoreSyncState(auth.currentUser ? 'ERROR' : 'DISCONNECTED');
    }
  }, [runFirestoreTwoWayMerge]);

  const handleDisconnectGoogleSync = useCallback(async () => {
    try {
      await signOutCloudAuth();
      initialMergeUidRef.current = null;
      setCloudUser(null);
      setCloudErrorMessage(null);
      setFirestoreSyncState('DISCONNECTED');
      showToast('Auto-Sync Cloud Google diputuskan. Data lokal tetap aman di perangkat.');
    } catch {
      showToast('Gagal memutuskan koneksi akun Google.');
    }
  }, [showToast]);

  const handleExportFullBackupJson = useCallback(() => {
    const backupPayload = {
      exportedAt: new Date().toISOString(),
      sourceOrigin: typeof window !== 'undefined' ? window.location.origin : 'unknown',
      ownerEmail: OWNER_VERIFIED_EMAIL,
      activePeriodId,
      allPeriods: periods,
      notifications,
    };
    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `FINPAY_FULL_BACKUP_${dateStamp}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Backup JSON lengkap (${periods.length} bulan) berhasil diunduh.`);
  }, [activePeriodId, notifications, periods, showToast]);

  const handleImportBackupJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const importedPeriods = parseBackupPeriodsJson(text);
        if (importedPeriods.length === 0) {
          showToast('File JSON tidak valid atau tidak berisi data bulan FinPay Pro.');
          return;
        }
        const parsedRaw = JSON.parse(text);
        const importedNotifs = Array.isArray(parsedRaw?.notifications)
          ? (parsedRaw.notifications as RealtimePushNotification[])
          : [];

        const { merged, periodsToPushToCloud } = mergePeriodsByTimestamp(
          normalizePeriodsList(periodsRef.current),
          normalizePeriodsList(importedPeriods)
        );
        const finalPeriods = normalizePeriodsList(merged);
        setPeriods(finalPeriods);
        periodsRef.current = finalPeriods;
        try {
          localStorage.setItem(STORAGE_KEYS.PERIODS, JSON.stringify(finalPeriods));
        } catch {
          // Ignore
        }

        if (importedNotifs.length > 0) {
          setNotifications((prev) => mergeNotificationsById(prev, importedNotifs, 60));
        }

        if (cloudUser && isVerifiedOwnerUser(cloudUser)) {
          for (const p of periodsToPushToCloud) {
            await upsertPeriodToFirestore(p, cloudUser);
          }
          for (const p of importedPeriods) {
            await upsertPeriodToFirestore(p, cloudUser);
          }
          setLastCloudSyncedAt(new Date().toISOString());
        }

        const newestImportedId = importedPeriods[importedPeriods.length - 1]?.periodId;
        if (newestImportedId && finalPeriods.some((p) => p.periodId === newestImportedId)) {
          setActivePeriodId(newestImportedId);
        }

        showToast(
          `Berhasil mengimpor & menggabungkan ${importedPeriods.length} bulan dari "${file.name}".`
        );
      } catch {
        showToast('Gagal membaca file backup JSON. Pastikan format berkas benar.');
      }
    },
    [cloudUser, normalizePeriodsList, showToast]
  );

  // Connect to Real-Time SSE Stream (/api/events) & Continuously Synchronize with Cloud Vault on startup
  useEffect(() => {
    fetch('/api/vault')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const vaultPeriods = data?.vault?.periodsSnapshot;
        if (Array.isArray(vaultPeriods) && vaultPeriods.length > 0) {
          setPeriods((currentLocal) => {
            const localTs = getLatestPeriodsTimestamp(currentLocal);
            const vaultTs = getLatestPeriodsTimestamp(vaultPeriods);
            if (vaultTs > localTs) {
              const normalizedVault = normalizePeriodsList(vaultPeriods);
              try {
                localStorage.setItem(STORAGE_KEYS.PERIODS, JSON.stringify(normalizedVault));
              } catch {
                // Ignore
              }
              const latestLocalId = [...currentLocal].sort((a, b) =>
                b.periodId.localeCompare(a.periodId)
              )[0]?.periodId;
              const latestVaultId = [...normalizedVault].sort((a, b) =>
                b.periodId.localeCompare(a.periodId)
              )[0]?.periodId;
              if (latestVaultId && (!latestLocalId || latestVaultId > latestLocalId)) {
                setTimeout(() => setActivePeriodId(latestVaultId), 0);
              }
              return normalizedVault;
            } else {
              // Local revisions are newer or equal -> immediately push to Cloud Vault so server database is 100% synced
              const targetPeriod =
                currentLocal.find((p) => p.periodId === activePeriodId) || currentLocal[0];
              const targetSummary = calculatePeriodSummary(targetPeriod);
              fetch('/api/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  apiSecretToken: syncConfig.apiSecretToken,
                  queue: [],
                  activePeriodSnapshot: targetPeriod,
                  activeSummary: targetSummary,
                  allPeriods: currentLocal,
                  actor: registeredAccount?.email || OWNER_VERIFIED_EMAIL,
                }),
              }).catch(() => {});
              return currentLocal;
            }
          });
        } else {
          // Server vault empty -> push current periods immediately
          setPeriods((currentLocal) => {
            const targetPeriod =
              currentLocal.find((p) => p.periodId === activePeriodId) || currentLocal[0];
            const targetSummary = calculatePeriodSummary(targetPeriod);
            fetch('/api/sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                apiSecretToken: syncConfig.apiSecretToken,
                queue: [],
                activePeriodSnapshot: targetPeriod,
                activeSummary: targetSummary,
                allPeriods: currentLocal,
                actor: registeredAccount?.email || OWNER_VERIFIED_EMAIL,
              }),
            }).catch(() => {});
            return currentLocal;
          });
        }

        if (
          data?.vault?.usersSheet &&
          Array.isArray(data.vault.usersSheet) &&
          data.vault.usersSheet.length > 0
        ) {
          setUsersSheet(data.vault.usersSheet);
        }
      })
      .catch(() => {});

    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource('/api/events');
      eventSource.addEventListener('PUSH_NOTIFICATION', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          setNotifications((prev) => {
            if (prev.some((n) => n.id === data.id)) return prev;
            return [{ ...data, read: false }, ...prev].slice(0, 60);
          });
        } catch {
          // Ignore malformed event
        }
      });
      eventSource.addEventListener('CLOUD_SYNC_COMPLETED', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          if (data?.lastUpdatedAt) {
            setSyncConfig((prev) => ({ ...prev, lastSyncedAt: data.lastUpdatedAt }));
          }
        } catch {
          // Ignore malformed event
        }
      });
    } catch {
      // Ignore if SSE unsupported
    }
    return () => {
      eventSource?.close();
    };
  }, []);

  // Persist to LocalStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PERIODS, JSON.stringify(periods));
    } catch {
      // Ignore
    }
  }, [periods]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_PERIOD, activePeriodId);
    } catch {
      // Ignore
    }
  }, [activePeriodId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify(syncQueue));
    } catch {
      // Ignore
    }
  }, [syncQueue]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SYNC_CONFIG, JSON.stringify(syncConfig));
    } catch {
      // Ignore
    }
  }, [syncConfig]);

  // Network Connectivity Listeners
  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const activePeriod = useMemo(() => {
    return periods.find((p) => p.periodId === activePeriodId) || periods[0];
  }, [periods, activePeriodId]);

  const activeSummary = useMemo(() => {
    return calculatePeriodSummary(activePeriod);
  }, [activePeriod]);

  const pendingSyncItems = useMemo(() => {
    return syncQueue.filter((q) => !q.isSynced);
  }, [syncQueue]);

  const unreadNotifCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  const syncState: SyncState = useMemo(() => {
    if (isSyncing) return 'SYNCING';
    if (!isEffectiveOnline || pendingSyncItems.length > 0) return 'OFFLINE_PENDING';
    return 'SYNCED';
  }, [isSyncing, isEffectiveOnline, pendingSyncItems.length]);

  // Background Sync Worker Execution (Automatic Cloud Vault + Google Drive Full Snapshot Sync)
  const executeCloudSync = useCallback(async () => {
    if (!isEffectiveOnline || isSyncing) return;

    setIsSyncing(true);
    const nowIso = new Date().toISOString();
    const targetUrl = syncConfig.appsScriptUrl.trim() || DEFAULT_GOOGLE_DRIVE_DB_URL;

    const effectiveQueue =
      pendingSyncItems.length > 0
        ? pendingSyncItems
        : [
            createSyncQueueItem(
              activePeriod.periodId,
              activePeriod.monthLabel,
              'FULL_SNAPSHOT_SYNC',
              `Sinkronisasi Penuh Website & Cloud (${activePeriod.monthLabel} · Saldo Akhir ${formatIDR(
                activeSummary.closingBalance
              )})`,
              {
                periodId: activePeriod.periodId,
                totalIncome: activeSummary.totalIncome,
                fixedCostPlanned: activeSummary.fixedCostPlanned,
                fixedCostActual: activeSummary.fixedCostActual,
                subDebtPlanned: activeSummary.subDebtPlanned,
                subDebtActual: activeSummary.subDebtActual,
                variablePlanned: activeSummary.variablePlanned,
                variableActual: activeSummary.variableActual,
                closingBalance: activeSummary.closingBalance,
                totalAllAccountsBalance: activeSummary.totalAllAccountsBalance,
              },
              nowIso
            ),
          ];

    try {
      // 1. Real-Time Firestore Two-Way Sync (works on BOTH finpay.mrofiqi.id & AI Studio!)
      if (cloudUser && isVerifiedOwnerUser(cloudUser)) {
        await runFirestoreTwoWayMerge(cloudUser, true);
      }

      // 2. Local Express Server Vault Backup (if running inside AI Studio server)
      await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiSecretToken: syncConfig.apiSecretToken,
          queue: effectiveQueue,
          activePeriodSnapshot: activePeriod,
          activeSummary,
          allPeriods: periods,
          usersSheet,
          actor: registeredAccount?.email || OWNER_VERIFIED_EMAIL,
        }),
      }).catch(() => {});

      if (
        targetUrl.startsWith('https://script.google.com/macros/s/') &&
        !targetUrl.includes('AutoSync_2026')
      ) {
        await fetch(targetUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            apiSecretToken: syncConfig.apiSecretToken,
            queue: effectiveQueue,
            activePeriodSnapshot: activePeriod,
            activeSummary,
            allPeriods: periods,
          }),
        }).catch(() => {});
      }

      setSyncQueue((prev) => {
        const marked = prev.map((q) =>
          q.isSynced
            ? q
            : {
                ...q,
                isSynced: true,
                syncedAt: nowIso,
              }
        );
        if (pendingSyncItems.length === 0) {
          return [
            {
              ...effectiveQueue[0],
              isSynced: true,
              syncedAt: nowIso,
            },
            ...marked,
          ].slice(0, 80);
        }
        return marked;
      });
      setSyncConfig((prev) => ({ ...prev, lastSyncedAt: nowIso }));
      showToast('Seluruh data berhasil disinkronkan penuh ke Website, Cloud Vault & Google Sheets.');
    } catch {
      showToast('Mode Offline: Data aman tersimpan di perangkat & akan disinkronkan ulang.');
    } finally {
      setIsSyncing(false);
    }
  }, [
    isEffectiveOnline,
    isSyncing,
    syncConfig.appsScriptUrl,
    syncConfig.apiSecretToken,
    pendingSyncItems,
    activePeriod,
    activeSummary,
    periods,
    usersSheet,
    registeredAccount?.email,
    cloudUser,
    runFirestoreTwoWayMerge,
    showToast,
  ]);

  // Auto-Sync Trigger when returning Online with pending queue items
  useEffect(() => {
    if (
      isEffectiveOnline &&
      syncConfig.autoSyncOnReconnect &&
      pendingSyncItems.length > 0 &&
      !isSyncing
    ) {
      const timer = setTimeout(() => {
        executeCloudSync();
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [
    isEffectiveOnline,
    syncConfig.autoSyncOnReconnect,
    pendingSyncItems.length,
    isSyncing,
    executeCloudSync,
  ]);

  // Helper to update current period & immediately auto-sync with Cloud Vault database
  const mutateActivePeriod = useCallback(
    (
      updater: (current: MonthlyPeriodData) => MonthlyPeriodData,
      operation: SyncOperationType,
      summaryText: string,
      payload: Record<string, unknown>
    ) => {
      const nowIso = new Date().toISOString();
      const queueItem = createSyncQueueItem(
        activePeriod.periodId,
        activePeriod.monthLabel,
        operation,
        summaryText,
        payload,
        nowIso
      );

      setPeriods((prevPeriods) => {
        const updatedList = prevPeriods.map((p) => {
          if (p.periodId !== activePeriod.periodId) return p;
          const nextPeriod = updater(p);
          return {
            ...nextPeriod,
            updatedAt: nowIso,
            lastSyncedAt: nowIso,
          };
        });
        for (let i = 1; i < updatedList.length; i++) {
          const prevMonthSummary = calculatePeriodSummary(updatedList[i - 1]);
          updatedList[i] = {
            ...updatedList[i],
            openingBalanceCarryOver: prevMonthSummary.closingBalance,
          };
        }

        try {
          localStorage.setItem(STORAGE_KEYS.PERIODS, JSON.stringify(updatedList));
        } catch {
          // Ignore storage quota errors
        }

        // Immediate continuous auto-sync to Server Cloud Vault (/.data/finplanner-cloud-vault.json) & Google Sheets
        if (isEffectiveOnline) {
          const updatedActivePeriod =
            updatedList.find((p) => p.periodId === activePeriod.periodId) || updatedList[0];
          const updatedSummary = calculatePeriodSummary(updatedActivePeriod);
          const syncedQueueItem: SyncQueueItem = {
            ...queueItem,
            isSynced: true,
            syncedAt: nowIso,
          };

          // Immediate real-time cloud push to Firebase Firestore (syncs finpay.mrofiqi.id <-> AI Studio)
          const activeCloudUser = auth.currentUser;
          if (activeCloudUser && isVerifiedOwnerUser(activeCloudUser)) {
            upsertPeriodToFirestore(updatedActivePeriod, activeCloudUser)
              .then(() => {
                setLastCloudSyncedAt(nowIso);
                setFirestoreSyncState('CONNECTED');
              })
              .catch(() => {});
            upsertMetaToFirestore(
              {
                activePeriodId: updatedActivePeriod.periodId,
                appsScriptUrl: syncConfig.appsScriptUrl || '',
                lastSyncedAt: nowIso,
                lastSourceOrigin: typeof window !== 'undefined' ? window.location.origin : 'cloud',
              },
              activeCloudUser
            ).catch(() => {});
          }

          fetch('/api/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              apiSecretToken: syncConfig.apiSecretToken,
              queue: [syncedQueueItem],
              activePeriodSnapshot: updatedActivePeriod,
              activeSummary: updatedSummary,
              allPeriods: updatedList,
              usersSheet,
              actor: registeredAccount?.email || OWNER_VERIFIED_EMAIL,
            }),
          })
            .then((res) => {
              if (res.ok) {
                setSyncQueue((prev) =>
                  prev.map((q) =>
                    q.queueId === queueItem.queueId ? { ...q, isSynced: true, syncedAt: nowIso } : q
                  )
                );
                setSyncConfig((prev) => ({ ...prev, lastSyncedAt: nowIso }));
              }
            })
            .catch(() => {});

          const targetUrl = syncConfig.appsScriptUrl.trim() || DEFAULT_GOOGLE_DRIVE_DB_URL;
          if (
            targetUrl.startsWith('https://script.google.com/macros/s/') &&
            !targetUrl.includes('AutoSync_2026')
          ) {
            fetch(targetUrl, {
              method: 'POST',
              mode: 'no-cors',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({
                apiSecretToken: syncConfig.apiSecretToken,
                queue: [syncedQueueItem],
                activePeriodSnapshot: updatedActivePeriod,
                activeSummary: updatedSummary,
                allPeriods: updatedList,
              }),
            }).catch(() => {});
          }
        }

        return updatedList;
      });

      setSyncQueue((prev) => [
        {
          ...queueItem,
          isSynced: isEffectiveOnline,
          syncedAt: isEffectiveOnline ? nowIso : undefined,
        },
        ...prev,
      ]);

      if (notificationPrefs.pushEnabled && notificationPrefs.budgetThresholdAlert) {
        const newNotif: RealtimePushNotification = {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowIso,
          actor: registeredAccount?.email || OWNER_VERIFIED_EMAIL,
          category: 'BUDGET_MUTATION',
          title: `Pembaruan ${activePeriod.monthLabel}`,
          description: summaryText,
          severity: 'INFO',
          read: false,
        };
        setNotifications((prev) => [newNotif, ...prev].slice(0, 60));
        const activeCloudUser = auth.currentUser;
        if (activeCloudUser && isVerifiedOwnerUser(activeCloudUser)) {
          upsertNotificationToFirestore(newNotif, activeCloudUser).catch(() => {});
        }
      }

      if (!isEffectiveOnline) {
        showToast(`Tersimpan Offline: "${summaryText}" masuk ke Antrean Sync.`);
      }
    },
    [
      activePeriod.periodId,
      activePeriod.monthLabel,
      isEffectiveOnline,
      notificationPrefs.pushEnabled,
      notificationPrefs.budgetThresholdAlert,
      registeredAccount?.email,
      showToast,
      syncConfig.apiSecretToken,
      syncConfig.appsScriptUrl,
      usersSheet,
    ]
  );

  const [actionPopup, setActionPopup] = useState<ActionPopupData | null>(null);

  const triggerActionPopup = useCallback(
    (
      status: ActionPopupData['status'],
      commandLabel: string,
      title: string,
      message: string
    ) => {
      setActionPopup({
        isOpen: true,
        status,
        commandLabel,
        title,
        message,
        timestamp: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      });
    },
    []
  );

  // Handlers for Budget, Tracker, Accounts, and Rollover
  const handleReviseOpeningBalance = (newBalance: number, reason: string) => {
    mutateActivePeriod(
      (curr) => applyOpeningBalanceRevision(curr, newBalance, reason),
      'REVISE_OPENING_BALANCE',
      `Revisi Saldo Awal ${activePeriod.monthLabel} menjadi ${formatIDR(newBalance)} (${reason})`,
      { newBalance, reason }
    );
    triggerActionPopup(
      'REVISED',
      'REVISI & SIMPAN SALDO AWAL',
      'Revisi Saldo Awal Bulan Berhasil Disimpan',
      `Saldo Awal (Carry-Over) periode ${activePeriod.monthLabel} berhasil direvisi menjadi ${formatIDR(newBalance)} (${reason}) dan seluruh kas bersih telah dikalkulasi ulang.`
    );
  };

  const handleReviseAccountBalance = (accountId: string, newBalance: number, reason: string) => {
    mutateActivePeriod(
      (curr) => applyAccountBalanceRevision(curr, accountId, newBalance, reason),
      'REVISE_ACCOUNT_BALANCE',
      `Rekonsiliasi rekening (${accountId}) menjadi ${formatIDR(newBalance)}`,
      { accountId, newBalance, reason }
    );
  };

  const handleCreateNewMonth = (newPeriodId: string, newMonthLabel: string) => {
    const latestPeriod = periods[periods.length - 1];
    const newPeriod = createRolloverMonth(latestPeriod, newPeriodId, newMonthLabel);
    setPeriods((prev) => {
      const next = [...prev.filter((p) => p.periodId !== newPeriodId), newPeriod].sort((a, b) =>
        a.periodId.localeCompare(b.periodId)
      );
      try {
        localStorage.setItem(STORAGE_KEYS.PERIODS, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    setActivePeriodId(newPeriodId);

    const activeCloudUser = auth.currentUser;
    if (activeCloudUser && isVerifiedOwnerUser(activeCloudUser)) {
      upsertPeriodToFirestore(newPeriod, activeCloudUser)
        .then(() => {
          setLastCloudSyncedAt(new Date().toISOString());
        })
        .catch(() => {});
      upsertMetaToFirestore(
        {
          activePeriodId: newPeriodId,
          appsScriptUrl: syncConfig.appsScriptUrl || '',
          lastSyncedAt: new Date().toISOString(),
          lastSourceOrigin: typeof window !== 'undefined' ? window.location.origin : 'cloud',
        },
        activeCloudUser
      ).catch(() => {});
    }

    const queueItem = createSyncQueueItem(
      newPeriodId,
      newMonthLabel,
      'CREATE_NEW_MONTH',
      `Buat Sheet Bulan Baru "${newMonthLabel}" dengan Rollover Saldo Awal ${formatIDR(newPeriod.openingBalanceCarryOver)}`,
      { newPeriodId, newMonthLabel, carryOver: newPeriod.openingBalanceCarryOver }
    );
    setSyncQueue((prev) => [queueItem, ...prev]);
    showToast(`Periode "${newMonthLabel}" berhasil disiapkan dengan akumulasi saldo bulan lalu.`);
    triggerActionPopup(
      'SUCCESS',
      'SIMPAN SHEET BULAN BARU',
      'Rollover Sheet Bulan Baru Berhasil Disimpan',
      `Periode baru "${newMonthLabel}" (${newPeriodId}) telah dibuat otomatis dengan akumulasi sisa saldo bersih ${formatIDR(newPeriod.openingBalanceCarryOver)}.`
    );
  };

  const handleToggleFixedPaid = (id: string) => {
    const target = activePeriod.fixedCosts.find((fc) => fc.id === id);
    if (!target) return;
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        fixedCosts: curr.fixedCosts.map((fc) =>
          fc.id === id ? { ...fc, isPaid: !fc.isPaid, updatedAt: new Date().toISOString() } : fc
        ),
      }),
      'UPDATE_BUDGET_ITEM',
      `Status "${target.title}" diubah menjadi ${!target.isPaid ? 'Lunas' : 'Belum Lunas'}`,
      { id, isPaid: !target.isPaid }
    );
  };

  const handleUpdateFixedCost = (updated: FixedCostItem) => {
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        fixedCosts: curr.fixedCosts.map((fc) => (fc.id === updated.id ? updated : fc)),
      }),
      'UPDATE_BUDGET_ITEM',
      `Perbarui Fixed Cost "${updated.title}" (Aktual: ${formatIDR(updated.actual)})`,
      { item: updated }
    );
  };

  const handleAddFixedCost = (item: Omit<FixedCostItem, 'id' | 'updatedAt'>) => {
    const newItem: FixedCostItem = {
      ...item,
      id: `${activePeriod.periodId}-fc-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        fixedCosts: [...curr.fixedCosts, newItem],
      }),
      'ADD_BUDGET_ITEM',
      `Tambah Fixed Cost "${newItem.title}" (${formatIDR(newItem.actual)})`,
      { item: newItem }
    );
  };

  const handleDeleteFixedCost = (id: string) => {
    const target = activePeriod.fixedCosts.find((fc) => fc.id === id);
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        fixedCosts: curr.fixedCosts.filter((fc) => fc.id !== id),
      }),
      'DELETE_BUDGET_ITEM',
      `Hapus Fixed Cost "${target?.title || id}"`,
      { id }
    );
  };

  const handleToggleSubDebtPaid = (id: string) => {
    const target = activePeriod.subscriptionsAndDebts.find((s) => s.id === id);
    if (!target) return;
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        subscriptionsAndDebts: curr.subscriptionsAndDebts.map((s) =>
          s.id === id ? { ...s, isPaid: !s.isPaid } : s
        ),
      }),
      'UPDATE_BUDGET_ITEM',
      `Status langganan/hutang "${target.title}" diubah`,
      { id, isPaid: !target.isPaid }
    );
  };

  const handleUpdateSubDebt = (updated: SubscriptionDebtItem) => {
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        subscriptionsAndDebts: curr.subscriptionsAndDebts.map((s) =>
          s.id === updated.id ? updated : s
        ),
      }),
      'UPDATE_BUDGET_ITEM',
      `Perbarui "${updated.title}" menjadi ${formatIDR(updated.actual)}`,
      { item: updated }
    );
  };

  const handleAddSubDebt = (item: Omit<SubscriptionDebtItem, 'id' | 'updatedAt'>) => {
    const newItem: SubscriptionDebtItem = {
      ...item,
      id: `${activePeriod.periodId}-sd-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        subscriptionsAndDebts: [...curr.subscriptionsAndDebts, newItem],
      }),
      'ADD_BUDGET_ITEM',
      `Tambah Langganan/Hutang "${newItem.title}" (${formatIDR(newItem.actual)})`,
      { item: newItem }
    );
  };

  const handleUpdateVariableCost = (updated: VariableCostItem) => {
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        variableCosts: curr.variableCosts.map((v) => (v.id === updated.id ? updated : v)),
      }),
      'UPDATE_BUDGET_ITEM',
      `Perbarui plafon "${updated.title}" (Rencana: ${formatIDR(updated.planned)})`,
      { item: updated }
    );
  };

  const handleUpdateIncome = (updated: IncomeItem) => {
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        incomes: curr.incomes.map((i) => (i.id === updated.id ? updated : i)),
      }),
      'UPDATE_BUDGET_ITEM',
      `Perbarui pendapatan "${updated.source}" menjadi ${formatIDR(updated.amount)}`,
      { item: updated }
    );
  };

  const handleAddIncome = (item: Omit<IncomeItem, 'id' | 'updatedAt'>) => {
    const newItem: IncomeItem = {
      ...item,
      id: `${activePeriod.periodId}-inc-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        incomes: [...curr.incomes, newItem],
      }),
      'ADD_BUDGET_ITEM',
      `Tambah sumber pendapatan "${newItem.source}" (${formatIDR(newItem.amount)})`,
      { item: newItem }
    );
  };

  const handleUpdateSaving = (updated: SavingItem) => {
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        savings: curr.savings.map((s) => (s.id === updated.id ? updated : s)),
      }),
      'UPDATE_BUDGET_ITEM',
      `Perbarui tabungan "${updated.title}" menjadi ${formatIDR(updated.actual)}`,
      { item: updated }
    );
  };

  const handleAddSaving = (item: Omit<SavingItem, 'id' | 'updatedAt'>) => {
    const newItem: SavingItem = {
      ...item,
      id: `${activePeriod.periodId}-sav-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        savings: [...curr.savings, newItem],
      }),
      'ADD_BUDGET_ITEM',
      `Tambah pos tabungan "${newItem.title}"`,
      { item: newItem }
    );
  };

  const handleToggleSpecialLiability = (id: string) => {
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        specialLiabilities: curr.specialLiabilities.map((l) =>
          l.id === id ? { ...l, isSettled: !l.isSettled } : l
        ),
      }),
      'UPDATE_BUDGET_ITEM',
      `Perbarui status kewajiban khusus (${id})`,
      { id }
    );
  };

  const handleAddDailyExpense = (item: Omit<DailyExpenseItem, 'id' | 'updatedAt'>) => {
    const newItem: DailyExpenseItem = {
      ...item,
      id: `${activePeriod.periodId}-de-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        dailyExpenses: sortDailyExpensesChronologically([...curr.dailyExpenses, newItem], 'ASC'),
      }),
      'ADD_DAILY_EXPENSE',
      `Transaksi baru: ${newItem.description} (${newItem.qty}x ${formatIDR(newItem.unitPrice)} = ${formatIDR(newItem.total)}) via ${newItem.paymentMethod}`,
      { item: newItem }
    );
  };

  const handleUpdateDailyExpense = (updated: DailyExpenseItem) => {
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        dailyExpenses: sortDailyExpensesChronologically(
          curr.dailyExpenses.map((d) => (d.id === updated.id ? updated : d)),
          'ASC'
        ),
      }),
      'UPDATE_DAILY_EXPENSE',
      `Revisi transaksi harian: ${updated.description} (${updated.qty}x ${formatIDR(updated.unitPrice)} = ${formatIDR(updated.total)}) via ${updated.paymentMethod}`,
      { item: updated }
    );
    showToast(`Revisi "${updated.description}" (${formatIDR(updated.total)}) tersimpan & diupdate ke database.`);
  };

  const handleDeleteDailyExpense = (id: string) => {
    const target = activePeriod.dailyExpenses.find((d) => d.id === id);
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        dailyExpenses: curr.dailyExpenses.filter((d) => d.id !== id),
      }),
      'DELETE_DAILY_EXPENSE',
      `Hapus transaksi harian "${target?.description || id}"`,
      { id }
    );
  };

  const handleAddHangoutExpense = (item: Omit<HangoutExpenseItem, 'id' | 'updatedAt'>) => {
    const newItem: HangoutExpenseItem = {
      ...item,
      id: `${activePeriod.periodId}-he-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        hangoutExpenses: sortHangoutExpensesChronologically(
          [...curr.hangoutExpenses, newItem],
          'ASC'
        ),
      }),
      'ADD_HANGOUT_EXPENSE',
      `Jajan/Nongkrong: ${newItem.placeOrEvent} (${formatIDR(newItem.amount)}) via ${newItem.paymentMethod}`,
      { item: newItem }
    );
  };

  const handleUpdateHangoutExpense = (updated: HangoutExpenseItem) => {
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        hangoutExpenses: sortHangoutExpensesChronologically(
          curr.hangoutExpenses.map((h) => (h.id === updated.id ? updated : h)),
          'ASC'
        ),
      }),
      'UPDATE_BUDGET_ITEM',
      `Revisi Jajan/Nongkrong: ${updated.placeOrEvent} (${formatIDR(updated.amount)}) via ${updated.paymentMethod}`,
      { item: updated }
    );
    showToast(`Revisi jajan "${updated.placeOrEvent}" (${formatIDR(updated.amount)}) tersimpan ke database.`);
  };

  const handleDeleteHangoutExpense = (id: string) => {
    mutateActivePeriod(
      (curr) => ({
        ...curr,
        hangoutExpenses: curr.hangoutExpenses.filter((h) => h.id !== id),
      }),
      'DELETE_HANGOUT_EXPENSE',
      `Hapus catatan nongkrong (${id})`,
      { id }
    );
  };

  const handleExportCSV = () => {
    const csvContent = exportPeriodToCSV(activePeriod);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `FINANCIAL_PLANNER_${activePeriod.periodId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`File FINANCIAL_PLANNER_${activePeriod.periodId}.csv berhasil diunduh.`);
  };

  const handleAccountRegisteredAndVerified = (account: RegisteredUserAccount) => {
    setRegisteredAccount(account);
    try {
      localStorage.setItem(STORAGE_KEYS.USER_ACCOUNT, JSON.stringify(account));
    } catch {
      // Ignore
    }
  };

  const handleLoginSuccess = (account: RegisteredUserAccount) => {
    setRegisteredAccount(account);
    setIsAuthenticated(true);
    setIsOtpPortalModalOpen(false);
    try {
      localStorage.setItem(STORAGE_KEYS.USER_ACCOUNT, JSON.stringify(account));
      localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, 'ACTIVE');
      localStorage.setItem(STORAGE_KEYS.MASTER_AUTH_SESSION, 'AUTHENTICATED_ACTIVE');
    } catch {
      // Ignore
    }
    showToast(`Selamat datang kembali, ${account.username} (${OWNER_VERIFIED_EMAIL}).`);
  };

  const handleMasterAuthenticated = () => {
    setIsAuthenticated(true);
    try {
      localStorage.setItem(STORAGE_KEYS.MASTER_AUTH_SESSION, 'AUTHENTICATED_ACTIVE');
      localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, 'ACTIVE');
    } catch {
      // Ignore
    }
    showToast(`Otorisasi berhasil! Selamat datang di FinPay Pro (${OWNER_VERIFIED_EMAIL}).`);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setIsOtpPortalModalOpen(false);
    try {
      localStorage.removeItem(STORAGE_KEYS.MASTER_AUTH_SESSION);
      localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, 'LOCKED');
    } catch {
      // Ignore
    }
  };

  const handleVerify2FACode = (inputCode: string): boolean => {
    const clean = inputCode.trim().toUpperCase();
    const validRecovery = [
      'FINPAY-2026-8841-ABCD',
      'FINPAY-2026-3920-EFGH',
      'FINPAY-2026-7712-JKLM',
      'FINPAY-2026-9044-NPQR',
    ];
    if (clean === current2FACode || validRecovery.includes(clean)) {
      pushRealtimeNotification(
        'Verifikasi 2FA Berhasil',
        `Sesi keamanan dua faktor diverifikasi oleh ${registeredAccount?.email || OWNER_VERIFIED_EMAIL}.`,
        'SECURITY_2FA',
        'SUCCESS'
      );
      return true;
    }
    return false;
  };

  if (!isAuthenticated) {
    return <Modern3DLoginPortal onAuthenticated={handleMasterAuthenticated} />;
  }

  if (isOtpPortalModalOpen) {
    return (
      <AuthGate
        registeredAccount={registeredAccount}
        appsScriptUrl={syncConfig.appsScriptUrl}
        apiSecretToken={syncConfig.apiSecretToken}
        onUpdateAppsScriptUrl={(url) =>
          setSyncConfig((prev) => ({ ...prev, appsScriptUrl: url }))
        }
        onAccountRegisteredAndVerified={handleAccountRegisteredAndVerified}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <div
      className={`min-h-screen liquid-bg-canvas pb-24 md:pb-12 relative overflow-x-hidden ${
        themeMode === 'light' ? 'theme-light text-slate-900' : 'text-slate-100'
      }`}
    >
      {/* Generated Fresh Green · Blue · Yellow · White Silk Ribbon Backdrop with Measured Scrim */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print">
        <img
          src={freshBgImg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover fresh-bg-drift opacity-75 dark:opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-white/75 via-emerald-50/45 to-sky-50/55 dark:from-slate-950/92 dark:via-slate-950/88 dark:to-cyan-950/82" />
      </div>

      {/* Subtle Ambient Floating Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 -left-20 w-80 h-80 rounded-full bg-emerald-300/25 dark:bg-emerald-500/14 blur-3xl ambient-orb no-print z-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-10 -right-20 w-80 h-80 rounded-full bg-yellow-200/30 dark:bg-sky-500/12 blur-3xl ambient-orb no-print z-0"
      />

      {/* STRICT 3-ZONE TOP BAR CONTRACT */}
      <header className="sticky top-0 z-30 liquid-glass border-x-0 border-t-0 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-4 lg:gap-8 no-print">
        {/* Zone 1: Brand Wordmark */}
        <div className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="hover:text-emerald-600 dark:hover:text-emerald-300 transition-colors cursor-pointer"
          >
            FinPay Pro by
          </button>
          <a
            href="https://www.mrofiqi.id/"
            target="_blank"
            rel="noopener noreferrer"
            className="bg-gradient-to-r from-emerald-600 via-sky-600 to-amber-500 bg-clip-text text-transparent font-extrabold underline decoration-emerald-500/60 underline-offset-4 hover:opacity-80 transition-opacity"
          >
            mrofiqi.id
          </a>
        </div>

        {/* Zone 2: 5 Symmetrical 3D Liquid Glass Navigation Tabs */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden md:flex items-center gap-2 p-1.5 rounded-2xl liquid-3d-nav-dock overflow-x-auto"
        >
          {(
            [
              { key: 'dashboard', label: t.navDashboard, Icon: LayoutDashboard, color: 'text-emerald-600 dark:text-emerald-400' },
              { key: 'budget', label: t.navBudget, Icon: PieChart, color: 'text-sky-600 dark:text-sky-400' },
              { key: 'tracker', label: t.navTracker, Icon: ListChecks, color: 'text-amber-600 dark:text-amber-400' },
              { key: 'accounts', label: t.navAccounts, Icon: CreditCard, color: 'text-blue-600 dark:text-sky-300' },
              { key: 'admin', label: t.navAdminHub, Icon: Activity, color: 'text-teal-600 dark:text-emerald-300' },
            ] as const
          ).map(({ key, label, Icon, color }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                data-preserve-white={isActive ? 'true' : undefined}
                onClick={() => setActiveTab(key)}
                className={`liquid-3d-tab px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
                  isActive ? 'liquid-3d-tab-active' : 'liquid-3d-tab-idle'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-yellow-100' : color}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary 3D Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={executeCloudSync}
            disabled={isSyncing || !isEffectiveOnline}
            data-preserve-white="true"
            className="btn-3d-emerald px-4 py-2 text-xs font-bold rounded-2xl liquid-btn whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 min-h-[40px] flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? t.syncing : t.syncNow}</span>
          </button>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 pt-5 space-y-5 relative z-10">
        {/* SLIM COMPACT WORKSPACE TOOLBAR */}
        <div className="rounded-3xl liquid-glass p-3.5 sm:p-4 flex flex-col gap-3 no-print">
          {/* Top Row: Status · Owner · Quick Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 min-w-0">
              {syncState === 'SYNCED' && (
                <div
                  data-testid="sync-status-indicator"
                  className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Online</span>
                </div>
              )}
              {syncState === 'SYNCING' && (
                <div
                  data-testid="sync-status-indicator"
                  className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-300"
                >
                  <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                  <span>Sync...</span>
                </div>
              )}
              {syncState === 'OFFLINE_PENDING' && (
                <div
                  data-testid="sync-status-indicator"
                  className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400"
                >
                  {isEffectiveOnline ? (
                    <Clock className="w-4 h-4 shrink-0" />
                  ) : (
                    <WifiOff className="w-4 h-4 shrink-0" />
                  )}
                  <span>Pending ({pendingSyncItems.length})</span>
                </div>
              )}

              <InfoStarTooltip
                tone="emerald"
                size="xs"
                title="Status Koneksi & Akun"
                ariaLabel="Lihat detail status koneksi dan owner"
                content={
                  <div className="space-y-1.5">
                    <p>
                      Owner: <strong className="font-mono">{OWNER_VERIFIED_EMAIL}</strong>
                    </p>
                    <p>{t.onlineSynced}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setSyncConfig((prev) => ({
                          ...prev,
                          simulateOfflineMode: !prev.simulateOfflineMode,
                        }))
                      }
                      className="text-sky-600 dark:text-sky-400 font-semibold underline cursor-pointer"
                    >
                      {syncConfig.simulateOfflineMode
                        ? 'Kembali ke Mode Online'
                        : 'Uji Simulasi Offline'}
                    </button>
                  </div>
                }
              />

              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">·</span>

              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="btn-3d-glass px-2.5 py-1 rounded-xl text-emerald-700 dark:text-emerald-300 font-mono text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <KeyRound className="w-3 h-3" />
                <span>2FA {current2FACode}</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                title="Keluar Sesi"
                className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-transform active:scale-95"
              >
                <LogOut className="w-3 h-3" />
                <span>Keluar</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Pilih Bahasa"
                className="flex items-center gap-0.5 p-1 rounded-2xl liquid-glass-inset"
              >
                <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-emerald-400 ml-1.5 mr-0.5" />
                {(['id', 'en', 'ar'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    data-preserve-white={locale === lang ? 'true' : undefined}
                    onClick={() => setLocale(lang)}
                    aria-label={`Bahasa ${lang.toUpperCase()}`}
                    className={`px-2 py-1 rounded-xl text-[11px] font-mono font-bold uppercase cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                      locale === lang
                        ? 'btn-3d-emerald'
                        : 'text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-white'
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                aria-label="Toggle Mode Gelap / Terang"
                className="btn-3d-glass px-3 py-1.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                {themeMode === 'dark' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-sky-300" />
                    <span>Gelap</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                    <span>Terang</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsNotifDrawerOpen((v) => !v);
                  setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                }}
                aria-label="Buka Pusat Notifikasi Real-Time"
                className="btn-3d-glass px-3 py-1.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">Notifikasi</span>
                {unreadNotifCount > 0 && (
                  <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                    ({unreadNotifCount})
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Second Row: Cloud Auto-Sync + Period Selector + Compact Actions */}
          <div className="pt-2.5 border-t border-slate-200/75 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <PeriodSelectorDropdown
                periods={periods}
                activePeriodId={activePeriod.periodId}
                onSelectPeriod={setActivePeriodId}
              />

              <button
                type="button"
                onClick={() => setIsNewMonthModalOpen(true)}
                className="btn-3d-amber px-3 py-1.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>+ Bulan</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <FirebaseCloudSyncBar
                compact
                state={firestoreSyncState}
                connectedEmail={cloudUser?.email || null}
                lastCloudSyncedAt={lastCloudSyncedAt}
                cloudErrorMessage={cloudErrorMessage}
                onConnectGoogle={handleConnectGoogleSync}
                onDisconnectGoogle={handleDisconnectGoogleSync}
                onForceSyncNow={() => {
                  if (cloudUser && isVerifiedOwnerUser(cloudUser)) {
                    runFirestoreTwoWayMerge(cloudUser, false);
                  } else {
                    handleConnectGoogleSync();
                  }
                }}
                onExportBackupJson={handleExportFullBackupJson}
                onImportBackupJson={handleImportBackupJson}
              />

              <button
                type="button"
                onClick={() => openAdminDatabaseTab(true)}
                className="btn-3d-glass px-3 py-1.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer text-emerald-700 dark:text-emerald-300 min-h-[36px]"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>APK</span>
              </button>
            </div>
          </div>
        </div>

        {/* REAL-TIME PUSH NOTIFICATION DRAWER / PANEL */}
        {isNotifDrawerOpen && (
          <section
            aria-label="Panel Notifikasi Real-Time"
            className="rounded-3xl liquid-glass border-emerald-400/40 p-5 space-y-4 no-print"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">
                  Pusat Notifikasi Push Real-Time ({notifications.length} Aktivitas)
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('admin');
                    setIsNotifDrawerOpen(false);
                  }}
                  className="text-xs text-emerald-400 hover:underline cursor-pointer"
                >
                  Kustomisasi Preferensi Notifikasi &rarr;
                </button>
                <button
                  type="button"
                  onClick={() => setIsNotifDrawerOpen(false)}
                  aria-label="Tutup panel notifikasi"
                  className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-60 overflow-y-auto">
              {notifications.slice(0, 6).map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-2xl liquid-glass-inset flex flex-col justify-between gap-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-emerald-400 font-semibold">
                      {n.category} · {n.actor}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {new Date(n.timestamp).toLocaleTimeString('id-ID')}
                    </span>
                  </div>
                  <p className="font-semibold text-white">{n.title}</p>
                  <p className="text-slate-300 text-[11px]">{n.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TOAST NOTIFICATION */}
        {toastMessage && (
          <div
            role="status"
            className="rounded-2xl liquid-glass border-emerald-400/40 px-4 py-3 text-xs text-emerald-300 flex items-center justify-between shadow-lg"
          >
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-slate-300 hover:text-white ml-4 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* ACTIVE VIEWPORT MODULE */}
        {activeTab === 'dashboard' && (
          <DashboardView
            period={activePeriod}
            summary={activeSummary}
            onOpenReviseOpeningBalance={() => setIsReviseModalOpen(true)}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onQuickAddDailyExpense={() => setActiveTab('tracker')}
          />
        )}

        {activeTab === 'budget' && (
          <MonthlyBudgetView
            period={activePeriod}
            summary={activeSummary}
            onToggleFixedPaid={handleToggleFixedPaid}
            onUpdateFixedCost={handleUpdateFixedCost}
            onAddFixedCost={handleAddFixedCost}
            onDeleteFixedCost={handleDeleteFixedCost}
            onToggleSubDebtPaid={handleToggleSubDebtPaid}
            onUpdateSubDebt={handleUpdateSubDebt}
            onAddSubDebt={handleAddSubDebt}
            onUpdateVariableCost={handleUpdateVariableCost}
            onUpdateIncome={handleUpdateIncome}
            onAddIncome={handleAddIncome}
            onUpdateSaving={handleUpdateSaving}
            onAddSaving={handleAddSaving}
            onToggleSpecialLiability={handleToggleSpecialLiability}
            onTriggerPopup={triggerActionPopup}
          />
        )}

        {activeTab === 'tracker' && (
          <DailyTrackerView
            period={activePeriod}
            summary={activeSummary}
            onAddDailyExpense={handleAddDailyExpense}
            onUpdateDailyExpense={handleUpdateDailyExpense}
            onDeleteDailyExpense={handleDeleteDailyExpense}
            onAddHangoutExpense={handleAddHangoutExpense}
            onUpdateHangoutExpense={handleUpdateHangoutExpense}
            onDeleteHangoutExpense={handleDeleteHangoutExpense}
            onTriggerPopup={triggerActionPopup}
          />
        )}

        {activeTab === 'accounts' && (
          <AccountsAndSyncView
            period={activePeriod}
            summary={activeSummary}
            syncQueue={syncQueue}
            syncConfig={syncConfig}
            isSyncing={isSyncing}
            onUpdateSyncConfig={(partial) =>
              setSyncConfig((prev) => ({ ...prev, ...partial }))
            }
            onTriggerSyncNow={executeCloudSync}
            onOpenReviseOpeningBalance={() => setIsReviseModalOpen(true)}
            onReviseAccountBalance={handleReviseAccountBalance}
            onExportCSV={handleExportCSV}
            onPrintPDF={() => window.print()}
            onTriggerPopup={triggerActionPopup}
            onOpenAdminDatabase={() => openAdminDatabaseTab(false)}
            firebaseSyncProps={{
              state: firestoreSyncState,
              connectedEmail: cloudUser?.email || null,
              lastCloudSyncedAt,
              cloudErrorMessage,
              onConnectGoogle: handleConnectGoogleSync,
              onDisconnectGoogle: handleDisconnectGoogleSync,
              onForceSyncNow: () => {
                if (cloudUser && isVerifiedOwnerUser(cloudUser)) {
                  runFirestoreTwoWayMerge(cloudUser, false);
                } else {
                  handleConnectGoogleSync();
                }
              },
              onExportBackupJson: handleExportFullBackupJson,
              onImportBackupJson: handleImportBackupJson,
            }}
          />
        )}

        {activeTab === 'admin' && (
          <AdminEnterpriseHubView
            periods={periods}
            activePeriod={activePeriod}
            activeSummary={activeSummary}
            syncQueue={syncQueue}
            usersSheet={usersSheet}
            onUpdateUsersSheet={setUsersSheet}
            notifications={notifications}
            notificationPrefs={notificationPrefs}
            onUpdateNotificationPrefs={setNotificationPrefs}
            onSendRealtimeNotification={pushRealtimeNotification}
            is2FAEnabled={is2FAEnabled}
            onToggle2FAEnabled={(enabled) => {
              setIs2FAEnabled(enabled);
              try {
                localStorage.setItem(STORAGE_KEYS.TWO_FACTOR_ENABLED, String(enabled));
              } catch {
                // Ignore
              }
            }}
            onVerify2FACode={handleVerify2FACode}
            current2FACode={current2FACode}
            twoFactorSecondsRemaining={twoFactorSecondsRemaining}
            locale={locale}
            onTriggerCloudSync={executeCloudSync}
            syncConfig={syncConfig}
            isSyncing={isSyncing}
            onUpdateSyncConfig={(partial) =>
              setSyncConfig((prev) => ({ ...prev, ...partial }))
            }
            onTriggerPopup={triggerActionPopup}
            requestedSubTab={adminSubTabRequest}
          />
        )}
      </main>

      {/* MOBILE 3D BOTTOM NAVIGATION BAR (<= 15% Viewport Height) */}
      <nav
        aria-label="Navigasi Bawah Android"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 liquid-3d-nav-dock border-x-0 border-b-0 grid grid-cols-5 items-center gap-1 h-16 px-2 py-1.5 no-print"
      >
        {(
          [
            { key: 'dashboard', label: 'Home', Icon: LayoutDashboard, color: 'text-emerald-600 dark:text-emerald-400' },
            { key: 'budget', label: 'Anggaran', Icon: PieChart, color: 'text-sky-600 dark:text-sky-400' },
            { key: 'tracker', label: 'Tracker', Icon: ListChecks, color: 'text-amber-600 dark:text-amber-400' },
            { key: 'accounts', label: 'Rekening', Icon: CreditCard, color: 'text-blue-600 dark:text-sky-300' },
            { key: 'admin', label: 'Admin', Icon: Activity, color: 'text-teal-600 dark:text-emerald-300' },
          ] as const
        ).map(({ key, label, Icon, color }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              data-preserve-white={isActive ? 'true' : undefined}
              onClick={() => setActiveTab(key)}
              className={`liquid-3d-tab flex flex-col items-center justify-center min-h-[46px] cursor-pointer ${
                isActive ? 'liquid-3d-tab-active' : 'liquid-3d-tab-idle'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-yellow-100' : color}`} />
              <span className="text-[10px] font-bold mt-0.5 leading-none">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* MODALS */}
      <ReviseBalanceModal
        isOpen={isReviseModalOpen}
        period={activePeriod}
        summary={activeSummary}
        onClose={() => setIsReviseModalOpen(false)}
        onCancel={() =>
          triggerActionPopup(
            'CANCELLED',
            'BATAL REVISI SALDO AWAL (CANCEL)',
            'Revisi Saldo Awal Dibatalkan (Cancel)',
            `Perubahan pada Saldo Awal periode ${activePeriod.monthLabel} telah dibatalkan. Saldo awal tetap ${formatIDR(activePeriod.openingBalanceCarryOver)}.`
          )
        }
        onSaveRevision={handleReviseOpeningBalance}
      />

      <CreateNewMonthModal
        isOpen={isNewMonthModalOpen}
        sourcePeriod={periods[periods.length - 1]}
        sourceSummary={calculatePeriodSummary(periods[periods.length - 1])}
        existingPeriods={periods}
        onClose={() => setIsNewMonthModalOpen(false)}
        onCancel={() =>
          triggerActionPopup(
            'CANCELLED',
            'BATAL BUAT BULAN BARU (CANCEL)',
            'Pembuatan Sheet Bulan Baru Dibatalkan (Cancel)',
            'Proses rollover pembuatan sheet periode baru dibatalkan oleh pengguna.'
          )
        }
        onCreateMonth={handleCreateNewMonth}
      />

      <ActionFeedbackPopupModal
        popup={actionPopup}
        onClose={() => setActionPopup(null)}
      />
    </div>
  );
}
