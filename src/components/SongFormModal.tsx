import { useEffect, useState } from 'react';
import { Minus, Music, Plus, X } from 'lucide-react';
import type { Song } from '../types';

export interface SongFormValues {
  title: string;
  artist: string;
  rhythm: string;
  chordCount: number;
  chords: string;
  notes: string;
}

interface SongFormModalProps {
  isOpen: boolean;
  initialSong?: Song | null;
  prefillTitle?: string;
  prefillArtist?: string;
  availableRhythms: string[];
  onClose: () => void;
  onSave: (values: SongFormValues, existingId?: string) => void;
}

export function SongFormModal({
  isOpen,
  initialSong,
  prefillTitle = '',
  prefillArtist = '',
  availableRhythms,
  onClose,
  onSave,
}: SongFormModalProps) {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [rhythm, setRhythm] = useState('Pop Rock');
  const [customRhythm, setCustomRhythm] = useState('');
  const [isUsingCustomRhythm, setIsUsingCustomRhythm] = useState(false);
  const [chordCount, setChordCount] = useState<number>(4);
  const [chords, setChords] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialSong) {
      setTitle(initialSong.title);
      setArtist(initialSong.artist);
      const inList = availableRhythms.some(
        (r) => r.toLowerCase() === initialSong.rhythm.toLowerCase(),
      );
      if (inList) {
        setRhythm(initialSong.rhythm);
        setCustomRhythm('');
        setIsUsingCustomRhythm(false);
      } else {
        setRhythm(initialSong.rhythm);
        setCustomRhythm(initialSong.rhythm);
        setIsUsingCustomRhythm(true);
      }
      setChordCount(initialSong.chordCount);
      setChords(initialSong.chords || '');
      setNotes(initialSong.notes || '');
    } else {
      setTitle(prefillTitle);
      setArtist(prefillArtist);
      setRhythm(availableRhythms[0] || 'Pop Rock');
      setCustomRhythm('');
      setIsUsingCustomRhythm(false);
      setChordCount(4);
      setChords('');
      setNotes('');
    }
    setError(null);
  }, [isOpen, initialSong, prefillTitle, prefillArtist, availableRhythms]);

  if (!isOpen) return null;

  const finalRhythm = isUsingCustomRhythm ? customRhythm.trim() : rhythm.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Informe o nome da música.');
      return;
    }
    if (!finalRhythm) {
      setError('Selecione ou digite um ritmo.');
      return;
    }
    onSave(
      {
        title: title.trim(),
        artist: artist.trim(),
        rhythm: finalRhythm,
        chordCount: Math.max(0, Math.min(50, Number(chordCount) || 0)),
        chords: chords.trim(),
        notes: notes.trim(),
      },
      initialSong?.id,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Music className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-stone-900">
              {initialSong ? 'Editar Música' : 'Adicionar Nova Música'}
            </h2>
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

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Nome da música *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                placeholder="Ex: Te Ver"
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                autoFocus
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Artista / Banda
              </label>
              <input
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder="Ex: Skank"
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Ritmo */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-2">Ritmo *</label>
            <div className="flex flex-wrap gap-1.5">
              {availableRhythms.map((item) => {
                const selected = !isUsingCustomRhythm && rhythm.toLowerCase() === item.toLowerCase();
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setRhythm(item);
                      setIsUsingCustomRhythm(false);
                      setError(null);
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      selected
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setIsUsingCustomRhythm(true)}
                className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  isUsingCustomRhythm
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-amber-700 border-amber-300 hover:bg-amber-50'
                }`}
              >
                + Outro ritmo
              </button>
            </div>

            {isUsingCustomRhythm && (
              <input
                type="text"
                value={customRhythm}
                onChange={(e) => {
                  setCustomRhythm(e.target.value);
                  setError(null);
                }}
                placeholder="Digite o ritmo (ex: Pagode, Samba, Folk...)"
                className="mt-2.5 w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            )}
          </div>

          {/* Quantos acordes */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Quantos acordes são? *
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setChordCount((prev) => Math.max(0, prev - 1))}
                aria-label="Diminuir quantidade de acordes"
                className="w-12 h-12 rounded-2xl border border-stone-200 bg-stone-50 hover:bg-stone-100 flex items-center justify-center text-stone-700 cursor-pointer"
              >
                <Minus className="w-5 h-5" />
              </button>
              <input
                type="number"
                min={0}
                max={50}
                value={chordCount}
                onChange={(e) => setChordCount(Math.max(0, Number(e.target.value) || 0))}
                className="w-24 h-12 rounded-2xl border border-stone-200 text-center text-lg font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="button"
                onClick={() => setChordCount((prev) => Math.min(50, prev + 1))}
                aria-label="Aumentar quantidade de acordes"
                className="w-12 h-12 rounded-2xl border border-stone-200 bg-stone-50 hover:bg-stone-100 flex items-center justify-center text-stone-700 cursor-pointer"
              >
                <Plus className="w-5 h-5" />
              </button>
              <span className="text-xs text-stone-500">
                {chordCount === 1 ? '1 acorde' : `${chordCount} acordes`}
              </span>
            </div>
          </div>

          {/* Opcionais */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Quais acordes (opcional)
            </label>
            <input
              type="text"
              value={chords}
              onChange={(e) => setChords(e.target.value)}
              placeholder="Ex: G, D, Em, C"
              className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Observações / Tom / Batida (opcional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Capotraste na 2ª casa, batida pop rock..."
              className="w-full rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-2xl bg-amber-600 hover:bg-amber-700 px-6 py-3 text-sm font-semibold text-white shadow-xs cursor-pointer"
            >
              {initialSong ? 'Salvar alterações' : 'Salvar música'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
