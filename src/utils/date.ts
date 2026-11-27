import type {
  DayOfWeek,
  GuitarRole,
  InstrumentType,
  Song,
  SongInstrument,
  SongLevel,
  SongPerformance,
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
  { value: 7, label: '7 ou mais' },
];

export const SONG_PERFORMANCE_LEVELS: SongPerformance[] = [
  'Em desenvolvimento',
  'Satisfatória',
  'Excelente',
];

export const GUITAR_ROLES: GuitarRole[] = ['Base', 'Solo'];

export const DURATION_OPTIONS = [30, 40];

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

export function getTodayWeekdayBR(): DayOfWeek {
  const map: Record<number, DayOfWeek> = {
    0: 'Domingo',
    1: 'Segunda-feira',
    2: 'Terça-feira',
    3: 'Quarta-feira',
    4: 'Quinta-feira',
    5: 'Sexta-feira',
    6: 'Sábado',
  };
  return map[new Date().getDay()] ?? 'Segunda-feira';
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
  if (chordCount >= 7) return '7 ou mais acordes';
  return `${chordCount} acordes`;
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
