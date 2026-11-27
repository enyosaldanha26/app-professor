import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Edit3,
  Music,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { Song, Student } from '../types';
import { formatSongLabel } from '../utils/date';

interface SongsTabProps {
  songs: Song[];
  students: Student[];
  availableRhythms: string[];
  onAddSong: () => void;
  onEditSong: (song: Song) => void;
  onDeleteSong: (songId: string) => void;
  onLoadSamples: () => void;
}

type ChordFilter = 'all' | 'upTo3' | '4' | '5to6' | '7plus';
type SortOption = 'recent' | 'chordsAsc' | 'alpha';

export function SongsTab({
  songs,
  students,
  availableRhythms,
  onAddSong,
  onEditSong,
  onDeleteSong,
  onLoadSamples,
}: SongsTabProps) {
  const [search, setSearch] = useState('');
  const [rhythmFilter, setRhythmFilter] = useState('all');
  const [chordFilter, setChordFilter] = useState<ChordFilter>('all');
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

  const filterRhythms = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of availableRhythms) {
      if (r.trim()) map.set(r.trim().toLowerCase(), r.trim());
    }
    for (const s of songs) {
      if (s.rhythm.trim()) map.set(s.rhythm.trim().toLowerCase(), s.rhythm.trim());
    }
    return Array.from(map.values());
  }, [availableRhythms, songs]);

  const filteredSongs = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = songs.filter((song) => {
      if (query) {
        const hay = `${song.title} ${song.artist} ${song.rhythm} ${song.chords || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (rhythmFilter !== 'all' && song.rhythm.toLowerCase() !== rhythmFilter.toLowerCase()) {
        return false;
      }
      if (chordFilter === 'upTo3' && song.chordCount > 3) return false;
      if (chordFilter === '4' && song.chordCount !== 4) return false;
      if (chordFilter === '5to6' && (song.chordCount < 5 || song.chordCount > 6)) return false;
      if (chordFilter === '7plus' && song.chordCount < 7) return false;
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'chordsAsc') {
      sorted.sort((a, b) => a.chordCount - b.chordCount || a.title.localeCompare(b.title));
    } else if (sortBy === 'alpha') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return sorted;
  }, [songs, search, rhythmFilter, chordFilter, sortBy]);

  const hasActiveFilters = search.trim() !== '' || rhythmFilter !== 'all' || chordFilter !== 'all';

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Músicas</h1>
          <p className="text-sm text-stone-500">
            {songs.length === 0
              ? 'Monte seu repertório por ritmo e quantidade de acordes'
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

      {/* Busca e Filtros */}
      {songs.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-3.5 space-y-3 shadow-2xs">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, artista ou acorde..."
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-4 h-4 text-stone-400 shrink-0 hidden sm:block" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Ordenar músicas"
                className="w-full sm:w-auto min-h-[44px] rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-medium text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="recent">Mais recentes</option>
                <option value="chordsAsc">Menos acordes</option>
                <option value="alpha">Ordem alfabética</option>
              </select>
            </div>
          </div>

          {/* Filtro por Ritmo */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
              Filtrar por ritmo
            </p>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setRhythmFilter('all')}
                className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                  rhythmFilter === 'all'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                Todos
              </button>
              {filterRhythms.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRhythmFilter(r)}
                  className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                    rhythmFilter.toLowerCase() === r.toLowerCase()
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Filtro por Quantidade de Acordes */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
              Quantidade de acordes
            </p>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  ['all', 'Todos'],
                  ['upTo3', 'Até 3 acordes'],
                  ['4', '4 acordes'],
                  ['5to6', '5 a 6 acordes'],
                  ['7plus', '7+ acordes'],
                ] as Array<[ChordFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setChordFilter(key)}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold border shrink-0 transition cursor-pointer ${
                    chordFilter === key
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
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

      {/* Lista ou Estado Vazio */}
      {songs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Music className="w-7 h-7" />
          </div>
          <div className="max-w-sm mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-stone-900">Seu repertório está vazio</h2>
            <p className="text-sm text-stone-500">
              Cadastre músicas como <strong>Te Ver - Skank</strong> informando o ritmo e quantos
              acordes ela tem para usar com seus alunos.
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
              onClick={() => {
                setSearch('');
                setRhythmFilter('all');
                setChordFilter('all');
              }}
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
                    <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-xs font-semibold text-stone-700">
                      {song.rhythm}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {song.chordCount === 1 ? '1 acorde' : `${song.chordCount} acordes`}
                    </span>
                    {usedCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <Users className="w-3 h-3" />
                        {usedCount} {usedCount === 1 ? 'aluno' : 'alunos'}
                      </span>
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
