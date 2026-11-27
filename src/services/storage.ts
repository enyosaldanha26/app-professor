import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import type { AppData, LessonRecord, Song, Student } from '../types';
import { getTodayLocalISO } from '../utils/date';
import { getFirebaseInstances } from './firebase';

const APP_DATA_STORAGE_KEY = 'acorde_app_data_v1';

export function createEmptyAppData(): AppData {
  return {
    students: [],
    songs: [],
    customRhythms: [],
    updatedAt: '',
  };
}

function normalizeSong(raw: Partial<Song>): Song {
  return {
    id: String(raw.id || ''),
    title: String(raw.title || ''),
    artist: String(raw.artist || ''),
    rhythm: String(raw.rhythm || 'Pop Rock'),
    chordCount: typeof raw.chordCount === 'number' && !Number.isNaN(raw.chordCount) ? raw.chordCount : 0,
    chords: raw.chords ? String(raw.chords) : '',
    notes: raw.notes ? String(raw.notes) : '',
    createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString(),
  };
}

function normalizeHistoryRecord(raw: Partial<LessonRecord>): LessonRecord {
  return {
    id: String(raw.id || ''),
    date: String(raw.date || getTodayLocalISO()),
    songIds: Array.isArray(raw.songIds) ? raw.songIds.map(String) : [],
    notes: String(raw.notes || ''),
    nextLessonSongIds: Array.isArray(raw.nextLessonSongIds) ? raw.nextLessonSongIds.map(String) : [],
    nextLessonToLearn: Array.isArray(raw.nextLessonToLearn) ? raw.nextLessonToLearn.map(String) : [],
    nextLessonNotes: String(raw.nextLessonNotes || ''),
  };
}

function normalizeStudent(raw: Partial<Student>): Student {
  return {
    id: String(raw.id || ''),
    name: String(raw.name || ''),
    age: typeof raw.age === 'number' && !Number.isNaN(raw.age) ? raw.age : '',
    lessonType:
      raw.lessonType === 'Violão' || raw.lessonType === 'Guitarra' || raw.lessonType === 'Musicalização'
        ? raw.lessonType
        : 'Violão',
    dayOfWeek: raw.dayOfWeek || 'Segunda-feira',
    time: String(raw.time || '15:00'),
    durationMinutes:
      typeof raw.durationMinutes === 'number' && !Number.isNaN(raw.durationMinutes)
        ? raw.durationMinutes
        : 40,
    workingSongIds: Array.isArray(raw.workingSongIds) ? raw.workingSongIds.map(String) : [],
    lessonNotes: String(raw.lessonNotes || ''),
    nextLessonSongIds: Array.isArray(raw.nextLessonSongIds) ? raw.nextLessonSongIds.map(String) : [],
    nextLessonToLearn: Array.isArray(raw.nextLessonToLearn) ? raw.nextLessonToLearn.map(String) : [],
    nextLessonNotes: String(raw.nextLessonNotes || ''),
    history: Array.isArray(raw.history) ? raw.history.map(normalizeHistoryRecord) : [],
    createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString(),
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : new Date().toISOString(),
  };
}

export function normalizeAppData(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') {
    return createEmptyAppData();
  }
  const obj = raw as Partial<AppData>;
  return {
    students: Array.isArray(obj.students) ? obj.students.map(normalizeStudent) : [],
    songs: Array.isArray(obj.songs) ? obj.songs.map(normalizeSong) : [],
    customRhythms: Array.isArray(obj.customRhythms)
      ? obj.customRhythms.map(String).filter(Boolean)
      : [],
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
  link.download = `acorde-backup-${getTodayLocalISO()}.json`;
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
    throw new Error('O arquivo JSON não contém listas de alunos ou músicas do Acorde.');
  }
  return normalizeAppData({
    ...obj,
    updatedAt: new Date().toISOString(),
  });
}
