import type { AppData, Song, Student } from '../types';
import { getTodayLocalISO } from '../utils/date';

export function getSampleData(): AppData {
  const now = new Date().toISOString();
  const today = getTodayLocalISO();

  const songs: Song[] = [
    {
      id: 'song_sample_1',
      title: 'Te Ver',
      artist: 'Skank',
      rhythm: 'Pop Rock',
      chordCount: 4,
      chords: 'G, D, Em, C',
      notes: 'Batida pop rock constante; boa para trabalhar troca de acordes.',
      createdAt: now,
    },
    {
      id: 'song_sample_2',
      title: 'Tempo Perdido',
      artist: 'Legião Urbana',
      rhythm: 'Pop Rock',
      chordCount: 4,
      chords: 'C, Am, Bm, Em',
      notes: 'Atenção na pestana opcional do Bm ou adaptação simplificada.',
      createdAt: now,
    },
    {
      id: 'song_sample_3',
      title: 'Asa Branca',
      artist: 'Luiz Gonzaga',
      rhythm: 'Balada',
      chordCount: 3,
      chords: 'G, C, D7',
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
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    students,
    songs,
    customRhythms: [],
    updatedAt: now,
  };
}
