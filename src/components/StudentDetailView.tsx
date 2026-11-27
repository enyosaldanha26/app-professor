import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  History,
  ListMusic,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { Song, Student } from '../types';
import {
  createId,
  formatDateBR,
  formatSongLabel,
  formatTimeBR,
  getInstrumentStyles,
  getTodayLocalISO,
  getTodayWeekdayBR,
} from '../utils/date';

interface StudentDetailViewProps {
  student: Student;
  songs: Song[];
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onUpdateStudent: (updated: Student) => void;
  onOpenSongPicker: (target: 'working' | 'next') => void;
  onQuickCreateSongFromTodo: (itemText: string, index: number) => void;
  onNotify: (message: string) => void;
}

export function StudentDetailView({
  student,
  songs,
  onBack,
  onEdit,
  onDelete,
  onUpdateStudent,
  onOpenSongPicker,
  onQuickCreateSongFromTodo,
  onNotify,
}: StudentDetailViewProps) {
  const [nextSongInput, setNextSongInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const styles = getInstrumentStyles(student.lessonType);
  const todayISO = getTodayLocalISO();
  const todayBR = formatDateBR(todayISO);
  const todayWeekday = getTodayWeekdayBR();

  const songMap = new Map(songs.map((s) => [s.id, s]));

  const workingSongs = student.workingSongIds
    .map((id) => songMap.get(id))
    .filter((s): s is Song => Boolean(s));

  const nextSongsFromLibrary = student.nextLessonSongIds
    .map((id) => songMap.get(id))
    .filter((s): s is Song => Boolean(s));

  const handleRemoveWorkingSong = (songId: string) => {
    onUpdateStudent({
      ...student,
      workingSongIds: student.workingSongIds.filter((id) => id !== songId),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRemoveNextLibrarySong = (songId: string) => {
    onUpdateStudent({
      ...student,
      nextLessonSongIds: student.nextLessonSongIds.filter((id) => id !== songId),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddNextTodo = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = nextSongInput.trim();
    if (!trimmed) return;
    onUpdateStudent({
      ...student,
      nextLessonToLearn: [...student.nextLessonToLearn, trimmed],
      updatedAt: new Date().toISOString(),
    });
    setNextSongInput('');
  };

  const handleRemoveNextTodo = (index: number) => {
    onUpdateStudent({
      ...student,
      nextLessonToLearn: student.nextLessonToLearn.filter((_, idx) => idx !== index),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveToHistory = () => {
    const newRecord = {
      id: createId('hist'),
      date: todayISO,
      songIds: [...student.workingSongIds],
      notes: student.lessonNotes,
      nextLessonSongIds: [...student.nextLessonSongIds],
      nextLessonToLearn: [...student.nextLessonToLearn],
      nextLessonNotes: student.nextLessonNotes,
    };

    onUpdateStudent({
      ...student,
      history: [newRecord, ...student.history],
      updatedAt: new Date().toISOString(),
    });
    onNotify(`Aula de ${todayBR} salva no histórico!`);
  };

  return (
    <div className="space-y-4">
      {/* Topo com Voltar / Editar / Excluir */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] rounded-2xl bg-white border border-stone-200 hover:bg-stone-50 px-3.5 py-2 text-sm font-semibold text-stone-700 inline-flex items-center gap-2 shadow-2xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Alunos</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="min-h-[42px] rounded-2xl bg-white border border-stone-200 hover:bg-stone-50 px-3.5 py-2 text-sm font-semibold text-stone-700 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Edit3 className="w-4 h-4 text-amber-600" />
            <span>Editar</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete((prev) => !prev)}
            aria-label="Excluir aluno"
            className="min-h-[42px] w-[42px] rounded-2xl bg-white border border-stone-200 hover:bg-rose-50 hover:border-rose-200 text-stone-500 hover:text-rose-600 flex items-center justify-center shadow-2xs cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {confirmDelete && (
        <div className="rounded-3xl bg-rose-50 border border-rose-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm font-semibold text-rose-900">
            Tem certeza que deseja excluir <strong>{student.name}</strong>?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-xl bg-white border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Confirmar exclusão
            </button>
          </div>
        </div>
      )}

      {/* Ficha principal do Aluno */}
      <section className={`bg-white rounded-3xl border border-stone-200/80 border-l-4 ${styles.border} p-5 shadow-2xs space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Nome do Aluno
            </p>
            <h1 className="text-2xl font-extrabold text-stone-900 leading-tight mt-0.5">
              {student.name}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {student.age !== '' && (
              <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-3 py-1 text-xs font-bold text-stone-700">
                Idade: {student.age} {student.age === 1 ? 'ano' : 'anos'}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${styles.badge}`}
            >
              <span className={`w-2 h-2 rounded-full ${styles.dot}`} />
              {student.lessonType}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-stone-100">
          <div className="rounded-2xl bg-stone-50 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
              Dia da aula
            </p>
            <p className="text-sm font-bold text-stone-800 mt-0.5 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-amber-600" />
              {student.dayOfWeek}
            </p>
          </div>

          <div className="rounded-2xl bg-stone-50 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
              Horário
            </p>
            <p className="text-sm font-bold text-stone-800 mt-0.5 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-600" />
              {formatTimeBR(student.time)}
            </p>
          </div>

          <div className="rounded-2xl bg-stone-50 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
              Duração
            </p>
            <p className="text-sm font-bold text-stone-800 mt-0.5">
              {student.durationMinutes} min
            </p>
          </div>
        </div>
      </section>

      {/* Barra Data de Hoje + Salvar no histórico */}
      <section className="bg-amber-50/90 rounded-3xl border border-amber-200/80 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
            Data de hoje
          </p>
          <p className="text-base font-extrabold text-stone-900">
            {todayBR}{' '}
            <span className="text-sm font-semibold text-stone-600">({todayWeekday})</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveToHistory}
          className="min-h-[44px] rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-[0.99] transition text-white font-semibold text-sm px-4 py-2.5 inline-flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Salvar no histórico</span>
        </button>
      </section>

      {/* Conteúdo da aula */}
      <section className="bg-white rounded-3xl border border-stone-200/80 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Conteúdo da aula</h2>
              <p className="text-xs text-stone-500">
                Selecione as músicas que o aluno está trabalhando
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenSongPicker('working')}
            className="min-h-[42px] rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs sm:text-sm px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Selecionar música</span>
          </button>
        </div>

        {workingSongs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 p-4 text-center">
            <p className="text-sm text-stone-500">
              Nenhuma música selecionada para este aluno ainda.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {workingSongs.map((song) => (
              <div
                key={song.id}
                className="rounded-2xl border border-stone-200 bg-stone-50/60 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-stone-900 truncate">
                    {formatSongLabel(song)}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-md bg-white border border-stone-200 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                      {song.rhythm}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-amber-100/90 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      {song.chordCount === 1 ? '1 acorde' : `${song.chordCount} acordes`}
                    </span>
                    {song.chords && (
                      <span className="text-[11px] text-stone-500">{song.chords}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveWorkingSong(song.id)}
                  aria-label={`Remover ${song.title}`}
                  className="w-8 h-8 rounded-full hover:bg-rose-50 text-stone-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1.5">
            Anotações do conteúdo / evolução de hoje
          </label>
          <textarea
            rows={3}
            value={student.lessonNotes}
            onChange={(e) =>
              onUpdateStudent({
                ...student,
                lessonNotes: e.target.value,
                updatedAt: new Date().toISOString(),
              })
            }
            placeholder="Ex: Treinou troca de acordes G -> Em, batida pop rock, postura da mão esquerda..."
            className="w-full rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
      </section>

      {/* Próxima aula */}
      <section className="bg-white rounded-3xl border border-stone-200/80 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <ListMusic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Próxima aula</h2>
              <p className="text-xs text-stone-500">
                Músicas que você precisa tirar e trazer na próxima aula
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenSongPicker('next')}
            className="min-h-[40px] rounded-2xl border border-stone-200 hover:bg-stone-50 text-stone-700 font-semibold text-xs px-3.5 py-2 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-600" />
            <span>Escolher do repertório</span>
          </button>
        </div>

        {/* Adicionar rápido música para tirar */}
        <form onSubmit={handleAddNextTodo} className="flex gap-2">
          <input
            type="text"
            value={nextSongInput}
            onChange={(e) => setNextSongInput(e.target.value)}
            placeholder="Música para tirar e trazer (ex: Mulher de Fases - Raimundos)"
            className="flex-1 min-h-[46px] rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            type="submit"
            className="min-h-[46px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm px-4 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Adicionar</span>
          </button>
        </form>

        {/* Lista de músicas para tirar */}
        {student.nextLessonToLearn.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Tirar para trazer
            </p>
            {student.nextLessonToLearn.map((item, idx) => (
              <div
                key={`${item}-${idx}`}
                className="rounded-2xl border border-indigo-200/70 bg-indigo-50/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-sm font-semibold text-stone-800">{item}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onQuickCreateSongFromTodo(item, idx)}
                    className="px-2.5 py-1 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-100/70 text-[11px] font-semibold text-indigo-700 cursor-pointer"
                  >
                    Cadastrar em Músicas
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveNextTodo(idx)}
                    aria-label={`Remover ${item}`}
                    className="w-7 h-7 rounded-full hover:bg-rose-100 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Músicas já cadastradas vinculadas à próxima aula */}
        {nextSongsFromLibrary.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Do repertório para a próxima aula
            </p>
            {nextSongsFromLibrary.map((song) => (
              <div
                key={song.id}
                className="rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900 truncate">
                    {formatSongLabel(song)}
                  </p>
                  <p className="text-xs text-stone-500">
                    {song.rhythm} • {song.chordCount}{' '}
                    {song.chordCount === 1 ? 'acorde' : 'acordes'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveNextLibrarySong(song.id)}
                  aria-label={`Remover ${song.title}`}
                  className="w-8 h-8 rounded-full hover:bg-rose-50 text-stone-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1.5">
            Lembretes para a próxima aula
          </label>
          <textarea
            rows={2}
            value={student.nextLessonNotes}
            onChange={(e) =>
              onUpdateStudent({
                ...student,
                nextLessonNotes: e.target.value,
                updatedAt: new Date().toISOString(),
              })
            }
            placeholder="Ex: Imprimir cifra simplificada, levar palheta nova..."
            className="w-full rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
      </section>

      {/* Histórico de aulas (acordeão) */}
      {student.history.length > 0 && (
        <section className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs overflow-hidden">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-stone-50/60 transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-amber-600" />
              <span className="font-bold text-sm text-stone-900">
                Histórico de aulas ({student.history.length})
              </span>
            </div>
            {historyOpen ? (
              <ChevronUp className="w-5 h-5 text-stone-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-stone-400" />
            )}
          </button>

          {historyOpen && (
            <div className="px-5 pb-5 space-y-3 border-t border-stone-100 pt-3">
              {student.history.map((record) => {
                const recordSongs = record.songIds
                  .map((id) => songMap.get(id))
                  .filter((s): s is Song => Boolean(s));

                return (
                  <div
                    key={record.id}
                    className="rounded-2xl bg-stone-50 border border-stone-200/70 p-3.5 space-y-1.5"
                  >
                    <p className="text-xs font-extrabold text-amber-700">
                      {formatDateBR(record.date)}
                    </p>
                    {recordSongs.length > 0 && (
                      <p className="text-xs text-stone-700">
                        <strong>Músicas:</strong>{' '}
                        {recordSongs.map((s) => formatSongLabel(s)).join(', ')}
                      </p>
                    )}
                    {record.notes && (
                      <p className="text-xs text-stone-600 whitespace-pre-line">{record.notes}</p>
                    )}
                    {record.nextLessonToLearn.length > 0 && (
                      <p className="text-xs text-indigo-700">
                        <strong>Próxima aula:</strong> {record.nextLessonToLearn.join(', ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
