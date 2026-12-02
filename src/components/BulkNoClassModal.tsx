import { useEffect, useMemo, useState } from 'react';
import { CalendarMinus, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  expandDateRangeISO,
  formatDateBR,
  formatShortMonthPT,
  getSemesterInfo,
  getTodayLocalISO,
  getWeekdayFromISODate,
} from '../utils/date';

interface BulkNoClassModalProps {
  isOpen: boolean;
  noClassDates: string[];
  currentMonthKey: string;
  onClose: () => void;
  onSaveDates: (nextDates: string[], feedback?: string) => void;
}

export function BulkNoClassModal({
  isOpen,
  noClassDates,
  currentMonthKey,
  onClose,
  onSaveDates,
}: BulkNoClassModalProps) {
  const [mode, setMode] = useState<'range' | 'single'>('range');
  const [singleDate, setSingleDate] = useState<string>(() => getTodayLocalISO());
  const [startDate, setStartDate] = useState<string>(() => getTodayLocalISO());
  const [endDate, setEndDate] = useState<string>(() => getTodayLocalISO());
  const [scope, setScope] = useState<'semester' | 'all'>('semester');

  useEffect(() => {
    if (!isOpen) return;
    const today = getTodayLocalISO();
    setSingleDate(today);
    setStartDate(today);
    setEndDate(today);
  }, [isOpen]);

  const semesterInfo = useMemo(
    () => getSemesterInfo(currentMonthKey),
    [currentMonthKey],
  );
  const semesterMonthSet = useMemo(
    () => new Set(semesterInfo.months),
    [semesterInfo],
  );

  const rangePreview = useMemo(() => {
    if (!startDate || !endDate) return [];
    return expandDateRangeISO(startDate, endDate, 60);
  }, [startDate, endDate]);

  const visibleDates = useMemo(() => {
    const sorted = [...noClassDates].sort();
    if (scope === 'semester') {
      return sorted.filter((d) => semesterMonthSet.has(d.slice(0, 7)));
    }
    return sorted;
  }, [noClassDates, scope, semesterMonthSet]);

  const monthDatesCount = useMemo(
    () =>
      noClassDates.filter((d) => d.startsWith(`${currentMonthKey}-`)).length,
    [noClassDates, currentMonthKey],
  );

  if (!isOpen) return null;

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleDate) return;
    const next = Array.from(new Set([...noClassDates, singleDate])).sort();
    onSaveDates(
      next,
      `Dia ${formatDateBR(singleDate)} marcado como sem aula.`,
    );
  };

  const handleAddRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (rangePreview.length === 0) return;
    const existingSet = new Set(noClassDates);
    const addedCount = rangePreview.filter((d) => !existingSet.has(d)).length;
    const next = Array.from(new Set([...noClassDates, ...rangePreview])).sort();
    onSaveDates(
      next,
      addedCount > 0
        ? `${addedCount} ${addedCount === 1 ? 'dia marcado' : 'dias marcados'} como sem aula.`
        : 'Esses dias já estavam marcados como sem aula.',
    );
  };

  const handleRemoveDate = (dateISO: string) => {
    const next = noClassDates.filter((d) => d !== dateISO);
    onSaveDates(next, `Marcação de ${formatDateBR(dateISO)} removida.`);
  };

  const handleClearMonth = () => {
    const next = noClassDates.filter(
      (d) => !d.startsWith(`${currentMonthKey}-`),
    );
    onSaveDates(
      next,
      `Marcações de ${formatShortMonthPT(currentMonthKey)} removidas.`,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center">
              <CalendarMinus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Feriados e Recesso
              </h2>
              <p className="text-xs text-stone-500">
                Marque dias ou semanas inteiras sem aula no pacote
              </p>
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

        <div className="overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => setMode('range')}
              className={`min-h-[36px] rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === 'range'
                  ? 'bg-stone-900 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Período / Recesso
            </button>
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`min-h-[36px] rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === 'single'
                  ? 'bg-stone-900 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Feriado único
            </button>
          </div>

          {mode === 'range' ? (
            <form
              onSubmit={handleAddRange}
              className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3.5 space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Data inicial
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (endDate < e.target.value) setEndDate(e.target.value);
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Data final
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={rangePreview.length === 0}
                className="w-full min-h-[42px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  Marcar {rangePreview.length}{' '}
                  {rangePreview.length === 1 ? 'dia' : 'dias'} sem aula
                </span>
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleAddSingle}
              className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3.5 flex items-end gap-2"
            >
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Data do feriado / pausa
                </label>
                <input
                  type="date"
                  value={singleDate}
                  onChange={(e) => setSingleDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-stone-900 hover:bg-stone-800 text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar</span>
              </button>
            </form>
          )}

          {/* Lista de datas sem aula cadastradas */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setScope('semester')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                    scope === 'semester'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-stone-50 text-stone-600 border-stone-200'
                  }`}
                >
                  Semestre ({semesterInfo.shortLabel})
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                    scope === 'all'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-stone-50 text-stone-600 border-stone-200'
                  }`}
                >
                  Todas ({noClassDates.length})
                </button>
              </div>

              {monthDatesCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearMonth}
                  className="text-[11px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                >
                  Limpar {formatShortMonthPT(currentMonthKey)} ({monthDatesCount})
                </button>
              )}
            </div>

            {visibleDates.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 p-4 text-xs text-stone-500 text-center">
                Nenhum dia marcado como sem aula neste período.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
                {visibleDates.map((d) => (
                  <div
                    key={d}
                    className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Minus className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      <span className="font-bold text-stone-800">
                        {formatDateBR(d)}
                      </span>
                      <span className="text-stone-500 truncate">
                        {getWeekdayFromISODate(d).split('-')[0]}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDate(d)}
                      aria-label={`Remover ${formatDateBR(d)}`}
                      className="w-7 h-7 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}
