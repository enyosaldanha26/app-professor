import { useEffect, useState } from 'react';
import { Settings2, X } from 'lucide-react';
import type { PaymentDefaults } from '../types';
import { calculatePricePerLesson, formatCurrencyBRL } from '../utils/date';

interface PaymentDefaultsModalProps {
  isOpen: boolean;
  defaults: PaymentDefaults;
  onClose: () => void;
  onSave: (defaults: PaymentDefaults) => void;
}

export function PaymentDefaultsModal({
  isOpen,
  defaults,
  onClose,
  onSave,
}: PaymentDefaultsModalProps) {
  const [packageLessonsText, setPackageLessonsText] = useState('20');
  const [total30Text, setTotal30Text] = useState('1100');
  const [total40Text, setTotal40Text] = useState('1400');

  useEffect(() => {
    if (!isOpen) return;
    const lessons = defaults.packageLessonCount || 20;
    setPackageLessonsText(String(lessons));
    setTotal30Text(
      String(
        typeof defaults.packageTotal30Min === 'number'
          ? defaults.packageTotal30Min
          : Math.round(defaults.lesson30Min * lessons * 100) / 100,
      ),
    );
    setTotal40Text(
      String(
        typeof defaults.packageTotal40Min === 'number'
          ? defaults.packageTotal40Min
          : Math.round(defaults.lesson40Min * lessons * 100) / 100,
      ),
    );
  }, [isOpen, defaults]);

  if (!isOpen) return null;

  const parseMoney = (txt: string, fallback: number): number => {
    const n = Number(txt.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : fallback;
  };

  const parsedLessons = Math.max(
    1,
    Math.min(100, Math.round(Number(packageLessonsText) || defaults.packageLessonCount || 20)),
  );
  const total30Num = parseMoney(total30Text, defaults.packageTotal30Min);
  const total40Num = parseMoney(total40Text, defaults.packageTotal40Min);

  const unit30 = calculatePricePerLesson(total30Num, parsedLessons);
  const unit40 = calculatePricePerLesson(total40Num, parsedLessons);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      packageTotal30Min: total30Num,
      packageTotal40Min: total40Num,
      lesson30Min: unit30,
      lesson40Min: unit40,
      packageLessonCount: parsedLessons,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Settings2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Valores padrão do pacote</h2>
              <p className="text-xs text-stone-500">
                Informe o total do pacote e o número de aulas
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

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Número de aulas no pacote semestral
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={packageLessonsText}
              onChange={(e) => setPackageLessonsText(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800">Aulas de 30 min</span>
              <span className="text-[11px] font-semibold text-stone-500">
                {parsedLessons} aulas • À vista {formatCurrencyBRL(total30Num)}
              </span>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Valor total do pacote — 30 min (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={total30Text}
                onChange={(e) => setTotal30Text(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-2.5 py-2 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">
                  Valor por aula
                </p>
                <p className="text-sm font-extrabold text-amber-950 truncate">
                  {formatCurrencyBRL(unit30)}
                </p>
              </div>
              <div className="rounded-xl bg-indigo-50 border border-indigo-200/80 px-2.5 py-2 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-800">
                  Dividido (6x)
                </p>
                <p className="text-sm font-extrabold text-indigo-950 truncate">
                  6x de {formatCurrencyBRL(total30Num / 6)}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800">Aulas de 40 min</span>
              <span className="text-[11px] font-semibold text-stone-500">
                {parsedLessons} aulas • À vista {formatCurrencyBRL(total40Num)}
              </span>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Valor total do pacote — 40 min (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={total40Text}
                onChange={(e) => setTotal40Text(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-2.5 py-2 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">
                  Valor por aula
                </p>
                <p className="text-sm font-extrabold text-amber-950 truncate">
                  {formatCurrencyBRL(unit40)}
                </p>
              </div>
              <div className="rounded-xl bg-indigo-50 border border-indigo-200/80 px-2.5 py-2 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-800">
                  Dividido (6x)
                </p>
                <p className="text-sm font-extrabold text-indigo-950 truncate">
                  6x de {formatCurrencyBRL(total40Num / 6)}
                </p>
              </div>
            </div>
          </div>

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
              className="rounded-2xl bg-amber-600 hover:bg-amber-700 px-5 py-3 text-sm font-semibold text-white shadow-xs cursor-pointer"
            >
              Salvar valores
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
