import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  Music,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { Song, SongInstrument, SongLevel, Student } from '../types';
import {
  CHORD_COUNT_OPTIONS,
  SONG_INSTRUMENTS,
  SONG_LEVELS,
  STRUMMING_PATTERNS,
  formatCapoLabel,
  formatChordCountLabel,
  formatSongLabel,
  getInstrumentStyles,
  getSongLevelStyles,
  normalizeExternalUrl,
} from '../utils/date';

interface SongsTabProps {
  songs: Song[];
  students: Student[];
  onAddSong: () => void;
  onEditSong: (song: Song) => void;
  onDeleteSong: (songId: string) => void;
  onLoadSamples: () => void;
}

type InstrumentFilter = 'all' | SongInstrument;
type LevelFilter = 'all' | SongLevel;
type ChordFilter = 'all' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9plus';
type BarreFilter = 'all' | 'with' | 'without';
type SortOption = 'recent' | 'chordsAsc' | 'alpha';

const STANDARD_STRUMMING_SET = new Set(
  STRUMMING_PATTERNS.filter((p) => p !== 'Outros').map((p) => p.toLowerCase()),
);

export function SongsTab({
  songs,
  students,
  onAddSong,
  onEditSong,
  onDeleteSong,
  onLoadSamples,
}: SongsTabProps) {
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [instrumentFilter, setInstrumentFilter] = useState<InstrumentFilter>('all');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [strummingFilter, setStrummingFilter] = useState<string>('all');
  const [chordFilter, setChordFilter] = useState<ChordFilter>('all');
  const [barreFilter, setBarreFilter] = useState<BarreFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const studentUsageMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const student of students) {
      const activeIds = student.songProgress
        .filter((p) => p.status === 'active')
        .map((p) => p.songId);
      const uniqueIds = new Set([...activeIds, ...student.nextLessonSongIds]);
      for (const id of uniqueIds) {
        map.set(id, (map.get(id) || 0) + 1);
      }
    }
    return map;
  }, [students]);

  const filteredSongs = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = songs.filter((song) => {
      if (query) {
        const hay = `${song.title} ${song.artist} ${song.instruments.join(' ')} ${song.level} ${song.strumming || ''} ${song.chords || ''} ${song.musicalKey || ''} ${song.hasBarre ? 'pestana' : ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }

      if (instrumentFilter !== 'all' && !song.instruments.includes(instrumentFilter)) {
        return false;
      }

      if (levelFilter !== 'all' && song.level !== levelFilter) {
        return false;
      }

      if (instrumentFilter !== 'Guitarra') {
        if (strummingFilter !== 'all') {
          const songStrumming = (song.strumming || '').trim();
          if (strummingFilter === 'Outros') {
            if (
              !songStrumming ||
              STANDARD_STRUMMING_SET.has(songStrumming.toLowerCase())
            ) {
              return false;
            }
          } else if (songStrumming.toLowerCase() !== strummingFilter.toLowerCase()) {
            return false;
          }
        }

        if (chordFilter !== 'all') {
          const count = song.chordCount;
          if (typeof count !== 'number') return false;
          if (chordFilter === '9plus') {
            if (count < 9) return false;
          } else if (count !== Number(chordFilter)) {
            return false;
          }
        }

        if (barreFilter === 'with' && !song.hasBarre) return false;
        if (barreFilter === 'without' && song.hasBarre) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'chordsAsc') {
      sorted.sort((a, b) => {
        const aCount = typeof a.chordCount === 'number' ? a.chordCount : 999;
        const bCount = typeof b.chordCount === 'number' ? b.chordCount : 999;
        return aCount - bCount || a.title.localeCompare(b.title);
      });
    } else if (sortBy === 'alpha') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return sorted;
  }, [
    songs,
    search,
    instrumentFilter,
    levelFilter,
    strummingFilter,
    chordFilter,
    barreFilter,
    sortBy,
  ]);

  const activeFilterCount =
    (instrumentFilter !== 'all' ? 1 : 0) +
    (levelFilter !== 'all' ? 1 : 0) +
    (strummingFilter !== 'all' ? 1 : 0) +
    (chordFilter !== 'all' ? 1 : 0) +
    (barreFilter !== 'all' ? 1 : 0);

  const hasActiveFilters = search.trim() !== '' || activeFilterCount > 0;

  const clearFilters = () => {
    setSearch('');
    setInstrumentFilter('all');
    setLevelFilter('all');
    setStrummingFilter('all');
    setChordFilter('all');
    setBarreFilter('all');
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Músicas</h1>
          <p className="text-sm text-stone-500">
            {songs.length === 0
              ? 'Organize seu repertório de violão e guitarra'
              : `${songs.length} ${songs.length === 1 ? 'música cadastrada' : 'músicas cadastradas'}`}
          </p>
        </div>

        <button
          type="button"
          onClick={onAddSong}
          className="min-h-[44px] rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-[0.98] transition text-white font-semibold text-sm px-4 py-2.5 inline-flex items-center gap-2 shadow-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Música</span>
        </button>
      </div>

      {/* Busca, Ordenação e Menu Retrátil de Filtros */}
      {songs.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-3.5 space-y-2.5 shadow-2xs">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, artista, batida ou acorde..."
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((prev) => !prev)}
              className={`min-h-[42px] rounded-2xl border px-3.5 py-2 text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                filtersOpen || activeFilterCount > 0
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-600" />
              <span>Filtros</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-amber-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 leading-none">
                  {activeFilterCount}
                </span>
              )}
              {filtersOpen ? (
                <ChevronUp className="w-4 h-4 text-stone-500" />
              ) : (
                <ChevronDown className="w-4 h-4 text-stone-500" />
              )}
            </button>

            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-4 h-4 text-stone-400 shrink-0 hidden sm:block" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Ordenar músicas"
                className="min-h-[42px] rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs sm:text-sm font-medium text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="recent">Mais recentes</option>
                <option value="chordsAsc">Menos acordes</option>
                <option value="alpha">Ordem alfabética</option>
              </select>
            </div>
          </div>

          {!filtersOpen && activeFilterCount > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-amber-50/70 border border-amber-200/70 px-3 py-2 text-xs">
              <span className="font-semibold text-amber-900 truncate">
                Filtros ativos ({activeFilterCount})
              </span>
              <button
                type="button"
                onClick={clearFilters}
                className="font-bold text-amber-700 hover:text-amber-900 cursor-pointer shrink-0"
              >
                Limpar
              </button>
            </div>
          )}

          {/* Menu retrátil de Filtros */}
          {filtersOpen && (
            <div className="pt-2.5 border-t border-stone-100 space-y-3">
              {/* Filtro por Instrumento & Nível */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
                    Instrumento
                  </p>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setInstrumentFilter('all')}
                      className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                        instrumentFilter === 'all'
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      Todos
                    </button>
                    {SONG_INSTRUMENTS.map((inst) => (
                      <button
                        key={inst}
                        type="button"
                        onClick={() => {
                          setInstrumentFilter(inst);
                          if (inst === 'Guitarra') {
                            setStrummingFilter('all');
                            setChordFilter('all');
                            setBarreFilter('all');
                          }
                        }}
                        className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                          instrumentFilter === inst
                            ? inst === 'Guitarra'
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-amber-600 text-white border-amber-600'
                            : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {inst}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
                    Nível da música
                  </p>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setLevelFilter('all')}
                      className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                        levelFilter === 'all'
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      Todos
                    </button>
                    {SONG_LEVELS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setLevelFilter(lvl)}
                        className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                          levelFilter === lvl
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Filtros de Violão: Batida, Acordes e Pestana */}
              {instrumentFilter !== 'Guitarra' && (
                <div className="space-y-2.5 pt-2 border-t border-stone-100">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
                      Batida (Violão)
                    </p>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setStrummingFilter('all')}
                        className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                          strummingFilter === 'all'
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        Todas
                      </button>
                      {STRUMMING_PATTERNS.map((pattern) => (
                        <button
                          key={pattern}
                          type="button"
                          onClick={() => setStrummingFilter(pattern)}
                          className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                            strummingFilter === pattern
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          {pattern}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
                      Acordes (Violão)
                    </p>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setChordFilter('all')}
                        className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-semibold border shrink-0 transition cursor-pointer ${
                          chordFilter === 'all'
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                        }`}
                      >
                        Todos
                      </button>
                      {CHORD_COUNT_OPTIONS.map((opt) => {
                        const key: ChordFilter =
                          opt.value === 9 ? '9plus' : (String(opt.value) as ChordFilter);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setChordFilter(key)}
                            className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-semibold border shrink-0 transition cursor-pointer ${
                              chordFilter === key
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
                      Pestana (Violão)
                    </p>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {(
                        [
                          ['all', 'Todas'],
                          ['with', 'Com pestana'],
                          ['without', 'Sem pestana'],
                        ] as Array<[BarreFilter, string]>
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setBarreFilter(key)}
                          className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                            barreFilter === key
                              ? 'bg-orange-100 text-orange-900 border-orange-300'
                              : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeFilterCount > 0 && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs font-semibold text-amber-700 hover:text-amber-900 cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Lista ou Estado Vazio */}
      {songs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Music className="w-7 h-7" />
          </div>
          <div className="max-w-sm mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-stone-900">Seu repertório está vazio</h2>
            <p className="text-sm text-stone-500">
              Cadastre músicas de <strong>Violão</strong> e <strong>Guitarra</strong> por nível,
              batida e acordes para usar com seus alunos.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onAddSong}
              className="w-full sm:w-auto min-h-[46px] rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm px-5 py-2.5 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Adicionar primeira música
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
      ) : filteredSongs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-3">
          <p className="text-sm font-medium text-stone-700">
            Nenhuma música encontrada com esses filtros.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold px-4 py-2 cursor-pointer"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredSongs.map((song) => {
            const usedCount = studentUsageMap.get(song.id) || 0;
            const isConfirming = confirmDeleteId === song.id;
            const chordLabel = formatChordCountLabel(song.chordCount);
            const capoLabel = formatCapoLabel(song.capo);
            const refUrl = normalizeExternalUrl(song.referenceUrl);

            return (
              <div
                key={song.id}
                className="bg-white rounded-3xl border border-stone-200/80 p-4 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-base text-stone-900 leading-snug">
                      {formatSongLabel(song)}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditSong(song)}
                        aria-label={`Editar ${song.title}`}
                        className="w-9 h-9 rounded-xl hover:bg-stone-100 text-stone-500 hover:text-stone-800 flex items-center justify-center cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId(isConfirming ? null : song.id)
                        }
                        aria-label={`Excluir ${song.title}`}
                        className="w-9 h-9 rounded-xl hover:bg-rose-50 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {song.instruments.map((inst) => {
                      const styles = getInstrumentStyles(inst);
                      return (
                        <span
                          key={inst}
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${styles.badge}`}
                        >
                          {inst}
                        </span>
                      );
                    })}
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getSongLevelStyles(song.level)}`}
                    >
                      {song.level}
                    </span>
                    {song.strumming && (
                      <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700">
                        Batida: {song.strumming}
                      </span>
                    )}
                    {chordLabel && (
                      <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        {chordLabel}
                      </span>
                    )}
                    {song.hasBarre && (
                      <span className="inline-flex items-center rounded-full bg-orange-100 border border-orange-200 px-2.5 py-0.5 text-[11px] font-bold text-orange-900">
                        Pestana
                      </span>
                    )}
                    {song.musicalKey && (
                      <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                        Tom: {song.musicalKey}
                      </span>
                    )}
                    {capoLabel && (
                      <span className="inline-flex items-center rounded-full bg-violet-50 border border-violet-200 px-2.5 py-0.5 text-[11px] font-bold text-violet-800">
                        {capoLabel}
                      </span>
                    )}
                    {usedCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <Users className="w-3 h-3" />
                        {usedCount} {usedCount === 1 ? 'aluno' : 'alunos'}
                      </span>
                    )}
                    {refUrl && (
                      <a
                        href={refUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-indigo-50 hover:bg-indigo-100/70 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800 transition"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Cifra / Vídeo</span>
                      </a>
                    )}
                  </div>

                  {song.chords && (
                    <p className="text-xs text-stone-600">
                      <span className="font-semibold text-stone-700">Acordes:</span> {song.chords}
                    </p>
                  )}
                  {song.notes && (
                    <p className="text-xs text-stone-500 line-clamp-2">{song.notes}</p>
                  )}
                </div>

                {isConfirming && (
                  <div className="rounded-2xl bg-rose-50 border border-rose-200 p-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-rose-800">
                      Excluir esta música?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-xl text-xs font-semibold text-stone-700 bg-white border border-stone-200 cursor-pointer"
                      >
                        Não
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteSong(song.id);
                        }}
                        className="px-2.5 py-1 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 cursor-pointer"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
