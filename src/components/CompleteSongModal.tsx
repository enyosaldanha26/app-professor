import { useEffect, useState } from 'react';
import { Award, Calendar, Check, X } from 'lucide-react';
import type { GuitarRole, SongPerformance } from '../types';
import {
  SONG_PERFORMANCE_LEVELS,
  formatDateBR,
  getPerformanceStyles,
  getTodayLocalISO,
} from '../utils/date';

interface CompleteSongModalProps {
  isOpen: boolean;
  songLabel: string;
  startedAt: string;
  guitarRole?: GuitarRole;
  initialPerformance?: SongPerformance;
  initialCompletedAt?: string;
  isEditing?: boolean;
  onClose: () => void;
  onConfirm: (performance: SongPerformance, completedAt: string) => void;
}

const PERFORMANCE_HINTS: Record<SongPerformance, string> = {
  'Em desenvolvimento': 'Consegue tocar partes da música, ainda consolidando ritmo ou trocas.',
  Satisfatória: 'Toca a música inteira do início ao fim com segurança.',
  Excelente: 'Execução firme, boa dinâmica, fluidez e domínio rítmico.',
};

export function CompleteSongModal({
  isOpen,
  songLabel,
  startedAt,
  guitarRole,
  initialPerformance,
  initialCompletedAt,
  isEditing = false,
  onClose,
  onConfirm,
}: CompleteSongModalProps) {
  const [performance, setPerformance] = useState<SongPerformance>('Satisfatória');
  const [completedAt, setCompletedAt] = useState<string>(getTodayLocalISO());

  useEffect(() => {
    if (!isOpen) return;
    setPerformance(initialPerformance || 'Satisfatória');
    setCompletedAt(initialCompletedAt || getTodayLocalISO());
  }, [isOpen, initialPerformance, initialCompletedAt]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(performance, completedAt || getTodayLocalISO());
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {isEditing ? 'Editar desempenho' : 'Concluir música'}
              </h2>
              <p className="text-xs text-stone-500">Registre a performance do aluno</p>
            </div>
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3.5 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="font-bold text-sm text-stone-900">{songLabel}</p>
              {guitarRole && (
                <span className="inline-flex items-center rounded-md bg-indigo-100 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                  {guitarRole}
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500">Início: {formatDateBR(startedAt)}</p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-stone-700">
              Nível de performance *
            </label>
            <div className="space-y-2">
              {SONG_PERFORMANCE_LEVELS.map((level) => {
                const selected = performance === level;
                const styles = getPerformanceStyles(level);
                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPerformance(level)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition flex items-start justify-between gap-3 cursor-pointer ${
                      selected
                        ? `${styles.badge} ring-2 ring-offset-1 ring-amber-500/40`
                        : 'bg-white border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-sm text-stone-900">{level}</p>
                      <p className="text-xs text-stone-600 mt-0.5">
                        {PERFORMANCE_HINTS[level]}
                      </p>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                        selected
                          ? styles.activeButton
                          : 'bg-white border-stone-300 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Data de conclusão
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={completedAt}
                onChange={(e) => setCompletedAt(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-xs cursor-pointer"
            >
              Salvar conclusão
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
