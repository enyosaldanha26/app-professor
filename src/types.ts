export type InstrumentType = 'Violão' | 'Guitarra' | 'Musicalização';

export type DayOfWeek =
  | 'Segunda-feira'
  | 'Terça-feira'
  | 'Quarta-feira'
  | 'Quinta-feira'
  | 'Sexta-feira'
  | 'Sábado'
  | 'Domingo';

export type ActiveTab =
  | 'alunos'
  | 'planejamento'
  | 'musicas'
  | 'calendario'
  | 'pagamento';

export type SongPerformance = 'Em desenvolvimento' | 'Satisfatória' | 'Excelente';

export type GuitarRole = 'Base' | 'Riff' | 'Solo';

export type SongInstrument = 'Violão' | 'Guitarra';

export type SongLevel = 'Fácil' | 'Intermediária' | 'Difícil';

export type PaymentPlan = 'Pacote Semestral' | 'Pacote Mensal' | 'Aula Individual';

export type PaymentCondition = 'À vista' | '6x' | 'Meses restantes';

export type PaymentMethod = 'PIX' | 'Dinheiro' | 'Cartão' | 'Transferência';

export type FamilyRelation =
  | 'Individual'
  | 'Irmãos'
  | 'Mãe e filho(a)'
  | 'Pai e filho(a)';

export type AppTheme = 'light' | 'dark';

export interface PaymentDefaults {
  packageTotal30Min: number;
  packageTotal40Min: number;
  lesson30Min: number;
  lesson40Min: number;
  packageLessonCount: number;
  siblingDiscountPercent?: number;
}

export interface StudentBilling {
  plan?: PaymentPlan;
  packageLessons?: number;
  paymentCondition?: PaymentCondition;
  installments?: number;
  packageTotalAmount?: number;
  baseAmount?: number;
  discountPercent?: number;
  finalAmount?: number;
  dueDay?: number; // 1..31
  guardianName?: string;
  familyRelation?: FamilyRelation;
  familyGroupId?: string;
}

export interface StudentPaymentRecord {
  status: 'paid' | 'pending';
  paidAt?: string; // YYYY-MM-DD
  amountPaid?: number;
  paymentMethod?: PaymentMethod;
  note?: string;
}

export interface Song {
  id: string;
  instruments: SongInstrument[];
  title: string;
  artist: string;
  level: SongLevel;
  chordCount?: number | null; // 2..8 ou 9 ("9 ou mais"), opcional e apenas Violão
  chords?: string;
  strumming?: string; // Batida (apenas Violão, opcional)
  hasBarre?: boolean; // Música com pestana (apenas Violão, opcional)
  musicalKey?: string;
  capo?: number | null;
  referenceUrl?: string;
  notes?: string;
  createdAt: string;
}

export interface StudentSongProgress {
  id: string;
  songId: string;
  startedAt: string; // YYYY-MM-DD (data de início no horário local)
  status: 'active' | 'completed';
  completedAt?: string; // YYYY-MM-DD
  performance?: SongPerformance;
  guitarRole?: GuitarRole;
  customKey?: string;
  customCapo?: number | null;
}

export type LessonAttendance = 'present' | 'missed' | 'no_class';

export type LessonCanceledBy = 'teacher' | 'student';

export type MakeupEligibility = 'eligible' | 'ineligible';

export type MakeupReason = 'Aviso 24h' | 'Doença' | 'Outro';

export interface LessonRecord {
  id: string;
  date: string; // YYYY-MM-DD (horário local)
  time?: string; // HH:MM (horário da aula quando diferente/reposição)
  attendance?: LessonAttendance;
  canceledBy?: LessonCanceledBy;
  songIds: string[];
  notes: string;
  nextLessonSongIds: string[];
  nextLessonToLearn: string[];
  nextLessonNotes: string;
  contentPending?: boolean;
  makeupEligibility?: MakeupEligibility;
  makeupReason?: MakeupReason;
  makeupCompletedDate?: string; // YYYY-MM-DD
  makeupCompletedTime?: string; // HH:MM
  isMakeupForDate?: string; // YYYY-MM-DD
  paymentStatus?: 'paid' | 'pending';
  paidAt?: string; // YYYY-MM-DD
  amountPaid?: number;
  paymentMethod?: PaymentMethod;
  paymentNote?: string;
}

export interface Student {
  id: string;
  name: string;
  whatsapp?: string;
  birthDate?: string; // YYYY-MM-DD (horário local)
  age: number | '';
  startedMonth?: string; // YYYY-MM (mês e ano que iniciou com o professor)
  lessonType: InstrumentType;
  lessonTypes: InstrumentType[];
  dayOfWeek: DayOfWeek;
  time: string; // HH:MM
  durationMinutes: number;
  workingSongIds: string[];
  songProgress: StudentSongProgress[];
  lessonNotes: string;
  nextLessonSongIds: string[];
  nextLessonSongRoles?: Record<string, GuitarRole>;
  nextLessonToLearn: string[];
  nextLessonNotes: string;
  nextLessonNothingNew: boolean;
  futureSongIds: string[];
  futureSongsCustom: string[];
  futurePlaylistUrl?: string;
  history: LessonRecord[];
  billing?: StudentBilling;
  paymentRecords?: Record<string, StudentPaymentRecord>;
  createdAt: string;
  updatedAt: string;
}

export interface AppData {
  students: Student[];
  songs: Song[];
  customRhythms: string[];
  paymentDefaults: PaymentDefaults;
  paymentPin?: string;
  noClassDates?: string[];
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
