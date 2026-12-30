import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { TifliDB } from '../types/tifli';

const app = initializeApp(firebaseConfig);
// Explicitly pass provisioned firestoreDatabaseId — never rely on (default)
export const firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const DEFAULT_FAMILY_ID = 'famille-amir-2025';
export const FAMILY_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function isValidFamilyId(id: string): boolean {
  const trimmed = id.trim();
  return trimmed.length >= 3 && trimmed.length <= 80 && FAMILY_ID_REGEX.test(trimmed);
}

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
): FirestoreErrorInfo {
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
  return errInfo;
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied or not found still confirms the backend is reachable
    return true;
  }
}

/**
 * Removes undefined fields and strips large base64 data:image strings so the
 * Firestore family document stays fast, compact, and safely under the 1MB limit.
 */
function stripUndefinedAndDataUrls<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) return '' as unknown as T;
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedAndDataUrls(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefinedAndDataUrls(v);
    }
    return out as T;
  }
  return value;
}

export function sanitizeDbForCloud(localDb: TifliDB): Record<string, unknown> {
  // Keep activeParent and language local to each device so mama/baba each keep their role and language
  const { activeParent: _ignoredParent, language: _ignoredLanguage, ...shared } = localDb;
  return stripUndefinedAndDataUrls(shared) as unknown as Record<string, unknown>;
}

/**
 * Merges incoming cloud state into local tifli_db while preserving:
 * - this device's activeParent (mama/baba)
 * - this device's local base64 photos if the cloud copy stripped them
 */
export function mergeCloudIntoLocal(localDb: TifliDB, cloudData: Partial<TifliDB>, lastUpdate: number): TifliDB {
  const babyPhoto =
    cloudData.baby?.photo && cloudData.baby.photo.length > 0
      ? cloudData.baby.photo
      : localDb.baby.photo;

  const localRxById = new Map(
    localDb.appointments.map((a) => [a.id, a.prescriptionPhoto])
  );
  const appointments = (cloudData.appointments ?? localDb.appointments).map((a) => ({
    ...a,
    prescriptionPhoto: a.prescriptionPhoto || localRxById.get(a.id) || undefined,
  }));

  const localMsPhotoById = new Map(
    localDb.milestones.map((m) => [m.id, m.photo])
  );
  const milestones = (cloudData.milestones ?? localDb.milestones).map((m) => ({
    ...m,
    photo: m.photo || localMsPhotoById.get(m.id) || undefined,
  }));

  const localMemPhotoById = new Map(
    localDb.memories.map((m) => [m.id, m.photo])
  );
  const memories = (cloudData.memories ?? localDb.memories).map((m) => ({
    ...m,
    photo: m.photo || localMemPhotoById.get(m.id) || '',
  }));

  const localDiaperPhotoById = new Map(
    localDb.diapers.map((d) => [d.id, d.photo])
  );
  const diapers = (cloudData.diapers ?? localDb.diapers).map((d) => ({
    ...d,
    photo: d.photo || localDiaperPhotoById.get(d.id) || undefined,
  }));

  return {
    ...localDb,
    ...cloudData,
    activeParent: localDb.activeParent,
    language: localDb.language,
    onboarded: localDb.onboarded,
    lastUpdate,
    baby: {
      ...localDb.baby,
      ...(cloudData.baby || {}),
      photo: babyPhoto,
    },
    appointments,
    milestones,
    memories,
    diapers,
  };
}
