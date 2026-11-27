import { useEffect, useMemo, useState } from 'react';
import { Check, Music, Plus, Search, X } from 'lucide-react';
import type { GuitarRole, Song } from '../types';
import { GUITAR_ROLES, formatSongLabel } from '../utils/date';

interface SongPickerModalProps {
  isOpen: boolean;
  title: string;
  songs: Song[];
  selectedIds: string[];
  availableRhythms: string[];
  allowGuitarRole?: boolean;
  initialRoles?: Record<string, GuitarRole | undefined>;
  onClose: () => void;
  onConfirm: (songIds: string[], roles: Record<string, GuitarRole | undefined>) => void;
  onCreateNewSong: () => void;
}

type ChordFilter = 'all' | 'upTo3' | '4' | '5to6' | '7plus';

export function SongPickerModal({
  isOpen,
  title,
  songs,
  selectedIds,
  availableRhythms,
  allowGuitarRole = false,
  initialRoles = {},
  onClose,
  onConfirm,
  onCreateNewSong,
}: SongPickerModalProps) {
  const [draftIds, setDraftIds] = useState<string[]>([]);
  const [draftRoles, setDraftRoles] = useState<Record<string, GuitarRole | undefined>>({});
  const [search, setSearch] = useState('');
  const [rhythmFilter, setRhythmFilter] = useState('all');
  const [chordFilter, setChordFilter] = useState<ChordFilter>('all');

  useEffect(() => {
    if (!isOpen) return;
    setDraftIds(selectedIds);
    setDraftRoles(initialRoles || {});
    setSearch('');
    setRhythmFilter('all');
    setChordFilter('all');
  }, [isOpen, selectedIds, initialRoles]);

  const usedRhythms = useMemo(() => {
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
    return songs.filter((song) => {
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
  }, [songs, search, rhythmFilter, chordFilter]);

  if (!isOpen) return null;

  const toggleSong = (id: string) => {
    setDraftIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleGuitarRole = (songId: string, role: GuitarRole) => {
    setDraftRoles((prev) => ({
      ...prev,
      [songId]: prev[songId] === role ? undefined : role,
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-lg max-h-[90dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div>
            <h2 className="text-base font-bold text-stone-900">{title}</h2>
            <p className="text-xs text-stone-500">
              {allowGuitarRole
                ? 'Toque para selecionar e marque Base ou Solo se for guitarra'
                : 'Toque nas músicas para marcar ou desmarcar'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4 pb-3 border-b border-stone-100 space-y-2.5 bg-stone-50/70">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar música ou artista..."
                className="w-full min-h-[44px] pl-10 pr-3 rounded-2xl border border-stone-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <button
              type="button"
              onClick={onCreateNewSong}
              className="min-h-[44px] px-3.5 rounded-2xl bg-amber-100 hover:bg-amber-200/80 text-amber-900 font-semibold text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nova
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setRhythmFilter('all')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border shrink-0 cursor-pointer ${
                rhythmFilter === 'all'
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-600 border-stone-200'
              }`}
            >
              Todos ritmos
            </button>
            {usedRhythms.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRhythmFilter(r)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border shrink-0 cursor-pointer ${
                  rhythmFilter.toLowerCase() === r.toLowerCase()
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-stone-600 border-stone-200'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                ['all', 'Todos acordes'],
                ['upTo3', 'Até 3'],
                ['4', '4 acordes'],
                ['5to6', '5 a 6'],
                ['7plus', '7+'],
              ] as Array<[ChordFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setChordFilter(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border shrink-0 cursor-pointer ${
                  chordFilter === key
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-white text-stone-500 border-stone-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {songs.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Music className="w-6 h-6" />
              </div>
              <p className="text-sm font-medium text-stone-700">
                Você ainda não cadastrou nenhuma música.
              </p>
              <button
                type="button"
                onClick={onCreateNewSong}
                className="inline-flex items-center gap-2 rounded-2xl bg-amber-600 text-white font-semibold text-sm px-4 py-2.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Cadastrar primeira música
              </button>
            </div>
          ) : filteredSongs.length === 0 ? (
            <p className="text-center text-sm text-stone-500 py-8">
              Nenhuma música encontrada com esses filtros.
            </p>
          ) : (
            filteredSongs.map((song) => {
              const checked = draftIds.includes(song.id);
              const selectedRole = draftRoles[song.id];

              return (
                <div
                  key={song.id}
                  className={`rounded-2xl border transition ${
                    checked
                      ? 'bg-amber-50/90 border-amber-400 shadow-2xs'
                      : 'bg-white border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSong(song.id)}
                    className="w-full min-h-[58px] p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm text-stone-900 truncate">
                        {formatSongLabel(song)}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                          {song.rhythm}
                        </span>
                        <span className="inline-flex items-center rounded-md bg-amber-100/80 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {song.chordCount === 1 ? '1 acorde' : `${song.chordCount} acordes`}
                        </span>
                        {song.chords && (
                          <span className="text-[11px] text-stone-500 truncate">{song.chords}</span>
                        )}
                      </div>
                    </div>
                    <div
                      className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition ${
                        checked
                          ? 'bg-amber-600 border-amber-600 text-white'
                          : 'bg-white border-stone-300 text-transparent'
                      }`}
                    >
                      <Check className="w-4 h-4" strokeWidth={2.8} />
                    </div>
                  </button>

                  {allowGuitarRole && checked && (
                    <div className="px-3.5 pb-3 pt-1 border-t border-amber-200/70 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-indigo-800">
                        Guitarra:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {GUITAR_ROLES.map((role) => {
                          const roleSelected = selectedRole === role;
                          return (
                            <button
                              key={role}
                              type="button"
                              aria-pressed={roleSelected}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleGuitarRole(song.id, role);
                              }}
                              className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                roleSelected
                                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                                  : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                              }`}
                            >
                              {role}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-stone-100 bg-white flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(draftIds, draftRoles)}
            className="flex-1 sm:flex-none rounded-2xl bg-amber-600 hover:bg-amber-700 px-6 py-3 text-sm font-semibold text-white shadow-xs cursor-pointer"
          >
            Confirmar ({draftIds.length})
          </button>
        </div>
      </div>
    </div>
  );
}
