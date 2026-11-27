import type { AppData, Song, Student } from '../types';
import { DEFAULT_PAYMENT_VALUES, getTodayLocalISO } from '../utils/date';

export function getSampleData(): AppData {
  const now = new Date().toISOString();
  const today = getTodayLocalISO();

  const songs: Song[] = [
    {
      id: 'song_sample_1',
      instruments: ['Violão', 'Guitarra'],
      title: 'Te Ver',
      artist: 'Skank',
      level: 'Fácil',
      chordCount: 4,
      chords: 'G, D, Em, C',
      strumming: 'Pop rock',
      hasBarre: false,
      notes: 'Boa para trabalhar troca de acordes e levada constante.',
      createdAt: now,
    },
    {
      id: 'song_sample_2',
      instruments: ['Violão', 'Guitarra'],
      title: 'Tempo Perdido',
      artist: 'Legião Urbana',
      level: 'Intermediária',
      chordCount: 4,
      chords: 'C, Am, Bm, Em',
      strumming: 'Pop rock',
      hasBarre: true,
      notes: 'Atenção na pestana do Bm ou adaptação simplificada.',
      createdAt: now,
    },
    {
      id: 'song_sample_3',
      instruments: ['Violão'],
      title: 'Asa Branca',
      artist: 'Luiz Gonzaga',
      level: 'Fácil',
      chordCount: 3,
      chords: 'G, C, D7',
      strumming: 'Circular',
      hasBarre: false,
      notes: 'Ótima para iniciantes praticarem mudança entre 3 acordes.',
      createdAt: now,
    },
  ];

  const students: Student[] = [
    {
      id: 'student_sample_1',
      name: 'Lucas Almeida',
      age: 14,
      lessonType: 'Violão',
      lessonTypes: ['Violão', 'Guitarra'],
      dayOfWeek: 'Quarta-feira',
      time: '15:30',
      durationMinutes: 40,
      workingSongIds: ['song_sample_1'],
      songProgress: [
        {
          id: 'prog_sample_1',
          songId: 'song_sample_1',
          startedAt: today,
          status: 'active',
          guitarRole: 'Base',
        },
      ],
      lessonNotes: 'Praticando batida de Pop Rock e passagem de G para Em sem pausar a mão direita.',
      nextLessonSongIds: ['song_sample_2'],
      nextLessonSongRoles: {},
      nextLessonToLearn: ['Anna Júlia - Los Hermanos'],
      nextLessonNotes: 'Trazer cifra simplificada e metrônomo em 85 BPM.',
      nextLessonNothingNew: false,
      history: [],
      billing: {
        plan: 'Pacote Mensal',
        baseAmount: DEFAULT_PAYMENT_VALUES['Pacote Mensal'],
        discountPercent: 0,
        finalAmount: DEFAULT_PAYMENT_VALUES['Pacote Mensal'],
        dueDay: 10,
        guardianName: 'Carla Almeida',
        familyRelation: 'Individual',
      },
      paymentRecords: {},
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'student_sample_2',
      name: 'Sofia Martins',
      age: 8,
      lessonType: 'Musicalização',
      lessonTypes: ['Musicalização'],
      dayOfWeek: 'Quinta-feira',
      time: '14:00',
      durationMinutes: 30,
      workingSongIds: ['song_sample_3'],
      songProgress: [
        {
          id: 'prog_sample_2',
          songId: 'song_sample_3',
          startedAt: today,
          status: 'active',
        },
      ],
      lessonNotes: 'Percepção rítmica com palmas e notas na escala de Dó.',
      nextLessonSongIds: [],
      nextLessonSongRoles: {},
      nextLessonToLearn: ['Brilha Brilha Estrelinha'],
      nextLessonNotes: 'Levar chocalho e jogo de memória das notas.',
      nextLessonNothingNew: false,
      history: [],
      billing: {
        plan: 'Pacote Semestral',
        baseAmount: DEFAULT_PAYMENT_VALUES['Pacote Semestral'],
        discountPercent: 10,
        finalAmount: 162,
        dueDay: 10,
        guardianName: 'Fernanda Martins',
        familyRelation: 'Mãe e filho(a)',
      },
      paymentRecords: {},
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    students,
    songs,
    customRhythms: [],
    paymentDefaults: { ...DEFAULT_PAYMENT_VALUES },
    updatedAt: now,
  };
}
