import { useEffect, useState } from 'react';
import { Check, Link2, Music, X } from 'lucide-react';
import type { Song, SongInstrument, SongLevel } from '../types';
import {
  CAPO_OPTIONS,
  CHORD_COUNT_OPTIONS,
  MUSICAL_KEYS,
  SONG_INSTRUMENTS,
  SONG_LEVELS,
  STRUMMING_PATTERNS,
  normalizeExternalUrl,
} from '../utils/date';

export interface SongFormValues {
  instruments: SongInstrument[];
  title: string;
  artist: string;
  level: SongLevel;
  chordCount: number | null;
  chords: string;
  strumming: string;
  hasBarre: boolean;
  musicalKey: string;
  capo: number | null;
  referenceUrl: string;
  notes: string;
}

interface SongFormModalProps {
  isOpen: boolean;
  initialSong?: Song | null;
  prefillTitle?: string;
  prefillArtist?: string;
  onClose: () => void;
  onSave: (values: SongFormValues, existingId?: string) => void;
}

export function SongFormModal({
  isOpen,
  initialSong,
  prefillTitle = '',
  prefillArtist = '',
  onClose,
  onSave,
}: SongFormModalProps) {
  const [instruments, setInstruments] = useState<SongInstrument[]>(['Violão']);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [chordCount, setChordCount] = useState<number | null>(null);
  const [chords, setChords] = useState('');
  const [strumming, setStrumming] = useState('');
  const [customStrumming, setCustomStrumming] = useState('');
  const [hasBarre, setHasBarre] = useState(false);
  const [musicalKey, setMusicalKey] = useState('');
  const [capo, setCapo] = useState<number | null>(null);
  const [referenceUrl, setReferenceUrl] = useState('');
  const [level, setLevel] = useState<SongLevel>('Fácil');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialSong) {
      setInstruments(
        initialSong.instruments.length > 0 ? initialSong.instruments : ['Violão'],
      );
      setTitle(initialSong.title);
      setArtist(initialSong.artist);
      setChordCount(
        typeof initialSong.chordCount === 'number' && initialSong.chordCount >= 2
          ? Math.min(9, initialSong.chordCount)
          : null,
      );
      setChords(initialSong.chords || '');

      const savedStrumming = (initialSong.strumming || '').trim();
      if (!savedStrumming) {
        setStrumming('');
        setCustomStrumming('');
      } else if (STRUMMING_PATTERNS.includes(savedStrumming)) {
        setStrumming(savedStrumming);
        setCustomStrumming('');
      } else {
        setStrumming('Outros');
        setCustomStrumming(savedStrumming);
      }

      setHasBarre(Boolean(initialSong.hasBarre));
      setMusicalKey(initialSong.musicalKey || '');
      setCapo(
        typeof initialSong.capo === 'number' && initialSong.capo >= 1
          ? initialSong.capo
          : null,
      );
      setReferenceUrl(initialSong.referenceUrl || '');
      setLevel(initialSong.level || 'Fácil');
      setNotes(initialSong.notes || '');
    } else {
      setInstruments(['Violão']);
      setTitle(prefillTitle);
      setArtist(prefillArtist);
      setChordCount(null);
      setChords('');
      setStrumming('');
      setCustomStrumming('');
      setHasBarre(false);
      setMusicalKey('');
      setCapo(null);
      setReferenceUrl('');
      setLevel('Fácil');
      setNotes('');
    }
    setError(null);
  }, [isOpen, initialSong, prefillTitle, prefillArtist]);

  if (!isOpen) return null;

  const hasViolao = instruments.includes('Violão');

  const toggleInstrument = (instrument: SongInstrument) => {
    setError(null);
    setInstruments((prev) =>
      prev.includes(instrument)
        ? prev.filter((item) => item !== instrument)
        : [...prev, instrument],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (instruments.length === 0) {
      setError('Selecione Violão, Guitarra ou os dois.');
      return;
    }
    if (!title.trim()) {
      setError('Informe o nome da música.');
      return;
    }

    let finalStrumming = '';
    if (hasViolao && strumming) {
      finalStrumming =
        strumming === 'Outros' ? customStrumming.trim() || 'Outros' : strumming;
    }

    onSave(
      {
        instruments,
        title: title.trim(),
        artist: artist.trim(),
        level,
        chordCount: hasViolao ? chordCount : null,
        chords: hasViolao ? chords.trim() : '',
        strumming: hasViolao ? finalStrumming : '',
        hasBarre: hasViolao ? hasBarre : false,
        musicalKey: musicalKey.trim(),
        capo,
        referenceUrl: normalizeExternalUrl(referenceUrl),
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
          {/* Instrumento: Violão | Guitarra (pode marcar os dois) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-stone-700">
                Instrumento *
              </label>
              <span className="text-[11px] text-stone-500">Você pode marcar os dois</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SONG_INSTRUMENTS.map((item) => {
                const selected = instruments.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleInstrument(item)}
                    className={`min-h-[46px] px-3 py-2.5 rounded-2xl text-sm font-semibold border transition inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      selected
                        ? item === 'Guitarra'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {selected && <Check className="w-4 h-4 shrink-0" strokeWidth={2.8} />}
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nome da música e Artista / Banda */}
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

          {/* Campos exclusivos de Violão */}
          {hasViolao && (
            <div className="rounded-3xl bg-amber-50/50 border border-amber-200/70 p-4 space-y-4">
              {/* Acordes (opcional: 2, 3, 4, 5, 6, 7 ou mais) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-stone-700">
                    Quantos acordes (opcional)
                  </label>
                  <span className="text-[11px] text-stone-500">Para violão</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CHORD_COUNT_OPTIONS.map((opt) => {
                    const selected = chordCount === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setChordCount((prev) => (prev === opt.value ? null : opt.value))
                        }
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                          selected
                            ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                            : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Quais acordes (opcional)
                </label>
                <input
                  type="text"
                  value={chords}
                  onChange={(e) => setChords(e.target.value)}
                  placeholder="Ex: G, D, Em, C"
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Batida */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-2">
                  Batida (opcional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {STRUMMING_PATTERNS.map((pattern) => {
                    const selected = strumming === pattern;
                    return (
                      <button
                        key={pattern}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          if (selected) {
                            setStrumming('');
                            setCustomStrumming('');
                          } else {
                            setStrumming(pattern);
                          }
                        }}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          selected
                            ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                            : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {pattern}
                      </button>
                    );
                  })}
                </div>

                {strumming === 'Outros' && (
                  <input
                    type="text"
                    value={customStrumming}
                    onChange={(e) => setCustomStrumming(e.target.value)}
                    placeholder="Descreva a batida (opcional)"
                    className="mt-2.5 w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                )}
              </div>

              {/* Música com pestana */}
              <div className="pt-1">
                <button
                  type="button"
                  aria-pressed={hasBarre}
                  onClick={() => setHasBarre((prev) => !prev)}
                  className={`w-full min-h-[46px] rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                    hasBarre
                      ? 'bg-orange-100/90 border-orange-300 text-orange-950 shadow-2xs'
                      : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold">Música com pestana</p>
                    <p className="text-[11px] text-stone-500">
                      Marque se tiver acordes com pestana
                    </p>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                      hasBarre
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : 'bg-white border-stone-300 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Nível da música */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-2">
              Nível da música *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {SONG_LEVELS.map((item) => {
                const selected = level === item;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setLevel(item)}
                    className={`min-h-[44px] px-2 py-2 rounded-2xl text-xs sm:text-sm font-semibold border transition cursor-pointer ${
                      selected
                        ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tom, Capotraste e Link da Cifra/Vídeo */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Tom original (opcional)
              </label>
              <select
                value={musicalKey}
                onChange={(e) => setMusicalKey(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="">Não informado</option>
                {MUSICAL_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Capotraste (opcional)
              </label>
              <select
                value={capo ?? ''}
                onChange={(e) =>
                  setCapo(e.target.value ? Number(e.target.value) : null)
                }
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="">Sem capo</option>
                {CAPO_OPTIONS.map((fret) => (
                  <option key={fret} value={fret}>
                    {fret}ª casa
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 mb-1.5">
              <Link2 className="w-3.5 h-3.5 text-amber-600" />
              <span>Link da cifra / vídeo (opcional)</span>
            </label>
            <input
              type="text"
              inputMode="url"
              value={referenceUrl}
              onChange={(e) => setReferenceUrl(e.target.value)}
              placeholder="Ex: https://www.cifraclub.com.br/... ou YouTube"
              className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Observações (opcional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Solo introdutório, dedilhado no refrão..."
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
