import { useMemo, useState } from 'react';
import {
  Cake,
  ChevronRight,
  Clock,
  MessageCircle,
  Music,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import type { InstrumentType, Song, Student } from '../types';
import {
  DAYS_OF_WEEK,
  INSTRUMENT_TYPES,
  buildWhatsAppUrl,
  formatSongLabel,
  formatTimeBR,
  getInstrumentStyles,
  getStudentAge,
  getUpcomingBirthdays,
  isLessonPresent,
} from '../utils/date';

interface StudentsTabProps {
  students: Student[];
  songs: Song[];
  onAddStudent: () => void;
  onSelectStudent: (studentId: string) => void;
  onLoadSamples: () => void;
}

type StudentListFilter = 'all' | InstrumentType | 'pendingContent';

export function StudentsTab({
  students,
  songs,
  onAddStudent,
  onSelectStudent,
  onLoadSamples,
}: StudentsTabProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<StudentListFilter>('all');

  const songMap = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);
  const upcomingBirthdays = useMemo(
    () => getUpcomingBirthdays(students, 7),
    [students],
  );
  const pendingContentStudentIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of students) {
      if ((s.history || []).some((rec) => isLessonPresent(rec) && rec.contentPending)) {
        ids.add(s.id);
      }
    }
    return ids;
  }, [students]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = students.filter((student) => {
      if (typeFilter === 'pendingContent') {
        if (!pendingContentStudentIds.has(student.id)) return false;
      } else if (typeFilter !== 'all' && !student.lessonTypes.includes(typeFilter)) {
        return false;
      }
      if (query) {
        const hay = `${student.name} ${student.lessonTypes.join(' ')} ${student.dayOfWeek}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const dayDiff = DAYS_OF_WEEK.indexOf(a.dayOfWeek) - DAYS_OF_WEEK.indexOf(b.dayOfWeek);
      if (dayDiff !== 0) return dayDiff;
      return a.time.localeCompare(b.time);
    });
  }, [students, search, typeFilter, pendingContentStudentIds]);

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Alunos</h1>
          <p className="text-sm text-stone-500">
            {students.length === 0
              ? 'Adicione seus alunos de violão, guitarra e musicalização'
              : `${students.length} ${students.length === 1 ? 'aluno cadastrado' : 'alunos cadastrados'}`}
          </p>
        </div>

        <button
          type="button"
          onClick={onAddStudent}
          className="min-h-[44px] rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-[0.98] transition text-white font-semibold text-sm px-4 py-2.5 inline-flex items-center gap-2 shadow-xs cursor-pointer shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>Adicionar</span>
        </button>
      </div>

      {/* Lembrete de aniversariantes da semana */}
      {upcomingBirthdays.length > 0 && (
        <div className="rounded-3xl bg-amber-50/90 border border-amber-200 px-3.5 py-3 space-y-2 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
            <Cake className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Aniversariantes da semana</span>
          </div>
          <div className="space-y-1.5">
            {upcomingBirthdays.map(({ student, daysUntil, turningAge, dayMonthBR }) => {
              const firstName = student.name.split(' ')[0];
              const msg = `Feliz aniversário, ${firstName}! Tudo de bom e muita música pra você! 🎸🎂`;
              return (
                <div
                  key={student.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white/85 border border-amber-200/70 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => onSelectStudent(student.id)}
                    className="min-w-0 text-left cursor-pointer"
                  >
                    <p className="text-xs font-bold text-stone-900 truncate">
                      {student.name}
                      {turningAge > 0 ? ` • ${turningAge} anos` : ''}
                    </p>
                    <p className="text-[11px] font-semibold text-amber-800">
                      {daysUntil === 0
                        ? `Aniversário hoje! (${dayMonthBR})`
                        : daysUntil === 1
                          ? `Amanhã (${dayMonthBR})`
                          : `Em ${daysUntil} dias (${dayMonthBR})`}
                    </p>
                  </button>
                  <a
                    href={buildWhatsAppUrl(student.whatsapp, msg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[30px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>Parabéns</span>
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Busca e Filtro por Tipo */}
      {students.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-3.5 space-y-2.5 shadow-2xs">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar aluno ou dia da semana..."
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 cursor-pointer ${
                typeFilter === 'all'
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
              }`}
            >
              Todos ({students.length})
            </button>
            {INSTRUMENT_TYPES.map((type) => {
              const count = students.filter((s) => s.lessonTypes.includes(type)).length;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTypeFilter(type)}
                  className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 cursor-pointer ${
                    typeFilter === type
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {type} ({count})
                </button>
              );
            })}
            {pendingContentStudentIds.size > 0 && (
              <button
                type="button"
                onClick={() => setTypeFilter('pendingContent')}
                className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 cursor-pointer ${
                  typeFilter === 'pendingContent'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                Conteúdo pendente ({pendingContentStudentIds.size})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Lista ou Estado Vazio */}
      {students.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Users className="w-7 h-7" />
          </div>
          <div className="max-w-sm mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-stone-900">Nenhum aluno cadastrado ainda</h2>
            <p className="text-sm text-stone-500">
              Cadastre cada aluno com horário, instrumento e acompanhe as músicas de cada aula.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onAddStudent}
              className="w-full sm:w-auto min-h-[46px] rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm px-5 py-2.5 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Adicionar primeiro aluno
            </button>
            <button
              type="button"
              onClick={onLoadSamples}
              className="w-full sm:w-auto min-h-[46px] rounded-2xl border border-stone-200 hover:bg-stone-50 text-stone-700 font-semibold text-sm px-4 py-2.5 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-600" />
              Carregar exemplos
            </button>
          </div>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-3">
          <p className="text-sm font-medium text-stone-700">
            Nenhum aluno encontrado com esse filtro.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setTypeFilter('all');
            }}
            className="rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold px-4 py-2 cursor-pointer"
          >
            Mostrar todos
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredStudents.map((student) => {
            const primaryStyles = getInstrumentStyles(
              student.lessonTypes[0] || student.lessonType,
            );
            const displayAge = getStudentAge(student);
            const activeEntries = student.songProgress.filter((p) => p.status === 'active');
            const completedCount = student.songProgress.filter(
              (p) => p.status === 'completed',
            ).length;
            const activeSongs = activeEntries
              .map((entry) => songMap.get(entry.songId))
              .filter((s): s is Song => Boolean(s));
            const hasContentPending = pendingContentStudentIds.has(student.id);
            const hasPendingMakeup = (student.history || []).some(
              (rec) =>
                rec.attendance === 'missed' &&
                rec.makeupEligibility === 'eligible' &&
                !rec.makeupCompletedDate,
            );

            return (
              <button
                key={student.id}
                type="button"
                onClick={() => onSelectStudent(student.id)}
                className={`w-full text-left bg-white hover:bg-amber-50/30 active:scale-[0.995] transition rounded-3xl border border-stone-200/80 border-l-4 ${primaryStyles.border} p-4 shadow-2xs flex items-center justify-between gap-3 cursor-pointer`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="font-bold text-base text-stone-900 truncate">
                      {student.name}
                    </h3>
                    {displayAge !== '' && (
                      <span className="text-xs font-medium text-stone-500">
                        {displayAge} {displayAge === 1 ? 'ano' : 'anos'}
                      </span>
                    )}
                    {student.lessonTypes.map((type) => {
                      const badgeStyles = getInstrumentStyles(type);
                      return (
                        <span
                          key={type}
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeStyles.badge}`}
                        >
                          {type}
                        </span>
                      );
                    })}
                    {hasContentPending && (
                      <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Conteúdo pendente
                      </span>
                    )}
                    {hasPendingMakeup && (
                      <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                        Reposição
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
                    <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      {student.dayOfWeek} • {formatTimeBR(student.time)} • {student.durationMinutes} min
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-stone-500">
                    <Music className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span className="truncate">
                      {activeSongs.length > 0
                        ? `${activeSongs.map((s) => formatSongLabel(s)).join(', ')}${
                            completedCount > 0 ? ` (+${completedCount} concluída${completedCount > 1 ? 's' : ''})` : ''
                          }`
                        : completedCount > 0
                          ? `${completedCount} ${completedCount === 1 ? 'música concluída' : 'músicas concluídas'}`
                          : 'Nenhuma música selecionada ainda'}
                    </span>
                  </div>
                </div>

                <ChevronRight className="w-5 h-5 text-stone-400 shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {/* Botão flutuante no celular para facilitar cadastro rápido */}
      {students.length > 0 && (
        <button
          type="button"
          onClick={onAddStudent}
          aria-label="Adicionar novo aluno"
          className="md:hidden fixed bottom-20 right-4 z-20 w-14 h-14 rounded-full bg-amber-600 hover:bg-amber-700 text-white shadow-lg shadow-amber-900/20 flex items-center justify-center active:scale-95 transition cursor-pointer"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}
    </div>
  );
}
