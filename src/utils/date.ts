import type { DayOfWeek, InstrumentType, Song } from '../types';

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

export const DEFAULT_RHYTHMS: string[] = [
  'Pop Rock',
  'Balada',
  'MPB',
  'Rock',
  'Sertanejo',
  'Reggae',
  'Bossa Nova',
  'Blues',
  'Gospel',
  'Infantil',
];

export const DURATION_OPTIONS = [30, 40, 50, 60];

export function getTodayLocalISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
