export type InstrumentType = 'Violão' | 'Guitarra' | 'Musicalização';

export type DayOfWeek =
  | 'Segunda-feira'
  | 'Terça-feira'
  | 'Quarta-feira'
  | 'Quinta-feira'
  | 'Sexta-feira'
  | 'Sábado'
  | 'Domingo';

export type ActiveTab = 'alunos' | 'musicas' | 'calendario' | 'pagamento';

export interface Song {
  id: string;
  title: string;
  artist: string;
  rhythm: string;
  chordCount: number;
  chords?: string;
  notes?: string;
  createdAt: string;
}

export interface LessonRecord {
  id: string;
  date: string; // YYYY-MM-DD (horário local)
  songIds: string[];
  notes: string;
  nextLessonSongIds: string[];
  nextLessonToLearn: string[];
  nextLessonNotes: string;
}

export interface Student {
  id: string;
  name: string;
  age: number | '';
  lessonType: InstrumentType;
  dayOfWeek: DayOfWeek;
  time: string; // HH:MM
  durationMinutes: number;
  workingSongIds: string[];
  lessonNotes: string;
  nextLessonSongIds: string[];
  nextLessonToLearn: string[];
  nextLessonNotes: string;
  history: LessonRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface AppData {
  students: Student[];
  songs: Song[];
  customRhythms: string[];
  updatedAt: string;
}

export interface FirebaseConfigData {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error';
