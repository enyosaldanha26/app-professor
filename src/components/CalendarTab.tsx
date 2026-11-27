import { useMemo, useState } from 'react';
import { CalendarDays, ChevronRight, Clock, Info, Users } from 'lucide-react';
import type { DayOfWeek, Student } from '../types';
import {
  DAYS_OF_WEEK,
  formatTimeBR,
  getInstrumentStyles,
  getTodayWeekdayBR,
} from '../utils/date';

interface CalendarTabProps {
  students: Student[];
  onSelectStudent: (studentId: string) => void;
}

export function CalendarTab({ students, onSelectStudent }: CalendarTabProps) {
  const [onlyToday, setOnlyToday] = useState(false);
  const todayWeekday = getTodayWeekdayBR();

  const groupedByDay = useMemo(() => {
    const map = new Map<DayOfWeek, Student[]>();
    for (const day of DAYS_OF_WEEK) {
      map.set(day, []);
    }
    for (const student of students) {
      const list = map.get(student.dayOfWeek) || [];
      list.push(student);
      map.set(student.dayOfWeek, list);
    }
    for (const day of DAYS_OF_WEEK) {
      const list = map.get(day) || [];
      list.sort((a, b) => a.time.localeCompare(b.time));
    }
    return map;
  }, [students]);

  const totalWeeklyMinutes = useMemo(
    () => students.reduce((acc, s) => acc + (s.durationMinutes || 0), 0),
    [students],
  );

  const visibleDays = onlyToday ? [todayWeekday] : DAYS_OF_WEEK;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Calendário</h1>
          <p className="text-sm text-stone-500">
            Agenda semanal automática baseada nos horários dos alunos
          </p>
        </div>

        <div className="inline-flex rounded-2xl bg-white border border-stone-200 p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setOnlyToday(false)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              !onlyToday ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Semana toda
          </button>
          <button
            type="button"
            onClick={() => setOnlyToday(true)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              onlyToday ? 'bg-amber-600 text-white' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Hoje ({todayWeekday.split('-')[0]})
          </button>
        </div>
      </div>

      {/* Resumo semanal */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-3xl border border-stone-200/80 p-4 shadow-2xs">
          <p className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-amber-600" />
            Aulas na semana
          </p>
          <p className="text-2xl font-extrabold text-stone-900 mt-1">{students.length}</p>
        </div>
        <div className="bg-white rounded-3xl border border-stone-200/80 p-4 shadow-2xs">
          <p className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-600" />
            Carga semanal
          </p>
          <p className="text-2xl font-extrabold text-stone-900 mt-1">
            {Math.floor(totalWeeklyMinutes / 60)}h
            {totalWeeklyMinutes % 60 > 0
              ? `${String(totalWeeklyMinutes % 60).padStart(2, '0')}`
              : ''}
          </p>
        </div>
      </div>

      {students.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <CalendarDays className="w-6 h-6" />
          </div>
          <p className="font-bold text-stone-900">Nenhuma aula agendada ainda</p>
          <p className="text-sm text-stone-500">
            Quando você cadastrar um aluno na aba <strong>Alunos</strong>, a aula aparecerá
            automaticamente aqui no dia e horário dele.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleDays.map((day) => {
            const dayStudents = groupedByDay.get(day) || [];
            const isToday = day === todayWeekday;

            if (!onlyToday && dayStudents.length === 0) {
              return (
                <div
                  key={day}
                  className={`rounded-3xl border px-4 py-3 flex items-center justify-between ${
                    isToday
                      ? 'bg-amber-50/60 border-amber-200'
                      : 'bg-white/60 border-stone-200/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-stone-700">{day}</span>
                    {isToday && (
                      <span className="rounded-full bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 uppercase">
                        Hoje
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-stone-400">Sem aulas</span>
                </div>
              );
            }

            return (
              <section
                key={day}
                className={`rounded-3xl border overflow-hidden ${
                  isToday
                    ? 'bg-amber-50/50 border-amber-300 shadow-2xs'
                    : 'bg-white border-stone-200/80 shadow-2xs'
                }`}
              >
                <div
                  className={`px-4 py-3 border-b flex items-center justify-between ${
                    isToday
                      ? 'border-amber-200/80 bg-amber-100/50'
                      : 'border-stone-100 bg-stone-50/70'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-sm text-stone-900">{day}</h2>
                    {isToday && (
                      <span className="rounded-full bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 uppercase">
                        Hoje
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-stone-500">
                    {dayStudents.length} {dayStudents.length === 1 ? 'aula' : 'aulas'}
                  </span>
                </div>

                {dayStudents.length === 0 ? (
                  <p className="p-4 text-sm text-stone-500 text-center">
                    Nenhuma aula marcada para hoje.
                  </p>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {dayStudents.map((student) => {
                      return (
                        <button
                          key={student.id}
                          type="button"
                          onClick={() => onSelectStudent(student.id)}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/80 transition text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="min-w-[60px] rounded-xl bg-stone-100 px-2.5 py-1.5 text-center">
                              <p className="text-sm font-extrabold text-stone-900 leading-none">
                                {formatTimeBR(student.time)}
                              </p>
                              <p className="text-[10px] font-semibold text-stone-500 mt-1">
                                {student.durationMinutes} min
                              </p>
                            </div>

                            <div className="min-w-0">
                              <p className="font-bold text-sm text-stone-900 truncate">
                                {student.name}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                {student.lessonTypes.map((type) => {
                                  const styles = getInstrumentStyles(type);
                                  return (
                                    <span
                                      key={type}
                                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${styles.badge}`}
                                    >
                                      {type}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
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

      <div className="rounded-3xl bg-white/80 border border-stone-200/80 p-4 flex items-start gap-3 text-xs text-stone-600">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p>
          Toque em qualquer aula acima para abrir a ficha do aluno. Em próximas versões podemos
          adicionar remarcação por data específica e controle de faltas.
        </p>
      </div>
    </div>
  );
}
