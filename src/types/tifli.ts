export type AppLanguage = 'ar' | 'fr' | 'en' | 'es' | 'tzm' | 'nl' | 'de' | 'it';
export type ParentRole = 'mama' | 'baba';
export type FamilyMemberRole = 'mama' | 'baba' | 'grandmother' | 'aunt' | 'doctor';

export type InviteStatus = 'pending' | 'accepted' | 'rejected';

export interface FamilyInvitation {
  id: string;
  familyId: string;
  ownerUid: string;
  senderName: string;
  senderRole: ParentRole;
  babyName: string;
  targetContact: string;
  contactType: 'email' | 'phone';
  role: FamilyMemberRole;
  status: InviteStatus;
  respondedByUid?: string;
}

export interface ActiveParent {
  role: ParentRole;
  name: string;
}

export interface EntryMeta {
  id: string;
  addedByRole: ParentRole;
  addedByName: string;
  addedAt: string; // ISO timestamp
}

export interface BabyProfile {
  name: string;
  birthDate: string; // YYYY-MM-DD
  gender: 'boy' | 'girl';
  photo: string; // URL or compressed data URL
  bloodType: string;
  allergies: string;
  doctorName: string;
  doctorPhone: string;
  emergencyPhone: string;
}

export interface GrowthRecord extends EntryMeta {
  date: string; // YYYY-MM-DD
  weightKg: number;
  heightCm: number;
  headCm: number;
  note?: string;
}

export type VaccineStatus = 'done' | 'pending' | 'overdue';

export interface VaccineEntry {
  id: string;
  stageLabel: string;
  ageWeeks?: number;
  ageMonths?: number;
  name: string;
  details: string;
  done: boolean;
  doneDate?: string;
  note?: string;
  updatedByRole?: ParentRole;
  updatedByName?: string;
  updatedAt?: string;
}

export interface DoctorAppointment extends EntryMeta {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  doctorName: string;
  reason: string;
  prescriptionPhoto?: string;
  note?: string;
}

export interface MedicineLogEntry {
  time: string; // ISO
  givenByRole: ParentRole;
  givenByName: string;
}

export interface Medicine extends EntryMeta {
  name: string;
  dose: string;
  intervalHours: number;
  active: boolean;
  lastGivenAt?: string; // ISO
  nextDueAt?: string; // ISO
  history: MedicineLogEntry[];
  note?: string;
}

export interface FeverRecord extends EntryMeta {
  dateTime: string; // ISO
  tempC: number;
  note?: string;
}

export interface SleepRecord extends EntryMeta {
  startAt: string; // ISO
  endAt?: string; // ISO (undefined if currently sleeping)
  note?: string;
}

export type FeedType = 'breast' | 'formula' | 'mixed';

export interface FeedRecord extends EntryMeta {
  time: string; // ISO
  type: FeedType;
  amountMl?: number;
  durationMin?: number;
  note?: string;
}

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export type MealCompletion = 'finished' | 'partial' | 'refused';

export interface MealRecord extends EntryMeta {
  date: string; // YYYY-MM-DD
  slot: MealSlot;
  food: string;
  completion: MealCompletion;
  note?: string;
}

export interface PureeItem extends EntryMeta {
  name: string;
  preparedDate: string; // YYYY-MM-DD
  note?: string;
}

export type NewFoodStatus = 'safe' | 'monitoring' | 'allergy';

export interface NewFoodItem extends EntryMeta {
  name: string;
  date: string; // YYYY-MM-DD
  status: NewFoodStatus;
  note?: string;
}

export type DiaperType = 'wet' | 'poop' | 'both';
export type DiaperColor = 'yellow' | 'green' | 'brown' | 'beige';
export type DiaperConsistency = 'soft' | 'watery' | 'firm';
export type DiaperHealthStatus = 'normal' | 'issue';

export interface DiaperRecord extends EntryMeta {
  time: string; // ISO
  type: DiaperType;
  color: DiaperColor;
  consistency: DiaperConsistency;
  status: DiaperHealthStatus;
  photo?: string;
  note?: string;
}

export type DailyActivityType = 'bath' | 'play' | 'laugh';

export interface DailyActivity extends EntryMeta {
  time: string; // ISO
  type: DailyActivityType;
  note?: string;
}

export interface AlertPreferences {
  feed: boolean;
  diaper: boolean;
  medicine: boolean;
  vaccine: boolean;
  fever: boolean;
}

export interface DiaperStock {
  remaining: number;
  lowThreshold: number;
  dailyTarget: number;
}

export interface MilkStock {
  cansRemaining: number;
  lowThreshold: number;
  brandName: string;
}

export type ToothRemedy = 'teether' | 'medicine' | 'cold_cloth' | 'none';

export interface ToothRecord extends EntryMeta {
  toothId: string;
  date: string; // YYYY-MM-DD
  crying: boolean;
  fever: boolean;
  remedy: ToothRemedy;
  note?: string;
}

export interface FirstMilestone extends EntryMeta {
  key: string;
  label: string;
  achieved: boolean;
  date?: string; // YYYY-MM-DD
  photo?: string;
  note?: string;
}

export interface BabyWord extends EntryMeta {
  word: string;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface MemoryPhoto extends EntryMeta {
  date: string; // YYYY-MM-DD
  description: string;
  photo: string;
}

export type ExpenseCategory = 'milk' | 'diapers' | 'medicine' | 'doctor' | 'other';

export interface ExpenseRecord extends EntryMeta {
  category: ExpenseCategory;
  amountDh: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface ShoppingItem extends EntryMeta {
  name: string;
  bought: boolean;
  boughtByRole?: ParentRole;
  boughtByName?: string;
  boughtAt?: string;
  category?: string;
}

export type ImportantEventType = 'doctor' | 'vaccine' | 'birthday' | 'circumcision' | 'other';

export interface ImportantEvent extends EntryMeta {
  type: ImportantEventType;
  title: string;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface FreeNote extends EntryMeta {
  date: string; // YYYY-MM-DD
  text: string;
}

export interface TifliDB {
  version: number;
  lastUpdate?: number;
  onboarded: boolean;
  language?: AppLanguage;
  activeParent: ActiveParent;
  baby: BabyProfile;
  growth: GrowthRecord[];
  vaccines: VaccineEntry[];
  appointments: DoctorAppointment[];
  medicines: Medicine[];
  fevers: FeverRecord[];
  sleeps: SleepRecord[];
  feeds: FeedRecord[];
  meals: MealRecord[];
  purees: PureeItem[];
  newFoods: NewFoodItem[];
  diapers: DiaperRecord[];
  diaperStock: DiaperStock;
  milkStock: MilkStock;
  teeth: ToothRecord[];
  milestones: FirstMilestone[];
  words: BabyWord[];
  memories: MemoryPhoto[];
  expenses: ExpenseRecord[];
  shoppingList: ShoppingItem[];
  events: ImportantEvent[];
  notes: FreeNote[];
  activities?: DailyActivity[];
  alertPrefs?: AlertPreferences;
}

export type MainTab = 'dashboard' | 'health' | 'daily' | 'diapers' | 'meals' | 'more';

export type SmartAlertSeverity = 'danger' | 'warning' | 'info';

export interface SmartAlert {
  id: string;
  severity: SmartAlertSeverity;
  title: string;
  description: string;
  actionLabel?: string;
  actionType?: 'nav' | 'add_diapers_shop' | 'add_milk_shop';
  targetTab?: MainTab;
  targetSubTab?: string;
}
