import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { MonthlyPeriodData } from '../types/finance';
import { RealtimePushNotification } from '../utils/i18n';
import { OWNER_VERIFIED_EMAIL } from '../utils/auth';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIRESTORE_COLLECTIONS = {
  PERIODS: 'finpay_periods',
  NOTIFICATIONS: 'finpay_notifications',
  META: 'finpay_meta',
} as const;

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isVerifiedOwnerUser(user: User | null | undefined): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      (user.email || '').toLowerCase() === OWNER_VERIFIED_EMAIL.toLowerCase()
  );
}

/**
 * Startup connectivity validation to catch misconfigured / offline clients early.
 */
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
      return false;
    }
    // PERMISSION_DENIED on default-deny test doc confirms the server responded online.
    return true;
  }
}

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : fallback;
  return str.slice(0, maxLen);
}

function toFiniteNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

const VALID_NOTIF_CATEGORIES = new Set([
  'SECURITY_2FA',
  'BUDGET_MUTATION',
  'CLOUD_SYNC',
  'API_GATEWAY',
  'USER_APPROVAL',
]);

const VALID_NOTIF_SEVERITIES = new Set(['INFO', 'SUCCESS', 'WARNING', 'CRITICAL']);

export function buildPeriodFirestorePayload(period: MonthlyPeriodData, user: User) {
  const nowIso = new Date().toISOString();
  const safePeriodId = /^[0-9]{4}-[0-9]{2}$/.test(period.periodId)
    ? period.periodId
    : '2026-10';

  return {
    ownerUid: user.uid,
    ownerEmail: OWNER_VERIFIED_EMAIL,
    periodId: safePeriodId,
    monthLabel: clampString(period.monthLabel || safePeriodId, 64, safePeriodId),
    createdAt: clampString(period.createdAt || nowIso, 64, nowIso),
    updatedAt: clampString(period.updatedAt || nowIso, 64, nowIso),
    openingBalanceCarryOver: toFiniteNumber(period.openingBalanceCarryOver, 0),
    openingBalanceManualOverride:
      period.openingBalanceManualOverride === null ||
      period.openingBalanceManualOverride === undefined
        ? null
        : toFiniteNumber(period.openingBalanceManualOverride, 0),
    openingBalanceRevisionNote: clampString(period.openingBalanceRevisionNote || '', 500, ''),
    syncVariableWithTrackers: Boolean(period.syncVariableWithTrackers),
    fixedCosts: stripUndefinedDeep((period.fixedCosts || []).slice(0, 200)),
    subscriptionsAndDebts: stripUndefinedDeep((period.subscriptionsAndDebts || []).slice(0, 200)),
    variableCosts: stripUndefinedDeep((period.variableCosts || []).slice(0, 100)),
    incomes: stripUndefinedDeep((period.incomes || []).slice(0, 100)),
    savings: stripUndefinedDeep((period.savings || []).slice(0, 100)),
    accounts: stripUndefinedDeep((period.accounts || []).slice(0, 50)),
    dailyExpenses: stripUndefinedDeep((period.dailyExpenses || []).slice(0, 1000)),
    hangoutExpenses: stripUndefinedDeep((period.hangoutExpenses || []).slice(0, 500)),
    specialLiabilities: stripUndefinedDeep((period.specialLiabilities || []).slice(0, 100)),
    revisionHistory: stripUndefinedDeep((period.revisionHistory || []).slice(0, 200)),
    serverUpdatedAt: serverTimestamp(),
  };
}

export function extractPeriodFromDoc(data: Record<string, unknown>): MonthlyPeriodData {
  const nowIso = new Date().toISOString();
  return {
    periodId: String(data.periodId || '2026-10'),
    monthLabel: String(data.monthLabel || data.periodId || 'Oktober 2026'),
    createdAt: String(data.createdAt || nowIso),
    updatedAt: String(data.updatedAt || nowIso),
    openingBalanceCarryOver: toFiniteNumber(data.openingBalanceCarryOver, 0),
    openingBalanceManualOverride:
      data.openingBalanceManualOverride === null ||
      data.openingBalanceManualOverride === undefined
        ? null
        : toFiniteNumber(data.openingBalanceManualOverride, 0),
    openingBalanceRevisionNote: String(data.openingBalanceRevisionNote || ''),
    syncVariableWithTrackers: Boolean(data.syncVariableWithTrackers ?? true),
    fixedCosts: Array.isArray(data.fixedCosts) ? (data.fixedCosts as MonthlyPeriodData['fixedCosts']) : [],
    subscriptionsAndDebts: Array.isArray(data.subscriptionsAndDebts)
      ? (data.subscriptionsAndDebts as MonthlyPeriodData['subscriptionsAndDebts'])
      : [],
    variableCosts: Array.isArray(data.variableCosts)
      ? (data.variableCosts as MonthlyPeriodData['variableCosts'])
      : [],
    incomes: Array.isArray(data.incomes) ? (data.incomes as MonthlyPeriodData['incomes']) : [],
    savings: Array.isArray(data.savings) ? (data.savings as MonthlyPeriodData['savings']) : [],
    accounts: Array.isArray(data.accounts) ? (data.accounts as MonthlyPeriodData['accounts']) : [],
    dailyExpenses: Array.isArray(data.dailyExpenses)
      ? (data.dailyExpenses as MonthlyPeriodData['dailyExpenses'])
      : [],
    hangoutExpenses: Array.isArray(data.hangoutExpenses)
      ? (data.hangoutExpenses as MonthlyPeriodData['hangoutExpenses'])
      : [],
    specialLiabilities: Array.isArray(data.specialLiabilities)
      ? (data.specialLiabilities as MonthlyPeriodData['specialLiabilities'])
      : [],
    revisionHistory: Array.isArray(data.revisionHistory)
      ? (data.revisionHistory as MonthlyPeriodData['revisionHistory'])
      : [],
  };
}

export async function signInOwnerWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutCloudAuth(): Promise<void> {
  await signOut(auth);
}

export async function upsertPeriodToFirestore(
  period: MonthlyPeriodData,
  user: User
): Promise<void> {
  if (!isVerifiedOwnerUser(user)) return;
  const safeId = period.periodId;
  if (!/^[0-9]{4}-[0-9]{2}$/.test(safeId)) return;
  const docPath = `${FIRESTORE_COLLECTIONS.PERIODS}/${safeId}`;
  try {
    const payload = buildPeriodFirestorePayload(period, user);
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.PERIODS, safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deletePeriodFromFirestore(
  periodId: string,
  user: User
): Promise<void> {
  if (!isVerifiedOwnerUser(user)) return;
  const docPath = `${FIRESTORE_COLLECTIONS.PERIODS}/${periodId}`;
  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.PERIODS, periodId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function fetchAllPeriodsFromFirestore(
  user: User
): Promise<MonthlyPeriodData[]> {
  if (!isVerifiedOwnerUser(user)) return [];
  const colPath = FIRESTORE_COLLECTIONS.PERIODS;
  try {
    const q = query(
      collection(db, colPath),
      where('ownerEmail', '==', OWNER_VERIFIED_EMAIL),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => extractPeriodFromDoc(d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export function buildNotificationFirestorePayload(
  notif: RealtimePushNotification,
  user: User
) {
  const safeId = sanitizeFirestoreId(notif.id, 'notif');
  const nowIso = new Date().toISOString();
  const safeCategory = VALID_NOTIF_CATEGORIES.has(notif.category)
    ? notif.category
    : 'CLOUD_SYNC';
  const safeSeverity = VALID_NOTIF_SEVERITIES.has(notif.severity)
    ? notif.severity
    : 'INFO';

  return {
    ownerUid: user.uid,
    ownerEmail: OWNER_VERIFIED_EMAIL,
    id: safeId,
    timestamp: clampString(notif.timestamp || nowIso, 64, nowIso),
    actor: clampString(notif.actor || OWNER_VERIFIED_EMAIL, 160, OWNER_VERIFIED_EMAIL),
    category: safeCategory,
    title: clampString(notif.title || 'Notifikasi FinPay Pro', 200, 'Notifikasi FinPay Pro'),
    description: clampString(notif.description || '-', 1000, '-'),
    severity: safeSeverity,
    read: Boolean(notif.read),
    serverUpdatedAt: serverTimestamp(),
  };
}

export async function upsertNotificationToFirestore(
  notif: RealtimePushNotification,
  user: User
): Promise<void> {
  if (!isVerifiedOwnerUser(user)) return;
  const payload = buildNotificationFirestorePayload(notif, user);
  const docPath = `${FIRESTORE_COLLECTIONS.NOTIFICATIONS}/${payload.id}`;
  try {
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.NOTIFICATIONS, payload.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function fetchNotificationsFromFirestore(
  user: User
): Promise<RealtimePushNotification[]> {
  if (!isVerifiedOwnerUser(user)) return [];
  const colPath = FIRESTORE_COLLECTIONS.NOTIFICATIONS;
  try {
    const q = query(
      collection(db, colPath),
      where('ownerEmail', '==', OWNER_VERIFIED_EMAIL),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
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
      })
      .sort((a, b) => (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0))
      .slice(0, 60);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export interface CloudMetaSnapshot {
  activePeriodId: string;
  appsScriptUrl: string;
  lastSyncedAt: string;
  lastSourceOrigin: string;
}

export async function upsertMetaToFirestore(
  meta: CloudMetaSnapshot,
  user: User
): Promise<void> {
  if (!isVerifiedOwnerUser(user)) return;
  const docPath = `${FIRESTORE_COLLECTIONS.META}/global`;
  const safePeriodId = /^[0-9]{4}-[0-9]{2}$/.test(meta.activePeriodId)
    ? meta.activePeriodId
    : '2026-10';
  try {
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.META, 'global'), {
      ownerUid: user.uid,
      ownerEmail: OWNER_VERIFIED_EMAIL,
      activePeriodId: safePeriodId,
      appsScriptUrl: clampString(meta.appsScriptUrl, 500, ''),
      lastSyncedAt: clampString(meta.lastSyncedAt || new Date().toISOString(), 64, ''),
      lastSourceOrigin: clampString(
        meta.lastSourceOrigin || (typeof window !== 'undefined' ? window.location.origin : 'cloud'),
        200,
        'cloud'
      ),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function fetchMetaFromFirestore(
  user: User
): Promise<CloudMetaSnapshot | null> {
  if (!isVerifiedOwnerUser(user)) return null;
  const docPath = `${FIRESTORE_COLLECTIONS.META}/global`;
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.META, 'global'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      activePeriodId: String(data.activePeriodId || '2026-10'),
      appsScriptUrl: String(data.appsScriptUrl || ''),
      lastSyncedAt: String(data.lastSyncedAt || ''),
      lastSourceOrigin: String(data.lastSourceOrigin || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}
