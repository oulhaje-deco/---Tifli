import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { buildMoroccoVaccineSchedule, DEFAULT_MILESTONES } from '../data/moroccoStandards';
import {
  auth,
  DEFAULT_FAMILY_ID,
  firestoreDb,
  googleProvider,
  handleFirestoreError,
  isValidFamilyId,
  mergeCloudIntoLocal,
  OperationType,
  sanitizeDbForCloud,
  testConnection,
} from '../services/firebase';
import {
  ActiveParent,
  AppLanguage,
  EntryMeta,
  FamilyInvitation,
  FamilyMemberRole,
  ParentRole,
  SmartAlert,
  TifliDB,
} from '../types/tifli';
import {
  fmt,
  getLanguageDir,
  getTranslations,
  isValidLanguage,
  Translations,
} from '../i18n';
import { computeSmartAlerts } from '../utils/alerts';
import { dateOffsetISO, generateId, todayISO } from '../utils/dateUtils';

export const TIFLI_STORAGE_KEY = 'tifli_db';
export const TIFLI_FAMILY_KEY = 'tifli_family_id';
export const DEFAULT_BABY_AVATAR = '/src/assets/images/baby_default_avatar_1798550638683.jpg';

export type CloudSyncStatus =
  | 'offline_local'
  | 'connecting'
  | 'synced'
  | 'syncing'
  | 'need_invite'
  | 'error';

function isoHoursAgo(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
}

function isoDaysAgoAt(daysAgo: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createSeedDB(options?: {
  onboarded?: boolean;
  parent?: ActiveParent;
  babyName?: string;
  birthDate?: string;
  gender?: 'boy' | 'girl';
  language?: AppLanguage;
}): TifliDB {
  const birth = new Date();
  birth.setMonth(birth.getMonth() - 8);
  birth.setDate(birth.getDate() - 12);
  const birthStr =
    options?.birthDate ||
    `${birth.getFullYear()}-${String(birth.getMonth() + 1).padStart(2, '0')}-${String(birth.getDate()).padStart(2, '0')}`;

  const mama = { addedByRole: 'mama' as ParentRole, addedByName: 'ماما' };
  const baba = { addedByRole: 'baba' as ParentRole, addedByName: 'بابا' };

  const vaccines = buildMoroccoVaccineSchedule().map((v) => {
    if (v.id === 'vac-birth') {
      return {
        ...v,
        done: true,
        doneDate: birthStr,
        updatedByRole: 'baba' as ParentRole,
        updatedByName: 'بابا',
        updatedAt: isoDaysAgoAt(240, 10, 0),
      };
    }
    if (v.id === 'vac-6w') {
      const d = new Date(`${birthStr}T12:00:00`);
      d.setDate(d.getDate() + 42);
      return {
        ...v,
        done: true,
        doneDate: d.toISOString().slice(0, 10),
        updatedByRole: 'mama' as ParentRole,
        updatedByName: 'ماما',
        updatedAt: isoDaysAgoAt(200, 11, 15),
      };
    }
    if (v.id === 'vac-10w') {
      const d = new Date(`${birthStr}T12:00:00`);
      d.setDate(d.getDate() + 70);
      return {
        ...v,
        done: true,
        doneDate: d.toISOString().slice(0, 10),
        updatedByRole: 'mama' as ParentRole,
        updatedByName: 'ماما',
        updatedAt: isoDaysAgoAt(170, 9, 30),
      };
    }
    if (v.id === 'vac-14w') {
      const d = new Date(`${birthStr}T12:00:00`);
      d.setDate(d.getDate() + 98);
      return {
        ...v,
        done: true,
        doneDate: d.toISOString().slice(0, 10),
        updatedByRole: 'baba' as ParentRole,
        updatedByName: 'بابا',
        updatedAt: isoDaysAgoAt(140, 10, 45),
      };
    }
    return v;
  });

  const makeDate = (monthsAfterBirth: number) => {
    const d = new Date(`${birthStr}T12:00:00`);
    d.setMonth(d.getMonth() + monthsAfterBirth);
    return d.toISOString().slice(0, 10);
  };

  return {
    version: 1,
    lastUpdate: Date.now(),
    onboarded: options?.onboarded ?? false,
    activeParent: options?.parent ?? { role: 'mama', name: 'ماما' },
    language: options?.language ?? 'ar',
    baby: {
      name: options?.babyName || 'آدم',
      birthDate: birthStr,
      gender: options?.gender || 'boy',
      photo: DEFAULT_BABY_AVATAR,
      bloodType: 'O+',
      allergies: 'لا توجد حساسية معروفة',
      doctorName: 'د. أمينة بنعلي',
      doctorPhone: '0522456789',
      emergencyPhone: '15',
    },
    growth: [
      { id: 'gr-0', date: birthStr, weightKg: 3.4, heightCm: 50, headCm: 34.5, note: 'عند الولادة', ...baba, addedAt: isoDaysAgoAt(250, 9, 0) },
      { id: 'gr-2', date: makeDate(2), weightKg: 5.5, heightCm: 58, headCm: 39, note: 'فحص شهرين', ...mama, addedAt: isoDaysAgoAt(190, 10, 30) },
      { id: 'gr-4', date: makeDate(4), weightKg: 6.9, heightCm: 63.5, headCm: 41.5, note: 'فحص 4 شهور', ...baba, addedAt: isoDaysAgoAt(130, 11, 0) },
      { id: 'gr-6', date: makeDate(6), weightKg: 7.8, heightCm: 67.5, headCm: 43.2, note: 'بداية الماكلة', ...mama, addedAt: isoDaysAgoAt(70, 15, 20) },
      { id: 'gr-8', date: dateOffsetISO(-5), weightKg: 8.7, heightCm: 66.8, headCm: 45.2, note: 'صحتو مزيانة تبارك الله', ...mama, addedAt: isoDaysAgoAt(5, 16, 10) },
    ],
    vaccines,
    appointments: [
      {
        id: 'app-1',
        date: dateOffsetISO(4),
        time: '10:30',
        doctorName: 'د. أمينة بنعلي',
        reason: 'مراقبة النمو والوزن قبل تلقيح 9 شهور',
        note: 'نجيب معانا دفتر الصحة',
        ...mama,
        addedAt: isoDaysAgoAt(2, 18, 0),
      },
    ],
    medicines: [
      {
        id: 'med-1',
        name: 'فيتامين D',
        dose: '2 نقطات',
        intervalHours: 24,
        active: true,
        lastGivenAt: isoHoursAgo(23.5),
        nextDueAt: new Date(Date.now() + 20 * 60000).toISOString(),
        history: [{ time: isoHoursAgo(23.5), givenByRole: 'mama', givenByName: 'ماما' }],
        note: 'مع الصباح بعد الرضاعة',
        ...mama,
        addedAt: isoDaysAgoAt(30, 9, 0),
      },
      {
        id: 'med-2',
        name: 'دوليبران (عند السخونية)',
        dose: 'حسب الوزن (8.7 كلغ)',
        intervalHours: 6,
        active: false,
        history: [],
        note: 'فقط إلا فاتت الحرارة 38.5°',
        ...baba,
        addedAt: isoDaysAgoAt(10, 20, 15),
      },
    ],
    fevers: [
      { id: 'fv-1', dateTime: isoDaysAgoAt(2, 21, 0), tempC: 37.2, note: 'طبيعي', ...mama, addedAt: isoDaysAgoAt(2, 21, 5) },
      { id: 'fv-2', dateTime: isoDaysAgoAt(1, 14, 30), tempC: 37.6, note: 'بسبب السنينات شوية دافي', ...mama, addedAt: isoDaysAgoAt(1, 14, 35) },
      { id: 'fv-3', dateTime: isoHoursAgo(4), tempC: 36.9, note: 'الحمد لله رجع طبيعي', ...baba, addedAt: isoHoursAgo(4) },
    ],
    sleeps: [
      { id: 'sl-pw1', startAt: isoDaysAgoAt(13, 21, 0), endAt: isoDaysAgoAt(12, 7, 30), ...mama, addedAt: isoDaysAgoAt(12, 7, 35) },
      { id: 'sl-pw2', startAt: isoDaysAgoAt(12, 13, 0), endAt: isoDaysAgoAt(12, 15, 0), ...mama, addedAt: isoDaysAgoAt(12, 15, 5) },
      { id: 'sl-pw3', startAt: isoDaysAgoAt(12, 21, 0), endAt: isoDaysAgoAt(11, 7, 0), ...baba, addedAt: isoDaysAgoAt(11, 7, 10) },
      { id: 'sl-pw4', startAt: isoDaysAgoAt(11, 21, 0), endAt: isoDaysAgoAt(10, 7, 30), ...mama, addedAt: isoDaysAgoAt(10, 7, 35) },
      { id: 'sl-pw5', startAt: isoDaysAgoAt(10, 12, 30), endAt: isoDaysAgoAt(10, 14, 30), ...mama, addedAt: isoDaysAgoAt(10, 14, 35) },
      { id: 'sl-pw6', startAt: isoDaysAgoAt(10, 21, 0), endAt: isoDaysAgoAt(9, 7, 0), ...baba, addedAt: isoDaysAgoAt(9, 7, 10) },
      { id: 'sl-pw7', startAt: isoDaysAgoAt(9, 21, 30), endAt: isoDaysAgoAt(8, 8, 0), ...mama, addedAt: isoDaysAgoAt(8, 8, 5) },
      { id: 'sl-w1', startAt: isoDaysAgoAt(6, 21, 30), endAt: isoDaysAgoAt(5, 6, 30), ...mama, addedAt: isoDaysAgoAt(5, 6, 35) },
      { id: 'sl-w2', startAt: isoDaysAgoAt(5, 13, 0), endAt: isoDaysAgoAt(5, 14, 30), ...baba, addedAt: isoDaysAgoAt(5, 14, 35) },
      { id: 'sl-w3', startAt: isoDaysAgoAt(5, 22, 0), endAt: isoDaysAgoAt(4, 7, 0), ...mama, addedAt: isoDaysAgoAt(4, 7, 5) },
      { id: 'sl-w4', startAt: isoDaysAgoAt(4, 21, 30), endAt: isoDaysAgoAt(3, 6, 30), ...mama, addedAt: isoDaysAgoAt(3, 6, 35) },
      { id: 'sl-w5', startAt: isoDaysAgoAt(3, 21, 45), endAt: isoDaysAgoAt(2, 6, 30), ...baba, addedAt: isoDaysAgoAt(2, 6, 35) },
      { id: 'sl-w6', startAt: isoDaysAgoAt(2, 13, 30), endAt: isoDaysAgoAt(2, 15, 0), ...mama, addedAt: isoDaysAgoAt(2, 15, 5) },
      { id: 'sl-w7', startAt: isoDaysAgoAt(1, 22, 0), endAt: isoDaysAgoAt(0, 6, 30), ...mama, addedAt: isoDaysAgoAt(0, 6, 35) },
      { id: 'sl-today', startAt: isoHoursAgo(4), endAt: isoHoursAgo(2.5), note: 'نعسة الصباح', ...baba, addedAt: isoHoursAgo(2.5) },
    ],
    feeds: [
      { id: 'fd-1', time: isoHoursAgo(7), type: 'breast', durationMin: 18, ...mama, addedAt: isoHoursAgo(7) },
      { id: 'fd-2', time: isoHoursAgo(3.4), type: 'formula', amountMl: 150, note: 'كمل الرضعة كاملة', ...baba, addedAt: isoHoursAgo(3.4) },
    ],
    meals: [
      { id: 'ml-1', date: todayISO(), slot: 'breakfast', food: 'سيريلاك القمح + بنان', completion: 'finished', ...mama, addedAt: isoHoursAgo(4.5) },
      { id: 'ml-2', date: todayISO(), slot: 'lunch', food: 'بوري خيزو وقرع وبطاطا', completion: 'partial', note: 'كلا نص الطبسيل', ...mama, addedAt: isoHoursAgo(1.5) },
    ],
    purees: [
      { id: 'pr-1', name: 'قرع أحمر', preparedDate: todayISO(), note: 'بلا ملح', ...mama, addedAt: isoHoursAgo(3) },
      { id: 'pr-2', name: 'خيزو', preparedDate: dateOffsetISO(-1), note: 'مبخر ومطحون', ...mama, addedAt: isoDaysAgoAt(1, 10, 0) },
      { id: 'pr-3', name: 'كوسا', preparedDate: dateOffsetISO(-2), note: 'قرب يسالي', ...baba, addedAt: isoDaysAgoAt(2, 11, 0) },
    ],
    newFoods: [
      { id: 'nf-1', name: 'التفاح المبخر', date: dateOffsetISO(-20), status: 'safe', note: 'عجبو بزاف', ...mama, addedAt: isoDaysAgoAt(20, 14, 0) },
      { id: 'nf-2', name: 'أفوكادو', date: dateOffsetISO(-4), status: 'monitoring', note: 'كنراقبو هاد 3 أيام', ...mama, addedAt: isoDaysAgoAt(4, 13, 0) },
    ],
    diapers: [
      { id: 'dp-1', time: isoHoursAgo(6.5), type: 'wet', color: 'yellow', consistency: 'soft', status: 'normal', ...mama, addedAt: isoHoursAgo(6.5) },
      { id: 'dp-2', time: isoHoursAgo(5.2), type: 'poop', color: 'yellow', consistency: 'soft', status: 'normal', ...mama, addedAt: isoHoursAgo(5.2) },
      { id: 'dp-3', time: isoHoursAgo(4.3), type: 'wet', color: 'yellow', consistency: 'soft', status: 'normal', ...baba, addedAt: isoHoursAgo(4.3) },
      { id: 'dp-4', time: isoHoursAgo(3.1), type: 'wet', color: 'yellow', consistency: 'soft', status: 'normal', ...mama, addedAt: isoHoursAgo(3.1) },
      { id: 'dp-5', time: isoHoursAgo(2.0), type: 'poop', color: 'brown', consistency: 'soft', status: 'normal', ...baba, addedAt: isoHoursAgo(2.0) },
      { id: 'dp-6', time: isoHoursAgo(0.9), type: 'wet', color: 'yellow', consistency: 'soft', status: 'normal', ...mama, addedAt: isoHoursAgo(0.9) },
    ],
    diaperStock: { remaining: 5, lowThreshold: 10, dailyTarget: 8 },
    milkStock: { cansRemaining: 1, lowThreshold: 1, brandName: 'حليب المرحلة 2' },
    teeth: [
      { id: 'th-1', toothId: 'l-ci-r', date: dateOffsetISO(-35), crying: true, fever: false, remedy: 'teether', note: 'أول سنينة تبارك الله!', ...mama, addedAt: isoDaysAgoAt(35, 19, 0) },
      { id: 'th-2', toothId: 'l-ci-l', date: dateOffsetISO(-18), crying: false, fever: false, remedy: 'cold_cloth', note: 'خرجات بلا صداع الحمد لله', ...baba, addedAt: isoDaysAgoAt(18, 12, 0) },
    ],
    milestones: DEFAULT_MILESTONES.map((m, idx) => ({
      id: `ms-${m.key}`,
      key: m.key,
      label: m.label,
      achieved: m.key === 'sat',
      date: m.key === 'sat' ? dateOffsetISO(-60) : undefined,
      note: m.key === 'sat' ? 'قلس بوحدو فوق الزربية فرحنا بزاف!' : undefined,
      addedByRole: idx % 2 === 0 ? 'mama' : 'baba',
      addedByName: idx % 2 === 0 ? 'ماما' : 'بابا',
      addedAt: isoDaysAgoAt(60, 17, 0),
    })),
    words: [
      { id: 'wd-1', word: 'ماما', date: dateOffsetISO(-15), note: 'قالها أول مرة وهو كيضحك', ...baba, addedAt: isoDaysAgoAt(15, 20, 0) },
      { id: 'wd-2', word: 'دا دا', date: dateOffsetISO(-8), note: 'كيقولها فاش كيبغي اللعب', ...mama, addedAt: isoDaysAgoAt(8, 15, 30) },
    ],
    memories: [
      { id: 'mem-1', date: dateOffsetISO(-7), description: 'ضحكة الصباح اللي كتنور الدار كلها', photo: DEFAULT_BABY_AVATAR, ...mama, addedAt: isoDaysAgoAt(7, 9, 45) },
    ],
    expenses: [
      { id: 'ex-1', category: 'milk', amountDh: 165, date: dateOffsetISO(-12), note: 'علبة حليب 900غ', ...baba, addedAt: isoDaysAgoAt(12, 19, 0) },
      { id: 'ex-2', category: 'diapers', amountDh: 140, date: dateOffsetISO(-9), note: 'باكي كبير رقم 3', ...baba, addedAt: isoDaysAgoAt(9, 17, 30) },
      { id: 'ex-3', category: 'doctor', amountDh: 300, date: dateOffsetISO(-6), note: 'كشف عند الطبيبة', ...mama, addedAt: isoDaysAgoAt(6, 12, 0) },
      { id: 'ex-4', category: 'medicine', amountDh: 85, date: dateOffsetISO(-6), note: 'فيتامين D وسيروم', ...baba, addedAt: isoDaysAgoAt(6, 12, 45) },
      { id: 'ex-5', category: 'other', amountDh: 95, date: dateOffsetISO(-3), note: 'لبسة خفيفة ديال الصباح', ...mama, addedAt: isoDaysAgoAt(3, 16, 15) },
    ],
    shoppingList: [
      { id: 'sh-1', name: 'حفاظات رقم 3 (باكي كبير)', bought: false, category: 'حفاظات', ...mama, addedAt: isoHoursAgo(5) },
      { id: 'sh-2', name: 'قرع وخيزو طري للبوري', bought: true, boughtByRole: 'baba', boughtByName: 'بابا', boughtAt: isoDaysAgoAt(1, 18, 0), category: 'ماكلة', ...mama, addedAt: isoDaysAgoAt(1, 10, 0) },
      { id: 'sh-3', name: 'سيروم ملحي للنيف', bought: false, category: 'دوا', ...baba, addedAt: isoDaysAgoAt(2, 20, 0) },
    ],
    events: [
      { id: 'ev-1', type: 'doctor', title: 'موعد عند د. أمينة بنعلي', date: dateOffsetISO(4), note: 'مراقبة النمو', ...mama, addedAt: isoDaysAgoAt(2, 18, 0) },
      { id: 'ev-2', type: 'vaccine', title: 'تلقيح 9 شهور (RR1)', date: dateOffsetISO(18), note: 'فالمركز الصحي', ...baba, addedAt: isoDaysAgoAt(10, 12, 0) },
      { id: 'ev-3', type: 'birthday', title: 'عيد ميلادو الأول', date: makeDate(12), note: 'إن شاء الله!', ...mama, addedAt: isoDaysAgoAt(30, 10, 0) },
    ],
    notes: [
      { id: 'nt-1', date: todayISO(), text: 'اليوم ضحك بزاف مع بابا فوق السداري وكان فرحان.', ...mama, addedAt: isoHoursAgo(2) },
      { id: 'nt-2', date: dateOffsetISO(-3), text: 'اليوم ما بغاش ياكل الكوسا بوحدها، خلطناها مع خيزو وكلاتو.', ...mama, addedAt: isoDaysAgoAt(3, 14, 0) },
    ],
    activities: [
      { id: 'act-1', time: isoHoursAgo(5), type: 'bath', note: 'حمام دافئ قبل القيلولة', ...mama, addedAt: isoHoursAgo(5) },
      { id: 'act-2', time: isoHoursAgo(2.2), type: 'play', note: 'لعب بالمكعبات الملونة', ...baba, addedAt: isoHoursAgo(2.2) },
      { id: 'act-3', time: isoHoursAgo(1.1), type: 'laugh', note: 'ضحك بصوت عالي مع بابا', ...mama, addedAt: isoHoursAgo(1.1) },
    ],
    alertPrefs: {
      feed: true,
      diaper: true,
      medicine: true,
      vaccine: true,
      fever: true,
    },
  };
}

export function createEmptyDB(
  parent: ActiveParent,
  babyName: string,
  birthDate: string,
  gender: 'boy' | 'girl',
  language: AppLanguage = 'ar'
): TifliDB {
  return {
    version: 1,
    lastUpdate: Date.now(),
    onboarded: true,
    activeParent: parent,
    language,
    baby: {
      name: babyName || 'طفلي',
      birthDate: birthDate || todayISO(),
      gender,
      photo: DEFAULT_BABY_AVATAR,
      bloodType: '',
      allergies: '',
      doctorName: '',
      doctorPhone: '',
      emergencyPhone: '15',
    },
    growth: [],
    vaccines: buildMoroccoVaccineSchedule(),
    appointments: [],
    medicines: [],
    fevers: [],
    sleeps: [],
    feeds: [],
    meals: [],
    purees: [],
    newFoods: [],
    diapers: [],
    diaperStock: { remaining: 20, lowThreshold: 10, dailyTarget: 8 },
    milkStock: { cansRemaining: 2, lowThreshold: 1, brandName: '' },
    teeth: [],
    milestones: DEFAULT_MILESTONES.map((m) => ({
      id: `ms-${m.key}`,
      key: m.key,
      label: m.label,
      achieved: false,
      addedByRole: parent.role,
      addedByName: parent.name,
      addedAt: new Date().toISOString(),
    })),
    words: [],
    memories: [],
    expenses: [],
    shoppingList: [],
    events: [],
    notes: [],
    activities: [],
    alertPrefs: {
      feed: true,
      diaper: true,
      medicine: true,
      vaccine: true,
      fever: true,
    },
  };
}

function loadDBFromStorage(): TifliDB {
  try {
    const raw = localStorage.getItem(TIFLI_STORAGE_KEY);
    if (!raw) return createSeedDB();
    const parsed = JSON.parse(raw) as TifliDB;
    if (!parsed || typeof parsed !== 'object' || !parsed.baby) return createSeedDB();
    return parsed;
  } catch {
    return createSeedDB();
  }
}

interface TifliContextValue {
  db: TifliDB;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: Translations;
  alerts: SmartAlert[];
  updateDB: (updater: (prev: TifliDB) => TifliDB) => void;
  makeMeta: (prefix: string) => EntryMeta;
  addToShoppingQuick: (name: string, category?: string) => void;
  exportJSON: () => void;
  importJSON: (jsonText: string) => { ok: boolean; error?: string };
  resetAllData: (withSamples: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  // Cloud Sync (Firebase Firestore)
  authReady: boolean;
  firebaseUser: User | null;
  familyId: string;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  lastSyncedAt: number | null;
  isFamilyOwner: boolean;
  allowedEmails: string[];
  outgoingInvites: FamilyInvitation[];
  incomingInvites: FamilyInvitation[];
  signInWithGoogle: () => Promise<void>;
  signOutFirebase: () => Promise<void>;
  connectOrCreateFamily: (code: string) => Promise<void>;
  addPartnerEmail: (email: string) => Promise<void>;
  removePartnerEmail: (email: string) => Promise<void>;
  sendFamilyInvite: (contact: string, role: FamilyMemberRole) => Promise<{ ok: boolean; error?: string }>;
  revokeOrRemoveInvite: (invite: FamilyInvitation) => Promise<void>;
  acceptIncomingInvite: (invite: FamilyInvitation) => Promise<void>;
  rejectIncomingInvite: (invite: FamilyInvitation) => Promise<void>;
  syncNow: () => Promise<void>;
}

const TifliContext = createContext<TifliContextValue | null>(null);

export const TifliProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<TifliDB>(() => loadDBFromStorage());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Firebase Auth & Sync State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [familyId, setFamilyId] = useState<string>(() => {
    try {
      return localStorage.getItem(TIFLI_FAMILY_KEY) || DEFAULT_FAMILY_ID;
    } catch {
      return DEFAULT_FAMILY_ID;
    }
  });
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('offline_local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [isFamilyOwner, setIsFamilyOwner] = useState(false);
  const [allowedEmails, setAllowedEmails] = useState<string[]>([]);
  const [outgoingInvites, setOutgoingInvites] = useState<FamilyInvitation[]>([]);
  const [incomingInvites, setIncomingInvites] = useState<FamilyInvitation[]>([]);
  const [cloudReadyForWrites, setCloudReadyForWrites] = useState(false);

  const dbRef = useRef(db);
  dbRef.current = db;
  const language: AppLanguage = isValidLanguage(db.language) ? db.language : 'ar';
  const t = useMemo(() => getTranslations(language), [language]);
  const tRef = useRef(t);
  tRef.current = t;
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressNextPushRef = useRef(false);
  const pendingLocalPushRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const setLanguage = useCallback((nextLang: AppLanguage) => {
    setDb((prev) => ({ ...prev, language: nextLang }));
    setToastMessage(getTranslations(nextLang).languageChanged);
  }, []);

  // Sync <html lang="..." dir="..."> immediately whenever language changes
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = getLanguageDir(language);
  }, [language]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Startup connection validation
  useEffect(() => {
    testConnection();
  }, []);

  // Always persist immediately to localStorage["tifli_db"]
  useEffect(() => {
    try {
      localStorage.setItem(TIFLI_STORAGE_KEY, JSON.stringify(db));
    } catch {
      setToastMessage('المساحة عامرة شوية، جرب تصغر أو تمسح شي تصاور كبار.');
    }
  }, [db]);

  // Cross-tab localStorage sync
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === TIFLI_STORAGE_KEY && e.newValue) {
        try {
          suppressNextPushRef.current = true;
          setDb(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setSyncStatus('offline_local');
        setSyncError(null);
        setCloudReadyForWrites(false);
        setIsFamilyOwner(false);
        setAllowedEmails([]);
        setOutgoingInvites([]);
        setIncomingInvites([]);
      }
    });
    return unsub;
  }, []);

  // Load saved family pointer for signed-in user once
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    (async () => {
      try {
        const userRef = doc(firestoreDb, 'users', uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          if (typeof data.familyId === 'string' && isValidFamilyId(data.familyId)) {
            setFamilyId(data.familyId);
            localStorage.setItem(TIFLI_FAMILY_KEY, data.familyId);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
    })();
  }, [authReady, firebaseUser]);

  // Save/update cloud family document helper
  const pushDbToCloud = useCallback(async () => {
    const user = auth.currentUser;
    if (!user || !navigator.onLine || !isValidFamilyId(familyId)) return;
    if (!user.emailVerified) {
      setSyncError('خص الإيميل ديال Google يكون موثق باش تخدم المزامنة.');
      return;
    }

    const path = `familles/${familyId}`;
    const docRef = doc(firestoreDb, 'familles', familyId);
    const localSnapshot = dbRef.current;
    const nowMs = Date.now();
    const updatedBy =
      localSnapshot.activeParent.name ||
      (localSnapshot.activeParent.role === 'mama' ? 'ماما' : 'بابا');

    setSyncStatus('syncing');
    setSyncError(null);

    try {
      const sanitized = sanitizeDbForCloud({ ...localSnapshot, lastUpdate: nowMs });
      await updateDoc(docRef, {
        babyName: (localSnapshot.baby.name || 'طفلي').slice(0, 80),
        data: sanitized,
        lastUpdate: nowMs,
        updatedBy: updatedBy.slice(0, 80),
        updatedByRole: localSnapshot.activeParent.role,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
      pendingLocalPushRef.current = false;
      setLastSyncedAt(nowMs);
      setSyncStatus('synced');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
      setSyncStatus('error');
      setSyncError(tRef.current.sync.toastPushError);
    }
  }, [familyId]);

  // Connect or create the family space in Firestore
  const connectOrCreateFamily = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!isValidFamilyId(code)) {
        setSyncError(tRef.current.sync.toastInvalidCode);
        return;
      }
      const user = auth.currentUser;
      if (!user || !user.email) {
        setSyncError(tRef.current.sync.toastSignInFirst);
        return;
      }
      if (!navigator.onLine) {
        setSyncError(tRef.current.sync.toastNoInternet);
        return;
      }

      setSyncStatus('connecting');
      setSyncError(null);
      localStorage.setItem(TIFLI_FAMILY_KEY, code);
      setFamilyId(code);

      const path = `familles/${code}`;
      const familyRef = doc(firestoreDb, 'familles', code);
      const userRef = doc(firestoreDb, 'users', user.uid);
      const emailLower = user.email.toLowerCase();

      try {
        const snap = await getDoc(familyRef);
        if (!snap.exists()) {
          const nowMs = Date.now();
          const sanitized = sanitizeDbForCloud({ ...dbRef.current, lastUpdate: nowMs });
          await setDoc(familyRef, {
            familyId: code,
            ownerUid: user.uid,
            ownerEmail: emailLower,
            memberUids: [user.uid],
            allowedEmails: [],
            babyName: (dbRef.current.baby.name || 'طفلي').slice(0, 80),
            data: sanitized,
            lastUpdate: nowMs,
            updatedBy: (dbRef.current.activeParent.name || (dbRef.current.activeParent.role === 'mama' ? 'ماما' : 'بابا')).slice(0, 80),
            updatedByRole: dbRef.current.activeParent.role,
            updatedByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setIsFamilyOwner(true);
          setAllowedEmails([]);
          setCloudReadyForWrites(true);
          setLastSyncedAt(nowMs);
          setSyncStatus('synced');
          showToast(tRef.current.sync.toastFamilyCreated);
        } else {
          const cloud = snap.data();
          const memberUids: string[] = Array.isArray(cloud.memberUids) ? cloud.memberUids : [];
          // If invited via email and not yet in memberUids, append self safely
          if (!memberUids.includes(user.uid) && memberUids.length < 10) {
            await updateDoc(familyRef, {
              memberUids: [...memberUids, user.uid],
              updatedBy: (dbRef.current.activeParent.name || (dbRef.current.activeParent.role === 'mama' ? 'ماما' : 'بابا')).slice(0, 80),
              updatedByRole: dbRef.current.activeParent.role,
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
          setIsFamilyOwner(cloud.ownerUid === user.uid);
          setAllowedEmails(Array.isArray(cloud.allowedEmails) ? cloud.allowedEmails : []);
          setCloudReadyForWrites(true);
          setSyncStatus('synced');
          showToast(tRef.current.sync.toastFamilyConnected);
        }

        // Persist user -> familyId pointer
        await setDoc(userRef, {
          uid: user.uid,
          familyId: code,
          role: dbRef.current.activeParent.role,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const info = handleFirestoreError(err, OperationType.GET, path);
        setCloudReadyForWrites(false);
        if (info.error.toLowerCase().includes('permission')) {
          setSyncStatus('need_invite');
          setSyncError(tRef.current.sync.toastNeedPermission);
        } else {
          setSyncStatus('error');
          setSyncError(tRef.current.sync.toastCloudError);
        }
      }
    },
    [showToast]
  );

  // Live onSnapshot listener (only when signed in and valid familyId)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isValidFamilyId(familyId)) return;

    const path = `familles/${familyId}`;
    const familyRef = doc(firestoreDb, 'familles', familyId);
    setSyncStatus('connecting');

    const unsubscribe = onSnapshot(
      familyRef,
      (snap) => {
        if (!snap.exists()) {
          setCloudReadyForWrites(false);
          setSyncStatus('offline_local');
          return;
        }
        const cloud = snap.data();
        setIsFamilyOwner(cloud.ownerUid === firebaseUser.uid);
        setAllowedEmails(Array.isArray(cloud.allowedEmails) ? cloud.allowedEmails : []);
        setCloudReadyForWrites(true);
        setSyncStatus('synced');
        setSyncError(null);

        const cloudLastUpdate = typeof cloud.lastUpdate === 'number' ? cloud.lastUpdate : 0;
        const localLastUpdate = dbRef.current.lastUpdate || 0;
        setLastSyncedAt(cloudLastUpdate || Date.now());

        // Never write back inside onSnapshot! Only merge if cloud is strictly newer from partner.
        if (
          cloud.data &&
          typeof cloud.data === 'object' &&
          cloudLastUpdate > localLastUpdate &&
          cloud.updatedByUid !== firebaseUser.uid
        ) {
          suppressNextPushRef.current = true;
          const prevFeedCount = dbRef.current.feeds.length;
          const merged = mergeCloudIntoLocal(
            dbRef.current,
            cloud.data as Partial<TifliDB>,
            cloudLastUpdate
          );
          setDb(merged);
          const heart = cloud.updatedByRole === 'mama' ? '❤️' : '💙';
          const who = cloud.updatedBy || 'العائلة';
          if (merged.feeds.length > prevFeedCount) {
            const latestFeed = [...merged.feeds].sort((a, b) => b.addedAt.localeCompare(a.addedAt))[0];
            const amt = latestFeed?.amountMl ? ` ${latestFeed.amountMl}مل` : '';
            showToast(`${who} زادت رضعة${amt} ✅`);
          } else {
            showToast(`تحدثات البيانات من ${who} ${heart}`);
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
        setCloudReadyForWrites(false);
        setSyncStatus('need_invite');
        setSyncError(tRef.current.sync.toastNeedPermission);
      }
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser, familyId, showToast]);

  // Live listener for outgoing invitations sent by this family owner
  useEffect(() => {
    if (!authReady || !firebaseUser || !isFamilyOwner || !isValidFamilyId(familyId)) {
      setOutgoingInvites([]);
      return;
    }
    const q = query(
      collection(firestoreDb, 'invitations'),
      where('ownerUid', '==', firebaseUser.uid),
      where('familyId', '==', familyId),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: FamilyInvitation[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FamilyInvitation, 'id'>),
        }));
        setOutgoingInvites(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'invitations');
      }
    );
    return unsub;
  }, [authReady, firebaseUser, isFamilyOwner, familyId]);

  // Live listener for incoming pending invitations addressed to this user's email
  useEffect(() => {
    const emailLower = firebaseUser?.email?.toLowerCase();
    if (!authReady || !firebaseUser || !emailLower) {
      setIncomingInvites([]);
      return;
    }
    const q = query(
      collection(firestoreDb, 'invitations'),
      where('targetContact', '==', emailLower),
      where('status', '==', 'pending'),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: FamilyInvitation[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FamilyInvitation, 'id'>),
        }));
        setIncomingInvites(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'invitations');
      }
    );
    return unsub;
  }, [authReady, firebaseUser]);

  // Flush queued local changes immediately when connection comes back
  useEffect(() => {
    const handleOnline = () => {
      if (auth.currentUser && cloudReadyForWrites) {
        pushDbToCloud();
        showToast(tRef.current.sync.toastOnlineSynced);
      } else if (pendingLocalPushRef.current) {
        showToast(tRef.current.sync.toastOnlineSaved);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [cloudReadyForWrites, pushDbToCloud, showToast]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  const updateDB = useCallback(
    (updater: (prev: TifliDB) => TifliDB) => {
      const nowMs = Date.now();
      setDb((prev) => {
        const next = updater(prev);
        return { ...next, lastUpdate: nowMs };
      });

      if (suppressNextPushRef.current) {
        suppressNextPushRef.current = false;
        return;
      }

      pendingLocalPushRef.current = true;
      if (auth.currentUser && cloudReadyForWrites) {
        if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
        // Debounce writes >= 1.2s for quota efficiency
        syncTimerRef.current = setTimeout(() => {
          pushDbToCloud();
        }, 1200);
      }
    },
    [cloudReadyForWrites, pushDbToCloud]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      setSyncError(null);
      await signInWithPopup(auth, googleProvider);
      showToast(tRef.current.sync.toastSignedIn);
    } catch {
      setSyncError(tRef.current.sync.toastSignInErr);
    }
  }, [showToast]);

  const signOutFirebase = useCallback(async () => {
    await firebaseSignOut(auth);
    showToast(tRef.current.sync.toastSignedOut);
  }, [showToast]);

  const addPartnerEmail = useCallback(
    async (rawEmail: string) => {
      const email = rawEmail.trim().toLowerCase();
      if (!email || !email.includes('@')) {
        showToast(tRef.current.sync.toastInvalidEmail);
        return;
      }
      const user = auth.currentUser;
      if (!user || !isFamilyOwner) {
        showToast(tRef.current.sync.toastOwnerOnly);
        return;
      }
      if (allowedEmails.includes(email)) {
        showToast(tRef.current.sync.toastEmailExists);
        return;
      }
      if (allowedEmails.length >= 10) {
        showToast(tRef.current.sync.toastMaxEmails);
        return;
      }
      const next = [...allowedEmails, email];
      try {
        await updateDoc(doc(firestoreDb, 'familles', familyId), {
          allowedEmails: next,
          updatedBy: (dbRef.current.activeParent.name || (dbRef.current.activeParent.role === 'mama' ? 'ماما' : 'بابا')).slice(0, 80),
          updatedByRole: dbRef.current.activeParent.role,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        setAllowedEmails(next);
        showToast(fmt(tRef.current.sync.toastEmailAdded, { email }));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `familles/${familyId}`);
        showToast(tRef.current.sync.toastCloudError);
      }
    },
    [allowedEmails, familyId, isFamilyOwner, showToast]
  );

  const removePartnerEmail = useCallback(
    async (emailToRemove: string) => {
      const user = auth.currentUser;
      if (!user || !isFamilyOwner) return;
      const next = allowedEmails.filter((e) => e !== emailToRemove);
      try {
        await updateDoc(doc(firestoreDb, 'familles', familyId), {
          allowedEmails: next,
          updatedBy: (dbRef.current.activeParent.name || (dbRef.current.activeParent.role === 'mama' ? 'ماما' : 'بابا')).slice(0, 80),
          updatedByRole: dbRef.current.activeParent.role,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        setAllowedEmails(next);
        showToast(tRef.current.sync.toastEmailRemoved);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `familles/${familyId}`);
      }
    },
    [allowedEmails, familyId, isFamilyOwner, showToast]
  );

  const sendFamilyInvite = useCallback(
    async (rawContact: string, role: FamilyMemberRole): Promise<{ ok: boolean; error?: string }> => {
      const cleaned = rawContact.trim();
      if (cleaned.length < 3) {
        return { ok: false, error: tRef.current.sync.toastInviteInvalidContact };
      }
      const user = auth.currentUser;
      if (!user || !user.emailVerified) {
        return { ok: false, error: tRef.current.sync.toastInviteSignIn };
      }
      if (!cloudReadyForWrites) {
        await connectOrCreateFamily(familyId);
      }
      const isEmail = cleaned.includes('@');
      const normalized = isEmail ? cleaned.toLowerCase() : cleaned;
      if (isEmail && normalized === user.email?.toLowerCase()) {
        return { ok: false, error: tRef.current.sync.toastInviteSelf };
      }

      const inviteId = generateId('inv').replace(/[^a-zA-Z0-9_-]/g, '');
      try {
        // Add email to allowedEmails first so recipient can join as soon as they accept
        if (isEmail && isFamilyOwner && !allowedEmails.includes(normalized) && allowedEmails.length < 10) {
          const nextEmails = [...allowedEmails, normalized];
          await updateDoc(doc(firestoreDb, 'familles', familyId), {
            allowedEmails: nextEmails,
            updatedBy: (dbRef.current.activeParent.name || (dbRef.current.activeParent.role === 'mama' ? 'ماما' : 'بابا')).slice(0, 80),
            updatedByRole: dbRef.current.activeParent.role,
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          setAllowedEmails(nextEmails);
        }

        await setDoc(doc(firestoreDb, 'invitations', inviteId), {
          familyId,
          ownerUid: user.uid,
          senderName: (dbRef.current.activeParent.name || (dbRef.current.activeParent.role === 'mama' ? 'ماما' : 'بابا')).slice(0, 80),
          senderRole: dbRef.current.activeParent.role,
          babyName: (dbRef.current.baby.name || 'طفلي').slice(0, 80),
          targetContact: normalized.slice(0, 200),
          contactType: isEmail ? 'email' : 'phone',
          role,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        showToast(
          isEmail
            ? fmt(tRef.current.sync.toastInviteSentEmail, { contact: normalized })
            : fmt(tRef.current.sync.toastInviteSentPhone, { contact: normalized, code: familyId })
        );
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `invitations/${inviteId}`);
        return { ok: false, error: tRef.current.sync.toastInviteError };
      }
    },
    [allowedEmails, cloudReadyForWrites, connectOrCreateFamily, familyId, isFamilyOwner, showToast]
  );

  const revokeOrRemoveInvite = useCallback(
    async (invite: FamilyInvitation) => {
      const user = auth.currentUser;
      if (!user || !isFamilyOwner) return;
      try {
        await deleteDoc(doc(firestoreDb, 'invitations', invite.id));
        if (invite.contactType === 'email' && allowedEmails.includes(invite.targetContact)) {
          const nextEmails = allowedEmails.filter((e) => e !== invite.targetContact);
          await updateDoc(doc(firestoreDb, 'familles', familyId), {
            allowedEmails: nextEmails,
            updatedBy: (dbRef.current.activeParent.name || (dbRef.current.activeParent.role === 'mama' ? 'ماما' : 'بابا')).slice(0, 80),
            updatedByRole: dbRef.current.activeParent.role,
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          setAllowedEmails(nextEmails);
        }
        showToast(tRef.current.sync.toastInviteRemoved);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `invitations/${invite.id}`);
        showToast(tRef.current.sync.toastCloudError);
      }
    },
    [allowedEmails, familyId, isFamilyOwner, showToast]
  );

  const acceptIncomingInvite = useCallback(
    async (invite: FamilyInvitation) => {
      const user = auth.currentUser;
      if (!user) return;
      try {
        await updateDoc(doc(firestoreDb, 'invitations', invite.id), {
          status: 'accepted',
          respondedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        await connectOrCreateFamily(invite.familyId);
        showToast(fmt(tRef.current.sync.toastInviteAccepted, { name: invite.senderName }));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `invitations/${invite.id}`);
        showToast(tRef.current.sync.toastCloudError);
      }
    },
    [connectOrCreateFamily, showToast]
  );

  const rejectIncomingInvite = useCallback(
    async (invite: FamilyInvitation) => {
      const user = auth.currentUser;
      if (!user) return;
      try {
        await updateDoc(doc(firestoreDb, 'invitations', invite.id), {
          status: 'rejected',
          respondedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        showToast(tRef.current.sync.toastInviteRejected);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `invitations/${invite.id}`);
        showToast(tRef.current.sync.toastCloudError);
      }
    },
    [showToast]
  );

  const syncNow = useCallback(async () => {
    if (!auth.currentUser) {
      showToast(tRef.current.sync.toastSignInFirst);
      return;
    }
    if (!cloudReadyForWrites) {
      await connectOrCreateFamily(familyId);
      return;
    }
    await pushDbToCloud();
    showToast(tRef.current.sync.toastSyncSent);
  }, [cloudReadyForWrites, connectOrCreateFamily, familyId, pushDbToCloud, showToast]);

  const makeMeta = (prefix: string): EntryMeta => ({
    id: generateId(prefix),
    addedByRole: db.activeParent.role,
    addedByName: db.activeParent.name || (db.activeParent.role === 'mama' ? 'ماما' : 'بابا'),
    addedAt: new Date().toISOString(),
  });

  const addToShoppingQuick = (name: string, category?: string) => {
    updateDB((prev) => {
      const exists = prev.shoppingList.some((i) => !i.bought && i.name.trim() === name.trim());
      if (exists) return prev;
      return {
        ...prev,
        shoppingList: [{ ...makeMeta('sh'), name, bought: false, category }, ...prev.shoppingList],
      };
    });
    showToast(fmt(t.practical.shopAdded, { name }));
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tifli-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t.settings.backupExported);
  };

  const importJSON = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as TifliDB;
      if (!parsed || !parsed.baby || !Array.isArray(parsed.vaccines)) {
        return { ok: false, error: t.settings.backupInvalid };
      }
      updateDB(() => ({ ...parsed, language, onboarded: true }));
      showToast(t.settings.backupRestored);
      return { ok: true };
    } catch {
      return { ok: false, error: t.settings.backupReadError };
    }
  };

  const resetAllData = (withSamples: boolean) => {
    if (withSamples) {
      updateDB(() => createSeedDB({ onboarded: true, parent: db.activeParent, language }));
      showToast(t.settings.resetSamplesToast);
    } else {
      updateDB(() => createEmptyDB(db.activeParent, db.baby.name, db.baby.birthDate, db.baby.gender, language));
      showToast(t.settings.resetEmptyToast);
    }
  };

  const alerts = useMemo(() => computeSmartAlerts(db, language), [db, language]);

  const value: TifliContextValue = {
    db,
    language,
    setLanguage,
    t,
    alerts,
    updateDB,
    makeMeta,
    addToShoppingQuick,
    exportJSON,
    importJSON,
    resetAllData,
    toastMessage,
    showToast,
    authReady,
    firebaseUser,
    familyId,
    syncStatus,
    syncError,
    lastSyncedAt,
    isFamilyOwner,
    allowedEmails,
    outgoingInvites,
    incomingInvites,
    signInWithGoogle,
    signOutFirebase,
    connectOrCreateFamily,
    addPartnerEmail,
    removePartnerEmail,
    sendFamilyInvite,
    revokeOrRemoveInvite,
    acceptIncomingInvite,
    rejectIncomingInvite,
    syncNow,
  };

  return <TifliContext.Provider value={value}>{children}</TifliContext.Provider>;
};

export function useTifli(): TifliContextValue {
  const ctx = useContext(TifliContext);
  if (!ctx) throw new Error('useTifli must be used inside TifliProvider');
  return ctx;
}
