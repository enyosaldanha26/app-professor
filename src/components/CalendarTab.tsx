import { useMemo, useState } from 'react';
import {
  Ban,
  Cake,
  CalendarDays,
  CalendarMinus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Minus,
  RotateCcw,
  Users,
} from 'lucide-react';
import type {
  DayOfWeek,
  LessonCanceledBy,
  LessonRecord,
  MakeupEligibility,
  MakeupReason,
  Student,
} from '../types';
import {
  DAYS_OF_WEEK,
  MAKEUP_REASONS,
  createId,
  formatDateBR,
  formatDayMonthBR,
  formatMonthLabelBR,
  formatTimeBR,
  getCalendarMonthGrid,
  getCurrentMonthKey,
  getInstrumentStyles,
  getPackageLessonProgress,
  getTodayLocalISO,
  getTodayWeekdayBR,
  getUpcomingBirthdays,
  getWeekdayFromISODate,
  isLessonPresent,
  shiftMonthKey,
} from '../utils/date';
import { BulkNoClassModal } from './BulkNoClassModal';

interface CalendarTabProps {
  students: Student[];
  noClassDates: string[];
  defaultPackageLessons?: number;
  onToggleNoClassDate: (dateISO: string) => void;
  onSetNoClassDates: (nextDates: string[], feedback?: string) => void;
  onSelectStudent: (studentId: string) => void;
  onUpdateStudent: (updated: Student, immediate?: boolean) => void;
  onNotify: (message: string) => void;
}

type CalendarViewMode = 'calendario' | 'horarios';

const WEEKDAY_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export function CalendarTab({
  students,
  noClassDates,
  defaultPackageLessons = 20,
  onToggleNoClassDate,
  onSetNoClassDates,
  onSelectStudent,
  onUpdateStudent,
  onNotify,
}: CalendarTabProps) {
  const [viewMode, setViewMode] = useState<CalendarViewMode>('calendario');
  const [calendarMonthKey, setCalendarMonthKey] = useState<string>(() =>
    getCurrentMonthKey(),
  );
  const [selectedDateISO, setSelectedDateISO] = useState<string>(() =>
    getTodayLocalISO(),
  );
  const [onlyToday, setOnlyToday] = useState(false);
  const [isBulkNoClassOpen, setIsBulkNoClassOpen] = useState(false);
  const [schedulingMakeupKey, setSchedulingMakeupKey] = useState<string | null>(
    null,
  );
  const [makeupDateInput, setMakeupDateInput] = useState<string>(() =>
    getTodayLocalISO(),
  );
  const [makeupTimeInput, setMakeupTimeInput] = useState<string>('15:00');

  const upcomingBirthdays = useMemo(
    () => getUpcomingBirthdays(students, 7),
    [students],
  );

  const pendingMakeups = useMemo(() => {
    const items: Array<{ student: Student; record: LessonRecord }> = [];
    for (const student of students) {
      for (const rec of student.history || []) {
        if (
          rec.attendance === 'missed' &&
          rec.makeupEligibility === 'eligible' &&
          !rec.makeupCompletedDate
        ) {
          items.push({ student, record: rec });
        }
      }
    }
    items.sort((a, b) => a.record.date.localeCompare(b.record.date));
    return items;
  }, [students]);

  const todayISO = getTodayLocalISO();
  const todayMonthKey = getCurrentMonthKey();
  const todayWeekday = getTodayWeekdayBR();
  const noClassDateSet = useMemo(() => new Set(noClassDates), [noClassDates]);
  const isSelectedDayNoClass = noClassDateSet.has(selectedDateISO);
  const selectedWeekday = useMemo(
    () => getWeekdayFromISODate(selectedDateISO),
    [selectedDateISO],
  );

  const calendarCells = useMemo(
    () => getCalendarMonthGrid(calendarMonthKey),
    [calendarMonthKey],
  );

  // Indicadores diários para o mini calendário (feitas, faltas, sem aula e sem registro)
  const dayIndicatorsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        present: number;
        missed: number;
        noClass: number;
        unmarked: number;
        isWholeDayNoClass: boolean;
      }
    >();

    for (const cell of calendarCells) {
      const dateISO = cell.dateISO;
      const dateMonth = dateISO.slice(0, 7);
      const weekday = getWeekdayFromISODate(dateISO);
      const isWholeDayNoClass = noClassDateSet.has(dateISO);
      let present = 0;
      let missed = 0;
      let noClass = 0;
      let unmarked = 0;

      for (const student of students) {
        const rec = (student.history || []).find((r) => r.date === dateISO);
        if (rec) {
          if (rec.attendance === 'no_class') {
            noClass += 1;
          } else if (rec.attendance === 'missed') {
            missed += 1;
          } else {
            present += 1;
          }
          continue;
        }

        const isScheduled =
          student.dayOfWeek === weekday &&
          (!student.startedMonth || dateMonth >= student.startedMonth);
        if (isScheduled) {
          if (isWholeDayNoClass) {
            noClass += 1;
          } else if (dateISO <= todayISO) {
            unmarked += 1;
          }
        }
      }

      map.set(dateISO, {
        present,
        missed,
        noClass,
        unmarked,
        isWholeDayNoClass,
      });
    }

    return map;
  }, [calendarCells, students, todayISO, noClassDateSet]);

  // Aulas do dia selecionado (agendadas no dia da semana + extras com registro nessa data)
  const selectedDayEntries = useMemo(() => {
    const selectedMonth = selectedDateISO.slice(0, 7);
    const list: Array<{
      student: Student;
      record: LessonRecord | null;
      isExtra: boolean;
    }> = [];

    for (const student of students) {
      const rec =
        (student.history || []).find((r) => r.date === selectedDateISO) || null;
      const isScheduled =
        student.dayOfWeek === selectedWeekday &&
        (!student.startedMonth || selectedMonth >= student.startedMonth);

      if (isScheduled || rec) {
        list.push({
          student,
          record: rec,
          isExtra: Boolean(rec && !isScheduled),
        });
      }
    }

    list.sort((a, b) =>
      (a.record?.time || a.student.time).localeCompare(
        b.record?.time || b.student.time,
      ),
    );
    return list;
  }, [students, selectedDateISO, selectedWeekday]);

  const selectedDayCounts = useMemo(() => {
    let present = 0;
    let missed = 0;
    let noClass = 0;
    for (const entry of selectedDayEntries) {
      if (!entry.record) {
        if (isSelectedDayNoClass) noClass += 1;
        continue;
      }
      if (entry.record.attendance === 'no_class') noClass += 1;
      else if (entry.record.attendance === 'missed') missed += 1;
      else present += 1;
    }
    return { present, missed, noClass };
  }, [selectedDayEntries, isSelectedDayNoClass]);

  // Resumo mensal de aulas dadas / faltas / sem aula por aluno
  const monthlyAttendanceByStudent = useMemo(() => {
    const monthNoClassDates = noClassDates.filter((d) =>
      d.startsWith(`${calendarMonthKey}-`),
    );

    return students
      .filter((s) => {
        const hasRecordsInMonth = (s.history || []).some((r) =>
          r.date.startsWith(`${calendarMonthKey}-`),
        );
        const activeInMonth =
          !s.startedMonth || calendarMonthKey >= s.startedMonth;
        return activeInMonth || hasRecordsInMonth;
      })
      .map((student) => {
        const records = (student.history || []).filter((r) =>
          r.date.startsWith(`${calendarMonthKey}-`),
        );
        const recordDates = new Set(records.map((r) => r.date));
        const activeInMonth =
          !student.startedMonth || calendarMonthKey >= student.startedMonth;

        const chips: Array<{
          id: string;
          date: string;
          kind: 'present' | 'missed' | 'no_class';
          makeupStatus?: 'eligible' | 'ineligible' | 'completed';
          isMakeup?: boolean;
        }> = records.map((rec) => ({
          id: rec.id,
          date: rec.date,
          kind:
            rec.attendance === 'no_class'
              ? 'no_class'
              : rec.attendance === 'missed'
                ? 'missed'
                : 'present',
          makeupStatus:
            rec.attendance === 'missed'
              ? rec.makeupCompletedDate
                ? 'completed'
                : rec.makeupEligibility
              : undefined,
          isMakeup: Boolean(isLessonPresent(rec) && rec.isMakeupForDate),
        }));

        if (activeInMonth) {
          for (const d of monthNoClassDates) {
            if (
              !recordDates.has(d) &&
              getWeekdayFromISODate(d) === student.dayOfWeek
            ) {
              chips.push({
                id: `holiday_${student.id}_${d}`,
                date: d,
                kind: 'no_class',
              });
            }
          }
        }

        chips.sort((a, b) => a.date.localeCompare(b.date));

        const presentCount = chips.filter((c) => c.kind === 'present').length;
        const missedCount = chips.filter((c) => c.kind === 'missed').length;
        const noClassCount = chips.filter((c) => c.kind === 'no_class').length;
        const packageProgress = getPackageLessonProgress(
          student,
          calendarMonthKey,
          defaultPackageLessons,
        );

        return {
          student,
          chips,
          presentCount,
          missedCount,
          noClassCount,
          packageProgress,
        };
      })
      .sort((a, b) => a.student.name.localeCompare(b.student.name));
  }, [students, calendarMonthKey, noClassDates, defaultPackageLessons]);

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

  const handleSetAttendance = (
    student: Student,
    dateISO: string,
    target: 'present' | 'missed' | 'no_class',
  ) => {
    const existing = (student.history || []).find((r) => r.date === dateISO);

    const clearMakeupLinkIfNeeded = (
      history: LessonRecord[],
      removedRec: LessonRecord,
    ): LessonRecord[] => {
      if (!removedRec.isMakeupForDate) return history;
      return history.map((r) => {
        if (
          r.attendance === 'missed' &&
          r.date === removedRec.isMakeupForDate &&
          r.makeupCompletedDate === removedRec.date
        ) {
          const copy = { ...r };
          delete copy.makeupCompletedDate;
          delete copy.makeupCompletedTime;
          return copy;
        }
        return r;
      });
    };

    if (target === 'present') {
      if (existing && isLessonPresent(existing)) {
        if (!existing.contentPending) {
          onNotify('Aula já validada com conteúdo — edite na ficha do aluno.');
          return;
        }
        const filtered = (student.history || []).filter(
          (r) => r.id !== existing.id,
        );
        const nextHistory = clearMakeupLinkIfNeeded(filtered, existing);
        onUpdateStudent(
          {
            ...student,
            history: nextHistory,
            updatedAt: new Date().toISOString(),
          },
          true,
        );
        onNotify(`Marcação de ${student.name} removida.`);
        return;
      }

      const presentRec: LessonRecord = {
        id: existing?.id || createId('lesson'),
        date: dateISO,
        attendance: 'present',
        songIds: [],
        notes: '',
        nextLessonSongIds: [...(student.nextLessonSongIds || [])],
        nextLessonToLearn: [...(student.nextLessonToLearn || [])],
        nextLessonNotes: student.nextLessonNotes || '',
        contentPending: true,
        paymentStatus: 'pending',
      };

      const replacedHistory = existing
        ? (student.history || []).map((r) =>
            r.id === existing.id ? presentRec : r,
          )
        : [presentRec, ...(student.history || [])];
      const nextHistory =
        existing?.attendance === 'missed' && existing.makeupCompletedDate
          ? replacedHistory.map((r) => {
              if (
                isLessonPresent(r) &&
                r.date === existing.makeupCompletedDate &&
                r.isMakeupForDate === existing.date
              ) {
                const copy = { ...r };
                delete copy.isMakeupForDate;
                return copy;
              }
              return r;
            })
          : replacedHistory;
      nextHistory.sort((a, b) => b.date.localeCompare(a.date));

      onUpdateStudent(
        {
          ...student,
          history: nextHistory,
          updatedAt: new Date().toISOString(),
        },
        true,
      );
      onNotify(
        `Aula de ${student.name} marcada como feita (${formatDateBR(dateISO)})!`,
      );
      return;
    }

    if (target === 'no_class') {
      if (existing && existing.attendance === 'no_class') {
        const nextHistory = (student.history || []).filter(
          (r) => r.id !== existing.id,
        );
        onUpdateStudent(
          {
            ...student,
            history: nextHistory,
            updatedAt: new Date().toISOString(),
          },
          true,
        );
        onNotify(`Marcação "Sem aula" de ${student.name} removida.`);
        return;
      }

      if (!existing && noClassDateSet.has(dateISO)) {
        onNotify(
          'O dia todo já está marcado como sem aula. Toque em "Sem aula (dia todo)" acima para liberar.',
        );
        return;
      }

      const noClassRec: LessonRecord = {
        id: existing?.id || createId('lesson'),
        date: dateISO,
        attendance: 'no_class',
        songIds: [],
        notes: '',
        nextLessonSongIds: [],
        nextLessonToLearn: [],
        nextLessonNotes: '',
      };

      let nextHistory = existing
        ? (student.history || []).map((r) =>
            r.id === existing.id ? noClassRec : r,
          )
        : [noClassRec, ...(student.history || [])];
      if (existing) {
        nextHistory = clearMakeupLinkIfNeeded(nextHistory, existing);
      }
      nextHistory.sort((a, b) => b.date.localeCompare(a.date));

      onUpdateStudent(
        {
          ...student,
          history: nextHistory,
          updatedAt: new Date().toISOString(),
        },
        true,
      );
      onNotify(
        `Marcado sem aula para ${student.name} em ${formatDateBR(dateISO)}.`,
      );
      return;
    }

    // target === 'missed'
    if (existing && existing.attendance === 'missed') {
      let nextHistory = (student.history || []).filter(
        (r) => r.id !== existing.id,
      );
      if (existing.makeupCompletedDate) {
        nextHistory = nextHistory.map((r) => {
          if (
            isLessonPresent(r) &&
            r.date === existing.makeupCompletedDate &&
            r.isMakeupForDate === existing.date
          ) {
            const copy = { ...r };
            delete copy.isMakeupForDate;
            return copy;
          }
          return r;
        });
      }
      onUpdateStudent(
        {
          ...student,
          history: nextHistory,
          updatedAt: new Date().toISOString(),
        },
        true,
      );
      onNotify(`Falta de ${student.name} removida.`);
      return;
    }

    const missedRec: LessonRecord = {
      id: existing?.id || createId('lesson'),
      date: dateISO,
      attendance: 'missed',
      songIds: [],
      notes: '',
      nextLessonSongIds: [],
      nextLessonToLearn: [],
      nextLessonNotes: '',
    };

    let nextHistory = existing
      ? (student.history || []).map((r) => (r.id === existing.id ? missedRec : r))
      : [missedRec, ...(student.history || [])];
    if (existing) {
      nextHistory = clearMakeupLinkIfNeeded(nextHistory, existing);
    }
    nextHistory.sort((a, b) => b.date.localeCompare(a.date));

    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify(
      `Marcado que ${student.name} não fez aula em ${formatDateBR(dateISO)}.`,
    );
  };

  const handleSetCanceledBy = (
    student: Student,
    record: LessonRecord,
    canceledBy: LessonCanceledBy,
  ) => {
    const nextHistory = (student.history || []).map((r) => {
      if (r.id !== record.id) return r;
      const updated: LessonRecord = {
        ...r,
        canceledBy,
      };
      if (canceledBy === 'teacher') {
        updated.makeupEligibility = 'eligible';
        delete updated.makeupReason;
      } else if (r.canceledBy === 'teacher') {
        delete updated.makeupEligibility;
        delete updated.makeupReason;
        delete updated.makeupCompletedDate;
        delete updated.makeupCompletedTime;
      }
      return updated;
    });

    if (
      canceledBy === 'student' &&
      record.canceledBy === 'teacher' &&
      schedulingMakeupKey?.endsWith(`_${record.id}`)
    ) {
      setSchedulingMakeupKey(null);
    }

    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify(
      canceledBy === 'teacher'
        ? `Desmarcada pelo professor — reposição garantida para ${student.name}.`
        : `Desmarcada pelo aluno (${student.name}) — defina se terá reposição.`,
    );
  };

  const handleSetMakeupEligibility = (
    student: Student,
    record: LessonRecord,
    eligibility: MakeupEligibility,
  ) => {
    const nextHistory = (student.history || []).map((r) => {
      if (r.id !== record.id) return r;
      const updated: LessonRecord = {
        ...r,
        canceledBy: r.canceledBy || 'student',
        makeupEligibility: eligibility,
      };
      if (eligibility === 'ineligible') {
        delete updated.makeupReason;
        delete updated.makeupCompletedDate;
        delete updated.makeupCompletedTime;
      }
      return updated;
    });

    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    if (eligibility === 'ineligible' && schedulingMakeupKey?.endsWith(`_${record.id}`)) {
      setSchedulingMakeupKey(null);
    }
    onNotify(
      eligibility === 'eligible'
        ? `Falta de ${student.name} marcada com direito a reposição.`
        : `Falta de ${student.name} marcada sem reposição.`,
    );
  };

  const handleSetMakeupReason = (
    student: Student,
    record: LessonRecord,
    reason: MakeupReason,
  ) => {
    const nextHistory = (student.history || []).map((r) => {
      if (r.id !== record.id) return r;
      const updated: LessonRecord = {
        ...r,
        canceledBy: r.canceledBy || 'student',
        makeupEligibility: 'eligible',
      };
      if (r.makeupReason === reason) {
        delete updated.makeupReason;
      } else {
        updated.makeupReason = reason;
      }
      return updated;
    });

    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
  };

  const handleConfirmMakeup = (
    student: Student,
    missedRecord: LessonRecord,
    makeupDateISO: string,
    makeupTime: string,
  ) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(makeupDateISO)) {
      onNotify('Escolha uma data válida para a reposição.');
      return;
    }

    const existingOnMakeupDate = (student.history || []).find(
      (r) => r.date === makeupDateISO,
    );
    if (existingOnMakeupDate && isLessonPresent(existingOnMakeupDate)) {
      onNotify(
        `${student.name} já tem aula registrada em ${formatDateBR(makeupDateISO)}.`,
      );
      return;
    }

    const cleanTime = /^\d{2}:\d{2}$/.test(makeupTime.trim())
      ? makeupTime.trim()
      : student.time || '';

    const makeupPresentRec: LessonRecord = {
      id: existingOnMakeupDate?.id || createId('lesson'),
      date: makeupDateISO,
      attendance: 'present',
      songIds: [],
      notes: '',
      nextLessonSongIds: [...(student.nextLessonSongIds || [])],
      nextLessonToLearn: [...(student.nextLessonToLearn || [])],
      nextLessonNotes: student.nextLessonNotes || '',
      contentPending: true,
      isMakeupForDate: missedRecord.date,
      paymentStatus: 'pending',
    };
    if (cleanTime) {
      makeupPresentRec.time = cleanTime;
    }

    let nextHistory = (student.history || []).map((r) => {
      if (r.id === missedRecord.id) {
        const updatedMissed: LessonRecord = {
          ...r,
          makeupEligibility: 'eligible' as const,
          makeupCompletedDate: makeupDateISO,
        };
        if (cleanTime) {
          updatedMissed.makeupCompletedTime = cleanTime;
        }
        return updatedMissed;
      }
      if (existingOnMakeupDate && r.id === existingOnMakeupDate.id) {
        return makeupPresentRec;
      }
      return r;
    });

    if (!existingOnMakeupDate) {
      nextHistory = [makeupPresentRec, ...nextHistory];
    }
    nextHistory.sort((a, b) => b.date.localeCompare(a.date));

    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setSchedulingMakeupKey(null);
    onNotify(
      `Reposição de ${student.name} marcada para ${formatDateBR(makeupDateISO)}${
        cleanTime ? ` às ${formatTimeBR(cleanTime)}` : ''
      }!`,
    );
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho + Alternador Calendário / Horários */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Calendário / Horários
          </h1>
          <p className="text-xs sm:text-sm text-stone-500">
            Aulas dadas, presenças e grade semanal
          </p>
        </div>

        <div className="inline-flex rounded-2xl bg-white border border-stone-200 p-1 shadow-2xs">
          <button
            type="button"
            aria-pressed={viewMode === 'calendario'}
            onClick={() => setViewMode('calendario')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              viewMode === 'calendario'
                ? 'bg-stone-900 text-white'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Calendário
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'horarios'}
            onClick={() => setViewMode('horarios')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              viewMode === 'horarios'
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Horários
          </button>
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
      ) : viewMode === 'calendario' ? (
        <div className="space-y-4">
          {/* Aniversariantes da semana no calendário */}
          {upcomingBirthdays.length > 0 && (
            <div className="rounded-2xl bg-amber-50/80 border border-amber-200 px-3.5 py-2 flex items-center gap-2 text-xs text-amber-900">
              <Cake className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="truncate">
                <strong>Aniversariantes:</strong>{' '}
                {upcomingBirthdays
                  .map(
                    (b) =>
                      `${b.student.name.split(' ')[0]} (${b.daysUntil === 0 ? 'hoje' : b.dayMonthBR})`,
                  )
                  .join(', ')}
              </span>
            </div>
          )}

          {/* 1. Mini Calendário Mensal compacto */}
          <section className="max-w-sm mx-auto sm:mx-0 bg-white rounded-3xl border border-stone-200/80 p-3.5 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setCalendarMonthKey((prev) => shiftMonthKey(prev, -1))
                }
                aria-label="Mês anterior"
                className="w-8 h-8 rounded-xl border border-stone-200 hover:bg-stone-50 flex items-center justify-center text-stone-700 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs sm:text-sm font-extrabold text-stone-900 truncate">
                  {formatMonthLabelBR(calendarMonthKey)}
                </span>
                {(calendarMonthKey !== todayMonthKey ||
                  selectedDateISO !== todayISO) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarMonthKey(todayMonthKey);
                      setSelectedDateISO(todayISO);
                    }}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 hover:bg-amber-200 cursor-pointer shrink-0"
                  >
                    Hoje
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  setCalendarMonthKey((prev) => shiftMonthKey(prev, 1))
                }
                aria-label="Próximo mês"
                className="w-8 h-8 rounded-xl border border-stone-200 hover:bg-stone-50 flex items-center justify-center text-stone-700 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_LETTERS.map((letter, idx) => (
                <span
                  key={idx}
                  className="text-[10px] font-bold text-stone-400 py-0.5"
                >
                  {letter}
                </span>
              ))}

              {calendarCells.map((cell) => {
                const isSelected = cell.dateISO === selectedDateISO;
                const isToday = cell.dateISO === todayISO;
                const ind = dayIndicatorsMap.get(cell.dateISO) || {
                  present: 0,
                  missed: 0,
                  noClass: 0,
                  unmarked: 0,
                  isWholeDayNoClass: false,
                };
                const hasNoClassDash = ind.isWholeDayNoClass || ind.noClass > 0;

                return (
                  <button
                    key={cell.dateISO}
                    type="button"
                    onClick={() => {
                      setSelectedDateISO(cell.dateISO);
                      const cellMonth = cell.dateISO.slice(0, 7);
                      if (cellMonth !== calendarMonthKey) {
                        setCalendarMonthKey(cellMonth);
                      }
                    }}
                    aria-label={formatDateBR(cell.dateISO)}
                    aria-pressed={isSelected}
                    className={`h-8 rounded-xl border flex flex-col items-center justify-center transition cursor-pointer ${
                      isSelected
                        ? 'bg-stone-900 text-white border-stone-900 font-extrabold shadow-2xs'
                        : ind.isWholeDayNoClass
                          ? 'bg-stone-100 text-stone-500 border-stone-300/80 font-semibold hover:bg-stone-200/70'
                          : isToday
                            ? 'bg-amber-50 text-amber-900 border-amber-300 font-bold'
                            : cell.inCurrentMonth
                              ? 'bg-transparent text-stone-800 border-transparent hover:bg-stone-100 font-semibold'
                              : 'bg-transparent text-stone-300 border-transparent hover:bg-stone-50'
                    }`}
                  >
                    <span className="text-[11px] leading-none">
                      {cell.dayNumber}
                    </span>
                    <span className="flex items-center justify-center gap-0.5 mt-0.5 h-1.5">
                      {ind.present > 0 && (
                        <span className="w-1 h-1 rounded-full bg-emerald-500" />
                      )}
                      {ind.missed > 0 && (
                        <span className="w-1 h-1 rounded-full bg-rose-500" />
                      )}
                      {hasNoClassDash && (
                        <span className="w-2.5 h-[2px] rounded-full bg-stone-400" />
                      )}
                      {ind.unmarked > 0 && (
                        <span className="w-1 h-1 rounded-full bg-amber-400" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-stone-100 text-[10px] font-medium text-stone-500">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Fez aula
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  Não fez
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-[2px] rounded-full bg-stone-400" />
                  Sem aula
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  Sem registro
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsBulkNoClassOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 px-2.5 py-1 text-[10px] font-bold text-stone-700 cursor-pointer shrink-0"
              >
                <CalendarMinus className="w-3 h-3 text-amber-600" />
                <span>Feriados / Recesso</span>
              </button>
            </div>
          </section>

          {/* Reposições pendentes (aviso 24h / doença) */}
          {pendingMakeups.length > 0 && (
            <section className="rounded-3xl bg-sky-50/70 border border-sky-200 overflow-hidden shadow-2xs">
              <div className="px-4 py-2.5 border-b border-sky-200/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-900">
                  <RotateCcw className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                  <span>Reposições pendentes ({pendingMakeups.length})</span>
                </div>
                <span className="text-[10px] font-semibold text-sky-700">
                  Com direito a reposição
                </span>
              </div>
              <div className="divide-y divide-sky-200/60">
                {pendingMakeups.map(({ student, record }) => {
                  const key = `banner_${student.id}_${record.id}`;
                  const isScheduling = schedulingMakeupKey === key;
                  return (
                    <div key={key} className="px-3.5 py-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student.id)}
                            className="text-xs font-bold text-stone-900 hover:text-amber-700 truncate block text-left cursor-pointer"
                          >
                            {student.name}
                          </button>
                          <p className="text-[11px] text-sky-800">
                            {record.canceledBy === 'teacher'
                              ? `Desmarcada pelo professor em ${formatDateBR(record.date)}`
                              : `Desmarcada pelo aluno em ${formatDateBR(record.date)}${
                                  record.makeupReason
                                    ? ` • ${record.makeupReason}`
                                    : ''
                                }`}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (isScheduling) {
                              setSchedulingMakeupKey(null);
                            } else {
                              setSchedulingMakeupKey(key);
                              setMakeupDateInput(getTodayLocalISO());
                              setMakeupTimeInput(student.time || '15:00');
                            }
                          }}
                          className="min-h-[32px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{isScheduling ? 'Fechar' : 'Marcar reposição'}</span>
                        </button>
                      </div>

                      {isScheduling && (
                        <div className="space-y-2 rounded-2xl bg-white border border-sky-200 p-2.5">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                                Dia
                              </label>
                              <input
                                type="date"
                                aria-label="Data da reposição"
                                value={makeupDateInput}
                                onChange={(e) => setMakeupDateInput(e.target.value)}
                                className="w-full min-h-[34px] rounded-xl border border-stone-200 px-2 py-1 text-xs font-semibold"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                                Horário
                              </label>
                              <input
                                type="time"
                                aria-label="Horário da reposição"
                                value={makeupTimeInput}
                                onChange={(e) => setMakeupTimeInput(e.target.value)}
                                className="w-full min-h-[34px] rounded-xl border border-stone-200 px-2 py-1 text-xs font-semibold"
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleConfirmMakeup(
                                student,
                                record,
                                makeupDateInput,
                                makeupTimeInput,
                              )
                            }
                            className="w-full min-h-[34px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 text-xs font-bold cursor-pointer"
                          >
                            Confirmar reposição
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. Aulas do dia selecionado (Fez / Não fez / Sem aula) */}
          <section className="bg-white rounded-3xl border border-stone-200/80 overflow-hidden shadow-2xs">
            <div className="px-4 py-3 bg-stone-50/90 border-b border-stone-200/70 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-sm font-extrabold text-stone-900">
                    {selectedWeekday}, {formatDateBR(selectedDateISO)}
                  </h2>
                  {selectedDateISO === todayISO && (
                    <span className="rounded-full bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 uppercase">
                      Hoje
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-semibold text-stone-500 mt-0.5">
                  {selectedDayEntries.length}{' '}
                  {selectedDayEntries.length === 1 ? 'aula' : 'aulas'}
                  {selectedDayCounts.present > 0 &&
                    ` • ${selectedDayCounts.present} feita(s)`}
                  {selectedDayCounts.missed > 0 &&
                    ` • ${selectedDayCounts.missed} falta(s)`}
                  {selectedDayCounts.noClass > 0 &&
                    ` • ${selectedDayCounts.noClass} sem aula`}
                </p>
              </div>

              <button
                type="button"
                aria-pressed={isSelectedDayNoClass}
                onClick={() => onToggleNoClassDate(selectedDateISO)}
                className={`min-h-[32px] rounded-xl px-2.5 py-1 text-[11px] font-bold border inline-flex items-center gap-1 transition cursor-pointer shrink-0 ${
                  isSelectedDayNoClass
                    ? 'bg-stone-600 text-white border-stone-600 hover:bg-stone-700'
                    : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                }`}
              >
                <Minus className="w-3 h-3" strokeWidth={2.8} />
                <span>
                  {isSelectedDayNoClass ? 'Sem aula (dia todo)' : 'Dia sem aula'}
                </span>
              </button>
            </div>

            {isSelectedDayNoClass && (
              <div className="px-4 py-2 bg-stone-100 border-b border-stone-200 text-[11px] font-semibold text-stone-600 flex items-center gap-1.5">
                <Minus className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                <span>
                  Dia marcado como sem aula (feriado ou pausa combinada no pacote).
                </span>
              </div>
            )}

            {selectedDayEntries.length === 0 ? (
              <p className="p-5 text-xs sm:text-sm text-stone-500 text-center">
                {isSelectedDayNoClass
                  ? 'Nenhum aluno agendado neste dia sem aula.'
                  : 'Nenhum aluno agendado neste dia.'}
              </p>
            ) : (
              <div className="divide-y divide-stone-100">
                {selectedDayEntries.map(({ student, record, isExtra }) => {
                  const isPresent = Boolean(record && isLessonPresent(record));
                  const isMissed = Boolean(
                    record && record.attendance === 'missed',
                  );
                  const isNoClass = Boolean(
                    record?.attendance === 'no_class' ||
                      (!record && isSelectedDayNoClass),
                  );

                  return (
                    <div
                      key={student.id}
                      className={`px-3.5 py-3 space-y-2 ${
                        isNoClass ? 'bg-stone-50/70' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectStudent(student.id)}
                        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="min-w-[48px] rounded-xl bg-stone-100 px-1.5 py-1.5 text-center shrink-0">
                            <span className="block text-[11px] font-extrabold text-stone-900 leading-none">
                              {formatTimeBR(record?.time || student.time)}
                            </span>
                            <span className="block text-[10px] font-semibold text-stone-500 mt-1">
                              {student.durationMinutes} min
                            </span>
                          </div>

                          <div className="min-w-0">
                            <p className="font-bold text-sm text-stone-900 group-hover:text-amber-700 truncate">
                              {student.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                              {isPresent && record?.isMakeupForDate && (
                                <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                                  Reposição de {formatDayMonthBR(record.isMakeupForDate)}
                                </span>
                              )}
                              {isPresent && record?.contentPending && (
                                <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Sem conteúdo
                                </span>
                              )}
                              {isExtra && (
                                <span className="inline-flex items-center rounded-full bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                                  Extra
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isPresent ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              <Check className="w-2.5 h-2.5" strokeWidth={3} />
                              Fez aula
                            </span>
                          ) : isMissed ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                              <Ban className="w-2.5 h-2.5" />
                              Não fez
                            </span>
                          ) : isNoClass ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-stone-200 border border-stone-300 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                              <Minus className="w-2.5 h-2.5" strokeWidth={3} />
                              Sem aula
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-500">
                              Sem registro
                            </span>
                          )}
                        </div>
                      </button>

                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          aria-pressed={isPresent}
                          onClick={() =>
                            handleSetAttendance(
                              student,
                              selectedDateISO,
                              'present',
                            )
                          }
                          aria-label={`Marcar que ${student.name} fez aula`}
                          className={`min-h-[34px] rounded-xl px-2 py-1 text-[11px] sm:text-xs font-bold border inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                            isPresent
                              ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-emerald-50'
                          }`}
                        >
                          <Check className="w-3 h-3 shrink-0" strokeWidth={2.6} />
                          <span>Fez</span>
                        </button>

                        <button
                          type="button"
                          aria-pressed={isMissed}
                          onClick={() =>
                            handleSetAttendance(
                              student,
                              selectedDateISO,
                              'missed',
                            )
                          }
                          aria-label={`Marcar que ${student.name} não fez aula`}
                          className={`min-h-[34px] rounded-xl px-2 py-1 text-[11px] sm:text-xs font-bold border inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                            isMissed
                              ? 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-rose-50'
                          }`}
                        >
                          <Ban className="w-3 h-3 shrink-0" />
                          <span>Não fez</span>
                        </button>

                        <button
                          type="button"
                          aria-pressed={isNoClass}
                          onClick={() =>
                            handleSetAttendance(
                              student,
                              selectedDateISO,
                              'no_class',
                            )
                          }
                          aria-label={`Marcar sem aula para ${student.name}`}
                          className={`min-h-[34px] rounded-xl px-2 py-1 text-[11px] sm:text-xs font-bold border inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                            isNoClass
                              ? 'bg-stone-600 text-white border-stone-600 hover:bg-stone-700'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          <Minus className="w-3 h-3 shrink-0" strokeWidth={2.8} />
                          <span>Sem aula</span>
                        </button>
                      </div>

                      {isMissed && record && (() => {
                        const rowScheduleKey = `day_${student.id}_${record.id}`;
                        const isScheduling = schedulingMakeupKey === rowScheduleKey;
                        const canceledBy = record.canceledBy;
                        const eligibility = record.makeupEligibility;
                        return (
                          <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-2.5 space-y-2">
                            {record.makeupCompletedDate ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 font-bold text-emerald-800">
                                    <Check className="w-3 h-3" strokeWidth={2.8} />
                                    Reposta em {formatDateBR(record.makeupCompletedDate)}
                                    {record.makeupCompletedTime
                                      ? ` às ${formatTimeBR(record.makeupCompletedTime)}`
                                      : ''}
                                  </span>
                                  {canceledBy && (
                                    <span className="inline-flex items-center rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                                      {canceledBy === 'teacher' ? 'Professor' : 'Aluno'}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedDateISO(record.makeupCompletedDate!);
                                    setCalendarMonthKey(
                                      record.makeupCompletedDate!.slice(0, 7),
                                    );
                                  }}
                                  className="font-bold text-amber-700 hover:underline cursor-pointer"
                                >
                                  Ir para {formatDayMonthBR(record.makeupCompletedDate)} →
                                </button>
                              </div>
                            ) : (
                              <>
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <span className="text-[11px] font-bold text-stone-600">
                                    Desmarcada por:
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      aria-pressed={canceledBy === 'teacher'}
                                      onClick={() =>
                                        handleSetCanceledBy(
                                          student,
                                          record,
                                          'teacher',
                                        )
                                      }
                                      className={`min-h-[28px] rounded-xl px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                                        canceledBy === 'teacher'
                                          ? 'bg-amber-600 text-white border-amber-600'
                                          : 'bg-white text-stone-700 border-stone-200 hover:bg-amber-50'
                                      }`}
                                    >
                                      Professor
                                    </button>
                                    <button
                                      type="button"
                                      aria-pressed={canceledBy === 'student'}
                                      onClick={() =>
                                        handleSetCanceledBy(
                                          student,
                                          record,
                                          'student',
                                        )
                                      }
                                      className={`min-h-[28px] rounded-xl px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                                        canceledBy === 'student'
                                          ? 'bg-stone-900 text-white border-stone-900'
                                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                                      }`}
                                    >
                                      Aluno
                                    </button>
                                  </div>
                                </div>

                                {canceledBy === 'teacher' && (
                                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-stone-200/70">
                                    <span className="inline-flex items-center rounded-full bg-sky-100 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-900">
                                      Com reposição (professor)
                                    </span>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isScheduling) {
                                          setSchedulingMakeupKey(null);
                                        } else {
                                          setSchedulingMakeupKey(rowScheduleKey);
                                          setMakeupDateInput(getTodayLocalISO());
                                          setMakeupTimeInput(student.time || '15:00');
                                        }
                                      }}
                                      className="min-h-[28px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>
                                        {isScheduling ? 'Fechar' : 'Marcar reposição'}
                                      </span>
                                    </button>
                                  </div>
                                )}

                                {(canceledBy === 'student' ||
                                  (!canceledBy && Boolean(eligibility))) && (
                                  <div className="space-y-2 pt-1.5 border-t border-stone-200/70">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      <span className="text-[11px] font-bold text-stone-600">
                                        Reposição (regra 24h / doença):
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          aria-pressed={eligibility === 'eligible'}
                                          onClick={() =>
                                            handleSetMakeupEligibility(
                                              student,
                                              record,
                                              'eligible',
                                            )
                                          }
                                          className={`min-h-[28px] rounded-xl px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                                            eligibility === 'eligible'
                                              ? 'bg-sky-600 text-white border-sky-600'
                                              : 'bg-white text-stone-700 border-stone-200 hover:bg-sky-50'
                                          }`}
                                        >
                                          Com reposição
                                        </button>
                                        <button
                                          type="button"
                                          aria-pressed={eligibility === 'ineligible'}
                                          onClick={() =>
                                            handleSetMakeupEligibility(
                                              student,
                                              record,
                                              'ineligible',
                                            )
                                          }
                                          className={`min-h-[28px] rounded-xl px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                                            eligibility === 'ineligible'
                                              ? 'bg-rose-600 text-white border-rose-600'
                                              : 'bg-white text-stone-700 border-stone-200 hover:bg-rose-50'
                                          }`}
                                        >
                                          Sem reposição
                                        </button>
                                      </div>
                                    </div>

                                    {eligibility === 'eligible' && (
                                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                                        <div className="flex items-center gap-1">
                                          {MAKEUP_REASONS.map((reason) => {
                                            const active = record.makeupReason === reason;
                                            return (
                                              <button
                                                key={reason}
                                                type="button"
                                                aria-pressed={active}
                                                onClick={() =>
                                                  handleSetMakeupReason(
                                                    student,
                                                    record,
                                                    reason,
                                                  )
                                                }
                                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                                  active
                                                    ? 'bg-sky-100 text-sky-900 border-sky-300'
                                                    : 'bg-white text-stone-600 border-stone-200'
                                                }`}
                                              >
                                                {reason}
                                              </button>
                                            );
                                          })}
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (isScheduling) {
                                              setSchedulingMakeupKey(null);
                                            } else {
                                              setSchedulingMakeupKey(rowScheduleKey);
                                              setMakeupDateInput(getTodayLocalISO());
                                              setMakeupTimeInput(student.time || '15:00');
                                            }
                                          }}
                                          className="min-h-[28px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                        >
                                          <RotateCcw className="w-3 h-3" />
                                          <span>
                                            {isScheduling ? 'Fechar' : 'Marcar reposição'}
                                          </span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {eligibility === 'eligible' && isScheduling && (
                                  <div className="space-y-2 pt-1.5 border-t border-stone-200/70">
                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                                          Dia
                                        </label>
                                        <input
                                          type="date"
                                          aria-label="Data da reposição"
                                          value={makeupDateInput}
                                          onChange={(e) =>
                                            setMakeupDateInput(e.target.value)
                                          }
                                          className="w-full min-h-[34px] rounded-xl border border-stone-200 bg-white px-2 py-1 text-xs font-semibold"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                                          Horário
                                        </label>
                                        <input
                                          type="time"
                                          aria-label="Horário da reposição"
                                          value={makeupTimeInput}
                                          onChange={(e) =>
                                            setMakeupTimeInput(e.target.value)
                                          }
                                          className="w-full min-h-[34px] rounded-xl border border-stone-200 bg-white px-2 py-1 text-xs font-semibold"
                                        />
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleConfirmMakeup(
                                          student,
                                          record,
                                          makeupDateInput,
                                          makeupTimeInput,
                                        )
                                      }
                                      className="w-full min-h-[34px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 text-xs font-bold cursor-pointer"
                                    >
                                      Confirmar reposição
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Aulas dadas no mês — resumo por aluno */}
          <section className="bg-white rounded-3xl border border-stone-200/80 overflow-hidden shadow-2xs">
            <div className="px-4 py-3 bg-stone-50/90 border-b border-stone-200/70">
              <h2 className="text-sm font-extrabold text-stone-900">
                Aulas no mês ({formatMonthLabelBR(calendarMonthKey)})
              </h2>
              <p className="text-[11px] text-stone-500">
                Datas em que cada aluno fez, faltou ou ficou sem aula (toque para abrir)
              </p>
            </div>

            {monthlyAttendanceByStudent.length === 0 ? (
              <p className="p-4 text-xs text-stone-500 text-center">
                Nenhum aluno ativo neste mês.
              </p>
            ) : (
              <div className="divide-y divide-stone-100">
                {monthlyAttendanceByStudent.map(
                  ({
                    student,
                    chips,
                    presentCount,
                    missedCount,
                    noClassCount,
                    packageProgress,
                  }) => (
                    <div key={student.id} className="px-4 py-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student.id)}
                            className="font-bold text-sm text-stone-900 hover:text-amber-700 text-left truncate block cursor-pointer"
                          >
                            {student.name}
                          </button>
                          <p className="text-[11px] text-stone-500">
                            {student.dayOfWeek.split('-')[0]} •{' '}
                            {formatTimeBR(student.time)}
                            {packageProgress.targetLessons !== null && (
                              <span className="ml-1.5 font-bold text-amber-800">
                                • {packageProgress.consumedCount}/{packageProgress.targetLessons}{' '}
                                {packageProgress.plan === 'Pacote Semestral' ? 'sem.' : 'mês'}
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                          {presentCount > 0 && (
                            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              {presentCount} feita(s)
                            </span>
                          )}
                          {missedCount > 0 && (
                            <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              {missedCount} não fez
                            </span>
                          )}
                          {noClassCount > 0 && (
                            <span className="rounded-full bg-stone-100 border border-stone-300 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                              {noClassCount} sem aula
                            </span>
                          )}
                          {presentCount === 0 &&
                            missedCount === 0 &&
                            noClassCount === 0 && (
                              <span className="rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-500">
                                0 registradas
                              </span>
                            )}
                        </div>
                      </div>

                      {chips.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {chips.map((chip) => {
                            const isActiveDate = chip.date === selectedDateISO;
                            const isPendingMakeupChip =
                              chip.kind === 'missed' &&
                              chip.makeupStatus === 'eligible';
                            const isCompletedMakeupChip =
                              chip.kind === 'missed' &&
                              chip.makeupStatus === 'completed';
                            return (
                              <button
                                key={chip.id}
                                type="button"
                                onClick={() => setSelectedDateISO(chip.date)}
                                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                  chip.kind === 'no_class'
                                    ? 'bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200'
                                    : isPendingMakeupChip
                                      ? 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                                      : isCompletedMakeupChip
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                        : chip.kind === 'missed'
                                          ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                          : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                } ${
                                  isActiveDate
                                    ? 'ring-2 ring-amber-500/70 ring-offset-1'
                                    : ''
                                }`}
                              >
                                {chip.kind === 'no_class'
                                  ? '—'
                                  : isPendingMakeupChip
                                    ? '↻'
                                    : isCompletedMakeupChip
                                      ? '↻✓'
                                      : chip.kind === 'missed'
                                        ? '✕'
                                        : chip.isMakeup
                                          ? '✓↻'
                                          : '✓'}{' '}
                                {formatDayMonthBR(chip.date)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ),
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Visão Horários: grade semanal fixa por dia da semana */
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-stone-500">
              Grade semanal de horários
            </p>
            <div className="inline-flex rounded-2xl bg-white border border-stone-200 p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setOnlyToday(false)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  !onlyToday
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Semana toda
              </button>
              <button
                type="button"
                onClick={() => setOnlyToday(true)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  onlyToday
                    ? 'bg-amber-600 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Hoje ({todayWeekday.split('-')[0]})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-3xl border border-stone-200/80 p-4 shadow-2xs">
              <p className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-amber-600" />
                Aulas na semana
              </p>
              <p className="text-2xl font-extrabold text-stone-900 mt-1">
                {students.length}
              </p>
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
                      <span className="font-bold text-sm text-stone-700">
                        {day}
                      </span>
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
                      {dayStudents.length}{' '}
                      {dayStudents.length === 1 ? 'aula' : 'aulas'}
                    </span>
                  </div>

                  {dayStudents.length === 0 ? (
                    <p className="p-4 text-sm text-stone-500 text-center">
                      Nenhuma aula marcada para hoje.
                    </p>
                  ) : (
                    <div className="divide-y divide-stone-100">
                      {dayStudents.map((student) => (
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
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          <div className="rounded-3xl bg-white/80 border border-stone-200/80 p-4 flex items-start gap-3 text-xs text-stone-600">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              Toque em qualquer horário acima para abrir a ficha do aluno. Use a aba{' '}
              <strong>Calendário</strong> ao lado para marcar se o aluno fez ou não a
              aula em cada data.
            </p>
          </div>
        </div>
      )}

      <BulkNoClassModal
        isOpen={isBulkNoClassOpen}
        noClassDates={noClassDates}
        currentMonthKey={calendarMonthKey}
        onClose={() => setIsBulkNoClassOpen(false)}
        onSaveDates={onSetNoClassDates}
      />
    </div>
  );
}
