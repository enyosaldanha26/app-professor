import type {
  DayOfWeek,
  FamilyRelation,
  GuitarRole,
  InstrumentType,
  MakeupReason,
  PaymentCondition,
  PaymentDefaults,
  PaymentMethod,
  PaymentPlan,
  Song,
  SongInstrument,
  SongLevel,
  SongPerformance,
  Student,
} from '../types';

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
];

export const INSTRUMENT_TYPES: InstrumentType[] = [
  'Violão',
  'Guitarra',
  'Musicalização',
];

export const SONG_INSTRUMENTS: SongInstrument[] = ['Violão', 'Guitarra'];

export const SONG_LEVELS: SongLevel[] = ['Fácil', 'Intermediária', 'Difícil'];

export const STRUMMING_PATTERNS: string[] = [
  'Pop rock',
  'Circular',
  'Mesclado',
  'Tá__ Ta Ta Ti',
  'Outros',
];

export const CHORD_COUNT_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5' },
  { value: 6, label: '6' },
  { value: 7, label: '7' },
  { value: 8, label: '8' },
  { value: 9, label: '9 ou mais' },
];

export const SONG_PERFORMANCE_LEVELS: SongPerformance[] = [
  'Em desenvolvimento',
  'Satisfatória',
  'Excelente',
];

export const GUITAR_ROLES: GuitarRole[] = ['Base', 'Riff', 'Solo'];

export const MUSICAL_KEYS: string[] = [
  'C',
  'Cm',
  'C#',
  'C#m',
  'D',
  'Dm',
  'Eb',
  'Ebm',
  'E',
  'Em',
  'F',
  'Fm',
  'F#',
  'F#m',
  'G',
  'Gm',
  'Ab',
  'Abm',
  'A',
  'Am',
  'Bb',
  'Bbm',
  'B',
  'Bm',
];

export const CAPO_OPTIONS: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const MAKEUP_REASONS: MakeupReason[] = ['Aviso 24h', 'Doença'];

export const DURATION_OPTIONS = [30, 40];

export const PAYMENT_PLANS: PaymentPlan[] = [
  'Pacote Semestral',
  'Pacote Mensal',
  'Aula Individual',
];

export const PLAN_SHORT_LABELS: Array<{ value: PaymentPlan; label: string }> = [
  { value: 'Pacote Semestral', label: 'Semestral' },
  { value: 'Pacote Mensal', label: 'Mensal' },
  { value: 'Aula Individual', label: 'Por aula' },
];

export const PAYMENT_CONDITIONS: PaymentCondition[] = [
  'À vista',
  '6x',
  'Meses restantes',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'PIX',
  'Dinheiro',
  'Cartão',
  'Transferência',
];

export const FAMILY_RELATIONS: FamilyRelation[] = [
  'Individual',
  'Irmãos',
  'Mãe e filho(a)',
  'Pai e filho(a)',
];

export const DEFAULT_PAYMENT_VALUES: PaymentDefaults = {
  packageTotal30Min: 1100,
  packageTotal40Min: 1400,
  lesson30Min: 55,
  lesson40Min: 70,
  packageLessonCount: 20,
  siblingDiscountPercent: 0,
};

export const MONTH_NAMES_PT: string[] = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const MONTH_SHORT_PT: string[] = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function getTodayLocalISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalISODate(isoDate: string): Date | null {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function calculateAgeFromBirthDate(birthDateISO?: string): number | '' {
  if (!birthDateISO) return '';
  const birth = parseLocalISODate(birthDateISO);
  if (!birth) return '';
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  if (age < 0 || age > 120) return '';
  return age;
}

export function getStudentAge(
  student: Pick<Student, 'birthDate' | 'age'>,
): number | '' {
  const computed = calculateAgeFromBirthDate(student.birthDate);
  if (computed !== '') return computed;
  return student.age;
}

export function isLessonPresent(
  rec: Pick<{ attendance?: 'present' | 'missed' | 'no_class' }, 'attendance'>,
): boolean {
  return rec.attendance !== 'missed' && rec.attendance !== 'no_class';
}

export function formatTimeWithTeacher(startedMonth?: string): string {
  if (!startedMonth || !/^\d{4}-\d{2}$/.test(startedMonth)) return '';
  const [startY, startM] = startedMonth.split('-').map(Number);
  if (!startY || !startM || startM < 1 || startM > 12) return '';

  const now = new Date();
  const totalMonths =
    (now.getFullYear() - startY) * 12 + (now.getMonth() + 1 - startM);

  if (totalMonths < 0) return 'Inicia em breve';
  if (totalMonths === 0) return 'Iniciou este mês';

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  if (years === 0) {
    return months === 1 ? '1 mês' : `${months} meses`;
  }
  if (months === 0) {
    return years === 1 ? '1 ano' : `${years} anos`;
  }
  const yearsText = years === 1 ? '1 ano' : `${years} anos`;
  const monthsText = months === 1 ? '1 mês' : `${months} meses`;
  return `${yearsText} e ${monthsText}`;
}

export function getWeeksBetween(startISO: string, endISO?: string): number {
  const start = parseLocalISODate(startISO);
  const end = endISO ? parseLocalISODate(endISO) : parseLocalISODate(getTodayLocalISO());
  if (!start || !end) return 0;
  const diffMs = end.getTime() - start.getTime();
  const diffDays = Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
  return Math.floor(diffDays / 7);
}

export function formatWeeksLabel(startISO: string, endISO?: string): string {
  const weeks = getWeeksBetween(startISO, endISO);
  if (weeks === 0) return 'menos de 1 semana';
  if (weeks === 1) return '1 semana';
  return `${weeks} semanas`;
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDayMonthBR(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

const WEEKDAY_MAP: Record<number, DayOfWeek> = {
  0: 'Domingo',
  1: 'Segunda-feira',
  2: 'Terça-feira',
  3: 'Quarta-feira',
  4: 'Quinta-feira',
  5: 'Sexta-feira',
  6: 'Sábado',
};

export function getTodayWeekdayBR(): DayOfWeek {
  return WEEKDAY_MAP[new Date().getDay()] ?? 'Segunda-feira';
}

export function getWeekdayFromISODate(isoDate: string): DayOfWeek {
  const parsed = parseLocalISODate(isoDate);
  if (!parsed) return getTodayWeekdayBR();
  return WEEKDAY_MAP[parsed.getDay()] ?? 'Segunda-feira';
}

export interface CalendarGridCell {
  dateISO: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function getCalendarMonthGrid(monthKey: string): CalendarGridCell[] {
  const [rawY, rawM] = monthKey.split('-').map(Number);
  const valid = Boolean(rawY && rawM && rawM >= 1 && rawM <= 12);
  const [y, m] = valid
    ? [rawY, rawM]
    : getCurrentMonthKey().split('-').map(Number);

  const firstOfMonth = new Date(y, m - 1, 1);
  const startDow = firstOfMonth.getDay(); // 0 = Domingo .. 6 = Sábado
  const daysInMonth = new Date(y, m, 0).getDate();
  const totalCells = Math.ceil((startDow + daysInMonth) / 7) * 7;

  const cells: CalendarGridCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const d = new Date(y, m - 1, 1 - startDow + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    cells.push({
      dateISO: `${yyyy}-${mm}-${dd}`,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getFullYear() === y && d.getMonth() === m - 1,
    });
  }
  return cells;
}

export function formatTimeBR(time: string): string {
  if (!time) return '';
  const [hours, minutes] = time.split(':');
  if (!hours || !minutes) return time;
  return `${hours}h${minutes}`;
}

export function formatSongLabel(song: Pick<Song, 'title' | 'artist'>): string {
  const title = song.title.trim();
  const artist = song.artist.trim();
  return artist ? `${title} - ${artist}` : title;
}

export function formatChordCountLabel(chordCount?: number | null): string {
  if (typeof chordCount !== 'number' || Number.isNaN(chordCount) || chordCount < 2) {
    return '';
  }
  if (chordCount >= 9) return '9 ou mais acordes';
  return `${chordCount} acordes`;
}

export function formatCurrencyBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safe);
}

export function calculatePricePerLesson(
  totalAmount: number,
  lessonCount: number,
): number {
  const safeTotal = Number.isFinite(totalAmount) ? Math.max(0, totalAmount) : 0;
  const safeCount =
    Number.isFinite(lessonCount) && lessonCount >= 1
      ? Math.round(lessonCount)
      : 1;
  return Math.round((safeTotal / safeCount) * 100) / 100;
}

export function calculateDiscountedAmount(
  baseAmount: number,
  discountPercent: number,
): number {
  const safeBase = Number.isFinite(baseAmount) ? Math.max(0, baseAmount) : 0;
  const safePct = Number.isFinite(discountPercent)
    ? Math.max(0, Math.min(100, discountPercent))
    : 0;
  return Math.round(safeBase * (1 - safePct / 100) * 100) / 100;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return getCurrentMonthKey();
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabelBR(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return monthKey;
  return `${MONTH_NAMES_PT[m - 1]} de ${y}`;
}

export function formatShortMonthPT(monthKey: string): string {
  const [, m] = monthKey.split('-').map(Number);
  if (!m || m < 1 || m > 12) return monthKey;
  return MONTH_SHORT_PT[m - 1];
}

export interface SemesterInfo {
  id: string;
  semesterNumber: 1 | 2;
  shortLabel: string;
  fullLabel: string;
  months: string[];
  prevSemesterMonthKey: string;
  nextSemesterMonthKey: string;
}

export function getSemesterInfo(monthKey: string): SemesterInfo {
  const [rawY, rawM] = monthKey.split('-').map(Number);
  const valid = Boolean(rawY && rawM && rawM >= 1 && rawM <= 12);
  const [y, m] = valid
    ? [rawY, rawM]
    : getCurrentMonthKey().split('-').map(Number);

  if (m >= 2 && m <= 7) {
    return {
      id: `${y}_S1`,
      semesterNumber: 1,
      shortLabel: `Fev – Jul ${y}`,
      fullLabel: `1º Semestre (Fev – Jul ${y})`,
      months: ['02', '03', '04', '05', '06', '07'].map((mm) => `${y}-${mm}`),
      prevSemesterMonthKey: `${y - 1}-08`,
      nextSemesterMonthKey: `${y}-08`,
    };
  }

  const startYear = m === 1 ? y - 1 : y;
  const endYear = startYear + 1;
  return {
    id: `${startYear}_S2`,
    semesterNumber: 2,
    shortLabel: `Ago ${startYear} – Jan ${endYear}`,
    fullLabel: `2º Semestre (Ago ${startYear} – Jan ${endYear})`,
    months: [
      `${startYear}-08`,
      `${startYear}-09`,
      `${startYear}-10`,
      `${startYear}-11`,
      `${startYear}-12`,
      `${endYear}-01`,
    ],
    prevSemesterMonthKey: `${startYear}-02`,
    nextSemesterMonthKey: `${endYear}-02`,
  };
}

export function getRemainingMonthsInSemester(monthKey: string): number {
  const info = getSemesterInfo(monthKey);
  const idx = info.months.indexOf(monthKey);
  return idx >= 0 ? info.months.length - idx : 6;
}

export function computePlanPricing(
  durationMinutes: number,
  plan: PaymentPlan,
  defaults: PaymentDefaults,
  packageLessons?: number,
  condition?: PaymentCondition,
  remainingMonths?: number,
): {
  unitPrice: number;
  lessons: number;
  packageTotalAmount: number;
  installments: number;
  baseAmount: number;
} {
  const defaultLessons =
    typeof defaults.packageLessonCount === 'number' &&
    Number.isFinite(defaults.packageLessonCount) &&
    defaults.packageLessonCount > 0
      ? Math.round(defaults.packageLessonCount)
      : 20;
  const rawDefaultTotal =
    durationMinutes === 30
      ? defaults.packageTotal30Min
      : defaults.packageTotal40Min;
  const fallbackUnit =
    durationMinutes === 30 ? defaults.lesson30Min : defaults.lesson40Min;
  const defaultPackageTotal =
    typeof rawDefaultTotal === 'number' && Number.isFinite(rawDefaultTotal)
      ? rawDefaultTotal
      : Math.round(fallbackUnit * defaultLessons * 100) / 100;
  const unitPrice = calculatePricePerLesson(defaultPackageTotal, defaultLessons);

  if (plan === 'Pacote Semestral') {
    const lessons =
      typeof packageLessons === 'number' &&
      Number.isFinite(packageLessons) &&
      packageLessons > 0
        ? Math.round(packageLessons)
        : defaultLessons;
    const packageTotalAmount =
      lessons === defaultLessons
        ? defaultPackageTotal
        : Math.round(unitPrice * lessons * 100) / 100;
    const installments =
      condition === 'À vista'
        ? 1
        : condition === 'Meses restantes'
          ? Math.max(1, Math.min(12, Math.round(remainingMonths || 4)))
          : 6;
    const baseAmount =
      Math.round((packageTotalAmount / installments) * 100) / 100;
    return {
      unitPrice,
      lessons,
      packageTotalAmount,
      installments,
      baseAmount,
    };
  }

  if (plan === 'Pacote Mensal') {
    const lessons =
      typeof packageLessons === 'number' &&
      Number.isFinite(packageLessons) &&
      packageLessons > 0
        ? Math.round(packageLessons)
        : 4;
    const packageTotalAmount = Math.round(unitPrice * lessons * 100) / 100;
    return {
      unitPrice,
      lessons,
      packageTotalAmount,
      installments: 1,
      baseAmount: packageTotalAmount,
    };
  }

  return {
    unitPrice,
    lessons: 1,
    packageTotalAmount: unitPrice,
    installments: 1,
    baseAmount: unitPrice,
  };
}

export function isPaymentOverdue(
  monthKey: string,
  dueDay: number | undefined,
  isPaid: boolean,
): boolean {
  if (isPaid || typeof dueDay !== 'number' || Number.isNaN(dueDay) || dueDay < 1) {
    return false;
  }
  const currentKey = getCurrentMonthKey();
  if (monthKey < currentKey) return true;
  if (monthKey > currentKey) return false;
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return false;
  const lastDay = new Date(y, m, 0).getDate();
  const effectiveDueDay = Math.min(dueDay, lastDay);
  return new Date().getDate() > effectiveDueDay;
}

export function getSongLevelStyles(level: SongLevel): string {
  switch (level) {
    case 'Fácil':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Intermediária':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Difícil':
      return 'bg-rose-100 text-rose-800 border-rose-200';
  }
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getInstrumentStyles(type: InstrumentType): {
  badge: string;
  dot: string;
  border: string;
} {
  switch (type) {
    case 'Violão':
      return {
        badge: 'bg-amber-100 text-amber-800 border-amber-200',
        dot: 'bg-amber-500',
        border: 'border-l-amber-500',
      };
    case 'Guitarra':
      return {
        badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        dot: 'bg-indigo-500',
        border: 'border-l-indigo-500',
      };
    case 'Musicalização':
      return {
        badge: 'bg-teal-100 text-teal-800 border-teal-200',
        dot: 'bg-teal-500',
        border: 'border-l-teal-500',
      };
  }
}

export function getPerformanceStyles(performance: SongPerformance): {
  badge: string;
  activeButton: string;
} {
  switch (performance) {
    case 'Em desenvolvimento':
      return {
        badge: 'bg-amber-100 text-amber-900 border-amber-200',
        activeButton: 'bg-amber-600 text-white border-amber-600',
      };
    case 'Satisfatória':
      return {
        badge: 'bg-sky-100 text-sky-900 border-sky-200',
        activeButton: 'bg-sky-600 text-white border-sky-600',
      };
    case 'Excelente':
      return {
        badge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
        activeButton: 'bg-emerald-600 text-white border-emerald-600',
      };
  }
}

export function normalizeExternalUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getPlaylistPlatformLabel(url?: string): {
  label: string;
  isSpotify: boolean;
} {
  const normalized = normalizeExternalUrl(url).toLowerCase();
  if (!normalized) {
    return { label: 'Abrir playlist', isSpotify: false };
  }
  if (normalized.includes('spotify.com') || normalized.includes('spotify.link')) {
    return { label: 'Abrir playlist no Spotify', isSpotify: true };
  }
  if (normalized.includes('music.youtube.com')) {
    return { label: 'Abrir no YouTube Music', isSpotify: false };
  }
  if (normalized.includes('youtube.com') || normalized.includes('youtu.be')) {
    return { label: 'Abrir playlist no YouTube', isSpotify: false };
  }
  if (normalized.includes('music.apple.com')) {
    return { label: 'Abrir no Apple Music', isSpotify: false };
  }
  if (normalized.includes('deezer.com')) {
    return { label: 'Abrir no Deezer', isSpotify: false };
  }
  return { label: 'Abrir playlist', isSpotify: false };
}

export function formatCapoLabel(capo?: number | null): string {
  if (typeof capo !== 'number' || Number.isNaN(capo) || capo < 1 || capo > 12) {
    return '';
  }
  return `Capo ${Math.round(capo)}ª`;
}

export function formatPhoneDisplay(phone?: string): string {
  return (phone || '').trim();
}

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }
  const encodedText = encodeURIComponent(message);
  if (digits.length >= 12) {
    return `https://wa.me/${digits}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

export interface PackageLessonProgress {
  plan: PaymentPlan;
  givenCount: number;
  ineligibleMissedCount: number;
  pendingMakeupCount: number;
  consumedCount: number;
  targetLessons: number | null;
  periodLabel: string;
}

export function getPackageLessonProgress(
  student: Pick<Student, 'history' | 'billing'>,
  monthKey: string,
  defaultPackageLessons = 20,
): PackageLessonProgress {
  const plan: PaymentPlan = student.billing?.plan || 'Pacote Semestral';
  const history = student.history || [];

  let scopedRecords = history;
  let targetLessons: number | null = null;
  let periodLabel = 'no mês';

  if (plan === 'Pacote Semestral') {
    const semMonths = new Set(getSemesterInfo(monthKey).months);
    scopedRecords = history.filter((rec) => semMonths.has(rec.date.slice(0, 7)));
    targetLessons =
      typeof student.billing?.packageLessons === 'number' &&
      student.billing.packageLessons > 0
        ? Math.round(student.billing.packageLessons)
        : defaultPackageLessons || 20;
    periodLabel = 'no semestre';
  } else if (plan === 'Pacote Mensal') {
    scopedRecords = history.filter((rec) => rec.date.startsWith(`${monthKey}-`));
    targetLessons =
      typeof student.billing?.packageLessons === 'number' &&
      student.billing.packageLessons > 0
        ? Math.round(student.billing.packageLessons)
        : 4;
    periodLabel = 'no mês';
  } else {
    scopedRecords = history.filter((rec) => rec.date.startsWith(`${monthKey}-`));
    targetLessons = null;
    periodLabel = 'no mês';
  }

  let givenCount = 0;
  let ineligibleMissedCount = 0;
  let pendingMakeupCount = 0;

  for (const rec of scopedRecords) {
    if (isLessonPresent(rec)) {
      givenCount += 1;
    } else if (rec.attendance === 'missed') {
      if (rec.makeupEligibility === 'ineligible') {
        ineligibleMissedCount += 1;
      } else if (
        rec.makeupEligibility === 'eligible' &&
        !rec.makeupCompletedDate
      ) {
        pendingMakeupCount += 1;
      }
    }
  }

  return {
    plan,
    givenCount,
    ineligibleMissedCount,
    pendingMakeupCount,
    consumedCount: givenCount + ineligibleMissedCount,
    targetLessons,
    periodLabel,
  };
}

export interface UpcomingBirthday {
  student: Student;
  daysUntil: number;
  turningAge: number;
  dayMonthBR: string;
}

export function getUpcomingBirthdays(
  students: Student[],
  daysAhead = 7,
): UpcomingBirthday[] {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const list: UpcomingBirthday[] = [];

  for (const student of students) {
    if (!student.birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(student.birthDate)) {
      continue;
    }
    const [by, bm, bd] = student.birthDate.split('-').map(Number);
    if (!by || !bm || !bd || bm < 1 || bm > 12 || bd < 1 || bd > 31) continue;

    let candidateYear = now.getFullYear();
    const makeCandidate = (y: number) => {
      const d = new Date(y, bm - 1, bd);
      return d.getMonth() !== bm - 1 ? new Date(y, bm, 0) : d;
    };

    let candidate = makeCandidate(candidateYear);
    let diffDays = Math.round(
      (candidate.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24),
    );
    if (diffDays < 0) {
      candidateYear += 1;
      candidate = makeCandidate(candidateYear);
      diffDays = Math.round(
        (candidate.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24),
      );
    }

    if (diffDays >= 0 && diffDays <= daysAhead) {
      list.push({
        student,
        daysUntil: diffDays,
        turningAge: Math.max(0, candidateYear - by),
        dayMonthBR: `${String(bd).padStart(2, '0')}/${String(bm).padStart(2, '0')}`,
      });
    }
  }

  list.sort(
    (a, b) => a.daysUntil - b.daysUntil || a.student.name.localeCompare(b.student.name),
  );
  return list;
}

export function expandDateRangeISO(
  startISO: string,
  endISO: string,
  maxDays = 60,
): string[] {
  const s = parseLocalISODate(startISO);
  const e = parseLocalISODate(endISO);
  if (!s || !e) return [];

  const from = s.getTime() <= e.getTime() ? s : e;
  const to = s.getTime() <= e.getTime() ? e : s;
  const totalDays =
    Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const count = Math.min(Math.max(1, totalDays), maxDays);

  const dates: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    dates.push(`${yyyy}-${mm}-${dd}`);
  }
  return dates;
}
