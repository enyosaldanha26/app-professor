import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import type {
  AppData,
  FamilyRelation,
  GuitarRole,
  InstrumentType,
  LessonRecord,
  PaymentCondition,
  PaymentDefaults,
  PaymentMethod,
  PaymentPlan,
  Song,
  SongInstrument,
  SongLevel,
  SongPerformance,
  Student,
  StudentBilling,
  StudentPaymentRecord,
  StudentSongProgress,
} from '../types';
import {
  DEFAULT_PAYMENT_VALUES,
  calculateDiscountedAmount,
  calculatePricePerLesson,
  createId,
  getTodayLocalISO,
} from '../utils/date';
import { getFirebaseInstances } from './firebase';

const APP_DATA_STORAGE_KEY = 'acorde_app_data_v1';

function isValidInstrumentType(value: unknown): value is InstrumentType {
  return value === 'Violão' || value === 'Guitarra' || value === 'Musicalização';
}

function isValidSongInstrument(value: unknown): value is SongInstrument {
  return value === 'Violão' || value === 'Guitarra';
}

function isValidSongLevel(value: unknown): value is SongLevel {
  return value === 'Fácil' || value === 'Intermediária' || value === 'Difícil';
}

function isValidPerformance(value: unknown): value is SongPerformance {
  return (
    value === 'Em desenvolvimento' ||
    value === 'Satisfatória' ||
    value === 'Excelente'
  );
}

function isValidGuitarRole(value: unknown): value is GuitarRole {
  return value === 'Base' || value === 'Riff' || value === 'Solo';
}

function isValidPaymentPlan(value: unknown): value is PaymentPlan {
  return (
    value === 'Pacote Semestral' ||
    value === 'Pacote Mensal' ||
    value === 'Aula Individual'
  );
}

function isValidPaymentCondition(value: unknown): value is PaymentCondition {
  return value === 'À vista' || value === '6x' || value === 'Meses restantes';
}

function isValidPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    value === 'PIX' ||
    value === 'Dinheiro' ||
    value === 'Cartão' ||
    value === 'Transferência'
  );
}

function isValidFamilyRelation(value: unknown): value is FamilyRelation {
  return (
    value === 'Individual' ||
    value === 'Irmãos' ||
    value === 'Mãe e filho(a)' ||
    value === 'Pai e filho(a)'
  );
}

function normalizePaymentDefaults(
  raw?: (Partial<PaymentDefaults> & Record<string, unknown>) | null,
): PaymentDefaults {
  const numOrNull = (val: unknown): number | null =>
    typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : null;

  const packageLessonCount = Math.max(
    1,
    Math.round(
      numOrNull(raw?.packageLessonCount) ??
        DEFAULT_PAYMENT_VALUES.packageLessonCount,
    ),
  );

  const rawTotal30 = numOrNull(raw?.packageTotal30Min);
  const rawUnit30 = numOrNull(raw?.lesson30Min);
  const packageTotal30Min =
    rawTotal30 ??
    (rawUnit30 !== null
      ? Math.round(rawUnit30 * packageLessonCount * 100) / 100
      : DEFAULT_PAYMENT_VALUES.packageTotal30Min);

  const rawTotal40 = numOrNull(raw?.packageTotal40Min);
  const rawUnit40 = numOrNull(raw?.lesson40Min ?? raw?.['Aula Individual']);
  const packageTotal40Min =
    rawTotal40 ??
    (rawUnit40 !== null
      ? Math.round(rawUnit40 * packageLessonCount * 100) / 100
      : DEFAULT_PAYMENT_VALUES.packageTotal40Min);

  const rawSiblingPct = numOrNull(raw?.siblingDiscountPercent);
  const siblingDiscountPercent =
    rawSiblingPct !== null
      ? Math.min(100, Math.round(rawSiblingPct * 100) / 100)
      : DEFAULT_PAYMENT_VALUES.siblingDiscountPercent ?? 0;

  return {
    packageTotal30Min,
    packageTotal40Min,
    lesson30Min: calculatePricePerLesson(packageTotal30Min, packageLessonCount),
    lesson40Min: calculatePricePerLesson(packageTotal40Min, packageLessonCount),
    packageLessonCount,
    siblingDiscountPercent,
  };
}

export function createEmptyAppData(): AppData {
  return {
    students: [],
    songs: [],
    customRhythms: [],
    paymentDefaults: { ...DEFAULT_PAYMENT_VALUES },
    paymentPin: '',
    noClassDates: [],
    updatedAt: '',
  };
}

function normalizeSong(raw: Partial<Song> & { rhythm?: unknown }): Song {
  const rawInstruments = Array.isArray(raw.instruments)
    ? raw.instruments.filter(isValidSongInstrument)
    : [];
  const instruments: SongInstrument[] =
    rawInstruments.length > 0 ? Array.from(new Set(rawInstruments)) : ['Violão'];
  const hasViolao = instruments.includes('Violão');

  const level: SongLevel = isValidSongLevel(raw.level) ? raw.level : 'Fácil';

  let chordCount: number | null = null;
  if (
    hasViolao &&
    typeof raw.chordCount === 'number' &&
    !Number.isNaN(raw.chordCount) &&
    raw.chordCount >= 2
  ) {
    chordCount = Math.min(9, Math.round(raw.chordCount));
  }

  let strumming = '';
  if (hasViolao) {
    if (raw.strumming && String(raw.strumming).trim()) {
      strumming = String(raw.strumming).trim();
    } else if (
      typeof raw.rhythm === 'string' &&
      raw.rhythm.trim().toLowerCase() === 'pop rock'
    ) {
      strumming = 'Pop rock';
    }
  }

  const song: Song = {
    id: String(raw.id || ''),
    instruments,
    title: String(raw.title || ''),
    artist: String(raw.artist || ''),
    level,
    chordCount,
    chords: hasViolao && raw.chords ? String(raw.chords) : '',
    strumming,
    hasBarre: hasViolao ? Boolean(raw.hasBarre) : false,
    notes: raw.notes ? String(raw.notes) : '',
    createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString(),
  };

  if (typeof raw.musicalKey === 'string' && raw.musicalKey.trim()) {
    song.musicalKey = raw.musicalKey.trim();
  }
  if (typeof raw.capo === 'number' && Number.isFinite(raw.capo) && raw.capo >= 1 && raw.capo <= 12) {
    song.capo = Math.round(raw.capo);
  }
  if (typeof raw.referenceUrl === 'string' && raw.referenceUrl.trim()) {
    song.referenceUrl = raw.referenceUrl.trim();
  }

  return song;
}

function normalizeHistoryRecord(raw: Partial<LessonRecord>): LessonRecord {
  const entry: LessonRecord = {
    id: String(raw.id || createId('lesson')),
    date: String(raw.date || getTodayLocalISO()),
    songIds: Array.isArray(raw.songIds) ? raw.songIds.map(String) : [],
    notes: String(raw.notes || ''),
    nextLessonSongIds: Array.isArray(raw.nextLessonSongIds) ? raw.nextLessonSongIds.map(String) : [],
    nextLessonToLearn: Array.isArray(raw.nextLessonToLearn) ? raw.nextLessonToLearn.map(String) : [],
    nextLessonNotes: String(raw.nextLessonNotes || ''),
  };
  if (
    raw.attendance === 'present' ||
    raw.attendance === 'missed' ||
    raw.attendance === 'no_class'
  ) {
    entry.attendance = raw.attendance;
  }
  if (typeof raw.time === 'string' && /^\d{2}:\d{2}$/.test(raw.time.trim())) {
    entry.time = raw.time.trim();
  }
  if (raw.contentPending === true) {
    entry.contentPending = true;
  }
  if (raw.canceledBy === 'teacher' || raw.canceledBy === 'student') {
    entry.canceledBy = raw.canceledBy;
  }
  if (entry.canceledBy === 'teacher') {
    entry.makeupEligibility = 'eligible';
  } else if (
    raw.makeupEligibility === 'eligible' ||
    raw.makeupEligibility === 'ineligible'
  ) {
    entry.makeupEligibility = raw.makeupEligibility;
  }
  if (
    raw.makeupReason === 'Aviso 24h' ||
    raw.makeupReason === 'Doença' ||
    raw.makeupReason === 'Outro'
  ) {
    entry.makeupReason = raw.makeupReason;
  }
  if (
    typeof raw.makeupCompletedDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.makeupCompletedDate.trim())
  ) {
    entry.makeupCompletedDate = raw.makeupCompletedDate.trim();
  }
  if (
    typeof raw.makeupCompletedTime === 'string' &&
    /^\d{2}:\d{2}$/.test(raw.makeupCompletedTime.trim())
  ) {
    entry.makeupCompletedTime = raw.makeupCompletedTime.trim();
  }
  if (
    typeof raw.isMakeupForDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.isMakeupForDate.trim())
  ) {
    entry.isMakeupForDate = raw.isMakeupForDate.trim();
  }
  if (raw.paymentStatus === 'paid' || raw.paymentStatus === 'pending') {
    entry.paymentStatus = raw.paymentStatus;
  }
  if (typeof raw.paidAt === 'string' && raw.paidAt.trim()) {
    entry.paidAt = raw.paidAt.trim();
  }
  if (
    typeof raw.amountPaid === 'number' &&
    Number.isFinite(raw.amountPaid) &&
    raw.amountPaid >= 0
  ) {
    entry.amountPaid = raw.amountPaid;
  }
  if (isValidPaymentMethod(raw.paymentMethod)) {
    entry.paymentMethod = raw.paymentMethod;
  }
  if (typeof raw.paymentNote === 'string' && raw.paymentNote.trim()) {
    entry.paymentNote = raw.paymentNote.trim();
  }
  return entry;
}

function normalizeSongProgress(raw: Partial<StudentSongProgress>): StudentSongProgress {
  const entry: StudentSongProgress = {
    id: String(raw.id || createId('prog')),
    songId: String(raw.songId || ''),
    startedAt: String(raw.startedAt || getTodayLocalISO()),
    status: raw.status === 'completed' ? 'completed' : 'active',
  };
  if (raw.completedAt) {
    entry.completedAt = String(raw.completedAt);
  }
  if (isValidPerformance(raw.performance)) {
    entry.performance = raw.performance;
  }
  if (isValidGuitarRole(raw.guitarRole)) {
    entry.guitarRole = raw.guitarRole;
  }
  if (typeof raw.customKey === 'string' && raw.customKey.trim()) {
    entry.customKey = raw.customKey.trim();
  }
  if (
    typeof raw.customCapo === 'number' &&
    Number.isFinite(raw.customCapo) &&
    raw.customCapo >= 1 &&
    raw.customCapo <= 12
  ) {
    entry.customCapo = Math.round(raw.customCapo);
  }
  return entry;
}

function normalizeStudent(raw: Partial<Student>): Student {
  const rawTypes = Array.isArray(raw.lessonTypes)
    ? raw.lessonTypes.filter(isValidInstrumentType)
    : [];
  const lessonTypes: InstrumentType[] = Array.from(new Set(rawTypes));
  if (lessonTypes.length === 0) {
    if (isValidInstrumentType(raw.lessonType)) {
      lessonTypes.push(raw.lessonType);
    } else {
      lessonTypes.push('Violão');
    }
  }

  const rawWorkingIds = Array.isArray(raw.workingSongIds)
    ? Array.from(new Set(raw.workingSongIds.map(String).filter(Boolean)))
    : [];

  let songProgress: StudentSongProgress[];
  if (Array.isArray(raw.songProgress)) {
    songProgress = raw.songProgress
      .map((item) => normalizeSongProgress(item))
      .filter((item) => Boolean(item.songId));
  } else {
    const fallbackStart = getTodayLocalISO();
    songProgress = rawWorkingIds.map((songId) => ({
      id: createId('prog'),
      songId,
      startedAt: fallbackStart,
      status: 'active' as const,
    }));
  }

  const activeSongIds = Array.from(
    new Set(
      songProgress
        .filter((item) => item.status === 'active')
        .map((item) => item.songId),
    ),
  );

  const nextLessonSongRoles: Record<string, GuitarRole> = {};
  if (raw.nextLessonSongRoles && typeof raw.nextLessonSongRoles === 'object') {
    for (const [songId, role] of Object.entries(raw.nextLessonSongRoles)) {
      if (isValidGuitarRole(role)) {
        nextLessonSongRoles[songId] = role;
      }
    }
  }

  let billing: StudentBilling | undefined;
  if (raw.billing && typeof raw.billing === 'object') {
    const b = raw.billing;
    const normalizedBilling: StudentBilling = {};
    if (isValidPaymentPlan(b.plan)) normalizedBilling.plan = b.plan;
    if (
      typeof b.packageLessons === 'number' &&
      Number.isFinite(b.packageLessons) &&
      b.packageLessons > 0
    ) {
      normalizedBilling.packageLessons = Math.round(b.packageLessons);
    }
    if (isValidPaymentCondition(b.paymentCondition)) {
      normalizedBilling.paymentCondition = b.paymentCondition;
    }
    if (
      typeof b.installments === 'number' &&
      Number.isFinite(b.installments) &&
      b.installments >= 1
    ) {
      normalizedBilling.installments = Math.min(12, Math.round(b.installments));
    }
    if (
      typeof b.packageTotalAmount === 'number' &&
      Number.isFinite(b.packageTotalAmount) &&
      b.packageTotalAmount >= 0
    ) {
      normalizedBilling.packageTotalAmount = b.packageTotalAmount;
    }
    if (typeof b.baseAmount === 'number' && Number.isFinite(b.baseAmount) && b.baseAmount >= 0) {
      normalizedBilling.baseAmount = b.baseAmount;
    }
    if (
      typeof b.discountPercent === 'number' &&
      Number.isFinite(b.discountPercent) &&
      b.discountPercent >= 0
    ) {
      normalizedBilling.discountPercent = Math.min(100, b.discountPercent);
    }
    if (typeof b.finalAmount === 'number' && Number.isFinite(b.finalAmount) && b.finalAmount >= 0) {
      normalizedBilling.finalAmount = b.finalAmount;
    } else if (typeof normalizedBilling.baseAmount === 'number') {
      normalizedBilling.finalAmount = calculateDiscountedAmount(
        normalizedBilling.baseAmount,
        normalizedBilling.discountPercent || 0,
      );
    }
    if (typeof b.dueDay === 'number' && Number.isFinite(b.dueDay)) {
      normalizedBilling.dueDay = Math.max(1, Math.min(31, Math.round(b.dueDay)));
    }
    if (b.guardianName && String(b.guardianName).trim()) {
      normalizedBilling.guardianName = String(b.guardianName).trim();
    }
    if (isValidFamilyRelation(b.familyRelation)) {
      normalizedBilling.familyRelation = b.familyRelation;
    }
    if (b.familyGroupId && String(b.familyGroupId).trim()) {
      normalizedBilling.familyGroupId = String(b.familyGroupId).trim();
    }
    if (Object.keys(normalizedBilling).length > 0) {
      billing = normalizedBilling;
    }
  }

  const paymentRecords: Record<string, StudentPaymentRecord> = {};
  if (raw.paymentRecords && typeof raw.paymentRecords === 'object') {
    for (const [monthKey, rec] of Object.entries(raw.paymentRecords)) {
      if (!rec || typeof rec !== 'object') continue;
      const item: StudentPaymentRecord = {
        status: rec.status === 'paid' ? 'paid' : 'pending',
      };
      if (rec.paidAt) item.paidAt = String(rec.paidAt);
      if (typeof rec.amountPaid === 'number' && Number.isFinite(rec.amountPaid)) {
        item.amountPaid = rec.amountPaid;
      }
      if (isValidPaymentMethod(rec.paymentMethod)) {
        item.paymentMethod = rec.paymentMethod;
      }
      if (typeof rec.note === 'string' && rec.note.trim()) {
        item.note = rec.note.trim();
      }
      paymentRecords[monthKey] = item;
    }
  }

  const normalizedStudent: Student = {
    id: String(raw.id || ''),
    name: String(raw.name || ''),
    birthDate:
      raw.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(String(raw.birthDate))
        ? String(raw.birthDate)
        : '',
    age: typeof raw.age === 'number' && !Number.isNaN(raw.age) ? raw.age : '',
    startedMonth:
      raw.startedMonth && /^\d{4}-\d{2}$/.test(String(raw.startedMonth))
        ? String(raw.startedMonth)
        : '',
    lessonType: lessonTypes[0],
    lessonTypes,
    dayOfWeek: raw.dayOfWeek || 'Segunda-feira',
    time: String(raw.time || '15:00'),
    durationMinutes:
      typeof raw.durationMinutes === 'number' && !Number.isNaN(raw.durationMinutes)
        ? raw.durationMinutes
        : 40,
    workingSongIds: activeSongIds,
    songProgress,
    lessonNotes: String(raw.lessonNotes || ''),
    nextLessonSongIds: Array.isArray(raw.nextLessonSongIds) ? raw.nextLessonSongIds.map(String) : [],
    nextLessonSongRoles,
    nextLessonToLearn: Array.isArray(raw.nextLessonToLearn) ? raw.nextLessonToLearn.map(String) : [],
    nextLessonNotes: String(raw.nextLessonNotes || ''),
    nextLessonNothingNew: Boolean(raw.nextLessonNothingNew),
    futureSongIds: Array.isArray(raw.futureSongIds) ? raw.futureSongIds.map(String) : [],
    futureSongsCustom: Array.isArray(raw.futureSongsCustom)
      ? raw.futureSongsCustom.map(String).filter(Boolean)
      : [],
    history: Array.isArray(raw.history) ? raw.history.map(normalizeHistoryRecord) : [],
    paymentRecords,
    createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString(),
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : new Date().toISOString(),
  };

  if (billing) {
    normalizedStudent.billing = billing;
  }
  if (typeof raw.whatsapp === 'string' && raw.whatsapp.trim()) {
    normalizedStudent.whatsapp = raw.whatsapp.trim();
  }
  if (typeof raw.futurePlaylistUrl === 'string' && raw.futurePlaylistUrl.trim()) {
    normalizedStudent.futurePlaylistUrl = raw.futurePlaylistUrl.trim();
  }

  return normalizedStudent;
}

export function normalizeAppData(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') {
    return createEmptyAppData();
  }
  const obj = raw as Partial<AppData>;
  const rawPin = typeof obj.paymentPin === 'string' ? obj.paymentPin.trim() : '';
  const noClassDates = Array.isArray(obj.noClassDates)
    ? Array.from(
        new Set(
          obj.noClassDates
            .map(String)
            .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
        ),
      ).sort()
    : [];
  return {
    students: Array.isArray(obj.students) ? obj.students.map(normalizeStudent) : [],
    songs: Array.isArray(obj.songs) ? obj.songs.map(normalizeSong) : [],
    customRhythms: Array.isArray(obj.customRhythms)
      ? obj.customRhythms.map(String).filter(Boolean)
      : [],
    paymentDefaults: normalizePaymentDefaults(
      obj.paymentDefaults as (Partial<PaymentDefaults> & Record<string, unknown>) | undefined,
    ),
    paymentPin: /^\d{4}$/.test(rawPin) ? rawPin : '',
    noClassDates,
    updatedAt: obj.updatedAt ? String(obj.updatedAt) : '',
  };
}

export function loadLocalData(): AppData {
  try {
    const raw = localStorage.getItem(APP_DATA_STORAGE_KEY);
    if (!raw) return createEmptyAppData();
    return normalizeAppData(JSON.parse(raw));
  } catch {
    return createEmptyAppData();
  }
}

export function saveLocalData(data: AppData): void {
  try {
    localStorage.setItem(APP_DATA_STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Erro ao salvar no armazenamento local:', err);
  }
}

function sanitizeForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function subscribeUserData(
  uid: string,
  onData: (data: AppData, fromCloud: boolean) => void,
  onError: (error: Error) => void,
): () => void {
  const instances = getFirebaseInstances();
  if (!instances) {
    onData(loadLocalData(), false);
    return () => {};
  }

  const docRef = doc(instances.db, 'users', uid);
  let migratedInitialLocal = false;

  return onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const cloudData = normalizeAppData(snapshot.data());
        saveLocalData(cloudData);
        onData(cloudData, true);
        return;
      }

      if (!migratedInitialLocal) {
        migratedInitialLocal = true;
        const localData = loadLocalData();
        const hasLocalRecords = localData.students.length > 0 || localData.songs.length > 0;
        if (hasLocalRecords) {
          const payload = sanitizeForFirestore({
            ...localData,
            updatedAt: new Date().toISOString(),
          });
          void setDoc(docRef, payload).catch((err) => {
            onError(err instanceof Error ? err : new Error(String(err)));
          });
          onData(payload, true);
          return;
        }
      }

      onData(createEmptyAppData(), true);
    },
    (err) => {
      onError(err instanceof Error ? err : new Error(String(err)));
    },
  );
}

export async function saveUserData(uid: string | null, data: AppData): Promise<AppData> {
  const payload: AppData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };

  saveLocalData(payload);

  if (!uid) {
    return payload;
  }

  const instances = getFirebaseInstances();
  if (!instances) {
    return payload;
  }

  const docRef = doc(instances.db, 'users', uid);
  await setDoc(docRef, sanitizeForFirestore(payload));
  return payload;
}

export function exportDataToJson(data: AppData): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `gestor-de-aulas-backup-${getTodayLocalISO()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseImportedJson(text: string): AppData {
  const parsed = JSON.parse(text) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Arquivo inválido.');
  }
  const obj = parsed as Partial<AppData>;
  if (!Array.isArray(obj.students) && !Array.isArray(obj.songs)) {
    throw new Error(
      'O arquivo JSON não contém listas de alunos ou músicas do Gestor de Aulas.',
    );
  }
  return normalizeAppData({
    ...obj,
    updatedAt: new Date().toISOString(),
  });
}
