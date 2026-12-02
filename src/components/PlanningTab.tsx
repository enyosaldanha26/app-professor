import { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  ListMusic,
  Music,
  Sparkles,
} from 'lucide-react';
import type { DayOfWeek, Song, Student } from '../types';
import {
  DAYS_OF_WEEK,
  formatChordCountLabel,
  formatSongLabel,
  formatTimeBR,
  getInstrumentStyles,
  getTodayWeekdayBR,
  isLessonPresent,
} from '../utils/date';

interface PlanningTabProps {
  students: Student[];
  songs: Song[];
  onSelectStudent: (studentId: string) => void;
  onNotify: (message: string) => void;
}

type PlanningFilter = 'all' | 'toBring' | 'today' | 'empty';

interface ResolvedPlanningStudent {
  student: Student;
  toLearn: string[];
  librarySongs: Song[];
  notes: string;
  nothingNew: boolean;
  hasContentPendingLesson: boolean;
  hasItemsToBring: boolean;
}

export function PlanningTab({
  students,
  songs,
  onSelectStudent,
  onNotify,
}: PlanningTabProps) {
  const [filter, setFilter] = useState<PlanningFilter>('all');
  const todayWeekday = getTodayWeekdayBR();
  const songMap = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);

  const resolvedStudents = useMemo<ResolvedPlanningStudent[]>(() => {
    return students.map((student) => {
      const toLearn = student.nextLessonToLearn || [];
      const librarySongs = (student.nextLessonSongIds || [])
        .map((id) => songMap.get(id))
        .filter((s): s is Song => Boolean(s));
      const notes = (student.nextLessonNotes || '').trim();
      const nothingNew = Boolean(student.nextLessonNothingNew);
      const hasContentPendingLesson = (student.history || []).some(
        (rec) => isLessonPresent(rec) && rec.contentPending,
      );
      const hasItemsToBring =
        !nothingNew &&
        (toLearn.length > 0 || librarySongs.length > 0 || notes.length > 0);

      return {
        student,
        toLearn,
        librarySongs,
        notes,
        nothingNew,
        hasContentPendingLesson,
        hasItemsToBring,
      };
    });
  }, [students, songMap]);

  const stats = useMemo(() => {
    let studentsToPrepare = 0;
    let totalSongsToLearn = 0;
    for (const item of resolvedStudents) {
      if (item.hasItemsToBring) studentsToPrepare += 1;
      if (!item.nothingNew) {
        totalSongsToLearn += item.toLearn.length + item.librarySongs.length;
      }
    }
    return {
      studentsToPrepare,
      totalSongsToLearn,
      totalStudents: resolvedStudents.length,
    };
  }, [resolvedStudents]);

  const filteredStudents = useMemo(() => {
    return resolvedStudents.filter((item) => {
      if (filter === 'toBring') return item.hasItemsToBring;
      if (filter === 'today') return item.student.dayOfWeek === todayWeekday;
      if (filter === 'empty') return !item.hasItemsToBring && !item.nothingNew;
      return true;
    });
  }, [resolvedStudents, filter, todayWeekday]);

  const groupedByDay = useMemo(() => {
    const map = new Map<DayOfWeek, ResolvedPlanningStudent[]>();
    for (const day of DAYS_OF_WEEK) {
      map.set(day, []);
    }
    for (const item of filteredStudents) {
      const list = map.get(item.student.dayOfWeek) || [];
      list.push(item);
      map.set(item.student.dayOfWeek, list);
    }
    for (const day of DAYS_OF_WEEK) {
      const list = map.get(day) || [];
      list.sort((a, b) => a.student.time.localeCompare(b.student.time));
    }
    return map;
  }, [filteredStudents]);

  const visibleDays = useMemo(() => {
    if (filter === 'today') return [todayWeekday];
    return DAYS_OF_WEEK.filter((day) => (groupedByDay.get(day) || []).length > 0);
  }, [filter, todayWeekday, groupedByDay]);

  const handleCopyWeeklyChecklist = async () => {
    const lines: string[] = ['Planejamento da semana (Gestor de Aulas)', ''];
    for (const day of DAYS_OF_WEEK) {
      const dayItems = (groupedByDay.get(day) || []).filter(
        (item) => item.hasItemsToBring || item.nothingNew,
      );
      if (dayItems.length === 0) continue;
      lines.push(`* ${day}:`);
      for (const item of dayItems) {
        const parts: string[] = [];
        if (item.nothingNew) {
          parts.push('Não trazer nada novo');
        } else {
          if (item.toLearn.length > 0) {
            parts.push(`Tirar: ${item.toLearn.join(', ')}`);
          }
          if (item.librarySongs.length > 0) {
            parts.push(
              `Repertório: ${item.librarySongs
                .map((s) => {
                  const role = item.student.nextLessonSongRoles?.[s.id];
                  return role ? `${formatSongLabel(s)} (${role})` : formatSongLabel(s);
                })
                .join(', ')}`,
            );
          }
          if (item.notes) {
            parts.push(`Obs.: ${item.notes}`);
          }
        }
        lines.push(
          `  - ${item.student.name} (${formatTimeBR(item.student.time)}): ${parts.join(' | ')}`,
        );
      }
      lines.push('');
    }

    const text = lines.join('\n').trim();
    if (lines.length <= 2) {
      onNotify('Nenhum item anotado para copiar no planejamento.');
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    onNotify('Lista de planejamento copiada!');
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Planejamento
          </h1>
          <p className="text-sm text-stone-500">
            O que tirar, preparar e levar para as aulas da semana
          </p>
        </div>

        {students.length > 0 && (
          <button
            type="button"
            onClick={() => void handleCopyWeeklyChecklist()}
            className="min-h-[40px] rounded-2xl border border-stone-200 bg-white hover:bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Copy className="w-4 h-4 text-amber-600" />
            <span>Copiar lista</span>
          </button>
        )}
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-2xl bg-white border border-stone-200/80 p-2.5 sm:p-3.5 shadow-2xs">
          <p className="text-[10px] sm:text-xs font-semibold text-stone-500">
            Para preparar
          </p>
          <p className="text-lg sm:text-2xl font-extrabold text-stone-900 mt-0.5">
            {stats.studentsToPrepare}
          </p>
        </div>
        <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/80 p-2.5 sm:p-3.5 shadow-2xs">
          <p className="text-[10px] sm:text-xs font-semibold text-indigo-700">
            Músicas / itens
          </p>
          <p className="text-lg sm:text-2xl font-extrabold text-indigo-900 mt-0.5">
            {stats.totalSongsToLearn}
          </p>
        </div>
        <div className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-2.5 sm:p-3.5 shadow-2xs">
          <p className="text-[10px] sm:text-xs font-semibold text-amber-800">
            Total alunos
          </p>
          <p className="text-lg sm:text-2xl font-extrabold text-amber-900 mt-0.5">
            {stats.totalStudents}
          </p>
        </div>
      </div>

      {/* Filtros */}
      {students.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-3 shadow-2xs">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                ['all', 'Semana toda'],
                ['toBring', 'Só o que levar'],
                ['today', `Hoje (${todayWeekday.split('-')[0]})`],
                ['empty', 'Sem planejamento'],
              ] as Array<[PlanningFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                  filter === key
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Lista por dia da semana */}
      {students.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <ClipboardList className="w-6 h-6" />
          </div>
          <p className="font-bold text-stone-900">Nenhum aluno cadastrado ainda</p>
          <p className="text-sm text-stone-500">
            Cadastre seus alunos e preencha a seção <strong>Próxima aula</strong> para ver aqui tudo o que precisa levar na semana.
          </p>
        </div>
      ) : visibleDays.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-3">
          <p className="text-sm font-medium text-stone-700">
            Nenhum item encontrado com esse filtro.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold px-4 py-2 cursor-pointer"
          >
            Mostrar semana toda
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleDays.map((day) => {
            const dayItems = groupedByDay.get(day) || [];
            const isToday = day === todayWeekday;

            return (
              <section
                key={day}
                className={`rounded-3xl border overflow-hidden shadow-2xs ${
                  isToday
                    ? 'bg-amber-50/40 border-amber-300'
                    : 'bg-white border-stone-200/80'
                }`}
              >
                <div
                  className={`px-4 py-3 border-b flex items-center justify-between ${
                    isToday
                      ? 'bg-amber-100/70 border-amber-200'
                      : 'bg-stone-50/80 border-stone-200/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-stone-900">{day}</span>
                    {isToday && (
                      <span className="rounded-full bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 uppercase">
                        Hoje
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-stone-500">
                    {dayItems.length} {dayItems.length === 1 ? 'aluno' : 'alunos'}
                  </span>
                </div>

                {dayItems.length === 0 ? (
                  <div className="p-4 text-center text-xs text-stone-500">
                    Nenhuma aula para mostrar hoje.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {dayItems.map((item) => {
                      const { student } = item;
                      return (
                        <button
                          key={student.id}
                          type="button"
                          onClick={() => onSelectStudent(student.id)}
                          className="w-full text-left p-4 hover:bg-amber-50/40 transition space-y-2.5 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-extrabold text-base text-stone-900">
                                  {student.name}
                                </span>
                                {student.lessonTypes.map((type) => {
                                  const styles = getInstrumentStyles(type);
                                  return (
                                    <span
                                      key={type}
                                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${styles.badge}`}
                                    >
                                      {type}
                                    </span>
                                  );
                                })}
                                {item.hasContentPendingLesson && (
                                  <span className="inline-flex items-center rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                    Conteúdo pendente
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                <span>
                                  {formatTimeBR(student.time)} • {student.durationMinutes} min
                                </span>
                              </p>
                            </div>

                            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0 mt-1" />
                          </div>

                          {item.nothingNew ? (
                            <div className="rounded-2xl bg-stone-100 border border-stone-200 px-3 py-2 flex items-center gap-2 text-xs text-stone-700 font-semibold">
                              <Ban className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                              <span>Não trazer nada novo — continuar conteúdo atual</span>
                            </div>
                          ) : item.hasItemsToBring ? (
                            <div className="space-y-2">
                              {item.toLearn.length > 0 && (
                                <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/70 p-2.5 space-y-1">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1">
                                    <Sparkles className="w-3 h-3" />
                                    Tirar para trazer
                                  </p>
                                  <ul className="space-y-0.5 text-xs font-semibold text-stone-800">
                                    {item.toLearn.map((txt, idx) => (
                                      <li key={`${txt}-${idx}`}>• {txt}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {item.librarySongs.length > 0 && (
                                <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-2.5 space-y-1">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                                    <Music className="w-3 h-3 text-amber-600" />
                                    Do repertório para a aula
                                  </p>
                                  <div className="space-y-1">
                                    {item.librarySongs.map((song) => {
                                      const role = student.nextLessonSongRoles?.[song.id];
                                      return (
                                        <div key={song.id} className="text-xs">
                                          <span className="font-bold text-stone-900">
                                            {formatSongLabel(song)}
                                          </span>
                                          {role && (
                                            <span className="ml-1.5 inline-flex items-center rounded bg-indigo-100 border border-indigo-200 px-1.5 py-0.2 text-[10px] font-bold text-indigo-800">
                                              {role}
                                            </span>
                                          )}
                                          <p className="text-[11px] text-stone-500">
                                            {[
                                              song.level,
                                              song.strumming ? `Batida: ${song.strumming}` : '',
                                              formatChordCountLabel(song.chordCount),
                                              song.hasBarre ? 'Pestana' : '',
                                            ]
                                              .filter(Boolean)
                                              .join(' • ')}
                                          </p>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {item.notes && (
                                <div className="rounded-2xl bg-amber-50/70 border border-amber-200/70 p-2.5 space-y-0.5">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1">
                                    <ListMusic className="w-3 h-3" />
                                    Lembretes / O que levar
                                  </p>
                                  <p className="text-xs text-stone-700 whitespace-pre-line">
                                    {item.notes}
                                  </p>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/60 px-3 py-2 flex items-center justify-between text-xs text-stone-500">
                              <span className="inline-flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-stone-400" />
                                Nada anotado para a próxima aula
                              </span>
                              <span className="font-semibold text-amber-700">Planejar →</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
