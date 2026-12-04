import { useEffect, useState } from 'react';
import {
  Award,
  Cake,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  ExternalLink,
  Link2,
  MessageCircle,
  Music,
  RotateCcw,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { Song, Student } from '../types';
import {
  buildWhatsAppUrl,
  formatCapoLabel,
  formatChordCountLabel,
  formatDateBR,
  formatMonthLabelBR,
  formatSongLabel,
  formatTimeBR,
  formatTimeWithTeacher,
  formatWeeksLabel,
  getInstrumentStyles,
  getPerformanceStyles,
  getPlaylistPlatformLabel,
  getStudentAge,
  normalizeExternalUrl,
} from '../utils/date';

const PROFILE_FUTURE_PREVIEW_LIMIT = 8;

interface StudentProfileModalProps {
  isOpen: boolean;
  student: Student;
  songs: Song[];
  onClose: () => void;
  onEditStudent: () => void;
  onCompleteSong: (entryId: string) => void;
  onReopenSong: (entryId: string) => void;
}

export function StudentProfileModal({
  isOpen,
  student,
  songs,
  onClose,
  onEditStudent,
  onCompleteSong,
  onReopenSong,
}: StudentProfileModalProps) {
  const [showAllFuture, setShowAllFuture] = useState(false);

  useEffect(() => {
    setShowAllFuture(false);
  }, [student.id, isOpen]);

  if (!isOpen) return null;

  const songMap = new Map(songs.map((s) => [s.id, s]));
  const displayAge = getStudentAge(student);
  const tenureLabel = formatTimeWithTeacher(student.startedMonth);

  const activeEntries = student.songProgress.filter(
    (entry) => entry.status === 'active' && songMap.has(entry.songId),
  );

  const futureLibrarySongs = student.futureSongIds
    .map((id) => songMap.get(id))
    .filter((s): s is Song => Boolean(s));

  const totalFutureSongs = futureLibrarySongs.length + student.futureSongsCustom.length;
  const visibleFutureLibrarySongs = showAllFuture
    ? futureLibrarySongs
    : futureLibrarySongs.slice(0, PROFILE_FUTURE_PREVIEW_LIMIT);
  const remainingCustomSlots = showAllFuture
    ? student.futureSongsCustom.length
    : Math.max(0, PROFILE_FUTURE_PREVIEW_LIMIT - visibleFutureLibrarySongs.length);
  const visibleFutureCustomSongs = student.futureSongsCustom.slice(0, remainingCustomSlots);

  const completedEntries = student.songProgress
    .filter((entry) => entry.status === 'completed' && songMap.has(entry.songId))
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));

  const futurePlaylistHref = normalizeExternalUrl(student.futurePlaylistUrl);
  const playlistPlatform = getPlaylistPlatformLabel(student.futurePlaylistUrl);

  const hasAnyRepertoire =
    activeEntries.length > 0 ||
    futureLibrarySongs.length > 0 ||
    student.futureSongsCustom.length > 0 ||
    Boolean(futurePlaylistHref) ||
    completedEntries.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-stone-900 truncate">Ficha do Aluno</h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onEditStudent}
              className="min-h-[36px] rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 text-xs font-bold text-amber-900 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-amber-700" />
              <span>Editar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center text-stone-500 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Corpo com rolagem */}
        <div className="overflow-y-auto p-5 space-y-5">
          {/* Dados do aluno */}
          <div className="rounded-3xl bg-stone-50 border border-stone-200/80 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Nome do Aluno
                </p>
                <p className="text-lg font-extrabold text-stone-900 leading-snug mt-0.5">
                  {student.name}
                </p>
              </div>
              {displayAge !== '' && (
                <span className="inline-flex items-center rounded-full bg-white border border-stone-200 px-3 py-1 text-xs font-bold text-stone-700">
                  {displayAge} {displayAge === 1 ? 'ano' : 'anos'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {student.lessonTypes.map((type) => {
                const styles = getInstrumentStyles(type);
                return (
                  <span
                    key={type}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${styles.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${styles.dot}`} />
                    {type}
                  </span>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-200/70">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  Dia
                </p>
                <p className="text-xs font-bold text-stone-800 mt-0.5 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="truncate">{student.dayOfWeek}</span>
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  Horário
                </p>
                <p className="text-xs font-bold text-stone-800 mt-0.5 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>{formatTimeBR(student.time)}</span>
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  Duração
                </p>
                <p className="text-xs font-bold text-stone-800 mt-0.5">
                  {student.durationMinutes} min
                </p>
              </div>
            </div>

            {(student.birthDate || student.startedMonth || student.whatsapp) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-stone-200/70">
                {student.birthDate && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                      Aniversário
                    </p>
                    <p className="text-xs font-bold text-stone-800 mt-0.5 flex items-center gap-1">
                      <Cake className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{formatDateBR(student.birthDate)}</span>
                    </p>
                  </div>
                )}
                {student.startedMonth && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                      Início das aulas
                    </p>
                    <p className="text-xs font-bold text-stone-800 mt-0.5">
                      {formatMonthLabelBR(student.startedMonth)}
                      {tenureLabel ? ` (${tenureLabel})` : ''}
                    </p>
                  </div>
                )}
                {student.whatsapp && (
                  <div className="sm:col-span-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                      WhatsApp
                    </p>
                    <a
                      href={buildWhatsAppUrl(student.whatsapp, `Olá! Tudo bem?`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-emerald-700 hover:underline mt-0.5 inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{student.whatsapp}</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Seção Repertório */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Music className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">Repertório</h3>
                <p className="text-xs text-stone-500">
                  Músicas trabalhadas, repertório futuro e tempo desde o início
                </p>
              </div>
            </div>

            {!hasAnyRepertoire ? (
              <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 p-4 text-center">
                <p className="text-sm text-stone-500">
                  Nenhuma música adicionada ao repertório deste aluno ainda.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Em andamento */}
                {activeEntries.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      Em andamento ({activeEntries.length})
                    </p>
                    {activeEntries.map((entry) => {
                      const song = songMap.get(entry.songId);
                      if (!song) return null;
                      const effectiveKey = entry.customKey || song.musicalKey || '';
                      const effectiveCapo =
                        typeof entry.customCapo === 'number'
                          ? entry.customCapo
                          : song.capo;
                      const capoLabel = formatCapoLabel(effectiveCapo);
                      const refUrl = normalizeExternalUrl(song.referenceUrl);

                      return (
                        <div
                          key={entry.id}
                          className="rounded-2xl border border-stone-200 bg-white p-3.5 flex items-center justify-between gap-2.5 shadow-2xs"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-bold text-sm text-stone-900">
                                {formatSongLabel(song)}
                              </span>
                              {entry.guitarRole && (
                                <span className="inline-flex items-center rounded-md bg-indigo-100 border border-indigo-200 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                                  {entry.guitarRole}
                                </span>
                              )}
                              {effectiveKey && (
                                <span className="inline-flex items-center rounded-md bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                                  Tom: {effectiveKey}
                                </span>
                              )}
                              {capoLabel && (
                                <span className="inline-flex items-center rounded-md bg-violet-50 border border-violet-200 px-1.5 py-0.5 text-[10px] font-bold text-violet-800">
                                  {capoLabel}
                                </span>
                              )}
                              <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2 py-0.5">
                                {formatDateBR(entry.startedAt)} ({formatWeeksLabel(entry.startedAt)})
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-[11px] text-stone-500">
                                {[
                                  song.instruments.join(' / '),
                                  song.level,
                                  song.strumming ? `Batida: ${song.strumming}` : '',
                                  formatChordCountLabel(song.chordCount),
                                  song.hasBarre ? 'Pestana' : '',
                                ]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </p>
                              {refUrl && (
                                <a
                                  href={refUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 text-[11px] font-bold text-indigo-700 hover:underline"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>Cifra / Vídeo</span>
                                </a>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onCompleteSong(entry.id)}
                            className="min-h-[34px] rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 text-xs font-bold text-emerald-800 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Concluir</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Repertório Futuro */}
                {(futureLibrarySongs.length > 0 ||
                  student.futureSongsCustom.length > 0 ||
                  Boolean(futurePlaylistHref)) && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>
                        Repertório Futuro (
                        {futureLibrarySongs.length + student.futureSongsCustom.length})
                      </span>
                    </p>
                    <div className="space-y-1.5">
                      {futurePlaylistHref && (
                        <a
                          href={futurePlaylistHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition ${
                            playlistPlatform.isSpotify
                              ? 'bg-emerald-50/70 hover:bg-emerald-100/70 border-emerald-200 text-emerald-900'
                              : 'bg-amber-50/70 hover:bg-amber-100/70 border-amber-200 text-amber-900'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Link2
                              className={`w-4 h-4 shrink-0 ${
                                playlistPlatform.isSpotify ? 'text-emerald-600' : 'text-amber-600'
                              }`}
                            />
                            <span className="text-xs font-bold truncate">
                              {playlistPlatform.label}
                            </span>
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        </a>
                      )}
                      {visibleFutureLibrarySongs.map((song) => (
                        <div
                          key={song.id}
                          className="rounded-2xl border border-amber-200/70 bg-amber-50/50 px-3.5 py-2.5"
                        >
                          <p className="text-sm font-bold text-stone-900 break-words">
                            {formatSongLabel(song)}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {[song.instruments.join(' / '), song.level]
                              .filter(Boolean)
                              .join(' • ')}
                          </p>
                        </div>
                      ))}
                      {visibleFutureCustomSongs.map((item, idx) => (
                        <div
                          key={`${item}-${idx}`}
                          className="rounded-2xl border border-amber-200/70 bg-amber-50/50 px-3.5 py-2.5 text-sm font-semibold text-stone-800 break-words"
                        >
                          {item}
                        </div>
                      ))}
                      {totalFutureSongs > PROFILE_FUTURE_PREVIEW_LIMIT && (
                        <button
                          type="button"
                          onClick={() => setShowAllFuture((prev) => !prev)}
                          className="w-full min-h-[36px] rounded-xl border border-amber-200/80 bg-amber-50/40 hover:bg-amber-100/60 text-amber-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {showAllFuture ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              <span>Mostrar menos</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              <span>Ver todas as {totalFutureSongs} músicas</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Concluídas */}
                {completedEntries.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Concluídas ({completedEntries.length})</span>
                    </p>
                    {completedEntries.map((entry) => {
                      const song = songMap.get(entry.songId);
                      if (!song) return null;
                      const perf = entry.performance || 'Satisfatória';
                      const perfStyles = getPerformanceStyles(perf);

                      return (
                        <div
                          key={entry.id}
                          className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-sm text-stone-900">
                                {formatSongLabel(song)}
                              </span>
                              {entry.guitarRole && (
                                <span className="inline-flex items-center rounded-md bg-indigo-100 border border-indigo-200 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                                  {entry.guitarRole}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-stone-500">
                              {formatDateBR(entry.startedAt)}
                              {entry.completedAt ? ` → ${formatDateBR(entry.completedAt)}` : ''}{' '}
                              ({formatWeeksLabel(entry.startedAt, entry.completedAt)})
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onCompleteSong(entry.id)}
                              className={`min-h-[30px] rounded-full border px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${perfStyles.badge}`}
                            >
                              {perf}
                            </button>
                            <button
                              type="button"
                              onClick={() => onReopenSong(entry.id)}
                              title="Retomar música"
                              aria-label={`Retomar ${song.title}`}
                              className="w-7 h-7 rounded-full hover:bg-stone-200/70 text-stone-500 hover:text-stone-800 flex items-center justify-center cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
